import { ApiRequestError,AuthorizationDeniedError,SessionEndedError } from '@/features/auth/api/errors';
export function validationFailure(error:unknown):{message:string;uncertain:boolean;blocked:boolean}{
  if(error instanceof SessionEndedError)return {message:'Sua sessão foi encerrada. Entre novamente.',uncertain:true,blocked:true};
  if(error instanceof AuthorizationDeniedError)return {message:'Sua conta não está autorizada a validar cupons.',uncertain:false,blocked:true};
  if(error instanceof ApiRequestError){
    const messages:Record<string,string>={
      wrong_partner:'Este cupom pertence a outro parceiro. Você não pode validá-lo.',
      invalid_validator:'Sua conta não possui vínculo válido para validar cupons. Entre em contato com a administração.',
      inactive_validator:'Sua conta está inativa para validação. Entre em contato com a administração.',
      inactive_partner:'Seu parceiro está inativo. Solicite a validação a um administrador.',
      invalid_code:'Código não encontrado. Confira o código informado.',
      already_used:'Este resgate já foi utilizado. Nenhuma nova validação foi confirmada.',
    };
    if(messages[error.errorCode])return {message:messages[error.errorCode],uncertain:false,blocked:['invalid_validator','inactive_validator','inactive_partner'].includes(error.errorCode)};
    if(error.status===403)return {message:'Acesso negado para validar cupons. Procure a administração.',uncertain:false,blocked:true};
    if(error.status===429)return {message:'Limite de solicitações atingido. Aguarde antes de tentar novamente.',uncertain:false,blocked:false};
    if(error.status===400||error.status===422)return {message:'Confira o código informado antes de confirmar.',uncertain:false,blocked:false};
  }
  return {message:'Não foi possível confirmar a validação. O resultado é desconhecido. Não repita este código; solicite conferência à administração.',uncertain:true,blocked:false};
}
