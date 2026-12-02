// Tipos da feature coupons (SPE-09 — RF10, Matriz v2.0; espelham o
// contrato ESPERADO em specs/009-partners-coupons/contracts/benefits-api.md
// — mock governado até o compare, Governança 5). Nenhum conceito da v1
// (brinde físico, estoque de brinde, ponto de retirada) existe aqui
// (SC-006). Custos/limites são inteiros ≥ 1 (RN15/RN16 — guaranás são
// créditos contáveis); `availableQuantity` LÊ ≥ 0 (esgotado = 0 — RN15),
// enquanto o PATCH exige ≥ 1 com guarda de comprometidos no backend (D5).

/** type alias (não interface): linha do DataTable v9 exige index signature implícita. */
export type CouponStatus = "active" | "inactive";

export const COUPON_STATUS_ACTIVE = "active";
export const COUPON_STATUS_INACTIVE = "inactive";

export const COUPON_STATUSES = [
  COUPON_STATUS_ACTIVE,
  COUPON_STATUS_INACTIVE,
] as const;

export type CouponView = {
  id: number;
  /** FK Parceiro — obrigatório na criação (parceiro ATIVO, RN16); imutável. */
  partnerId: number;
  /** 1–200 — título curto exibido no catálogo. */
  title: string;
  /** 1–2000 — descrição do benefício. */
  description: string;
  /** 1–2000 — condições de utilização, texto livre (validade é pós-MVP, P04). */
  conditions: string;
  /** Inteiro ≥ 1 — custo em guaranás. */
  cost: number;
  /** Inteiro ≥ 1 — limite total (fixo pós-criação). */
  totalQuantity: number;
  /** Inteiro ≥ 0 — restante; reduzido pelo backend a cada resgate (RN15). */
  availableQuantity: number;
  status: CouponStatus;
  createdAt: string;
  updatedAt: string;
};

/** GET /api/v1/coupons — lista única, SEM paginação (research D7). */
export type CouponListResponse = {
  items: CouponView[];
};

/** POST /api/v1/coupons — "every field required" (contrato esperado). */
export type CouponCreateBody = {
  partnerId: number;
  title: string;
  description: string;
  conditions: string;
  cost: number;
  totalQuantity: number;
};

/**
 * PATCH /api/v1/coupons/{id} — "ALL fields optional", envia SOMENTE o diff
 * (padrão SPE-04). `partnerId` NÃO é campo de update (imutável —
 * data-model). `availableQuantity` no PATCH segue a guarda JÁ CONFIRMADA do
 * v1 (`PrizeStockUpdateBody` — SPE-05): inteiro ≥ 1 e ≥ resgates
 * comprometidos (422 caso contrário — recusa do backend, Princípio II).
 */
export type CouponUpdateBody = {
  title?: string;
  description?: string;
  conditions?: string;
  cost?: number;
  availableQuantity?: number;
  status?: CouponStatus;
};
