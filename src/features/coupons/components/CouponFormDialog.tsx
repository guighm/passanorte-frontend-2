"use client";

// Diálogo de cadastro/edição de cupom (SPE-09 T017 create / T021 edit —
// padrão RHF+Zod das SPEs): seletor de parceiro alimentado pela QUERY do
// módulo partners (D4 — fonte única de verdade, sem cópia), mostrando
// APENAS parceiros ativos (FR-007/RN16) com orientação quando nenhum
// existe. Custo/limite inteiros ≥ 1 (RN15/RN16). Modo edit envia APENAS o
// diff (PATCH parcial; vazio NUNCA é enviado) e NÃO tem campo de parceiro
// (imutável — data-model); `availableQuantity` editável com guarda do
// backend (422). NENHUM conceito v1 de brinde/estoque/ponto de retirada
// (SC-006).

import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import Button from "@/shared/components/Button";
import { SessionEndedError } from "@/features/auth/api/errors";
import { usePartnersQuery } from "@/features/partners/api/queries";
import {
  useCreateCouponMutation,
  useUpdateCouponMutation,
} from "@/features/coupons/api/queries";
import {
  describeCouponActionFailure,
  describeCouponStockFailure,
  failureFromError,
  SESSION_ENDED_PATH,
} from "@/features/coupons/api/messages";
import {
  couponFormSchema,
  couponUpdateSchema,
} from "@/features/coupons/types/schemas";
import { formatCnpjForDisplay } from "@/features/partners/types/schemas";
import type { CouponUpdateBody, CouponView } from "@/features/coupons/types";

export interface CouponFormDialogProps {
  mode: "create" | "edit";
  coupon?: CouponView;
  /** Sucesso (create ou edit): o caller fecha; a listagem é invalidada. */
  onSaved: (coupon: CouponView) => void;
  onClose: () => void;
}

type FormValues = {
  partnerId: string;
  title: string;
  description: string;
  conditions: string;
  cost: string;
  totalQuantity: string;
  availableQuantity: string;
};

const FIELD_KEYS = [
  "partnerId",
  "title",
  "description",
  "conditions",
  "cost",
  "totalQuantity",
  "availableQuantity",
] as const;

type FieldKey = (typeof FIELD_KEYS)[number];

const INPUT_CLASSES =
  "text-body h-10 rounded-md border border-border bg-surface px-3 text-foreground outline-none focus:border-primary";

/** Mensagem específica da guarda de quantidade (T014 — 422 com resgates
 * comprometidos). */
const STOCK_GUARD_TEXT = describeCouponStockFailure({
  ok: false,
  kind: "validation",
  message: "",
});

