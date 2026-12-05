"use client";
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/shared/components/Button';
import { ApiRequestError } from '@/features/auth/api/errors';
import { AdminOnly, Feedback, Field, QueryState, StatusBadge } from '@/features/panel-management/components';
import { fetchPartners, savePartner, usePartner, useRefreshManagement } from '@/features/panel-management/api';
import { normalizeCnpj, partnerPayload, validatePartner, type Partner, type PartnerInput } from '@/features/panel-management/model';
import { useFormSave } from '@/features/panel-management/use-form-save';

export default function PartnerEditor({id}:{id?:string}) {return <AdminOnly><LoadPartner id={id}/></AdminOnly>;}
function LoadPartner({id}:{id?:string}) {
  const query=usePartner(id);
  if(id&&query.isPending)return <QueryState loading/>;
  if(id&&query.isError&&!query.data)return <QueryState error={query.error} notFound={query.error instanceof ApiRequestError&&query.error.status===404} onRetry={()=>void query.refetch()} back="/admin/parceiros"/>;
  return <PartnerForm key={id??'new'} original={query.data}/>;
}
function PartnerForm({original}:{original?:Partner}) {
  const router=useRouter();const refresh=useRefreshManagement();const form=useRef<HTMLFormElement>(null);
  const [baseline,setBaseline]=useState(original);
  const [value,setValue]=useState<PartnerInput>(original??{name:'',cnpj:'',contact:''});
  const state=useFormSave('partner',form);
  function set(field:keyof PartnerInput,text:string){setValue(current=>({...current,[field]:text}));}
  async function submit(event:FormEvent) {
    event.preventDefault();if(!state.validate(validatePartner(value)))return;
    const body=partnerPayload(value,baseline);
    if(!Object.keys(body).length){state.setSuccess('Nenhuma alteração para salvar.');return;}
    await state.run(()=>savePartner(body,baseline?.id),async result=>{
      if(!original){
        setBaseline(undefined);setValue({name:'',cnpj:'',contact:''});
        router.replace('/admin/parceiros/'+encodeURIComponent(result.id));
      } else {setBaseline(result);setValue(result);}
      await refresh('partners',result.id);
    });
  }
  return <section className="page-stack"><div><Link href="/admin/parceiros" className="management-back">Parceiros</Link><h1>{original?'Editar parceiro':'Novo parceiro'}</h1><p className="text-foreground-muted">Cadastre os dados da empresa e um contato para a parceria.</p></div>
    <div className="profile-layout"><form ref={form} noValidate onSubmit={submit} className="profile-card form-stack" aria-busy={state.pending}>
      <h2>Dados da empresa</h2>
      <Field name="name" label="Nome do parceiro" required maxLength={255} value={value.name} disabled={state.pending||state.uncertain} onChange={e=>set('name',e.target.value)} error={state.errors.name}/>
      <Field name="cnpj" label="CNPJ" required inputMode="numeric" maxLength={18} placeholder="00.000.000/0000-00" value={value.cnpj} disabled={state.pending||state.uncertain} onChange={e=>set('cnpj',e.target.value)} error={state.errors.cnpj}/>
      <Field name="contact" label="Contato" required maxLength={255} placeholder="E-mail, telefone ou responsável" value={value.contact} disabled={state.pending||state.uncertain} onChange={e=>set('contact',e.target.value)} error={state.errors.contact}/>
      <Feedback message={state.message}/><Feedback message={state.success} success/>
      {state.uncertain&&<div className="notice-card"><p>Uma falha de comunicação não garante que o cadastro deixou de ser salvo.</p><Button variant="secondary" disabled={state.pending} onClick={()=>void state.check(async()=>{
        const items=await fetchPartners();const found=items.find(p=>baseline?p.id===baseline.id:normalizeCnpj(p.cnpj)===normalizeCnpj(value.cnpj));
        return found?'Há um cadastro correspondente no servidor. Volte à lista e abra o registro antes de repetir a operação.':'O cadastro não foi localizado. A operação pode ainda estar em processamento. Confira novamente antes de uma nova tentativa.';
      })}>Verificar no servidor</Button>{state.checked&&<Button variant="secondary" onClick={state.allowRetry}>Revisei o cadastro, permitir nova tentativa</Button>}</div>}
      <div className="management-form-actions"><Button type="submit" disabled={state.pending||state.uncertain}>{state.pending?'Salvando…':baseline?'Salvar alterações':'Criar parceiro'}</Button><Link href="/admin/parceiros" className="quiet-button">Voltar à lista</Link></div>
    </form><aside className="notice-card management-help"><h2>Uma parceria, novas conexões</h2>{baseline&&<StatusBadge active={baseline.is_active}/>}
      <p>Após cadastrar um parceiro ativo, você poderá vincular fornecedores a ele.</p><p>Desativar um parceiro preserva seu histórico e afeta o acesso dos fornecedores e a disponibilidade de novas ofertas.</p></aside></div>
  </section>;
}
