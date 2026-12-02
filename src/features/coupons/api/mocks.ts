// ⚠️ MOCK GOVERNADO (SPE-09 T015 — research D2/D9, TEMPORÁRIO): só roda
// quando `NEXT_PUBLIC_BENEFITS_MOCKS=1`. Substituído na task única de
// **compare de contrato contra o Swagger real** (Governança 5). Seed
// determinístico vinculado ao store de parceiros (mockPartnerRecords —
// D4: o vínculo RN16 do create é revalidado aqui como o backend faria);
// handlers devolvem JSON cru do contrato esperado, parseado normalmente
// na camada de queries (Princípio I vale no mock igual).

import { ApiRequestError } from "@/features/auth/api/errors";
import { mockLatency } from "@/shared/lib/mocks";
import { mockPartnerRecords } from "@/features/partners/api/mocks";
import type {
  CouponCreateBody,
  CouponUpdateBody,
  CouponView,
} from "@/features/coupons/types";

const SEED_INSTANT = "2026-12-01T12:00:00Z";

let nextId = 1;

/** Store do mock (in-memory). `usedQuantity` simulado para exercitar a
 * guarda do PATCH (availableQuantity = total − usado). */
interface MockCouponRecord extends CouponView {
  usedQuantity: number;
}

const records: MockCouponRecord[] = [
  {
    id: nextId++,
    partnerId: 1,
    title: "Café cortesia no Poisso",
    description: "Uma dose de café coado na compra de um combo de pão de queijo.",
    conditions: "Válido para consumo no balcão; não cumulativo. Mostrar o QR ao atendente.",
    cost: 5,
    totalQuantity: 100,
    availableQuantity: 100,
    usedQuantity: 0,
    status: "active",
    createdAt: SEED_INSTANT,
    updatedAt: SEED_INSTANT,
  },
  {
    id: nextId++,
    partnerId: 2,
    title: "Ingresso do Mercado Flutuante (desativado)",
    description: "Entrada com desconto para uma das apresentações culturais.",
    conditions: "Sujeito à lotação. Mostrar o QR na bilheteria.",
    cost: 10,
    totalQuantity: 50,
    availableQuantity: 47,
    usedQuantity: 3,
    status: "inactive",
    createdAt: SEED_INSTANT,
    updatedAt: SEED_INSTANT,
  },
];

function toView(record: MockCouponRecord): CouponView {
  const { usedQuantity, ...view } = record; // usado só alimenta a guarda (Pós-BAIXA é do backend real)
  void usedQuantity;
  return view;
}

export async function mockGetCoupons(): Promise<unknown> {
  await mockLatency();
  return { items: records.map(toView) };
}

function notFound(): ApiRequestError {
  return new ApiRequestError(404, "resource_not_found", "cupom não encontrado", []);
}

export async function mockCreateCoupon(body: CouponCreateBody): Promise<unknown> {
  await mockLatency();
  const partner = mockPartnerRecords().find((record) => record.id === body?.partnerId);
  if (!partner) {
    // RN16: parceiro inexistente → mesma recusa do inativo no contrato esperado
    throw new ApiRequestError(404, "partner_inactive", "partner unavailable", []);
  }
  if (partner.status === "inactive") {
    throw new ApiRequestError(404, "partner_inactive", "partner inactive", []);
  }
  const invalid =
    !body ||
    typeof body.title !== "string" ||
    body.title.trim().length === 0 ||
    typeof body.description !== "string" ||
    body.description.trim().length === 0 ||
    typeof body.conditions !== "string" ||
    body.conditions.trim().length === 0 ||
    !Number.isInteger(body.cost) ||
    body.cost < 1 ||
    !Number.isInteger(body.totalQuantity) ||
    body.totalQuantity < 1;
  if (invalid) {
    throw new ApiRequestError(422, "validation_error", "Dados inválidos para o endpoint.", []);
  }
  const nowIso = new Date().toISOString();
  const created: MockCouponRecord = {
    id: nextId++,
    partnerId: body.partnerId,
    title: body.title.trim(),
    description: body.description.trim(),
    conditions: body.conditions.trim(),
    cost: body.cost,
    totalQuantity: body.totalQuantity,
    availableQuantity: body.totalQuantity,
    usedQuantity: 0,
    status: "active",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  records.push(created);
  return toView(created);
}

export async function mockUpdateCoupon(id: number, body: CouponUpdateBody): Promise<unknown> {
  await mockLatency();
  const index = records.findIndex((record) => record.id === id);
  if (index < 0) {
    throw notFound();
  }
  const current = records[index];
  // Guarda do PATCH (research D5 — espelho confirmado da SPE-05): inteiro
  // ≥ 1 e ≥ comprometidas; 422 caso contrário (Princípio II).
  if (
    body.availableQuantity !== undefined &&
    (!Number.isInteger(body.availableQuantity) ||
      body.availableQuantity < 1 ||
      body.availableQuantity < current.usedQuantity)
  ) {
    throw new ApiRequestError(
      422,
      "validation_error",
      "A quantidade disponível não pode ser menor que os resgates já comprometidos.",
      [],
    );
  }
  const updated: MockCouponRecord = {
    ...current,
    title: body.title === undefined ? current.title : body.title.trim(),
    description:
      body.description === undefined ? current.description : body.description.trim(),
    conditions:
      body.conditions === undefined ? current.conditions : body.conditions.trim(),
    cost: body.cost === undefined ? current.cost : body.cost,
    availableQuantity:
      body.availableQuantity === undefined ? current.availableQuantity : body.availableQuantity,
    status: body.status === undefined ? current.status : body.status,
    updatedAt: new Date().toISOString(),
  };
  records[index] = updated;
  return toView(updated);
}
