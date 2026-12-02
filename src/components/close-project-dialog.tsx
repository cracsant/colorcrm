"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Money } from "@/components/money";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { closeProject } from "@/lib/actions/projects";
import { isCurrency } from "@/lib/money";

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
  const [pending, startTransition] = useTransition();

  const safeCurrency = isCurrency(currency) ? currency : "RUB";
  const hasDebt = debtMinor > 0;

  function submit(recordPayment: boolean) {
    startTransition(async () => {
      const result = await closeProject(projectId, { recordPayment });
      if (result.ok) {
        setOpen(false);
        toast.success(
          result.data?.paymentRecorded ? "Проект закрыт, оплата записана" : "Проект закрыт",
        );
        router.refresh();
      } else {
        toast.error(result.error);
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
        onClick={() => setOpen(true)}
        disabled={pending}
      >
        {!compact ? <CheckCircle2 className="h-3.5 w-3.5" /> : null}
        {compact ? "Закрыть" : label}
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Закрыть «${projectTitle}»`}
        description="Проект перейдёт в статус «Сдача» и переедет во вкладку «Завершённые»."
      >
        <div className="space-y-4 text-sm">
          {hasDebt ? (
            <div className="rounded-md bg-surface-2 px-3 py-2.5">
              <p className="text-xs text-muted">Остаток долга</p>
              <p className="mt-0.5 text-base font-semibold tabular">
                <Money minor={debtMinor} currency={safeCurrency} />
              </p>
              <p className="mt-1 text-xs text-muted">
                Если закрыть с долгом, проект останется в разделе «Дебиторка» до оплаты.
              </p>
            </div>
          ) : (
            <p className="text-muted">Долга по проекту нет. Можно завершать.</p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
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
