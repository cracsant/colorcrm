import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDataDir } from "./paths";

export const SESSION_COOKIE_NAME = "crm_session";
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const AUTH_SECRET_FILE = ".auth-secret";
const MAX_CLOCK_SKEW_MS = 60_000;

type EnabledAuthConfig = {
  mode: "enabled";
  username: string | null;
  password: string;
};

type AuthConfig = { mode: "disabled" } | { mode: "misconfigured" } | EnabledAuthConfig;

function isTruthyFlag(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

/**
 * Определяет режим авторизации по переменным окружения:
 * - если задан `CRM_PASSWORD` → авторизация активна (с логином или без);
 * - если `CRM_REQUIRE_AUTH=true`, но пароль пуст → мисконфигурация (отказ в доступе);
 * - иначе (локальная разработка) → авторизация отключена.
 */
export function getAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig {
  const requireAuth = isTruthyFlag(env.CRM_REQUIRE_AUTH);
  const rawPassword = env.CRM_PASSWORD ?? "";
  const hasPassword = rawPassword.trim().length > 0;

  if (hasPassword) {
    const rawUsername = env.CRM_USERNAME?.trim() ?? "";
    return {
      mode: "enabled",
      username: rawUsername.length > 0 ? rawUsername : null,
      password: rawPassword,
    };
  }

  if (requireAuth) {
    return { mode: "misconfigured" };
  }

  return { mode: "disabled" };
}

export function getAuthSecretPath(dataDir: string = getDataDir()): string {
  return path.join(dataDir, AUTH_SECRET_FILE);
}

/**
 * Читает секрет подписи сессий из `/data/.auth-secret`.
 * Не кэшируется навсегда: удаление файла мгновенно сбрасывает все сессии.
 */
function readAuthSecret(dataDir: string = getDataDir()): string | null {
  try {
    const raw = fs.readFileSync(getAuthSecretPath(dataDir), "utf8").trim();
    return raw.length >= 32 ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Возвращает существующий секрет или атомарно создаёт новый 32-байтный ключ
 * с правами `0600`. Безопасен при параллельных запросах на первом старте.
 */
export function getOrCreateAuthSecret(dataDir: string = getDataDir()): string {
  const existing = readAuthSecret(dataDir);
  if (existing) return existing;

  fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = getAuthSecretPath(dataDir);
  const generated = crypto.randomBytes(32).toString("hex");

  try {
    fs.writeFileSync(secretPath, `${generated}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
    try {
      fs.chmodSync(secretPath, 0o600);
    } catch {
      // Файловая система может не поддерживать chmod.
    }
    return generated;
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "EEXIST") {
      const concurrent = readAuthSecret(dataDir);
      if (concurrent) return concurrent;
      // Файл существует, но пустой/повреждён — перезаписываем.
      fs.writeFileSync(secretPath, `${generated}\n`, { encoding: "utf8", mode: 0o600 });
      try {
        fs.chmodSync(secretPath, 0o600);
      } catch {
        // ignore
      }
      return generated;
    }
    throw error;
  }
}

/** Сравнение строк за постоянное время через SHA-256 + `timingSafeEqual`. */
function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Проверяет логин и пароль. Оба сравнения выполняются без короткого замыкания,
 * чтобы по времени ответа нельзя было угадать, какое поле не совпало.
 */
export function verifyCredentials(
  input: { username?: string; password: string },
  config: Pick<EnabledAuthConfig, "username" | "password">,
): boolean {
  const passwordOk = timingSafeEqualStrings(input.password, config.password);
  if (config.username === null) return passwordOk;
  const usernameOk = timingSafeEqualStrings((input.username ?? "").trim(), config.username);
  return usernameOk && passwordOk;
}

/**
 * Ключ подписи cookie зависит одновременно от `.auth-secret` и от текущих
 * `CRM_USERNAME` / `CRM_PASSWORD`. Смена логина, пароля или удаление файла
 * автоматически аннулируют все выданные ранее сессии.
 */
function deriveSigningKey(
  secret: string,
  config: Pick<EnabledAuthConfig, "username" | "password">,
): Buffer {
  return crypto
    .createHmac("sha256", secret)
    .update(`colorcrm-session-v1\0${config.username ?? ""}\0${config.password}`, "utf8")
    .digest();
}

export function createSessionToken(
  config: Pick<EnabledAuthConfig, "username" | "password">,
  options?: { dataDir?: string; now?: number },
): string {
  const secret = getOrCreateAuthSecret(options?.dataDir);
  const issuedAt = options?.now ?? Date.now();
  const expiresAt = issuedAt + SESSION_MAX_AGE_SECONDS * 1000;
  const nonce = crypto.randomBytes(16).toString("hex");
  const payload = `${issuedAt}.${expiresAt}.${nonce}`;
  const key = deriveSigningKey(secret, config);
  const signature = crypto.createHmac("sha256", key).update(payload, "utf8").digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  config: Pick<EnabledAuthConfig, "username" | "password">,
  options?: { dataDir?: string; now?: number },
): boolean {
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [issuedStr, expiresStr, nonce, providedSig] = parts;
  if (!issuedStr || !expiresStr || !nonce || !providedSig) return false;

  const issuedAt = Number(issuedStr);
  const expiresAt = Number(expiresStr);
  if (!Number.isInteger(issuedAt) || !Number.isInteger(expiresAt)) return false;
  if (issuedAt <= 0 || expiresAt <= issuedAt) return false;

  const now = options?.now ?? Date.now();
  if (now >= expiresAt || issuedAt > now + MAX_CLOCK_SKEW_MS) return false;

  const secret = readAuthSecret(options?.dataDir);
  if (!secret) return false;

  const payload = `${issuedStr}.${expiresStr}.${nonce}`;
  const key = deriveSigningKey(secret, config);
  const expectedSig = crypto.createHmac("sha256", key).update(payload, "utf8").digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/** Защита от open-redirect: допускает только внутренние пути вида `/projects?...`. */
export function sanitizeNextPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/";
  }
  if (/[\r\n\t\0]/.test(trimmed)) return "/";
  if (trimmed === "/login" || trimmed.startsWith("/login?")) return "/";
  return trimmed;
}

export function isSecureRequest(headers: Pick<Headers, "get">, url?: string): boolean {
  const forwardedProto = headers.get("x-forwarded-proto");
  if (forwardedProto) {
    const first = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (first === "https") return true;
    if (first === "http") return false;
  }
  if (url) {
    try {
      return new URL(url).protocol === "https:";
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Вычисляет внешний origin (схема + хост) с учётом reverse proxy (`X-Forwarded-Host` / `Host`
 * и `X-Forwarded-Proto`), чтобы редиректы в Docker никогда не уходили на `0.0.0.0:3000`.
 */
export function getPublicOrigin(headers: Pick<Headers, "get">, fallbackOrigin: string): string {
  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headers.get("host")?.split(",")[0]?.trim();
  if (!host) return fallbackOrigin;

  const proto = isSecureRequest(headers, fallbackOrigin) ? "https" : "http";
  try {
    return new URL(`${proto}://${host}`).origin;
  } catch {
    return fallbackOrigin;
  }
}

export function extractClientIp(headers: Pick<Headers, "get">): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

const PUBLIC_EXACT_PATHS = new Set([
  "/api/health",
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/manifest.webmanifest",
  "/manifest.json",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  "/icon-32.png",
  "/icon-48.png",
  "/icon-96.png",
  "/icon-192.png",
  "/ColorCRM-512.png",
  "/ColorCRM.ico",
  "/ColorCRM.svg",
]);

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/_next/static/") || pathname.startsWith("/_next/image/")) return true;
  return false;
}

type RateLimitRecord = {
  failures: number;
  windowStart: number;
  blockedUntil: number;
};

type RateLimitOptions = {
  maxAttempts?: number;
  windowMs?: number;
  blockMs?: number;
  maxKeys?: number;
};

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_BLOCK_MS = 5 * 60 * 1000;
const DEFAULT_MAX_KEYS = 1000;

/**
 * Простой in-memory rate-limit по IP на неудачные попытки входа.
 * После `maxAttempts` ошибок в окне `windowMs` блокирует IP на `blockMs`.
 */
export class LoginRateLimiter {
  private readonly records = new Map<string, RateLimitRecord>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly blockMs: number;
  private readonly maxKeys: number;

  constructor(options?: RateLimitOptions) {
    this.maxAttempts = options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
    this.blockMs = options?.blockMs ?? DEFAULT_BLOCK_MS;
    this.maxKeys = options?.maxKeys ?? DEFAULT_MAX_KEYS;
  }

  private prune(now: number): void {
    for (const [key, rec] of this.records) {
      const expiredBlock = rec.blockedUntil > 0 && now >= rec.blockedUntil;
      const expiredWindow = rec.blockedUntil === 0 && now - rec.windowStart >= this.windowMs;
      if (expiredBlock || expiredWindow) {
        this.records.delete(key);
      }
    }
    while (this.records.size >= this.maxKeys) {
      const oldest = this.records.keys().next().value;
      if (oldest === undefined) break;
      this.records.delete(oldest);
    }
  }

  check(
    key: string,
    now: number = Date.now(),
  ): { allowed: true } | { allowed: false; retryAfterSec: number } {
    const rec = this.records.get(key);
    if (!rec) return { allowed: true };

    if (rec.blockedUntil > now) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((rec.blockedUntil - now) / 1000)),
      };
    }

    if (rec.blockedUntil > 0 && now >= rec.blockedUntil) {
      this.records.delete(key);
      return { allowed: true };
    }

    if (now - rec.windowStart >= this.windowMs) {
      this.records.delete(key);
      return { allowed: true };
    }

    return { allowed: true };
  }

  recordFailure(
    key: string,
    now: number = Date.now(),
  ): { blocked: boolean; retryAfterSec: number; remaining: number } {
    const existing = this.records.get(key);
    let rec: RateLimitRecord;

    if (
      !existing ||
      now - existing.windowStart >= this.windowMs ||
      (existing.blockedUntil > 0 && now >= existing.blockedUntil)
    ) {
      if (this.records.size >= this.maxKeys) this.prune(now);
      rec = { failures: 1, windowStart: now, blockedUntil: 0 };
    } else {
      rec = {
        failures: existing.failures + 1,
        windowStart: existing.windowStart,
        blockedUntil: existing.blockedUntil,
      };
    }

    if (rec.failures >= this.maxAttempts) {
      rec.blockedUntil = now + this.blockMs;
      this.records.set(key, rec);
      return {
        blocked: true,
        retryAfterSec: Math.max(1, Math.ceil(this.blockMs / 1000)),
        remaining: 0,
      };
    }

    this.records.set(key, rec);
    return {
      blocked: false,
      retryAfterSec: 0,
      remaining: this.maxAttempts - rec.failures,
    };
  }

  reset(key: string): void {
    this.records.delete(key);
  }
}

const globalForRateLimit = globalThis as unknown as {
  __crmLoginRateLimiter?: LoginRateLimiter;
};

export function getLoginRateLimiter(): LoginRateLimiter {
  if (!globalForRateLimit.__crmLoginRateLimiter) {
    globalForRateLimit.__crmLoginRateLimiter = new LoginRateLimiter();
  }
  return globalForRateLimit.__crmLoginRateLimiter;
}
