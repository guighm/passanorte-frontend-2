const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
// Load the actual TypeScript modules with their aliases, without a DOM or persisted session.
function modules(environment = {}) {
  const cache = new Map();
  function load(name) {
    let file = path.resolve(name.startsWith('@/') ? 'src/' + name.slice(2) : name);
    if (!path.extname(file)) file = fs.existsSync(file + '.ts') ? file + '.ts' : path.join(file, 'index.ts');
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} }; cache.set(file, mod);
    const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    new Function('require', 'module', 'exports', 'window', 'navigator', js)(id => id.startsWith('@/') ? load(id) : require(id), mod, mod.exports, environment.window, environment.navigator);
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
  assert.equal(rotations,1);assert.equal(session.getSession().accessToken,'access-2');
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


function browserCluster() {
  const data = new Map(); const tabs = []; let tail = Promise.resolve();
  const locks = { request: (_key, operation) => {
    const result = tail.then(operation); tail = result.catch(() => {}); return result;
  }};
  function tab({ blocked = false, noLocks = false } = {}) {
    const listeners = new Set();
    const localStorage = {
      getItem: key => { if (blocked) throw Error('blocked'); return data.get(key) ?? null; },
      setItem: (key, value) => { if (blocked) throw Error('blocked'); data.set(key, value); },
      removeItem: key => { if (blocked) throw Error('blocked'); data.delete(key); },
    };
    const window = { localStorage, addEventListener: (_, fn) => listeners.add(fn), removeEventListener: (_, fn) => listeners.delete(fn) };
    const tab = { ...modules({window, navigator: {locks: noLocks ? undefined : locks}}),
      dispatch: key => listeners.forEach(fn => fn({key})), localStorage };
    tabs.push(tab); return tab;
  }
  return { data, tab, flush: () => Promise.all(tabs.map(async tab => {
    tab.dispatch(null); await tab.session.restoreSession();
  })) };
}
function refreshBackend() {
  let number = 1; const used = new Set();
  return setup((path, init) => {
    if (path === '/session/refresh') {
      const token = JSON.parse(init.body).refresh_token;
      assert.ok(!used.has(token), 'a rotated refresh must not be reused'); used.add(token);
      return json(tokens(String(++number)));
    }
    return json({ok:true});
  });
}

test('only refresh is persisted; reload restores with refresh and /me before publishing', async () => {
  const browser = browserCluster(), first = browser.tab(); const calls = refreshBackend();
  await first.session.login('ana@example.test','secret');
  const raw = [...browser.data.values()][0], item = JSON.parse(raw);
  assert.deepEqual(Object.keys(item).sort(), ['id','pending','refresh_token','version']);
  assert.equal(item.refresh_token,'refresh-1'); assert.ok(!raw.includes('access-'));
  assert.ok(!('tokens' in first.session.getSession()));
  const reload = browser.tab(); assert.equal(reload.session.getSessionStatus(),'restoring');
  await Promise.all([reload.session.restoreSession(),reload.session.restoreSession()]);
  assert.equal(reload.session.getSessionStatus(),'authenticated');
  assert.equal(reload.session.getSession().accessToken,'access-2');
  assert.deepEqual(calls.slice(-2).map(c=>c.path), ['/session/refresh','/me']);
  assert.equal(JSON.parse([...browser.data.values()][0]).refresh_token,'refresh-2');
});

test('tabs serialize rotation and re-read the latest persisted refresh', async () => {
  const browser=browserCluster(), a=browser.tab(), b=browser.tab();const calls=refreshBackend();
  await a.session.login('a','b'); await b.session.restoreSession();
  await Promise.all([a.session.refreshSession(),b.session.refreshSession()]);
  assert.deepEqual(calls.filter(c=>c.path==='/session/refresh').map(c=>JSON.parse(c.body).refresh_token), ['refresh-1','refresh-2','refresh-3']);
  await a.http.apiJson('/protected');
  assert.equal(new Headers(calls.at(-1).headers).get('Authorization'),'Bearer access-3');
});

test('logout invalidates other tabs and revokes the most recent rotation', async () => {
  const browser=browserCluster(), a=browser.tab(), b=browser.tab();const calls=refreshBackend();
  await a.session.login('a','b'); await b.session.restoreSession();
  const stop=b.session.listenForSessionChanges();
  await a.session.logout(); await browser.flush(); stop();
  assert.equal(b.session.getSession(),null); assert.equal(browser.data.size,0);
  assert.equal(JSON.parse(calls.at(-1).body).refresh_token,'refresh-2');
});

