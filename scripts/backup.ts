import { backupDatabase } from "../src/lib/backup";

backupDatabase()
  .then((destination) => {
    console.log(destination ? `Бэкап создан: ${destination}` : "База ещё не создана.");
  })
  .catch((error) => {
    console.error("Не удалось создать бэкап:", error);
    process.exit(1);
  });
