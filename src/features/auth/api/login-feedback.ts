import { z } from 'zod';
import { ApiRequestError, AuthInvalidCredentialsError, AuthorizationDeniedError } from './errors';

export const INVALID_EMAIL_MESSAGE = 'Insira um endereço email válido';
export const LOGIN_FAILURE_MESSAGE = 'Não foi possível entrar. Verifique os dados informados ou tente novamente mais tarde.';

// Unlike type=email alone, this requires a complete domain and rejects malformed dot placement.
export function isValidLoginEmail(email: string): boolean {
  return z.email().safeParse(email.trim()).success;
}

export function loginErrorMessage(error: unknown): string {
  if (error instanceof AuthInvalidCredentialsError) return 'Login e/ou senha incorretos';
  if (error instanceof AuthorizationDeniedError || (error instanceof ApiRequestError && error.status === 403))
    return 'Esta conta não tem acesso ao painel.';
  if (error instanceof ApiRequestError && error.status === 429)
    return 'Muitas tentativas. Aguarde um momento antes de tentar novamente.';
  // Never expose raw payload errors, server messages or transport details on the login form.
  return LOGIN_FAILURE_MESSAGE;
}
