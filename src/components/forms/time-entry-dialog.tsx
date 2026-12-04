"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createTimeEntry, updateTimeEntry } from "@/lib/actions/time-entries";
import { todayISO } from "@/lib/dates";
import { isCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { TimeEntry } from "@/lib/db/schema";
import type { ProjectOption } from "@/components/forms/payment-dialog";

const HOUR_PRESETS = [0.5, 1, 2, 4, 8] as const;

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
  const [hoursInput, setHoursInput] = useState(() => (entry ? String(entry.hours) : "1"));

  const action = isEdit ? updateTimeEntry : createTimeEntry;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(isEdit ? "Часы обновлены" : "Часы добавлены");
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
          {hasGroups ? (
            <>
              <optgroup label="Активные">
                {activeGroup.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Завершённые">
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
          <Field label="Дата" error={fieldErrors.date}>
            <Input name="date" type="date" defaultValue={entry?.date ?? todayISO()} required />
          </Field>
          <Field label="Часов" error={fieldErrors.hours}>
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
                    "rounded border px-2.5 py-1 text-xs tabular transition-colors",
                    active
                      ? "border-accent/60 bg-accent/15 text-accent"
                      : "border-border bg-surface-2 text-muted hover:text-text",
                  )}
                >
                  {preset} ч
                </button>
              );
            })}
          </div>

          {hourlyPreviewMinor != null && selected && isCurrency(selected.currency) ? (
            <span className="text-xs tabular text-muted">
              <Money minor={selected.hourlyRateMinor!} currency={selected.currency} />
              /ч × {parsedHours} ={" "}
              <Money
                minor={hourlyPreviewMinor}
                currency={selected.currency}
                className="font-medium text-text"
              />
            </span>
          ) : null}
        </div>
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
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger = false,
}: {
  projects: ProjectOption[];
  projectId?: string;
  entry?: TimeEntry;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isEdit = entry != null;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  useEffect(() => {
    if (defaultOpen && !isControlled) setUncontrolledOpen(true);
  }, [defaultOpen, isControlled]);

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
            aria-label="Изменить часы"
            title="Изменить"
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
            + Часы
          </Button>
        )
      ) : null}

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
