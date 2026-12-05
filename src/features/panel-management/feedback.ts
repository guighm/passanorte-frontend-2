import { ApiRequestError, AuthorizationDeniedError, SessionEndedError } from '@/features/auth/api/errors';
import type { FieldErrors } from './model';

export function managementFailure(error: unknown, domain: 'partner' | 'user' | 'catalog' | 'coupon', writing = false): {message: string; fields: FieldErrors; uncertain: boolean} {
  const fields: FieldErrors = {};
  if (error instanceof SessionEndedError) return {message:'Sua sessão foi encerrada. Entre novamente.',fields,uncertain:false};
  if (error instanceof AuthorizationDeniedError || (error instanceof ApiRequestError && error.status === 403))
    return {message:'Acesso negado. Esta operação está disponível apenas para administradores.',fields,uncertain:false};
  if (error instanceof ApiRequestError) {
    for (const value of error.details) {
      const detail = value as {loc?: unknown[]};
      const field = detail.loc?.find(key => ['name','surname','cnpj','contact','email','password','partner_id','description','address','latitude','longitude','category_ids','image_url','duration_minutes','tolerance_radius_m','schedule','status','title','tourist_spot_id','starts_at','ends_at','ticket_price','points','reward_amount','benefit','conditions','cost','availability'].includes(String(key)));
      if (field) fields[String(field)] = 'Verifique o valor informado neste campo.';
    }
    const messages: Record<string,string> = {
      duplicate_identity: domain === 'partner' ? 'Já existe um parceiro com este CNPJ.' : 'Já existe um usuário com este e-mail.',
      self_deactivation: 'Você não pode desativar sua própria conta.',
      invalid_partner: 'O parceiro selecionado não está disponível. Escolha um parceiro ativo.',
      inactive_partner: 'O parceiro está inativo. Reative-o antes de criar ou reativar este cupom.',
      schedule_overlap: 'Os horários se sobrepõem. Ajuste os intervalos antes de salvar a agenda.',
      invalid_status_transition: 'O fechamento permanente não pode ser revertido. Atualize o ponto para conferir seu status.',
      invalid_event_period: 'O fim do evento deve ser posterior ao início.',
      invalid_route_points: 'Há pontos indisponíveis na rota. Atualize as opções e revise a composição.',
      invalid_categories: 'Há categorias indisponíveis. Atualize as opções e revise a seleção.',
    };
    const catalogFields:Record<string,string>={schedule_overlap:'schedule',invalid_status_transition:'status',invalid_event_period:'ends_at',invalid_route_points:'points',invalid_categories:'category_ids'};
    if(catalogFields[error.errorCode])fields[catalogFields[error.errorCode]]=messages[error.errorCode];
    if (error.errorCode === 'duplicate_identity') fields[domain === 'partner' ? 'cnpj' : 'email'] = messages.duplicate_identity;
    if (error.errorCode === 'invalid_partner') fields.partner_id = messages.invalid_partner;
    const message = messages[error.errorCode] ??
      (error.status === 404 ? 'Cadastro não encontrado. Ele pode ter sido removido.' :
        error.status === 429 ? 'Limite de solicitações atingido. Aguarde antes de tentar novamente.' :
        [400,422].includes(error.status) ? 'Confira os campos informados e tente novamente.' :
        error.status === 409 ? 'O cadastro mudou ou está em conflito. Atualize os dados antes de continuar.' :
        writing ? 'Não foi possível confirmar a operação. Confira o cadastro no servidor antes de tentar novamente.' : 'Não foi possível carregar os dados. Tente novamente.');
    return {message,fields,uncertain:writing && error.status >= 500};
  }
  return {message:writing ? 'Não foi possível confirmar a operação. Confira o cadastro no servidor antes de tentar novamente.' : 'Não foi possível carregar os dados. Verifique a conexão e tente novamente.',fields,uncertain:writing};
}
