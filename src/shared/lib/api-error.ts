// Classificador puro do payload unificado de erro da API FastAPI
// (SPE-02 rodada 2, T004 — remediação U1 do /speckit-analyze): módulo
// transversal (Princípio IV) consumido TANTO por `src/shared/lib/http.ts`
// (server) quanto por `src/shared/lib/bff.ts` (client) — SEM duplicação.
// Contrato: `ApiError { errorCode, message, details }`; exceção
// documentada: `HTTPValidationError { detail: [...] }` (422) ⇒
// errorCode "validation_error". 401/403 NÃO passam aqui: já
// classificados pelos callers (SessionEndedError/AuthorizationDeniedError).

import {
  ApiRequestError,
  ApiUnavailableError,
  AuthorizationDeniedError,
  ContractViolationError,
  SessionEndedError,
} from "@/features/auth/api/errors";

export function parseApiErrorBody(
  body: unknown,
  status: number,
): ApiRequestError | null {
  if (typeof body !== "object" || body === null) return null;
  const envelope = body as { error?: { code?: unknown; message?: unknown; details?: { fields?: unknown[] } } };
  if (typeof envelope.error?.code === 'string' && typeof envelope.error.message === 'string') {
    return new ApiRequestError(status, envelope.error.code, envelope.error.message, Array.isArray(envelope.error.details?.fields) ? envelope.error.details.fields : []);
  }
  const unified = body as {
    errorCode?: unknown;
    message?: unknown;
    details?: unknown;
    detail?: unknown;
  };
  if (typeof unified.errorCode === "string" && typeof unified.message === "string") {
    return new ApiRequestError(
      status,
      unified.errorCode,
      unified.message,
      Array.isArray(unified.details) ? unified.details : [],
    );
  }
  if (Array.isArray(unified.detail)) {
    return new ApiRequestError(
      status,
      "validation_error",
      "Dados inválidos para o endpoint.",
      unified.detail,
    );
  }
  return null;
}

export async function classifyApiErrorResponse(
  response: Response,
  displayPath: string,
): Promise<never> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null; // sem corpo JSON — desfecho abaixo
  }
  const classified = parseApiErrorBody(body, response.status);
  if (classified) {
    classified.requestId = response.headers.get('X-Request-Id') ?? undefined;
    classified.retryAfter = response.headers.get('Retry-After') ?? undefined;
    throw classified;
  }
  void displayPath;
  const messages: Record<number,string> = {
    401: 'E-mail ou senha inv\u00e1lidos.', 403: 'Acesso n\u00e3o autorizado para esta conta.',
    429: 'Limite de solicita\u00e7\u00f5es atingido. Aguarde antes de tentar novamente.'
  };
  const error = new ApiRequestError(response.status, 'http_error', messages[response.status] ?? ('Falha de comunica\u00e7\u00e3o (HTTP ' + response.status + '). Tente novamente mais tarde.'));
  error.requestId = response.headers.get('X-Request-Id') ?? undefined;
  error.retryAfter = response.headers.get('Retry-After') ?? undefined;
  throw error;
}

// -------------------------------------------------------------- falhas --

export type ActionFailureKind =
  | "api"
  | "denied"
  | "contract"
  | "unavailable"
  | "validation"
  | "session";

export interface ActionFailure {
  ok: false;
  kind: ActionFailureKind;
  status?: number;
  errorCode?: string;
  message: string;
}

export function failureFromError(error: unknown): ActionFailure {
  if (error instanceof ApiRequestError) {
    return {
      ok: false,
      kind: error.errorCode === "validation_error" ? "validation" : "api",
      status: error.status,
      errorCode: error.errorCode,
      message: error.backendMessage,
    };
  }
  if (error instanceof AuthorizationDeniedError) {
    return { ok: false, kind: "denied", message: "Ação não autorizada para o papel da sessão." };
  }
  if (error instanceof ContractViolationError) {
    return { ok: false, kind: "contract", message: error.message };
  }
  if (error instanceof ApiUnavailableError) {
    return { ok: false, kind: "unavailable", message: error.message };
  }
  if (error instanceof SessionEndedError) {
    return { ok: false, kind: "session", message: "Sessão encerrada." };
  }
  return { ok: false, kind: "api", message: "Falha inesperada ao falar com a API." };
}
