"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { setProjectUnitsDone } from "@/lib/actions/projects";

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
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(done));
  const [pending, startTransition] = useTransition();
  const skipBlurRef = useRef(false);

  if (total == null || total <= 0) return null;

  const totalCount = total;
  const percent = Math.min(100, Math.round((done / totalCount) * 100));

  function set(next: number) {
    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("unitsDone", String(next));

    startTransition(async () => {
      try {
        const result = await setProjectUnitsDone(formData);
        if (result.ok) router.refresh();
        else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось обновить объём");
      }
    });
  }

  function startEdit() {
    if (pending) return;
    setDraft(String(done));
    setEditing(true);
  }

  function commit() {
    const trimmed = draft.trim();
    setEditing(false);
    if (!/^\d+$/.test(trimmed)) return;
    const next = Math.max(0, Math.min(Number(trimmed), totalCount));
    if (next !== done) set(next);
  }

  return (
    <div className="rounded-md border border-border px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 text-sm">
          <span className="capitalize">{label ?? "Объём"}</span>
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
                aria-label="Выполнено единиц"
                className="h-6 w-14 rounded border border-accent bg-surface px-1.5 text-right text-sm tabular text-text focus:outline-none"
              />
              <span>из {totalCount}</span>
            </span>
          ) : (
            <span className="ml-0.5 text-muted">
              <button
                type="button"
                onClick={startEdit}
                disabled={pending}
                title="Нажмите, чтобы ввести число"
                className="rounded px-1 tabular text-text hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {done}
              </button>
              из {totalCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set(done - 1)}
            disabled={pending || done <= 0}
            aria-label="Отметить на единицу меньше"
            title="−1"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => set(done + 1)}
            disabled={pending || done >= totalCount}
            aria-label="Отметить ещё одну единицу"
            title="+1"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
