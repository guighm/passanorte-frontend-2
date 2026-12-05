"use client";
import Link from 'next/link';
import { useRef,useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AdminOnly,Field,QueryState } from '@/features/panel-management/components';
import { useFormSave } from '@/features/panel-management/use-form-save';
import { Categories,TextArea,SaveFeedback,FormActions,RecordActions } from '@/features/catalog/components';
import { useSpot,useCategories,fetchSpot,fetchSpots,saveSpot,saveSchedule,useRefreshCatalog } from '@/features/catalog/api';
import { emptySpot,spotInput,spotPayload,changedFields,validateSpot,validateSchedule,normalizeSchedule,type Spot,type Category,type ScheduleWindow } from '@/features/catalog/model';
import { publicConfig } from '@/shared/lib/config';
import SpotMapPicker from '@/features/attractions/components/SpotMapPicker';
import ScheduleEditor from '@/features/catalog/ScheduleEditor';

export default function SpotEditor({id}:{id?:string}){return <AdminOnly><Load id={id}/></AdminOnly>;}
function Load({id}:{id?:string}){
  const spot=useSpot(id),categories=useCategories();
  if((id&&spot.isPending)||categories.isPending)return <QueryState loading/>;
  if((id&&spot.isError&&!spot.data)||(categories.isError&&!categories.data))return <QueryState error={spot.error??categories.error} onRetry={()=>{if(id)void spot.refetch();void categories.refetch();}} back="/admin/pontos"/>;
  return <SpotForm key={id??'new'} original={spot.data} categories={categories.data??[]} reload={async()=>{await spot.refetch();}} refreshOptions={()=>void categories.refetch()}/>;
}
function SpotForm({original,categories,reload,refreshOptions}:{original?:Spot;categories:Category[];reload:()=>Promise<void>;refreshOptions:()=>void}){
  const router=useRouter(),refresh=useRefreshCatalog(),form=useRef<HTMLFormElement>(null),state=useFormSave('catalog',form);
  const [value,setValue]=useState(original?spotInput(original):emptySpot),[schedule,setSchedule]=useState<ScheduleWindow[]>(original?.schedule??[]),[knownId,setKnownId]=useState(original?.id),[partial,setPartial]=useState(false);
  const baseline=useRef(original?spotPayload(spotInput(original)):undefined),savedSchedule=useRef(JSON.stringify(normalizeSchedule(original?.schedule??[])));
  const locked=state.pending||state.uncertain;const coreLocked=locked||partial;
  function set(key:keyof typeof value,text:string){setValue(previous=>({...previous,[key]:text}));}
  async function submit(event:FormEvent){
    event.preventDefault();const errors=validateSpot(value,categories,original);const scheduleError=validateSchedule(schedule);if(scheduleError)errors.schedule=scheduleError;
    if(!state.validate(errors))return;
    await state.run(async()=>{
      let id=knownId;const body=spotPayload(value),delta=changedFields(body,baseline.current);
      if(!id||Object.keys(delta).length){const result=await saveSpot(delta,id);id=result.id;setKnownId(id);baseline.current=body;setPartial(true);await fetchSpot(id);}
      const normalized=normalizeSchedule(schedule);
      if(JSON.stringify(normalized)!==savedSchedule.current){await saveSchedule(id!,normalized);savedSchedule.current=JSON.stringify(normalized);}
      setPartial(false);return id!;
    },async id=>{
      await fetchSpot(id);await refresh();
      if(!original){setKnownId(undefined);baseline.current=undefined;savedSchedule.current='[]';setValue(emptySpot);setSchedule([]);router.replace('/admin/pontos/'+encodeURIComponent(id));}
      else await reload();
    });
  }
  const coordinate=(text:string,max:number)=>text.trim()&&Number.isFinite(Number(text))&&Math.abs(Number(text))<=max?Number(text):null;
  return <section className="page-stack"><div><Link href="/admin/pontos" className="management-back">Pontos turísticos</Link><h1>{original?'Editar ponto':'Novo ponto'}</h1><p className="text-foreground-muted">Informações, localização e funcionamento do destino.</p></div>
    <div className="catalog-editor"><form ref={form} noValidate className="profile-card form-stack" onSubmit={submit} aria-busy={state.pending}>
      <h2>Dados do ponto</h2><Field name="name" label="Nome do ponto" required maxLength={255} value={value.name} disabled={coreLocked} onChange={e=>set('name',e.target.value)} error={state.errors.name}/>
      <TextArea name="description" label="Descrição" required maxLength={2000} value={value.description} disabled={coreLocked} onChange={e=>set('description',e.target.value)} error={state.errors.description}/>
      <Field name="address" label="Endereço" required maxLength={500} value={value.address} disabled={coreLocked} onChange={e=>set('address',e.target.value)} error={state.errors.address}/>
      <Categories options={categories} value={value.category_ids} disabled={coreLocked} onChange={ids=>setValue(v=>({...v,category_ids:ids}))} error={state.errors.category_ids}/>
      <button type="button" className="management-action" disabled={coreLocked} onClick={refreshOptions}>Atualizar categorias</button>
      <div className="management-field-grid"><Field name="latitude" label="Latitude" type="number" step="any" required value={value.latitude} disabled={coreLocked} onChange={e=>set('latitude',e.target.value)} error={state.errors.latitude}/><Field name="longitude" label="Longitude" type="number" step="any" required value={value.longitude} disabled={coreLocked} onChange={e=>set('longitude',e.target.value)} error={state.errors.longitude}/></div>
      <div className="catalog-map"><SpotMapPicker latitude={coordinate(value.latitude,90)} longitude={coordinate(value.longitude,180)} fallbackCenter={null} onChange={(latitude,longitude)=>{if(!coreLocked)setValue(v=>({...v,latitude:String(latitude),longitude:String(longitude)}));}}/></div>
      <p className="text-caption text-foreground-muted">Escolha no mapa ou informe as coordenadas. A posição não utiliza a localização do operador.</p>
      <Field name="image_url" label="URL da imagem" type="url" value={value.image_url} disabled={coreLocked} onChange={e=>set('image_url',e.target.value)} error={state.errors.image_url} hint="Use uma URL HTTP ou HTTPS. Não há envio de arquivo."/>
      <div className="management-field-grid"><Field name="duration_minutes" label="Duração da visita (minutos)" type="number" min={1} step={1} value={value.duration_minutes} disabled={coreLocked} onChange={e=>set('duration_minutes',e.target.value)} error={state.errors.duration_minutes}/><Field name="tolerance_radius_m" label="Raio de tolerância (metros)" type="number" min={1} step={1} value={value.tolerance_radius_m} disabled={coreLocked} onChange={e=>set('tolerance_radius_m',e.target.value)} error={state.errors.tolerance_radius_m} hint="Em branco na criação: usar a configuração do servidor."/></div>
      <ScheduleEditor value={schedule} onChange={setSchedule} disabled={locked} error={state.errors.schedule} timezone={original?.timezone??publicConfig.timezone}/>
      {partial&&<p role="status" className="notice-card">Os dados do ponto foram salvos. Há horários pendentes; salve novamente para enviar somente o que falta. O ponto não será recriado. {knownId&&<Link href={'/admin/pontos/'+encodeURIComponent(knownId)}>Consultar ponto salvo</Link>}</p>}
      <SaveFeedback state={state} read={async()=>{if(knownId){const found=await fetchSpot(knownId);return `Ponto encontrado: ${found.name}, com ${found.schedule.length} intervalos. Consulte o cadastro salvo antes de repetir.`;}const found=(await fetchSpots()).filter(s=>s.name===value.name.trim());return found.length?'Há pontos com este nome. Volte à lista e confira antes de repetir a criação.':'Nenhum ponto com este nome foi encontrado. Aguarde e consulte novamente antes de repetir.';}}/>
      <FormActions pending={state.pending} disabled={state.uncertain} back="/admin/pontos" label={partial?'Salvar horários pendentes':original?'Salvar alterações':'Criar ponto'}/>
    </form><aside className="form-stack"><div className="notice-card"><h2>Um destino bem informado</h2><p>Novos pontos começam abertos. Horários e status são informações distintas.</p><p>Fechar permanentemente ou remover um ponto altera a composição das rotas. O servidor reconcilia o progresso dos turistas.</p></div>{original&&<RecordActions kind="spots" id={original.id} name={original.name} spot={original} onChange={reload}/>}</aside></div>
  </section>;
}
