"use client";
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/components/SessionProvider';
import { sessionGeneration } from '@/features/auth/session';
import { ContractViolationError } from '@/features/auth/api/errors';
import { requireAdmin } from '@/features/panel-management/api';
import { parseEntity } from '@/features/panel-management/model';
import { apiJson } from '@/shared/lib/http';
import { statusSchema,lettersSchema,retrySchema,parseLimit,pushFailure } from './model';

export async function fetchPushStatus(signal?:AbortSignal){requireAdmin();return parseEntity(statusSchema,(await apiJson('/admin/push/status',{signal})).data);}
export async function fetchDeadLetters(limit:number,signal?:AbortSignal){requireAdmin();parseLimit(String(limit));return parseEntity(lettersSchema,(await apiJson('/admin/push/dead-letters?'+new URLSearchParams({limit:String(limit)}),{signal})).data).items;}
export function usePushStatus(){const session=useSession();return useQuery({queryKey:['push',session?.operator.id,'status'],enabled:session?.operator.role==='admin',queryFn:({signal})=>fetchPushStatus(signal),retry:false,staleTime:0});}
export function useDeadLetters(limit:number){const session=useSession();return useQuery({queryKey:['push',session?.operator.id,'dead-letters',limit],enabled:session?.operator.role==='admin',queryFn:({signal})=>fetchDeadLetters(limit,signal),retry:false,staleTime:0});}
export function useRefreshPush(){const client=useQueryClient();return ()=>client.invalidateQueries({queryKey:['push']});}
let generation=-1;
let attempts=new Map<string,'pending'|'uncertain'>();
export function retryState(id:string){if(generation!==sessionGeneration()){generation=sessionGeneration();attempts=new Map();}return attempts.get(id);}
export async function retryDelivery(id:string){
  requireAdmin();
  if(retryState(id))throw new Error('Reprocessamento já iniciado ou não confirmado.');
  const current=attempts;current.set(id,'pending');
  try{
    const result=parseEntity(retrySchema,(await apiJson('/admin/push/dead-letters/'+encodeURIComponent(id)+'/retry',{method:'POST'})).data);
    if(result.id!==id)throw new ContractViolationError('Resposta de outra entrega.');
    current.delete(id);return result;
  }catch(error){if(pushFailure(error,true).uncertain)current.set(id,'uncertain');else current.delete(id);throw error;}
}
