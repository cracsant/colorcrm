"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Money } from "@/components/money";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createPayment, updatePayment } from "@/lib/actions/payments";
import { getPaymentMethodLabel, PAYMENT_METHODS } from "@/lib/constants";
import { todayISO } from "@/lib/dates";
import type { Payment } from "@/lib/db/schema";
import { useI18n } from "@/lib/i18n/client";
import { CURRENCIES, MAX_FX_RATE, isCurrency, toMinor, type Currency } from "@/lib/money";
import { MAX_NOTE_LENGTH } from "@/lib/validation";

type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const LAST_METHOD_STORAGE_KEY = "colorcrm:last-payment-method";

function readLastPaymentMethod(): PaymentMethod {
  if (typeof window === "undefined") return "TRANSFER";
  try {
    const stored = localStorage.getItem(LAST_METHOD_STORAGE_KEY);
    if (stored && (PAYMENT_METHODS as readonly string[]).includes(stored)) {
      return stored as PaymentMethod;
    }
  } catch {
    // ignore
  }
  return "TRANSFER";
}

function saveLastPaymentMethod(method: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LAST_METHOD_STORAGE_KEY, method);
  } catch {
    // ignore
  }
}

export type ProjectOption = {
  id: string;
  title: string;
  clientName?: string | null;
  status?: string;
  archivedAt?: number | null;
  archiveReason?: string | null;
  currency: string;
  group?: "active" | "debt" | "other";
  earnedMinor?: number;
  debtMinor?: number;
  billingType?: string;
  hourlyRateMinor?: number | null;
};

