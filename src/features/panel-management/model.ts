import { z } from 'zod';
import { ContractViolationError } from '@/features/auth/api/errors';

export const partnerSchema = z.object({
  id: z.string().min(1), name: z.string(), cnpj: z.string(), contact: z.string(), is_active: z.boolean(),
});
export const panelUserSchema = z.object({
  id: z.string().min(1), name: z.string(), surname: z.string(), email: z.string(),
  role: z.enum(['admin', 'supplier']), partner_id: z.string().nullable(), is_active: z.boolean(),
});
export type Partner = z.infer<typeof partnerSchema>;
export type PanelUser = z.infer<typeof panelUserSchema>;
export type PartnerInput = Pick<Partner, 'name' | 'cnpj' | 'contact'>;
export type UserInput = Pick<PanelUser, 'name' | 'surname' | 'email' | 'role'> & {partner_id: string; password: string};
export type FieldErrors = Record<string, string>;

export function parseEntity<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ContractViolationError('A resposta do servidor está fora do contrato esperado.');
  return result.data;
}
export const parsePartners = (value: unknown) => parseEntity(z.object({items: z.array(partnerSchema)}), value).items;
export const parseUsers = (value: unknown) => parseEntity(z.object({items: z.array(panelUserSchema)}), value).items;
export const normalizeCnpj = (value: string) => value.replace(/[.\/\-\s]/g, '');

export function validCnpj(value: string): boolean {
  const digits = normalizeCnpj(value);
  if (!/^\d{14}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  const digit = (base: string) => {
    let weight = base.length - 7;
    const sum = [...base].reduce((total, n) => { const result = total + Number(n) * weight; weight = weight === 2 ? 9 : weight - 1; return result; }, 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return digit(digits.slice(0,12)) === Number(digits[12]) && digit(digits.slice(0,13)) === Number(digits[13]);
}
export function validatePartner(value: PartnerInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!value.name.trim() || value.name.trim().length > 255) errors.name = 'Informe um nome de até 255 caracteres.';
  if (!validCnpj(value.cnpj)) errors.cnpj = 'Insira um CNPJ válido.';
  if (!value.contact.trim() || value.contact.trim().length > 255) errors.contact = 'Informe um contato de até 255 caracteres.';
  return errors;
}
export function validateUser(value: UserInput, creating: boolean, partners: Partner[], original?: PanelUser): FieldErrors {
  const errors: FieldErrors = {};
  if (!value.name.trim() || value.name.trim().length > 120) errors.name = 'Informe um nome de até 120 caracteres.';
  if (!value.surname.trim() || value.surname.trim().length > 120) errors.surname = 'Informe um sobrenome de até 120 caracteres.';
  if (!z.email().safeParse(value.email.trim()).success) errors.email = 'Insira um endereço email válido';
  if (creating && ([...value.password].length < 8 || new TextEncoder().encode(value.password).length > 72))
    errors.password = 'Use pelo menos 8 caracteres e no máximo 72 bytes UTF-8 na senha.';
  const changedPartner = creating || value.partner_id !== original?.partner_id;
  if (value.role === 'supplier' && changedPartner && !partners.some(p => p.id === value.partner_id && p.is_active))
    errors.partner_id = 'Selecione um parceiro ativo para o fornecedor.';
  return errors;
}
export function partnerPayload(value: PartnerInput, original?: Partner): Partial<PartnerInput> {
  const normalized = {name: value.name.trim(), cnpj: normalizeCnpj(value.cnpj), contact: value.contact.trim()};
  if (!original) return normalized;
  return Object.fromEntries(Object.entries(normalized).filter(([key,val]) => val !== (key === 'cnpj' ? normalizeCnpj(original.cnpj) : original[key as keyof PartnerInput])));
}
export function userPayload(value: UserInput, original?: PanelUser): Record<string, string> {
  const normalized = {name: value.name.trim(), surname: value.surname.trim(), email: value.email.trim()};
  if (!original) return {...normalized, password: value.password, role: value.role, ...(value.role === 'supplier' ? {partner_id: value.partner_id} : {})};
  return {...Object.fromEntries(Object.entries(normalized).filter(([key,val]) => val !== original[key as keyof typeof normalized])),
    ...(original.role === 'supplier' && value.partner_id !== original.partner_id ? {partner_id: value.partner_id} : {})};
}
