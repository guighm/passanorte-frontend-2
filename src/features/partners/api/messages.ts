// Mapeamento de desfechos da feature partners para mensagens acionáveis
// (SPE-09 T006 — padrão messages.ts das SPE-02..05). Mapeamento de
// classes→falha é TRANSVERSAL em src/shared/lib/api-error.ts (Princípio IV);
// aqui só as mensagens pt-BR de parceiro. `errorCode`s são DO CONTRATO
// ESPERADO (contracts/benefits-api.md, PENDENTES DE PROBE no compare contra
// o Swagger real — Governança 5): "cnpj_duplicado" (409 unicidade),
// resource_not_found (404), validation_error (422). Duplicidade usa a
// MESMA heurística de texto confirmada dos employees (formats comuns).

import type { ActionFailure } from "@/shared/lib/api-error";

export type PartnerActionFailure = ActionFailure;

export { failureFromError } from "@/shared/lib/api-error";
export { SESSION_ENDED_PATH } from "@/features/employees/api/messages";

function isDuplicateCnpjCode(errorCode: string): boolean {
  return /dupl|taken|conflict|already|exist|usado/i.test(errorCode);
}

export function describePartnerActionFailure(failure: PartnerActionFailure): string {
  switch (failure.kind) {
    case "denied":
      return "Você não tem permissão para gerenciar parceiros.";
    case "contract":
      return failure.message || "Resposta da API fora do contrato — operação abortada.";
    case "unavailable":
      return "Falha de comunicação com a API — tente novamente.";
    case "validation":
      return "Dados inválidos: revise os campos e tente novamente.";
    case "session":
      return "Sessão encerrada.";
    case "api":
      if (failure.errorCode && isDuplicateCnpjCode(failure.errorCode)) {
        return "CNPJ já cadastrado para outro parceiro.";
      }
      if (failure.errorCode === "resource_not_found") {
        return "Parceiro não encontrado — pode ter sido alterado em outra sessão; a listagem será atualizada.";
      }
      return failure.message || "Não foi possível concluir a operação.";
    default:
      return "Não foi possível concluir a operação.";
  }
}
