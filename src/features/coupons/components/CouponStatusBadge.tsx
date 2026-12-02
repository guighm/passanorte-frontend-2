// Badge de status de cupom (SPE-09 T018): os 2 estados do enum FECHADO do
// contrato (parseCouponView viola valor desconhecido — nunca badge
// genérico), mapeados explicitamente um a um (padrão SpotStatusBadge).
// Desativação é LÓGICA (RN14): inativo ≠ removido.

import {
  COUPON_STATUS_ACTIVE,
  COUPON_STATUS_INACTIVE,
  type CouponStatus,
} from "@/features/coupons/types";
import { cn } from "@/shared/lib/cn";

const STATUS_PRESENTATIONS: Record<CouponStatus, { label: string; classes: string }> = {
  [COUPON_STATUS_ACTIVE]: {
    label: "Ativo",
    classes: "bg-success-soft text-success-soft-foreground",
  },
  [COUPON_STATUS_INACTIVE]: {
    label: "Inativo",
    classes: "bg-surface-muted text-foreground-muted",
  },
};

export function couponStatusLabel(status: CouponStatus): string {
  return STATUS_PRESENTATIONS[status].label;
}

export default function CouponStatusBadge({ status }: { status: CouponStatus }) {
  const presentation = STATUS_PRESENTATIONS[status];
  return (
    <span
      className={cn(
        "text-body inline-flex items-center rounded-full px-2 py-0.5 font-medium",
        presentation.classes,
      )}
    >
      {presentation.label}
    </span>
  );
}
