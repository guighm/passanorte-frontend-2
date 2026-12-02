// Mapeamento de desfechos da feature coupons para mensagens acionáveis
// (SPE-09 T014 — padrão messages.ts das SPE-02..05). Mapeamento de
// classes→falha é TRANSVERSAL em src/shared/lib/api-error.ts (Princípio IV);
// aqui só as mensagens pt-BR de cupom. `errorCode`s são DO CONTRATO
// ESPERADO (contracts/benefits-api.md, PENDENTES DE PROBE no compare —
// Governança 5): recusa de parceiro inexistente/inativo na criação
// (RN16), resource_not_found, validation_error (422).

import type { ActionFailure } from "@/shared/lib/api-error";

export type CouponActionFailure = ActionFailure;

export { failureFromError } from "@/shared/lib/api-error";
export { SESSION_ENDED_PATH } from "@/features/employees/api/messages";

export function describeCouponActionFailure(failure: CouponActionFailure): string {
  switch (failure.kind) {
    case "denied":
      return "Você não tem permissão para gerenciar cupons.";
    case "contract":
      return failure.message || "Resposta da API fora do contrato — operação abortada.";
    case "unavailable":
      return "Falha de comunicação com a API — tente novamente.";
    case "validation":
      return "Dados inválidos: revise os campos e tente novamente.";
    case "session":
      return "Sessão encerrada.";
    case "api":
      // RN16: parceiro obrigatório e ATIVO na criação (404/409 do backend).
      if (failure.errorCode === "resource_not_found" || failure.errorCode === "partner_inactive") {
        return "O parceiro selecionado não está disponível — escolha um parceiro ativo.";
      }
      return failure.message || "Não foi possível concluir a operação.";
    default:
      return "Não foi possível concluir a operação.";
  }
}

/** Edição de quantidade disponível (T014): 422 de guarda é do backend
 * (Princípio II — espelho `describePrizeStockFailure` da SPE-05). */
export function describeCouponStockFailure(failure: CouponActionFailure): string {
  switch (failure.kind) {
    case "denied":
      return "Operação não autorizada para o seu papel.";
    case "contract":
      return failure.message || "Resposta da API fora do contrato — operação abortada.";
    case "unavailable":
      return "Falha de comunicação com a API — tente novamente.";
    case "validation":
      return "A quantidade informada não foi aceita — informe um número inteiro maior ou igual a um (pode estar abaixo dos resgates já comprometidos).";
    case "session":
      return "Sessão encerrada.";
    case "api":
      if (failure.errorCode === "resource_not_found") {
        return "Cupom não encontrado — pode ter sido alterado em outra sessão; a listagem será atualizada.";
      }
      return failure.message || "Não foi possível ajustar a quantidade disponível.";
    default:
      return "Não foi possível ajustar a quantidade disponível.";
  }
}
