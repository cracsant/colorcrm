import { runMigrations } from "../src/lib/db/migrate";

runMigrations();
console.log("Миграции применены.");
