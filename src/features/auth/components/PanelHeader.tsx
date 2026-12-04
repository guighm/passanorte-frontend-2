"use client";
import type { Operator } from '@/features/auth/types';
import { roleLabel } from '@/features/auth/guards';
import LogoutButton from './LogoutButton';
import ThemeToggle from '@/shared/components/ThemeToggle';
import { Menu } from 'lucide-react';
export default function PanelHeader({ operator, onMenu }: {operator: Operator; onMenu: () => void}) {
  return <header className="panel-header">
    <button className="quiet-button mobile-menu" aria-label="Abrir navegação" onClick={onMenu}><Menu size={22} /></button>
    <div className="header-identity"><strong>{operator.name} {operator.surname}</strong><span>{roleLabel(operator.role)}</span></div>
    <div className="header-actions"><ThemeToggle /><LogoutButton /></div>
  </header>;
}
