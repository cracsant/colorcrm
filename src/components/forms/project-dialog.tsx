"use client";

import { useEffect, useState } from "react";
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
  BILLING_TYPE_LABEL,
  DATE_MODES,
  DATE_MODE_LABEL,
  ENTITY_TYPES,
  ENTITY_TYPE_LABEL,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  PROJECT_TYPE_LABEL,
} from "@/lib/constants";
import type { Project } from "@/lib/db/schema";
import { PROJECT_STATUS_LABEL } from "@/components/status-badge";
import { OPEN_DIALOG_EVENT, type OpenDialogKind } from "@/lib/events";
import { CURRENCIES } from "@/lib/money";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-medium uppercase tracking-wide text-muted">{children}</p>;
}

function amountValue(minor: number | null | undefined): string {
  if (minor == null) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const initialBillingType = project?.billingType ?? "FIXED";
  const [deadlineMode, setDeadlineMode] = useState(
    project?.deadlineMode ?? (project?.deadline ? "DATE" : "UNKNOWN"),
  );
  const [paymentMode, setPaymentMode] = useState(
    project?.paymentMode ?? (project?.paymentDueDate ? "DATE" : "UNKNOWN"),
  );
  const [billingType, setBillingType] = useState(initialBillingType);
  const [currency, setCurrency] = useState(project?.currency ?? "RUB");
  const [amountDraft, setAmountDraft] = useState(() =>
    amountValue(
      initialBillingType === "HOURLY" ? project?.hourlyRateMinor : project?.fixedAmountMinor,
    ),
  );

  const action = project ? updateProject : createProject;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      onClose();
      toast.success(project ? "Проект обновлён" : "Проект создан");
    },
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}

      <div className="space-y-3">
        <SectionTitle>Основное</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Название" error={fieldErrors.title}>
            <Input name="title" defaultValue={project?.title ?? ""} autoFocus required />
          </Field>
          <Field label="Заказчик" error={fieldErrors.clientName} hint="Необязательно">
            <Input
              name="clientName"
              defaultValue={project?.clientName ?? ""}
              placeholder="Студия, режиссёр, бренд"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Тип" error={fieldErrors.type}>
            <Select name="type" defaultValue={project?.type ?? "AD"}>
              {PROJECT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {PROJECT_TYPE_LABEL[type]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Статус" error={fieldErrors.status}>
            <Select name="status" defaultValue={project?.status ?? "DISCUSSION"}>
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PROJECT_STATUS_LABEL[status]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Валюта" error={fieldErrors.currency}>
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

      <div className="space-y-3">
        <SectionTitle>Оплата</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Как платит" error={fieldErrors.billingType}>
            <Select
              name="billingType"
              value={billingType}
              onChange={(event) => setBillingType(event.target.value)}
            >
              {BILLING_TYPES.map((type) => (
                <option key={type} value={type}>
                  {BILLING_TYPE_LABEL[type]}
                </option>
              ))}
            </Select>
          </Field>

          {billingType === "FIXED" ? (
            <Field
              label={`Фикс, ${currency}`}
              error={fieldErrors.fixedAmount}
              hint="Можно заполнить позже"
            >
              <Input
                name="fixedAmount"
                inputMode="decimal"
                placeholder="0,00"
                value={amountDraft}
                onChange={(event) => setAmountDraft(event.target.value)}
              />
            </Field>
          ) : (
            <Field
              label={`Ставка за час, ${currency}`}
              error={fieldErrors.hourlyRate}
              hint="Стоимость = ставка × часы"
            >
              <Input
                name="hourlyRate"
                inputMode="decimal"
                placeholder="0,00"
                value={amountDraft}
                onChange={(event) => setAmountDraft(event.target.value)}
              />
            </Field>
          )}

          {billingType === "FIXED" ? (
            <input type="hidden" name="hourlyRate" value="" />
          ) : (
            <input type="hidden" name="fixedAmount" value="" />
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Заказчик платит как"
            error={fieldErrors.entityType}
            hint="Физлицо — налог 4%, юрлицо — 6%"
          >
            <Select name="entityType" defaultValue={project?.entityType ?? "INDIVIDUAL"}>
              {ENTITY_TYPES.map((entity) => (
                <option key={entity} value={entity}>
                  {ENTITY_TYPE_LABEL[entity]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Хронометраж, мин" error={fieldErrors.durationMinutes}>
            <Input
              name="durationMinutes"
              type="number"
              min={0}
              defaultValue={project?.durationMinutes ?? ""}
            />
          </Field>
        </div>
      </div>

      <div className="space-y-3">
        <SectionTitle>Сроки</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field as="div" label="Дедлайн" error={fieldErrors.deadline}>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                name="deadlineMode"
                aria-label="Режим дедлайна"
                value={deadlineMode}
                onChange={(event) => setDeadlineMode(event.target.value)}
                className="w-full shrink-0 sm:w-36"
              >
                {DATE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {DATE_MODE_LABEL[mode]}
                  </option>
                ))}
              </Select>
              <Input
                name="deadline"
                type="date"
                aria-label="Дата дедлайна"
                defaultValue={project?.deadline ?? ""}
                disabled={deadlineMode !== "DATE"}
              />
            </div>
          </Field>

          <Field
            as="div"
            label="Оплата до"
            error={fieldErrors.paymentDueDate}
            hint="Если пусто — дедлайн"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                name="paymentMode"
                aria-label="Режим срока оплаты"
                value={paymentMode}
                onChange={(event) => setPaymentMode(event.target.value)}
                className="w-full shrink-0 sm:w-36"
              >
                {DATE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {DATE_MODE_LABEL[mode]}
                  </option>
                ))}
              </Select>
              <Input
                name="paymentDueDate"
                type="date"
                aria-label="Дата срока оплаты"
                defaultValue={project?.paymentDueDate ?? ""}
                disabled={paymentMode !== "DATE"}
              />
            </div>
          </Field>
        </div>
      </div>

      <div className="space-y-3">
        <SectionTitle>Объём</SectionTitle>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Что считаем" error={fieldErrors.unitsLabel} hint="Например, сниппеты">
            <Input
              name="unitsLabel"
              defaultValue={project?.unitsLabel ?? ""}
              placeholder="сниппетов"
            />
          </Field>
          <Field label="Всего, шт." error={fieldErrors.unitsTotal}>
            <Input
              name="unitsTotal"
              type="number"
              min={1}
              defaultValue={project?.unitsTotal ?? ""}
            />
          </Field>
        </div>
      </div>

      <Field label="Заметки" error={fieldErrors.notes}>
        <Textarea name="notes" defaultValue={project?.notes ?? ""} />
      </Field>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Сохраняю…" : "Сохранить"}
        </Button>
      </div>
    </form>
  );
}

export function ProjectDialog({
  project,
  defaultOpen = false,
  triggerLabel,
  listenGlobalOpen = false,
}: {
  project?: Project;
  defaultOpen?: boolean;
  triggerLabel?: string;
  listenGlobalOpen?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isEdit = project != null;
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  useEffect(() => {
    if (!listenGlobalOpen || isEdit) return;
    function onOpenDialog(event: Event) {
      const custom = event as CustomEvent<OpenDialogKind>;
      if (custom.detail === "project") {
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
      <Button
        variant={project ? "ghost" : "default"}
        size={project ? "sm" : "default"}
        onClick={() => setOpen(true)}
      >
        {project ? "Изменить" : (triggerLabel ?? "Добавить проект")}
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={project ? "Редактировать проект" : "Новый проект"}
        className="max-w-2xl"
      >
        {open ? <ProjectForm project={project} onClose={() => handleOpenChange(false)} /> : null}
      </Dialog>
    </>
  );
}
