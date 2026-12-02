// Camada de dados client-side da feature benefits — concessão de brindes
// (SPE-06 T008 — padrão SPE-02 rodada 2 / SPE-03 / SPE-04 / SPE-05): TanStack
// Query sobre o túnel BFF (Constraint 5 — única via client-side), parsers
// puros em `contract.ts` (Princípio I).
//
// ENDPOINTS REAIS (flip do mock governado — T019 executado 2026-11-30):
// o backend passou a rotear os três endpoints do papel (adaptador
// `rewards_panel`, com Kong re-roteado — probe real contra o runtime):
// - validação: `POST /gamification/redemptions/validate` — SEM consumir.
// A validação NÃO altera estado do código nem do estoque (FR-003): não há
// o que invalidar em cache nesta feature — comentário deliberado.
// - concessão: `POST /gamification/redemptions` — backend efetua baixa e
//   invalida (Princípio II — o painel apenas reflete o `RedemptionView`).
// - catálogo do papel: `GET /gamification/pickup-spots` (P6).
// O mock foi removido (`mock.ts` não existe mais); o compare campo a campo
// do contrato está registrado em contracts/gamification-api.md (§5) e em
// T019. Pendências de negócio (códigos emitidos) são do app do turista —
// ver "Pendências" do contrato.

import {
  useMutation,
  useQuery,
  type UseMutationResult,
} from "@tanstack/react-query";
import { bffJson } from "@/shared/lib/bff";
import {
  parsePickupSpots,
  parseRedemptionCreateBody,
  parseRedemptionPreviewView,
  parseRedemptionView,
  type ValidationResolution,
} from "@/features/benefits/api/contract";
import type { RedemptionCreateBody, RedemptionView } from "@/features/benefits/types";

const REDEMPTIONS_PATH = "api/v1/gamification/redemptions";
const VALIDATE_PATH = "api/v1/gamification/redemptions/validate";
const PICKUP_SPOTS_PATH = "api/v1/gamification/pickup-spots";

/**
 * Validação SEM consumir o código (US1 — FR-003): resolve `ready` (dados de
 * conferência) ou `rejected` (desfecho derivado da resposta — FR-006), ou
 * lança (erros de API classificados — 404/409/422 via `ApiRequestError`).
 */
export function useValidateCodeMutation(): UseMutationResult<
  ValidationResolution,
  Error,
  RedemptionCreateBody
> {
  return useMutation({
    mutationFn: async (body: RedemptionCreateBody): Promise<ValidationResolution> => {
      parseRedemptionCreateBody({ ...body }, `/${VALIDATE_PATH}`); // defesa local (contrato)
      const { data } = await bffJson<unknown>(VALIDATE_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return parseRedemptionPreviewView(data, `/${VALIDATE_PATH}`);
    },
  });
}

/**
 * Concessão (US2 — FR-005): `POST /gamification/redemptions` — o endpoint
 * REAL é a autoridade (baixa de estoque e invalidação do backend;
 * Princípio I/II — o painel reflete o `RedemptionView`).
 */
export function useConfirmRedemptionMutation(): UseMutationResult<
  RedemptionView,
  Error,
  RedemptionCreateBody
> {
  return useMutation({
    mutationFn: async (body: RedemptionCreateBody): Promise<RedemptionView> => {
      parseRedemptionCreateBody({ ...body }, `/${REDEMPTIONS_PATH}`); // defesa local
      const { data } = await bffJson<unknown>(REDEMPTIONS_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return parseRedemptionView(data, `/${REDEMPTIONS_PATH}`);
    },
  });
}

/** Tipo da resposta do catálogo do papel (contrato esperado P6). */
export type PickupSpotsResponse = { items: { id: number; name: string }[] };

/**
 * Catálogo de pontos de retirada do PAPEL (FR-010 — P6 do contrato): fonte
 * própria do operador (`GET /gamification/pickup-spots`); o parser é
 * `parsePickupSpots` em `contract.ts` (Princípio I).
 */
export function usePickupSpotCatalogQuery() {
  return useQuery({
    queryKey: ["pickup-spots"],
    queryFn: async (): Promise<PickupSpotsResponse> => {
      const { data } = await bffJson<unknown>(PICKUP_SPOTS_PATH);
      return parsePickupSpots(data, `/${PICKUP_SPOTS_PATH}`);
    },
  });
}
