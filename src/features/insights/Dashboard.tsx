"use client";
import dynamic from 'next/dynamic';
import { useState,type ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import Button from '@/shared/components/Button';
import { publicConfig } from '@/shared/lib/config';
import { AdminOnly,Field,Feedback } from '@/features/panel-management/components';
import { Select } from '@/features/catalog/components';
import { useCategories,useSpots } from '@/features/catalog/api';
import { displayDate } from '@/features/catalog/time';
import { useInsight } from './api';
import { accessesSchema,countriesSchema,heatmapSchema,interestsSchema,rankingSchema,summarySchema,periods,periodFilter,number,percent,type Period,type PeriodFilter } from './model';

const Heatmap=dynamic(()=>import('./Heatmap'),{ssr:false,loading:()=> <p role="status">Carregando mapa…</p>});
function Widget<T>({title,query,children}:{title:string;query:UseQueryResult<T>;children:(data:T)=>ReactNode}){
  return <section className="insights-widget" aria-label={title} aria-busy={query.isFetching}>
    <h2>{title}</h2>
    {query.isPending?<p role="status">Carregando indicadores…</p>:query.isError?<div><p role="alert">Não foi possível consultar este indicador.</p><Button variant="secondary" onClick={()=>void query.refetch()}>Tentar novamente</Button></div>:<>
      <p className="text-caption text-foreground-muted">{query.isFetching?'Consultando…':'Consultado em '+displayDate(new Date(query.dataUpdatedAt).toISOString(),publicConfig.timezone)}</p>{children(query.data)}
    </>}
  </section>;
}
function Rows({items,label,value}:{items:{id:string;name:string;count:number;share?:number}[];label:string;value:string}){
  return items.length?<div className="insights-table-scroll"><table className="insights-table"><thead><tr><th scope="col">{label}</th><th scope="col">{value}</th>{items[0].share!==undefined&&<th scope="col">Participação</th>}</tr></thead>
    <tbody>{items.map(item=><tr key={item.id}><th scope="row">{item.name}{item.share!==undefined&&<span className="insights-bar" aria-hidden><span style={{width:`${item.share*100}%`}}/></span>}</th><td>{number(item.count)}</td>{item.share!==undefined&&<td>{percent(item.share)}</td>}</tr>)}</tbody></table></div>:<p>Nenhum registro neste período.</p>;
}
function DashboardContent(){
  const [period,setPeriod]=useState<Period>('month'),[start,setStart]=useState(''),[end,setEnd]=useState(''),[error,setError]=useState('');
  const [filter,setFilter]=useState<PeriodFilter>({period:'month'});
  const summary=useInsight('/dashboard/summary',summarySchema,filter),accesses=useInsight('/accesses',accessesSchema,filter),ranking=useInsight('/rankings/tourist-spots',rankingSchema,filter),heatmap=useInsight('/heatmap',heatmapSchema,filter),countries=useInsight('/distributions/country-of-origin',countriesSchema,filter),interests=useInsight('/distributions/interests',interestsSchema,filter);
  const spots=useSpots(),categories=useCategories();
  const queries=[summary,accesses,ranking,heatmap,countries,interests];
  return <div className="page-stack">
    <form className="notice-card form-stack" onSubmit={event=>{event.preventDefault();try{setFilter(periodFilter(period,start,end,publicConfig.timezone));setError('');}catch(cause){setError(cause instanceof Error?cause.message:'Confira o período.');}}}>
      <div className="insights-filters"><Select label="Período" value={period} onChange={event=>setPeriod(event.target.value as Period)}>{Object.entries(periods).map(([id,label])=><option key={id} value={id}>{label}</option>)}</Select>
        {period==='custom'&&<><Field label="Data inicial" name="from" type="date" required value={start} onChange={event=>setStart(event.target.value)}/><Field label="Data final (inclusive)" name="to" type="date" required value={end} onChange={event=>setEnd(event.target.value)}/></>}
        <Button type="submit">Aplicar período</Button><Button variant="secondary" disabled={queries.some(query=>query.isFetching)} onClick={()=>{for(const query of [...queries,spots,categories])void query.refetch();}}>Atualizar indicadores</Button>
      </div><Feedback message={error}/>
      <p className="text-caption text-foreground-muted">Período aplicado: {periods[filter.period]}{filter.period==='custom'&&` · de ${displayDate(filter.from!,publicConfig.timezone)} até ${displayDate(filter.to!,publicConfig.timezone)} (fim exclusivo)`}. Fuso: {publicConfig.timezone}. Os indicadores podem refletir alterações em momentos diferentes.</p>
    </form>
    <Widget title="Resumo do período" query={summary}>{data=><><p className="text-caption text-foreground-muted">De {displayDate(data.from,publicConfig.timezone)} até {displayDate(data.to,publicConfig.timezone)} (fim exclusivo).</p><dl className="insights-metrics">{([
      ['Turistas cadastrados',data.registered_tourists],['Logins de turistas',data.tourist_logins],['Visitas validadas',data.validated_visits],['Guaranás emitidos',data.guarana_credited],['Guaranás gastos',data.guarana_spent],
    ] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{number(value)}</dd></div>)}</dl></>}</Widget>
    <div className="insights-grid">
      <Widget title="Acessos de turistas" query={accesses}>{data=><><p className="insights-total">{number(data.total)} <span>logins</span></p><p className="text-caption text-foreground-muted">Total agregado; não representa visitantes únicos ou visualizações de páginas.</p>{data.by_period.length?<ul className="insights-accesses">{data.by_period.map((item,index)=><li key={index}>{displayDate(item.start,publicConfig.timezone)} — {displayDate(item.end,publicConfig.timezone)} (fim exclusivo): <strong>{number(item.tourist_logins)} logins</strong></li>)}</ul>:<p>Nenhum registro neste período.</p>}</>}</Widget>
      <Widget title="Pontos mais visitados" query={ranking}>{data=><>{spots.isError&&<p className="text-caption">Nomes indisponíveis. Os registros são identificados pelo ID.</p>}<Rows label="Ponto turístico" value="Visitas" items={data.items.map((item,index)=>({id:item.tourist_spot_id,name:`${index+1}. ${spots.data?.find(spot=>spot.id===item.tourist_spot_id)?.name??'Ponto '+item.tourist_spot_id}`,count:item.visit_count}))}/></>}</Widget>
      <Widget title="Países de origem" query={countries}>{data=><><p>{number(data.tourists)} turistas com visita · {number(data.total)} países</p><Rows label="País" value="Turistas" items={data.items.map(item=>({id:item.country_of_origin,name:item.country_of_origin,count:item.count,share:item.share}))}/><p className="text-caption text-foreground-muted">Participação entre turistas distintos com visita, conforme o perfil vigente.</p></>}</Widget>
      <Widget title="Interesses dos turistas" query={interests}>{data=><><p>{number(data.tourists)} turistas com visita · {number(data.total)} interesses</p>{categories.isError&&<p className="text-caption">Nomes de categorias indisponíveis. Os IDs foram preservados.</p>}<Rows label="Interesse" value="Turistas" items={data.items.map(item=>({id:item.interest,name:categories.data?.find(category=>category.id===item.interest)?.name??'Categoria '+item.interest,count:item.count,share:item.share}))}/><p className="text-caption text-foreground-muted">Seleção múltipla: os percentuais usam turistas distintos com visita e podem somar mais de 100%.</p></>}</Widget>
    </div>
    <Widget title="Mapa de calor de visitas" query={heatmap}>{data=><><p>{number(data.total)} pontos turísticos. O tamanho dos círculos indica a participação nas visitas.</p><p className="text-caption text-foreground-muted">Localização dos pontos cadastrados; não representa a posição dos turistas.</p>{data.items.length>0&&<Heatmap data={{...data,items:data.items.filter(item=>item.visit_count>0)}}/>}<Rows label="Ponto turístico" value="Visitas" items={data.items.map(item=>({id:item.tourist_spot_id,name:item.name,count:item.visit_count,share:item.weight}))}/><p className="text-caption text-foreground-muted">{data.attribution} · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p></>}</Widget>
  </div>;
}
export default function InsightsDashboard(){return <AdminOnly><DashboardContent/></AdminOnly>;}
