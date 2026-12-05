"use client";
import Link from 'next/link';
import { useState } from 'react';
import Button from '@/shared/components/Button';
import { AdminOnly,Field,QueryState,StatusBadge } from '@/features/panel-management/components';
import { Select } from '@/features/catalog/components';
import { useCoupons } from '@/features/coupons/api';
export default function CouponDirectory(){return <AdminOnly><Directory/></AdminOnly>;}
function Directory(){
  const query=useCoupons();const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[partner,setPartner]=useState('all'),[page,setPage]=useState(0);
  const all=query.data??[],term=search.trim().toLocaleLowerCase('pt-BR');
  const partners=[...new Map(all.map(c=>[c.partner_id,c.partner_name])).entries()];
  const filtered=all.filter(c=>(!term||`${c.title} ${c.partner_name} ${c.partner_cnpj}`.toLocaleLowerCase('pt-BR').includes(term))&&(partner==='all'||c.partner_id===partner)&&(status==='all'||(status==='empty'?c.availability===0:c.is_active===(status==='active')))).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')||a.id.localeCompare(b.id));
  const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
  return <section className="page-stack"><div className="page-heading"><div><p className="eyebrow text-primary">BENEFÍCIOS DO DESTINO</p><h1>Cupons</h1><p className="text-foreground-muted">Ofertas, condições e estoque disponível para novos resgates.</p></div><Link href="/admin/cupons/novo" className="solar-link">Novo cupom</Link></div>
    {query.isPending?<QueryState loading/>:query.isError?<QueryState error={query.error} onRetry={()=>void query.refetch()}/>:<>
      <div className="management-summary"><strong>{all.length} cupons cadastrados</strong><span>{all.filter(c=>c.is_active).length} ativos · {all.filter(c=>!c.is_active).length} inativos</span></div>
      <div className="catalog-toolbar coupon-toolbar"><Field name="search" label="Buscar cupons" type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}} placeholder="Título, parceiro ou CNPJ"/><Select label="Situação" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">Todas</option><option value="active">Ativos</option><option value="inactive">Inativos</option><option value="empty">Esgotados</option></Select><Select label="Parceiro" value={partner} onChange={e=>{setPartner(e.target.value);setPage(0);}}><option value="all">Todos</option>{partners.map(([id,name])=><option key={id} value={id}>{name}</option>)}</Select><Button variant="secondary" disabled={query.isFetching} onClick={()=>void query.refetch()}>Atualizar lista</Button></div>
      {!filtered.length?<div className="empty-module"><h2>{all.length?'Nenhum resultado encontrado':'Nenhum cupom cadastrado'}</h2><p>{all.length?'Ajuste a busca ou os filtros.':'Cadastre uma oferta vinculada a um parceiro ativo.'}</p></div>:<>
        <div className="catalog-records">{filtered.slice(current*10,current*10+10).map(c=><article key={c.id} className="catalog-record"><div><Link href={'/admin/cupons/'+encodeURIComponent(c.id)} className="management-record-link">{c.title}</Link><p>{c.partner_name} · {c.cost} guaranás</p><p>Estoque restante: {c.availability}{c.availability===0?' · Esgotado':''}</p></div><StatusBadge active={c.is_active}/><Link href={'/admin/cupons/'+encodeURIComponent(c.id)} className="quiet-button">Editar</Link></article>)}</div>
        <div className="management-pagination"><span>{filtered.length} resultados · Página {current+1} de {Math.ceil(filtered.length/10)}</span><div><Button variant="secondary" disabled={!current} onClick={()=>setPage(current-1)}>Anterior</Button><Button variant="secondary" disabled={(current+1)*10>=filtered.length} onClick={()=>setPage(current+1)}>Próxima</Button></div></div>
      </>}
    </>}
  </section>;
}
