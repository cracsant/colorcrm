"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Select } from "@/components/ui/input";
import { PROJECT_STATUS_LABEL } from "@/components/status-badge";
import { updateProjectStatus } from "@/lib/actions/projects";
import { PROJECT_STATUSES } from "@/lib/constants";

export function ProjectStatusSelect({ projectId, status }: { projectId: string; status: string }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setValue(status);
  }, [status]);

  function onChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const previous = value;
    const next = event.target.value;
    setValue(next);

    const formData = new FormData();
    formData.set("id", projectId);
    formData.set("status", next);

    startTransition(async () => {
      try {
        const result = await updateProjectStatus(formData);
        if (result.ok) {
          toast.success("Статус обновлён");
          router.refresh();
        } else {
          setValue(previous);
          toast.error(result.error);
        }
      } catch {
        setValue(previous);
        toast.error("Не удалось обновить статус");
      }
    });
  }

  return (
    <Select value={value} onChange={onChange} disabled={pending} className="w-44">
      {PROJECT_STATUSES.map((item) => (
        <option key={item} value={item}>
          {PROJECT_STATUS_LABEL[item]}
        </option>
      ))}
    </Select>
  );
}
