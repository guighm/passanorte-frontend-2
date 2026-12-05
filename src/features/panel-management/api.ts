"use client";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/components/SessionProvider';
import { apiJson, apiFetch } from '@/shared/lib/http';
import { getSession, parseOperator, updateOperator } from '@/features/auth/session';
import { AuthorizationDeniedError } from '@/features/auth/api/errors';
import { parseEntity, parsePartners, parseUsers, partnerSchema, panelUserSchema } from './model';

export function requireAdmin() {
  if (getSession()?.operator.role !== 'admin') throw new AuthorizationDeniedError();
}
export async function fetchPartners(signal?: AbortSignal) {
  requireAdmin(); return parsePartners((await apiJson('/partners', {signal})).data);
}
export async function fetchUsers(signal?: AbortSignal) {
  requireAdmin(); return parseUsers((await apiJson('/panel/users', {signal})).data);
}
export function usePartners() {
  const session = useSession();
  return useQuery({queryKey:['partners',session?.operator.id], enabled:session?.operator.role === 'admin',
    queryFn:({signal}) => fetchPartners(signal), staleTime:0, refetchOnMount:'always'});
}
export function useUsers(enabled = true) {
  const session = useSession();
  return useQuery({queryKey:['panel-users',session?.operator.id], enabled:enabled && session?.operator.role === 'admin',
    queryFn:({signal}) => fetchUsers(signal), staleTime:0, refetchOnMount:'always'});
}
export function usePartner(id?: string) {
  const session = useSession();
  return useQuery({queryKey:['partner',session?.operator.id,id], enabled:session?.operator.role === 'admin' && !!id,
    queryFn:async({signal}) => { requireAdmin(); return parseEntity(partnerSchema,(await apiJson('/partners/'+encodeURIComponent(id!),{signal})).data); },
    staleTime:0, refetchOnMount:'always'});
}
export async function savePartner(body: Record<string, unknown>, id?: string) {
  requireAdmin();
  return parseEntity(partnerSchema,(await apiJson(id?'/partners/'+encodeURIComponent(id):'/partners',{method:id?'PATCH':'POST',body:JSON.stringify(body)})).data);
}
export async function saveUser(body: Record<string, unknown>, id?: string) {
  requireAdmin();
  return parseEntity(panelUserSchema,(await apiJson(id?'/panel/users/'+encodeURIComponent(id):'/panel/users',{method:id?'PATCH':'POST',body:JSON.stringify(body)})).data);
}
export async function changeStatus(kind: 'partners' | 'panel-users', id: string, active: boolean) {
  requireAdmin();
  const path = (kind === 'partners' ? '/partners/' : '/panel/users/') + encodeURIComponent(id);
  await apiFetch(path, active ? {method:'PATCH',body:JSON.stringify({is_active:true})} : {method:'DELETE'});
}
export function useRefreshManagement() {
  const client = useQueryClient();
  return async (kind: 'partners' | 'panel-users', id?: string) => {
    if (kind === 'partners') {
      await Promise.all([
        client.invalidateQueries({queryKey:['partners']}),
        client.invalidateQueries({queryKey:['partner']}),
        client.invalidateQueries({queryKey:['panel-users']}),
        client.invalidateQueries({queryKey:['coupons']}),
      ]);
    } else {
      await client.invalidateQueries({queryKey:['panel-users']});
      if (id === getSession()?.operator.id) {
        await client.invalidateQueries({queryKey:['me']});
        const me = parseOperator((await apiJson('/me')).data);
        updateOperator(me);
      }
    }
  };
}
