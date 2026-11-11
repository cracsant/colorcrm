import { Database, FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsForm } from "@/components/settings-form";
import { BackupButton, CopyPath } from "@/components/backup-button";
import { getSettings } from "@/lib/queries/settings";
import { listBackups } from "@/lib/backup";
import { getBackupsDir, getDbPath } from "@/lib/paths";

export default function SettingsPage() {
  const values = getSettings();
  const dbPath = getDbPath();
  const backupsDir = getBackupsDir();
  const backups = listBackups();

  return (
    <div className="max-w-4xl">
      <PageHeader title="Настройки" description="Валюта, налоги и резервные копии" />

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Основное</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsForm values={values} />
          </CardContent>
        </Card>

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
              <div className="space-y-1 text-sm">
                {backups.slice(0, 10).map((backup) => (
                  <div key={backup.name} className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-muted">{backup.name}</span>
                    <span className="tabular text-xs text-muted">
                      {(backup.size / 1024).toFixed(0)} КБ
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-muted">
              Восстановление: закройте приложение, замените файл базы выбранной копией и запустите
              снова. Автоматическое восстановление появится в v2.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>О приложении</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted">
            <p>ColorCRM 0.1.0 — локальная CRM для колориста.</p>
            <p className="mt-1">Данные не покидают этот компьютер.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
