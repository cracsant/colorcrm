import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stateFile = path.join(root, ".crm-server.json");
const logFile = path.join(root, "crm-server.log");
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const buildId = path.join(root, ".next", "BUILD_ID");

if (!fs.existsSync(buildId)) {
  console.error("Сборка не найдена. Сначала выполните: npm run build");
  process.exit(1);
}

if (!fs.existsSync(nextBin)) {
  console.error("Зависимости не установлены. Сначала выполните: npm install");
  process.exit(1);
}

async function isOurApp(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/`, {
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return false;
    return (await response.text()).includes("ColorCRM");
  } catch {
    return false;
  }
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "127.0.0.1");
  });
}

function openWindow(port) {
  if (process.env.CRM_NO_OPEN === "1") return;
  const url = `http://127.0.0.1:${port}`;

  if (process.platform === "win32") {
    const edgePaths = [
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    ];
    const edge = edgePaths.find((candidate) => fs.existsSync(candidate));

    if (edge) {
      spawn(edge, [`--app=${url}`], { detached: true, stdio: "ignore" }).unref();
      return;
    }

    execFileSync("cmd", ["/c", "start", "", url], { stdio: "ignore" });
    return;
  }

  execFileSync(process.platform === "darwin" ? "open" : "xdg-open", [url], { stdio: "ignore" });
}

async function waitForApp(port, timeoutMs = 25000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await isOurApp(port)) return true;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}

const existing = fs.existsSync(stateFile)
  ? JSON.parse(fs.readFileSync(stateFile, "utf8"))
  : null;

if (existing?.port && (await isOurApp(existing.port))) {
  openWindow(existing.port);
  process.exit(0);
}

for (let candidate = 3000; candidate <= 3010; candidate += 1) {
  if (await isOurApp(candidate)) {
    openWindow(candidate);
    process.exit(0);
  }
}

let port = 3000;
while (!(await isPortFree(port)) && !(await isOurApp(port))) {
  port += 1;
}

if (await isOurApp(port)) {
  openWindow(port);
  process.exit(0);
}

const log = fs.openSync(logFile, "a");
const child = spawn(
  process.execPath,
  [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
  {
    cwd: root,
    detached: true,
    stdio: ["ignore", log, log],
    env: process.env,
  },
);
child.unref();

fs.writeFileSync(stateFile, JSON.stringify({ pid: child.pid, port }, null, 2));

if (!(await waitForApp(port))) {
  console.error("Приложение не запустилось. Смотрите crm-server.log");
  process.exit(1);
}

openWindow(port);
