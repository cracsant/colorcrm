import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stateFile = path.join(root, ".crm-server.json");

if (!fs.existsSync(stateFile)) {
  console.log("Приложение не запущено.");
  process.exit(0);
}

const { pid } = JSON.parse(fs.readFileSync(stateFile, "utf8"));

try {
  if (process.platform === "win32") {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    process.kill(pid, "SIGTERM");
  }
  console.log("Приложение остановлено.");
} catch {
  console.log("Процесс уже остановлен.");
}

fs.unlinkSync(stateFile);
