"use client";
import Link from 'next/link';
import { useRef,useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/shared/components/Button';
import { AdminOnly,Field,QueryState } from '@/features/panel-management/components';
import { useFormSave } from '@/features/panel-management/use-form-save';
import { Categories,TextArea,Select,SaveFeedback,FormActions,RecordActions } from '@/features/catalog/components';
import { useRoutes,useSpots,useCategories,saveRoute,fetchRoutes,useRefreshCatalog } from '@/features/catalog/api';
import { routePayload,validateRoute,changedFields,statusLabels,type Spot,type TouristRoute,type RouteInput,type Category } from '@/features/catalog/model';
const empty:RouteInput={name:'',description:'',points:[],category_ids:[],reward_amount:'0',is_active:true};
function initial(route?:TouristRoute):RouteInput{return route?{...route,description:route.description??'',reward_amount:String(route.reward_amount)}:empty;}
export default function RouteEditor({id}:{id?:string}){return <AdminOnly><Load id={id}/></AdminOnly>;}
function Load({id}:{id?:string}){
  const routes=useRoutes(!!id),spots=useSpots(),categories=useCategories();
  if((id&&routes.isPending)||spots.isPending||categories.isPending)return <QueryState loading/>;
  if((id&&routes.isError&&!routes.data)||(spots.isError&&!spots.data)||(categories.isError&&!categories.data))return <QueryState error={routes.error??spots.error??categories.error} back="/admin/rotas" onRetry={()=>{if(id)void routes.refetch();void spots.refetch();void categories.refetch();}}/>;
  const original=routes.data?.find(route=>route.id===id);if(id&&!original)return <QueryState notFound back="/admin/rotas"/>;
  return <RouteForm key={id??'new'} original={original} spots={spots.data??[]} categories={categories.data??[]} refreshOptions={()=>{void spots.refetch();void categories.refetch();}}/>;
}
function RouteForm({original,spots,categories,refreshOptions}:{original?:TouristRoute;spots:Spot[];categories:Category[];refreshOptions:()=>void}){
  const router=useRouter(),refresh=useRefreshCatalog(),form=useRef<HTMLFormElement>(null),state=useFormSave('catalog',form);
  const [value,setValue]=useState(()=>initial(original)),[selected,setSelected]=useState('');const baseline=useRef(original?routePayload(initial(original)):undefined);
  const locked=state.pending||state.uncertain;
  function move(index:number,offset:number){const next=[...value.points];[next[index],next[index+offset]]=[next[index+offset],next[index]];setValue(v=>({...v,points:next}));}
  async function submit(event:FormEvent){
    event.preventDefault();if(!state.validate(validateRoute(value,spots,categories)))return;
    const body=routePayload(value),delta=changedFields(body,baseline.current);if(!Object.keys(delta).length){state.setSuccess('Nenhuma alteração para salvar.');return;}
    await state.run(()=>saveRoute(delta,original?.id),async result=>{baseline.current=routePayload(initial(result));setValue(initial(result));if(!original){setValue(empty);baseline.current=undefined;setSelected('');router.replace('/admin/rotas/'+encodeURIComponent(result.id));}await refresh();});
  }
  return <section className="page-stack"><div><Link href="/admin/rotas" className="management-back">Rotas turísticas</Link><h1>{original?'Editar rota':'Nova rota'}</h1><p className="text-foreground-muted">Defina os pontos na ordem em que serão apresentados.</p></div><div className="catalog-editor"><form ref={form} noValidate className="profile-card form-stack" onSubmit={submit} aria-busy={state.pending}>
    <h2>Dados da rota</h2><Field name="name" label="Nome da rota" required maxLength={255} value={value.name} disabled={locked} onChange={e=>setValue(v=>({...v,name:e.target.value}))} error={state.errors.name}/>
    <TextArea name="description" label="Descrição (opcional)" value={value.description} disabled={locked} onChange={e=>setValue(v=>({...v,description:e.target.value}))}/>
    <Categories options={categories} value={value.category_ids} disabled={locked} onChange={category_ids=>setValue(v=>({...v,category_ids}))} error={state.errors.category_ids}/>
    <fieldset disabled={locked} className="catalog-options"><legend>Pontos da rota, em ordem</legend>
      <Select name="points" label="Adicionar ponto" value={selected} onChange={e=>setSelected(e.target.value)} error={state.errors.points}><option value="">Selecione um ponto disponível</option>{spots.filter(s=>s.status!=='permanently_closed'&&!value.points.includes(s.id)).map(s=><option key={s.id} value={s.id}>{s.name} · {statusLabels[s.status]}</option>)}</Select>
      <div className="management-form-actions"><Button variant="secondary" disabled={!selected||value.points.length>=100} onClick={()=>{if(selected&&!value.points.includes(selected)){setValue(v=>({...v,points:[...v.points,selected]}));setSelected('');}}}>Adicionar à rota</Button><Button variant="secondary" onClick={refreshOptions}>Atualizar opções</Button></div>
      {!value.points.length&&<p>Adicione pelo menos dois pontos distintos.</p>}
      <ol className="catalog-route-points">{value.points.map((id,index)=>{const spot=spots.find(s=>s.id===id);return <li key={id}><div><strong>{index+1}. {spot?.name??id}</strong><p>{spot?statusLabels[spot.status]:'Ponto removido ou indisponível — substitua antes de salvar'}</p></div><div className="management-actions"><Button variant="secondary" disabled={index===0} aria-label={`Mover ${spot?.name??id} para cima`} onClick={()=>move(index,-1)}>↑</Button><Button variant="secondary" disabled={index===value.points.length-1} aria-label={`Mover ${spot?.name??id} para baixo`} onClick={()=>move(index,1)}>↓</Button><Button variant="secondary" aria-label={`Remover ${spot?.name??id} da rota`} onClick={()=>setValue(v=>({...v,points:v.points.filter(key=>key!==id)}))}>Remover</Button></div></li>;})}</ol>
    </fieldset>
    <Field name="reward_amount" label="Guaranás de recompensa" type="number" min={0} max={2147483647} step={1} value={value.reward_amount} disabled={locked} onChange={e=>setValue(v=>({...v,reward_amount:e.target.value}))} error={state.errors.reward_amount}/>
    <label className="catalog-check"><input type="checkbox" checked={value.is_active} disabled={locked} onChange={e=>setValue(v=>({...v,is_active:e.target.checked}))}/>Rota ativa</label>
    <SaveFeedback state={state} read={async()=>{const found=(await fetchRoutes()).filter(r=>original?r.id===original.id:r.name===value.name.trim());return found.length?'Há uma rota correspondente. Confira a composição e a situação na lista antes de repetir.':'A rota não foi encontrada. Aguarde e consulte novamente antes de repetir.';}}/>
    <FormActions pending={state.pending} disabled={state.uncertain} back="/admin/rotas" label={original?'Salvar alterações':'Criar rota'}/>
  </form><aside className="form-stack"><div className="notice-card"><h2>Percursos com propósito</h2><p>Desativar uma rota é reversível. Removê-la não possui restauração pública.</p><p>Pontos temporariamente fechados podem compor a rota. Pontos removidos ou permanentemente fechados precisam ser substituídos.</p><p>Alterar a composição pode afetar o progresso dos turistas. Créditos e conclusões são calculados pelo servidor.</p></div>{original&&<RecordActions kind="routes" id={original.id} name={original.name}/>}</aside></div></section>;
}
