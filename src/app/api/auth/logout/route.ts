import { NextResponse } from "next/server";
import { isSameOriginRequest, isSecureRequest, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getDictionary, getLocaleFromRequest } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request.headers, request.url)) {
    const dict = getDictionary(getLocaleFromRequest(request));
    return NextResponse.json(
      { ok: false, error: dict.errors.crossOriginRejected },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const secure = isSecureRequest(request.headers, request.url);
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
  return response;
}
