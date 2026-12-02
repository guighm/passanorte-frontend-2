"use client";

// Diálogo de cadastro/edição de parceiro (SPE-09 T009 create / T024 edit —
// padrão EmployeeFormDialog/RHF+Zod): validação cliente espelhando o
// contrato (name 1–200; CNPJ formato + dígitos verificadores módulo-11 —
// UNICIDADE é do backend, 409; contact ≤ 200 opcional — D3/Finding A1).
// Modo edit envia APENAS o diff (PATCH parcial; corpo vazio NUNCA é
// enviado); CNPJ somente-leitura (imutável pós-criação — Assumptions);
// contato vazio ao editar envia `null` explicitamente (U1). Estados de UI
// distintos; dados digitados preservados em erro (Princípio V).

import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import Button from "@/shared/components/Button";
import { SessionEndedError } from "@/features/auth/api/errors";
import {
  useCreatePartnerMutation,
  useUpdatePartnerMutation,
} from "@/features/partners/api/queries";
import {
  failureFromError,
  SESSION_ENDED_PATH,
  describePartnerActionFailure,
} from "@/features/partners/api/messages";
import { partnerFormSchema, partnerUpdateSchema } from "@/features/partners/types/schemas";
import { formatCnpjForDisplay } from "@/features/partners/types/schemas";
import type { PartnerUpdateBody, PartnerView } from "@/features/partners/types";

export interface PartnerFormDialogProps {
  mode: "create" | "edit";
  partner?: PartnerView;
  /** Sucesso (create ou edit): o caller fecha e a listagem é invalidada. */
  onSaved: (partner: PartnerView) => void;
  onClose: () => void;
}

type FormValues = { name: string; cnpj: string; contact: string };

const INPUT_CLASSES =
  "text-body h-10 rounded-md border border-border bg-surface px-3 text-foreground outline-none focus:border-primary";

/** zod v4: issues têm `path` em (string|symbol|number)[] — aplicados aos inputs. */
function applyIssues(
  setError: (key: "name" | "cnpj" | "contact", error: { type: string; message: string }) => void,
  issues: readonly { path: ReadonlyArray<string | number | symbol>; message: string }[],
): void {
  for (const issue of issues) {
    const key = issue.path[0];
    if (key === "name" || key === "cnpj" || key === "contact") {
      setError(key, { type: "zod", message: issue.message });
      return;
    }
  }
}

