import {
  AlertTriangle,
  Database,
  Download,
  FolderOpen,
  Languages,
  ShieldCheck,
} from "lucide-react";
import { BackupButton, CopyPath } from "@/components/backup-button";
import { BackupList } from "@/components/backup-list";
import { ImportBackupDialog } from "@/components/import-backup-dialog";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LogoutButton } from "@/components/logout-button";
import { PageHeader } from "@/components/page-header";
import { CancelRestoreButton } from "@/components/restore-backup";
import { RestoreResultBanner } from "@/components/restore-result-banner";
import { RevokeSessionsButton } from "@/components/revoke-sessions-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthConfig } from "@/lib/auth";
import { listBackups } from "@/lib/backup";
import { getServerDictionary } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n/types";
import { getBackupsDir, getDbPath } from "@/lib/paths";
import { getPendingRestore, getRestoreResult } from "@/lib/restore";
import packageJson from "../../../../package.json";

function formatStamp(mtime: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(mtime));
}

export default async function SettingsPage() {
  const { locale, dict } = await getServerDictionary();
  const t = dict.settings;

  const dbPath = getDbPath();
  const backupsDir = getBackupsDir();
  const backups = listBackups();
  const pending = getPendingRestore();
  const restoreResult = getRestoreResult();
  const auth = getAuthConfig();

  const backupItems = backups.map((backup) => ({
    name: backup.name,
    size: backup.size,
    mtimeLabel: formatStamp(backup.mtime, locale),
    safety: backup.safety,
  }));

  return (
    <div className="mx-auto max-w-4xl min-w-0 space-y-5">
      <PageHeader title={t.title} description={t.description} />

      <div className="space-y-4">
        {restoreResult ? <RestoreResultBanner result={restoreResult} /> : null}

        {pending ? (
          <Card className="border-warning/40">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-warning">
                <AlertTriangle className="h-4 w-4" /> {t.pendingRestoreTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p>
                {t.pendingRestoreBodyPrefix}{" "}
                <span className="font-medium text-text">{pending.source}</span>{" "}
                {t.pendingRestoreBodySuffix}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <CancelRestoreButton />
                <span className="text-xs text-muted">{t.pendingRestoreCancelHint}</span>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-muted" /> {t.languageCardTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="font-medium text-text">{t.languageLabel}</p>
              <p className="text-xs text-muted">{t.languageHint}</p>
            </div>
            <LanguageSwitcher variant="segmented" className="shrink-0 self-start sm:self-center" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-muted" /> {t.dataCardTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="mb-1 text-xs text-muted">{t.dbFileLabel}</p>
              <CopyPath path={dbPath} />
            </div>
            <div>
              <p className="mb-1 text-xs text-muted">{t.backupsDirLabel}</p>
              <CopyPath path={backupsDir} />
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <BackupButton />
              <a
                href="/api/backup/download"
                download
                className={buttonVariants({ variant: "secondary", size: "sm" })}
                title={t.downloadDbTitle}
              >
                <Download className="h-4 w-4" /> {t.downloadDbButton}
              </a>
              <ImportBackupDialog />
            </div>
            <p className="text-xs text-muted">{t.autoBackupHint}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-muted" /> {t.backupsCardTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {backupItems.length === 0 ? (
              <p className="text-sm text-muted">{t.backupsEmpty}</p>
            ) : (
              <BackupList items={backupItems} />
            )}
            <p className="mt-3 text-xs text-muted">{t.backupsRestoreHint}</p>
          </CardContent>
        </Card>

        {auth.mode === "enabled" ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-muted" /> {t.securityCardTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted">
                {auth.username ? (
                  <>
                    {t.securityLoginHintPrefix}{" "}
                    <span className="font-medium text-text">{auth.username}</span>{" "}
                    {t.securityLoginHintSuffix}{" "}
                  </>
                ) : (
                  <>{t.securityProtected} </>
                )}
                {t.securityPasswordResetHintPrefix}{" "}
                <code className="rounded bg-surface-2 px-1 text-xs text-text">CRM_PASSWORD</code>{" "}
                {t.securityPasswordResetHintSuffix}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <LogoutButton variant="button" />
                <RevokeSessionsButton />
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{t.aboutCardTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-muted">
            <p>{t.aboutSummary(packageJson.version)}</p>
            <p>{t.aboutCurrencyNote}</p>
            <p>{t.aboutTaxNote}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
