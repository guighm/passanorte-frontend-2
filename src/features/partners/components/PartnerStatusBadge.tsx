// Badge de status de parceiro (SPE-09 T010): os 2 estados do enum FECHADO
// do contrato (parsePartnerView viola valor desconhecido — o badge nunca
// vê nada fora do enum), mapeados explicitamente um a um (padrão
// SpotStatusBadge da SPE-03; globais.css: active → success | inactive →
// neutro). Desativação é LÓGICA (RN14-análogo) — nunca "removido".

import {
  PARTNER_STATUS_ACTIVE,
  PARTNER_STATUS_INACTIVE,
  type PartnerStatus,
} from "@/features/partners/types";
import { cn } from "@/shared/lib/cn";

const STATUS_PRESENTATIONS: Record<PartnerStatus, { label: string; classes: string }> = {
  [PARTNER_STATUS_ACTIVE]: {
    label: "Ativo",
    classes: "bg-success-soft text-success-soft-foreground",
  },
  [PARTNER_STATUS_INACTIVE]: {
    label: "Inativo",
    classes: "bg-surface-muted text-foreground-muted",
  },
};

export function partnerStatusLabel(status: PartnerStatus): string {
  return STATUS_PRESENTATIONS[status].label;
}

export default function PartnerStatusBadge({ status }: { status: PartnerStatus }) {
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
