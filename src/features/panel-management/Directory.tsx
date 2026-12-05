"use client";
import Link from 'next/link';
import { useId, useState } from 'react';
import { Plus, RefreshCw, Search, Users, Handshake } from 'lucide-react';
import { useSession } from '@/features/auth/components/SessionProvider';
import DataTable, { type DataTableColumnDef } from '@/shared/components/DataTable';
import Button from '@/shared/components/Button';
import { usePartners, useUsers } from './api';
import { AdminOnly, Feedback, QueryState, StatusAction, StatusBadge } from './components';
import type { Partner, PanelUser } from './model';

export default function Directory({kind}:{kind:'partners'|'panel-users'}) {
  return <AdminOnly><DirectoryContent kind={kind}/></AdminOnly>;
}
function DirectoryContent({kind}:{kind:'partners'|'panel-users'}) {
  const prefix=useId();
  const isPartner=kind==='partners';const session=useSession();
  const partners=usePartners();const users=useUsers(!isPartner);
  const query=isPartner?partners:users;
  const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[role,setRole]=useState('all'),[order,setOrder]=useState('asc'),[page,setPage]=useState(0),[notice,setNotice]=useState('');
  const base=isPartner?'/admin/parceiros':'/admin/usuarios';const title=isPartner?'Parceiros':'Usuários do painel';
  const all: (Partner|PanelUser)[]=query.data ?? [];
  const term=search.trim().toLocaleLowerCase('pt-BR');
  const filtered=all.filter(item=>{
    const text='cnpj' in item ? [item.name,item.cnpj,item.contact].join(' ') : [item.name,item.surname,item.email].join(' ');
    return (!term || text.toLocaleLowerCase('pt-BR').includes(term) || ('cnpj' in item && item.cnpj.replace(/\D/g,'').includes(term.replace(/[.\/\-\s]/g,'')))) &&
      (status==='all'||item.is_active===(status==='active')) && (isPartner||role==='all'||('role' in item&&item.role===role));
  }).sort((a,b)=>(order==='asc'?1:-1)*(a.name.localeCompare(b.name,'pt-BR')||a.id.localeCompare(b.id)));
  const current=Math.min(page,Math.max(0,Math.ceil(filtered.length/10)-1));
  const rows=filtered.slice(current*10,current*10+10);
  function done(){setNotice('Situação do cadastro atualizada.');}
  const columns:DataTableColumnDef<Partner|PanelUser>[]=[
    {accessorKey:'name',header:'Nome',enableSorting:false,cell:({row})=><Link className="management-record-link" href={base+'/'+encodeURIComponent(row.original.id)}>{row.original.name}{'surname' in row.original?' '+row.original.surname:''}{row.original.id===session?.operator.id && <small>Você</small>}</Link>},
    ...(isPartner?[
      {id:'cnpj',header:'CNPJ',cell:({row})=>'cnpj' in row.original?row.original.cnpj:''},
      {id:'contact',header:'Contato',cell:({row})=>'contact' in row.original?row.original.contact:''},
    ] as DataTableColumnDef<Partner|PanelUser>[]:[
      {id:'email',header:'E-mail',cell:({row})=>'email' in row.original?row.original.email:''},
      {id:'role',header:'Perfil / parceiro',cell:({row})=>{
        const user=row.original as PanelUser;const partner=partners.data?.find(p=>p.id===user.partner_id);
        return <span className="management-cell-stack">{user.role==='admin'?'Administrador':'Fornecedor'}{user.role==='supplier'&&<small>{partner?.name??user.partner_id??'Vínculo indisponível'}{partner&&!partner.is_active?' · Inativo':''}</small>}</span>;
      }},
    ] as DataTableColumnDef<Partner|PanelUser>[]),
    {id:'status',header:'Situação',cell:({row})=><StatusBadge active={row.original.is_active}/>},
    {id:'actions',header:'Ações',cell:({row})=><div className="management-actions"><Link href={base+'/'+encodeURIComponent(row.original.id)} className="management-action">Editar</Link>
      <StatusAction kind={kind} id={row.original.id} name={row.original.name} active={row.original.is_active} partnerActive={!('role' in row.original)||row.original.role==='admin'||!!partners.data?.some(p=>p.id===(row.original as PanelUser).partner_id&&p.is_active)} onDone={done}/></div>},
  ];
  const Icon=isPartner?Handshake:Users;
  return <section className="page-stack">
    <div className="page-heading"><div><p className="eyebrow text-primary">GESTÃO DO PAINEL</p><h1>{title}</h1><p className="text-foreground-muted">{isPartner?'Conexões locais que fortalecem nossas experiências.':'Organize os acessos da sua equipe e dos fornecedores.'}</p></div>
      <Link className="solar-link management-create" href={base+'/novo'}><Plus size={18} aria-hidden/>{isPartner?'Novo parceiro':'Novo usuário'}</Link></div>
    <Feedback message={notice} success/>
    {query.isPending?<QueryState loading/>:query.isError?<QueryState error={query.error} onRetry={()=>void query.refetch()}/>:<>
      <div className="management-summary"><div><Icon size={22} aria-hidden/><span><strong>{all.length}</strong> {isPartner?'parceiros cadastrados':'usuários cadastrados'}</span></div><span>{all.filter(item=>item.is_active).length} ativos · {all.filter(item=>!item.is_active).length} inativos</span></div>
      {!isPartner&&partners.isError&&<div className="notice-card"><p>Os usuários foram carregados, mas os nomes dos parceiros estão indisponíveis.</p><Button variant="secondary" onClick={()=>void partners.refetch()}>Atualizar parceiros</Button></div>}
      <div className="management-toolbar">
        <div className="management-search"><Search size={18} aria-hidden/><label className="sr-only" htmlFor={prefix+'-search'}>Buscar {isPartner?'parceiros':'usuários'}</label><input id={prefix+'-search'} type="search" placeholder={isPartner?'Buscar por nome, CNPJ ou contato':'Buscar por nome ou e-mail'} value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></div>
        <div><label htmlFor={prefix+'-status'}>Situação</label><select id={prefix+'-status'} value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">Todas</option><option value="active">Ativos</option><option value="inactive">Inativos</option></select></div>
        {!isPartner&&<div><label htmlFor={prefix+'-role'}>Perfil</label><select id={prefix+'-role'} value={role} onChange={e=>{setRole(e.target.value);setPage(0);}}><option value="all">Todos</option><option value="admin">Administrador</option><option value="supplier">Fornecedor</option></select></div>}
        <div><label htmlFor={prefix+'-order'}>Ordenar por nome</label><select id={prefix+'-order'} value={order} onChange={e=>{setOrder(e.target.value);setPage(0);}}><option value="asc">A–Z</option><option value="desc">Z–A</option></select></div>
        <Button variant="secondary" disabled={query.isFetching} onClick={()=>void query.refetch()}><RefreshCw size={16} aria-hidden/>{query.isFetching?'Atualizando…':'Atualizar'}</Button>
      </div>
      {!filtered.length?<div className="empty-module"><Icon size={32} aria-hidden/><h2>{all.length?'Nenhum resultado encontrado':isPartner?'Seu primeiro parceiro começa aqui':'Nenhum usuário cadastrado'}</h2><p>{all.length?'Ajuste a busca ou os filtros para encontrar um cadastro.':isPartner?'Cadastre uma empresa parceira para vincular fornecedores e criar ofertas.':'Cadastre um administrador ou um fornecedor vinculado a um parceiro ativo.'}</p></div>:
        <><div className="management-table-scroll" tabIndex={0} role="region" aria-label={title}><DataTable data={rows} columns={columns} getRowKey={item=>item.id} className="management-table"/></div>
        <div className="management-pagination"><span>{filtered.length} resultado{filtered.length!==1?'s':''} · Página {current+1} de {Math.ceil(filtered.length/10)}</span><div><Button variant="secondary" disabled={current===0} onClick={()=>setPage(current-1)}>Anterior</Button><Button variant="secondary" disabled={(current+1)*10>=filtered.length} onClick={()=>setPage(current+1)}>Próxima</Button></div></div></>}
    </>}
  </section>;
}
