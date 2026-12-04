import type { Role } from "@/features/auth/types";
export const homePathForRole = (role: Role) => role === 'supplier' ? '/fornecedor/validar-cupom' : '/admin/dashboard';
export const roleLabel = (role: Role) => role === 'supplier' ? 'Fornecedor' : 'Administrador';
export function roleCanAccess(path: string, role: Role): boolean {
  if (path === '/benefits' || path === '/' || path === '/perfil' || path === '/acesso-negado') return true;
  if (role === 'supplier') return path === '/fornecedor/validar-cupom';
  return path === '/admin' || path.startsWith('/admin/');
}
export function safeDestination(raw: string | null | undefined, role: Role): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//') && !/[\\?#%]/.test(raw) && !raw.split('/').includes('..') && roleCanAccess(raw, role) && raw !== '/') return raw;
  return homePathForRole(role);
}
export const NAV_ITEMS = [
  { href: '/admin/dashboard', label: 'Visão geral' },
  { href: '/admin/pontos', label: 'Pontos turísticos' },
  { href: '/admin/eventos', label: 'Eventos' },
  { href: '/admin/rotas', label: 'Rotas' },
  { href: '/admin/parceiros', label: 'Parceiros' },
  { href: '/admin/usuarios', label: 'Usuários do painel' },
  { href: '/admin/cupons', label: 'Cupons' },
  { href: '/admin/validar-cupom', label: 'Validar cupom' },
  { href: '/admin/notificacoes/push', label: 'Notificações' },
  { href: '/fornecedor/validar-cupom', label: 'Validar cupom' },
  { href: '/perfil', label: 'Meu perfil' },
] as const;