export default function CouponFormDialog({
  mode,
  coupon,
  onSaved,
  onClose,
}: CouponFormDialogProps) {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const createMutation = useCreateCouponMutation();
  const updateMutation = useUpdateCouponMutation();
  const isPending = createMutation.isPending || updateMutation.isPending;

  // D4: fonte única de verdade do catálogo — a mesma query do módulo
  // partners (includeInactive para o cache ficar completo; o SELETOR só
  // oferece ativos — FR-007/RN16, cross-check C4.2).
  const partnersQuery = usePartnersQuery({ includeInactive: true });
  const partners = partnersQuery.data?.items ?? [];
  const activePartners = partners.filter((partner) => partner.status === "active");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      partnerId: coupon ? String(coupon.partnerId) : "",
      title: coupon?.title ?? "",
      description: coupon?.description ?? "",
      conditions: coupon?.conditions ?? "",
      cost: coupon ? String(coupon.cost) : "",
      totalQuantity: coupon ? String(coupon.totalQuantity) : "",
      availableQuantity: coupon ? String(coupon.availableQuantity) : "",
    },
  });

  function onMutationError(error: unknown): boolean {
    if (error instanceof SessionEndedError) {
      router.replace(SESSION_ENDED_PATH);
      return true;
    }
    setFailure(describeCouponActionFailure(failureFromError(error)));
    return false;
  }

  function applyIssues(
    issues: readonly { path: ReadonlyArray<string | number | symbol>; message: string }[],
  ): void {
    for (const issue of issues) {
      const key = issue.path[0];
      if (
        typeof key === "string" &&
        (FIELD_KEYS as readonly string[]).includes(key)
      ) {
        setError(key as FieldKey, { type: "zod", message: issue.message });
        return;
      }
    }
  }

  const submit = handleSubmit((values) => {
    setFailure(null);
    if (mode === "create") {
      const parsed = couponFormSchema.safeParse({
        partnerId: Number(values.partnerId),
        title: values.title,
        description: values.description,
        conditions: values.conditions,
        cost: Number(values.cost),
        totalQuantity: Number(values.totalQuantity),
      });
      if (!parsed.success) {
        applyIssues(parsed.error.issues);
        return;
      }
      createMutation
        .mutateAsync(parsed.data)
        .then((created) => onSaved(created))
        .catch((error: unknown) => onMutationError(error));
      return;
    }
    // ---- modo edit: PATCH por diff (coupon é obrigatório neste modo) ----
    if (!coupon) return;
    const parsed = couponUpdateSchema.safeParse({
      title: values.title.trim(),
      description: values.description.trim(),
      conditions: values.conditions.trim(),
      cost: Number(values.cost),
      availableQuantity: Number(values.availableQuantity),
    });
    if (!parsed.success) {
      applyIssues(parsed.error.issues);
      return;
    }
    const body: CouponUpdateBody = {};
    if (parsed.data.title !== undefined && parsed.data.title !== coupon.title) {
      body.title = parsed.data.title;
    }
    if (
      parsed.data.description !== undefined &&
      parsed.data.description !== coupon.description
    ) {
      body.description = parsed.data.description;
    }
    if (
      parsed.data.conditions !== undefined &&
      parsed.data.conditions !== coupon.conditions
    ) {
      body.conditions = parsed.data.conditions;
    }
    if (parsed.data.cost !== undefined && parsed.data.cost !== coupon.cost) {
      body.cost = parsed.data.cost;
    }
    if (
      parsed.data.availableQuantity !== undefined &&
      parsed.data.availableQuantity !== coupon.availableQuantity
    ) {
      body.availableQuantity = parsed.data.availableQuantity;
    }
    if (Object.keys(body).length === 0) {
      setFailure("Nenhuma alteração para salvar — nada foi mudado."); // PATCH vazio NUNCA
      return;
    }
    updateMutation
      .mutateAsync({ id: coupon.id, body })
      .then((updated) => onSaved(updated))
      .catch((error: unknown) => {
        if (error instanceof SessionEndedError) {
          router.replace(SESSION_ENDED_PATH);
          return;
        }
        const failureData = failureFromError(error);
        const isStockGuard =
          failureData.kind === "validation" && body.availableQuantity !== undefined;
        // Guarda de quantidade (422 com resgates comprometidos) tem
        // mensagem própria — T014/describeCouponStockFailure.
        setFailure(
          isStockGuard ? STOCK_GUARD_TEXT : describeCouponActionFailure(failureData),
        );
      });
  });

  return (
    <Dialog.Root open onOpenChange={(next: boolean) => !next && !isPending && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-foreground/30" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-10 flex max-h-[90vh] w-11/12 max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-md bg-surface p-5 shadow-lg">
          <Dialog.Title className="text-title-2">
            {mode === "create" ? "Cadastrar cupom" : "Editar cupom"}
          </Dialog.Title>
          <Dialog.Description className="text-body text-foreground-muted">
            {mode === "create"
              ? "Cupom de um parceiro ATIVO, com custo e limite em guaranás (mínimo 1)."
              : `Alterando ${coupon?.title}. O parceiro não pode ser trocado após a criação.`}
          </Dialog.Description>
          {failure ? (
            <div
              role="alert"
              className="text-body mt-3 rounded-md bg-danger-soft px-3 py-2 text-danger-soft-foreground"
            >
              {failure}
            </div>
          ) : null}
          {partnersQuery.isPending && mode === "create" ? (
            <p role="status" className="text-body mt-3 text-foreground-muted">
              Carregando parceiros…
            </p>
          ) : partnersQuery.isError && mode === "create" ? (
            <div
              role="alert"
              className="text-body mt-3 rounded-md bg-danger-soft px-3 py-2 text-danger-soft-foreground"
            >
              Não foi possível carregar o catálogo de parceiros — feche e tente novamente.
            </div>
          ) : (
            <form className="mt-3 flex flex-col gap-3" onSubmit={submit} noValidate>
              {mode === "create" ? (
                <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-partner">
                  Parceiro
                  {activePartners.length === 0 ? (
                    <span role="status" className="text-body text-foreground-muted">
                      Nenhum parceiro ativo — cadastre um parceiro primeiro (Parceiros → Novo
                      parceiro) e volte a este formulário.
                    </span>
                  ) : (
                    <>
                      <select
                        id="coupon-partner"
                        aria-invalid={errors.partnerId ? true : undefined}
                        className={INPUT_CLASSES}
                        disabled={isPending}
                        {...register("partnerId")}
                      >
                        <option value="">Selecione…</option>
                        {activePartners.map((partner) => (
                          <option key={partner.id} value={String(partner.id)}>
                            {partner.name} — {formatCnpjForDisplay(partner.cnpj)}
                          </option>
                        ))}
                      </select>
                      {errors.partnerId ? (
                        <span role="alert" className="text-body text-danger">
                          {errors.partnerId.message}
                        </span>
                      ) : null}
                    </>
                  )}
                </label>
              ) : null}
              {!(mode === "create" && activePartners.length === 0) ? (
                <>
                  <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-title">
                    Título
                    <input
                      id="coupon-title"
                      aria-invalid={errors.title ? true : undefined}
                      className={INPUT_CLASSES}
                      disabled={isPending}
                      {...register("title")}
                    />
                    {errors.title ? (
                      <span role="alert" className="text-body text-danger">
                        {errors.title.message}
                      </span>
                    ) : null}
                  </label>
                  <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-description">
                    Descrição do benefício
                    <textarea
                      id="coupon-description"
                      aria-invalid={errors.description ? true : undefined}
                      className="text-body min-h-20 rounded-md border border-border bg-surface px-3 py-2 text-foreground outline-none focus:border-primary"
                      disabled={isPending}
                      {...register("description")}
                    />
                    {errors.description ? (
                      <span role="alert" className="text-body text-danger">
                        {errors.description.message}
                      </span>
                    ) : null}
                  </label>
                  <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-conditions">
                    Condições de utilização
                    <textarea
                      id="coupon-conditions"
                      aria-invalid={errors.conditions ? true : undefined}
                      className="text-body min-h-20 rounded-md border border-border bg-surface px-3 py-2 text-foreground outline-none focus:border-primary"
                      disabled={isPending}
                      {...register("conditions")}
                    />
                    {errors.conditions ? (
                      <span role="alert" className="text-body text-danger">
                        {errors.conditions.message}
                      </span>
                    ) : null}
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-cost">
                      Custo (guaranás)
                      <input
                        id="coupon-cost"
                        type="number"
                        min={1}
                        step={1}
                        aria-invalid={errors.cost ? true : undefined}
                        className={INPUT_CLASSES}
                        disabled={isPending}
                        {...register("cost")}
                      />
                      {errors.cost ? (
                        <span role="alert" className="text-body text-danger">
                          {errors.cost.message}
                        </span>
                      ) : null}
                    </label>
                    {mode === "create" ? (
                      <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-total">
                        Limite (resgates)
                        <input
                          id="coupon-total"
                          type="number"
                          min={1}
                          step={1}
                          aria-invalid={errors.totalQuantity ? true : undefined}
                          className={INPUT_CLASSES}
                          disabled={isPending}
                          {...register("totalQuantity")}
                        />
                        {errors.totalQuantity ? (
                          <span role="alert" className="text-body text-danger">
                            {errors.totalQuantity.message}
                          </span>
                        ) : null}
                      </label>
                    ) : (
                      <label className="text-title-4 flex flex-col gap-1" htmlFor="coupon-available">
                        Disponível (resgates)
                        <input
                          id="coupon-available"
                          type="number"
                          min={1}
                          step={1}
                          aria-invalid={errors.availableQuantity ? true : undefined}
                          className={INPUT_CLASSES}
                          disabled={isPending}
                          {...register("availableQuantity")}
                        />
                        {errors.availableQuantity ? (
                          <span role="alert" className="text-body text-danger">
                            {errors.availableQuantity.message}
                          </span>
                        ) : null}
                      </label>
                    )}
                  </div>
                  <div className="mt-1 flex justify-end gap-2">
                    <Button variant="secondary" disabled={isPending} onClick={onClose} type="button">
                      Cancelar
                    </Button>
                    <Button variant="primary" disabled={isPending} type="submit">
                      {isPending
                        ? "Salvando…"
                        : mode === "create"
                          ? "Cadastrar cupom"
                          : "Salvar alterações"}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="mt-3 flex justify-start gap-2">
                  <Button variant="secondary" onClick={onClose} type="button">
                    Fechar
                  </Button>
                </div>
              )}
            </form>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
