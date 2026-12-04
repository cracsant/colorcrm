"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { redirectToLogin } from "@/lib/actions/client";

export function RevokeSessionsButton() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function onRevoke() {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch("/api/auth/revoke-all", { method: "POST" });
      if (res.status === 401) {
        toast.error("Сессия истекла — войдите снова");
        redirectToLogin();
        return;
      }
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && data?.ok) {
        setOpen(false);
        toast.success("Все остальные устройства разлогинены");
      } else {
        toast.error(data?.error ?? "Не удалось сбросить сессии");
      }
    } catch {
      toast.error("Нет связи с сервером");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <LogOut className="h-4 w-4" /> Выйти везде, кроме этого браузера
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) setOpen(next);
        }}
        title="Завершить все остальные сессии?"
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">
            Ключ подписи в <code className="rounded bg-surface-2 px-1 text-xs">.auth-secret</code>{" "}
            будет перевыпущен. Все остальные браузеры и телефоны сразу потребуют повторного входа, а
            текущий браузер останется авторизованным.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
              autoFocus
            >
              Отмена
            </Button>
            <Button type="button" variant="danger" onClick={onRevoke} disabled={pending}>
              {pending ? "Сбрасываю…" : "Завершить"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
