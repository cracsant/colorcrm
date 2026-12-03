import { NextResponse } from "next/server";
import { getPendingRestore } from "@/lib/restore";

export const dynamic = "force-dynamic";

const globalForLifecycle = globalThis as unknown as {
  __crmReady?: boolean;
};

export function GET() {
  if (globalForLifecycle.__crmReady === false || getPendingRestore()) {
    return NextResponse.json(
      { ok: false, starting: true },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "1" } },
    );
  }

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
