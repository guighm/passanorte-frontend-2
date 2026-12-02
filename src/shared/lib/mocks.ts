// Governança dos mocks do domínio Benefícios (SPE-09 T003 — research
// D2/D9): módulo transversal (Princípio IV) consumido pelas features
// `partners` e `coupons` — SEM duplicação da leitura de flag.
//
// ⚠️ TEMPORÁRIO (Governança 5 da constituição): o microserviço Benefícios
// (parceiros/cupons — Matriz v2.0, RF05/RF10) ainda NÃO existe no Swagger
// real. A flag `NEXT_PUBLIC_BENEFITS_MOCKS=1` seleciona o mock governado
// contra `contracts/benefits-api.md` (contrato ESPERADO). O **compare campo
// a campo contra o Swagger real é task obrigatória e gate de encerramento**
// — divergências atualizam contrato + spec ANTES do flip, que por sua vez
// REMOVE este flag e os módulos `api/mocks.ts` das features.

export const BENEFITS_MOCKS_ENV_KEY = "NEXT_PUBLIC_BENEFITS_MOCKS";

/** Mock governado ativo? Único ponto de leitura da flag (nada duplicado). */
export function isBenefitsMocked(): boolean {
  return process.env[BENEFITS_MOCKS_ENV_KEY] === "1";
}

/** Latência simulada determinística (latência mínima perceptível — os
 * estados Loading/Empty/Error da UI precisam ser exercitáveis no mock,
 * Princípio V). Valor fixo, SEM aleatoriedade. */
export async function mockLatency(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 250));
}
