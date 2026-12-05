import { z } from 'zod';
import { parseEntity, type FieldErrors } from '@/features/panel-management/model';
import { zonedISO } from '@/features/catalog/time';

export const categorySchema = z.object({id:z.string().min(1),name:z.string()});
export const statusSchema = z.enum(['open','temporarily_closed','permanently_closed']);
export const scheduleSchema = z.object({day_of_week:z.number().int().min(0).max(6),opens_at:z.string(),closes_at:z.string(),all_day:z.boolean().optional()});
const date = z.string().refine(value=>Number.isFinite(Date.parse(value)) && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value));
export const eventSchema = z.object({id:z.string().min(1),tourist_spot_id:z.string().min(1),title:z.string(),description:z.string(),starts_at:date,occurs_at:date.optional(),ends_at:date.nullable(),ticket_price:z.number().min(0)});
export const spotSchema = z.object({id:z.string().min(1),name:z.string(),description:z.string(),latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),status:statusSchema,address:z.string().nullable(),image_url:z.string().nullable(),duration_minutes:z.number().nullable(),maps_url:z.string().nullable(),categories:z.array(categorySchema),tolerance_radius_m:z.number(),schedule:z.array(scheduleSchema),events:z.array(eventSchema),timezone:z.string()});
export const routeSchema = z.object({id:z.string().min(1),name:z.string(),description:z.string().nullable(),points:z.array(z.string()),category_ids:z.array(z.string()),reward_amount:z.number().int().min(0),is_active:z.boolean()});
export type Category = z.infer<typeof categorySchema>;
export type ScheduleWindow = z.infer<typeof scheduleSchema>;
export type Spot = z.infer<typeof spotSchema>;
export type CatalogEvent = z.infer<typeof eventSchema>;
export type TouristRoute = z.infer<typeof routeSchema>;
export type CatalogKind = 'spots'|'events'|'routes';
export const statusLabels: Record<Spot['status'],string> = {open:'Aberto',temporarily_closed:'Fechado temporariamente',permanently_closed:'Fechado permanentemente'};
export const catalogPaths = {spots:'/admin/pontos',events:'/admin/eventos',routes:'/admin/rotas'};
export const parseList = <T>(schema:z.ZodType<T>,value:unknown) => parseEntity(z.object({items:z.array(schema)}),value).items;
export type SpotInput = {name:string;description:string;address:string;latitude:string;longitude:string;image_url:string;duration_minutes:string;tolerance_radius_m:string;category_ids:string[]};
export const emptySpot: SpotInput = {name:'',description:'',address:'',latitude:'',longitude:'',image_url:'',duration_minutes:'',tolerance_radius_m:'',category_ids:[]};
export function spotInput(spot:Spot):SpotInput {
  return {name:spot.name,description:spot.description,address:spot.address??'',latitude:String(spot.latitude),longitude:String(spot.longitude),image_url:spot.image_url??'',duration_minutes:spot.duration_minutes===null?'':String(spot.duration_minutes),tolerance_radius_m:String(spot.tolerance_radius_m),category_ids:spot.categories.map(c=>c.id)};
}
export function spotPayload(value:SpotInput):Record<string,unknown> {
  return {name:value.name.trim(),description:value.description.trim(),address:value.address.trim(),latitude:Number(value.latitude),longitude:Number(value.longitude),category_ids:value.category_ids,
    ...(value.image_url.trim()?{image_url:value.image_url.trim()}:{}),...(value.duration_minutes?{duration_minutes:Number(value.duration_minutes)}:{}),...(value.tolerance_radius_m?{tolerance_radius_m:Number(value.tolerance_radius_m)}:{})};
}
function textError(errors:FieldErrors,key:string,value:string,max:number) { if(!value.trim()||[...value.trim()].length>max)errors[key]=`Informe de 1 a ${max} caracteres.`; }
function validIds(ids:string[],min:number) { return ids.length>=min&&ids.length<=100&&new Set(ids).size===ids.length&&ids.every(id=>id.length>=1&&id.length<=36); }
export function validateSpot(value:SpotInput,categories:Category[],original?:Spot):FieldErrors {
  const errors:FieldErrors={};
  textError(errors,'name',value.name,255);textError(errors,'description',value.description,2000);textError(errors,'address',value.address,500);
  for(const [key,max] of [['latitude',90],['longitude',180]] as const)if(!value[key].trim()||!Number.isFinite(Number(value[key]))||Math.abs(Number(value[key]))>max)errors[key]=`Informe uma coordenada entre −${max} e ${max}.`;
  const unchanged=original&&JSON.stringify(value.category_ids)===JSON.stringify(original.categories.map(c=>c.id));
  if(!validIds(value.category_ids,1)||(!unchanged&&value.category_ids.some(id=>!categories.some(c=>c.id===id))))errors.category_ids='Selecione de 1 a 100 categorias ativas, sem repetição.';
  if(value.image_url.trim())try{if(!['http:','https:'].includes(new URL(value.image_url.trim()).protocol))throw Error();}catch{errors.image_url='Informe uma URL HTTP ou HTTPS válida.';}
  for(const key of ['duration_minutes','tolerance_radius_m'] as const)if(value[key]&&(!Number.isSafeInteger(Number(value[key]))||Number(value[key])<1))errors[key]='Informe um número inteiro positivo.';
  if(original?.image_url&&!value.image_url.trim())errors.image_url='A API não permite limpar a imagem. Informe uma URL para substituí-la.';
  if(original?.duration_minutes!==null&&original?.duration_minutes!==undefined&&!value.duration_minutes)errors.duration_minutes='A API não permite limpar a duração. Informe um novo valor.';
  return errors;
}
export function validateSchedule(schedule:ScheduleWindow[]):string|undefined {
  if(schedule.length>168)return 'Use no máximo 168 intervalos.';
  const intervals=new Map<number,{start:number;end:number}[]>();
  for(const entry of schedule){
    if(!Number.isInteger(entry.day_of_week)||entry.day_of_week<0||entry.day_of_week>6)return 'Selecione um dia válido.';
    const opens=entry.all_day?'00:00':entry.opens_at, closes=entry.all_day?'24:00':entry.closes_at;
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(opens)||!/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(closes))return 'Use HH:MM; somente o fechamento aceita 24:00.';
    const minute=(time:string)=>Number(time.slice(0,2))*60+Number(time.slice(3));const start=minute(opens),end=minute(closes);
    if(end<=start)return 'O fechamento deve ocorrer após a abertura. Divida horários que cruzam meia-noite em dois dias.';
    const day=intervals.get(entry.day_of_week)??[];
    if(day.some(item=>start<item.end&&end>item.start))return 'Os intervalos de um mesmo dia não podem se sobrepor.';
    day.push({start,end});intervals.set(entry.day_of_week,day);
  }
}
export const normalizeSchedule=(schedule:ScheduleWindow[])=>schedule.map(entry=>({...entry,...(entry.all_day?{opens_at:'00:00',closes_at:'24:00'}:{})}));
export function changedFields(value:Record<string,unknown>,baseline?:Record<string,unknown>) {
  return baseline?Object.fromEntries(Object.entries(value).filter(([key,item])=>JSON.stringify(item)!==JSON.stringify(baseline[key]))):value;
}
export type EventInput={title:string;description:string;tourist_spot_id:string;starts_at:string;ends_at:string;ticket_price:string};
export function eventPayload(value:EventInput,timezone:string,editing:boolean):Record<string,unknown> {
  return {title:value.title.trim(),description:value.description.trim(),starts_at:zonedISO(value.starts_at,timezone),ends_at:value.ends_at?zonedISO(value.ends_at,timezone):null,ticket_price:Number(value.ticket_price),...(!editing?{tourist_spot_id:value.tourist_spot_id}:{})};
}
export function validateEvent(value:EventInput,timezone:string,spots:Spot[],editing:boolean):FieldErrors {
  const errors:FieldErrors={};textError(errors,'title',value.title,255);textError(errors,'description',value.description,2000);
  if(!editing&&!spots.some(spot=>spot.id===value.tourist_spot_id&&spot.status!=='permanently_closed'))errors.tourist_spot_id='Selecione um ponto disponível.';
  let start='',end='';
  try{start=zonedISO(value.starts_at,timezone);}catch(e){errors.starts_at=(e as Error).message;}
  if(value.ends_at)try{end=zonedISO(value.ends_at,timezone);}catch(e){errors.ends_at=(e as Error).message;}
  if(start&&end&&Date.parse(end)<=Date.parse(start))errors.ends_at='O fim deve ser posterior ao início.';
  if(!value.ticket_price.trim()||!Number.isFinite(Number(value.ticket_price))||Number(value.ticket_price)<0)errors.ticket_price='Informe um preço maior ou igual a zero.';
  return errors;
}
export type RouteInput={name:string;description:string;points:string[];category_ids:string[];reward_amount:string;is_active:boolean};
export function validateRoute(value:RouteInput,spots:Spot[],categories:Category[]):FieldErrors {
  const errors:FieldErrors={};textError(errors,'name',value.name,255);
  if(!validIds(value.points,2)||value.points.some(id=>!spots.some(spot=>spot.id===id&&spot.status!=='permanently_closed')))errors.points='Escolha de 2 a 100 pontos distintos e disponíveis. Remova ou substitua pontos indisponíveis.';
  if(!validIds(value.category_ids,1)||value.category_ids.some(id=>!categories.some(c=>c.id===id)))errors.category_ids='Escolha de 1 a 100 categorias ativas, sem repetição.';
  const reward=Number(value.reward_amount);if(!value.reward_amount.trim()||!Number.isInteger(reward)||reward<0||reward>2147483647)errors.reward_amount='Informe um inteiro de 0 a 2147483647.';
  return errors;
}
export const routePayload=(value:RouteInput):Record<string,unknown>=>({name:value.name.trim(),description:value.description.trim()||null,points:value.points,category_ids:value.category_ids,reward_amount:Number(value.reward_amount),is_active:value.is_active});
