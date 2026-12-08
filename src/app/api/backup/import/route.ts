import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth";
import { getServerAuthStatus } from "@/lib/auth-server";
import { clearImportStaging, MAX_IMPORT_BYTES, stageUploadedDatabase } from "@/lib/backup-transfer";
import { readRequestBufferWithLimit } from "@/lib/http";
import { getDictionary, getLocaleFromRequest, type Dictionary } from "@/lib/i18n";

export const dynamic = "force-dynamic";

const MAX_MULTIPART_OVERHEAD = 1024 * 1024;

async function checkAuth(dict: Dictionary): Promise<NextResponse | null> {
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
  return null;
}

export async function POST(request: Request) {
  const locale = getLocaleFromRequest(request);
  const dict = getDictionary(locale);

  if (!isSameOriginRequest(request.headers, request.url)) {
    return NextResponse.json(
      { ok: false, error: dict.errors.crossOriginRejected },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const authError = await checkAuth(dict);
  if (authError) return authError;

  const maxBodyBytes = MAX_IMPORT_BYTES + MAX_MULTIPART_OVERHEAD;
  const bodyRead = await readRequestBufferWithLimit(request, maxBodyBytes);
  if (!bodyRead.ok) {
    if (bodyRead.reason === "too_large") {
      return NextResponse.json(
        {
          ok: false,
          error: dict.errors.importExceedsMax(Math.round(MAX_IMPORT_BYTES / (1024 * 1024))),
        },
        { status: 413, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { ok: false, error: dict.errors.importReadBodyFailed },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  let formData: FormData;
  try {
    const boundedRequest = new Request(request.url, {
      method: "POST",
      headers: { "content-type": contentType },
      body: new Uint8Array(bodyRead.buffer),
    });
    formData = await boundedRequest.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: dict.errors.importReadBodyFailed },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: dict.errors.importSelectFile },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (file.size > MAX_IMPORT_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: dict.errors.importExceedsMax(Math.round(MAX_IMPORT_BYTES / (1024 * 1024))),
      },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await stageUploadedDatabase(buffer, file.name, locale);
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

export async function DELETE(request: Request) {
  const dict = getDictionary(getLocaleFromRequest(request));

  if (!isSameOriginRequest(request.headers, request.url)) {
    return NextResponse.json(
      { ok: false, error: dict.errors.crossOriginRejected },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const authError = await checkAuth(dict);
  if (authError) return authError;

  clearImportStaging();
  return NextResponse.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
}
