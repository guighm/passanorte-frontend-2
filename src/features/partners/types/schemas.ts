// Schemas de validação de parceiros (SPE-09 T004): espelham o contrato
// esperado em contracts/benefits-api.md — name 1–200, cnpj com dígitos
// verificadores módulo-11 (formato é regra de ENTRADA do painel — D3: a
// UNICIDADE é recusa do backend, nunca checada aqui), contact ≤ 200
// opcional (limite pendente de probe no compare — finding A1 do analyze).
// Módulo puro (sem "use server"): consumido pelo diálogo de formulário e
// pela camada de mutações.

import { z } from "zod";
import { PARTNER_STATUSES } from "@/features/partners/types";

/** Remove separadores do CNPJ: "12.345.678/0001-95" ⇒ "12345678000195". */
export function digitsOfCnpj(input: string): string {
  return input.replace(/\D+/g, "");
}

/** Dígitos verificadores módulo-11 do padrão CNPJ (formato — D3; a
 * unicidade é do backend, Princípio II). Rejeita dígito repetido 14×. */
export function cnpjCheckDigitsValid(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) {
    return false;
  }
  const first = calculateCheckDigit(digits.slice(0, 12));
  if (first !== Number(digits[12])) return false;
  const second = calculateCheckDigit(digits.slice(0, 13));
  return second === Number(digits[13]);
}

function calculateCheckDigit(twelveOrThirteenDigits: string): number {
  // Pesos clássicos do CNPJ: 5..2 depois 9..2 (primeiro DV, 12 dígitos)
  // e 6..2 depois 9..2 (segundo DV, 13 dígitos).
  const length = twelveOrThirteenDigits.length;
  let sum = 0;
  let weight = length === 12 ? 5 : 6;
  for (let i = 0; i < length; i++) {
    sum += Number(twelveOrThirteenDigits[i]) * weight;
    weight -= 1;
    if (weight < 2) weight = 9;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

/** Formata 14 dígitos para exibição: XX.XXX.XXX/XXXX-XX. */
export function formatCnpjForDisplay(digits: string): string {
  if (digits.length !== 14) return digits; // violação de parse chega truncada
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export const partnerNameSchema = z
  .string()
  .trim()
  .min(1, "Informe o nome.")
  .max(200, "Máximo de 200 caracteres.");

const contactSchema = z
  .string()
  .trim()
  .max(200, "Máximo de 200 caracteres.");

export const partnerFormSchema = z.object({
  name: partnerNameSchema,
  cnpj: z
    .string({ message: "Informe o CNPJ." })
    .transform(digitsOfCnpj)
    .refine((digits) => cnpjCheckDigitsValid(digits), {
      message: "CNPJ inválido — confira os dígitos.",
    }),
  contact: contactSchema.optional().default(""),
});

export type PartnerFormValues = z.infer<typeof partnerFormSchema>;

/** PATCH parcial (T004/U1): `contact: null` LIMPA o campo; ausente =
 * inalterado. CNPJ NUNCA é campo de update (imutável pós-criação). */
export const partnerUpdateSchema = z
  .object({
    name: partnerNameSchema.optional(),
    contact: contactSchema.nullable().optional(),
    status: z.enum(PARTNER_STATUSES, { message: "Status inválido." }).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Nada para atualizar (PATCH vazio não é enviado).",
  });
