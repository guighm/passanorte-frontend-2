"use client";
import Link from 'next/link';
import { useId, useRef, useState, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/shared/components/Button';
import ConfirmDeleteDialog from '@/shared/components/ConfirmDeleteDialog';
import { Feedback } from '@/features/panel-management/components';
import { useFormSave } from '@/features/panel-management/use-form-save';
import { removeRecord,useRefreshCatalog,fetchSpots,fetchEvents,fetchRoutes,saveSpotStatus } from '@/features/catalog/api';
import { catalogPaths,statusLabels,type Category,type CatalogKind,type Spot } from '@/features/catalog/model';

export function TextArea({label,error,...props}:TextareaHTMLAttributes<HTMLTextAreaElement>&{label:string;error?:string}){
  const id=useId();return <div><label htmlFor={id}>{label}</label><textarea {...props} id={id} rows={4} aria-invalid={!!error} aria-describedby={error?id+'-error':undefined}/>{error&&<p id={id+'-error'} className="field-error">{error}</p>}</div>;
}
export function Select({label,error,children,...props}:SelectHTMLAttributes<HTMLSelectElement>&{label:string;error?:string;children:ReactNode}){
  const id=useId();return <div><label htmlFor={id}>{label}</label><select {...props} id={id} aria-invalid={!!error} aria-describedby={error?id+'-error':undefined}>{children}</select>{error&&<p id={id+'-error'} className="field-error">{error}</p>}</div>;
}
export function Categories({options,value,onChange,error,disabled}:{options:Category[];value:string[];onChange:(ids:string[])=>void;error?:string;disabled?:boolean}){
  const id=useId();const missing=value.filter(key=>!options.some(c=>c.id===key));
  return <fieldset className="catalog-options" disabled={disabled} aria-describedby={error?id:undefined}><legend>Categorias</legend>
    {!options.length&&<p>Nenhuma categoria ativa disponível.</p>}
    {[...options,...missing.map(key=>({id:key,name:key+' — indisponível'}))].map(c=><label key={c.id}><input type="checkbox" name="category_ids" value={c.id} checked={value.includes(c.id)} onChange={e=>onChange(e.target.checked?[...value,c.id]:value.filter(key=>key!==c.id))}/>{c.name}</label>)}
    {error&&<p id={id} className="field-error" role="alert">{error}</p>}
  </fieldset>;
}
export function SaveFeedback({state,read}:{state:ReturnType<typeof useFormSave>;read:()=>Promise<string>}){
  return <><Feedback message={state.message}/><Feedback message={state.success} success/>{state.uncertain&&<div className="notice-card"><p>A resposta não confirmou o resultado. Consulte o servidor antes de decidir por uma nova tentativa.</p><Button variant="secondary" disabled={state.pending} onClick={()=>void state.check(read)}>Consultar servidor</Button>{state.checked&&<Button variant="secondary" onClick={state.allowRetry}>Conferi os dados, permitir nova tentativa</Button>}</div>}</>;
}
export function RecordActions({kind,id,name,spot,onChange}:{kind:CatalogKind;id:string;name:string;spot?:Spot;onChange?:()=>Promise<unknown>}){
  const router=useRouter(),refresh=useRefreshCatalog(),form=useRef<HTMLFormElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const state=useFormSave('catalog',form);const [action,setAction]=useState<'delete'|Spot['status']|null>(null);
  const [target,setTarget]=useState<Spot['status']>('temporarily_closed');
  const lookup=async()=>{
    const list=kind==='spots'?await fetchSpots():kind==='events'?await fetchEvents():await fetchRoutes();
    const found=list.find(item=>item.id===id);await refresh();await onChange?.();
    return found?'O cadastro ainda existe. Confira seus dados atualizados antes de repetir a operação.':'O cadastro não está na lista administrativa. Não repita a remoção.';
  };
  return <section className="notice-card form-stack"><h2>Situação do cadastro</h2>
    {spot&&<><p>{statusLabels[spot.status]}</p>{spot.status==='permanently_closed'?<p>O fechamento é permanente e não pode ser revertido.</p>:<><Select label="Novo status" value={target} onChange={e=>setTarget(e.target.value as Spot['status'])} disabled={state.pending||state.uncertain}>
      {Object.entries(statusLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </Select><Button disabled={state.pending||state.uncertain||target===spot.status} variant="secondary" onClick={()=>setAction(target)}>Alterar status</Button></>}</>}
    <Button ref={trigger} variant="danger" disabled={state.pending||state.uncertain} onClick={()=>setAction('delete')}>Remover {kind==='spots'?'ponto':kind==='events'?'evento':'rota'}</Button>
    <SaveFeedback state={state} read={lookup}/>
    {action&&<ConfirmDeleteDialog title={action==='delete'?`Remover ${name}?`:`Alterar status de ${name}?`} description={action==='delete'?(kind==='events'?'O evento será excluído. Esta ação não pode ser desfeita.':kind==='spots'?'O ponto será removido e retirado das rotas. A remoção não possui restauração pública.':'A rota será removida. Para apenas ocultá-la, desative-a no formulário. A remoção não pode ser desfeita.'):
      action==='permanently_closed'?'O fechamento é definitivo e retira o ponto das rotas. O progresso será reconciliado pelo servidor.':`O ponto ficará como “${statusLabels[action]}”.`}
      pending={state.pending} errorMessage={state.message||null} confirmLabel="Confirmar" onClose={()=>{if(!state.pending)setAction(null);}} returnFocus={trigger}
      onConfirm={()=>void state.run(async()=>{if(action==='delete')await removeRecord(kind,id);else await saveSpotStatus(id,action);},async()=>{const removed=action==='delete';setAction(null);await refresh();if(removed)router.replace(catalogPaths[kind]);else await onChange?.();}).then(()=>setAction(null))}/>}</section>;
}
export function FormActions({pending,disabled,back,label='Salvar alterações'}:{pending:boolean;disabled?:boolean;back:string;label?:string}){
  return <div className="management-form-actions"><Button type="submit" disabled={pending||disabled}>{pending?'Salvando…':label}</Button><Link href={back} className="quiet-button">Voltar à lista</Link></div>;
}
