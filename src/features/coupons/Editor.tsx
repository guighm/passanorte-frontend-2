"use client";
import Link from 'next/link';
import { useRef,useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/shared/components/Button';
import ConfirmDeleteDialog from '@/shared/components/ConfirmDeleteDialog';
import { AdminOnly,Field,QueryState,StatusBadge } from '@/features/panel-management/components';
import { usePartners } from '@/features/panel-management/api';
import type { Partner } from '@/features/panel-management/model';
import { useFormSave } from '@/features/panel-management/use-form-save';
import { TextArea,Select,SaveFeedback,FormActions } from '@/features/catalog/components';
import { useCoupon,fetchCoupon,fetchCoupons,saveCoupon,deactivateCoupon,useRefreshCoupons } from '@/features/coupons/api';
import { couponInput,couponPayload,validateCoupon,emptyCoupon,type Coupon } from '@/features/coupons/model';

export default function CouponEditor({id}:{id?:string}){return <AdminOnly><Load id={id}/></AdminOnly>;}
function Load({id}:{id?:string}){
  const query=useCoupon(id),partners=usePartners();
  if((id&&query.isPending)||partners.isPending)return <QueryState loading/>;
  if((id&&query.isError&&!query.data)||(partners.isError&&!partners.data))return <QueryState error={query.error??partners.error} back="/admin/cupons" onRetry={()=>{if(id)void query.refetch();void partners.refetch();}}/>;
  return <CouponForm key={id??'new'} original={query.data} partners={partners.data??[]} reloadPartners={()=>void partners.refetch()}/>;
}
type Confirmation={kind:'stock';body:Record<string,unknown>;current:number;next:number}|{kind:'status'};
function CouponForm({original,partners,reloadPartners}:{original?:Coupon;partners:Partner[];reloadPartners:()=>void}){
  const router=useRouter(),refresh=useRefreshCoupons(),form=useRef<HTMLFormElement>(null),state=useFormSave('coupon',form);
  const [baseline,setBaseline]=useState(original),[value,setValue]=useState(original?couponInput(original):emptyCoupon),[changeStock,setChangeStock]=useState(false),[confirmation,setConfirmation]=useState<Confirmation|null>(null),[checking,setChecking]=useState(false);
  const busy=useRef(false),trigger=useRef<HTMLButtonElement>(null);const locked=state.pending||state.uncertain||checking||!!confirmation;
  const linked=partners.find(p=>p.id===baseline?.partner_id);
  function set(key:keyof typeof value,text:string){setValue(v=>({...v,[key]:text}));}
  async function saved(result:Coupon){
    setBaseline(result);setValue(couponInput(result));setChangeStock(false);
    if(!original){setBaseline(undefined);setValue(emptyCoupon);router.replace('/admin/cupons/'+encodeURIComponent(result.id));}
    await refresh();
  }
  async function submit(event:FormEvent){
    event.preventDefault();if(busy.current||locked)return;
    if(!state.validate(validateCoupon(value,partners,baseline,changeStock)))return;
    const body=couponPayload(value,baseline,changeStock);if(!Object.keys(body).length){state.setSuccess('Nenhuma alteração para salvar.');return;}
    if(baseline&&changeStock){
      busy.current=true;setChecking(true);
      try {const current=await fetchCoupon(baseline.id);setConfirmation({kind:'stock',body,current:current.availability,next:Number(value.availability)});}
      catch {state.validate({availability:'Não foi possível consultar o estoque atual. Atualize e tente novamente.'});}
      finally{setChecking(false);busy.current=false;}
      return;
    }
    await state.run(()=>saveCoupon(body,baseline?.id),saved);
  }
  async function confirm(){
    const action=confirmation;if(!action||!baseline)return;
    await state.run(async()=>{
      if(action.kind==='stock')return saveCoupon(action.body,baseline.id);
      if(baseline.is_active){await deactivateCoupon(baseline.id);return {...baseline,is_active:false};}
      return saveCoupon({is_active:true},baseline.id);
    },async result=>{setConfirmation(null);await saved(result);});setConfirmation(null);
  }
  return <section className="page-stack"><div><Link href="/admin/cupons" className="management-back">Cupons</Link><h1>{original?'Editar cupom':'Novo cupom'}</h1><p className="text-foreground-muted">Defina o benefício e as condições para novos resgates.</p></div><div className="catalog-editor"><form ref={form} className="profile-card form-stack" noValidate onSubmit={submit} aria-busy={state.pending||checking}><h2>Dados da oferta</h2>
    {baseline?<Field label="Parceiro vinculado" name="partner_id" readOnly value={`${baseline.partner_name} · ${baseline.partner_cnpj}`} hint="O parceiro não pode ser alterado nesta oferta."/>:<><Select name="partner_id" label="Parceiro vinculado" value={value.partner_id} required disabled={locked} onChange={e=>set('partner_id',e.target.value)} error={state.errors.partner_id}><option value="">Selecione um parceiro ativo</option>{partners.filter(p=>p.is_active).map(p=><option key={p.id} value={p.id}>{p.name} · {p.cnpj}</option>)}</Select>{!partners.some(p=>p.is_active)&&<p className="notice-card">Não há parceiros ativos. <Link href="/admin/parceiros/novo">Cadastre um parceiro</Link> antes da oferta.</p>}</>}
    <button type="button" className="management-action" disabled={locked} onClick={reloadPartners}>Atualizar parceiros</button>
    <Field name="title" label="Título do cupom" required maxLength={255} value={value.title} disabled={locked} onChange={e=>set('title',e.target.value)} error={state.errors.title}/>
    <TextArea name="benefit" label="Benefício" required maxLength={10000} value={value.benefit} disabled={locked} onChange={e=>set('benefit',e.target.value)} error={state.errors.benefit}/>
    <TextArea name="conditions" label="Condições de utilização" required maxLength={10000} value={value.conditions} disabled={locked} onChange={e=>set('conditions',e.target.value)} error={state.errors.conditions}/>
    <Field name="cost" label="Custo em guaranás" type="number" min={1} max={2147483647} step={1} required value={value.cost} disabled={locked} onChange={e=>set('cost',e.target.value)} error={state.errors.cost}/>
    {baseline&&<label className="catalog-check"><input type="checkbox" checked={changeStock} disabled={locked} onChange={e=>{setChangeStock(e.target.checked);if(!e.target.checked)set('availability',String(baseline.availability));}}/>Alterar estoque restante</label>}
    <Field name="availability" label="Estoque restante" type="number" min={1} max={2147483647} step={1} required value={value.availability} readOnly={!!baseline&&!changeStock} disabled={locked} onChange={e=>set('availability',e.target.value)} error={state.errors.availability} hint="O valor substitui o estoque restante; não é um acréscimo. Para retirar a oferta, desative o cupom."/>
    {baseline?.availability===0&&!changeStock&&<p className="notice-card">Cupom esgotado. Você pode editar os textos sem repor estoque.</p>}
    <SaveFeedback state={state} read={async()=>{if(baseline){const found=await fetchCoupon(baseline.id);await refresh();return `Cupom encontrado: ${found.title}. Estoque restante: ${found.availability}. Situação: ${found.is_active?'ativo':'inativo'}. Confira antes de repetir.`;}const matches=(await fetchCoupons()).filter(c=>c.title===value.title.trim()&&c.partner_id===value.partner_id);return matches.length?'Há uma oferta correspondente. Consulte a lista antes de repetir a criação.':'Nenhuma oferta correspondente foi encontrada. Aguarde e confira novamente.';}}/>
    <FormActions pending={state.pending||checking} disabled={state.uncertain||!!confirmation} back="/admin/cupons" label={baseline?'Salvar alterações':'Criar cupom'}/>
  </form><aside className="form-stack"><div className="notice-card"><h2>Estoque e resgates</h2><p>Resgates podem ocorrer enquanto você edita. Alterar textos ou custo não altera o estoque.</p><p>Benefícios já resgatados preservam os dados da emissão. O custo não comprova o saldo de um turista.</p></div>{baseline&&<section className="notice-card form-stack"><h2>Situação da oferta</h2><StatusBadge active={baseline.is_active}/>{!linked?.is_active&&<p>O parceiro está inativo ou indisponível. A reativação exige um parceiro ativo.</p>}<Button ref={trigger} variant={baseline.is_active?'danger':'primary'} disabled={locked||(!baseline.is_active&&!linked?.is_active)} onClick={()=>setConfirmation({kind:'status'})}>{baseline.is_active?'Desativar cupom':'Reativar cupom'}</Button></section>}</aside></div>
    {confirmation&&<ConfirmDeleteDialog title={confirmation.kind==='stock'?'Substituir estoque restante?':baseline?.is_active?'Desativar cupom?':'Reativar cupom?'} description={confirmation.kind==='stock'?`Estoque consultado: ${confirmation.current}. Novo estoque: ${confirmation.next}. Este valor substitui o restante e não é somado. Resgates simultâneos podem alterar o estoque após esta consulta.`:baseline?.is_active?'O cupom deixará de estar disponível para novos resgates. Resgates já emitidos serão preservados.':'A oferta voltará a ficar ativa, respeitando o parceiro e o estoque disponível.'} pending={state.pending} errorMessage={state.message||null} onClose={()=>{if(!state.pending)setConfirmation(null);}} onConfirm={()=>void confirm()} confirmLabel="Confirmar" returnFocus={trigger}/>}</section>;
}
