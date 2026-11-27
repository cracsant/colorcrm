"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cancelPendingRestore, restoreFromBackup } from "@/lib/actions/backup";

const CONFIRM_WORD = "восстановить";

/** Восстановление разрушительное, поэтому просим ввести слово, а не нажать «Да». */
export function RestoreBackupButton({ name }: { name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const ready = typed.trim().toLowerCase() === CONFIRM_WORD;

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setTyped("");
  }

  function onRestore() {
    const formData = new FormData();
    formData.set("name", name);

    startTransition(async () => {
      try {
        const result = await restoreFromBackup(formData);
        if (result.ok) {
          handleOpenChange(false);
          toast.success("Восстановление заказано", {
            description: "Закройте приложение и запустите снова — база заменится при старте.",
          });
          router.refresh();
        } else {
          toast.error(result.error);
        }
      } catch {
        toast.error("Не удалось заказать восстановление");
      }
    });
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => handleOpenChange(true)}
        aria-label={`Восстановить из копии ${name}`}
        title={`Восстановить из копии ${name}`}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>

      <Dialog
        open={open}
        onOpenChange={handleOpenChange}
        title="Восстановить базу из копии"
        description={name}
      >
        <div className="space-y-4 text-sm">
          <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            Текущая база будет заменена этой копией. Все проекты, платежи и часы, добавленные после
            неё, исчезнут. Копия текущей базы сохранится автоматически — файл
            <span className="font-medium"> crm-before-restore-*.db</span> в папке бэкапов.
          </div>

          <p className="text-xs text-muted">
            Замена произойдёт при следующем запуске приложения: под открытой базой SQLite файл не
            подменить. После подтверждения закройте окно и запустите ColorCRM снова.
          </p>

          <Field label={`Введите «${CONFIRM_WORD}», чтобы подтвердить`}>
            <Input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={CONFIRM_WORD}
              autoComplete="off"
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => handleOpenChange(false)} disabled={pending}>
              Отмена
            </Button>
            <Button variant="danger" onClick={onRestore} disabled={!ready || pending}>
              {pending ? "Заказываю…" : "Восстановить"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

export function CancelRestoreButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onClick() {
    startTransition(async () => {
      try {
        const result = await cancelPendingRestore();
        if (result.ok) {
          toast.success("Восстановление отменено");
          router.refresh();
        } else {
          toast.error(result.error);
        }
      } catch {
        toast.error("Не удалось отменить восстановление");
      }
    });
  }

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={pending}>
      {pending ? "Отменяю…" : "Отменить"}
    </Button>
  );
}
