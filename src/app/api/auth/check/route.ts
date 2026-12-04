import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getServerAuthStatus();

  if (status === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: "Сервер не настроен: не задан CRM_PASSWORD" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (status === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: "Сессия истекла — войдите снова" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
