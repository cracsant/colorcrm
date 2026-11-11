import { formatMoney, isCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

export function Money({
  minor,
  currency,
  className,
}: {
  minor: number;
  currency: string;
  className?: string;
}) {
  return (
    <span className={cn("tabular whitespace-nowrap", className)}>
      {formatMoney(minor, isCurrency(currency) ? currency : "RUB")}
    </span>
  );
}
