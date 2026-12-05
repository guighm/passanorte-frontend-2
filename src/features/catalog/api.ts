"use client";
import { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth/components/SessionProvider';
import { requireAdmin } from '@/features/panel-management/api';
import { parseEntity } from '@/features/panel-management/model';
import { apiFetch, apiJson } from '@/shared/lib/http';
import { categorySchema,eventSchema,spotSchema,routeSchema,statusSchema,scheduleSchema,parseList,type CatalogKind,type ScheduleWindow,type Spot } from '@/features/catalog/model';

export const readPaths={spots:'/admin/tourist-spots',events:'/admin/events',routes:'/admin/routes'};
const writePaths={spots:'/tourist-spots',events:'/events',routes:'/routes'};
async function list<T>(path:string,schema:z.ZodType<T>,signal?:AbortSignal){requireAdmin();return parseList(schema,(await apiJson(path,{signal})).data);}
export const fetchSpots=(signal?:AbortSignal)=>list(readPaths.spots,spotSchema,signal);
export const fetchEvents=(signal?:AbortSignal)=>list(readPaths.events,eventSchema,signal);
export const fetchRoutes=(signal?:AbortSignal)=>list(readPaths.routes,routeSchema,signal);
export async function fetchSpot(id:string,signal?:AbortSignal){requireAdmin();return parseEntity(spotSchema,(await apiJson(readPaths.spots+'/'+encodeURIComponent(id),{signal})).data);}
function useList<T>(name:string,query:(signal?:AbortSignal)=>Promise<T>,enabled=true){
  const session=useSession();
  return useQuery({queryKey:['catalog',name,session?.operator.id],queryFn:({signal})=>query(signal),enabled:enabled&&session?.operator.role==='admin',staleTime:0,refetchOnMount:'always'});
}
export const useSpots=(enabled=true)=>useList('spots',fetchSpots,enabled);
export const useEvents=(enabled=true)=>useList('events',fetchEvents,enabled);
export const useRoutes=(enabled=true)=>useList('routes',fetchRoutes,enabled);
export const useCategories=()=>useList('categories',(signal)=>list('/categories',categorySchema,signal));
export function useSpot(id?:string){
  const session=useSession();
  return useQuery({queryKey:['catalog','spot',session?.operator.id,id],queryFn:({signal})=>fetchSpot(id!,signal),enabled:!!id&&session?.operator.role==='admin',staleTime:0,refetchOnMount:'always'});
}
async function write(kind:CatalogKind,body:Record<string,unknown>,id?:string){
  requireAdmin();return (await apiJson(writePaths[kind]+(id?'/'+encodeURIComponent(id):''),{method:id?'PATCH':'POST',body:JSON.stringify(body)})).data;
}
export const saveSpot=async(body:Record<string,unknown>,id?:string)=>parseEntity(z.object({id:z.string().min(1),name:z.string(),status:statusSchema}),await write('spots',body,id));
export const saveEvent=async(body:Record<string,unknown>,id?:string)=>parseEntity(eventSchema,await write('events',body,id));
export const saveRoute=async(body:Record<string,unknown>,id?:string)=>parseEntity(routeSchema,await write('routes',body,id));
export async function saveSchedule(id:string,schedule:ScheduleWindow[]){
  requireAdmin();return parseEntity(z.object({id:z.string(),schedule:z.array(scheduleSchema)}),(await apiJson('/tourist-spots/'+encodeURIComponent(id)+'/schedule',{method:'PUT',body:JSON.stringify({schedule})})).data);
}
export async function saveSpotStatus(id:string,status:Spot['status']){
  requireAdmin();return parseEntity(z.object({id:z.string(),status:statusSchema}),(await apiJson('/tourist-spots/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:JSON.stringify({status})})).data);
}
export async function removeRecord(kind:CatalogKind,id:string){requireAdmin();await apiFetch(writePaths[kind]+'/'+encodeURIComponent(id),{method:'DELETE'});}
export function useRefreshCatalog(){const client=useQueryClient();return ()=>client.invalidateQueries({queryKey:['catalog']});}
