"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  isAuthExpiredMessage,
  redirectIfUnauthenticated,
  redirectToLogin,
} from "@/lib/actions/client";
import { createBackup } from "@/lib/actions/backup";

export function BackupButton() {
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    try {
      const result = await createBackup();
      if (result.ok) {
        toast.success(result.data ? "Копия создана" : "База ещё не создана");
      } else if (isAuthExpiredMessage(result.error)) {
        toast.error(result.error);
        redirectToLogin();
      } else {
        toast.error(result.error);
      }
    } catch {
      if (await redirectIfUnauthenticated()) return;
      toast.error("Не удалось создать копию");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button variant="secondary" onClick={onClick} disabled={pending}>
      {pending ? "Копирую…" : "Сделать копию"}
    </Button>
  );
}

export function CopyPath({ path }: { path: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard
          .writeText(path)
          .then(() => toast.success("Путь скопирован"))
          .catch(() => toast.error("Не удалось скопировать"));
      }}
      className="break-all rounded bg-surface-2 px-2 py-1 text-left text-xs text-muted hover:text-text"
      title="Скопировать путь"
    >
      {path}
    </button>
  );
}
