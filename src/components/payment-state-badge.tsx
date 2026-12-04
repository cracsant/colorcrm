"use client";

import { Badge } from "@/components/ui/badge";
import type { PaymentState } from "@/lib/derived";
import { useI18n } from "@/lib/i18n/client";

const VARIANT_MAP: Record<PaymentState, "success" | "warning" | "danger"> = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "danger",
};

export function PaymentStateBadge({ state }: { state: PaymentState }) {
  const { dict } = useI18n();
  return <Badge variant={VARIANT_MAP[state]}>{dict.domain.paymentStates[state]}</Badge>;
}
