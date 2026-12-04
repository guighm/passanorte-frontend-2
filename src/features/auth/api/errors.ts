// Erros de contrato entre o painel e a API FastAPI (Princípio I).
// Divergência de contrato NUNCA é reinterpretada silenciosamente: cada
// classe mapeia um desfecho do contrato de contracts/auth-api.md.

export class AuthInvalidCredentialsError extends Error {
  constructor() {
    super("Credenciais inválidas.");
    this.name = "AuthInvalidCredentialsError";
  }
}

export class ApiUnavailableError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "ApiUnavailableError";
  }
}

export class ContractViolationError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "ContractViolationError";
  }
}

export class AuthorizationDeniedError extends Error {
  constructor() {
    super("Ação não autorizada para o papel da sessão.");
    this.name = "AuthorizationDeniedError";
  }
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly errorCode: string;
  readonly backendMessage: string;
  readonly details: unknown[];
  requestId?: string;
  retryAfter?: string;

  constructor(status: number, errorCode: string, backendMessage: string, details: unknown[] = []) {
    super(backendMessage);
    this.name = "ApiRequestError";
    this.status = status;
    this.errorCode = errorCode;
    this.backendMessage = backendMessage;
    this.details = details;
  }
}

export class SessionEndedError extends Error {
  constructor() {
    super("Sessão encerrada.");
    this.name = "SessionEndedError";
  }
}
