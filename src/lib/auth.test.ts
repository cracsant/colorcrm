import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createSessionToken,
  extractClientIp,
  getAuthConfig,
  getAuthSecretPath,
  getOrCreateAuthSecret,
  getPublicOrigin,
  isPublicPath,
  isSecureRequest,
  LoginRateLimiter,
  sanitizeNextPath,
  SESSION_MAX_AGE_SECONDS,
  verifyCredentials,
  verifySessionToken,
} from "./auth";

describe("auth config", () => {
  it("disables auth in local dev when neither flag nor password is set", () => {
    expect(getAuthConfig({})).toEqual({ mode: "disabled" });
  });

  it("marks misconfigured when CRM_REQUIRE_AUTH=true and password is missing or blank", () => {
    expect(getAuthConfig({ CRM_REQUIRE_AUTH: "true" })).toEqual({
      mode: "misconfigured",
    });
    expect(getAuthConfig({ CRM_REQUIRE_AUTH: "1", CRM_PASSWORD: "   " })).toEqual({
      mode: "misconfigured",
    });
  });

  it("enables auth when CRM_PASSWORD is set (with or without username)", () => {
    expect(getAuthConfig({ CRM_PASSWORD: "secret-password" })).toEqual({
      mode: "enabled",
      username: null,
      password: "secret-password",
    });

    expect(
      getAuthConfig({
        CRM_REQUIRE_AUTH: "true",
        CRM_USERNAME: " alex ",
        CRM_PASSWORD: "secret-password",
      }),
    ).toEqual({
      mode: "enabled",
      username: "alex",
      password: "secret-password",
    });
  });
});

describe("verifyCredentials", () => {
  it("checks password only when username is not configured", () => {
    const config = { username: null, password: "my-strong-password" };
    expect(verifyCredentials({ password: "my-strong-password" }, config)).toBe(true);
    expect(
      verifyCredentials({ username: "anything", password: "my-strong-password" }, config),
    ).toBe(true);
    expect(verifyCredentials({ password: "wrong" }, config)).toBe(false);
  });

  it("checks both username and password when username is configured", () => {
    const config = { username: "alex", password: "my-strong-password" };
    expect(verifyCredentials({ username: "alex", password: "my-strong-password" }, config)).toBe(
      true,
    );
    expect(verifyCredentials({ username: " alex ", password: "my-strong-password" }, config)).toBe(
      true,
    );
    expect(verifyCredentials({ username: "Alex", password: "my-strong-password" }, config)).toBe(
      false,
    );
    expect(verifyCredentials({ username: "wrong", password: "my-strong-password" }, config)).toBe(
      false,
    );
    expect(verifyCredentials({ username: "alex", password: "wrong" }, config)).toBe(false);
    expect(verifyCredentials({ password: "my-strong-password" }, config)).toBe(false);
  });
});

describe("session tokens & .auth-secret lifecycle", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "colorcrm-auth-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("creates .auth-secret with 0600 permissions and reuses it across calls", () => {
    const first = getOrCreateAuthSecret(tmpDir);
    const second = getOrCreateAuthSecret(tmpDir);
    expect(first).toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(64);

    const secretPath = getAuthSecretPath(tmpDir);
    const mode = fs.statSync(secretPath).mode & 0o777;
    expect(mode).toBe(0o600);
  });

  it("signs and verifies valid tokens, rejects tampered or expired tokens", () => {
    const config = { username: "alex", password: "pw1" };
    const now = 1_700_000_000_000;
    const token = createSessionToken(config, { dataDir: tmpDir, now });

    expect(verifySessionToken(token, config, { dataDir: tmpDir, now: now + 1000 })).toBe(true);

    // Tampered signature
    expect(verifySessionToken(`${token}x`, config, { dataDir: tmpDir, now: now + 1000 })).toBe(
      false,
    );
    // Tampered payload
    const parts = token.split(".");
    parts[1] = String(Number(parts[1]) + 1000);
    expect(verifySessionToken(parts.join("."), config, { dataDir: tmpDir, now: now + 1000 })).toBe(
      false,
    );

    // Expired token
    const afterExpiry = now + SESSION_MAX_AGE_SECONDS * 1000 + 1;
    expect(verifySessionToken(token, config, { dataDir: tmpDir, now: afterExpiry })).toBe(false);
  });

  it("invalidates existing sessions when password or username changes", () => {
    const now = 1_700_000_000_000;
    const initial = { username: "alex", password: "old-password" };
    const token = createSessionToken(initial, { dataDir: tmpDir, now });

    expect(verifySessionToken(token, initial, { dataDir: tmpDir, now: now + 5000 })).toBe(true);

    // Password changed
    expect(
      verifySessionToken(
        token,
        { username: "alex", password: "new-password" },
        { dataDir: tmpDir, now: now + 5000 },
      ),
    ).toBe(false);

    // Username changed
    expect(
      verifySessionToken(
        token,
        { username: "alexander", password: "old-password" },
        { dataDir: tmpDir, now: now + 5000 },
      ),
    ).toBe(false);
  });

  it("immediately invalidates all sessions if .auth-secret is deleted", () => {
    const now = 1_700_000_000_000;
    const config = { username: "alex", password: "pw1" };
    const token = createSessionToken(config, { dataDir: tmpDir, now });

    expect(verifySessionToken(token, config, { dataDir: tmpDir, now: now + 1000 })).toBe(true);

    fs.unlinkSync(getAuthSecretPath(tmpDir));

    expect(verifySessionToken(token, config, { dataDir: tmpDir, now: now + 2000 })).toBe(false);

    // Even after a new secret is generated on next login, the old token remains invalid.
    const newToken = createSessionToken(config, { dataDir: tmpDir, now: now + 3000 });
    expect(verifySessionToken(token, config, { dataDir: tmpDir, now: now + 4000 })).toBe(false);
    expect(verifySessionToken(newToken, config, { dataDir: tmpDir, now: now + 4000 })).toBe(true);
  });
});

