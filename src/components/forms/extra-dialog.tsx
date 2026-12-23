"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { createExtra, updateExtra } from "@/lib/actions/extras";
import { useActionForm } from "@/lib/actions/form";
import { todayISO } from "@/lib/dates";
import type { ProjectExtra } from "@/lib/db/schema";
import { useI18n } from "@/lib/i18n/client";
import { MAX_NOTE_LENGTH, MAX_TITLE_LENGTH } from "@/lib/validation";

function amountValue(minor: number): string {
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

function ExtraForm({
  projectId,
  extra,
  onClose,
}: {
  projectId: string;
  extra?: ProjectExtra;
  onClose: () => void;
}) {
  const { locale, dict } = useI18n();
  const d = dict.dialogs.extra;
  const isEdit = extra != null;
  const action = isEdit ? updateExtra : createExtra;

  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(isEdit ? d.updatedToast : d.createdToast);
    },
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="projectId" value={projectId} />
      {extra ? <input type="hidden" name="id" value={extra.id} /> : null}

      <Field label={d.titleLabel} error={fieldErrors.title}>
        <Input
          name="title"
          maxLength={MAX_TITLE_LENGTH}
          defaultValue={extra?.title ?? ""}
          placeholder={d.titlePlaceholder}
          autoFocus
          required
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label={d.amountLabel} error={fieldErrors.amount}>
          <Input
            name="amount"
            inputMode="decimal"
            placeholder={locale === "en" ? "0.00" : "0,00"}
            defaultValue={extra ? amountValue(extra.amountMinor) : ""}
            required
          />
        </Field>
        <Field label={d.dateLabel} error={fieldErrors.date}>
          <Input name="date" type="date" defaultValue={extra?.date ?? todayISO()} required />
        </Field>
      </div>

      <Field label={d.noteLabel} error={fieldErrors.note}>
        <Textarea
          name="note"
          maxLength={MAX_NOTE_LENGTH}
          defaultValue={extra?.note ?? ""}
          placeholder={d.notePlaceholder}
        />
      </Field>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {dict.common.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? dict.common.saving : isEdit ? d.submitSave : d.submitAdd}
        </Button>
      </div>
    </form>
  );
}

export function ExtraDialog({ projectId, extra }: { projectId: string; extra?: ProjectExtra }) {
  const { dict } = useI18n();
  const d = dict.dialogs.extra;
  const [open, setOpen] = useState(false);
  const isEdit = extra != null;

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 px-0"
          onClick={() => setOpen(true)}
          aria-label={d.editAria}
          title={dict.common.edit}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {d.addButton}
        </Button>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={isEdit ? d.editTitle : d.newTitle}
        description={d.dialogDescription}
      >
        {open ? (
          <ExtraForm projectId={projectId} extra={extra} onClose={() => setOpen(false)} />
        ) : null}
      </Dialog>
    </>
  );
}
