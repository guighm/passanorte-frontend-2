const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
// Load the actual TypeScript modules with their aliases, without a DOM or persisted session.
function modules() {
  const cache = new Map();
  function load(name) {
    let file = path.resolve(name.startsWith('@/') ? 'src/' + name.slice(2) : name);
    if (!path.extname(file)) file = fs.existsSync(file + '.ts') ? file + '.ts' : path.join(file, 'index.ts');
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    new Function('require', 'module', 'exports', js)(id => id.startsWith('@/') ? load(id) : require(id), mod, mod.exports);
    return mod.exports;
  }
  return { session: load('@/features/auth/session'), http: load('@/shared/lib/http'), guards: load('@/features/auth/guards'), config: load('@/shared/lib/config'), errors: load('@/shared/lib/api-error') };
}
const originalFetch = global.fetch;
afterEach(() => { global.fetch = originalFetch; });
const user = { id: 'admin-1', role: 'admin', name: 'Ana', surname: 'Silva', email: 'ana@example.test', country_of_origin: 'Brasil', partner_id: null };
const tokens = (suffix = '1') => ({ access_token: 'access-' + suffix, refresh_token: 'refresh-' + suffix, expires_in: 900, token_type: 'bearer' });
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json', ...headers}});
function setup(handler, me = user) {
  const calls = [];
  global.fetch = async (url, init = {}) => {
    const p = new URL(url).pathname.replace('/api/v1', '');
    calls.push({path: p, ...init});
    if (p === '/session' && init.method === 'POST') return json(tokens());
    if (p === '/me' && !init.method) return json(me);
    if (p === '/session' && init.method === 'DELETE') return new Response(null,{status:204});
    return handler(p,init);
  };
  return calls;
}
test('login uses panel:true and only publishes session after /me', async () => {
  const {session}=modules(); const calls=setup(()=>{throw Error('unexpected')});
  await session.login('ana@example.test','secret');
  assert.deepEqual(JSON.parse(calls[0].body),{email:'ana@example.test',password:'secret',panel:true});
  assert.equal(session.getSession().operator.id,'admin-1');
  assert.equal(calls[1].headers.Authorization,'Bearer access-1');
  assert.ok(calls.every(call=>call.credentials==='omit' && call.cache==='no-store' && call.redirect==='error'));
});
test('tourist and invalid supplier are rejected without retaining tokens', async () => {
  for(const me of [{...user,role:'tourist'},{...user,role:'supplier',partner_id:null}]) {
    const {session}=modules();setup(()=>{},me);
    await assert.rejects(session.login('a','b'));assert.equal(session.getSession(),null);
  }
});
test('concurrent and late 401s share one rotation and replay with fresh access', async () => {
  const {session,http}=modules();let rotations=0;let oldCalls=0;
  setup(async(p,init)=>{
    if(p==='/session/refresh'){rotations++;await new Promise(r=>setTimeout(r,10));return json(tokens('2'));}
    if(new Headers(init.headers).get('Authorization')==='Bearer access-1'){
      oldCalls++;if(oldCalls===3)await new Promise(r=>setTimeout(r,50));return json({},401);
    }
    return json({ok:true});
  });
  await session.login('a','b');
  await Promise.all([http.apiJson('/one'),http.apiJson('/two'),http.apiJson('/three')]);
  assert.equal(rotations,1);assert.equal(session.getSession().tokens.refresh_token,'refresh-2');
});
test('lost refresh response ends session and is never retried', async () => {
  const {session,http}=modules();let rotations=0;
  setup(p=>{if(p==='/session/refresh'){rotations++;throw Error('timeout');}return json({},401);});
  await session.login('a','b');
  const result=await Promise.allSettled([http.apiJson('/one'),http.apiJson('/two')]);
  assert.ok(result.every(r=>r.status==='rejected'));assert.equal(rotations,1);assert.equal(session.getSession(),null);
});
test('403 retains domain code and request ID without refreshing', async () => {
  const {session,http}=modules();const calls=setup(()=>json({error:{code:'wrong_partner',message:'Outro parceiro.'}},403,{'X-Request-Id':'req-1'}));
  await session.login('a','b');
  await assert.rejects(http.apiJson('/protected'),e=>e.status===403 && e.errorCode==='wrong_partner' && e.requestId==='req-1');
  assert.ok(!calls.some(c=>c.path==='/session/refresh'));
});
test('204 is not parsed as JSON; mutations are never retried on network failure',async()=>{
  const {session,http}=modules();let writes=0;
  setup(p=>{if(p==='/empty')return new Response(null,{status:204});writes++;throw Error('offline');});
  await session.login('a','b');assert.equal((await http.apiJson('/empty')).data,undefined);
  await assert.rejects(http.apiJson('/write',{method:'PATCH',body:'{}'}));assert.equal(writes,1);
});
test('absolute, traversal and external destinations cannot receive Bearer',()=>{
  const {config,guards}=modules();
  for(const p of ['https://evil.test','//evil.test','/../other','/%2e%2e/other'])assert.throws(()=>config.apiUrl(p));
  for(const p of ['//evil.test','/admin/../fornecedor/validar-cupom','/admin/pontos?token=x','/admin/pontos'])
    assert.equal(guards.safeDestination(p,'supplier'),'/fornecedor/validar-cupom');
  assert.equal(guards.roleCanAccess('/admin/dashboard','supplier'),false);
});
test('logout clears immediately even if remote revocation fails',async()=>{
  const {session}=modules();setup(()=>{});
  await session.login('a','b');
  global.fetch=async()=>{throw Error('offline');};
  const result=session.logout();assert.equal(session.getSession(),null);assert.equal(await result,false);
});
test('logout during refresh cannot resurrect session; rotated refresh is revoked',async()=>{
  const {session}=modules();let resolve;const gate=new Promise(r=>resolve=r);const revoked=[];
  setup(async p=>{if(p==='/session/refresh'){await gate;return json(tokens('2'));}});
  await session.login('a','b');
  const before=global.fetch;
  global.fetch=(url,init)=>{if(init.method==='DELETE')revoked.push(JSON.parse(init.body).refresh_token);return before(url,init);};
  const refreshing=session.refreshSession();const leaving=session.logout();resolve();
  await assert.rejects(refreshing);await leaving;
  assert.equal(session.getSession(),null);assert.deepEqual(revoked,['refresh-2']);
});
test('old in-flight responses cannot cross a session boundary, even for same account',async()=>{
  const {session,http}=modules();let resolve;const gate=new Promise(r=>resolve=r);
  setup(async()=>{await gate;return json({private:true});});
  await session.login('a','b');const read=http.apiJson('/slow');await session.logout();await session.login('a','b');resolve();
  await assert.rejects(read);
});
test('field errors, non-JSON gateway errors and rate limit are normalized',async()=>{
  const {errors}=modules();
  const e=errors.parseApiErrorBody({error:{code:'validation_error',message:'Campo inválido',details:{fields:[{loc:['body','name']}]}}},422);
  assert.equal(e.details[0].loc[1],'name');
  await assert.rejects(errors.classifyApiErrorResponse(new Response('gateway',{status:429,headers:{'Retry-After':'30'}}),'/me'),e=>e.status===429 && e.retryAfter==='30');
});
test('429 prevents further requests during the local fallback cooldown',async()=>{
  const {session,http}=modules();let reads=0;
  setup(()=>{reads++;return new Response('rate limited',{status:429});});
  await session.login('a','b');
  await assert.rejects(http.apiJson('/limited'),e=>e.status===429);
  await assert.rejects(http.apiJson('/limited'),e=>e.status===429);
  assert.equal(reads,1);
});
