"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createRevision, updateRevision } from "@/lib/actions/revisions";
import type { Revision } from "@/lib/db/schema";

function RevisionForm({
  projectId,
  nextRound,
  revision,
  onClose,
}: {
  projectId: string;
  nextRound: number;
  revision?: Revision;
  onClose: () => void;
}) {
  const isEdit = revision != null;
  const action = isEdit
    ? (formData: FormData) => updateRevision(revision.id, formData)
    : createRevision;

  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(isEdit ? "Круг обновлён" : "Круг добавлен");
    },
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="projectId" value={projectId} />

      <div className="grid grid-cols-2 gap-4">
        <Field label="Номер круга" error={fieldErrors.roundNumber}>
          <Input
            name="roundNumber"
            type="number"
            min={1}
            defaultValue={revision?.roundNumber ?? nextRound}
            required
          />
        </Field>
        <Field label="Оплата" error={fieldErrors.isPaid}>
          <Select name="isPaid" defaultValue={revision ? (revision.isPaid ? "1" : "0") : "0"}>
            <option value="0">Бесплатный</option>
            <option value="1">Платный</option>
          </Select>
        </Field>
      </div>

      <Field label="Заметка" error={fieldErrors.note}>
        <Textarea name="note" defaultValue={revision?.note ?? ""} />
      </Field>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Сохраняю…" : isEdit ? "Сохранить" : "Добавить"}
        </Button>
      </div>
    </form>
  );
}

export function RevisionDialog({
  projectId,
  nextRound = 1,
  revision,
  defaultOpen = false,
}: {
  projectId: string;
  nextRound?: number;
  revision?: Revision;
  defaultOpen?: boolean;
}) {
  const isEdit = revision != null;
  const [open, setOpen] = useState(defaultOpen);

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 px-0"
          onClick={() => setOpen(true)}
          aria-label={`Изменить круг ${revision.roundNumber}`}
          title="Изменить"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          + Круг
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={isEdit ? `Круг ${revision.roundNumber}` : "Новый круг правок"}
        description="Платные правки добавляйте как доплату в блоке «Деньги»"
      >
        {open ? (
          <RevisionForm
            projectId={projectId}
            nextRound={nextRound}
            revision={revision}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </Dialog>
    </>
  );
}
