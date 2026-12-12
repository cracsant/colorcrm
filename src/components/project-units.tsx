"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { setProjectUnitsDone } from "@/lib/actions/projects";
import { useI18n } from "@/lib/i18n/client";

export function ProjectUnits({
  projectId,
  label,
  total,
  done,
}: {
  projectId: string;
  label: string | null;
  total: number | null;
  done: number;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const p = dict.projectDetail;
  const [override, setOverride] = useState<{ base: number; value: number } | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(done));
  const [, startTransition] = useTransition();
  const skipBlurRef = useRef(false);
  const seqRef = useRef(0);

  const optimisticDone = override && override.base === done ? override.value : done;

  if (total == null || total <= 0) return null;

  const totalCount = total;
  const percent = Math.min(100, Math.round((optimisticDone / totalCount) * 100));

  function set(next: number) {
    const clamped = Math.max(0, Math.min(next, totalCount));
    if (clamped === optimisticDone) return;

    const seq = ++seqRef.current;
    setOverride({ base: done, value: clamped });

    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("unitsDone", String(clamped));

    startTransition(async () => {
      try {
        const result = await setProjectUnitsDone(formData);
        if (seq !== seqRef.current) return;
        if (result.ok) {
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          setOverride(null);
          toast.error(result.error);
          redirectToLogin();
        } else {
          setOverride(null);
          toast.error(result.error);
        }
      } catch {
        if (seq !== seqRef.current) return;
        setOverride(null);
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(p.unitsError);
      }
    });
  }

  function startEdit() {
    setDraft(String(optimisticDone));
    setEditing(true);
  }

  function commit() {
    const trimmed = draft.trim();
    setEditing(false);
    if (!/^\d+$/.test(trimmed)) return;
    const next = Math.max(0, Math.min(Number(trimmed), totalCount));
    if (next !== optimisticDone) set(next);
  }

  return (
    <div className="rounded-xl border border-border bg-surface-2/50 px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="capitalize">{label ?? p.unitsTitle}</span>
          {editing ? (
            <span className="inline-flex items-center gap-1 text-muted">
              <input
                type="number"
                min={0}
                max={totalCount}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onFocus={(event) => event.currentTarget.select()}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    skipBlurRef.current = true;
                    commit();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    skipBlurRef.current = true;
                    setEditing(false);
                  }
                }}
                onBlur={() => {
                  if (skipBlurRef.current) {
                    skipBlurRef.current = false;
                    return;
                  }
                  commit();
                }}
                autoFocus
                aria-label={p.unitsInputLabel}
                className="h-6 w-14 rounded-md border border-accent bg-surface px-1.5 text-right text-sm tabular text-text focus:outline-none"
              />
              <span>{p.unitsOf(totalCount)}</span>
            </span>
          ) : (
            <span className="ml-0.5 text-muted">
              <button
                type="button"
                onClick={startEdit}
                title={p.unitsClickToEdit}
                className="rounded px-1 tabular text-text hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {optimisticDone}
              </button>
              {p.unitsOf(totalCount)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set(optimisticDone - 1)}
            disabled={optimisticDone <= 0}
            aria-label={p.unitsDecreaseLabel}
            title="−1"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set(optimisticDone + 1)}
            disabled={optimisticDone >= totalCount}
            aria-label={p.unitsIncreaseLabel}
            title="+1"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
