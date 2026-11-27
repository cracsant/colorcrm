"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createTimeEntry, updateTimeEntry } from "@/lib/actions/time-entries";
import { todayISO } from "@/lib/dates";
import { OPEN_DIALOG_EVENT, type OpenDialogKind } from "@/lib/events";
import type { TimeEntry } from "@/lib/db/schema";
import type { ProjectOption } from "@/components/forms/payment-dialog";

function TimeEntryForm({
  projects,
  initialProjectId,
  entry,
  onClose,
}: {
  projects: ProjectOption[];
  initialProjectId?: string;
  entry?: TimeEntry;
  onClose: () => void;
}) {
  const isEdit = entry != null;
  const [projectId, setProjectId] = useState(
    entry?.projectId ?? initialProjectId ?? projects[0]?.id ?? "",
  );

  const action = isEdit ? updateTimeEntry : createTimeEntry;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(isEdit ? "Часы обновлены" : "Часы добавлены");
    },
  });

  return (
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
        <Field label="Часов" error={fieldErrors.hours}>
          <Input
            name="hours"
            type="number"
            step="0.5"
            min="0.5"
            defaultValue={entry ? String(entry.hours) : "1"}
            required
          />
        </Field>
      </div>

      <Field label="Заметка" error={fieldErrors.note}>
        <Textarea name="note" defaultValue={entry?.note ?? ""} />
      </Field>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button type="submit" disabled={pending || !projectId}>
          {pending ? "Сохраняю…" : isEdit ? "Сохранить" : "Добавить"}
        </Button>
      </div>
    </form>
  );
}

export function TimeEntryDialog({
  projects,
  projectId: initialProjectId,
  entry,
  defaultOpen = false,
  listenGlobalOpen = false,
}: {
  projects: ProjectOption[];
  projectId?: string;
  entry?: TimeEntry;
  defaultOpen?: boolean;
  listenGlobalOpen?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isEdit = entry != null;
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  useEffect(() => {
    if (!listenGlobalOpen || isEdit) return;
    function onOpenDialog(event: Event) {
      const custom = event as CustomEvent<OpenDialogKind>;
      if (custom.detail === "time") {
        setOpen(true);
      }
    }
    window.addEventListener(OPEN_DIALOG_EVENT, onOpenDialog);
    return () => window.removeEventListener(OPEN_DIALOG_EVENT, onOpenDialog);
  }, [listenGlobalOpen, isEdit]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.has("new")) {
        params.delete("new");
        const qs = params.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }
    }
  }

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
          aria-label="Изменить часы"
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
          + Часы
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={isEdit ? "Редактировать часы" : "Отработанные часы"}
      >
        {open ? (
          <TimeEntryForm
            projects={projects}
            initialProjectId={initialProjectId}
            entry={entry}
            onClose={() => handleOpenChange(false)}
          />
        ) : null}
      </Dialog>
    </>
  );
}
