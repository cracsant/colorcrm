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
import { useI18n } from "@/lib/i18n/client";
import { MAX_NOTE_LENGTH } from "@/lib/validation";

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
  const { dict } = useI18n();
  const d = dict.dialogs.revision;
  const isEdit = revision != null;
  const action = isEdit
    ? (formData: FormData) => updateRevision(revision.id, formData)
    : createRevision;

  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(isEdit ? d.updatedToast : d.createdToast);
    },
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="projectId" value={projectId} />

      <div className="grid grid-cols-2 gap-4">
        <Field label={d.roundLabel} error={fieldErrors.roundNumber}>
          <Input
            name="roundNumber"
            type="number"
            min={1}
            defaultValue={revision?.roundNumber ?? nextRound}
            autoFocus
            required
          />
        </Field>
        <Field label={d.billingLabel} error={fieldErrors.isPaid}>
          <Select name="isPaid" defaultValue={revision ? (revision.isPaid ? "1" : "0") : "0"}>
            <option value="0">{d.freeOption}</option>
            <option value="1">{d.paidOption}</option>
          </Select>
        </Field>
      </div>

      <Field label={d.noteLabel} error={fieldErrors.note}>
        <Textarea
          name="note"
          maxLength={MAX_NOTE_LENGTH}
          defaultValue={revision?.note ?? ""}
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

export function RevisionDialog({
  projectId,
  nextRound = 1,
  revision,
}: {
  projectId: string;
  nextRound?: number;
  revision?: Revision;
}) {
  const { dict } = useI18n();
  const d = dict.dialogs.revision;
  const isEdit = revision != null;
  const [open, setOpen] = useState(false);

  return (
    <>
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 px-0"
          onClick={() => setOpen(true)}
          aria-label={d.editAria(revision.roundNumber)}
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
        title={isEdit ? d.editTitle(revision.roundNumber) : d.newTitle}
        description={d.paidHint}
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
