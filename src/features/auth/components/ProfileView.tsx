"use client";
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { apiJson } from '@/shared/lib/http';
import { parseOperator, updateOperator } from '@/features/auth/session';
import { useSession } from './SessionProvider';
import { ApiRequestError } from '@/features/auth/api/errors';
import Button from '@/shared/components/Button';
import { roleLabel } from '@/features/auth/guards';
export default function ProfileView() {
  const session = useSession();
  const query = useQuery({ queryKey: ['me', session?.operator.id], queryFn: async ({signal}) => parseOperator((await apiJson('/me', {signal})).data), enabled: !!session, staleTime: 0 });
  if (query.isPending) return <p role="status">Carregando perfil…</p>;
  if (query.isError) return <div className="notice-card" role="alert"><h1>Não foi possível carregar seu perfil</h1><p>{query.error.message}</p><Button onClick={() => void query.refetch()}>Tentar novamente</Button></div>;
  return <ProfileForm key={query.dataUpdatedAt} operator={query.data} />;
}
function ProfileForm({operator}: {operator: ReturnType<typeof parseOperator>}) {
  const [name,setName]=useState(operator.name), [surname,setSurname]=useState(operator.surname), [phone,setPhone]=useState('');
  const [pending,setPending]=useState(false), [error,setError]=useState(''), [success,setSuccess]=useState('');
  const [fields,setFields]=useState<Record<string,string>>({});
  const busy=useRef(false); const form=useRef<HTMLFormElement>(null);
  useEffect(() => { if (error) { const key=Object.keys(fields)[0]; (key ? form.current?.elements.namedItem(key) as HTMLElement : form.current?.querySelector<HTMLElement>('[role=alert]'))?.focus(); } },[error,fields]);
  async function save(event: FormEvent) {
    event.preventDefault(); if(busy.current) return;
    busy.current=true; setPending(true); setError(''); setSuccess(''); setFields({});
    const body: Record<string,string>={};
    if(name !== operator.name) body.name=name.trim();
    if(surname !== operator.surname) body.surname=surname.trim();
    if(phone.trim()) body.phone=phone.trim();
    try {
      if(!Object.keys(body).length) {setSuccess('Nenhuma alteração para salvar.'); return;}
      const result=parseOperator((await apiJson('/me',{method:'PATCH',body:JSON.stringify(body)})).data);
      updateOperator(result); setName(result.name); setSurname(result.surname); setPhone('');
      setSuccess('Perfil atualizado.');
    } catch(e) {
      if(e instanceof ApiRequestError) {
        const errors: Record<string,string>={};
        for(const detail of e.details) {
          const field=detail as {loc?: unknown[]; msg?: string};
          const key=field.loc?.find(part => ['name','surname','phone'].includes(String(part)));
          if(key) errors[String(key)]=field.msg ?? 'Verifique este campo.';
        }
        setFields(errors);
      }
      setError(e instanceof Error ? e.message : 'Não foi possível salvar.');
    } finally {busy.current=false;setPending(false);}
  }
  return <section className="page-stack"><div><p className="eyebrow text-primary">SUA CONTA</p><h1>Meu perfil</h1><p className="text-foreground-muted">Mantenha seus dados de contato atualizados.</p></div>
    <div className="profile-layout"><form ref={form} className="profile-card form-stack" onSubmit={save} aria-busy={pending}>
      <h2>Dados pessoais</h2>
      <div><label htmlFor="name">Nome</label><input id="name" name="name" value={name} onChange={e=>setName(e.target.value)} required maxLength={120} disabled={pending} aria-invalid={!!fields.name} aria-describedby={fields.name?'name-error':undefined}/>{fields.name && <p id="name-error" className="field-error">{fields.name}</p>}</div>
      <div><label htmlFor="surname">Sobrenome</label><input id="surname" name="surname" value={surname} onChange={e=>setSurname(e.target.value)} required maxLength={120} disabled={pending} aria-invalid={!!fields.surname} aria-describedby={fields.surname?'surname-error':undefined}/>{fields.surname && <p id="surname-error" className="field-error">{fields.surname}</p>}</div>
      <div><label htmlFor="phone">Novo telefone <span className="text-foreground-muted">(opcional)</span></label><input id="phone" name="phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} minLength={5} maxLength={40} disabled={pending} aria-invalid={!!fields.phone} aria-describedby="phone-help phone-error"/><p id="phone-help" className="text-caption text-foreground-muted">O telefone atual não está disponível para consulta. Deixe vazio para manter o cadastro.</p><p id="phone-error" className="field-error">{fields.phone}</p></div>
      {error && <p role="alert" tabIndex={-1} className="feedback-error">{error}</p>}
      {success && <p role="status" className="feedback-success">{success}</p>}
      <Button type="submit" disabled={pending}>{pending?'Salvando…':'Salvar alterações'}</Button>
    </form><aside className="notice-card"><h2>Acesso ao painel</h2><dl><dt>E-mail</dt><dd>{operator.email}</dd><dt>Perfil</dt><dd>{roleLabel(operator.role)}</dd></dl><p>A alteração de e-mail e senha não está disponível nesta área.</p></aside></div>
  </section>;
}
