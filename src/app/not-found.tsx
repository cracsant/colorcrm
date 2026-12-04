import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { getServerDictionary } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

export default async function NotFound() {
  const { dict } = await getServerDictionary();
  return (
    <div className="flex h-dvh flex-col items-center justify-center overflow-y-auto bg-chrome px-4 text-center">
      <p className="text-xs font-medium uppercase tracking-widest text-muted">404</p>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">{dict.misc.notFoundTitle}</h1>
      <p className="mt-2 max-w-md text-sm text-muted">{dict.misc.notFoundDescription}</p>
      <Link href="/" className={cn(buttonVariants({ variant: "secondary" }), "mt-5")}>
        {dict.misc.notFoundHome}
      </Link>
    </div>
  );
}
