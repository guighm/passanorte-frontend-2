// Schemas de validação de cupons (SPE-09 T012 — espelham o contrato
// esperado em contracts/benefits-api.md): partnerId obrigatório (parceiro
// ativo revalidado no backend — RN16), title 1–200, description/conditions
// 1–2000, cost ≥ 1 e totalQuantity ≥ 1 inteiros (RN15/RN16 — research D5).
// Módulo puro.

import { z } from "zod";
import { COUPON_STATUSES } from "@/features/coupons/types";

export const couponTitleSchema = z
  .string()
  .trim()
  .min(1, "Informe o título.")
  .max(200, "Máximo de 200 caracteres.");

export const couponLongTextSchema = z
  .string()
  .trim()
  .min(1, "Informe o texto.")
  .max(2000, "Máximo de 2000 caracteres.");

const positiveIntSchema = (min: number, message: string) =>
  z
    .number({ message })
    .int(message)
    .min(min, message);

export const couponFormSchema = z.object({
  partnerId: z
    .number({ message: "Selecione o parceiro." })
    .int()
    .min(1, "Selecione o parceiro."),
  title: couponTitleSchema,
  description: couponLongTextSchema,
  conditions: couponLongTextSchema,
  cost: positiveIntSchema(1, "Custo mínimo é 1 guaraná."),
  totalQuantity: positiveIntSchema(1, "Limite mínimo é 1."),
});

export type CouponFormValues = z.infer<typeof couponFormSchema>;

/** PATCH parcial (T012/T020): diff por campos alterados; disponível para
 * consumo é editável com guarda do backend (≥ comprometidas — 422). */
export const couponUpdateSchema = z
  .object({
    title: couponTitleSchema.optional(),
    description: couponLongTextSchema.optional(),
    conditions: couponLongTextSchema.optional(),
    cost: positiveIntSchema(1, "Custo mínimo é 1 guaraná.").optional(),
    availableQuantity: positiveIntSchema(
      1,
      "A quantidade disponível não pode ser menor que os resgates já comprometidos.",
    ).optional(),
    status: z.enum(COUPON_STATUSES, { message: "Status inválido." }).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nada para atualizar (PATCH vazio não é enviado).",
  });
