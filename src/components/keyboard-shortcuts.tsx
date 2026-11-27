"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { dispatchOpenDialog } from "@/lib/events";

const ROUTES: Record<string, string> = {
  KeyT: "/",
  KeyP: "/projects",
  KeyF: "/finance",
  KeyH: "/time",
  KeyS: "/settings",
};

export function KeyboardShortcuts() {
  const router = useRouter();
  const pathname = usePathname();
  const pending = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    function clearPending() {
      pending.current = null;
      if (timerRef.current != null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }

    function onKey(event: KeyboardEvent) {
      if (document.querySelector('[role="dialog"]')) {
        clearPending();
        return;
      }

      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (typing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

      if (pending.current === "KeyG") {
        clearPending();
        const route = ROUTES[event.code];
        if (route) {
          event.preventDefault();
          router.push(route);
        }
        return;
      }

      if (event.code === "KeyG") {
        clearPending();
        pending.current = "KeyG";
        timerRef.current = window.setTimeout(() => {
          pending.current = null;
          timerRef.current = null;
        }, 1200);
        return;
      }

      if (event.code === "KeyN") {
        event.preventDefault();
        if (pathname === "/projects") {
          dispatchOpenDialog("project");
        } else {
          router.push("/projects?new=1");
        }
        return;
      }

      if (event.code === "KeyP") {
        event.preventDefault();
        if (pathname === "/finance") {
          dispatchOpenDialog("payment");
        } else {
          router.push("/finance?new=1");
        }
        return;
      }

      if (event.code === "KeyH") {
        event.preventDefault();
        if (pathname === "/time") {
          dispatchOpenDialog("time");
        } else {
          router.push("/time?new=1");
        }
      }
    }

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearPending();
    };
  }, [router, pathname]);

  return null;
}
