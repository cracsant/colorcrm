"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createExtra, updateExtra } from "@/lib/actions/extras";
import { todayISO } from "@/lib/dates";
import type { ProjectExtra } from "@/lib/db/schema";

export function ExtraDialog({
  projectId,
  extra,
  defaultOpen = false,
}: {
  projectId: string;
  extra?: ProjectExtra;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const isEdit = extra != null;
  const action = isEdit ? updateExtra : createExtra;

  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      setOpen(false);
      toast.success(isEdit ? "Доплата обновлена" : "Доплата добавлена");
    },
  });

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
          aria-label="Изменить доплату"
          title="Изменить"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          + Доплата
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={isEdit ? "Редактировать доплату" : "Новая доплата"}
        description="Доп. задачи, минуты, пересъёмка"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {extra ? <input type="hidden" name="id" value={extra.id} /> : null}

          <Field label="За что" error={fieldErrors.title}>
            <Input
              name="title"
              defaultValue={extra?.title ?? ""}
              placeholder="Доп. минуты"
              autoFocus
              required
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Сумма" error={fieldErrors.amount}>
              <Input
                name="amount"
                inputMode="decimal"
                placeholder="0,00"
                defaultValue={extra ? (extra.amountMinor / 100).toFixed(2) : ""}
                required
              />
            </Field>
            <Field label="Дата" error={fieldErrors.date}>
              <Input name="date" type="date" defaultValue={extra?.date ?? todayISO()} required />
            </Field>
          </div>

          <Field label="Заметка" error={fieldErrors.note}>
            <Textarea name="note" defaultValue={extra?.note ?? ""} />
          </Field>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Сохраняю…" : isEdit ? "Сохранить" : "Добавить"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
