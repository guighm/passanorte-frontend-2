const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
const cache=new Map();
function load(file){
  const filename=path.resolve(file.startsWith('@/')?'src/'+file.slice(2)+'.ts':file);
  if(cache.has(filename))return cache.get(filename).exports;
  const mod={exports:{}};cache.set(filename,mod);
  const code=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  new Function('require','module','exports',code)(id=>id.startsWith('@/')?load(id):require(id),mod,mod.exports);
  return mod.exports;
}
const model=load('src/features/coupons/model.ts');
const {validationFailure}=load('src/features/coupons/validation-feedback.ts');
const {createValidationLedger}=load('src/features/coupons/validation-ledger.ts');
const {ApiRequestError,ContractViolationError}=load('src/features/auth/api/errors.ts');
const partner={id:'partner-a',name:'Rio',cnpj:'11222333000181',contact:'Contato',is_active:true};
const coupon={id:'coupon-a',partner_id:'partner-a',partner_name:'Rio',partner_cnpj:'11222333000181',title:'Oferta',benefit:'Desconto',conditions:'Condicoes',cost:10,availability:0,is_active:false,already_redeemed:false,redeemable:false};
const value={partner_id:'partner-a',title:' Oferta ',benefit:' Desconto ',conditions:' Condicoes ',cost:'10',availability:'5'};

test('coupon creation trims fields, sends strict integers and excludes is_active',()=>{
  assert.deepEqual(model.validateCoupon(value,[partner]),{});
  assert.deepEqual(model.couponPayload({...value,is_active:true}),{partner_id:'partner-a',title:'Oferta',benefit:'Desconto',conditions:'Condicoes',cost:10,availability:5});
  assert.ok(model.validateCoupon(value,[{...partner,is_active:false}]).partner_id);
});
test('coupon integers reject zero, decimals, exponent syntax and out of range values',()=>{
  for(const invalid of ['0','-1','1.5','1e2','2147483648','']) {
    const errors=model.validateCoupon({...value,cost:invalid,availability:invalid},[partner]);assert.ok(errors.cost);assert.ok(errors.availability);
  }
});
test('exhausted coupon permits text edit without writing availability or partner',()=>{
  const edit={...model.couponInput(coupon),title:'Novo',partner_id:'another'};
  assert.deepEqual(model.validateCoupon(edit,[partner],coupon,false),{});
  assert.deepEqual(model.couponPayload(edit,coupon,false),{title:'Novo'});
  assert.ok(model.validateCoupon(edit,[partner],coupon,true).availability);
  assert.deepEqual(model.couponPayload({...edit,availability:'5'},coupon,true),{title:'Novo',availability:5});
});
test('inactive and exhausted coupons parse; flags are not turned into redemption history',()=>{
  assert.deepEqual(model.parseCoupons({items:[coupon]}),[coupon]);
  assert.throws(()=>model.parseCoupons({items:[{...coupon,id:2}]}));
});
test('validation code trims and uppercases, rejects empty and overlong input',()=>{
  assert.equal(model.normalizeCode(' abc-123 '),'ABC-123');
  assert.equal(model.codeError(' abc-123 '),undefined);assert.ok(model.codeError('  '));assert.ok(model.codeError('A'.repeat(65)));
});
test('validation result requires authoritative used status, operator and timestamp',()=>{
  const result={redemption_id:'redemption-a',status:'used',used_at:'2026-12-05T15:00:00Z',validated_by:'admin-a'};
  assert.equal(model.validationSchema.safeParse(result).success,true);
  for(const invalid of [{...result,status:'valid'},{...result,validated_by:''},{...result,used_at:'today'},{}])assert.equal(model.validationSchema.safeParse(invalid).success,false);
});
test('validation errors distinguish denial, already used and uncertain outcomes',()=>{
  for(const code of ['invalid_validator','inactive_validator','inactive_partner'])assert.equal(validationFailure(new ApiRequestError(403,code,'raw')).blocked,true);
  for(const [status,code] of [[403,'wrong_partner'],[404,'invalid_code'],[409,'already_used']]){
    const failure=validationFailure(new ApiRequestError(status,code,'raw'));assert.equal(failure.blocked,false);assert.equal(failure.uncertain,false);assert.notEqual(failure.message,'raw');
  }
  for(const error of [new Error('timeout'),new ApiRequestError(503,'unavailable','raw'),new ContractViolationError('bad response')])assert.equal(validationFailure(error).uncertain,true);
});
test('validation ledger prevents concurrent requests, repeated uncertain codes and confirmed codes',()=>{
  const ledger=createValidationLedger();assert.equal(ledger.begin(' abc '),undefined);assert.ok(ledger.begin('other'));
  ledger.finish('ABC',{uncertain:true});assert.ok(ledger.begin('abc'));
  assert.equal(ledger.begin('other'),undefined);ledger.finish('other',{confirmed:true});assert.ok(ledger.begin('OTHER'));
  assert.equal(ledger.begin('third'),undefined);ledger.finish('third',{blocked:true});assert.ok(ledger.isBlocked());assert.ok(ledger.begin('fourth'));
  assert.equal(createValidationLedger().begin('ABC'),undefined);
});
