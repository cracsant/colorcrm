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
import { createPayment, updatePayment } from "@/lib/actions/payments";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import type { Payment } from "@/lib/db/schema";
import { todayISO } from "@/lib/dates";
import { OPEN_DIALOG_EVENT, type OpenDialogKind } from "@/lib/events";
import {
  CURRENCIES,
  MAX_FX_RATE,
  isCurrency,
  toMinor,
  type Currency,
} from "@/lib/money";

export type ProjectOption = {
  id: string;
  title: string;
  currency: string;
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

  const action = isEdit ? updatePayment : createPayment;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: (data) => {
      onClose();
      const suggestClose = (data as { suggestClose?: boolean } | undefined)?.suggestClose;
      if (!isEdit && suggestClose) {
        toast.success("Платёж добавлен", {
          description: "Проект на этапе «Сдача» полностью оплачен — можно закрыть его в карточке.",
        });
      } else {
        toast.success(isEdit ? "Платёж обновлён" : "Платёж добавлен");
      }
    },
  });

  const selected = projects.find((project) => project.id === projectId);
  const needsRate = selected != null && currency !== selected.currency;
  const preview = needsRate ? computeRatePreview(amountInput, fxRateInput) : null;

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
            const project = projects.find((item) => item.id === id);
            if (project) setCurrency(project.currency as Currency);
          }}
          required
        >
          <option value="">Выберите проект</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
            </option>
          ))}
        </Select>
      </Field>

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

      <div className="grid grid-cols-2 gap-4">
        <Field label="Дата" error={fieldErrors.paidAt}>
          <Input name="paidAt" type="date" defaultValue={payment?.paidAt ?? todayISO()} required />
        </Field>
        <Field label="Способ" error={fieldErrors.method}>
          <Select name="method" defaultValue={payment?.method ?? "TRANSFER"}>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABEL[method]}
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
  prefillAmount,
  triggerLabel,
  listenGlobalOpen = false,
}: {
  projects: ProjectOption[];
  projectId?: string;
  defaultProjectId?: string;
  defaultCurrency?: string;
  payment?: Payment;
  defaultOpen?: boolean;
  /** Сумма в минорных единицах для предзаполнения при создании. */
  prefillAmount?: number;
  triggerLabel?: string;
  listenGlobalOpen?: boolean;
}) {
  const resolvedProjectId = defaultProjectId ?? initialProjectId;
  const router = useRouter();
  const pathname = usePathname();
  const isEdit = payment != null;
  const [open, setOpen] = useState(defaultOpen);

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  useEffect(() => {
    if (!listenGlobalOpen || isEdit) return;
    function onOpenDialog(event: Event) {
      const custom = event as CustomEvent<OpenDialogKind>;
      if (custom.detail === "payment") {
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
      {isEdit ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
          aria-label="Изменить платёж"
          title="Изменить"
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setOpen(true)}
          disabled={projects.length === 0}
        >
          {triggerLabel ?? "+ Платёж"}
        </Button>
      )}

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
