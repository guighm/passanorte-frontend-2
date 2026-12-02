// Parsers puros do contrato esperado de cupons (SPE-09 T013 — módulo
// client-safe, sem imports de bff/http; padrão `contract.ts` das SPEs).
// Divergência ⇒ ContractViolationError com endpoint+campo — NUNCA dado
// silenciosamente aceito (Princípio I). `status` é enum FECHADO; cost/
// totalQuantity ≥ 1 inteiros; availableQuantity ≥ 0 (esgotado = 0 — RN15,
// correção do T013 original: o catálogo pode esgotar).

import { ContractViolationError } from "@/features/auth/api/errors";
import {
  COUPON_STATUSES,
  type CouponListResponse,
  type CouponStatus,
  type CouponView,
} from "@/features/coupons/types";

function violation(endpoint: string, field: string): ContractViolationError {
  return new ContractViolationError(`${endpoint}: payload fora do contrato (campo "${field}")`);
}

function expectText(
  candidate: Record<string, unknown>,
  key: "title" | "description" | "conditions",
  endpoint: string,
  maxLength: number,
): string {
  const value = candidate[key];
  if (typeof value !== "string" || value.length < 1 || value.length > maxLength) {
    throw violation(endpoint, key);
  }
  return value;
}

function expectInt(
  value: unknown,
  endpoint: string,
  field: string,
  min: number,
): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
    throw violation(endpoint, field);
  }
  return value;
}

function expectStatus(value: unknown, endpoint: string): CouponStatus {
  if (typeof value !== "string" || !COUPON_STATUSES.some((item) => item === value)) {
    throw violation(endpoint, "status");
  }
  return value as CouponStatus;
}

/** Corpo real do contrato: CouponView (GET list item / 201 / PATCH 200). */
export function parseCouponView(body: unknown, endpoint: string): CouponView {
  if (typeof body !== "object" || body === null) {
    throw new ContractViolationError(`${endpoint}: payload fora do contrato (esperado objeto)`);
  }
  const candidate = body as Record<string, unknown>;
  const id = expectInt(candidate.id, endpoint, "id", 1);
  const partnerId = expectInt(candidate.partnerId, endpoint, "partnerId", 1);
  const title = expectText(candidate, "title", endpoint, 200);
  const description = expectText(candidate, "description", endpoint, 2000);
  const conditions = expectText(candidate, "conditions", endpoint, 2000);
  const cost = expectInt(candidate.cost, endpoint, "cost", 1);
  const totalQuantity = expectInt(candidate.totalQuantity, endpoint, "totalQuantity", 1);
  const availableQuantity = expectInt(
    candidate.availableQuantity,
    endpoint,
    "availableQuantity (int ≥ 0; esgotado = 0)",
    0,
  );
  if (availableQuantity > totalQuantity) {
    throw violation(endpoint, "availableQuantity (> totalQuantity)");
  }
  const status = expectStatus(candidate.status, endpoint);
  const createdAt = candidate.createdAt;
  const updatedAt = candidate.updatedAt;
  if (typeof createdAt !== "string" || createdAt.length === 0) {
    throw violation(endpoint, "createdAt");
  }
  if (typeof updatedAt !== "string" || updatedAt.length === 0) {
    throw violation(endpoint, "updatedAt");
  }
  return {
    id,
    partnerId,
    title,
    description,
    conditions,
    cost,
    totalQuantity,
    availableQuantity,
    status,
    createdAt,
    updatedAt,
  };
}

/** GET /api/v1/coupons — lista única (sem paginação neste contrato). */
export function parseCouponList(body: unknown, endpoint: string): CouponListResponse {
  if (typeof body !== "object" || body === null) {
    throw new ContractViolationError(`${endpoint}: payload fora do contrato (esperado objeto)`);
  }
  const candidate = body as Record<string, unknown>;
  const rawItems = candidate.items;
  if (!Array.isArray(rawItems)) throw violation(endpoint, "items");
  return {
    items: rawItems.map((item, index) =>
      parseCouponView(item, `${endpoint}[${String(index)}]`),
    ),
  };
}
