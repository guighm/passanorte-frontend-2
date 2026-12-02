// Tipos da feature partners (SPE-09 — RF05, Matriz v2.0; espelham o
// contrato ESPERADO em specs/009-partners-coupons/contracts/benefits-api.md
// — mock governado até o compare contra o Swagger real, Governança 5).
// Princípio I/II: apenas os campos do contrato; unicidade de CNPJ é do
// backend (D3 — o painel valida formato + DV na entrada, nunca unicidade).
// Parceiro desativado é barreira de CRIAÇÃO (novos cupons/vínculos —
// RN16), nunca de CONSUMO (P03/Q2 ratificadas em 02/12/2026).

/** type alias (não interface): linha do DataTable v9 exige index signature implícita. */
export type PartnerStatus = "active" | "inactive";

export const PARTNER_STATUS_ACTIVE = "active";
export const PARTNER_STATUS_INACTIVE = "inactive";

export const PARTNER_STATUSES = [
  PARTNER_STATUS_ACTIVE,
  PARTNER_STATUS_INACTIVE,
] as const;

/** CNPJ normalizado: string de 14 dígitos, sem separadores (contrato). */
export type CnpjDigits = string;

export type PartnerView = {
  id: number;
  name: string;
  /** 14 dígitos, sem separadores — exibição formata no cliente. */
  cnpj: CnpjDigits;
  /** Opcional (e-mail ou telefone em texto livre). */
  contact: string | null;
  status: PartnerStatus;
  createdAt: string;
  updatedAt: string;
};

/** GET /api/v1/partners — listagem completa com `total` (sem paginação). */
export type PartnerListResponse = {
  items: PartnerView[];
  total: number;
};

/** POST /api/v1/partners — "every field required" (contrato esperado). */
export type PartnerCreateBody = {
  name: string;
  cnpj: CnpjDigits;
  contact?: string;
};

/**
 * PATCH /api/v1/partners/{id} — "ALL fields optional"; o cliente envia
 * SOMENTE o diff (padrão SPE-04). CNPJ é imutável pós-criação (Assumptions/
 * contrato — nunca campo do PATCH). `contact: null` LIMPA o campo
 * (ausente = inalterado — precedente `toleranceRadiusM` da SPE-03/U1).
 */
export type PartnerUpdateBody = {
  name?: string;
  contact?: string | null;
  status?: PartnerStatus;
};
