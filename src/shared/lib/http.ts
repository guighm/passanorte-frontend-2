"use client";
import { clearSession, getSession, refreshSession, sessionRequest, sessionGeneration } from "@/features/auth/session";
import { ContractViolationError, SessionEndedError } from "@/features/auth/api/errors";
import { classifyApiErrorResponse } from "@/shared/lib/api-error";
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const generation = sessionGeneration();
  let current = getSession();
  if (!current) throw new SessionEndedError();
  if (current.expiresAt - Date.now() < 30000) current = await refreshSession();
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  headers.set('Authorization', 'Bearer ' + current.tokens.access_token);
  let response = await sessionRequest(path, { ...init, headers });
  if (sessionGeneration() !== generation) throw new SessionEndedError();
  if (response.status === 401) {
    const latest = getSession();
    if (!latest) throw new SessionEndedError();
    current = latest.tokens.access_token !== current.tokens.access_token ? latest : await refreshSession();
    headers.set('Authorization', 'Bearer ' + current.tokens.access_token);
    response = await sessionRequest(path, { ...init, headers });
    if (sessionGeneration() !== generation) throw new SessionEndedError();
    if (response.status === 401) { clearSession(); throw new SessionEndedError(); }
  }
  if (!response.ok) await classifyApiErrorResponse(response, path);
  return response;
}
export async function apiJson<T>(path: string, init: RequestInit = {}): Promise<{status: number; data: T}> {
  const response = await apiFetch(path, init);
  if (response.status === 204) return { status: 204, data: undefined as T };
  const data: unknown = await response.json().catch(() => { throw new ContractViolationError("Resposta JSON inválida."); });
  if (typeof data !== 'object' || data === null) throw new ContractViolationError("Resposta fora do contrato.");
  return { status: response.status, data: data as T };
}
