import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { isBackupName } from "@/lib/backup";
import { createLiveDatabaseSnapshot } from "@/lib/backup-transfer";
import { todayISO } from "@/lib/dates";
import { getDictionary, getLocaleFromRequest } from "@/lib/i18n";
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
        if (controller.desiredSize !== null && controller.desiredSize <= 0) {
          nodeStream.pause();
        }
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
    pull() {
      nodeStream.resume();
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
  const dict = getDictionary(getLocaleFromRequest(request));
  const authStatus = await getServerAuthStatus();
  if (authStatus === "misconfigured") {
    return NextResponse.json(
      { ok: false, error: dict.errors.serverMisconfigured },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (authStatus === "unauthenticated") {
    return NextResponse.json(
      { ok: false, error: dict.errors.authRequired },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = new URL(request.url);
  const name = searchParams.get("name");

  if (name !== null && name !== "") {
    if (!isBackupName(name)) {
      return NextResponse.json(
        { ok: false, error: dict.errors.backupInvalidName },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const fullPath = path.join(getBackupsDir(), name);
    let isRegularFile = false;
    try {
      isRegularFile = fs.lstatSync(fullPath).isFile();
    } catch {
      isRegularFile = false;
    }
    if (!isRegularFile) {
      return NextResponse.json(
        { ok: false, error: dict.errors.backupNotFound },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    return fileStreamResponse(fullPath, name);
  }

  const snapshot = await createLiveDatabaseSnapshot();
  if (!snapshot) {
    return NextResponse.json(
      { ok: false, error: dict.errors.dbNotCreatedYet },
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
