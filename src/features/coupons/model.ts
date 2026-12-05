import { z } from 'zod';
import { parseEntity,type FieldErrors,type Partner } from '@/features/panel-management/model';
export const couponSchema=z.object({id:z.string().min(1),partner_id:z.string().min(1),partner_name:z.string(),partner_cnpj:z.string(),title:z.string(),benefit:z.string(),conditions:z.string(),cost:z.number().int().min(1),availability:z.number().int().min(0),is_active:z.boolean(),already_redeemed:z.boolean(),redeemable:z.boolean()});
export type Coupon=z.infer<typeof couponSchema>;
export type CouponInput={partner_id:string;title:string;benefit:string;conditions:string;cost:string;availability:string};
export const emptyCoupon:CouponInput={partner_id:'',title:'',benefit:'',conditions:'',cost:'',availability:''};
export const couponInput=(coupon:Coupon):CouponInput=>({partner_id:coupon.partner_id,title:coupon.title,benefit:coupon.benefit,conditions:coupon.conditions,cost:String(coupon.cost),availability:String(coupon.availability)});
export const parseCoupons=(value:unknown)=>parseEntity(z.object({items:z.array(couponSchema)}),value).items;
export function validateCoupon(value:CouponInput,partners:Partner[],original?:Coupon,changeStock=false):FieldErrors{
  const errors:FieldErrors={};
  for(const [key,max] of [['title',255],['benefit',10000],['conditions',10000]] as const)if(!value[key].trim()||[...value[key].trim()].length>max)errors[key]=`Informe de 1 a ${max} caracteres.`;
  if(!original&&(!value.partner_id||value.partner_id.length>36||!partners.some(p=>p.id===value.partner_id&&p.is_active)))errors.partner_id='Selecione um parceiro ativo.';
  for(const key of ['cost','availability'] as const){
    if(key==='availability'&&original&&!changeStock)continue;
    if(!/^\d+$/.test(value[key])||!Number.isInteger(Number(value[key]))||Number(value[key])<1||Number(value[key])>2147483647)errors[key]='Informe um inteiro de 1 a 2147483647.';
  }
  return errors;
}
export function couponPayload(value:CouponInput,original?:Coupon,changeStock=false):Record<string,unknown>{
  const body:Record<string,unknown>={title:value.title.trim(),benefit:value.benefit.trim(),conditions:value.conditions.trim(),cost:Number(value.cost)};
  if(!original)return {...body,partner_id:value.partner_id,availability:Number(value.availability)};
  const changed=Object.fromEntries(Object.entries(body).filter(([key,v])=>v!==original[key as keyof Coupon]));
  if(changeStock)changed.availability=Number(value.availability);
  return changed;
}
export const validationSchema=z.object({redemption_id:z.string().min(1),status:z.literal('used'),used_at:z.string().refine(value=>/(Z|[+-]\d{2}:\d{2})$/i.test(value)&&Number.isFinite(Date.parse(value))),validated_by:z.string().min(1)});
export type ValidationResult=z.infer<typeof validationSchema>;
export const normalizeCode=(code:string)=>code.trim().toUpperCase();
export function codeError(code:string):string|undefined{const size=[...normalizeCode(code)].length;return size<1||size>64?'Informe um código de 1 a 64 caracteres.':undefined;}
