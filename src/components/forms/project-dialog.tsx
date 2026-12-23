"use client";

import { useId, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createProject, updateProject } from "@/lib/actions/projects";
import {
  BILLING_TYPES,
  DATE_MODES,
  ENTITY_TYPES,
  getBillingTypeLabel,
  getDateModeLabel,
  getEntityTypeLabel,
  getProjectStatusLabel,
  getProjectTypeLabel,
  PROJECT_STATUSES,
  PROJECT_TYPES,
} from "@/lib/constants";
import type { Project } from "@/lib/db/schema";
import { useI18n } from "@/lib/i18n/client";
import { CURRENCIES } from "@/lib/money";
import {
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_UNITS_LABEL_LENGTH,
} from "@/lib/validation";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{children}</p>;
}

function amountValue(minor: number | null | undefined): string {
  if (minor == null) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

function ProjectForm({
  project,
  clientSuggestions = [],
  onClose,
}: {
  project?: Project;
  clientSuggestions?: string[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.project;
  const datalistId = useId();
  const initialBillingType = project?.billingType ?? "FIXED";
  const [deadlineMode, setDeadlineMode] = useState(
    project?.deadlineMode ?? (project?.deadline ? "DATE" : "UNKNOWN"),
  );
  const [paymentMode, setPaymentMode] = useState(
    project?.paymentMode ?? (project?.paymentDueDate ? "DATE" : "UNKNOWN"),
  );
  const [billingType, setBillingType] = useState(initialBillingType);
  const [currency, setCurrency] = useState(project?.currency ?? "RUB");
  const [fixedDraft, setFixedDraft] = useState(() => amountValue(project?.fixedAmountMinor));
  const [hourlyDraft, setHourlyDraft] = useState(() => amountValue(project?.hourlyRateMinor));
  const isArchived = project?.archivedAt != null;

  const action = project ? updateProject : createProject;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: (data) => {
      onClose();
      const createdId = !project && typeof data === "string" ? data : null;
      if (createdId) {
        toast.success(d.createdToast, {
          action: {
            label: dict.common.open,
            onClick: () => router.push(`/projects/${createdId}`),
          },
        });
      } else {
        toast.success(project ? d.updatedToast : d.createdToast);
      }
    },
  });

  const placeholderMoney = locale === "en" ? "0.00" : "0,00";

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}

      <div className="space-y-2.5">
        <SectionTitle>{d.sectionMain}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={d.titleLabel} error={fieldErrors.title} className="sm:col-span-2">
            <Input
              name="title"
              maxLength={MAX_TITLE_LENGTH}
              defaultValue={project?.title ?? ""}
              placeholder={d.titlePlaceholder}
              autoFocus
              required
            />
          </Field>
          <Field label={d.clientLabel} error={fieldErrors.clientName} hint={d.optionalHint}>
            <Input
              name="clientName"
              maxLength={MAX_NAME_LENGTH}
              defaultValue={project?.clientName ?? ""}
              placeholder={d.clientPlaceholder}
              list={clientSuggestions.length > 0 ? datalistId : undefined}
              autoComplete="off"
            />
            {clientSuggestions.length > 0 ? (
              <datalist id={datalistId}>
                {clientSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            ) : null}
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={d.typeLabel} error={fieldErrors.type}>
            <Select name="type" defaultValue={project?.type ?? "AD"}>
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {getProjectTypeLabel(type, locale)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={d.statusLabel}
            error={fieldErrors.status}
            hint={isArchived ? dict.errors.unarchiveToChangeStatus : undefined}
          >
            <Select
              name={isArchived ? undefined : "status"}
              defaultValue={project?.status ?? "DISCUSSION"}
              disabled={isArchived}
            >
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {getProjectStatusLabel(status, locale)}
                </option>
              ))}
            </Select>
            {isArchived ? <input type="hidden" name="status" value={project.status} /> : null}
          </Field>
          <Field label={d.currencyLabel} error={fieldErrors.currency}>
            <Select
              name="currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {CURRENCIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>

      <div className="space-y-2.5">
        <SectionTitle>{d.sectionBilling}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={d.billingLabel} error={fieldErrors.billingType}>
            <Select
              name="billingType"
              value={billingType}
              onChange={(event) => setBillingType(event.target.value)}
            >
              {BILLING_TYPES.map((type) => (
                <option key={type} value={type}>
                  {getBillingTypeLabel(type, locale)}
                </option>
              ))}
            </Select>
          </Field>

          {billingType === "FIXED" ? (
            <Field
              label={d.fixedAmountLabel(currency)}
              error={fieldErrors.fixedAmount}
              hint={d.laterHint}
            >
              <Input
                name="fixedAmount"
                inputMode="decimal"
                placeholder={placeholderMoney}
                value={fixedDraft}
                onChange={(event) => setFixedDraft(event.target.value)}
              />
            </Field>
          ) : (
            <Field
              label={d.hourlyRateLabel(currency)}
              error={fieldErrors.hourlyRate}
              hint={d.hourlyFormulaHint}
            >
              <Input
                name="hourlyRate"
                inputMode="decimal"
                placeholder={placeholderMoney}
                value={hourlyDraft}
                onChange={(event) => setHourlyDraft(event.target.value)}
              />
            </Field>
          )}

          {billingType === "FIXED" ? (
            <input type="hidden" name="hourlyRate" value="" />
          ) : (
            <input type="hidden" name="fixedAmount" value="" />
          )}

          <Field label={d.entityTypeLabel} error={fieldErrors.entityType} hint={d.entityTaxHint}>
            <Select name="entityType" defaultValue={project?.entityType ?? "INDIVIDUAL"}>
              {ENTITY_TYPES.map((entity) => (
                <option key={entity} value={entity}>
                  {getEntityTypeLabel(entity, locale)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>

      <div className="space-y-2.5">
        <SectionTitle>{d.sectionSchedule}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field as="div" label={d.deadlineLabel} error={fieldErrors.deadline}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                name="deadlineMode"
                aria-label={d.deadlineModeAria}
                value={deadlineMode}
                onChange={(event) => setDeadlineMode(event.target.value)}
                className="w-full shrink-0 sm:w-32"
              >
                {DATE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {getDateModeLabel(mode, locale)}
                  </option>
                ))}
              </Select>
              <Input
                name="deadline"
                type="date"
                aria-label={d.deadlineDateAria}
                defaultValue={project?.deadline ?? ""}
                disabled={deadlineMode !== "DATE"}
              />
            </div>
          </Field>

          <Field
            as="div"
            label={d.paymentDueLabel}
            error={fieldErrors.paymentDueDate}
            hint={d.paymentModeHint}
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                name="paymentMode"
                aria-label={d.paymentModeAria}
                value={paymentMode}
                onChange={(event) => setPaymentMode(event.target.value)}
                className="w-full shrink-0 sm:w-32"
              >
                {DATE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {getDateModeLabel(mode, locale)}
                  </option>
                ))}
              </Select>
              <Input
                name="paymentDueDate"
                type="date"
                aria-label={d.paymentDateAria}
                defaultValue={project?.paymentDueDate ?? ""}
                disabled={paymentMode !== "DATE"}
              />
            </div>
          </Field>
        </div>
      </div>

      <div className="space-y-2.5">
        <SectionTitle>{d.sectionUnits}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={d.unitsLabelLabel} error={fieldErrors.unitsLabel} hint={d.unitsLabelHint}>
            <Input
              name="unitsLabel"
              maxLength={MAX_UNITS_LABEL_LENGTH}
              defaultValue={project?.unitsLabel ?? ""}
              placeholder={d.unitsLabelPlaceholder}
            />
          </Field>
          <Field label={d.unitsTotalLabel} error={fieldErrors.unitsTotal}>
            <Input
              name="unitsTotal"
              type="number"
              min={1}
              placeholder={d.unitsTotalPlaceholder}
              defaultValue={project?.unitsTotal ?? ""}
            />
          </Field>
          <Field label={d.durationLabel} error={fieldErrors.durationMinutes}>
            <Input
              name="durationMinutes"
              type="number"
              min={0}
              placeholder={d.durationPlaceholder}
              defaultValue={project?.durationMinutes ?? ""}
            />
          </Field>
        </div>
      </div>

      <Field label={d.notesLabel} error={fieldErrors.notes}>
        <Textarea
          name="notes"
          rows={2}
          maxLength={MAX_NOTE_LENGTH}
          className="min-h-16"
          defaultValue={project?.notes ?? ""}
          placeholder={d.notesPlaceholder}
        />
      </Field>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" onClick={onClose}>
          {dict.common.cancel}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? dict.common.saving : project ? d.submitSave : d.submitCreate}
        </Button>
      </div>
    </form>
  );
}

export function ProjectDialog({
  project,
  clientSuggestions = [],
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger = false,
  triggerLabel,
}: {
  project?: Project;
  clientSuggestions?: string[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  triggerLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { dict } = useI18n();
  const d = dict.dialogs.project;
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
        <Button
          variant={project ? "secondary" : "default"}
          size={project ? "sm" : "default"}
          onClick={() => handleOpenChange(true)}
        >
          {project ? dict.common.edit : (triggerLabel ?? d.newTrigger)}
        </Button>
      ) : null}

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={project ? d.editTitle : d.newTitle}
        className="max-w-2xl"
      >
        {open ? (
          <ProjectForm
            project={project}
            clientSuggestions={clientSuggestions}
            onClose={() => handleOpenChange(false)}
          />
        ) : null}
      </Dialog>
    </>
  );
}
