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
 * - если задан `CRM_PASSWORD` (или читается `CRM_PASSWORD_FILE`) → авторизация активна;
 * - если `CRM_REQUIRE_AUTH=true`, но пароль пуст → мисконфигурация (отказ в доступе);
 * - иначе (локальная разработка) → авторизация отключена.
 */
function readPasswordFromFile(filePath: string | undefined): string {
  const trimmedPath = filePath?.trim();
  if (!trimmedPath) return "";
  try {
    return fs.readFileSync(trimmedPath, "utf8").replace(/[\r\n]+$/, "");
  } catch {
    return "";
  }
}

export function getAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig {
  const requireAuth = isTruthyFlag(env.CRM_REQUIRE_AUTH);
  const directPassword = env.CRM_PASSWORD ?? "";
  const rawPassword =
    directPassword.trim().length > 0 ? directPassword : readPasswordFromFile(env.CRM_PASSWORD_FILE);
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

/**
 * Атомарно перевыпускает секрет подписи сессий, делая все старые cookie недействительными.
 */
export function rotateAuthSecret(dataDir: string = getDataDir()): string {
  fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = getAuthSecretPath(dataDir);
  const tmpPath = path.join(dataDir, `.auth-secret.tmp-${crypto.randomBytes(8).toString("hex")}`);
  const generated = crypto.randomBytes(32).toString("hex");

  try {
    fs.writeFileSync(tmpPath, `${generated}\n`, { encoding: "utf8", mode: 0o600 });
    try {
      fs.chmodSync(tmpPath, 0o600);
    } catch {
      // ignore
    }
    fs.renameSync(tmpPath, secretPath);
    try {
      fs.chmodSync(secretPath, 0o600);
    } catch {
      // ignore
    }
    return generated;
  } catch (error) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore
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
  // Крайний правый элемент X-Forwarded-For выставляет ближайший reverse proxy
  // (Caddy / Nginx), поэтому он приоритетнее X-Real-Ip, который Caddy не перезаписывает.
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const parts = forwardedFor
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const rightmost = parts.at(-1);
    if (rightmost) return rightmost;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "local";
}

/**
 * Защита от CSRF на мутирующих API-маршрутах: проверяет `Sec-Fetch-Site`, `Origin`
 * и (как запасной вариант при отсутствии `Origin`) `Referer`.
 * Запросы без этих заголовков (curl/CLI) не блокируются.
 */
export function isSameOriginRequest(
  headers: Pick<Headers, "get">,
  fallbackOrigin: string,
): boolean {
  const secFetchSite = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  const origin = headers.get("origin")?.trim();
  if (origin) {
    if (origin === "null") return false;
    try {
      const originValue = new URL(origin).origin;
      const expectedOrigin = getPublicOrigin(headers, fallbackOrigin);
      return originValue === expectedOrigin;
    } catch {
      return false;
    }
  }

  const referer = headers.get("referer")?.trim();
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      const expectedOrigin = getPublicOrigin(headers, fallbackOrigin);
      return refererOrigin === expectedOrigin;
    } catch {
      return false;
    }
  }

  return true;
}

const PUBLIC_EXACT_PATHS = new Set([
  "/api/health",
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icon.png",
  "/apple-icon.png",
  "/icon-32.png",
  "/icon-48.png",
  "/icon-96.png",
  "/icon-192.png",
  "/ColorCRM-512.png",
  "/icon-maskable-512.png",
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
  globalMaxAttempts?: number;
  globalWindowMs?: number;
  globalBlockMs?: number;
};

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_BLOCK_MS = 5 * 60 * 1000;
const DEFAULT_MAX_KEYS = 1000;
const DEFAULT_GLOBAL_MAX_ATTEMPTS = 25;
const DEFAULT_GLOBAL_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_GLOBAL_BLOCK_MS = 5 * 60 * 1000;

/**
 * In-memory rate-limit по IP и глобально на неудачные попытки входа.
 * После `maxAttempts` ошибок с одного IP (или `globalMaxAttempts` суммарно)
 * временно блокирует дальнейшие попытки.
 */
export class LoginRateLimiter {
  private readonly records = new Map<string, RateLimitRecord>();
  private globalRecord: RateLimitRecord | null = null;
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly blockMs: number;
  private readonly maxKeys: number;
  private readonly globalMaxAttempts: number;
  private readonly globalWindowMs: number;
  private readonly globalBlockMs: number;

  constructor(options?: RateLimitOptions) {
    this.maxAttempts = options?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
    this.blockMs = options?.blockMs ?? DEFAULT_BLOCK_MS;
    this.maxKeys = options?.maxKeys ?? DEFAULT_MAX_KEYS;
    this.globalMaxAttempts = options?.globalMaxAttempts ?? DEFAULT_GLOBAL_MAX_ATTEMPTS;
    this.globalWindowMs = options?.globalWindowMs ?? DEFAULT_GLOBAL_WINDOW_MS;
    this.globalBlockMs = options?.globalBlockMs ?? DEFAULT_GLOBAL_BLOCK_MS;
  }

  private prune(now: number): void {
    for (const [key, rec] of this.records) {
      const expiredBlock = rec.blockedUntil > 0 && now >= rec.blockedUntil;
      const expiredWindow = rec.blockedUntil === 0 && now - rec.windowStart >= this.windowMs;
      if (expiredBlock || expiredWindow) {
        this.records.delete(key);
      }
    }
    // Сначала вытесняем незаблокированные записи, чтобы поток фейковых IP не сбросил активную блокировку.
    if (this.records.size >= this.maxKeys) {
      for (const [key, rec] of this.records) {
        if (this.records.size < this.maxKeys) break;
        if (rec.blockedUntil <= now) {
          this.records.delete(key);
        }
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
    if (this.globalRecord) {
      if (this.globalRecord.blockedUntil > now) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((this.globalRecord.blockedUntil - now) / 1000)),
        };
      }
      if (
        (this.globalRecord.blockedUntil > 0 && now >= this.globalRecord.blockedUntil) ||
        now - this.globalRecord.windowStart >= this.globalWindowMs
      ) {
        this.globalRecord = null;
      }
    }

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
    }
    this.records.set(key, rec);

    if (
      !this.globalRecord ||
      now - this.globalRecord.windowStart >= this.globalWindowMs ||
      (this.globalRecord.blockedUntil > 0 && now >= this.globalRecord.blockedUntil)
    ) {
      this.globalRecord = { failures: 1, windowStart: now, blockedUntil: 0 };
    } else {
      this.globalRecord = {
        failures: this.globalRecord.failures + 1,
        windowStart: this.globalRecord.windowStart,
        blockedUntil: this.globalRecord.blockedUntil,
      };
    }

    if (this.globalRecord.failures >= this.globalMaxAttempts) {
      this.globalRecord.blockedUntil = now + this.globalBlockMs;
    }

    const ipBlocked = rec.blockedUntil > now;
    const globalBlocked = this.globalRecord.blockedUntil > now;
    if (ipBlocked || globalBlocked) {
      const blockedUntil = Math.max(rec.blockedUntil, this.globalRecord.blockedUntil);
      return {
        blocked: true,
        retryAfterSec: Math.max(1, Math.ceil((blockedUntil - now) / 1000)),
        remaining: 0,
      };
    }

    return {
      blocked: false,
      retryAfterSec: 0,
      remaining: Math.max(0, this.maxAttempts - rec.failures),
    };
  }

  reset(key: string): void {
    this.records.delete(key);
    this.globalRecord = null;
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
