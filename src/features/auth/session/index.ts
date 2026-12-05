"use client";
import type { Operator, PanelSession, TokenResponse } from "@/features/auth/types";
import { apiUrl } from "@/shared/lib/config";
import { classifyApiErrorResponse } from "@/shared/lib/api-error";
import { ApiRequestError, AuthInvalidCredentialsError, AuthorizationDeniedError, ContractViolationError, SessionEndedError } from "@/features/auth/api/errors";
import { persistence, type RefreshRecord } from '@/features/auth/session/persistence';
let session: PanelSession | null = null;
let refreshToken: string | null = null;
let identity: string | null = null;
let generation = 0;
let renewal: Promise<PanelSession> | null = null;
let renewalGeneration = -1;
let restoration: Promise<void> | null = null;
let status: 'restoring' | 'authenticated' | 'anonymous' = 'restoring';
let persistent: boolean | undefined;
let retryAt = 0;
const listeners = new Set<() => void>();
export const getSession = () => session;
export const serverSession = () => null;
export const getSessionStatus = () => status;
export const serverSessionStatus = () => 'restoring' as const;
export const getPersistenceWarning = () => persistent === false ? 'Neste navegador, será necessário entrar novamente ao recarregar ou fechar a página.' : '';
export const serverPersistenceWarning = () => '';
export const sessionGeneration = () => generation;
export function subscribeSession(listener: () => void) {
  listeners.add(listener); return () => { listeners.delete(listener); };
}
function publish() { listeners.forEach(listener => listener()); }
function canPersist() { return persistent ??= persistence.available(); }
function reset() {
  generation++; session = null; refreshToken = null; identity = null;
  status = 'anonymous'; publish();
}
export function clearSession() {
  const id = identity;
  reset();
  if (persistent && id) void persistence.lock(async () => {
    if (persistence.read()?.id === id) persistence.remove();
  }).catch(() => {});
}
export function updateOperator(operator: Operator) {
  if (session) { session = { ...session, operator }; publish(); }
}
function commit(tokens: TokenResponse, operator: Operator, id: string) {
  refreshToken = tokens.refresh_token; identity = id;
  session = { accessToken: tokens.access_token, operator, expiresAt: Date.now() + tokens.expires_in * 1000 };
  status = 'authenticated'; publish();
  return session;
}
async function me(access: string) {
  const result = await sessionRequest('/me', { headers: { Authorization: 'Bearer ' + access } });
  if (!result.ok) await classifyApiErrorResponse(result, '/me');
  return parseOperator(await result.json());
}
function record(id: string, token: string, pending = false): RefreshRecord {
  return { version: 1, id, refresh_token: token, pending };
}
function exclusive<T>(operation: () => Promise<T>): Promise<T> {
  return canPersist() ? persistence.lock(operation) : operation();
}
export function parseTokens(value: unknown): TokenResponse {
  const t = value as TokenResponse | null;
  if (!t || typeof t.access_token !== 'string' || !t.access_token || typeof t.refresh_token !== 'string' || !t.refresh_token ||
      t.token_type !== 'bearer' || !Number.isFinite(t.expires_in) || t.expires_in <= 0)
    throw new ContractViolationError("Resposta de sessão inválida. Entre novamente.");
  return t;
}
export function parseOperator(value: unknown): Operator {
  const me = value as Operator | null;
  if (!me || !['admin', 'supplier'].includes(me.role)) throw new AuthorizationDeniedError();
  if (['id', 'name', 'surname', 'email', 'country_of_origin'].some(key => typeof (me as unknown as Record<string, unknown>)[key] !== 'string') ||
      !(me.partner_id === null || typeof me.partner_id === 'string') || (me.role === 'supplier' && !me.partner_id))
    throw new ContractViolationError("Perfil recebido fora do contrato do painel.");
  return me;
}
export async function sessionRequest(path: string, init: RequestInit): Promise<Response> {
  if (Date.now() < retryAt) throw new ApiRequestError(429, 'rate_limited', 'Limite de solicitações atingido. Aguarde antes de tentar novamente.');
  try {
    const response = await fetch(apiUrl(path), { ...init, credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: init.signal ?? AbortSignal.timeout(12000) });
    if (response.status === 429) {
      const header = response.headers.get('Retry-After');
      const seconds = header && /^\d+$/.test(header) ? Number(header) : NaN;
      const date = header ? Date.parse(header) : NaN;
      retryAt = Number.isFinite(seconds) ? Date.now() + seconds * 1000 : Number.isFinite(date) ? Math.max(Date.now() + 1000, date) : Date.now() + 30000;
    }
    return response;
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new Error("Não foi possível comunicar com a API. Verifique conexão, certificado HTTPS e configuração de CORS. O resultado da operação pode ser desconhecido.");
  }
}
async function revoke(refresh_token: string) {
  const response = await sessionRequest('/session', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token }) });
  if (!response.ok) await classifyApiErrorResponse(response, '/session');
}
export async function login(email: string, password: string): Promise<Operator> {
  reset();
  const attempt = generation;
  return exclusive(async () => {
    if (generation !== attempt) throw new SessionEndedError();
    if (persistent) persistence.remove();
    const response = await sessionRequest('/session', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, panel: true }) });
    if (response.status === 401) throw new AuthInvalidCredentialsError();
    if (!response.ok) await classifyApiErrorResponse(response, '/session');
    const tokens = parseTokens(await response.json());
    try {
      const operator = await me(tokens.access_token);
      if (generation !== attempt) throw new SessionEndedError();
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
      if (persistent) persistence.write(record(id, tokens.refresh_token));
      commit(tokens, operator, id);
      return operator;
    } catch (error) {
      await revoke(tokens.refresh_token).catch(() => {});
      throw error;
    }
  });
}
export async function logout(): Promise<boolean> {
  const id = identity, token = refreshToken, pending = renewal;
  reset();
  // The outstanding rotation must settle before revoking its successor.
  if (pending) await pending.catch(() => {});
  return exclusive(async () => {
    try {
      const stored = persistent ? persistence.read() : null;
      if (persistent && stored?.id !== id) return !pending;
      if (persistent) persistence.remove();
      const latest = persistent ? (stored?.pending ? null : stored?.refresh_token) : pending ? null : token;
      if (latest) await revoke(latest);
      return !pending && !stored?.pending;
    } catch { return false; }
  }).catch(() => false);
}
function rotate(restoring: boolean): Promise<PanelSession> {
  if (renewal && renewalGeneration === generation) return renewal;
  const attempt = generation, current = session, expectedId = identity;
  const operation = exclusive(async () => {
    let id = expectedId;
    let rotated: TokenResponse | undefined;
    try {
      if (generation !== attempt) throw new SessionEndedError();
      const stored = persistent ? persistence.read() : null;
      if (persistent) {
        if (!stored || stored.pending || (!restoring && stored.id !== expectedId)) throw new SessionEndedError();
        id = stored.id;
        persistence.write({ ...stored, pending: true });
      }
      const token = persistent ? stored?.refresh_token : refreshToken;
      if (!token || !id) throw new SessionEndedError();
      const response = await sessionRequest('/session/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: token }) });
      if (!response.ok) await classifyApiErrorResponse(response, '/session/refresh');
      rotated = parseTokens(await response.json());
      const operator = restoring || !current ? await me(rotated.access_token) : current.operator;
      if (generation !== attempt) throw new SessionEndedError();
      if (persistent) persistence.write(record(id, rotated.refresh_token));
      return commit(rotated, operator, id);
    } catch {
      if (persistent) {
        try {
          const stored = persistence.read();
          if (stored && (stored.id === id || (restoring && stored.pending))) persistence.remove();
        } catch { /* An unreadable store must never trigger a retry of a consumed token. */ }
      }
      if (rotated) await revoke(rotated.refresh_token).catch(() => {});
      if (generation === attempt) reset();
      throw new SessionEndedError();
    }
  }).catch(error => {
    if (generation === attempt && status !== 'anonymous') reset();
    throw error;
  });
  renewal = operation; renewalGeneration = attempt;
  void operation.finally(() => { if (renewal === operation) renewal = null; }).catch(() => {});
  return operation;
}
export function refreshSession(): Promise<PanelSession> {
  if (!session) return Promise.reject(new SessionEndedError());
  return rotate(false);
}
export function restoreSession(): Promise<void> {
  if (restoration) return restoration;
  if (status !== 'restoring') return Promise.resolve();
  const operation = (async () => {
    if (!canPersist()) { reset(); return; }
    await rotate(true).catch(() => {});
  })();
  restoration = operation;
  void operation.finally(() => { if (restoration === operation) restoration = null; }).catch(() => {});
  return operation;
}
export function listenForSessionChanges() {
  const sync = (event: StorageEvent) => {
    if (!persistent || (event.key !== null && event.key !== persistence.key)) return;
    try {
      // Read the current record, not a queued event's obsolete value.
      const stored = persistence.read();
      if (!stored) { if (identity) reset(); return; }
      if (stored.id === identity || status === 'restoring') return;
      if (stored.pending) return;
      reset(); status = 'restoring'; publish();
      void restoreSession();
    } catch { reset(); }
  };
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
}
