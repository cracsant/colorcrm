"use client";

import { Badge } from "@/components/ui/badge";
import { getProjectStatusLabel } from "@/lib/constants";
import { useLocale } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

const STATUS_VARIANT: Record<string, "default" | "accent" | "success" | "warning" | "danger"> = {
  DISCUSSION: "default",
  AWAITING_MATERIAL: "warning",
  IN_PROGRESS: "accent",
  REVIEW: "warning",
  REVISIONS: "warning",
  DELIVERY: "success",
};

const STATUS_DOT: Record<string, string> = {
  DISCUSSION: "bg-muted",
  AWAITING_MATERIAL: "bg-warning",
  IN_PROGRESS: "bg-accent",
  REVIEW: "bg-warning",
  REVISIONS: "bg-warning",
  DELIVERY: "bg-success",
};

export function StatusBadge({ status }: { status: string }) {
  const locale = useLocale();
  return (
    <Badge variant={STATUS_VARIANT[status] ?? "default"}>
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 rounded-full", STATUS_DOT[status] ?? "bg-muted")}
      />
      {getProjectStatusLabel(status, locale)}
    </Badge>
  );
}
