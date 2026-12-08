type BoundedBodyResult =
  { ok: true; buffer: Buffer } | { ok: false; reason: "too_large" | "read_failed" };

/**
 * Читает тело HTTP-запроса с жёстким потолком по байтам.
 * Защищает не только по заголовку `Content-Length`, но и при `Transfer-Encoding: chunked`,
 * прерывая поток сразу при превышении `maxBytes`.
 */
export async function readRequestBufferWithLimit(
  request: Request,
  maxBytes: number,
): Promise<BoundedBodyResult> {
  const rawLength = request.headers.get("content-length");
  if (rawLength !== null) {
    const contentLength = Number(rawLength);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return { ok: false, reason: "too_large" };
    }
  }

  const body = request.body;
  if (!body) {
    return { ok: true, buffer: Buffer.alloc(0) };
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return { ok: false, reason: "too_large" };
      }
      chunks.push(value);
    }
    return { ok: true, buffer: Buffer.concat(chunks, total) };
  } catch {
    return { ok: false, reason: "read_failed" };
  } finally {
    reader.releaseLock();
  }
}
