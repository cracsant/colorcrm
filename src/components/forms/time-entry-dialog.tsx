"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import type { ProjectOption } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createTimeEntry, updateTimeEntry } from "@/lib/actions/time-entries";
import { formatHours, todayISO } from "@/lib/dates";
import type { TimeEntry } from "@/lib/db/schema";
import { useI18n } from "@/lib/i18n/client";
import { isCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import { MAX_NOTE_LENGTH } from "@/lib/validation";

const HOUR_PRESETS = [0.5, 1, 2, 4, 8] as const;

function TimeEntryForm({
  projects,
  initialProjectId,
  defaultDate,
  entry,
  onClose,
}: {
  projects: ProjectOption[];
  initialProjectId?: string;
  defaultDate?: string;
  entry?: TimeEntry;
  onClose: () => void;
}) {
  const { locale, dict } = useI18n();
  const d = dict.dialogs.timeEntry;
  const isEdit = entry != null;
  const [projectId, setProjectId] = useState(
    entry?.projectId ?? initialProjectId ?? projects[0]?.id ?? "",
  );
  const [hoursInput, setHoursInput] = useState(() => (entry ? String(entry.hours) : "1"));

  const action = isEdit ? updateTimeEntry : createTimeEntry;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(isEdit ? d.updatedToast : d.createdToast);
    },
  });

  const selected = projects.find((project) => project.id === projectId);
  const parsedHours = Number(hoursInput.replace(",", "."));
  const hourlyPreviewMinor =
    selected?.billingType === "HOURLY" &&
    selected.hourlyRateMinor != null &&
    selected.hourlyRateMinor > 0 &&
    Number.isFinite(parsedHours) &&
    parsedHours > 0
      ? Math.round(selected.hourlyRateMinor * parsedHours)
      : null;

  const activeGroup = projects.filter((item) => item.group === "active");
  const otherGroup = projects.filter((item) => item.group !== "active");
  const hasGroups = activeGroup.length > 0 && otherGroup.length > 0;
  const hourUnit = dict.projectDetail.hourLabel;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {entry ? <input type="hidden" name="id" value={entry.id} /> : null}

      <Field label={d.projectLabel} error={fieldErrors.projectId}>
        <Select
          name="projectId"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          required
        >
          {projects.length !== 1 || !projectId ? (
            <option value="">{d.selectProjectOption}</option>
          ) : null}
          {hasGroups ? (
            <>
              <optgroup label={d.activeGroup}>
                {activeGroup.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label={d.completedGroup}>
                {otherGroup.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </optgroup>
            </>
          ) : (
            projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))
          )}
        </Select>
      </Field>

      <div className="space-y-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <Field label={d.dateLabel} error={fieldErrors.date}>
            <Input
              name="date"
              type="date"
              defaultValue={entry?.date ?? defaultDate ?? todayISO()}
              required
            />
          </Field>
          <Field label={d.hoursLabel} error={fieldErrors.hours}>
            <Input
              name="hours"
              type="number"
              step="any"
              min="0.1"
              value={hoursInput}
              onChange={(event) => setHoursInput(event.target.value)}
              autoFocus
              required
            />
          </Field>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {HOUR_PRESETS.map((preset) => {
              const active = Number.isFinite(parsedHours) && Math.abs(parsedHours - preset) < 1e-6;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setHoursInput(String(preset))}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs tabular transition-colors",
                    active
                      ? "border-accent/60 bg-accent/15 text-accent"
                      : "border-border bg-surface-2 text-muted hover:text-text",
                  )}
                >
                  {formatHours(preset, locale)} {hourUnit}
                </button>
              );
            })}
          </div>

          {hourlyPreviewMinor != null && selected && isCurrency(selected.currency) ? (
            <span className="text-xs tabular text-muted">
              <Money minor={selected.hourlyRateMinor!} currency={selected.currency} />/{hourUnit} ×{" "}
              {formatHours(parsedHours, locale)} ={" "}
              <Money
                minor={hourlyPreviewMinor}
                currency={selected.currency}
                className="font-medium text-text"
              />
            </span>
          ) : null}
        </div>
      </div>

      <Field label={d.noteLabel} error={fieldErrors.note}>
        <Textarea
          name="note"
          maxLength={MAX_NOTE_LENGTH}
          defaultValue={entry?.note ?? ""}
          placeholder={d.notePlaceholder}
        />
      </Field>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          {dict.common.cancel}
        </Button>
        <Button type="submit" disabled={pending || !projectId}>
          {pending ? dict.common.saving : isEdit ? d.submitSave : d.submitAdd}
        </Button>
      </div>
    </form>
  );
}

export function TimeEntryDialog({
  projects,
  projectId: initialProjectId,
  defaultDate,
  entry,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger = false,
}: {
  projects: ProjectOption[];
  projectId?: string;
  defaultDate?: string;
  entry?: TimeEntry;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { dict } = useI18n();
  const d = dict.dialogs.timeEntry;
  const isEdit = entry != null;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  function handleOpenChange(nextOpen: boolean) {
    if (isControlled) {
      controlledOnOpenChange?.(nextOpen);
    } else {
      setUncontrolledOpen(nextOpen);
    }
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
      {!hideTrigger ? (
        isEdit ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 px-0"
            onClick={() => handleOpenChange(true)}
            aria-label={d.editAria}
            title={dict.common.edit}
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleOpenChange(true)}
            disabled={projects.length === 0}
          >
            {d.addButton}
          </Button>
        )
      ) : null}

      <Dialog open={open} onOpenChange={handleOpenChange} title={isEdit ? d.editTitle : d.newTitle}>
        {open ? (
          <TimeEntryForm
            projects={projects}
            initialProjectId={initialProjectId}
            defaultDate={defaultDate}
            entry={entry}
            onClose={() => handleOpenChange(false)}
          />
        ) : null}
      </Dialog>
    </>
  );
}
