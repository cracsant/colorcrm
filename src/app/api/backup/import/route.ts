import { NextResponse } from "next/server";
import { getServerAuthStatus } from "@/lib/auth-server";
import { clearImportStaging, MAX_IMPORT_BYTES, stageUploadedDatabase } from "@/lib/backup-transfer";

export const dynamic = "force-dynamic";

async function checkAuth(): Promise<NextResponse | null> {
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
  return null;
}

export async function POST(request: Request) {
  const authError = await checkAuth();
  if (authError) return authError;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Не удалось прочитать загруженный файл" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Выберите файл базы .db" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: `Файл превышает максимальный размер (${Math.round(MAX_IMPORT_BYTES / (1024 * 1024))} МБ)`,
      },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await stageUploadedDatabase(buffer, file.name);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { ok: true, preview: result.preview },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE() {
  const authError = await checkAuth();
  if (authError) return authError;

  clearImportStaging();
  return NextResponse.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
