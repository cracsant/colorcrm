import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center text-center">
      <p className="text-sm text-muted">404</p>
      <h1 className="mt-2 text-lg font-semibold">Страница не найдена</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Возможно, проект удалён или ссылка устарела.
      </p>
      <Link href="/" className={cn(buttonVariants({ variant: "secondary" }), "mt-4")}>
        На главную
      </Link>
    </div>
  );
}
