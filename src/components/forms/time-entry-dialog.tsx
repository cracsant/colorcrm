"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createTimeEntry, updateTimeEntry } from "@/lib/actions/time-entries";
import { todayISO } from "@/lib/dates";
import type { TimeEntry } from "@/lib/db/schema";
import type { ProjectOption } from "@/components/forms/payment-dialog";

export function TimeEntryDialog({
  projects,
  projectId: initialProjectId,
  entry,
  defaultOpen = false,
}: {
  projects: ProjectOption[];
  projectId?: string;
  entry?: TimeEntry;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const isEdit = entry != null;
  const [projectId, setProjectId] = useState(
    entry?.projectId ?? initialProjectId ?? projects[0]?.id ?? "",
  );

  const action = isEdit ? updateTimeEntry : createTimeEntry;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      setOpen(false);
      toast.success(isEdit ? "Смена обновлена" : "Смена добавлена");
    },
  });

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
          aria-label="Изменить смену"
          title="Изменить"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setOpen(true)}
          disabled={projects.length === 0}
        >
          + Смена
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={isEdit ? "Редактировать смену" : "Новая смена"}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {entry ? <input type="hidden" name="id" value={entry.id} /> : null}

          <Field label="Проект" error={fieldErrors.projectId}>
            <Select
              name="projectId"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              required
            >
              <option value="">Выберите проект</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Дата" error={fieldErrors.date}>
              <Input name="date" type="date" defaultValue={entry?.date ?? todayISO()} required />
            </Field>
            <Field label="Смен (1 или 0,5)" error={fieldErrors.days}>
              <Input
                name="days"
                type="number"
                step="0.5"
                min="0.5"
                defaultValue={entry ? String(entry.days) : "1"}
                required
              />
            </Field>
          </div>

          <Field label="Заметка" error={fieldErrors.note}>
            <Textarea name="note" defaultValue={entry?.note ?? ""} />
          </Field>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={pending || !projectId}>
              {pending ? "Сохраняю…" : isEdit ? "Сохранить" : "Добавить"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
