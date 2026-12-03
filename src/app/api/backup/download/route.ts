import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { isBackupName } from "@/lib/backup";
import { createLiveDatabaseSnapshot } from "@/lib/backup-transfer";
import { todayISO } from "@/lib/dates";
import { getBackupsDir } from "@/lib/paths";

export const dynamic = "force-dynamic";

function fileDownloadResponse(buffer: Buffer, filename: string): NextResponse {
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/x-sqlite3",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(buffer.byteLength),
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request) {
  const authStatus = await getServerAuthStatus();
  if (authStatus === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: "Сервер не настроен: не задан CRM_PASSWORD" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (authStatus === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: "Требуется авторизация" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = new URL(request.url);
  const name = searchParams.get("name");

  if (name !== null && name !== "") {
    if (!isBackupName(name)) {
      return NextResponse.json(
        { ok: false, error: "Неверное имя файла копии" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const fullPath = path.join(getBackupsDir(), name);
    if (!fs.existsSync(fullPath)) {
      return NextResponse.json(
        { ok: false, error: "Копия не найдена" },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const buffer = fs.readFileSync(fullPath);
    return fileDownloadResponse(buffer, name);
  }

  // Без параметра `name` снимаем свежий консистентный снимок живой базы через SQLite backup API.
  const snapshot = await createLiveDatabaseSnapshot();
  if (!snapshot) {
    return NextResponse.json(
      { ok: false, error: "База данных ещё не создана" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const buffer = fs.readFileSync(snapshot.filePath);
    return fileDownloadResponse(buffer, `colorcrm-${todayISO()}.db`);
  } finally {
    snapshot.cleanup();
  }
}
