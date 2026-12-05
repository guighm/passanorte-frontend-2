"use client";
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/components/SessionProvider';
import { getSession } from '@/features/auth/session';
import { AuthorizationDeniedError } from '@/features/auth/api/errors';
import { requireAdmin } from '@/features/panel-management/api';
import { parseEntity } from '@/features/panel-management/model';
import { apiFetch,apiJson } from '@/shared/lib/http';
import { couponSchema,parseCoupons,validationSchema,normalizeCode,codeError } from '@/features/coupons/model';
export async function fetchCoupons(signal?:AbortSignal){requireAdmin();return parseCoupons((await apiJson('/admin/coupons',{signal})).data);}
export async function fetchCoupon(id:string,signal?:AbortSignal){requireAdmin();return parseEntity(couponSchema,(await apiJson('/coupons/'+encodeURIComponent(id),{signal})).data);}
export function useCoupons(){const session=useSession();return useQuery({queryKey:['coupons','list',session?.operator.id],queryFn:({signal})=>fetchCoupons(signal),enabled:session?.operator.role==='admin',staleTime:0,refetchOnMount:'always'});}
export function useCoupon(id?:string){const session=useSession();return useQuery({queryKey:['coupons','detail',session?.operator.id,id],queryFn:({signal})=>fetchCoupon(id!,signal),enabled:!!id&&session?.operator.role==='admin',staleTime:0,refetchOnMount:'always'});}
export async function saveCoupon(body:Record<string,unknown>,id?:string){requireAdmin();return parseEntity(couponSchema,(await apiJson(id?'/coupons/'+encodeURIComponent(id):'/coupons',{method:id?'PATCH':'POST',body:JSON.stringify(body)})).data);}
export async function deactivateCoupon(id:string){requireAdmin();await apiFetch('/coupons/'+encodeURIComponent(id),{method:'DELETE'});}
export const useRefreshCoupons=()=>{const client=useQueryClient();return ()=>client.invalidateQueries({queryKey:['coupons']});};
export async function validateCode(code:string){
  const operator=getSession()?.operator;
  if(!operator||!['admin','supplier'].includes(operator.role)||(operator.role==='supplier'&&!operator.partner_id))throw new AuthorizationDeniedError();
  const error=codeError(code);if(error)throw new Error(error);
  return parseEntity(validationSchema,(await apiJson('/coupon-validations',{method:'POST',body:JSON.stringify({code:normalizeCode(code)})})).data);
}
