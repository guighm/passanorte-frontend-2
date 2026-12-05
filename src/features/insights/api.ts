"use client";
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '@/features/auth/components/SessionProvider';
import { requireAdmin } from '@/features/panel-management/api';
import { parseEntity } from '@/features/panel-management/model';
import { apiJson } from '@/shared/lib/http';
import { periodQuery,type PeriodFilter } from './model';

export function useInsight<T>(path:string,schema:z.ZodType<T>,filter:PeriodFilter){
  const session=useSession();
  return useQuery({queryKey:['insights',session?.operator.id,path,periodQuery(filter)],
    enabled:session?.operator.role==='admin',retry:false,staleTime:0,
    queryFn:async({signal})=>{requireAdmin();return parseEntity(schema,(await apiJson(path+'?'+periodQuery(filter),{signal})).data);}});
}
