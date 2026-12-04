"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Money } from "@/components/money";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { closeProject } from "@/lib/actions/projects";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from "@/lib/constants";
import { todayISO } from "@/lib/dates";
import { isCurrency } from "@/lib/money";

const LAST_METHOD_STORAGE_KEY = "colorcrm:last-payment-method";

function readInitialMethod(): string {
  if (typeof window === "undefined") return "TRANSFER";
  try {
    const stored = localStorage.getItem(LAST_METHOD_STORAGE_KEY);
    if (stored && (PAYMENT_METHODS as readonly string[]).includes(stored)) return stored;
  } catch {
    // ignore
  }
  return "TRANSFER";
}

export function CloseProjectDialog({
  projectId,
  projectTitle,
  currency,
  debtMinor,
  variant = "secondary",
  label = "Закрыть проект",
  compact = false,
  className,
}: {
  projectId: string;
  projectTitle: string;
  currency: string;
  debtMinor: number;
  variant?: ButtonProps["variant"];
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<string>(readInitialMethod);
  const [paidAt, setPaidAt] = useState<string>(todayISO);
  const [pending, startTransition] = useTransition();

  const safeCurrency = isCurrency(currency) ? currency : "RUB";
  const hasDebt = debtMinor > 0;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setMethod(readInitialMethod());
      setPaidAt(todayISO());
    }
  }

  function submit(recordPayment: boolean) {
    startTransition(async () => {
      try {
        const result = await closeProject(
          projectId,
          recordPayment ? { recordPayment: true, method, paidAt } : { recordPayment: false },
        );
        if (result.ok) {
          if (recordPayment) {
            try {
              localStorage.setItem(LAST_METHOD_STORAGE_KEY, method);
            } catch {
              // ignore
            }
          }
          setOpen(false);
          toast.success(
            result.data?.paymentRecorded ? "Проект закрыт, оплата записана" : "Проект закрыт",
          );
          router.refresh();
        } else if (isAuthExpiredMessage(result.error)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated()) return;
        toast.error("Не удалось закрыть проект");
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        className={compact ? "h-6 px-2 text-[11px]" : className}
        onClick={() => handleOpenChange(true)}
        disabled={pending}
      >
        {!compact ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
        {compact ? "Закрыть" : label}
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={`Закрыть «${projectTitle}»`}
        description="Проект перейдёт в статус «Сдача» и переедет во вкладку «Завершённые»."
      >
        <div className="space-y-4 text-sm">
          {hasDebt ? (
            <>
              <div className="rounded-md bg-surface-2 px-3 py-2.5">
                <p className="text-xs text-muted">Остаток долга</p>
                <p className="mt-0.5 text-base font-semibold tabular">
                  <Money minor={debtMinor} currency={safeCurrency} />
                </p>
                <p className="mt-1 text-xs text-muted">
                  Если закрыть с долгом, проект останется в разделе «Дебиторка» до оплаты.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Способ оплаты (если записать)">
                  <Select value={method} onChange={(event) => setMethod(event.target.value)}>
                    {PAYMENT_METHODS.map((item) => (
                      <option key={item} value={item}>
                        {PAYMENT_METHOD_LABEL[item]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Дата платежа">
                  <Input
                    type="date"
                    value={paidAt}
                    onChange={(event) => setPaidAt(event.target.value)}
                  />
                </Field>
              </div>
            </>
          ) : (
            <p className="text-muted">Долга по проекту нет. Можно завершать.</p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={pending}
            >
              Отмена
            </Button>
            {hasDebt ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => submit(false)}
                  disabled={pending}
                >
                  Закрыть с долгом
                </Button>
                <Button
                  type="button"
                  variant="default"
                  onClick={() => submit(true)}
                  disabled={pending}
                >
                  {pending ? (
                    "Закрываю…"
                  ) : (
                    <>
                      Закрыть и записать оплату (
                      <Money minor={debtMinor} currency={safeCurrency} />)
                    </>
                  )}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="default"
                onClick={() => submit(false)}
                disabled={pending}
              >
                {pending ? "Закрываю…" : "Закрыть проект"}
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
