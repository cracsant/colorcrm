"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const ROUTES: Record<string, string> = {
  t: "/",
  p: "/projects",
  c: "/clients",
  f: "/finance",
  s: "/time",
};

export function KeyboardShortcuts() {
  const router = useRouter();
  const pending = useRef<string | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;

      if (pending.current === "g") {
        pending.current = null;
        const route = ROUTES[event.key];
        if (route) {
          event.preventDefault();
          router.push(route);
        }
        return;
      }

      if (event.key === "g") {
        pending.current = "g";
        window.setTimeout(() => {
          pending.current = null;
        }, 1200);
        return;
      }

      if (event.key === "n") {
        event.preventDefault();
        router.push("/projects?new=1");
      }

      if (event.key === "p") {
        event.preventDefault();
        router.push("/finance?new=1");
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return null;
}
