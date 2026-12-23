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
  isSameOriginRequest,
  isSecureRequest,
  LoginRateLimiter,
  rotateAuthSecret,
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

  it("reads password from CRM_PASSWORD_FILE when CRM_PASSWORD is unset", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "colorcrm-pwfile-"));
    try {
      const pwFile = path.join(dir, "password.txt");
      fs.writeFileSync(pwFile, "file-secret-password\n", "utf8");
      expect(getAuthConfig({ CRM_REQUIRE_AUTH: "true", CRM_PASSWORD_FILE: pwFile })).toEqual({
        mode: "enabled",
        username: null,
        password: "file-secret-password",
      });
      expect(
        getAuthConfig({ CRM_REQUIRE_AUTH: "true", CRM_PASSWORD_FILE: path.join(dir, "missing") }),
      ).toEqual({
        mode: "misconfigured",
      });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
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

  it("rotates .auth-secret atomically with 0600 permissions and invalidates old tokens", () => {
    const now = 1_700_000_000_000;
    const config = { username: "alex", password: "pw1" };
    const oldToken = createSessionToken(config, { dataDir: tmpDir, now });
    expect(verifySessionToken(oldToken, config, { dataDir: tmpDir, now: now + 1000 })).toBe(true);

    const rotated = rotateAuthSecret(tmpDir);
    expect(rotated.length).toBeGreaterThanOrEqual(64);
    expect(fs.statSync(getAuthSecretPath(tmpDir)).mode & 0o777).toBe(0o600);
    expect(verifySessionToken(oldToken, config, { dataDir: tmpDir, now: now + 2000 })).toBe(false);

    const newToken = createSessionToken(config, { dataDir: tmpDir, now: now + 3000 });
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

  it("enforces global rate limit across rotating IPs", () => {
    const limiter = new LoginRateLimiter({
      maxAttempts: 5,
      globalMaxAttempts: 6,
      windowMs: 60_000,
      globalWindowMs: 60_000,
      blockMs: 30_000,
      globalBlockMs: 30_000,
    });

    for (let i = 0; i < 5; i++) {
      const outcome = limiter.recordFailure(`198.51.100.${i}`, 1000 + i * 10);
      expect(outcome.blocked).toBe(false);
    }

    const sixth = limiter.recordFailure("198.51.100.99", 1060);
    expect(sixth.blocked).toBe(true);
    expect(limiter.check("203.0.113.50", 2000).allowed).toBe(false);
  });

  it("keeps actively blocked IPs when pruning unblocked entries at maxKeys", () => {
    const limiter = new LoginRateLimiter({
      maxAttempts: 2,
      globalMaxAttempts: 100,
      maxKeys: 3,
      windowMs: 60_000,
      blockMs: 60_000,
    });

    limiter.recordFailure("10.0.0.1", 1000);
    limiter.recordFailure("10.0.0.1", 1010);
    expect(limiter.check("10.0.0.1", 1020).allowed).toBe(false);

    limiter.recordFailure("10.0.0.2", 1030);
    limiter.recordFailure("10.0.0.3", 1040);
    limiter.recordFailure("10.0.0.4", 1050);

    expect(limiter.check("10.0.0.1", 1060).allowed).toBe(false);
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

    expect(getPublicOrigin(new Headers({ host: "127.0.0.1:3000" }), "http://0.0.0.0:3000")).toBe(
      "http://127.0.0.1:3000",
    );

    expect(getPublicOrigin(new Headers(), "http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("extracts client IP prioritizing rightmost X-Forwarded-For over spoofable X-Real-Ip", () => {
    expect(extractClientIp(new Headers({ "x-forwarded-for": "9.9.9.9, 1.2.3.4" }))).toBe("1.2.3.4");
    expect(
      extractClientIp(
        new Headers({ "x-forwarded-for": "9.9.9.9, 1.2.3.4", "x-real-ip": "5.6.7.8" }),
      ),
    ).toBe("1.2.3.4");
    expect(extractClientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(extractClientIp(new Headers())).toBe("local");
  });

  it("validates same-origin requests via Sec-Fetch-Site, Origin, and Referer fallback", () => {
    expect(
      isSameOriginRequest(
        new Headers({ host: "crm.example.com", "x-forwarded-proto": "https" }),
        "http://0.0.0.0:3000/api/auth/login",
      ),
    ).toBe(true);
    expect(
      isSameOriginRequest(
        new Headers({
          host: "crm.example.com",
          "x-forwarded-proto": "https",
          "sec-fetch-site": "same-origin",
          origin: "https://crm.example.com",
        }),
        "http://0.0.0.0:3000/api/auth/login",
      ),
    ).toBe(true);
    expect(
      isSameOriginRequest(
        new Headers({
          host: "crm.example.com",
          "x-forwarded-proto": "https",
          "sec-fetch-site": "cross-site",
        }),
        "http://0.0.0.0:3000/api/auth/login",
      ),
    ).toBe(false);
    expect(
      isSameOriginRequest(
        new Headers({
          host: "crm.example.com",
          "x-forwarded-proto": "https",
          origin: "https://evil.example.com",
        }),
        "http://0.0.0.0:3000/api/auth/login",
      ),
    ).toBe(false);
    expect(
      isSameOriginRequest(
        new Headers({
          host: "crm.example.com",
          "x-forwarded-proto": "https",
          referer: "https://crm.example.com/settings",
        }),
        "http://0.0.0.0:3000/api/auth/revoke-all",
      ),
    ).toBe(true);
    expect(
      isSameOriginRequest(
        new Headers({
          host: "crm.example.com",
          "x-forwarded-proto": "https",
          referer: "https://evil.example.com/attack",
        }),
        "http://0.0.0.0:3000/api/auth/revoke-all",
      ),
    ).toBe(false);
  });

  it("classifies public vs protected paths", () => {
    expect(isPublicPath("/api/health")).toBe(true);
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/manifest.webmanifest")).toBe(true);
    expect(isPublicPath("/manifest.json")).toBe(false);
    expect(isPublicPath("/_next/static/chunks/app.js")).toBe(true);
    expect(isPublicPath("/_next/image")).toBe(false);
    expect(isPublicPath("/_next/image/test.png")).toBe(false);
    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/projects")).toBe(false);
    expect(isPublicPath("/api/export/payments")).toBe(false);
  });
});
