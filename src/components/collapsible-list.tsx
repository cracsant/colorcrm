"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";

export function CollapsibleList({
  children,
  limit = 5,
  className,
}: {
  children: React.ReactNode;
  limit?: number;
  className?: string;
}) {
  const { dict } = useI18n();
  const [expanded, setExpanded] = React.useState(false);
  const items = React.Children.toArray(children);
  const hasMore = items.length > limit;
  const hiddenCount = items.length - limit;
  const visible = expanded || !hasMore ? items : items.slice(0, limit);

  return (
    <>
      <ul className={className}>{visible}</ul>
      {hasMore ? (
        <div className="border-t border-border/50 px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-text"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                {dict.dashboard.collapseList}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                {dict.dashboard.showMore(hiddenCount)}
              </>
            )}
          </button>
        </div>
      ) : null}
    </>
  );
}
