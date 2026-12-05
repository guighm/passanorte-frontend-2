"use client";
import Link from 'next/link';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/shared/components/Button';
import { AdminOnly, Feedback, Field, QueryState, StatusBadge } from '@/features/panel-management/components';
import { fetchUsers, saveUser, useUsers, usePartners, useRefreshManagement } from '@/features/panel-management/api';
import { userPayload, validateUser, type PanelUser, type Partner, type UserInput } from '@/features/panel-management/model';
import { useFormSave } from '@/features/panel-management/use-form-save';

export default function UserEditor({id}:{id?:string}) {return <AdminOnly><LoadUser id={id}/></AdminOnly>;}
function LoadUser({id}:{id?:string}) {
  const users=useUsers(!!id);const partners=usePartners();
  if((id&&users.isPending)||partners.isPending)return <QueryState loading/>;
  if((id&&users.isError&&!users.data)||(partners.isError&&!partners.data))return <QueryState error={users.error??partners.error} onRetry={()=>{if(id)void users.refetch();void partners.refetch();}} back="/admin/usuarios"/>;
  const original=id?users.data?.find(user=>user.id===id):undefined;
  if(id&&!original)return <QueryState notFound back="/admin/usuarios"/>;
  return <UserForm key={id??'new'} original={original} partners={partners.data??[]}/>;
}
function UserForm({original,partners}:{original?:PanelUser;partners:Partner[]}) {
  const router=useRouter();const refresh=useRefreshManagement();const form=useRef<HTMLFormElement>(null);
  const [baseline,setBaseline]=useState(original);
  const [value,setValue]=useState<UserInput>({name:original?.name??'',surname:original?.surname??'',email:original?.email??'',role:original?.role??'admin',partner_id:original?.partner_id??'',password:''});
  const state=useFormSave('user',form);
  const prefix=useId();
  const active=partners.filter(partner=>partner.is_active);
  const current=partners.find(partner=>partner.id===baseline?.partner_id);
  function set(field:keyof UserInput,text:string){setValue(previous=>({...previous,[field]:text}));}
  async function submit(event:FormEvent) {
    event.preventDefault();if(!state.validate(validateUser(value,!baseline,partners,baseline)))return;
    const body=userPayload(value,baseline);
    if(!Object.keys(body).length){state.setSuccess('Nenhuma alteração para salvar.');return;}
    // Passwords never enter Query/Mutation cache or any persistent storage.
    await state.run(()=>saveUser(body,baseline?.id),async result=>{
      if(!original){
        setBaseline(undefined);setValue({name:'',surname:'',email:'',role:'admin',partner_id:'',password:''});
        router.replace('/admin/usuarios/'+encodeURIComponent(result.id));
      } else {setBaseline(result);setValue({...result,partner_id:result.partner_id??'',password:''});}
      await refresh('panel-users',result.id);
    });
  }
  return <section className="page-stack"><div><Link href="/admin/usuarios" className="management-back">Usuários do painel</Link><h1>{original?'Editar usuário':'Novo usuário'}</h1><p className="text-foreground-muted">Defina os dados de acesso e o vínculo com a empresa parceira.</p></div>
    <div className="profile-layout"><form ref={form} noValidate onSubmit={submit} className="profile-card form-stack" aria-busy={state.pending}>
      <h2>Dados do usuário</h2><div className="management-field-grid">
        <Field name="name" label="Nome" required maxLength={120} value={value.name} disabled={state.pending||state.uncertain} onChange={e=>set('name',e.target.value)} error={state.errors.name}/>
        <Field name="surname" label="Sobrenome" required maxLength={120} value={value.surname} disabled={state.pending||state.uncertain} onChange={e=>set('surname',e.target.value)} error={state.errors.surname}/>
      </div>
      <Field name="email" label="E-mail" type="email" autoComplete="off" required value={value.email} disabled={state.pending||state.uncertain} onChange={e=>set('email',e.target.value)} error={state.errors.email}/>
      {!baseline&&<Field name="password" label="Senha inicial" type="password" autoComplete="new-password" required value={value.password} disabled={state.pending||state.uncertain} onChange={e=>set('password',e.target.value)} error={state.errors.password} hint="Mínimo de 8 caracteres e máximo de 72 bytes UTF-8. Não será possível consultar esta senha depois."/>}
      {baseline?<div><label htmlFor={prefix+'-role'}>Perfil</label><input id={prefix+'-role'} readOnly value={value.role==='admin'?'Administrador':'Fornecedor'}/><p className="text-caption text-foreground-muted">O perfil e a senha não podem ser alterados nesta edição.</p></div>:
        <div><label htmlFor={prefix+'-role'}>Perfil</label><select id={prefix+'-role'} value={value.role} disabled={state.pending||state.uncertain} onChange={e=>setValue(previous=>({...previous,role:e.target.value as 'admin'|'supplier',partner_id:''}))}><option value="admin">Administrador</option><option value="supplier">Fornecedor</option></select></div>}
      {value.role==='supplier'&&<div><label htmlFor={prefix+'-partner'}>Parceiro vinculado</label><select id={prefix+'-partner'} name="partner_id" value={value.partner_id} disabled={state.pending||state.uncertain} required aria-invalid={!!state.errors.partner_id} aria-describedby={prefix+'-partner-help '+prefix+'-partner-error'} onChange={e=>set('partner_id',e.target.value)}>
        <option value="">Selecione um parceiro ativo</option>
        {baseline?.partner_id&&!current?.is_active&&<option value={baseline.partner_id} disabled>{current?.name??baseline.partner_id} — vínculo inativo ou indisponível</option>}
        {active.map(partner=><option key={partner.id} value={partner.id}>{partner.name}</option>)}
      </select><p id={prefix+'-partner-error'} data-field-error="partner_id" className="field-error">{state.errors.partner_id}</p><p id={prefix+'-partner-help'} className="text-caption text-foreground-muted">{baseline?'Alterar o parceiro revoga os tokens de renovação deste usuário.':'O fornecedor poderá validar apenas cupons do parceiro selecionado.'}</p>
        {!active.length&&<p className="management-inline-note">Não há parceiros ativos. <Link href="/admin/parceiros/novo">Cadastre um parceiro</Link> antes de criar um fornecedor.</p>}</div>}
      <Feedback message={state.message}/><Feedback message={state.success} success/>
      {state.uncertain&&<div className="notice-card"><p>A operação pode ter sido concluída mesmo sem confirmação.</p><Button variant="secondary" disabled={state.pending} onClick={()=>void state.check(async()=>{
        const items=await fetchUsers();const found=items.find(user=>baseline?user.id===baseline.id:user.email.toLowerCase()===value.email.trim().toLowerCase());
        return found?'Há um usuário correspondente. Volte à lista e confira o cadastro antes de repetir.':'O usuário não foi localizado. Aguarde e confira novamente antes de uma nova tentativa.';
      })}>Verificar no servidor</Button>{state.checked&&<Button variant="secondary" onClick={state.allowRetry}>Revisei o cadastro, permitir nova tentativa</Button>}</div>}
      <div className="management-form-actions"><Button type="submit" disabled={state.pending||state.uncertain}>{state.pending?'Salvando…':baseline?'Salvar alterações':'Criar usuário'}</Button><Link href="/admin/usuarios" className="quiet-button">Voltar à lista</Link></div>
    </form><aside className="notice-card management-help"><h2>Acesso com responsabilidade</h2>{baseline&&<StatusBadge active={baseline.is_active}/>}<p><strong>Administrador</strong><br/>Gerencia cadastros e operações do painel.</p><p><strong>Fornecedor</strong><br/>Acessa o próprio perfil e a validação de cupons do parceiro.</p><p>Desativar um usuário preserva o histórico. Você não pode desativar sua própria conta.</p></aside></div>
  </section>;
}
