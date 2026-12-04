import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { getDictionary, getLocaleFromRequest } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const dict = getDictionary(getLocaleFromRequest(request));
  const status = await getServerAuthStatus();

  if (status === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: dict.errors.serverMisconfigured },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (status === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: dict.errors.sessionExpired },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
