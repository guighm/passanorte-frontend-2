// Parsers puros do contrato esperado de parceiros (SPE-09 T005 — módulo
// client-safe, sem imports de bff/http; padrão `contract.ts` das SPEs).
// Divergência de contrato ⇒ ContractViolationError com endpoint+campo —
// NUNCA dado silenciosamente aceito (Princípio I). `status` é enum FECHADO
// {"active","inactive"} (valor desconhecido ⇒ violação explícita, nunca
// badge inventado — padrão SPOT_STATUSES da SPE-03).

import { ContractViolationError } from "@/features/auth/api/errors";
import {
  PARTNER_STATUSES,
  type PartnerListResponse,
  type PartnerStatus,
  type PartnerView,
} from "@/features/partners/types";

function violation(endpoint: string, field: string): ContractViolationError {
  return new ContractViolationError(`${endpoint}: payload fora do contrato (campo "${field}")`);
}

function expectInt(value: unknown, endpoint: string, field: string, min: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min) {
    throw violation(endpoint, field);
  }
  return value;
}

function expectStatus(value: unknown, endpoint: string): PartnerStatus {
  if (typeof value !== "string" || !PARTNER_STATUSES.some((item) => item === value)) {
    throw violation(endpoint, "status");
  }
  return value as PartnerStatus;
}

function expectTimestamp(value: unknown, endpoint: string, field: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw violation(endpoint, field);
  }
  return value;
}

/** Corpo real do contrato: PartnerView (GET list item / GET individual / 201 / PATCH 200). */
export function parsePartnerView(body: unknown, endpoint: string): PartnerView {
  if (typeof body !== "object" || body === null) {
    throw new ContractViolationError(`${endpoint}: payload fora do contrato (esperado objeto)`);
  }
  const candidate = body as Record<string, unknown>;
  const id = expectInt(candidate.id, endpoint, "id", 1);
  const name = candidate.name;
  if (typeof name !== "string" || name.length < 1 || name.length > 200) {
    throw violation(endpoint, "name");
  }
  const cnpj = candidate.cnpj;
  if (typeof cnpj !== "string" || !/^\d{14}$/.test(cnpj)) {
    throw violation(endpoint, "cnpj (14 dígitos sem separadores)");
  }
  const contact = candidate.contact;
  if (contact !== null && (typeof contact !== "string" || contact.length > 200)) {
    throw violation(endpoint, "contact (string|null)");
  }
  const status = expectStatus(candidate.status, endpoint);
  const createdAt = expectTimestamp(candidate.createdAt, endpoint, "createdAt");
  const updatedAt = expectTimestamp(candidate.updatedAt, endpoint, "updatedAt");
  return {
    id,
    name,
    cnpj,
    contact: contact === null ? null : contact,
    status,
    createdAt,
    updatedAt,
  };
}

/** GET /api/v1/partners — lista + total (sem paginação neste contrato). */
export function parsePartnerList(body: unknown, endpoint: string): PartnerListResponse {
  if (typeof body !== "object" || body === null) {
    throw new ContractViolationError(`${endpoint}: payload fora do contrato (esperado objeto)`);
  }
  const candidate = body as Record<string, unknown>;
  const rawItems = candidate.items;
  if (!Array.isArray(rawItems)) throw violation(endpoint, "items");
  return {
    items: rawItems.map((item, index) =>
      parsePartnerView(item, `${endpoint}[${String(index)}]`),
    ),
    total: expectInt(candidate.total, endpoint, "total", 0),
  };
}
