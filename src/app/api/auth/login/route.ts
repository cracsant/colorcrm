import { NextResponse } from "next/server";
import {
  createSessionToken,
  extractClientIp,
  getAuthConfig,
  getLoginRateLimiter,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifyCredentials,
} from "@/lib/auth";
import { logMisconfiguredAuthOnce } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

function formatRetryMessage(retryAfterSec: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return `Слишком много неудачных попыток. Попробуйте через ${minutes} мин.`;
}

async function parseCredentials(
  request: Request,
): Promise<{ username: string; password: string } | null> {
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      return {
        username: typeof body.username === "string" ? body.username : "",
        password: typeof body.password === "string" ? body.password : "",
      };
    }
    if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const form = await request.formData();
      return {
        username: String(form.get("username") ?? ""),
        password: String(form.get("password") ?? ""),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(request: Request) {
  const auth = getAuthConfig();

  if (auth.mode === "disabled") {
    return NextResponse.json({ ok: true });
  }

  if (auth.mode === "misconfigured") {
    logMisconfiguredAuthOnce();
    return NextResponse.json(
      { ok: false, error: "Сервер не настроен: не задан CRM_PASSWORD" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ip = extractClientIp(request.headers);
  const limiter = getLoginRateLimiter();
  const limitCheck = limiter.check(ip);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      { ok: false, error: formatRetryMessage(limitCheck.retryAfterSec) },
      {
        status: 429,
        headers: {
          "Retry-After": String(limitCheck.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const credentials = await parseCredentials(request);
  if (!credentials) {
    return NextResponse.json(
      { ok: false, error: "Неверный формат запроса" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const valid = verifyCredentials(credentials, auth);
  if (!valid) {
    const outcome = limiter.recordFailure(ip);
    if (outcome.blocked) {
      return NextResponse.json(
        { ok: false, error: formatRetryMessage(outcome.retryAfterSec) },
        {
          status: 429,
          headers: {
            "Retry-After": String(outcome.retryAfterSec),
            "Cache-Control": "no-store",
          },
        },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Неверный логин или пароль" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  limiter.reset(ip);

  const token = createSessionToken(auth);
  const secure = isSecureRequest(request.headers, request.url);

  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
}