test('a persisted interrupted refresh is discarded without contacting the API', async () => {
  const browser=browserCluster(), a=browser.tab(); const calls=refreshBackend();
  await a.session.login('a','b');const key=[...browser.data.keys()][0];
  const item=JSON.parse(browser.data.get(key));browser.data.set(key,JSON.stringify({...item,pending:true}));
  const count=calls.length;const reload=browser.tab();await reload.session.restoreSession();
  assert.equal(calls.length,count);assert.equal(browser.data.size,0);assert.equal(reload.session.getSessionStatus(),'anonymous');
});

test('lost refresh response removes persistence and is not retried on reload', async () => {
  const browser=browserCluster(), a=browser.tab();let rotations=0;
  setup(p=>{if(p==='/session/refresh'){rotations++;throw Error('lost');}});
  await a.session.login('a','b');await assert.rejects(a.session.refreshSession());
  await browser.tab().session.restoreSession();
  assert.equal(rotations,1);assert.equal(browser.data.size,0);
});

test('persistent logout during rotation cannot resurrect the session', async () => {
  const browser=browserCluster(), a=browser.tab();let release, started;
  const gate=new Promise(r=>release=r), entered=new Promise(r=>started=r);
  const calls=setup(async p=>{if(p==='/session/refresh'){started();await gate;return json(tokens('2'));}});
  await a.session.login('a','b');const refresh=a.session.refreshSession();await entered;
  const logout=a.session.logout();assert.equal(a.session.getSession(),null);release();
  await assert.rejects(refresh);await logout;
  assert.equal(browser.data.size,0);assert.equal(a.session.getSession(),null);
  assert.deepEqual(calls.filter(c=>c.method==='DELETE').map(c=>JSON.parse(c.body).refresh_token),['refresh-2']);
});

test('account changes clear other tabs and discard their outstanding domain responses', async () => {
  const browser=browserCluster(), a=browser.tab(), b=browser.tab();let release;
  const gate=new Promise(r=>release=r);refreshBackend();
  await a.session.login('a','b');await b.session.restoreSession();const original=b.session.getSession();
  b.session.listenForSessionChanges();const before=global.fetch;
  global.fetch=(url,init)=>String(url).endsWith('/slow')?gate.then(()=>json({private:true})):before(url,init);
  const slow=b.http.apiJson('/slow');const old=b.session.sessionGeneration();
  global.fetch=(url,init)=>String(url).endsWith('/session')&&init.method==='POST'?Promise.resolve(json(tokens('new-account'))):String(url).endsWith('/slow')?gate.then(()=>json({private:true})):before(url,init);
  await a.session.login('c','d');await browser.flush();release();
  await assert.rejects(slow);assert.ok(b.session.sessionGeneration()>old);
  assert.notEqual(b.session.getSession(),original);assert.equal(b.session.getSessionStatus(),'authenticated');
});

test('unavailable storage or locks falls back to memory and explains reload behavior', async () => {
  for(const option of [{blocked:true},{noLocks:true}]) {
    const browser=browserCluster(), a=browser.tab(option);refreshBackend();
    await a.session.restoreSession();await a.session.login('a','b');
    assert.equal(a.session.getSessionStatus(),'authenticated');assert.ok(a.session.getPersistenceWarning());
    assert.equal(browser.data.size,0);await a.session.refreshSession();
    const reload=browser.tab(option);await reload.session.restoreSession();assert.equal(reload.session.getSession(),null);
  }
});

test('invalid records and expired or revoked refresh tokens require login', async () => {
  for(const invalid of ['malformed','expired']) {
    const browser=browserCluster(), a=browser.tab();setup(()=>json({},401));await a.session.login('a','b');
    if(invalid==='malformed')browser.data.set([...browser.data.keys()][0],'{broken');
    const reload=browser.tab();await reload.session.restoreSession();
    assert.equal(reload.session.getSessionStatus(),'anonymous');assert.equal(browser.data.size,0);
  }
});

test('restoration rejects unauthorized profiles and revokes the new refresh', async () => {
  for(const invalid of [{...user,role:'tourist'},{...user,role:'supplier',partner_id:null}]) {
    const browser=browserCluster(), a=browser.tab();refreshBackend();await a.session.login('a','b');
    const calls=setup(()=>json(tokens('2')),invalid);const reload=browser.tab();await reload.session.restoreSession();
    assert.equal(reload.session.getSession(),null);assert.equal(browser.data.size,0);
    assert.equal(JSON.parse(calls.at(-1).body).refresh_token,'refresh-2');
  }
});

test('expired access rotates before sending the domain request', async () => {
  const {session,http}=modules();const calls=refreshBackend();
  await session.login('a','b');const original=Date.now;
  Date.now=()=>original()+901000;
  try { await http.apiJson('/protected'); } finally {Date.now=original;}
  assert.deepEqual(calls.slice(-2).map(c=>c.path),['/session/refresh','/protected']);
  assert.equal(new Headers(calls.at(-1).headers).get('Authorization'),'Bearer access-2');
});
