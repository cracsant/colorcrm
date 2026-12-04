"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { buttonVariants, Button } from "@/components/ui/button";
import { RestoreBackupButton } from "@/components/restore-backup";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type BackupItem = {
  name: string;
  size: number;
  mtimeLabel: string;
  safety: boolean;
};

const INITIAL_VISIBLE = 10;

export function BackupList({ items }: { items: BackupItem[] }) {
  const { locale, dict } = useI18n();
  const s = dict.settings;
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, INITIAL_VISIBLE);
  const kbUnit = locale === "en" ? "KB" : "КБ";

  return (
    <>
      <div className="space-y-0.5 text-sm">
        {visible.map((backup) => (
          <div
            key={backup.name}
            className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 transition-colors hover:bg-surface-2/60"
          >
            <span className="min-w-0">
              <span className="block truncate font-mono text-xs text-text/90 sm:text-sm sm:font-sans">
                {backup.name}
              </span>
              <span className="text-xs text-muted">
                {backup.mtimeLabel} · {(backup.size / 1024).toFixed(0)} {kbUnit}
                {backup.safety ? ` · ${s.backupsSafetyTag}` : ""}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-0.5">
              <a
                href={`/api/backup/download?name=${encodeURIComponent(backup.name)}`}
                download={backup.name}
                aria-label={s.backupsDownloadTitle(backup.name)}
                title={s.backupsDownloadTitle(backup.name)}
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                <Download className="h-3.5 w-3.5" />
              </a>
              <RestoreBackupButton name={backup.name} />
            </span>
          </div>
        ))}
      </div>

      {items.length > INITIAL_VISIBLE ? (
        <div className="mt-2 flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
            className="h-7 px-2 text-xs text-muted hover:text-text"
          >
            {expanded ? s.backupsCollapse : s.backupsShowAll(items.length)}
          </Button>
        </div>
      ) : null}
    </>
  );
}