describe("LoginRateLimiter", () => {
  it("blocks after maxAttempts failures and recovers after block window", () => {
    const limiter = new LoginRateLimiter({
      maxAttempts: 5,
      windowMs: 10_000,
      blockMs: 30_000,
    });
    const ip = "203.0.113.10";
    const t0 = 1_000_000;

    for (let i = 0; i < 4; i++) {
      expect(limiter.check(ip, t0 + i * 100).allowed).toBe(true);
      const outcome = limiter.recordFailure(ip, t0 + i * 100);
      expect(outcome.blocked).toBe(false);
      expect(outcome.remaining).toBe(4 - i);
    }

    const fifth = limiter.recordFailure(ip, t0 + 500);
    expect(fifth.blocked).toBe(true);
    expect(fifth.retryAfterSec).toBe(30);

    const blockedCheck = limiter.check(ip, t0 + 10_500);
    expect(blockedCheck.allowed).toBe(false);
    if (!blockedCheck.allowed) {
      expect(blockedCheck.retryAfterSec).toBe(20);
    }

    // Other IP is unaffected
    expect(limiter.check("203.0.113.99", t0 + 10_500).allowed).toBe(true);

    // After block expires
    expect(limiter.check(ip, t0 + 30_500).allowed).toBe(true);
  });

  it("resets counter on successful login", () => {
    const limiter = new LoginRateLimiter({ maxAttempts: 3, windowMs: 60_000, blockMs: 60_000 });
    const ip = "198.51.100.7";

    limiter.recordFailure(ip, 1000);
    limiter.recordFailure(ip, 2000);
    limiter.reset(ip);

    const next = limiter.recordFailure(ip, 3000);
    expect(next.blocked).toBe(false);
    expect(next.remaining).toBe(2);
  });
});

describe("helpers", () => {
  it("sanitizes next path against open redirects", () => {
    expect(sanitizeNextPath("/projects?tab=completed")).toBe("/projects?tab=completed");
    expect(sanitizeNextPath("/finance#debtors")).toBe("/finance#debtors");
    expect(sanitizeNextPath(undefined)).toBe("/");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath("https://evil.example/phish")).toBe("/");
    expect(sanitizeNextPath("//evil.example")).toBe("/");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/");
    expect(sanitizeNextPath("/login")).toBe("/");
    expect(sanitizeNextPath("/login?next=/")).toBe("/");
  });

  it("detects secure requests via X-Forwarded-Proto and URL", () => {
    expect(
      isSecureRequest(new Headers({ "x-forwarded-proto": "https" }), "http://0.0.0.0:3000"),
    ).toBe(true);
    expect(
      isSecureRequest(new Headers({ "x-forwarded-proto": "https, http" }), "http://0.0.0.0:3000"),
    ).toBe(true);
    expect(
      isSecureRequest(new Headers({ "x-forwarded-proto": "http" }), "https://example.com"),
    ).toBe(false);
    expect(isSecureRequest(new Headers(), "https://crm.example.com")).toBe(true);
    expect(isSecureRequest(new Headers(), "http://127.0.0.1:3000")).toBe(false);
  });

  it("computes public origin behind reverse proxy without leaking internal host", () => {
    expect(
      getPublicOrigin(
        new Headers({
          host: "0.0.0.0:3000",
          "x-forwarded-host": "crm.example.com",
          "x-forwarded-proto": "https",
        }),
        "http://0.0.0.0:3000",
      ),
    ).toBe("https://crm.example.com");

    expect(
      getPublicOrigin(new Headers({ host: "127.0.0.1:3000" }), "http://0.0.0.0:3000"),
    ).toBe("http://127.0.0.1:3000");

    expect(getPublicOrigin(new Headers(), "http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("extracts client IP from proxy headers", () => {
    expect(extractClientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe(
      "1.2.3.4",
    );
    expect(extractClientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(extractClientIp(new Headers())).toBe("local");
  });

  it("classifies public vs protected paths", () => {
    expect(isPublicPath("/api/health")).toBe(true);
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/manifest.webmanifest")).toBe(true);
    expect(isPublicPath("/_next/static/chunks/app.js")).toBe(true);
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/projects")).toBe(false);
    expect(isPublicPath("/api/export/payments")).toBe(false);
  });
});
