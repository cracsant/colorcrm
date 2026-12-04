"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/client";

export function GlobalSearch() {
  const { dict } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(() =>
    pathname === "/projects" ? (searchParams.get("q") ?? "") : "",
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pathname === "/projects") {
      setValue(searchParams.get("q") ?? "");
    } else {
      setValue("");
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (document.querySelector('[role="dialog"]')) return;

      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (
        event.code === "Slash" &&
        !event.shiftKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !typing
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function navigateWithQuery(query: string, replace = false) {
    if (pathname === "/projects") {
      const params = new URLSearchParams(searchParams.toString());
      if (query) {
        params.set("q", query);
      } else {
        params.delete("q");
      }
      const qs = params.toString();
      const target = qs ? `/projects?${qs}` : "/projects";
      if (replace) router.replace(target);
      else router.push(target);
      return;
    }

    if (query) {
      router.push(`/projects?q=${encodeURIComponent(query)}`);
    }
  }

  useEffect(() => {
    if (pathname !== "/projects") return;
    const currentQuery = (searchParams.get("q") ?? "").trim();
    const nextQuery = value.trim();
    if (nextQuery === currentQuery) return;

    const timer = window.setTimeout(() => {
      navigateWithQuery(nextQuery, true);
    }, 250);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, pathname]);

  function handleClear() {
    setValue("");
    if (pathname === "/projects" && searchParams.has("q")) {
      navigateWithQuery("", true);
    }
    inputRef.current?.focus();
  }

  return (
    <form
      className="relative min-w-0 w-full max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        navigateWithQuery(value.trim());
      }}
    >
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={dict.topBar.searchPlaceholder}
        className="h-8.5 pl-8 pr-8 sm:pr-9"
        aria-label={dict.topBar.searchAria}
      />
      {value.length > 0 ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label={dict.topBar.clearSearch}
          title={dict.topBar.clearSearch}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-text"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted sm:inline-block"
        >
          /
        </kbd>
      )}
    </form>
  );
}
