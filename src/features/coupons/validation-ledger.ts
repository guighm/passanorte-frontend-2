import { normalizeCode } from '@/features/coupons/model';
export function createValidationLedger(){
  const uncertain=new Set<string>(),confirmed=new Set<string>();let pending=false,blocked=false;
  return {
    begin(raw:string):string|undefined{
      const code=normalizeCode(raw);
      if(blocked)return 'Sua conta está impedida de validar. Procure a administração.';
      if(pending)return 'Aguarde a validação em andamento.';
      if(uncertain.has(code))return 'Este código tem resultado desconhecido nesta sessão. Não repita a operação; solicite conferência à administração.';
      if(confirmed.has(code))return 'Este código já teve uso confirmado nesta sessão. Não o valide novamente.';
      pending=true;
    },
    finish(raw:string,result:{confirmed?:boolean;uncertain?:boolean;blocked?:boolean}){
      if(result.confirmed)confirmed.add(normalizeCode(raw));
      if(result.uncertain)uncertain.add(normalizeCode(raw));
      if(result.blocked)blocked=true;
      pending=false;
    },
    isBlocked:()=>blocked,
  };
}
