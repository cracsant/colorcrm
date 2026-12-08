import { describe, expect, it } from "vitest";
import { readRequestBufferWithLimit } from "./http";

describe("readRequestBufferWithLimit", () => {
  it("reads normal request body within limit", async () => {
    const req = new Request("http://localhost/test", {
      method: "POST",
      body: JSON.stringify({ ok: true }),
    });
    const res = await readRequestBufferWithLimit(req, 1024);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.buffer.toString("utf8")).toBe('{"ok":true}');
    }
  });

  it("rejects immediately when Content-Length exceeds maxBytes", async () => {
    const req = new Request("http://localhost/test", {
      method: "POST",
      headers: { "content-length": "9999" },
      body: "small",
    });
    const res = await readRequestBufferWithLimit(req, 100);
    expect(res).toEqual({ ok: false, reason: "too_large" });
  });

  it("rejects chunked streams without Content-Length once byte limit is exceeded", async () => {
    let chunksSent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksSent += 1;
        if (chunksSent <= 10) {
          controller.enqueue(new Uint8Array(64).fill(0x61));
        } else {
          controller.close();
        }
      },
    });
    const req = new Request("http://localhost/test", {
      method: "POST",
      body: stream,
      duplex: "half",
    } as RequestInit);

    const res = await readRequestBufferWithLimit(req, 150);
    expect(res).toEqual({ ok: false, reason: "too_large" });
    // Поток должен быть отменён сразу после превышения (3 чанка по 64 = 192 > 150), не дожидаясь всех 10.
    expect(chunksSent).toBeLessThan(10);
  });

  it("returns empty buffer when body is null", async () => {
    const req = new Request("http://localhost/test", { method: "GET" });
    const res = await readRequestBufferWithLimit(req, 100);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.buffer.byteLength).toBe(0);
    }
  });
});
