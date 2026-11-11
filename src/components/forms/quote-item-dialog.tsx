"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createQuoteItem, updateQuoteItem } from "@/lib/actions/quote-items";
import { QUOTE_ITEM_KINDS, QUOTE_ITEM_KIND_LABEL } from "@/lib/constants";
import type { QuoteItem } from "@/lib/db/schema";

export function QuoteItemDialog({
  projectId,
  item,
  defaultOpen = false,
}: {
  projectId: string;
  item?: QuoteItem;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const isEdit = item != null;
  const action = isEdit ? updateQuoteItem : createQuoteItem;

  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      setOpen(false);
      toast.success(isEdit ? "Позиция обновлена" : "Позиция добавлена");
    },
  });

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
          aria-label="Изменить позицию сметы"
          title="Изменить"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          + Позиция
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={isEdit ? "Редактировать позицию сметы" : "Новая позиция сметы"}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          {item ? <input type="hidden" name="id" value={item.id} /> : null}

          <Field label="Название" error={fieldErrors.title}>
            <Input name="title" defaultValue={item?.title ?? ""} autoFocus required />
          </Field>

          <div className="grid grid-cols-3 gap-4">
            <Field label="Тип" error={fieldErrors.kind}>
              <Select name="kind" defaultValue={item?.kind ?? "FIXED"}>
                {QUOTE_ITEM_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {QUOTE_ITEM_KIND_LABEL[kind]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Количество" error={fieldErrors.qty}>
              <Input
                name="qty"
                type="number"
                step="0.01"
                min="0.01"
                defaultValue={item ? String(item.qty) : "1"}
                required
              />
            </Field>
            <Field label="Цена за единицу" error={fieldErrors.unitPrice}>
              <Input
                name="unitPrice"
                inputMode="decimal"
                placeholder="0,00"
                defaultValue={item ? (item.unitPriceMinor / 100).toFixed(2) : ""}
                required
              />
            </Field>
          </div>

          <Field label="Заметка" error={fieldErrors.note}>
            <Textarea name="note" defaultValue={item?.note ?? ""} />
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
