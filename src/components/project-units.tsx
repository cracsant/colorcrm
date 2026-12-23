"use client";

import { useEffect, useRef, useState } from "react";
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

const COMMIT_DEBOUNCE_MS = 250;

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
  const [localDone, setLocalDone] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(done));
  const skipBlurRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const queuedValueRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const optimisticDone = localDone !== null ? localDone : done;

  if (total == null || total <= 0) return null;

  const totalCount = total;
  const percent = Math.min(100, Math.round((optimisticDone / totalCount) * 100));

  async function flushQueue() {
    if (inFlightRef.current) return;
    const target = queuedValueRef.current;
    if (target === null) return;

    queuedValueRef.current = null;
    inFlightRef.current = true;

    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("unitsDone", String(target));

    try {
      const result = await setProjectUnitsDone(formData);
      if (!mountedRef.current) return;

      if (result.ok) {
        if (queuedValueRef.current === null && timerRef.current === null) {
          setLocalDone(null);
          router.refresh();
        }
      } else if (isAuthExpiredResult(result)) {
        queuedValueRef.current = null;
        setLocalDone(null);
        toast.error(result.error);
        redirectToLogin();
      } else {
        queuedValueRef.current = null;
        setLocalDone(null);
        toast.error(result.error);
      }
    } catch {
      if (!mountedRef.current) return;
      queuedValueRef.current = null;
      setLocalDone(null);
      if (await redirectIfUnauthenticated(locale)) return;
      toast.error(p.unitsError);
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current && queuedValueRef.current !== null && timerRef.current === null) {
        void flushQueue();
      }
    }
  }

  function set(next: number, immediate = false) {
    const clamped = Math.max(0, Math.min(next, totalCount));
    if (clamped === optimisticDone) return;

    setLocalDone(clamped);
    queuedValueRef.current = clamped;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (immediate) {
      void flushQueue();
      return;
    }

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void flushQueue();
    }, COMMIT_DEBOUNCE_MS);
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
    if (next !== optimisticDone) set(next, true);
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
