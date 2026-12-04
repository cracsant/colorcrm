"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { redirectToLogin } from "@/lib/actions/client";
import { useI18n } from "@/lib/i18n/client";

export function RevokeSessionsButton() {
  const { dict } = useI18n();
  const s = dict.settings;
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function onRevoke() {
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch("/api/auth/revoke-all", { method: "POST" });
      if (res.status === 401) {
        toast.error(dict.errors.sessionExpired);
        redirectToLogin();
        return;
      }
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && data?.ok) {
        setOpen(false);
        toast.success(s.revokeSuccess);
      } else {
        toast.error(data?.error ?? s.revokeError);
      }
    } catch {
      toast.error(dict.login.networkError);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <LogOut className="h-4 w-4" /> {s.revokeSessionsButton}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) setOpen(next);
        }}
        title={s.revokeDialogTitle}
      >
        <div className="space-y-4 text-sm">
          <p className="text-muted">{s.revokeDialogDescription}</p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
              autoFocus
            >
              {dict.common.cancel}
            </Button>
            <Button type="button" variant="danger" onClick={onRevoke} disabled={pending}>
              {pending ? s.revokingSessions : s.revokeConfirmButton}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
