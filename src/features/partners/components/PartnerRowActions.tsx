// Ações da listagem de parceiros por linha (SPE-09 T025 — padrão
// RowActions da SPE-02/04/05): botões SÓ-ÍCONES com lucide-react, rótulo
// em tooltip (Base UI Tooltip — `Tooltip.Portal` obrigatório) +
// `aria-label`. Editar em qualquer status (FR-005); Desativar apenas para
// o ativo e Reativar apenas para o inativo (desativação LÓGICA — a
// confirmação é do ConfirmDeleteDialog transversal, Princípio V).

import { Archive, Pencil, RotateCcw } from "lucide-react";
import { Tooltip } from "@base-ui/react/tooltip";
import Button from "@/shared/components/Button";
import type { PartnerView } from "@/features/partners/types";

export interface PartnerRowActionsProps {
  partner: PartnerView;
  onEdit: (partner: PartnerView) => void;
  onDeactivate: (partner: PartnerView) => void;
  onReactivate: (partner: PartnerView) => void;
}

const ICON_CLASSES = "h-4 w-4";
const SQUARE_CLASSES = "h-7 w-7 px-0";

function IconButtonWithTooltip({
  label,
  onClick,
  variant,
  icon,
}: {
  label: string;
  onClick: () => void;
  variant: "secondary" | "danger";
  icon: React.ReactNode;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        render={
          <Button variant={variant} className={SQUARE_CLASSES} aria-label={label} onClick={onClick} />
        }
      >
        {icon}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={4}>
          <Tooltip.Popup className="text-body rounded-md bg-foreground px-2 py-1 text-background shadow-sm">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export default function PartnerRowActions({
  partner,
  onEdit,
  onDeactivate,
  onReactivate,
}: PartnerRowActionsProps) {
  return (
    <div className="flex items-center gap-1">
      <IconButtonWithTooltip
        label="Editar parceiro"
        variant="secondary"
        icon={<Pencil className={ICON_CLASSES} />}
        onClick={() => onEdit(partner)}
      />
      {partner.status === "active" ? (
        <IconButtonWithTooltip
          label="Desativar parceiro"
          variant="danger"
          icon={<Archive className={ICON_CLASSES} />}
          onClick={() => onDeactivate(partner)}
        />
      ) : (
        <IconButtonWithTooltip
          label="Reativar parceiro"
          variant="secondary"
          icon={<RotateCcw className={ICON_CLASSES} />}
          onClick={() => onReactivate(partner)}
        />
      )}
    </div>
  );
}
