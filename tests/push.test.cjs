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
const {counters,parseLimit,pushFailure,statusSchema,lettersSchema,retrySchema}=load('src/features/push/model.ts');
const {ApiRequestError}=load('src/features/auth/api/errors.ts');
test('push preserves unknown counters and fills only known missing states',()=>{
  assert.deepEqual(counters({sent:4,skipped:2}).map(({status,count})=>[status,count]),[['pending',0],['sent',4],['dead',0],['skipped',2]]);
  assert.equal(statusSchema.safeParse({provider:'disabled',deliveries:{sent:-1}}).success,false);
});
test('push limits reject fractions, exponents and out of range values',()=>{
  for(const invalid of ['','0','501','1.2','1e2','-1'])assert.throws(()=>parseLimit(invalid));
  assert.equal(parseLimit('500'),500);
});
test('retry success requires pending and delivery identity, dead letter permits absent error detail',()=>{
  assert.equal(retrySchema.safeParse({id:'a',status:'sent'}).success,false);
  assert.equal(lettersSchema.safeParse({items:[{id:'a',notification_id:'n',attempts:2,last_error:null}]}).success,true);
  assert.equal(lettersSchema.safeParse({items:[{id:'a',notification_id:'n',attempts:-1,last_error:null}]}).success,false);
});
test('concurrent retry and missing delivery require requery, unknown response is never success',()=>{
  for(const [status,code] of [[409,'not_dead_letter'],[404,'not_found']]){const result=pushFailure(new ApiRequestError(status,code,'Raw'),true);assert.equal(result.refresh,true);assert.equal(result.uncertain,false);}
  for(const error of [new Error('network'),new ApiRequestError(503,'unavailable','Raw')])assert.equal(pushFailure(error,true).uncertain,true);
  assert.equal(pushFailure(new ApiRequestError(429,'rate_limit','Raw'),true).uncertain,false);
});
