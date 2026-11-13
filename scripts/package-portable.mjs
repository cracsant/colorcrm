import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(root, ".next", "standalone");

/**
 * Куда собирать. По умолчанию — dist\ColorCRM в репозитории (папка не коммитится).
 * CRM_PACKAGE_TARGET позволяет обновить установку, которая уже лежит в другом месте:
 * скрипт заменит app\, runtime\ и exe, но НЕ тронет data\ — там рабочие данные.
 */
const target = process.env.CRM_PACKAGE_TARGET
  ? path.resolve(process.env.CRM_PACKAGE_TARGET)
  : path.join(root, "dist", "ColorCRM");

function fail(message) {
  console.error("\n✖ " + message);
  process.exit(1);
}

function copyDir(from, to) {
  fs.cpSync(from, to, { recursive: true });
}

function findCsc() {
  const candidates = [
    "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",
    "C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe",
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function findNodeExe() {
  const candidates = [
    process.execPath,
    path.join(
      process.env.APPDATA ?? "",
      "CherryStudio",
      "Toolchain",
      "mise",
      "installs",
      "node",
      process.version.replace(/^v/, ""),
      "node.exe",
    ),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).size > 50 * 1024 * 1024) {
        return candidate;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function createShortcuts(exePath, workingDir) {
  const script = [
    "$ProgressPreference = 'SilentlyContinue'",
    "$ws = New-Object -ComObject WScript.Shell",
    `$target = '${exePath.replace(/'/g, "''")}'`,
    `$work = '${workingDir.replace(/'/g, "''")}'`,
    "$lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'ColorCRM.lnk'",
    "$sc = $ws.CreateShortcut($lnk)",
    "$sc.TargetPath = $target",
    "$sc.WorkingDirectory = $work",
    "$sc.IconLocation = \"$target,0\"",
    "$sc.WindowStyle = 1",
    "$sc.Description = 'ColorCRM — личная CRM колориста'",
    "$sc.Save()",
  ].join("\n");

  const encoded = Buffer.from(script, "utf16le").toString("base64");
  execFileSync("powershell.exe", ["-NoProfile", "-EncodedCommand", encoded], {
    stdio: "inherit",
  });
}

console.log("→ Сборка Next.js (standalone)…");
execSync("npm run build", { cwd: root, stdio: "inherit", shell: true });

if (!fs.existsSync(path.join(standalone, "server.js"))) {
  fail("Не найден .next/standalone/server.js. Проверьте output: 'standalone' в next.config.ts.");
}

const nodeExe = findNodeExe();
if (!nodeExe) {
  fail("Не найден node.exe для встраивания.");
}

const csc = findCsc();
if (!csc) {
  fail("Не найден csc.exe (.NET Framework 4.x).");
}

console.log("→ Сборка папки " + target + "…");

const dataDir = path.join(target, "data");
const keepData = process.env.CRM_PACKAGE_TARGET != null && fs.existsSync(dataDir);
const dataStash = path.join(root, ".tmp-data-stash");

// Пересборка в репозитории полностью очищает dist\ColorCRM, включая data\:
// там не должно быть ничего, кроме демо-данных.
//
// При обновлении чужой установки (CRM_PACKAGE_TARGET) data\ — это рабочие данные
// пользователя. Её нельзя ни стирать, ни копировать через промежуточную папку
// внутри установки: откладываем в сторону и возвращаем на место.
if (keepData) {
  fs.rmSync(dataStash, { recursive: true, force: true });
  fs.renameSync(dataDir, dataStash);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });

if (keepData) {
  fs.renameSync(dataStash, dataDir);
  console.log("  data\\ сохранена: обновление поверх существующей установки");
}

const appDir = path.join(target, "app");
copyDir(standalone, appDir);
copyDir(path.join(root, ".next", "static"), path.join(appDir, ".next", "static"));
copyDir(path.join(root, "public"), path.join(appDir, "public"));
copyDir(path.join(root, "drizzle"), path.join(appDir, "drizzle"));

const prebuilds = path.join(appDir, "node_modules", "better-sqlite3", "prebuilds");
if (fs.existsSync(prebuilds)) {
  for (const name of fs.readdirSync(prebuilds)) {
    if (name !== "win32-x64.node") fs.rmSync(path.join(prebuilds, name), { force: true });
  }
}

console.log("→ Встраивание Node.js…");
fs.mkdirSync(path.join(target, "runtime"), { recursive: true });
fs.copyFileSync(nodeExe, path.join(target, "runtime", "node.exe"));

console.log("→ Компиляция ColorCRM.exe…");
execFileSync(
  csc,
  [
    "/nologo",
    "/target:winexe",
    "/optimize+",
    "/codepage:65001",
    "/out:" + path.join(target, "ColorCRM.exe"),
    "/win32icon:" + path.join(root, "public", "ColorCRM.ico"),
    "/reference:System.dll",
    "/reference:System.Core.dll",
    "/reference:System.Management.dll",
    "/reference:System.Windows.Forms.dll",
    "/reference:System.Drawing.dll",
    path.join(root, "scripts", "launcher", "ColorCRM.cs"),
  ],
  { stdio: "inherit" },
);

fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(
  path.join(dataDir, "README.txt"),
  [
    "Здесь хранятся данные ColorCRM.",
    "",
    "crm.db        — база данных",
    "backups\\      — автоматические бэкапы (30 последних)",
    "logs\\         — логи запуска и сервера",
    "browser\\      — профиль окна Edge (кэш, можно удалить)",
    "",
    "Чтобы перенести данные на другой ПК, скопируйте всю папку ColorCRM целиком.",
    "Папку data\\ не удаляйте — в ней вся история.",
    "",
  ].join("\r\n"),
  "utf8",
);

fs.writeFileSync(
  path.join(target, "README.txt"),
  [
    "ColorCRM — портативная версия",
    "==============================",
    "",
    "Запуск: двойной клик по ColorCRM.exe.",
    "Закрытие: крестик окна — сервер остановится автоматически.",
    "",
    "Что внутри:",
    "  ColorCRM.exe  — лаунчер (запускает сервер и открывает окно)",
    "  app\\          — само приложение",
    "  runtime\\      — встроенный Node.js, устанавливать ничего не нужно",
    "  data\\         — база, бэкапы и логи",
    "",
    "Перенос на другой ПК:",
    "  1. Скопируйте папку ColorCRM целиком.",
    "  2. Запустите ColorCRM.exe.",
    "  3. Нужна Windows 10/11 x64 и Microsoft Edge (в Windows 11 есть по умолчанию).",
    "",
    "Обновление приложения:",
    "  Замените папку app\\ новой сборкой. Папку data\\ не трогайте.",
    "",
    "Резервная копия:",
    "  Достаточно скопировать data\\crm.db (или папку data\\backups).",
    "",
  ].join("\r\n"),
  "utf8",
);

fs.writeFileSync(
  path.join(target, "version.txt"),
  [
    "ColorCRM portable",
    "Версия: " + JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version,
    "Собрано: " + new Date().toISOString(),
    "Node: " + process.version,
    "Next.js: " + JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).dependencies.next,
    "",
  ].join("\r\n"),
  "utf8",
);

console.log("→ Создание ярлыков…");
createShortcuts(path.join(target, "ColorCRM.exe"), target);

const totalBytes = (function sizeOf(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += sizeOf(full);
    else total += fs.statSync(full).size;
  }
  return total;
})(target);

console.log("\n✔ Готово: " + target);
console.log("  Размер: " + (totalBytes / 1024 / 1024).toFixed(1) + " МБ");
console.log("  Ярлык на рабочем столе: ColorCRM");
