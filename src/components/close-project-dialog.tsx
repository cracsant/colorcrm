"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { PaymentDialog } from "@/components/forms/payment-dialog";
import { Money } from "@/components/money";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import {
  isAuthExpiredResult,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { closeProject } from "@/lib/actions/projects";
import { getPaymentMethodLabel, PAYMENT_METHODS } from "@/lib/constants";
import { todayISO } from "@/lib/dates";
import { useI18n } from "@/lib/i18n/client";
import { isCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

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
  label,
  compact = false,
  compactLabel,
  className,
}: {
  projectId: string;
  projectTitle: string;
  currency: string;
  debtMinor: number;
  variant?: ButtonProps["variant"];
  label?: string;
  compact?: boolean;
  compactLabel?: string;
  className?: string;
}) {
  const router = useRouter();
  const { locale, dict } = useI18n();
  const d = dict.dialogs.closeProject;
  const [open, setOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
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
          toast.success(result.data?.paymentRecorded ? d.closedWithPaymentToast : d.closedToast);
          router.refresh();
        } else if (isAuthExpiredResult(result)) {
          toast.error(result.error);
          redirectToLogin();
        } else {
          toast.error(result.error);
        }
      } catch {
        if (await redirectIfUnauthenticated(locale)) return;
        toast.error(d.closeError);
      }
    });
  }

  const buttonLabel = compact
    ? (compactLabel ?? (hasDebt ? dict.dashboard.paymentButton : dict.dashboard.closeButton))
    : (label ?? d.confirmButton);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size="sm"
        className={cn(compact ? "h-6 px-2 text-[11px]" : undefined, className)}
        onClick={() => handleOpenChange(true)}
        disabled={pending}
      >
        {!compact ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
        {buttonLabel}
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title={d.title(projectTitle)}
        description={d.description}
        className={hasDebt ? "max-w-xl" : undefined}
      >
        <div className="space-y-4 text-sm">
          {hasDebt ? (
            <>
              <div className="rounded-xl border border-border bg-surface-2/80 px-3.5 py-3">
                <p className="text-xs text-muted">{d.debtHeading}</p>
                <p className="mt-0.5 text-lg font-semibold tabular text-text">
                  <Money minor={debtMinor} currency={safeCurrency} />
                </p>
                <p className="mt-1 text-xs text-muted">{d.debtHint}</p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label={d.methodLabel}>
                  <Select value={method} onChange={(event) => setMethod(event.target.value)}>
                    {PAYMENT_METHODS.map((item) => (
                      <option key={item} value={item}>
                        {getPaymentMethodLabel(item, locale)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={d.paidAtLabel}>
                  <Input
                    type="date"
                    value={paidAt}
                    onChange={(event) => setPaidAt(event.target.value)}
                  />
                </Field>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setPaymentDialogOpen(true);
                }}
                disabled={pending}
                className="text-xs text-accent transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {d.partialPaymentLink}
              </button>
            </>
          ) : (
            <p className="text-muted">{d.noDebtInfo}</p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() => handleOpenChange(false)}
              disabled={pending}
            >
              {dict.common.cancel}
            </Button>
            {hasDebt ? (
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => submit(false)}
                  disabled={pending}
                >
                  {d.closeWithDebtButton}
                </Button>
                <Button
                  type="button"
                  variant="default"
                  onClick={() => submit(true)}
                  disabled={pending}
                >
                  {pending ? (
                    d.closingButton
                  ) : (
                    <span>
                      {d.payAndClosePrefix}
                      <Money minor={debtMinor} currency={safeCurrency} />
                      {d.payAndCloseSuffix}
                    </span>
                  )}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="default"
                onClick={() => submit(false)}
                disabled={pending}
              >
                {pending ? d.closingButton : d.noDebtConfirmButton}
              </Button>
            )}
          </div>
        </div>
      </Dialog>

      {hasDebt ? (
        <PaymentDialog
          projects={[
            {
              id: projectId,
              title: projectTitle,
              currency: safeCurrency,
              debtMinor,
            },
          ]}
          defaultProjectId={projectId}
          defaultCurrency={safeCurrency}
          prefillAmount={debtMinor}
          open={paymentDialogOpen}
          onOpenChange={setPaymentDialogOpen}
          hideTrigger
        />
      ) : null}
    </>
  );
}
