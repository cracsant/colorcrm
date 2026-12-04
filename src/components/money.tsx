"use client";

import { useLocale } from "@/lib/i18n/client";
import { formatMoney, isCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

type Props = {
  minor: number;
  currency: string;
  className?: string;
  prefix?: string;
};

export function Money({ minor, currency, className, prefix }: Props) {
  const locale = useLocale();
  return (
    <span className={cn("money-mask tabular whitespace-nowrap", className)}>
      <span className="money-mask-real">
        {prefix}
        {formatMoney(minor, isCurrency(currency) ? currency : "RUB", locale)}
      </span>
      <span className="money-mask-dots" aria-hidden="true">
        ••••
      </span>
    </span>
  );
}
