import { Badge } from "@/components/ui/badge";
import type { PaymentState } from "@/lib/derived";

const MAP: Record<PaymentState, { label: string; variant: "success" | "warning" | "danger" }> = {
  PAID: { label: "Оплачен", variant: "success" },
  PARTIAL: { label: "Частично", variant: "warning" },
  UNPAID: { label: "Не оплачен", variant: "danger" },
};

export function PaymentStateBadge({ state }: { state: PaymentState }) {
  const item = MAP[state];
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
