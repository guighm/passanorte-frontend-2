// Camada de dados client-side da feature coupons (SPE-09 T016/T020/T021 —
// padrão tours): TanStack Query, leituras/mutações EXCLUSIVAMENTE pelo
// túnel BFF (`bffJson` — Constraint 5), parsers em toda resposta
// (Princípio I). Mock governado no lugar da rede (research D2/D9 —
// TEMPORÁRIO até o compare, Governança 5). Desativação/reativação e
// edição usam o MESMO PATCH parcial (research D6 — sem endpoint dedicado,
// precedentes de employees NÃO valem porque há reativação).

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
} from "@tanstack/react-query";
import { bffJson } from "@/shared/lib/bff";
import { isBenefitsMocked } from "@/shared/lib/mocks";
import { parseCouponList, parseCouponView } from "@/features/coupons/api/contract";
import {
  mockCreateCoupon,
  mockGetCoupons,
  mockUpdateCoupon,
} from "@/features/coupons/api/mocks";
import type {
  CouponCreateBody,
  CouponListResponse,
  CouponUpdateBody,
  CouponView,
} from "@/features/coupons/types";

const COUPONS_QUERY_KEY = ["coupons"] as const;
const COUPONS_PATH = "api/v1/coupons"; // via túnel /api/proxy/...
const MOCK_ENDPOINT = "/mock api/v1/coupons";

// ---------------------------------------------------------------- leitura --

export function useCouponsQuery() {
  return useQuery({
    queryKey: [...COUPONS_QUERY_KEY],
    queryFn: async (): Promise<CouponListResponse> => {
      if (isBenefitsMocked()) {
        const raw = await mockGetCoupons();
        return parseCouponList(raw, MOCK_ENDPOINT);
      }
      const { data } = await bffJson<unknown>(COUPONS_PATH);
      return parseCouponList(data, `/${COUPONS_PATH}`);
    },
  });
}

// ---------------------------------------------------------------- mutações --

export function useInvalidateCoupons(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: COUPONS_QUERY_KEY });
  };
}

export function useCreateCouponMutation(): UseMutationResult<CouponView, unknown, CouponCreateBody> {
  const invalidate = useInvalidateCoupons();
  return useMutation({
    mutationFn: async (body) => {
      if (isBenefitsMocked()) {
        return parseCouponView(await mockCreateCoupon(body), MOCK_ENDPOINT);
      }
      const { data } = await bffJson<unknown>(COUPONS_PATH, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return parseCouponView(data, `/${COUPONS_PATH}`);
    },
    onSuccess: invalidate,
  });
}

export interface UpdateCouponInput {
  id: number;
  /** PATCH parcial por diff (padrão SPE-04) — só o que mudou; vazio NUNCA
   * é enviado (o caller confere antes de submeter). */
  body: CouponUpdateBody;
}

export function useUpdateCouponMutation(): UseMutationResult<CouponView, unknown, UpdateCouponInput> {
  const invalidate = useInvalidateCoupons();
  return useMutation({
    mutationFn: async ({ id, body }) => {
      if (isBenefitsMocked()) {
        return parseCouponView(await mockUpdateCoupon(id, body), MOCK_ENDPOINT);
      }
      const path = `${COUPONS_PATH}/${String(id)}`;
      const { data } = await bffJson<unknown>(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return parseCouponView(data, `/${path}`);
    },
    onSuccess: invalidate,
    // 404 (já alterado/removido em outra sessão): a listagem reflete o
    // estado real mesmo assim (padrão das remoções da SPE-03/05).
    onError: invalidate,
  });
}
