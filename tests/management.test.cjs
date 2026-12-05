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
const model=load('src/features/panel-management/model.ts');
const partner={id:'opaque-partner',name:'Rio',cnpj:'11222333000181',contact:'Contato',is_active:true};
const user={id:'opaque-user',name:'Ana',surname:'Silva',email:'ana@example.com',role:'supplier',partner_id:partner.id,is_active:true};
test('CNPJ accepts formatted valid digits and rejects corrupt check digits and repeated values',()=>{
  assert.equal(model.validCnpj('11.222.333/0001-81'),true);
  assert.equal(model.validCnpj('04.252.011/0001-10'),true);
  for(const value of ['11111111111111','11222333000182','123','abcdefghijklmn'])assert.equal(model.validCnpj(value),false);
});
test('partner PATCH contains only changed normalized fields',()=>{
  assert.deepEqual(model.partnerPayload({...partner,cnpj:'11.222.333/0001-81'},partner),{});
  assert.deepEqual(model.partnerPayload({...partner,contact:' novo '},partner),{contact:'novo'});
});
test('user PATCH never sends role or password and does not send null partner',()=>{
  assert.deepEqual(model.userPayload({...user,role:'admin',password:'secret'},user),{});
  assert.deepEqual(model.userPayload({...user,partner_id:'other',password:'secret'},user),{partner_id:'other'});
  const admin={...user,role:'admin',partner_id:null};
  assert.deepEqual(model.userPayload({...admin,partner_id:'',password:'secret'},admin),{});
});
test('create admin omits partner and supplier requires active partner; unchanged inactive link can be preserved',()=>{
  const input={...user,password:'password123',partner_id:partner.id};
  assert.deepEqual(model.validateUser(input,true,[partner]),{});
  assert.ok(model.validateUser(input,true,[{...partner,is_active:false}]).partner_id);
  assert.deepEqual(model.validateUser(input,false,[{...partner,is_active:false}],user),{});
  assert.equal('partner_id' in model.userPayload({...input,role:'admin'}),false);
});
test('password validates codepoint minimum and UTF-8 byte maximum',()=>{
  const input={...user,partner_id:partner.id,password:'á'.repeat(36)};
  assert.equal(model.validateUser(input,true,[partner]).password,undefined);
  assert.ok(model.validateUser({...input,password:'á'.repeat(37)},true,[partner]).password);
  assert.ok(model.validateUser({...input,password:'1234567'},true,[partner]).password);
  assert.ok(model.validateUser({...input,email:'admin@example'},true,[partner]).email);
});
test('parsers preserve inactive records and reject numeric IDs and malformed envelopes',()=>{
  assert.equal(model.parsePartners({items:[{...partner,is_active:false}]})[0].is_active,false);
  assert.equal(model.parseUsers({items:[user]})[0].id,'opaque-user');
  assert.throws(()=>model.parsePartners({items:[{...partner,id:1}]}));
  assert.throws(()=>model.parseUsers({total:1}));
});
