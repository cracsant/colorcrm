import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const iconDir = path.join(root, "assets", "icon");
const big = path.join(iconDir, "colorcrm.svg");
const small = path.join(iconDir, "colorcrm-small.svg");
const apple = path.join(iconDir, "colorcrm-apple.svg");

// До 48 px включительно берём упрощённую версию: тонкий шов и ромб
// на маленьком размере превращаются в грязь.
const SMALL_LIMIT = 48;

function sourceFor(size) {
  return size <= SMALL_LIMIT ? small : big;
}

async function png(size) {
  return sharp(sourceFor(size)).resize(size, size).png().toBuffer();
}

/**
 * Кадр ICO в формате 32-бит BMP. Windows надёжнее показывает маленькие
 * размеры из BMP, чем из PNG-кадров: PNG годится только для 256.
 */
async function bmpFrame(size) {
  const { data } = await sharp(sourceFor(size))
    .resize(size, size)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    pixels[i * 4 + 0] = data[i * 4 + 2]; // B
    pixels[i * 4 + 1] = data[i * 4 + 1]; // G
    pixels[i * 4 + 2] = data[i * 4 + 0]; // R
    pixels[i * 4 + 3] = data[i * 4 + 3]; // A
  }

  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // XOR + AND маска
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16);
  header.writeUInt32LE(size * size * 4, 20);

  const flipped = Buffer.alloc(pixels.length);
  const rowBytes = size * 4;
  for (let y = 0; y < size; y += 1) {
    pixels.copy(flipped, (size - 1 - y) * rowBytes, y * rowBytes, (y + 1) * rowBytes);
  }

  const maskRow = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRow * size);

  return Buffer.concat([header, flipped, mask]);
}

function buildIco(frames) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);

  let offset = 6 + 16 * frames.length;
  const entries = [];
  const datas = [];

  for (const frame of frames) {
    const entry = Buffer.alloc(16);
    entry[0] = frame.size >= 256 ? 0 : frame.size;
    entry[1] = frame.size >= 256 ? 0 : frame.size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(frame.data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += frame.data.length;
    entries.push(entry);
    datas.push(frame.data);
  }

  return Buffer.concat([header, ...entries, ...datas]);
}

const sizes = [16, 24, 32, 48, 64, 128, 256];
const frames = [];

for (const size of sizes) {
  frames.push({
    size,
    data: size >= 256 ? await png(size) : await bmpFrame(size),
  });
}

const ico = buildIco(frames);

fs.writeFileSync(path.join(root, "public", "ColorCRM.ico"), ico);
fs.writeFileSync(path.join(root, "src", "app", "favicon.ico"), ico);
fs.copyFileSync(big, path.join(root, "public", "ColorCRM.svg"));

await sharp(big).resize(512, 512).png().toFile(path.join(root, "public", "ColorCRM-512.png"));
await sharp(big).resize(256, 256).png().toFile(path.join(root, "src", "app", "icon.png"));
await sharp(apple).resize(180, 180).png().toFile(path.join(root, "src", "app", "apple-icon.png"));
await sharp(apple).resize(512, 512).png().toFile(path.join(root, "public", "icon-maskable-512.png"));

// Отдельные PNG для панели задач: Chromium охотнее берёт точный размер,
// чем масштабирует кадр из .ico.
for (const size of [32, 48, 96, 192]) {
  await sharp(sourceFor(size)).resize(size, size).png().toFile(
    path.join(root, "public", `icon-${size}.png`),
  );
}

console.log(
  "✔ Иконки: favicon.ico, ColorCRM.ico (" +
    sizes.join(", ") +
    "), PNG 512/maskable 512/256/180/32/48/96/192",
);
