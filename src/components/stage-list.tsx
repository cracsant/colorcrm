"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { updateStageStatus } from "@/lib/actions/projects";
import { STAGE_KIND_LABEL } from "@/lib/constants";
import type { Stage } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

const NEXT_STATUS: Record<string, string> = {
  PENDING: "ACTIVE",
  ACTIVE: "DONE",
  DONE: "PENDING",
};

export function StageList({ projectId, stages }: { projectId: string; stages: Stage[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle(stage: Stage) {
    const formData = new FormData();
    formData.set("id", stage.id);
    formData.set("projectId", projectId);
    formData.set("status", NEXT_STATUS[stage.status] ?? "PENDING");

    startTransition(async () => {
      const result = await updateStageStatus(formData);
      if (result.ok) router.refresh();
      else toast.error(result.error);
    });
  }

  if (stages.length === 0) {
    return <p className="text-sm text-muted">Этапы не заданы.</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {stages.map((stage) => {
        const Icon =
          stage.status === "DONE" ? CheckCircle2 : stage.status === "ACTIVE" ? Clock : Circle;
        return (
          <button
            key={stage.id}
            type="button"
            onClick={() => toggle(stage)}
            disabled={pending}
            className={cn(
              "flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-colors disabled:opacity-60",
              stage.status === "DONE" && "border-success/30 bg-success/10 text-success",
              stage.status === "ACTIVE" && "border-accent/30 bg-accent/10 text-accent",
              stage.status === "PENDING" && "border-border text-muted hover:bg-surface-2",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {STAGE_KIND_LABEL[stage.kind] ?? stage.kind}
          </button>
        );
      })}
    </div>
  );
}
