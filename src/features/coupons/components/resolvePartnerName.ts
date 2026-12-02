// Resolução do nome do parceiro na listagem de cupons (SPE-09 T018 —
// research D4: o contrato esperado NÃO embute partnerName na linha; a
// resolução é client-side via cache de parceiros — o painel lê e reflete,
// nunca calcula Lacuna ⇒ "—" explícito).

import type { PartnerView } from "@/features/partners/types";

export function resolvePartnerName(
  partners: readonly PartnerView[] | undefined,
  partnerId: number,
): string {
  const partner = partners?.find((candidate) => candidate.id === partnerId);
  return partner?.name ?? "—";
}
