"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createRevision } from "@/lib/actions/revisions";

export function RevisionDialog({
  projectId,
  nextRound,
  defaultOpen = false,
}: {
  projectId: string;
  nextRound: number;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  const { onSubmit, error, fieldErrors, pending } = useActionForm(createRevision, {
    onSuccess: () => {
      setOpen(false);
      toast.success("Круг добавлен");
    },
  });

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        + Круг
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Новый круг правок"
        description="Платные правки добавляйте как доплату в блоке «Деньги»"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />

          <div className="grid grid-cols-2 gap-4">
            <Field label="Номер круга" error={fieldErrors.roundNumber}>
              <Input name="roundNumber" type="number" min={1} defaultValue={nextRound} required />
            </Field>
            <Field label="Оплата" error={fieldErrors.isPaid}>
              <Select name="isPaid" defaultValue="0">
                <option value="0">Бесплатный</option>
                <option value="1">Платный</option>
              </Select>
            </Field>
          </div>

          <Field label="Заметка" error={fieldErrors.note}>
            <Textarea name="note" />
          </Field>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Добавляю…" : "Добавить"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
