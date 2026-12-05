"use client";
import Link from 'next/link';
import { useRef,useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AdminOnly,Field,QueryState } from '@/features/panel-management/components';
import { useFormSave } from '@/features/panel-management/use-form-save';
import { TextArea,Select,SaveFeedback,FormActions,RecordActions } from '@/features/catalog/components';
import { useEvents,useSpots,saveEvent,fetchEvents,useRefreshCatalog } from '@/features/catalog/api';
import { eventPayload,validateEvent,changedFields,statusLabels,type Spot,type CatalogEvent,type EventInput } from '@/features/catalog/model';
import { localDateTime } from '@/features/catalog/time';
import { publicConfig } from '@/shared/lib/config';
const empty:EventInput={title:'',description:'',tourist_spot_id:'',starts_at:'',ends_at:'',ticket_price:'0'};
function initial(event?:CatalogEvent):EventInput{return event?{...event,starts_at:localDateTime(event.starts_at,publicConfig.timezone),ends_at:event.ends_at?localDateTime(event.ends_at,publicConfig.timezone):'',ticket_price:String(event.ticket_price)}:empty;}
export default function EventEditor({id}:{id?:string}){return <AdminOnly><Load id={id}/></AdminOnly>;}
function Load({id}:{id?:string}){
  const events=useEvents(!!id),spots=useSpots();
  if((id&&events.isPending)||spots.isPending)return <QueryState loading/>;
  if((id&&events.isError&&!events.data)||(spots.isError&&!spots.data))return <QueryState error={events.error??spots.error} back="/admin/eventos" onRetry={()=>{if(id)void events.refetch();void spots.refetch();}}/>;
  const original=events.data?.find(event=>event.id===id);if(id&&!original)return <QueryState notFound back="/admin/eventos"/>;
  return <EventForm key={id??'new'} original={original} spots={spots.data??[]} refreshOptions={()=>void spots.refetch()}/>;
}
function EventForm({original,spots,refreshOptions}:{original?:CatalogEvent;spots:Spot[];refreshOptions:()=>void}){
  const router=useRouter(),refresh=useRefreshCatalog(),form=useRef<HTMLFormElement>(null),state=useFormSave('catalog',form);
  const [value,setValue]=useState(()=>initial(original));const baseline=useRef(original?{title:original.title,description:original.description,starts_at:new Date(original.starts_at).toISOString(),ends_at:original.ends_at?new Date(original.ends_at).toISOString():null,ticket_price:original.ticket_price}:undefined);
  const locked=state.pending||state.uncertain;function set(key:keyof EventInput,text:string){setValue(v=>({...v,[key]:text}));}
  async function submit(event:FormEvent){
    event.preventDefault();if(!state.validate(validateEvent(value,publicConfig.timezone,spots,!!original)))return;
    const body=eventPayload(value,publicConfig.timezone,!!original),delta=changedFields(body,baseline.current);
    if(!Object.keys(delta).length){state.setSuccess('Nenhuma alteração para salvar.');return;}
    await state.run(()=>saveEvent(delta,original?.id),async result=>{baseline.current={title:result.title,description:result.description,starts_at:new Date(result.starts_at).toISOString(),ends_at:result.ends_at?new Date(result.ends_at).toISOString():null,ticket_price:result.ticket_price};setValue(initial(result));if(!original){setValue(empty);baseline.current=undefined;router.replace('/admin/eventos/'+encodeURIComponent(result.id));}await refresh();});
  }
  return <section className="page-stack"><div><Link href="/admin/eventos" className="management-back">Eventos</Link><h1>{original?'Editar evento':'Novo evento'}</h1><p className="text-foreground-muted">Datas e horários em {publicConfig.timezone}.</p></div><div className="catalog-editor"><form ref={form} noValidate className="profile-card form-stack" onSubmit={submit} aria-busy={state.pending}><h2>Dados do evento</h2>
    {original?<Field name="tourist_spot_id" label="Ponto turístico" readOnly value={spots.find(s=>s.id===original.tourist_spot_id)?.name??original.tourist_spot_id} hint="O ponto vinculado não pode ser alterado."/>:<><Select name="tourist_spot_id" label="Ponto turístico" required value={value.tourist_spot_id} disabled={locked} onChange={e=>set('tourist_spot_id',e.target.value)} error={state.errors.tourist_spot_id}><option value="">Selecione um ponto</option>{spots.filter(s=>s.status!=='permanently_closed').map(s=><option key={s.id} value={s.id}>{s.name} · {statusLabels[s.status]}</option>)}</Select><button type="button" className="management-action" disabled={locked} onClick={refreshOptions}>Atualizar pontos</button>{!spots.some(s=>s.status!=='permanently_closed')&&<p className="notice-card">Nenhum ponto disponível. <Link href="/admin/pontos/novo">Cadastre um ponto</Link> antes do evento.</p>}</>}
    <Field name="title" label="Título" required maxLength={255} value={value.title} disabled={locked} onChange={e=>set('title',e.target.value)} error={state.errors.title}/>
    <TextArea name="description" label="Descrição" required maxLength={2000} value={value.description} disabled={locked} onChange={e=>set('description',e.target.value)} error={state.errors.description}/>
    <div className="management-field-grid"><Field name="starts_at" label="Início" type="datetime-local" step={1} required value={value.starts_at} disabled={locked} onChange={e=>set('starts_at',e.target.value)} error={state.errors.starts_at}/><Field name="ends_at" label="Fim (opcional)" type="datetime-local" step={1} value={value.ends_at} disabled={locked} onChange={e=>set('ends_at',e.target.value)} error={state.errors.ends_at}/></div>
    <Field name="ticket_price" label="Preço do ingresso (R$)" type="number" min={0} step="any" required value={value.ticket_price} disabled={locked} onChange={e=>set('ticket_price',e.target.value)} error={state.errors.ticket_price} hint="Zero indica evento gratuito. O valor é informativo; não há venda de ingressos."/>
    <SaveFeedback state={state} read={async()=>{const found=(await fetchEvents()).filter(e=>original?e.id===original.id:e.title===value.title.trim());return found.length?'Há um evento correspondente. Confira o cadastro na lista antes de repetir.':'O evento não foi encontrado. Aguarde e confira novamente antes de repetir.';}}/>
    <FormActions pending={state.pending} disabled={state.uncertain} back="/admin/eventos" label={original?'Salvar alterações':'Criar evento'}/>
  </form><aside className="form-stack"><div className="notice-card"><h2>Programação do destino</h2><p>Eventos históricos continuam disponíveis para gestão. Limpar o campo de fim remove a data de encerramento.</p><p>O fuso configurado é usado mesmo quando seu computador estiver em outra região.</p></div>{original&&<RecordActions kind="events" id={original.id} name={original.title}/>}</aside></div></section>;
}
