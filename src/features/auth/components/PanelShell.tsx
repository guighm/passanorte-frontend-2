"use client";
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useSession } from './SessionProvider';
import { homePathForRole, NAV_ITEMS, roleCanAccess } from '@/features/auth/guards';
import PanelSidebar from './PanelSidebar';
import PanelHeader from './PanelHeader';
export default function PanelShell({ children }: { children: ReactNode }) {
  const session = useSession(); const path = usePathname(); const router = useRouter();
  const drawer = useRef<HTMLDialogElement>(null); const [compact, setCompact] = useState(false);
  const allowed = !!session && roleCanAccess(path, session.operator.role);
  useEffect(() => {
    if (!session) router.replace('/login?next=' + encodeURIComponent(path));
    else if (!allowed) router.replace('/acesso-negado');
    else if (path === '/') router.replace(homePathForRole(session.operator.role));
  }, [session, allowed, path, router]);
  if (!session || !allowed || path === '/') return <main className="session-loading" role="status">Preparando seu espaço…</main>;
  const items = NAV_ITEMS.filter(item => roleCanAccess(item.href, session.operator.role));
  return <div className={compact ? 'panel-layout is-compact' : 'panel-layout'}>
    <a className="skip-link" href="#main-content">Ir para o conteúdo</a>
    <aside className="desktop-sidebar"><PanelSidebar items={items} compact={compact} />
      <button className="collapse-nav quiet-button" aria-label={compact ? 'Expandir navegação' : 'Recolher navegação'} onClick={() => setCompact(!compact)}>{compact ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}</button>
    </aside>
    <dialog ref={drawer} className="mobile-drawer" aria-label="Menu do painel">
      <button className="drawer-close quiet-button" aria-label="Fechar navegação" onClick={() => drawer.current?.close()}><X size={24} /></button>
      <PanelSidebar items={items} onNavigate={() => drawer.current?.close()} />
    </dialog>
    <div className="panel-body"><PanelHeader operator={session.operator} onMenu={() => drawer.current?.showModal()} />
      <main id="main-content" tabIndex={-1} className="panel-content">{children}</main>
    </div>
  </div>;
}
