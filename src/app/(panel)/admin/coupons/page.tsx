// Página fina da área de cupons (SPE-09 T019 — padrão das features
// 03..05): Server Component mínimo renderizando o CouponsView client —
// leitura/mutações client-side via TanStack Query (mock governado até o
// compare). Acesso exclusivo do administrador: guardas da SPE-01 em
// src/proxy.ts cobrem /admin/* (FR-001 — sem duplicação).

import CouponsView from "@/features/coupons/components/CouponsView";

export default function AdminCouponsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <CouponsView />
    </div>
  );
}

export const metadata = {
  title: "Cupons — PassaNorte",
};
