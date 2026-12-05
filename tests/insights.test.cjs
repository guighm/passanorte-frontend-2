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
const {periodFilter,periodQuery,interestsSchema,summarySchema}=load('src/features/insights/model.ts');
test('custom includes final day and uses deployment timezone',()=>{
  assert.deepEqual(periodFilter('custom','2026-12-05','2026-12-05','America/Manaus'),{period:'custom',from:'2026-12-05T04:00:00.000Z',to:'2026-12-06T04:00:00.000Z'});
  assert.equal(periodFilter('custom','2024-02-28','2024-02-29','America/Manaus').to,'2024-03-01T04:00:00.000Z');
  const dst=periodFilter('custom','2026-03-08','2026-03-08','America/New_York');assert.equal(Date.parse(dst.to)-Date.parse(dst.from),23*3600000);
});
test('invalid or reversed custom dates rejected and preset excludes dates',()=>{
  for(const [start,end] of [['',''],['2026-02-30','2026-03-01'],['2026-12-06','2026-12-05']])assert.throws(()=>periodFilter('custom',start,end,'America/Manaus'));
  assert.deepEqual(periodFilter('week','bad','bad','America/Manaus'),{period:'week'});
  const query=periodQuery({period:'custom',from:'2026-01-01T00:00:00+04:00',to:'2026-01-02T00:00:00+04:00'});assert.equal(new URLSearchParams(query).get('from'),'2026-01-01T00:00:00+04:00');
});
test('distributions preserve multi selection percentages and reject malformed summaries',()=>{
  const data={items:[{interest:'a',count:8,share:.8},{interest:'b',count:7,share:.7}],total:2,tourists:10,multiple_selection:true};
  assert.deepEqual(interestsSchema.parse(data),data);
  assert.equal(interestsSchema.safeParse({...data,items:[{interest:'a',count:8,share:80}]}).success,false);
  assert.equal(summarySchema.safeParse({registered_tourists:0}).success,false);
});
