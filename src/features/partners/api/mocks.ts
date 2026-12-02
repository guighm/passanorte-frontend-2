// ⚠️ MOCK GOVERNADO (SPE-09 T007 — research D2/D9, TEMPORÁRIO): só roda
// quando `NEXT_PUBLIC_BENEFITS_MOCKS=1` (única leitura em
// src/shared/lib/mocks.ts). Substituído na task única de **compare de
// contrato contra o Swagger real** (Governança 5): divergências atualizam
// contrato + spec, depois o flag e ESTE arquivo são removidos.
//
// Seed determinístico; handlers devolvem o JSON cru do contrato esperado
// (os parsers de `contract.ts` são aplicados normalmente na camada de
// queries — a Honestidade de contrato vale igual no mock, Princípio I).
// Guardas de negócio do backend reproduzidas aqui como recusas
// `ApiRequestError` nos mesmos códigos de contrato esperado (409 unicidade,
// 404 id inexistente) — Princípio II: o cliente nunca calcula unicidade.

import { ApiRequestError } from "@/features/auth/api/errors";
import { mockLatency } from "@/shared/lib/mocks";
import { digitsOfCnpj } from "@/features/partners/types/schemas";
import type {
  PartnerCreateBody,
  PartnerUpdateBody,
  PartnerView,
} from "@/features/partners/types";

const SEED_INSTANT = "2026-12-01T12:00:00Z";

let nextId = 1;

/** Store do mock (in-memory; cresce com create/update da sessão). */
const records: PartnerView[] = [
  {
    id: nextId++,
    name: "Poisso Café & Cia",
    cnpj: "12345678000195",
    contact: "contato@poissocafe.example",
    status: "active",
    createdAt: SEED_INSTANT,
    updatedAt: SEED_INSTANT,
  },
  {
    id: nextId++,
    name: "Mercado Flutuante Turístico",
    cnpj: "11222333000181",
    contact: null,
    status: "active",
    createdAt: SEED_INSTANT,
    updatedAt: SEED_INSTANT,
  },
  {
    id: nextId++,
    name: "Rios Antigos Restô (desativado)",
    cnpj: "45997418000153",
    contact: "falecom@riosantigos.example",
    status: "inactive",
    createdAt: SEED_INSTANT,
    updatedAt: SEED_INSTANT,
  },
];

/** Exposição somente-leitura (mock de cupons valida o vínculo — RN16). */
export function mockPartnerRecords(): readonly PartnerView[] {
  return records;
}

export async function mockGetPartners(includeInactive: boolean): Promise<unknown> {
  await mockLatency();
  const items = includeInactive ? records : records.filter((r) => r.status === "active");
  return { items, total: items.length };
}

function notFound(): ApiRequestError {
  return new ApiRequestError(404, "resource_not_found", "parceiro não encontrado", []);
}

export async function mockCreatePartner(body: PartnerCreateBody): Promise<unknown> {
  await mockLatency();
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const cnpj = typeof body?.cnpj === "string" ? digitsOfCnpj(body.cnpj) : "";
  if (name.length === 0 || !/^\d{14}$/.test(cnpj)) {
    throw new ApiRequestError(422, "validation_error", "Dados inválidos para o endpoint.", []);
  }
  if (records.some((record) => record.cnpj === cnpj)) {
    throw new ApiRequestError(409, "cnpj_duplicado", "Este CNPJ já está cadastrado.", []);
  }
  const nowIso = new Date().toISOString();
  const created: PartnerView = {
    id: nextId++,
    name,
    cnpj,
    contact: body.contact?.trim() ? body.contact.trim() : null,
    status: "active",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  records.push(created);
  return created;
}

export async function mockUpdatePartner(id: number, body: PartnerUpdateBody): Promise<unknown> {
  await mockLatency();
  const index = records.findIndex((record) => record.id === id);
  if (index < 0) {
    throw notFound();
  }
  const current = records[index];
  const updated: PartnerView = {
    ...current,
    name: body.name === undefined ? current.name : body.name.trim(),
    // U1: ausente = inalterado; `null` LIMPA o contato.
    contact:
      body.contact === undefined
        ? current.contact
        : body.contact === null
          ? null
          : body.contact.trim() === ""
            ? null
            : body.contact.trim(),
    status: body.status === undefined ? current.status : body.status,
    updatedAt: new Date().toISOString(),
  };
  records[index] = updated;
  return updated;
}
