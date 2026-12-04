"use client";

import { useEffect, useState } from "react";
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
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import type { Payment } from "@/lib/db/schema";
import { todayISO } from "@/lib/dates";
import { CURRENCIES, MAX_FX_RATE, isCurrency, toMinor, type Currency } from "@/lib/money";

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
    // Игнорируем ошибку доступа к localStorage.
  }
  return "TRANSFER";
}

function saveLastPaymentMethod(method: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LAST_METHOD_STORAGE_KEY, method);
  } catch {
    // Игнорируем ошибку записи.
  }
}

export type ProjectOption = {
  id: string;
  title: string;
  currency: string;
  group?: "active" | "debt" | "other";
  debtMinor?: number;
  billingType?: string;
  hourlyRateMinor?: number | null;
};

function amountValue(minor: number | null | undefined): string {
  if (minor == null) return "";
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

function fxPlaceholder(from: string, to: string): string {
  if (from === "USD" && to === "RUB") return "например, 90";
  if (from === "EUR" && to === "RUB") return "например, 98";
  if (from === "RUB" && to === "USD") return "например, 0.011";
  if (from === "RUB" && to === "EUR") return "например, 0.01";
  return "например, 1.08";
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
        toast.success("Платёж добавлен", {
          description: "Проект на этапе «Сдача» полностью оплачен — можно закрыть его в карточке.",
          action: {
            label: "Открыть",
            onClick: () => router.push(`/projects/${targetId}`),
          },
        });
      } else {
        toast.success(isEdit ? "Платёж обновлён" : "Платёж добавлен");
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

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {payment ? <input type="hidden" name="id" value={payment.id} /> : null}

      <Field label="Проект" error={fieldErrors.projectId}>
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
          }}
          required
        >
          <option value="">Выберите проект</option>
          {hasMultipleGroups ? (
            <>
              {activeGroup.length > 0 ? (
                <optgroup label="Активные">
                  {activeGroup.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {debtGroup.length > 0 ? (
                <optgroup label="Завершённые с долгом">
                  {debtGroup.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.title}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {otherGroup.length > 0 ? (
                <optgroup label="Прочие">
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
          <Field label="Сумма" error={fieldErrors.amount}>
            <Input
              name="amount"
              inputMode="decimal"
              placeholder="0,00"
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Валюта" error={fieldErrors.currency}>
            <Select
              name="currency"
              value={currency}
              onChange={(event) => setCurrency(event.target.value as Currency)}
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
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs text-muted transition-colors hover:border-accent/50 hover:text-text"
          >
            Подставить остаток:{" "}
            <Money
              minor={selectedDebt}
              currency={selected.currency}
              className="font-medium text-text"
            />
          </button>
        ) : null}

        {overpayMinor != null && selected ? (
          <p className="text-xs text-warning">
            Сумма превышает остаток долга на{" "}
            <Money minor={overpayMinor} currency={selected.currency} className="font-medium" /> —
            запишется переплата.
          </p>
        ) : null}
      </div>

      {needsRate && selected ? (
        <div className="space-y-1">
          <Field
            label={`Курс к ${selected.currency}`}
            error={fieldErrors.fxRate}
            hint="Сколько единиц валюты проекта за 1 единицу валюты платежа"
          >
            <Input
              name="fxRate"
              inputMode="decimal"
              placeholder={fxPlaceholder(currency, selected.currency)}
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
        <Field label="Дата" error={fieldErrors.paidAt}>
          <Input name="paidAt" type="date" defaultValue={payment?.paidAt ?? todayISO()} required />
        </Field>
        <Field label="Способ" error={fieldErrors.method}>
          <Select name="method" value={method} onChange={(event) => setMethod(event.target.value)}>
            {PAYMENT_METHODS.map((item) => (
              <option key={item} value={item}>
                {PAYMENT_METHOD_LABEL[item]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="Заметка" error={fieldErrors.note}>
        <Textarea name="note" defaultValue={payment?.note ?? ""} />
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

export function PaymentDialog({
  projects,
  projectId: initialProjectId,
  defaultProjectId,
  defaultCurrency,
  payment,
  defaultOpen = false,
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
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
  /** Сумма в минорных единицах для предзаполнения при создании. */
  prefillAmount?: number;
  triggerLabel?: string;
  triggerVariant?: ButtonProps["variant"];
  triggerClassName?: string;
}) {
  const resolvedProjectId = defaultProjectId ?? initialProjectId;
  const router = useRouter();
  const pathname = usePathname();
  const isEdit = payment != null;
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
            aria-label="Изменить платёж"
            title="Изменить"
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
            {triggerLabel ?? "+ Платёж"}
          </Button>
        )
      ) : null}

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={isEdit ? "Редактировать платёж" : "Новый платёж"}
      >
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
