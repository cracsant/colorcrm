"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useActionForm } from "@/lib/actions/form";
import { createPayment, updatePayment } from "@/lib/actions/payments";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import type { Payment } from "@/lib/db/schema";
import { todayISO } from "@/lib/dates";
import { CURRENCIES, type Currency } from "@/lib/money";

export type ProjectOption = {
  id: string;
  title: string;
  currency: string;
};

export function PaymentDialog({
  projects,
  projectId: initialProjectId,
  payment,
  defaultOpen = false,
  prefillAmount,
  triggerLabel,
}: {
  projects: ProjectOption[];
  projectId?: string;
  payment?: Payment;
  defaultOpen?: boolean;
  /** Сумма в минорных единицах для предзаполнения при создании. */
  prefillAmount?: number;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const isEdit = payment != null;
  const initialId = payment?.projectId ?? initialProjectId ?? projects[0]?.id ?? "";
  const [projectId, setProjectId] = useState(initialId);
  const [currency, setCurrency] = useState<Currency>(
    (payment?.currency as Currency | undefined) ??
      (projects.find((project) => project.id === initialId)?.currency as Currency | undefined) ??
      "RUB",
  );

  const action = isEdit ? updatePayment : createPayment;
  const { onSubmit, error, fieldErrors, pending } = useActionForm(action, {
    onSuccess: () => {
      setOpen(false);
      toast.success(isEdit ? "Платёж обновлён" : "Платёж добавлен");
    },
  });

  const selected = projects.find((project) => project.id === projectId);
  const needsRate = selected != null && currency !== selected.currency;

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
        onOpenChange={setOpen}
        title={isEdit ? "Редактировать платёж" : "Новый платёж"}
      >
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
                defaultValue={
                  payment
                    ? (payment.amountMinor / 100).toFixed(2)
                    : prefillAmount != null
                      ? (prefillAmount / 100).toFixed(2)
                      : ""
                }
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

          {needsRate ? (
            <Field
              label={`Курс к ${selected?.currency}`}
              error={fieldErrors.fxRate}
              hint="Сколько единиц валюты проекта за 1 единицу валюты платежа"
            >
              <Input
                name="fxRate"
                inputMode="decimal"
                placeholder="например, 90"
                defaultValue={
                  payment?.fxRateToProject != null ? String(payment.fxRateToProject) : ""
                }
                required
              />
            </Field>
          ) : null}

          <div className="grid grid-cols-2 gap-4">
            <Field label="Дата" error={fieldErrors.paidAt}>
              <Input
                name="paidAt"
                type="date"
                defaultValue={payment?.paidAt ?? todayISO()}
                required
              />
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
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" disabled={pending || !projectId}>
              {pending ? "Сохраняю…" : isEdit ? "Сохранить" : "Добавить"}
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
