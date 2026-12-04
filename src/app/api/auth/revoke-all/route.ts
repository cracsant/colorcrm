import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAuthConfig,
  isSameOriginRequest,
  isSecureRequest,
  rotateAuthSecret,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth";
import { getServerAuthStatus } from "@/lib/auth-server";
import { getDictionary, getLocaleFromRequest } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const dict = getDictionary(getLocaleFromRequest(request));

  if (!isSameOriginRequest(request.headers, request.url)) {
    return NextResponse.json(
      { ok: false, error: dict.errors.crossOriginRejected },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const status = await getServerAuthStatus();
  if (status === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: dict.errors.serverMisconfigured },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (status === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: dict.errors.authRequired },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const auth = getAuthConfig();
  if (auth.mode !== "enabled") {
    return NextResponse.json(
      { ok: false, error: dict.errors.authDisabledInDev },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  rotateAuthSecret();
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
