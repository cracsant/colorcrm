import Link from "next/link";
import { Plus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { GlobalSearch } from "@/components/global-search";
import { KeyboardShortcuts } from "@/components/keyboard-shortcuts";

export function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface/60 px-6">
      <GlobalSearch />

      <div className="flex items-center gap-2">
        <Link
          href="/projects?new=1"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Plus className="h-4 w-4" />
          Проект
        </Link>
        <Link
          href="/finance?new=1"
          className={buttonVariants({ variant: "secondary", size: "sm" })}
        >
          <Plus className="h-4 w-4" />
          Платёж
        </Link>
        <Link href="/time?new=1" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          <Plus className="h-4 w-4" />
          Смена
        </Link>
      </div>

      <KeyboardShortcuts />
    </header>
  );
}
