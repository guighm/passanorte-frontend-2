"use client";
import Link from 'next/link';
import { Fragment, useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useSession } from '@/features/auth/components/SessionProvider';
import { sessionGeneration } from '@/features/auth/session';
import Button from '@/shared/components/Button';
import ConfirmDeleteDialog from '@/shared/components/ConfirmDeleteDialog';
import { changeStatus, fetchPartners, fetchUsers, useRefreshManagement } from './api';
import { managementFailure } from './feedback';

export function StatusBadge({active}: {active:boolean}) {
  return <span className={active ? 'management-status active' : 'management-status inactive'}>{active?'Ativo':'Inativo'}</span>;
}
export function Field({name,label,error,hint,...props}: InputHTMLAttributes<HTMLInputElement> & {name:string;label:string;error?:string;hint?:string}) {
  const id = useId();
  return <div><label htmlFor={id}>{label}</label><input {...props} id={id} name={name} aria-invalid={!!error} aria-describedby={[error?id+'-error':'',hint?id+'-hint':''].filter(Boolean).join(' ') || undefined}/>
    {hint && <p id={id+'-hint'} className="text-caption text-foreground-muted">{hint}</p>}
    {error && <p id={id+'-error'} data-field-error={name} className="field-error">{error}</p>}</div>;
}
export function Feedback({message,success=false}: {message:string;success?:boolean}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(()=>{if(message && !success) ref.current?.focus();},[message,success]);
  return message ? <p ref={ref} tabIndex={-1} className={success?'feedback-success':'feedback-error'} role={success?'status':'alert'}>{message}</p> : null;
}
export function QueryState({loading,error,notFound,onRetry,back}: {loading?:boolean;error?:unknown;notFound?:boolean;onRetry?:()=>void;back?:string}) {
  if (loading) return <p className="notice-card" role="status">Carregando cadastros…</p>;
  return <section className="empty-module"><h2>{notFound?'Cadastro não encontrado':'Não foi possível carregar'}</h2>
    <p role="alert">{notFound?'Confira o endereço ou volte à lista de cadastros.':managementFailure(error,'user').message}</p>
    {onRetry && <Button onClick={onRetry}>Tentar novamente</Button>}{back && <Link href={back} className="quiet-button">Voltar à lista</Link>}</section>;
}
export function AdminOnly({children}: {children:ReactNode}) {
  const session=useSession();
  return session?.operator.role==='admin' ? <Fragment key={sessionGeneration()}>{children}</Fragment> : null;
}
export function StatusAction({kind,id,name,active,partnerActive=true,onDone}: {
  kind:'partners'|'panel-users';id:string;name:string;active:boolean;partnerActive?:boolean;onDone:()=>void;
}) {
  const session=useSession(); const refresh=useRefreshManagement();
  const [open,setOpen]=useState(false),[pending,setPending]=useState(false),[error,setError]=useState('');
  const [uncertain,setUncertain]=useState(false);const busy=useRef(false);
  const trigger=useRef<HTMLButtonElement>(null);
  const self=kind==='panel-users' && session?.operator.id===id;
  async function confirm() {
    if(busy.current)return;busy.current=true;setPending(true);setError('');
    try {
      if(uncertain){
        const items=kind==='partners'?await fetchPartners():await fetchUsers();
        const found=items.find(item=>item.id===id);
        await refresh(kind,id);
        if(found?.is_active===!active){setUncertain(false);setOpen(false);onDone();}
        else {setUncertain(false);setError('O estado foi consultado. A tentativa anterior pode ainda estar em processamento. Confira a lista antes de confirmar uma nova operação.');}
        return;
      }
      await changeStatus(kind,id,!active);
      setUncertain(false);setOpen(false);onDone();
      await refresh(kind,id);
    } catch(e) {const failure=managementFailure(e,kind==='partners'?'partner':'user',!uncertain);setError(failure.message);if(failure.uncertain)setUncertain(true);}
    finally{busy.current=false;setPending(false);}
  }
  return <><button ref={trigger} className="management-action" disabled={self || (!active&&!partnerActive)} title={self?'Você não pode desativar sua própria conta.':!active&&!partnerActive?'Reative o parceiro ou altere o vínculo antes de reativar o fornecedor.':undefined}
    onClick={()=>{setError(uncertain?'A operação anterior não foi confirmada. Consulte o estado antes de decidir por uma nova tentativa.':'');setOpen(true);}}>{active?'Desativar':'Reativar'}</button>
    {open && <ConfirmDeleteDialog title={(active?'Desativar ':'Reativar ')+name+'?'}
      description={kind==='partners'?(active?'O histórico será preservado. Fornecedores deste parceiro terão o acesso afetado e seus cupons deixarão de estar disponíveis para novos resgates.':'O parceiro voltará a ficar disponível para vínculos e novas ofertas.'):
      active?'O histórico será preservado e os tokens de renovação serão revogados. Acessos já emitidos podem continuar válidos até expirar.':'O usuário poderá voltar a acessar o painel, conforme seu perfil e vínculo.'}
      pending={pending} errorMessage={error || null} onConfirm={()=>void confirm()} onClose={()=>setOpen(false)} returnFocus={trigger}
      confirmLabel={uncertain?'Consultar estado':active?'Confirmar desativação':'Confirmar reativação'} pendingLabel={uncertain?'Consultando…':'Aplicando…'}/>}
  </>;
}
