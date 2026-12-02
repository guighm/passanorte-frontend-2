"use client";

// Listagem de cupons (SPE-09 T018/T022 — padrão PartnersView/ToursView):
// DataTable com parceiro resolvido via cache (D4), benefício e condições
// truncados com tooltip nativo (FR-012 — C1 do analyze), custo, saldo
// "X de Y", status em badge, ações na linha (editar/desativar-reativar com
// confirmação transversal e efeito P03 ratificado), estados distintos
// (Princípio V). Listagem administrativa de catálogo admite sort estável
// de exibição por título (analyze I1 — não-reordenação é de endpoints
// analíticos, SPE-07).

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Button from "@/shared/components/Button";
import DataTable, { type DataTableColumnDef } from "@/shared/components/DataTable";
import EmptyState from "@/shared/components/EmptyState";
import ErrorState from "@/shared/components/ErrorState";
import LoadingState from "@/shared/components/LoadingState";
import ConfirmDeleteDialog from "@/shared/components/ConfirmDeleteDialog";
import { SessionEndedError } from "@/features/auth/api/errors";
import { usePartnersQuery } from "@/features/partners/api/queries";
import {
  useCouponsQuery,
  useUpdateCouponMutation,
} from "@/features/coupons/api/queries";
import {
  describeCouponActionFailure,
  failureFromError,
  SESSION_ENDED_PATH,
} from "@/features/coupons/api/messages";
import CouponFormDialog from "@/features/coupons/components/CouponFormDialog";
import CouponRowActions from "@/features/coupons/components/CouponRowActions";
import CouponStatusBadge from "@/features/coupons/components/CouponStatusBadge";
import { resolvePartnerName } from "@/features/coupons/components/resolvePartnerName";
import type { CouponStatus, CouponView } from "@/features/coupons/types";

type EditState = { coupon: CouponView } | null;
type StatusTransitionState = {
  coupon: CouponView;
  nextStatus: CouponStatus;
} | null;

/** Truncamento de texto longo da listagem (FR-012 — tooltip nativo). */
const TRUNCATED_CLASSES = "text-body block max-w-[16rem] truncate";