function amountValue(minor: number | null | undefined): string {
  if (minor == null) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

function fxExampleNumber(from: string, to: string): string {
  if (from === "USD" && to === "RUB") return "90";
  if (from === "EUR" && to === "RUB") return "98";
  if (from === "RUB" && to === "USD") return "0.011";
  if (from === "RUB" && to === "EUR") return "0.01";
  return "1.08";
}

function computeRatePreview(
  amountInput: string,
  fxRateInput: string,
): { amountMinor: number; rate: number; convertedMinor: number } | null {
  try {
    const amountMinor = toMinor(amountInput);
    const trimmed = fxRateInput.trim();
    if (amountMinor <= 0 || !/^\d+([.,]\d+)?$/.test(trimmed)) return null;
    const rate = Number(trimmed.replace(",", "."));
    if (!Number.isFinite(rate) || rate <= 0 || rate > MAX_FX_RATE) return null;
    const convertedMinor = Math.round(amountMinor * rate);
    if (!Number.isSafeInteger(convertedMinor)) return null;
    return { amountMinor, rate, convertedMinor };
  } catch {
    return null;
  }
}

function PaymentForm({
  projects,
  initialProjectId,
  defaultCurrency,
  payment,
  prefillAmount,
  onClose,
}: {
  projects: ProjectOption[];
  initialProjectId?: string;
  defaultCurrency?: string;
  payment?: Payment;
  prefillAmount?: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.payment;
  const isEdit = payment != null;
  const initialId = payment?.projectId ?? initialProjectId ?? projects[0]?.id ?? "";
  const [projectId, setProjectId] = useState(initialId);
  const [currency, setCurrency] = useState<Currency>(
    (payment?.currency as Currency | undefined) ??
      (defaultCurrency && isCurrency(defaultCurrency) ? defaultCurrency : undefined) ??
      (projects.find((project) => project.id === initialId)?.currency as Currency | undefined) ??
      "RUB",
  );
  const [amountInput, setAmountInput] = useState(() =>
    payment ? amountValue(payment.amountMinor) : amountValue(prefillAmount),
  );
  const [amountTouched, setAmountTouched] = useState(false);
  const [fxRateInput, setFxRateInput] = useState(() =>
    payment?.fxRateToProject != null ? String(payment.fxRateToProject) : "",
  );
  const [method, setMethod] = useState<string>(() => payment?.method ?? readLastPaymentMethod());

  const action = isEdit ? updatePayment : createPayment;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: (data) => {
      if (!isEdit) saveLastPaymentMethod(method);
      onClose();
      const res = data as { suggestClose?: boolean; projectId?: string } | undefined;
      if (!isEdit && res?.suggestClose && res.projectId) {
        const targetId = res.projectId;
        const alreadyOnProjectPage = pathname === `/projects/${targetId}`;
        toast.success(d.quickPaidToast, {
          description: d.quickPaidReadyToCloseToast,
          action: alreadyOnProjectPage
            ? undefined
            : {
                label: d.quickPaidOpenAction,
                onClick: () => router.push(`/projects/${targetId}`),
              },
        });
      } else {
        toast.success(isEdit ? d.updatedToast : d.createdToast);
      }
    },
  });

  const selected = projects.find((project) => project.id === projectId);
  const needsRate = selected != null && currency !== selected.currency;
  const preview = needsRate ? computeRatePreview(amountInput, fxRateInput) : null;

  const activeGroup = projects.filter((item) => item.group === "active");
  const debtGroup = projects.filter((item) => item.group === "debt");
  const otherGroup = projects.filter((item) => item.group === "other");
  const hasMultipleGroups =
    [activeGroup.length, debtGroup.length, otherGroup.length].filter((len) => len > 0).length > 1;

  const selectedDebt =
    !isEdit && selected?.debtMinor && selected.debtMinor > 0 ? selected.debtMinor : null;
  const remainingFormatted = selectedDebt != null ? amountValue(selectedDebt) : null;
  const showFillRemaining =
    selectedDebt != null &&
    remainingFormatted !== null &&
    (amountInput.trim() !== remainingFormatted || currency !== selected?.currency);

  let enteredInProjectCurrency: number | null = null;
  if (needsRate) {
    enteredInProjectCurrency = preview?.convertedMinor ?? null;
  } else {
    try {
      const minor = toMinor(amountInput);
      if (minor > 0) enteredInProjectCurrency = minor;
    } catch {
      enteredInProjectCurrency = null;
    }
  }
  const overpayMinor =
    !isEdit &&
    selectedDebt != null &&
    enteredInProjectCurrency != null &&
    enteredInProjectCurrency > selectedDebt
      ? enteredInProjectCurrency - selectedDebt
      : null;
  const showAlreadyPaidWarning =
    !isEdit &&
    selected != null &&
    (selected.earnedMinor ?? 0) > 0 &&
    (selected.debtMinor ?? 0) <= 0 &&
    enteredInProjectCurrency != null;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {payment ? <input type="hidden" name="id" value={payment.id} /> : null}

      <Field label={d.projectLabel} error={fieldErrors.projectId}>
        <Select
          name="projectId"
          value={projectId}
          onChange={(event) => {
            const id = event.target.value;
            setProjectId(id);
            setFxRateInput("");
            const project = projects.find((item) => item.id === id);
            if (project && isCurrency(project.currency)) {
              setCurrency(project.currency);
            }
            if (!isEdit && !amountTouched) {
              setAmountInput(
                project?.debtMinor && project.debtMinor > 0 ? amountValue(project.debtMinor) : "",
              );
            }
          }}
          required
        >
          {projects.length !== 1 || !projectId ? (
            <option value="">{d.selectProjectOption}</option>
          ) : null}
          {hasMultipleGroups ? (
            <>
              {activeGroup.length > 0 ? (
                <optgroup label={d.activeGroup}>
                  {activeGroup.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {debtGroup.length > 0 ? (
                <optgroup label={d.debtGroup}>
                  {debtGroup.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {otherGroup.length > 0 ? (
                <optgroup label={d.otherGroup}>
                  {otherGroup.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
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
        <div className="grid grid-cols-2 gap-4">
          <Field label={d.amountLabel} error={fieldErrors.amount}>
            <Input
              name="amount"
              inputMode="decimal"
              placeholder={locale === "en" ? "0.00" : "0,00"}
              value={amountInput}
              onChange={(event) => {
                setAmountInput(event.target.value);
                setAmountTouched(true);
              }}
              autoFocus
              required
            />
          </Field>
          <Field label={d.currencyLabel} error={fieldErrors.currency}>
            <Select
              name="currency"
              value={currency}
              onChange={(event) => {
                setCurrency(event.target.value as Currency);
                setFxRateInput("");
              }}
            >
              {CURRENCIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {showFillRemaining && selected && selectedDebt != null ? (
          <button
            type="button"
            onClick={() => {
              setAmountInput(amountValue(selectedDebt));
              if (isCurrency(selected.currency)) setCurrency(selected.currency);
              setFxRateInput("");
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted transition-colors hover:border-accent/50 hover:text-text"
          >
            {d.fillRemaining}{" "}
            <Money
              minor={selectedDebt}
              currency={selected.currency}
              className="font-medium text-text"
            />
          </button>
        ) : null}

        {overpayMinor != null && selected ? (
          <p className="text-xs text-warning">
            {d.overpaymentWarningPrefix}{" "}
            <Money minor={overpayMinor} currency={selected.currency} className="font-medium" />{" "}
            {d.overpaymentWarningSuffix}
          </p>
        ) : showAlreadyPaidWarning ? (
          <p className="text-xs text-warning">{d.alreadyPaidWarning}</p>
        ) : null}
      </div>

      {needsRate && selected ? (
        <div className="space-y-1">
          <Field
            label={d.fxRateLabel(selected.currency)}
            error={fieldErrors.fxRate}
            hint={d.fxRateHint}
          >
            <Input
              name="fxRate"
              inputMode="decimal"
              placeholder={d.fxPlaceholderExample(fxExampleNumber(currency, selected.currency))}
              value={fxRateInput}
              onChange={(event) => setFxRateInput(event.target.value)}
              required
            />
          </Field>
          {preview && isCurrency(selected.currency) ? (
            <p className="text-xs tabular text-muted">
              <Money minor={preview.amountMinor} currency={currency} /> × {preview.rate} ={" "}
              <Money minor={preview.convertedMinor} currency={selected.currency} />
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <Field label={d.paidAtLabel} error={fieldErrors.paidAt}>
          <Input name="paidAt" type="date" defaultValue={payment?.paidAt ?? todayISO()} required />
        </Field>
        <Field label={d.methodLabel} error={fieldErrors.method}>
          <Select name="method" value={method} onChange={(event) => setMethod(event.target.value)}>
            {PAYMENT_METHODS.map((item) => (
              <option key={item} value={item}>
                {getPaymentMethodLabel(item, locale)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label={d.noteLabel} error={fieldErrors.note}>
        <Textarea
          name="note"
          maxLength={MAX_NOTE_LENGTH}
          defaultValue={payment?.note ?? ""}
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

export function PaymentDialog({
  projects,
  projectId: initialProjectId,
  defaultProjectId,
  defaultCurrency,
  payment,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  hideTrigger = false,
  prefillAmount,
  triggerLabel,
  triggerVariant = "secondary",
  triggerClassName,
}: {
  projects: ProjectOption[];
  projectId?: string;
  defaultProjectId?: string;
  defaultCurrency?: string;
  payment?: Payment;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  prefillAmount?: number;
  triggerLabel?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerClassName?: string;
}) {
  const resolvedProjectId = defaultProjectId ?? initialProjectId;
  const router = useRouter();
  const pathname = usePathname();
  const { dict } = useI18n();
  const d = dict.dialogs.payment;
  const isEdit = payment != null;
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
            variant={triggerVariant}
            size="sm"
            className={triggerClassName}
            onClick={() => handleOpenChange(true)}
            disabled={projects.length === 0}
          >
            {triggerLabel ?? d.addButton}
          </Button>
        )
      ) : null}

      <Dialog open={open} onOpenChange={handleOpenChange} title={isEdit ? d.editTitle : d.newTitle}>
        {open ? (
          <PaymentForm
            projects={projects}
            initialProjectId={resolvedProjectId}
            defaultCurrency={defaultCurrency}
            payment={payment}
            prefillAmount={prefillAmount}
            onClose={() => handleOpenChange(false)}
          />
        ) : null}
      </Dialog>
    </>
  );
}
