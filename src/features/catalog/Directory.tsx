"use client";
import Link from 'next/link';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import Button from '@/shared/components/Button';
import { AdminOnly,Field,QueryState } from '@/features/panel-management/components';
import { Select } from '@/features/catalog/components';
import { useSpots,useEvents,useRoutes,useCategories } from '@/features/catalog/api';
import { catalogPaths,statusLabels,type CatalogKind } from '@/features/catalog/model';
import { displayDate } from '@/features/catalog/time';
import { publicConfig } from '@/shared/lib/config';

const labels={spots:{title:'Pontos turísticos',create:'Novo ponto',description:'Cuide dos lugares que tornam cada visita especial.'},events:{title:'Eventos',create:'Novo evento',description:'Encontros e experiências, incluindo o histórico do destino.'},routes:{title:'Rotas turísticas',create:'Nova rota',description:'Organize percursos e a ordem dos pontos de cada experiência.'}};
export default function CatalogDirectory({kind}:{kind:CatalogKind}){return <AdminOnly><Directory kind={kind}/></AdminOnly>;}
function Directory({kind}:{kind:CatalogKind}){
  const spots=useSpots(),events=useEvents(kind==='events'),routes=useRoutes(kind==='routes'),categories=useCategories();
  const query=kind==='spots'?spots:kind==='events'?events:routes;
  const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[category,setCategory]=useState('all'),[point,setPoint]=useState('all'),[order,setOrder]=useState('asc'),[page,setPage]=useState(0),[now,setNow]=useState(()=>Date.now());
  const rows=kind==='spots'?(spots.data??[]).map(spot=>({id:spot.id,name:spot.name,status:spot.status,label:statusLabels[spot.status],category:spot.categories.map(c=>c.id),point:'',time:0,detail:spot.address??'Endereço não informado'})):
    kind==='events'?(events.data??[]).map(event=>({id:event.id,name:event.title,status:Date.parse(event.ends_at??event.starts_at)<now?'past':'upcoming',label:event.ends_at?(Date.parse(event.ends_at)<now?'Encerrado':'Vigente / futuro'):'Sem fim definido',category:[] as string[],point:event.tourist_spot_id,time:Date.parse(event.starts_at),detail:`${displayDate(event.starts_at,publicConfig.timezone)} · ${spots.data?.find(s=>s.id===event.tourist_spot_id)?.name??event.tourist_spot_id}`})):
    (routes.data??[]).map(route=>({id:route.id,name:route.name,status:route.is_active?'active':'inactive',label:route.is_active?'Ativa':'Inativa',category:route.category_ids,point:'',time:0,detail:`${route.points.length} pontos · ${route.reward_amount} guaranás de recompensa`}));
  const term=search.trim().toLocaleLowerCase('pt-BR');
  const filtered=rows.filter(row=>(!term||(row.name+' '+row.detail).toLocaleLowerCase('pt-BR').includes(term))&&(status==='all'||row.status===status)&&(category==='all'||row.category.includes(category))&&(point==='all'||row.point===point))
    .sort((a,b)=>order==='time'?b.time-a.time:(order==='asc'?1:-1)*(a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id)));
  const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));const meta=labels[kind];const base=catalogPaths[kind];
  return <section className="page-stack"><div className="page-heading"><div><p className="eyebrow text-primary">CATÁLOGO DO DESTINO</p><h1>{meta.title}</h1><p className="text-foreground-muted">{meta.description}</p></div><Link className="solar-link management-create" href={base+(kind==='routes'?'/nova':'/novo')}><Plus size={18} aria-hidden/>{meta.create}</Link></div>
    {query.isPending?<QueryState loading/>:query.isError?<QueryState error={query.error} onRetry={()=>void query.refetch()}/>:<>
      <div className="management-summary"><strong>{rows.length} cadastros</strong><span>{kind==='events'?`Horários em ${publicConfig.timezone}`:'Inclui cadastros inativos ou fechados'}</span></div>
      {(spots.isError||categories.isError)&&<div className="notice-card"><p>Alguns nomes e opções estão indisponíveis. Os IDs recebidos são preservados.</p><Button variant="secondary" onClick={()=>{void spots.refetch();void categories.refetch();}}>Atualizar opções</Button></div>}
      <div className="catalog-toolbar"><Field name="search" label="Buscar no catálogo" type="search" placeholder="Nome ou informação do cadastro" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
        <Select label="Situação" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">Todas</option>{kind==='spots'?Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>):kind==='routes'?<><option value="active">Ativas</option><option value="inactive">Inativas</option></>:<><option value="upcoming">Vigentes / futuras</option><option value="past">Início ou fim no passado</option></>}</Select>
        {kind==='events'?<Select label="Ponto turístico" value={point} onChange={e=>{setPoint(e.target.value);setPage(0);}}><option value="all">Todos</option>{spots.data?.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</Select>:<Select label="Categoria" value={category} onChange={e=>{setCategory(e.target.value);setPage(0);}}><option value="all">Todas</option>{categories.data?.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Select>}
        <Select label="Ordenação" value={order} onChange={e=>{setOrder(e.target.value);setPage(0);}}><option value="asc">Nome A–Z</option><option value="desc">Nome Z–A</option>{kind==='events'&&<option value="time">Início mais recente</option>}</Select>
        <Button variant="secondary" disabled={query.isFetching} onClick={()=>{setNow(Date.now());void query.refetch();}}>Atualizar lista</Button></div>
      {!filtered.length?<div className="empty-module"><h2>{rows.length?'Nenhum resultado encontrado':'Nenhum cadastro disponível'}</h2><p>{rows.length?'Ajuste os filtros para encontrar um cadastro.':'Use o botão acima para criar o primeiro cadastro.'}</p></div>:<>
        <div className="catalog-records">{filtered.slice(current*10,current*10+10).map(row=><article key={row.id} className="catalog-record"><div><Link href={base+'/'+encodeURIComponent(row.id)} className="management-record-link">{row.name}</Link><p>{row.detail}</p></div><span className="management-status">{row.label}</span><Link className="quiet-button" href={base+'/'+encodeURIComponent(row.id)}>Editar</Link></article>)}</div>
        <div className="management-pagination"><span>{filtered.length} resultados · Página {current+1} de {Math.ceil(filtered.length/10)}</span><div><Button variant="secondary" disabled={!current} onClick={()=>setPage(current-1)}>Anterior</Button><Button variant="secondary" disabled={(current+1)*10>=filtered.length} onClick={()=>setPage(current+1)}>Próxima</Button></div></div>
      </>}
    </>}
  </section>;
}