export default function CouponsView() {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editState, setEditState] = useState<EditState>(null);
  const [statusState, setStatusState] = useState<StatusTransitionState>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const couponsQuery = useCouponsQuery();
  // D4: cache de parceiros alimenta a coluna (e o diálogo, pela mesma key).
  const partnersQuery = usePartnersQuery({ includeInactive: true });
  const updateMutation = useUpdateCouponMutation();

  useEffect(() => {
    if (couponsQuery.error instanceof SessionEndedError) {
      router.replace(SESSION_ENDED_PATH);
    }
  }, [couponsQuery.error, router]);

  function handleMutationError(error: unknown): boolean {
    if (error instanceof SessionEndedError) {
      router.replace(SESSION_ENDED_PATH);
      return true;
    }
    return false;
  }

  const items = couponsQuery.data?.items ?? [];
  // Deps do useMemo das colunas — identidade estável (lint react-hooks).
  const partners = useMemo(() => partnersQuery.data?.items ?? [], [partnersQuery.data]);

  const columns = useMemo<DataTableColumnDef<CouponView>[]>(() => {
    return [
      {
        id: "title",
        header: "Título",
        accessorFn: (coupon: CouponView) => coupon.title,
        cell: (context) => <>{context.getValue()}</>,
      },
      {
        id: "partner",
        header: "Parceiro",
        accessorFn: (coupon: CouponView) => resolvePartnerName(partners, coupon.partnerId),
        cell: (context) => <>{context.getValue()}</>,
      },
      {
        id: "description",
        header: "Benefício",
        accessorFn: (coupon: CouponView) => coupon.description,
        cell: (context) => (
          <span className={TRUNCATED_CLASSES} title={String(context.getValue())}>
            {String(context.getValue())}
          </span>
        ),
      },
      {
        id: "conditions",
        header: "Condições",
        accessorFn: (coupon: CouponView) => coupon.conditions,
        cell: (context) => (
          <span className={TRUNCATED_CLASSES} title={String(context.getValue())}>
            {String(context.getValue())}
          </span>
        ),
      },
      {
        id: "cost",
        header: "Custo",
        accessorFn: (coupon: CouponView) => coupon.cost,
        cell: (context) => (
          <>{`${String(context.row.original.cost)} guaranás`}</>
        ),
      },
      {
        id: "quantity",
        header: "Disponível",
        accessorFn: (coupon: CouponView) => coupon.availableQuantity,
        cell: (context) => {
          const coupon = context.row.original;
          return <>{`${String(coupon.availableQuantity)} de ${String(coupon.totalQuantity)}`}</>;
        },
      },
      {
        id: "status",
        header: "Status",
        accessorFn: (coupon: CouponView) => coupon.status,
        cell: (context) => <CouponStatusBadge status={context.row.original.status} />,
      },
      {
        id: "actions",
        header: "Ações",
        enableSorting: false,
        cell: (context) => {
          const coupon = context.row.original;
          return (
            <CouponRowActions
              coupon={coupon}
              onEdit={(target) => setEditState({ coupon: target })}
              onDeactivate={(target) => {
                setStatusError(null);
                setStatusState({ coupon: target, nextStatus: "inactive" });
              }}
              onReactivate={(target) => {
                setStatusError(null);
                setStatusState({ coupon: target, nextStatus: "active" });
              }}
            />
          );
        },
      },
    ];
  }, [partners]);

  function confirmStatusChange() {
    if (!statusState) return;
    setStatusError(null);
    updateMutation.mutate(
      { id: statusState.coupon.id, body: { status: statusState.nextStatus } },
      {
        onSuccess: () => {
          setStatusState(null); // invalidação reflete o estado real (FR-010, SC-004)
        },
        onError: (error) => {
          if (handleMutationError(error)) return;
          setStatusError(describeCouponActionFailure(failureFromError(error)));
        },
      },
    );
  }

  return (
    <section aria-label="Cupons" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-title-1">Cupons</h2>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo cupom
        </Button>
      </div>

      <div className="rounded-md border border-border">
        {couponsQuery.isPending || partnersQuery.isPending ? (
          <div className="p-4">
            <LoadingState label="Carregando cupons…" />
          </div>
        ) : couponsQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message="Não foi possível carregar a listagem de cupons."
              detail={couponsQuery.error.message}
            />
            <div className="mt-2">
              <Button variant="secondary" onClick={() => void couponsQuery.refetch()}>
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState message="Nenhum cupom cadastrado — cadastre o primeiro cupom com parceiro, custo e limite (RF10)." />
          </div>
        ) : (
          <DataTable
            data={items}
            columns={columns}
            initialSorting={[{ id: "title", desc: false }]}
            getRowKey={(row) => String(row.id)}
          />
        )}
      </div>

      {createOpen ? (
        <CouponFormDialog
          mode="create"
          onSaved={() => setCreateOpen(false)}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
      {editState ? (
        <CouponFormDialog
          mode="edit"
          coupon={editState.coupon}
          onSaved={() => setEditState(null)}
          onClose={() => setEditState(null)}
        />
      ) : null}
      {statusState ? (
        <ConfirmDeleteDialog
          title={
            statusState.nextStatus === "inactive"
              ? `Desativar ${statusState.coupon.title}?`
              : `Reativar ${statusState.coupon.title}?`
          }
          description={
            statusState.nextStatus === "inactive"
              ? "Cupom desativado sai do catálogo e não pode ser resgatado; códigos já gerados permanecem válidos (RN14; P03 ratificada em 02/12/2026)."
              : "O cupom volta ao catálogo e volta a ser resgatável (limite permitindo — RN15)."
          }
          pending={updateMutation.isPending}
          errorMessage={statusError}
          confirmLabel={statusState.nextStatus === "inactive" ? "Desativar" : "Reativar"}
          pendingLabel="Aplicando…"
          onConfirm={confirmStatusChange}
          onClose={() => setStatusState(null)}
        />
      ) : null}
    </section>
  );
}
