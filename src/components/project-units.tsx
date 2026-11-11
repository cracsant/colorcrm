"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  const [pending, startTransition] = useTransition();

  if (total == null || total <= 0) return null;

  const percent = Math.min(100, Math.round((done / total) * 100));

  function set(next: number) {
    const formData = new FormData();
    formData.set("projectId", projectId);
    formData.set("unitsDone", String(next));

    startTransition(async () => {
      const result = await setProjectUnitsDone(formData);
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  return (
    <div className="rounded-md border border-border px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">
          <span className="capitalize">{label ?? "Объём"}</span>
          <span className="ml-2 text-muted">
            {done} из {total}
          </span>
        </p>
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
            disabled={pending || done >= total}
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
