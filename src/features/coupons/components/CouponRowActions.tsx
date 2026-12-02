// Ações da listagem de cupons por linha (SPE-09 T022 — padrão
// PartnerRowActions/RouteRowActions): botões SÓ-ÍCONES com lucide-react,
// rótulo em tooltip (Base UI Tooltip — `Tooltip.Portal` obrigatório) +
// `aria-label`. Editar em qualquer status (FR-009); Desativar apenas para
// o ativo e Reativar apenas para o inativo (RN14 — confirmação no
// ConfirmDeleteDialog transversal com o efeito P03 ratificado).

import { Archive, Pencil, RotateCcw } from "lucide-react";
import { Tooltip } from "@base-ui/react/tooltip";
import Button from "@/shared/components/Button";
import type { CouponView } from "@/features/coupons/types";

export interface CouponRowActionsProps {
  coupon: CouponView;
  onEdit: (coupon: CouponView) => void;
  onDeactivate: (coupon: CouponView) => void;
  onReactivate: (coupon: CouponView) => void;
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

export default function CouponRowActions({
  coupon,
  onEdit,
  onDeactivate,
  onReactivate,
}: CouponRowActionsProps) {
  return (
    <div className="flex items-center gap-1">
      <IconButtonWithTooltip
        label="Editar cupom"
        variant="secondary"
        icon={<Pencil className={ICON_CLASSES} />}
        onClick={() => onEdit(coupon)}
      />
      {coupon.status === "active" ? (
        <IconButtonWithTooltip
          label="Desativar cupom"
          variant="danger"
          icon={<Archive className={ICON_CLASSES} />}
          onClick={() => onDeactivate(coupon)}
        />
      ) : (
        <IconButtonWithTooltip
          label="Reativar cupom"
          variant="secondary"
          icon={<RotateCcw className={ICON_CLASSES} />}
          onClick={() => onReactivate(coupon)}
        />
      )}
    </div>
  );
}
