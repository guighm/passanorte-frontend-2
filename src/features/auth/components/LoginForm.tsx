"use client";
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { login } from '@/features/auth/session';
import { safeDestination } from '@/features/auth/guards';
import { useSession, useSessionStatus, usePersistenceWarning } from './SessionProvider';
import Button from '@/shared/components/Button';
import { INVALID_EMAIL_MESSAGE, isValidLoginEmail, loginErrorMessage } from '@/features/auth/api/login-feedback';
export default function LoginForm() {
  const status = useSessionStatus(); const warning = usePersistenceWarning();
  const router = useRouter(); const params = useSearchParams(); const session = useSession();
  const [error, setError] = useState(''); const [pending, setPending] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const busy = useRef(false); const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (session) router.replace(safeDestination(params.get('next'), session.operator.role)); }, [session, router, params]);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy.current) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    const invalidEmail = !isValidLoginEmail(email);
    setError('');
    setEmailError(invalidEmail ? INVALID_EMAIL_MESSAGE : '');
    setPasswordError(!password ? 'Insira sua senha' : '');
    if (invalidEmail || !password) {
      (invalidEmail ? emailInput : passwordInput).current?.focus();
      return;
    }
    busy.current = true;
    setPending(true); setError('');
    try {
      const operator = await login(email, password);
      router.replace(safeDestination(params.get('next'), operator.role));
    } catch (e) { setError(loginErrorMessage(e)); }
    finally { busy.current = false; setPending(false); }
  }
  if (status === 'restoring') return <p role="status">Restaurando sua sessão…</p>;
  return <form noValidate onSubmit={submit} className="form-stack" aria-busy={pending}>
    {params.get('reason') === 'session-expired' && <p role="status">Sua sessão foi encerrada. Entre novamente.</p>}
    {params.get('reason') === 'logout-unconfirmed' && <p role="status">Você saiu deste painel. Não foi possível confirmar a revogação no servidor.</p>}
    <div><label htmlFor="email">E-mail</label><input ref={emailInput} id="email" name="email" type="email" autoComplete="username" required disabled={pending} placeholder="seu@email.com"
      aria-invalid={!!emailError} aria-describedby={emailError ? 'email-error' : undefined}
      onBlur={e => { if (e.target.value) setEmailError(isValidLoginEmail(e.target.value) ? '' : INVALID_EMAIL_MESSAGE); }}
      onChange={() => { setEmailError(''); setError(''); }} />
      {emailError && <p id="email-error" className="field-error" role="alert">{emailError}</p>}</div>
    <div><label htmlFor="password">Senha</label><input ref={passwordInput} id="password" name="password" type="password" autoComplete="current-password" required disabled={pending}
      aria-invalid={!!passwordError} aria-describedby={passwordError ? 'password-error' : undefined}
      onChange={() => { setPasswordError(''); setError(''); }} />
      {passwordError && <p id="password-error" className="field-error" role="alert">{passwordError}</p>}</div>
    {error && <p ref={alert} tabIndex={-1} className="feedback-error" role="alert">{error}</p>}
    <Button type="submit" disabled={pending} className="w-full">{pending ? 'Entrando…' : 'Entrar no painel'}</Button>
    <p className="text-caption text-foreground-muted">{warning || 'Sua sessão será restaurada neste navegador enquanto o acesso permanecer válido. Use Sair para encerrar em todas as abas.'}</p>
  </form>;
}
