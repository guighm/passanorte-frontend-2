// Camada de dados client-side da feature partners (SPE-09 T008 — padrão
// SPE-02 rodada 2/03/04/05): TanStack Query; leituras/mutações client-side
// passam EXCLUSIVAMENTE pelo túnel BFF (`bffJson` — Constraint 5), com
// parsers aplicados a TODA resposta (Princípio I). Mock governado: mesmo
// fluxo, com handlers de `mocks.ts` no lugar da rede (research D2/D9 —
// TEMPORÁRIO até o compare, Governança 5).

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { bffJson } from "@/shared/lib/bff";
import { isBenefitsMocked } from "@/shared/lib/mocks";
import { parsePartnerList, parsePartnerView } from "@/features/partners/api/contract";
import {
  mockCreatePartner,
  mockGetPartners,
  mockUpdatePartner,
} from "@/features/partners/api/mocks";
import type {
  PartnerCreateBody,
  PartnerListResponse,
  PartnerUpdateBody,
  PartnerView,
} from "@/features/partners/types";

const PARTNERS_QUERY_KEY = ["partners"] as const;
const PARTNERS_PATH = "api/v1/partners"; // via túnel /api/proxy/...
const MOCK_ENDPOINT = "/mock api/v1/partners";

// ---------------------------------------------------------------- leitura --

export type PartnersFilter = { includeInactive: boolean };

export function usePartnersQuery({ includeInactive }: PartnersFilter) {
  return useQuery({
    queryKey: [...PARTNERS_QUERY_KEY, includeInactive],
    queryFn: async (): Promise<PartnerListResponse> => {
      if (isBenefitsMocked()) {
        const raw = await mockGetPartners(includeInactive);
        return parsePartnerList(raw, MOCK_ENDPOINT);
      }
      const path = includeInactive
        ? `${PARTNERS_PATH}?includeInactive=true`
        : PARTNERS_PATH;
      const { data } = await bffJson<unknown>(path);
      return parsePartnerList(data, `/${PARTNERS_PATH}`);
    },
  });
}

// ---------------------------------------------------------------- mutações --

export function useInvalidatePartners(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: PARTNERS_QUERY_KEY });
  };
}

export function useCreatePartnerMutation(): UseMutationResult<PartnerView, unknown, PartnerCreateBody> {
  const invalidate = useInvalidatePartners();
  return useMutation({
    mutationFn: async (body) => {
      if (isBenefitsMocked()) {
        return parsePartnerView(await mockCreatePartner(body), MOCK_ENDPOINT);
      }
      const { data } = await bffJson<unknown>(PARTNERS_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return parsePartnerView(data, `/${PARTNERS_PATH}`);
    },
    onSuccess: invalidate,
  });
}

export interface UpdatePartnerInput {
  id: number;
  /** PATCH parcial por diff (padrão SPE-04) — só o que mudou. */
  body: PartnerUpdateBody;
}

export function useUpdatePartnerMutation(): UseMutationResult<PartnerView, unknown, UpdatePartnerInput> {
  const invalidate = useInvalidatePartners();
  return useMutation({
    mutationFn: async ({ id, body }) => {
      if (isBenefitsMocked()) {
        return parsePartnerView(await mockUpdatePartner(id, body), MOCK_ENDPOINT);
      }
      const path = `${PARTNERS_PATH}/${String(id)}`;
      const { data } = await bffJson<unknown>(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return parsePartnerView(data, `/${path}`);
    },
    onSuccess: invalidate,
  });
}
