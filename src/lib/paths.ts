import os from "node:os";
import path from "node:path";

export function getDataDir(): string {
  if (process.env.CRM_DATA_DIR) return process.env.CRM_DATA_DIR;
  return path.join(os.homedir(), "Documents", "ColorCRM");
}

export function getDbPath(): string {
  if (process.env.CRM_DB_PATH) return process.env.CRM_DB_PATH;
  return path.join(getDataDir(), "crm.db");
}

export function getBackupsDir(): string {
  return path.join(getDataDir(), "backups");
}
