// Página fina da área de parceiros (SPE-09 T011 — padrão das features
// 03..05): Server Component mínimo renderizando o PartnersView client —
// leitura/mutações client-side via TanStack Query (mock governado até o
// compare). Acesso exclusivo do administrador: guardas da SPE-01 em
// src/proxy.ts cobrem /admin/* (FR-001 — sem duplicação).

import PartnersView from "@/features/partners/components/PartnersView";

export default function AdminPartnersPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <PartnersView />
    </div>
  );
}

export const metadata = {
  title: "Parceiros — PassaNorte",
};
