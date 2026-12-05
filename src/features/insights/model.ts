import { z } from 'zod';
import { zonedISO } from '@/features/catalog/time';

export const periods = {day:'Hoje',week:'Esta semana',month:'Este mês',year:'Este ano',all:'Todo o período',custom:'Personalizado'};
export type Period = keyof typeof periods;
export type PeriodFilter = {period:Period;from?:string;to?:string};
export function periodFilter(period:Period,start:string,end:string,timezone:string):PeriodFilter {
  if(period!=='custom')return {period};
  const from=zonedISO(start+'T00:00',timezone);
  zonedISO(end+'T00:00',timezone);
  if(start>end)throw new Error('A data final deve ser igual ou posterior à inicial.');
  const next=new Date(end+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);
  const to=zonedISO(next.toISOString().slice(0,10)+'T00:00',timezone);
  return {period,from,to};
}
export function periodQuery(filter:PeriodFilter){
  const query=new URLSearchParams({period:filter.period});
  if(filter.period==='custom'){query.set('from',filter.from!);query.set('to',filter.to!);}
  return query.toString();
}
const count=z.number().int().nonnegative();
const share=z.number().min(0).max(1);
const date=z.iso.datetime({offset:true});
export const summarySchema=z.object({from:date,to:date,registered_tourists:count,tourist_logins:count,validated_visits:count,guarana_credited:count,guarana_spent:count});
export const accessesSchema=z.object({total:count,by_period:z.array(z.object({start:date,end:date,count,tourist_logins:count}))});
export const rankingSchema=z.object({items:z.array(z.object({tourist_spot_id:z.string().min(1),visit_count:count}))});
export const heatmapSchema=z.object({items:z.array(z.object({tourist_spot_id:z.string().min(1),name:z.string(),lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180),visit_count:count,weight:share})),total:count,map_provider:z.string(),attribution:z.string()});
export const countriesSchema=z.object({items:z.array(z.object({country_of_origin:z.string(),count,share})),total:count,tourists:count});
export const interestsSchema=z.object({items:z.array(z.object({interest:z.string(),count,share})),total:count,tourists:count,multiple_selection:z.literal(true)});
export type Heatmap=z.infer<typeof heatmapSchema>;
export const number=(value:number)=>value.toLocaleString('pt-BR');
export const percent=(value:number)=>value.toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1});
