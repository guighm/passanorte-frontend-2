"use client";
import { useRef,useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import Button from '@/shared/components/Button';
import { AdminOnly,Field,Feedback } from '@/features/panel-management/components';
import { publicConfig } from '@/shared/lib/config';
import { displayDate } from '@/features/catalog/time';
import { counters,parseLimit,pushFailure,type DeadLetter } from './model';
import { usePushStatus,useDeadLetters,useRefreshPush,retryDelivery,retryState } from './api';

function RetryAction({item,onResult}:{item:DeadLetter;onResult:(message:string,success:boolean)=>void}){
  const refresh=useRefreshPush(),trigger=useRef<HTMLButtonElement>(null),busy=useRef(false);
  const [open,setOpen]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
  const state=retryState(item.id);
  async function confirm(){
    if(busy.current)return;busy.current=true;setPending(true);setError('');
    try{await retryDelivery(item.id);setOpen(false);onResult('Reprocessamento solicitado para '+item.id+'. Estado: pendente. Isso não confirma entrega ou leitura.',true);await refresh();}
    catch(cause){const failure=pushFailure(cause,true);if(failure.refresh){setOpen(false);onResult(failure.message,false);await refresh();}else setError(failure.message);}
    finally{busy.current=false;setPending(false);}
  }
  return <><Button ref={trigger} variant="secondary" disabled={!!state||pending} onClick={()=>{setError('');setOpen(true);}}>Reprocessar entrega</Button>
    {state==='uncertain'&&<p role="status" className="text-caption">Resultado desconhecido. Repetição bloqueada nesta sessão; consulte a fila.</p>}
    {state==='pending'&&!pending&&<p role="status">Solicitação em andamento.</p>}
    <Dialog.Root open={open} onOpenChange={next=>{if(!pending)setOpen(next);}}><Dialog.Portal><Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/30"/>
      <Dialog.Popup finalFocus={trigger} className="fixed left-1/2 top-1/2 z-50 w-11/12 max-w-md -translate-x-1/2 -translate-y-1/2 rounded-md bg-surface p-5 shadow-lg">
        <Dialog.Title className="text-title-2">Reprocessar entrega?</Dialog.Title><Dialog.Description className="text-body text-foreground-muted">A entrega <span className="push-id">{item.id}</span> voltará a pendente, com tentativas zeradas. A ação é auditada e não confirma o recebimento no aparelho nem ativa um provedor desativado.</Dialog.Description>
        <Feedback message={error}/><div className="management-form-actions mt-4"><Button variant="secondary" disabled={pending} onClick={()=>setOpen(false)}>Cancelar</Button><Button disabled={pending||state==='uncertain'} onClick={()=>void confirm()}>{pending?'Solicitando…':'Confirmar reprocessamento'}</Button></div>
      </Dialog.Popup></Dialog.Portal></Dialog.Root>
  </>;
}
function PushContent(){
  const status=usePushStatus(),[limit,setLimit]=useState(100),[draft,setDraft]=useState('100'),letters=useDeadLetters(limit);
  const [limitError,setLimitError]=useState(''),[notice,setNotice]=useState({message:'',success:false});
  const refresh=useRefreshPush();
  return <div className="page-stack">
    <div className="page-heading"><div><p className="eyebrow text-primary">OPERAÇÃO</p><h1>Notificações</h1><p className="text-foreground-muted">Acompanhe o provedor e as entregas push com falha.</p></div><Button variant="secondary" disabled={status.isFetching||letters.isFetching} onClick={()=>void refresh()}>Atualizar dados</Button></div>
    <section className="insights-widget" aria-label="Status do provedor" aria-busy={status.isFetching}><h2>Status do provedor</h2>
      {status.isPending?<p role="status">Consultando provedor…</p>:status.isError?<><Feedback message={pushFailure(status.error).message}/><Button variant="secondary" onClick={()=>void status.refetch()}>Consultar provedor novamente</Button></>:<>
        <p>Provedor: <strong>{status.data.provider}</strong></p>
        {status.data.provider==='disabled'&&<p className="notice-card" role="status">Envio push desativado. Nenhuma entrega real deve ser presumida. Reprocessar a fila não ativa o provedor.</p>}
        <dl className="push-counters">{counters(status.data.deliveries).map(item=><div key={item.status}><dt>{item.label}</dt><dd>{item.count.toLocaleString('pt-BR')}</dd></div>)}</dl>
        <p className="text-caption text-foreground-muted">“Aceitas pelo provedor” (sent) não significa recebimento ou leitura no aparelho. {status.isFetching?'Consultando…':'Consultado em '+displayDate(new Date(status.dataUpdatedAt).toISOString(),publicConfig.timezone)}</p>
      </>}
    </section>
    <section className="insights-widget" aria-label="Fila de falhas"><h2>Fila de falhas</h2><p>Entregas push da aplicação com tentativas esgotadas.</p>
      <form className="form-stack" onSubmit={event=>{event.preventDefault();try{setLimit(parseLimit(draft));setLimitError('');}catch(cause){setLimitError((cause as Error).message);}}}><div className="management-form-actions"><Field name="limit" label="Limite de registros" type="number" min={1} max={500} step={1} value={draft} onChange={event=>setDraft(event.target.value)} error={limitError}/><Button type="submit">Aplicar limite</Button></div></form>
      <p className="text-caption text-foreground-muted">Lista limitada a {limit} registros, sem paginação ou total geral disponível.</p><Feedback message={notice.message} success={notice.success}/>
      {letters.isPending?<p role="status">Carregando fila…</p>:letters.isError?<><Feedback message={pushFailure(letters.error).message}/><Button variant="secondary" onClick={()=>void letters.refetch()}>Consultar fila novamente</Button></>:<>
        <p className="text-caption text-foreground-muted">{letters.data.length} registros carregados. {letters.isFetching?'Consultando…':'Consultado em '+displayDate(new Date(letters.dataUpdatedAt).toISOString(),publicConfig.timezone)}</p>
        {letters.data.length===0?<p>Nenhuma entrega com falha nesta consulta.</p>:<ul className="push-records">{letters.data.map(item=><li key={item.id} className="notice-card"><dl><div><dt>Entrega</dt><dd className="push-id">{item.id}</dd></div><div><dt>Notificação</dt><dd className="push-id">{item.notification_id}</dd></div><div><dt>Tentativas</dt><dd>{item.attempts.toLocaleString('pt-BR')}</dd></div><div><dt>Último erro</dt><dd className="push-error">{item.last_error||'Sem detalhe de erro disponível.'}</dd></div></dl><RetryAction item={item} onResult={(message,success)=>setNotice({message,success})}/></li>)}</ul>}
      </>}
    </section>
  </div>;
}
export default function PushView(){return <AdminOnly><PushContent/></AdminOnly>;}
