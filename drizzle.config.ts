import os from "node:os";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

const dbPath =
  process.env.CRM_DB_PATH ?? path.join(os.homedir(), "Documents", "ColorCRM", "crm.db");

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "sqlite",
  dbCredentials: {
    url: dbPath,
  },
});
