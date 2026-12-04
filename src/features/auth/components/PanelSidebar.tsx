"use client";
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, MapPin, CalendarDays, Route, Handshake, Users, Ticket, ScanLine, Bell, UserRound } from 'lucide-react';
const icons = [LayoutDashboard, MapPin, CalendarDays, Route, Handshake, Users, Ticket, ScanLine, Bell, ScanLine, UserRound];
import { NAV_ITEMS } from '@/features/auth/guards';
export default function PanelSidebar({ items, onNavigate, compact = false }: {
  items: readonly {href: string; label: string}[]; onNavigate?: () => void; compact?: boolean;
}) {
  const path = usePathname();
  return <div className={compact ? 'sidebar-inner compact' : 'sidebar-inner'}>
    <Link href="/" className="brand" onClick={onNavigate}><Image src="/logo.svg" alt="" width={48} height={48} /><span>PassaNorte</span></Link>
    <p className="eyebrow nav-caption">SEU ESPAÇO DE TRABALHO</p>
    <nav aria-label="Navegação do painel">{items.map(item => {
      const Icon = icons[NAV_ITEMS.findIndex(nav => nav.href === item.href)] ?? UserRound;
      const active = path === item.href || path.startsWith(item.href + '/');
      return <Link key={item.href} href={item.href} onClick={onNavigate} aria-current={active ? 'page' : undefined} title={compact ? item.label : undefined}>
        <Icon size={20} aria-hidden /><span>{item.label}</span>
      </Link>;
    })}</nav>
    <div className="sidebar-footer"><span>Conectando destinos.<br />Valorizando pessoas.</span></div>
  </div>;
}
