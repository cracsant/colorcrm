"use client";

import { Badge } from "@/components/ui/badge";
import { getProjectStatusLabel, STATUS_DOT_CLASS } from "@/lib/constants";
import { useLocale } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: string }) {
  const locale = useLocale();
  return (
    <Badge variant="default" className="bg-surface-2/70 text-text/90">
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 shrink-0 rounded-full", STATUS_DOT_CLASS[status] ?? "bg-muted")}
      />
      {getProjectStatusLabel(status, locale)}
    </Badge>
  );
}
