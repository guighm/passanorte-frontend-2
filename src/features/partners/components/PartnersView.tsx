"use client";

// Listagem de parceiros (SPE-09 T010/T025 — padrão ToursView): DataTable
// com CNPJ formatado, status em badge, contato opcional ("—"), ações na
// linha (editar / desativar-reativar com confirmação transversal), estados
// distintos de carregamento/vazio/erro (Princípio V). Listagem
// administrativa de catálogo admite sort estável de exibição (analyze I1 —
// regra de não-reordenação é dos endpoints analíticos, SPE-07).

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
import {
  usePartnersQuery,
  useUpdatePartnerMutation,
} from "@/features/partners/api/queries";
import {
  describePartnerActionFailure,
  failureFromError,
  SESSION_ENDED_PATH,
} from "@/features/partners/api/messages";
import {
  formatCnpjForDisplay,
} from "@/features/partners/types/schemas";
import PartnerFormDialog from "@/features/partners/components/PartnerFormDialog";
import PartnerRowActions from "@/features/partners/components/PartnerRowActions";
import PartnerStatusBadge from "@/features/partners/components/PartnerStatusBadge";
import type { PartnerStatus, PartnerView } from "@/features/partners/types";

type EditState = { partner: PartnerView } | null;
type StatusTransitionState = {
  partner: PartnerView;
  nextStatus: PartnerStatus;
} | null;

export default function PartnersView() {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [editState, setEditState] = useState<EditState>(null);
  const [statusState, setStatusState] = useState<StatusTransitionState>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const partnersQuery = usePartnersQuery({ includeInactive: true });
  const updateMutation = useUpdatePartnerMutation();

  useEffect(() => {
    if (partnersQuery.error instanceof SessionEndedError) {
      router.replace(SESSION_ENDED_PATH);
    }
  }, [partnersQuery.error, router]);

  function handleMutationError(error: unknown): boolean {
    if (error instanceof SessionEndedError) {
      router.replace(SESSION_ENDED_PATH); // sessão encerrada — não é "erro da ação"
      return true;
    }
    return false;
  }

  const items = partnersQuery.data?.items ?? [];

  const columns = useMemo<DataTableColumnDef<PartnerView>[]>(() => {
    return [
      {
        id: "name",
        header: "Nome",
        accessorFn: (partner: PartnerView) => partner.name,
        cell: (context) => <>{context.getValue()}</>,
      },
      {
        id: "cnpj",
        header: "CNPJ",
        accessorFn: (partner: PartnerView) => partner.cnpj,
        cell: (context) => <>{formatCnpjForDisplay(String(context.getValue()))}</>,
      },
      {
        id: "contact",
        header: "Contato",
        accessorFn: (partner: PartnerView) => partner.contact ?? "",
        cell: (context) => <>{context.getValue() === "" ? "—" : context.getValue()}</>,
      },
      {
        id: "status",
        header: "Status",
        accessorFn: (partner: PartnerView) => partner.status,
        cell: (context) => <PartnerStatusBadge status={context.row.original.status} />,
      },
      {
        id: "createdAt",
        header: "Criado em",
        accessorFn: (partner: PartnerView) => partner.createdAt,
        cell: (context) => (
          // Data local do painel (exibição); a fonte é o ISO do backend.
          <>{new Date(String(context.getValue())).toLocaleDateString("pt-BR")}</>
        ),
      },
      {
        id: "actions",
        header: "Ações",
        enableSorting: false,
        cell: (context) => {
          const partner = context.row.original;
          return (
            <PartnerRowActions
              partner={partner}
              onEdit={(target) => setEditState({ partner: target })}
              onDeactivate={(target) => {
                setStatusError(null);
                setStatusState({ partner: target, nextStatus: "inactive" });
              }}
              onReactivate={(target) => {
                setStatusError(null);
                setStatusState({ partner: target, nextStatus: "active" });
              }}
            />
          );
        },
      },
    ];
  }, []);

  function confirmStatusChange() {
    if (!statusState) return;
    setStatusError(null);
    updateMutation.mutate(
      { id: statusState.partner.id, body: { status: statusState.nextStatus } },
      {
        onSuccess: () => {
          setStatusState(null); // invalidação reflete o estado real (FR-006)
        },
        onError: (error) => {
          if (handleMutationError(error)) return;
          setStatusError(describePartnerActionFailure(failureFromError(error)));
        },
      },
    );
  }

  return (
    <section aria-label="Parceiros" className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-title-1">Parceiros</h2>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo parceiro
        </Button>
      </div>

      <div className="rounded-md border border-border">
        {partnersQuery.isPending ? (
          <div className="p-4">
            <LoadingState label="Carregando parceiros…" />
          </div>
        ) : partnersQuery.isError ? (
          <div className="p-4">
            <ErrorState
              message="Não foi possível carregar a listagem de parceiros."
              detail={partnersQuery.error.message}
            />
            <div className="mt-2">
              <Button variant="secondary" onClick={() => void partnersQuery.refetch()}>
                Tentar novamente
              </Button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-4">
            <EmptyState message="Nenhum parceiro cadastrado — cadastre o primeiro parceiro para habilitar cupons na Matriz v2.0 (RF05)." />
          </div>
        ) : (
          <DataTable
            data={items}
            columns={columns}
            initialSorting={[{ id: "name", desc: false }]}
            getRowKey={(row) => String(row.id)}
          />
        )}
      </div>

      {createOpen ? (
        <PartnerFormDialog
          mode="create"
          onSaved={() => setCreateOpen(false)}
          onClose={() => setCreateOpen(false)}
        />
      ) : null}
      {editState ? (
        <PartnerFormDialog
          mode="edit"
          partner={editState.partner}
          onSaved={() => setEditState(null)}
          onClose={() => setEditState(null)}
        />
      ) : null}
      {statusState ? (
        <ConfirmDeleteDialog
          title={
            statusState.nextStatus === "inactive"
              ? `Desativar ${statusState.partner.name}?`
              : `Reativar ${statusState.partner.name}?`
          }
          description={
            statusState.nextStatus === "inactive"
              ? "Parceiro desativado deixa de aparecer como opção para NOVOS cupons e vínculos; cupons existentes e os códigos já emitidos continuam válidos (RN16; P03 ratificada)."
              : "O parceiro volta a ficar disponível para novos cupons e vínculos."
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
