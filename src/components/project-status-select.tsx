"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Select } from "@/components/ui/input";
import { PROJECT_STATUS_LABEL } from "@/components/status-badge";
import { updateProjectStatus } from "@/lib/actions/projects";
import { PROJECT_STATUSES } from "@/lib/constants";

export function ProjectStatusSelect({ projectId, status }: { projectId: string; status: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const formData = new FormData();
    formData.set("id", projectId);
    formData.set("status", event.target.value);

    startTransition(async () => {
      const result = await updateProjectStatus(formData);
      if (result.ok) {
        toast.success("Статус обновлён");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Select defaultValue={status} onChange={onChange} disabled={pending} className="w-44">
      {PROJECT_STATUSES.map((item) => (
        <option key={item} value={item}>
          {PROJECT_STATUS_LABEL[item]}
        </option>
      ))}
    </Select>
  );
}
