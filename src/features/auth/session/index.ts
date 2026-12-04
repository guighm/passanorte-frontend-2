"use client";
import type { Operator, PanelSession, TokenResponse } from "@/features/auth/types";
import { apiUrl } from "@/shared/lib/config";
import { classifyApiErrorResponse } from "@/shared/lib/api-error";
import { ApiRequestError, AuthInvalidCredentialsError, AuthorizationDeniedError, ContractViolationError, SessionEndedError } from "@/features/auth/api/errors";
// Browser memory only. Each tab has an independent session.
let session: PanelSession | null = null;
let generation = 0;
let renewal: Promise<PanelSession> | null = null;
// Shared per-tab backoff; deliberately not cleared on logout (gateway limit is per IP).
let retryAt = 0;
const listeners = new Set<() => void>();
export const getSession = () => session;
export const serverSession = () => null;
export const sessionGeneration = () => generation;
export function subscribeSession(listener: () => void) {
  listeners.add(listener); return () => { listeners.delete(listener); };
}
function publish() { listeners.forEach(listener => listener()); }
export function clearSession() { generation++; session = null; renewal = null; publish(); }
export function updateOperator(operator: Operator) {
  if (session) { session = { ...session, operator }; publish(); }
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
  clearSession();
  const attempt = generation;
  const response = await sessionRequest('/session', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, panel: true }) });
  if (response.status === 401) throw new AuthInvalidCredentialsError();
  if (!response.ok) await classifyApiErrorResponse(response, '/session');
  const tokens = parseTokens(await response.json());
  try {
    const result = await sessionRequest('/me', { headers: { Authorization: 'Bearer ' + tokens.access_token } });
    if (!result.ok) await classifyApiErrorResponse(result, '/me');
    const operator = parseOperator(await result.json());
    if (generation !== attempt) throw new SessionEndedError();
    session = { tokens, operator, expiresAt: Date.now() + tokens.expires_in * 1000 };
    publish(); return operator;
  } catch (error) {
    void revoke(tokens.refresh_token).catch(() => {});
    throw error;
  }
}
export async function logout(): Promise<boolean> {
  const current = session;
  const pending = renewal;
  clearSession();
  if (!current) return true;
  // In-flight refresh revokes its rotated token when it detects this cleared generation.
  if (pending) { await pending.catch(() => {}); return false; }
  try { await revoke(current.tokens.refresh_token); return true; } catch { return false; }
}
export function refreshSession(): Promise<PanelSession> {
  if (renewal) return renewal;
  const current = session;
  const attempt = generation;
  if (!current) return Promise.reject(new SessionEndedError());
  const operation = (async () => {
    try {
      const response = await sessionRequest('/session/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: current.tokens.refresh_token }) });
      if (!response.ok) await classifyApiErrorResponse(response, '/session/refresh');
      const tokens = parseTokens(await response.json());
      if (generation !== attempt) { void revoke(tokens.refresh_token).catch(() => {}); throw new SessionEndedError(); }
      session = { ...current, tokens, expiresAt: Date.now() + tokens.expires_in * 1000 };
      publish(); return session;
    } catch {
      if (generation === attempt) clearSession();
      throw new SessionEndedError();
    }
  })();
  renewal = operation;
  void operation.finally(() => { if (renewal === operation) renewal = null; }).catch(() => {});
  return operation;
}
