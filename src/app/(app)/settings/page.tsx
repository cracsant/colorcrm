import { AlertTriangle, Database, FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BackupButton, CopyPath } from "@/components/backup-button";
import { CancelRestoreButton, RestoreBackupButton } from "@/components/restore-backup";
import { listBackups } from "@/lib/backup";
import { getBackupsDir, getDbPath } from "@/lib/paths";
import { getPendingRestore } from "@/lib/restore";
import packageJson from "../../../../package.json";

function formatStamp(mtime: number): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(mtime));
}

export default function SettingsPage() {
  const dbPath = getDbPath();
  const backupsDir = getBackupsDir();
  const backups = listBackups();
  const pending = getPendingRestore();

  return (
    <div className="max-w-4xl">
      <PageHeader title="Настройки" description="Данные, резервные копии и версия" />

      <div className="space-y-4">
        {pending ? (
          <Card className="border-warning/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-warning">
                <AlertTriangle className="h-4 w-4" /> Заказано восстановление
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                База будет заменена копией <span className="font-medium">{pending.source}</span> при
                следующем запуске приложения. Сейчас данные ещё не тронуты.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <CancelRestoreButton />
                <span className="text-xs text-muted">
                  Отмена безопасна: заказанная копия просто не будет применена.
                </span>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-accent" /> Данные
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="mb-1 text-xs text-muted">Файл базы</p>
              <CopyPath path={dbPath} />
            </div>
            <div>
              <p className="mb-1 text-xs text-muted">Папка резервных копий</p>
              <CopyPath path={backupsDir} />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <BackupButton />
              <span className="text-xs text-muted">Копия создаётся и при каждом запуске</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-muted" /> Резервные копии
            </CardTitle>
          </CardHeader>
          <CardContent>
            {backups.length === 0 ? (
              <p className="text-sm text-muted">Копий пока нет.</p>
            ) : (
              <>
                <div className="space-y-0.5 text-sm">
                  {backups.slice(0, 10).map((backup) => (
                    <div
                      key={backup.name}
                      className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-surface-2/60"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-text/90">{backup.name}</span>
                        <span className="text-xs text-muted">
                          {formatStamp(backup.mtime)} · {(backup.size / 1024).toFixed(0)} КБ
                          {backup.safety ? " · копия перед восстановлением" : ""}
                        </span>
                      </span>
                      <RestoreBackupButton name={backup.name} />
                    </div>
                  ))}
                </div>
                {backups.length > 10 ? (
                  <p className="mt-2 text-xs text-muted">
                    Показаны последние 10 из {backups.length} копий (хранится до 30)
                  </p>
                ) : null}
              </>
            )}
            <p className="mt-3 text-xs text-muted">
              «Восстановить» заменяет базу выбранной копией при следующем запуске. Перед заменой
              автоматически сохраняется копия текущей базы — файл
              <span className="font-medium"> crm-before-restore-*.db</span>: из него тоже можно
              восстановиться, если выбрали не ту копию.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>О приложении</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted">
            <p>ColorCRM {packageJson.version} — локальная CRM для колориста.</p>
            <p className="mt-1">Данные не покидают этот компьютер.</p>
            <p className="mt-1">
              Налог НПД: 4% с физлиц, 6% с юрлиц. Указывается в карточке проекта.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
