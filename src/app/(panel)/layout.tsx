import { Suspense, type ReactNode } from 'react';
import PanelShell from '@/features/auth/components/PanelShell';
export default function PanelLayout({ children }: {children: ReactNode}) {
  return <Suspense fallback={<p role="status" className="session-loading">Carregando painel…</p>}><PanelShell>{children}</PanelShell></Suspense>;
}
