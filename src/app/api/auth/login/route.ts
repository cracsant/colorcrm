import { NextResponse } from "next/server";
import {
  createSessionToken,
  extractClientIp,
  getAuthConfig,
  getLoginRateLimiter,
  isSameOriginRequest,
  isSecureRequest,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifyCredentials,
} from "@/lib/auth";
import { logMisconfiguredAuthOnce } from "@/lib/auth-server";
import { readRequestBufferWithLimit } from "@/lib/http";
import { getDictionary, getLocaleFromRequest, type Dictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

const MAX_LOGIN_BODY_BYTES = 4096;
const MAX_USERNAME_LEN = 256;
const MAX_PASSWORD_LEN = 512;

function formatRetryMessage(retryAfterSec: number, dict: Dictionary): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return dict.errors.rateLimitWait(minutes);
}

async function parseCredentials(
  request: Request,
  dict: Dictionary,
): Promise<
  { ok: true; username: string; password: string } | { ok: false; status: 400 | 413; error: string }
> {
  const contentType = request.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const isUrlEncoded = contentType.includes("application/x-www-form-urlencoded");
  const isMultipart = contentType.includes("multipart/form-data");
  if (!isJson && !isUrlEncoded && !isMultipart) {
    return { ok: false, status: 400, error: dict.errors.invalidRequestFormat };
  }

  const read = await readRequestBufferWithLimit(request, MAX_LOGIN_BODY_BYTES);
  if (!read.ok) {
    if (read.reason === "too_large") {
      return { ok: false, status: 413, error: dict.errors.bodyTooLarge };
    }
    return { ok: false, status: 400, error: dict.errors.invalidRequestFormat };
  }

  try {
    let username = "";
    let password = "";

    if (isJson) {
      const body = JSON.parse(read.buffer.toString("utf8")) as Record<string, unknown>;
      username = typeof body?.username === "string" ? body.username : "";
      password = typeof body?.password === "string" ? body.password : "";
    } else if (isUrlEncoded) {
      const params = new URLSearchParams(read.buffer.toString("utf8"));
      username = params.get("username") ?? "";
      password = params.get("password") ?? "";
    } else {
      const boundedRequest = new Request(request.url, {
        method: "POST",
        headers: { "content-type": contentType },
        body: new Uint8Array(read.buffer),
      });
      const form = await boundedRequest.formData();
      username = String(form.get("username") ?? "");
      password = String(form.get("password") ?? "");
    }

    if (username.length > MAX_USERNAME_LEN || password.length > MAX_PASSWORD_LEN) {
      return { ok: false, status: 400, error: dict.errors.credentialsTooLong };
    }
    return { ok: true, username, password };
  } catch {
    return { ok: false, status: 400, error: dict.errors.invalidRequestFormat };
  }
}

export async function POST(request: Request) {
  const dict = getDictionary(getLocaleFromRequest(request));

  if (!isSameOriginRequest(request.headers, request.url)) {
    return NextResponse.json(
      { ok: false, error: dict.errors.crossOriginRejected },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_LOGIN_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: dict.errors.bodyTooLarge },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  const auth = getAuthConfig();

  if (auth.mode === "disabled") {
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  }

  if (auth.mode === "misconfigured") {
    logMisconfiguredAuthOnce();
    return NextResponse.json(
      { ok: false, error: dict.errors.serverMisconfigured },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ip = extractClientIp(request.headers);
  const limiter = getLoginRateLimiter();
  const limitCheck = limiter.check(ip);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      { ok: false, error: formatRetryMessage(limitCheck.retryAfterSec, dict) },
      {
        status: 429,
        headers: {
          "Retry-After": String(limitCheck.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const parsed = await parseCredentials(request, dict);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.error },
      { status: parsed.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const valid = verifyCredentials(parsed, auth);
  if (!valid) {
    const outcome = limiter.recordFailure(ip);
    if (outcome.blocked) {
      return NextResponse.json(
        { ok: false, error: formatRetryMessage(outcome.retryAfterSec, dict) },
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
      { ok: false, error: dict.errors.invalidCredentials },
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