export default function PartnerFormDialog({
  mode,
  partner,
  onSaved,
  onClose,
}: PartnerFormDialogProps) {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);
  const createMutation = useCreatePartnerMutation();
  const updateMutation = useUpdatePartnerMutation();
  const isPending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      name: partner?.name ?? "",
      cnpj: partner ? formatCnpjForDisplay(partner.cnpj) : "",
      contact: partner?.contact ?? "",
    },
  });

  function onMutationError(error: unknown): boolean {
    if (error instanceof SessionEndedError) {
      router.replace(SESSION_ENDED_PATH); // sessão encerrada — não é "erro da ação"
      return true;
    }
    setFailure(describePartnerActionFailure(failureFromError(error)));
    return false;
  }

  const submit = handleSubmit((values) => {
    setFailure(null);
    if (mode === "create") {
      const parsed = partnerFormSchema.safeParse(values);
      if (!parsed.success) {
        applyIssues(setError, parsed.error.issues);
        return;
      }
      const body: Parameters<typeof createMutation.mutateAsync>[0] = {
        name: parsed.data.name,
        cnpj: parsed.data.cnpj,
      };
      if (parsed.data.contact.trim() !== "") {
        body.contact = parsed.data.contact.trim();
      }
      createMutation
        .mutateAsync(body)
        .then((created) => onSaved(created))
        .catch((error: unknown) => onMutationError(error));
      return;
    }
    // ---- modo edit: PATCH por diff (partner é obrigatório neste modo) ----
    if (!partner) return;
    const parsed = partnerUpdateSchema.safeParse({
      name: values.name.trim(),
      contact: values.contact.trim() === "" ? null : values.contact.trim(),
    });
    if (!parsed.success) {
      applyIssues(setError, parsed.error.issues);
      return;
    }
    const body: PartnerUpdateBody = {};
    if (parsed.data.name !== undefined && parsed.data.name !== partner.name) {
      body.name = parsed.data.name;
    }
    const nextContact = parsed.data.contact === undefined ? undefined : parsed.data.contact;
    const currentContact = partner.contact ?? "";
    if (nextContact !== undefined && nextContact !== currentContact) {
      // vazio ⇒ `null` (limpa) — U1; string ⇒ novo valor
      body.contact = nextContact === "" ? null : nextContact;
    }
    if (Object.keys(body).length === 0) {
      setFailure("Nenhuma alteração para salvar."); // PATCH vazio nunca é enviado
      return;
    }
    updateMutation
      .mutateAsync({ id: partner.id, body })
      .then((updated) => onSaved(updated))
      .catch((error: unknown) => onMutationError(error));
  });

  return (
    <Dialog.Root open onOpenChange={(next: boolean) => !next && !isPending && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-foreground/30" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-10 flex max-h-[90vh] w-11/12 max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-md bg-surface p-5 shadow-lg">
          <Dialog.Title className="text-title-2">
            {mode === "create" ? "Cadastrar parceiro" : "Editar parceiro"}
          </Dialog.Title>
          <Dialog.Description className="text-body text-foreground-muted">
            {mode === "create"
              ? "Parceiro com CNPJ validado e único; fica ativo e disponível para novos cupons."
              : `Alterando ${partner?.name}. O CNPJ não pode ser alterado após a criação.`}
          </Dialog.Description>
          {failure ? (
            <div role="alert" className="text-body mt-3 rounded-md bg-danger-soft px-3 py-2 text-danger-soft-foreground">
              {failure}
            </div>
          ) : null}
          <form className="mt-3 flex flex-col gap-3" onSubmit={submit} noValidate>
            <label className="text-title-4 flex flex-col gap-1" htmlFor="partner-name">
              Nome
              <input
                id="partner-name"
                aria-invalid={errors.name ? true : undefined}
                className={INPUT_CLASSES}
                disabled={isPending}
                {...register("name")}
              />
              {errors.name ? (
                <span role="alert" className="text-body text-danger">
                  {errors.name.message}
                </span>
              ) : null}
            </label>
            <label className="text-title-4 flex flex-col gap-1" htmlFor="partner-cnpj">
              CNPJ
              <input
                id="partner-cnpj"
                aria-invalid={errors.cnpj ? true : undefined}
                className={INPUT_CLASSES}
                disabled={isPending}
                placeholder="12.345.678/0001-95"
                {...register("cnpj")}
              />
              {errors.cnpj ? (
                <span role="alert" className="text-body text-danger">
                  {errors.cnpj.message}
                </span>
              ) : null}
              {mode === "edit" ? (
                <span className="text-body text-foreground-muted">
                  CNPJ somente-leitura: não pode ser alterado após a criação.
                </span>
              ) : null}
            </label>
            <label className="text-title-4 flex flex-col gap-1" htmlFor="partner-contact">
              Contato (opcional)
              <input
                id="partner-contact"
                aria-invalid={errors.contact ? true : undefined}
                className={INPUT_CLASSES}
                disabled={isPending}
                placeholder="E-mail ou telefone"
                {...register("contact")}
              />
              {errors.contact ? (
                <span role="alert" className="text-body text-danger">
                  {errors.contact.message}
                </span>
              ) : null}
            </label>
            <div className="mt-1 flex justify-end gap-2">
              <Button variant="secondary" disabled={isPending} onClick={onClose} type="button">
                Cancelar
              </Button>
              <Button variant="primary" disabled={isPending} type="submit">
                {isPending
                  ? "Salvando…"
                  : mode === "create"
                    ? "Cadastrar parceiro"
                    : "Salvar alterações"}
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
