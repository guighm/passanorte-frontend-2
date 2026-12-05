"use client";
import { Fragment,useEffect,useRef,useState,type FormEvent } from 'react';
import Button from '@/shared/components/Button';
import { Field,Feedback } from '@/features/panel-management/components';
import { useSession } from '@/features/auth/components/SessionProvider';
import { sessionGeneration } from '@/features/auth/session';
import { publicConfig } from '@/shared/lib/config';
import { displayDate } from '@/features/catalog/time';
import { codeError,normalizeCode,type ValidationResult } from '@/features/coupons/model';
import { validateCode,useRefreshCoupons } from '@/features/coupons/api';
import { validationFailure } from '@/features/coupons/validation-feedback';
import { createValidationLedger } from '@/features/coupons/validation-ledger';
import QRScanner from '@/features/coupons/QRScanner';
let ledgerGeneration=-1,ledger=createValidationLedger();
function sessionLedger(){const generation=sessionGeneration();if(generation!==ledgerGeneration){ledgerGeneration=generation;ledger=createValidationLedger();}return ledger;}
export default function ValidationView(){
  const session=useSession();if(!session||!['admin','supplier'].includes(session.operator.role))return null;
  return <Fragment key={sessionGeneration()}><ValidationForm supplier={session.operator.role==='supplier'}/></Fragment>;
}
function ValidationForm({supplier}:{supplier:boolean}){
  const [code,setCode]=useState(''),[pending,setPending]=useState(false),[scanning,setScanning]=useState(false),[error,setError]=useState(''),[cameraMessage,setCameraMessage]=useState(''),[fieldError,setFieldError]=useState(''),[result,setResult]=useState<ValidationResult|null>(null),[blocked,setBlocked]=useState(()=>sessionLedger().isBlocked());
  const form=useRef<HTMLFormElement>(null),busy=useRef(false),refresh=useRefreshCoupons();
  useEffect(()=>{const hide=()=>{if(document.visibilityState!=='visible')setScanning(false);};document.addEventListener('visibilitychange',hide);return ()=>document.removeEventListener('visibilitychange',hide);},[]);
  useEffect(()=>{if(fieldError)form.current?.querySelector<HTMLInputElement>('input[name=code]')?.focus();},[fieldError]);
  function read(text:string){setScanning(false);setCode(text.trim());setFieldError(codeError(text)??'');setCameraMessage('Código lido. Confira o conteúdo e confirme a validação.');setError('');setResult(null);form.current?.querySelector<HTMLInputElement>('input[name=code]')?.focus();}
  async function submit(event:FormEvent){
    event.preventDefault();if(busy.current||blocked||result)return;
    const invalid=codeError(code);setFieldError(invalid??'');if(invalid)return;
    const active=sessionLedger(),reason=active.begin(code);if(reason){setError(reason);return;}
    busy.current=true;setPending(true);setScanning(false);setError('');setCameraMessage('');const submitted=normalizeCode(code);
    try{const response=await validateCode(submitted);active.finish(submitted,{confirmed:true});setResult(response);void refresh().catch(()=>{});}
    catch(e){const failure=validationFailure(e);active.finish(submitted,failure);setError(failure.message);setBlocked(failure.blocked);}
    finally{busy.current=false;setPending(false);}
  }
  function next(){setResult(null);setCode('');setError('');setFieldError('');setCameraMessage('');}
  return <section className="page-stack"><div><p className="eyebrow text-primary">ATENDIMENTO</p><h1>Validar cupom</h1><p className="text-foreground-muted">{supplier?'Valide os resgates do seu parceiro.':'Valide resgates de qualquer parceiro, conforme sua permissão administrativa.'}</p></div>
    <div className="catalog-editor"><section className="profile-card form-stack"><h2>Conferir código de resgate</h2><p>A confirmação registra o uso do cupom e não pode ser desfeita.</p>
      {!result&&<><div className="management-form-actions"><Button variant="secondary" disabled={pending||blocked} onClick={()=>{setCameraMessage('');setScanning(v=>!v);}}>{scanning?'Parar câmera':'Ler QR com câmera'}</Button></div>
      {scanning&&<QRScanner onDecoded={read} onUnavailable={message=>{setScanning(false);setCameraMessage(message);}}/>}
      {cameraMessage&&<p className="notice-card" role="status">{cameraMessage}</p>}
      <form ref={form} className="form-stack" noValidate onSubmit={submit} aria-busy={pending}><Field name="code" label="Código do resgate" autoComplete="off" spellCheck={false} autoCapitalize="characters" required value={code} disabled={pending||blocked} onChange={e=>{setScanning(false);setCode(e.target.value);setFieldError('');setError('');}} error={fieldError} hint="Digite ou leia o código. A câmera nunca confirma a operação sozinha."/>
        <Feedback message={error}/><Button type="submit" disabled={pending||blocked}>{pending?'Validando…':'Confirmar validação'}</Button>
      </form></>}
      {result&&<div className="form-stack"><div className="feedback-success" role="status"><h2>Uso confirmado</h2><p>O servidor confirmou o uso deste resgate.</p></div><dl><dt>Resgate</dt><dd>{result.redemption_id}</dd><dt>Utilizado em ({publicConfig.timezone})</dt><dd>{displayDate(result.used_at,publicConfig.timezone)}</dd><dt>Validado por</dt><dd>{result.validated_by}</dd></dl><Button onClick={next}>Validar outro código</Button></div>}
    </section><aside className="notice-card form-stack"><h2>Confirmação responsável</h2><p>Confira o código com o cliente antes de confirmar. Um resgate já utilizado não pode ser usado novamente.</p><p>Se houver falha de conexão, não presuma sucesso nem repita o código. Solicite conferência à administração.</p><p>Esta tela não oferece consulta prévia, histórico de validações ou desfazer.</p></aside></div>
  </section>;
}
