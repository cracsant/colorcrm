"use client";

import { Badge } from "@/components/ui/badge";
import type { PaymentState } from "@/lib/derived";
import { useI18n } from "@/lib/i18n/client";

export function PaymentStateBadge({
  state,
  overdue = false,
}: {
  state: PaymentState;
  overdue?: boolean;
}) {
  const { dict } = useI18n();
  const variant =
    state === "PAID" ? "success" : state === "UNPAID" && overdue ? "danger" : "default";
  return <Badge variant={variant}>{dict.domain.paymentStates[state]}</Badge>;
}
