"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function LogoutButton({
  variant = "sidebar",
  onBeforeLogout,
}: {
  variant?: "sidebar" | "button";
  onBeforeLogout?: () => void;
}) {
  const { dict } = useI18n();
  const [pending, setPending] = useState(false);

  async function onLogout() {
    if (pending) return;
    setPending(true);
    onBeforeLogout?.();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  if (variant === "button") {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={onLogout} disabled={pending}>
        <LogOut className="h-4 w-4" />
        {pending ? dict.nav.loggingOut : dict.nav.logout}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={onLogout}
      disabled={pending}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-surface/80 hover:text-text disabled:opacity-60",
      )}
    >
      <LogOut className="h-4 w-4" />
      {pending ? dict.nav.loggingOut : dict.nav.logout}
    </button>
  );
}
