"use client";
import { useEffect, useRef, useState, type RefObject } from 'react';
import { managementFailure } from './feedback';
import type { FieldErrors } from './model';

export function useFormSave(domain:'partner'|'user'|'catalog'|'coupon', form:RefObject<HTMLFormElement|null>) {
  const [pending,setPending]=useState(false),[message,setMessage]=useState(''),[success,setSuccess]=useState('');
  const [errors,setErrors]=useState<FieldErrors>({}),[uncertain,setUncertain]=useState(false);
  const [checked,setChecked]=useState(false);const busy=useRef(false);
  function focusField(name:string) { form.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus(); }
  useEffect(()=>{
    const first=Object.keys(errors)[0];
    if(first)form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  },[errors,form]);
  function validate(fields:FieldErrors) {
    setErrors(fields);setMessage('');setSuccess('');
    const first=Object.keys(fields)[0];
    if(first){focusField(first);return false;}
    return true;
  }
  async function run<T>(write:()=>Promise<T>,confirmed:(result:T)=>Promise<void>) {
    if(busy.current || uncertain)return;
    busy.current=true;setPending(true);setMessage('');setSuccess('');
    let saved=false;
    try {
      const result=await write();saved=true;
      await confirmed(result);
      setSuccess('Cadastro salvo.');
    } catch(e) {
      if(saved){setSuccess('Cadastro salvo.');setMessage('Não foi possível atualizar a consulta. Reabra o cadastro para conferir os dados.');return;}
      const failure=managementFailure(e,domain,true);setErrors(failure.fields);setMessage(failure.message);setUncertain(failure.uncertain);setChecked(false);
      const first=Object.keys(failure.fields)[0];if(first)focusField(first);
    } finally{busy.current=false;setPending(false);}
  }
  async function check(read:()=>Promise<string>) {
    if(busy.current)return;busy.current=true;setPending(true);setMessage('');
    try{setMessage(await read());setChecked(true);}catch(e){setMessage(managementFailure(e,domain).message);}
    finally{busy.current=false;setPending(false);}
  }
  return {pending,message,success,errors,uncertain,checked,validate,run,check,setSuccess,
    allowRetry:()=>{setUncertain(false);setChecked(false);setMessage('Confira os dados antes de salvar novamente.');}};
}
