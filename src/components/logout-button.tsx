"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LogoutButton({
  variant = "sidebar",
  onBeforeLogout,
}: {
  variant?: "sidebar" | "button";
  onBeforeLogout?: () => void;
}) {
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
        {pending ? "Выхожу…" : "Выйти"}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={onLogout}
      disabled={pending}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-2/70 hover:text-text disabled:opacity-60",
      )}
    >
      <LogOut className="h-4 w-4" />
      {pending ? "Выхожу…" : "Выйти"}
    </button>
  );
}
