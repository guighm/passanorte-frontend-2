import { z } from 'zod';
import { ApiRequestError,AuthorizationDeniedError,SessionEndedError } from '@/features/auth/api/errors';
const count=z.number().int().nonnegative();
export const statusSchema=z.object({provider:z.string().min(1),deliveries:z.record(z.string(),count)});
export const lettersSchema=z.object({items:z.array(z.object({id:z.string().min(1),notification_id:z.string().min(1),attempts:count,last_error:z.string().nullable()}))});
export const retrySchema=z.object({id:z.string().min(1),status:z.literal('pending')});
export type DeadLetter=z.infer<typeof lettersSchema>['items'][number];
export const deliveryLabels:Record<string,string>={pending:'Pendentes',sent:'Aceitas pelo provedor',dead:'Falhas esgotadas'};
export function counters(deliveries:Record<string,number>){return Object.entries({...{pending:0,sent:0,dead:0},...deliveries}).map(([status,count])=>({status,label:deliveryLabels[status]??status,count}));}
export function parseLimit(value:string){if(!/^\d+$/.test(value)||Number(value)<1||Number(value)>500)throw new Error('Informe um limite inteiro entre 1 e 500.');return Number(value);}
export function pushFailure(error:unknown,mutation=false):{message:string;uncertain:boolean;refresh:boolean}{
  if(error instanceof AuthorizationDeniedError||error instanceof ApiRequestError&&error.status===403)return {message:'Acesso negado à operação de notificações.',uncertain:false,refresh:false};
  if(error instanceof SessionEndedError)return {message:'Sua sessão foi encerrada. Entre novamente.',uncertain:mutation,refresh:false};
  if(error instanceof ApiRequestError){
    if(error.status===409&&error.errorCode==='not_dead_letter')return {message:'Esta entrega não está mais na fila de falhas. Outro operador ou processo pode ter alterado seu estado. Consulte a lista atualizada.',uncertain:false,refresh:true};
    if(error.status===404)return {message:'Entrega não encontrada. Consulte a lista atualizada.',uncertain:false,refresh:true};
    if(error.status===429)return {message:'Limite de solicitações atingido. Aguarde antes de tentar novamente.',uncertain:false,refresh:false};
    if(error.status===400||error.status===422)return {message:'Não foi possível processar a solicitação. Atualize a fila e confira a entrega.',uncertain:false,refresh:true};
  }
  return {message:mutation?'Não foi possível confirmar o reprocessamento. O resultado é desconhecido; consulte a fila e confirme com a administração antes de repetir esta entrega.':'Não foi possível consultar as notificações. Tente novamente.',uncertain:mutation,refresh:false};
}
