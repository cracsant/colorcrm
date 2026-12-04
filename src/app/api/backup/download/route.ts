import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { isBackupName } from "@/lib/backup";
import { createLiveDatabaseSnapshot } from "@/lib/backup-transfer";
import { todayISO } from "@/lib/dates";
import { getBackupsDir } from "@/lib/paths";

export const dynamic = "force-dynamic";

function fileStreamResponse(filePath: string, filename: string, onDone?: () => void): NextResponse {
  const stat = fs.statSync(filePath);
  const nodeStream = fs.createReadStream(filePath);
  let cleaned = false;
  const finish = () => {
    if (cleaned) return;
    cleaned = true;
    onDone?.();
  };

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      nodeStream.on("data", (chunk) => {
        const bytes = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        controller.enqueue(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
      });
      nodeStream.on("end", () => {
        controller.close();
        finish();
      });
      nodeStream.on("error", (err) => {
        controller.error(err);
        finish();
      });
    },
    cancel() {
      nodeStream.destroy();
      finish();
    },
  });

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/x-sqlite3",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(stat.size),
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

    return fileStreamResponse(fullPath, name);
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
    return fileStreamResponse(snapshot.filePath, `colorcrm-${todayISO()}.db`, snapshot.cleanup);
  } catch (error) {
    snapshot.cleanup();
    throw error;
  }
}
