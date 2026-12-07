import {webOrigin} from './support/environment';
import {auditAccessibility} from './support/accessibility';
import { expect, test, type Page } from '@playwright/test';
const me = { id: 'admin-1', role: 'admin', name: 'Ana', surname: 'Silva', email: 'ana@example.test', country_of_origin: 'Brasil', partner_id: null as string | null };
test('login, dashboard and profile pass accessibility checks with keyboard navigation',async({page})=>{
  await mockApi(page);await page.goto('/login');await auditAccessibility(page);await signIn(page);
  await expect(page.getByRole('region',{name:'Resumo do período'}).getByText('Turistas cadastrados')).toBeVisible();await auditAccessibility(page);
  await page.keyboard.press('Tab');await page.getByRole('link',{name:'Meu perfil',exact:true}).click();await expect(page.getByLabel('Nome',{exact:true})).toBeVisible();await auditAccessibility(page);
});
async function mockApi(page: Page, role = 'admin') {
  const requests: {path: string; method: string; body: unknown}[] = [];
  let profile = {...me,role,partner_id:role==='supplier'?'partner-1':null};
  await page.route('https://localhost:8443/api/v1/**', async route => {
    const request=route.request(); const path=new URL(request.url()).pathname;
    const headers={'access-control-allow-origin':webOrigin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS'};
    if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    const body=request.postDataJSON();requests.push({path,method:request.method(),body});
    if((path==='/api/v1/session' || path==='/api/v1/session/refresh') && request.method()==='POST'){
      await route.fulfill({json:{access_token:'test-access',refresh_token:'test-refresh',expires_in:900,token_type:'bearer'},headers});return;
    }
    if(path==='/api/v1/session' && request.method()==='DELETE'){await route.fulfill({status:204,headers});return;}
    if(path==='/api/v1/me'){
      if(request.method()==='PATCH')profile={...profile,...body};
      await route.fulfill({json:profile,headers});return;
    }
    const from='2026-12-01T04:00:00Z',to='2026-12-06T04:00:00Z';
    const bodies:Record<string,unknown>={
      '/api/v1/dashboard/summary':{from,to,registered_tourists:0,tourist_logins:0,validated_visits:0,guarana_credited:0,guarana_spent:0},
      '/api/v1/accesses':{total:0,by_period:[]},'/api/v1/rankings/tourist-spots':{items:[]},
      '/api/v1/heatmap':{items:[],total:0,map_provider:'openstreetmap',attribution:'OpenStreetMap'},
      '/api/v1/distributions/country-of-origin':{items:[],total:0,tourists:0},
      '/api/v1/distributions/interests':{items:[],total:0,tourists:0,multiple_selection:true},
      '/api/v1/categories':{items:[]},'/api/v1/admin/tourist-spots':{items:[]},'/api/v1/admin/events':{items:[]},
    };
    await route.fulfill({status:bodies[path]?200:500,json:bodies[path]??{error:{code:'unexpected',message:'Unexpected endpoint'}},headers});
  });
  return requests;
}
async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('E-mail',{exact:true}).fill('ana@example.test');
  await page.getByLabel('Senha',{exact:true}).fill('secret123');
  await page.getByRole('button',{name:'Entrar no painel'}).click();
}
test('admin login, profile patch, theme and logout use current contract',async({page})=>{
  const calls=await mockApi(page);await signIn(page);
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
  await expect(page.getByRole('heading',{name:'Visão geral'})).toBeVisible();
  await page.screenshot({path:'test-results/admin-desktop.png',fullPage:true,caret:"initial"});
  await page.getByRole('link',{name:'Meu perfil',exact:true}).click();
  await expect(page.getByLabel('Nome',{exact:true})).toHaveValue('Ana');
  await page.getByLabel('Nome',{exact:true}).fill('Anabela');
  await page.getByRole('button',{name:'Salvar alterações'}).click();
  await expect(page.getByRole('status')).toHaveText('Perfil atualizado.');
  expect(calls.find(c=>c.method==='PATCH')?.body).toEqual({name:'Anabela'});
  await page.getByRole('button',{name:/Alternar para tema/}).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.screenshot({path:'test-results/profile-dark.png',fullPage:true,caret:"initial"});
  const stored=await page.evaluate(()=>Object.entries(localStorage).filter(([key])=>key.startsWith('passanorte.refresh.v1:')));
  expect(stored).toHaveLength(1);
  expect(JSON.parse(stored[0][1]).refresh_token).toBe('test-refresh');
  expect(stored[0][1]).not.toContain('test-access');
  expect(await page.evaluate(()=>sessionStorage.length)).toBe(0);
  expect((await page.context().cookies()).filter(c=>c.name.startsWith('passanorte'))).toEqual([]);
  await page.getByRole('button',{name:'Sair',exact:true}).click();
  await expect(page).toHaveURL(/\/login/);
  expect(calls.filter(c=>c.method!=='GET').every(c=>['/api/v1/session','/api/v1/me'].includes(c.path))).toBeTruthy();
});
test('supplier sees only validation and profile and cannot enter admin',async({page})=>{
  const calls=await mockApi(page,'supplier');await signIn(page);
  await expect(page).toHaveURL(/\/fornecedor\/validar-cupom$/);
  await expect(page.getByRole('link',{name:'Parceiros',exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Validar cupom',exact:true})).toBeVisible();
  // Client navigation must enforce the same role guard as restored sessions.
  await page.evaluate(()=>{history.pushState(null,'','/admin/dashboard');window.dispatchEvent(new PopStateEvent('popstate'));});
  await expect(page).toHaveURL(/\/acesso-negado$/);
  expect(calls.some(c=>c.path.includes('/admin/'))).toBeFalsy();
});
test('tourist token is rejected after /me',async({page})=>{
  await mockApi(page,'tourist');await signIn(page);
  await expect(page.locator('form').getByRole('alert')).toContainText('não tem acesso ao painel');
  await expect(page).toHaveURL(/\/login$/);
});
test('reload and new tab restore the session; logout clears both',async({page,context})=>{
  await mockApi(page);await signIn(page);await expect(page).toHaveURL(/dashboard$/);
  const tab=await context.newPage();await mockApi(tab);await tab.goto('/admin/dashboard');
  await expect(tab.getByRole('heading',{name:'Visão geral'})).toBeVisible();
  await page.reload();await expect(page.getByRole('heading',{name:'Visão geral'})).toBeVisible();
  await page.getByRole('button',{name:'Sair',exact:true}).click();
  await expect(page).toHaveURL(/\/login/);await expect(tab).toHaveURL(/\/login/);
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('passanorte.refresh.v1:')))).toEqual([]);
});
test('legacy URLs preserve direct edit destination through login',async({page})=>{
  await mockApi(page);await page.goto('/admin/events/event-opaque/edit');
  await expect(page).toHaveURL(/login\?next=%2Fadmin%2Feventos%2Fevent-opaque/);
  await page.getByLabel('E-mail',{exact:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).fill('secret123');
  await page.getByRole('button',{name:'Entrar no painel'}).click();
  await expect(page).toHaveURL(/\/admin\/eventos\/event-opaque$/);
  await expect(page.getByRole('heading',{name:'Cadastro não encontrado',exact:true})).toBeVisible();
});
test('mobile drawer closes with Escape and pages do not overflow',async({page})=>{
  await page.setViewportSize({width:390,height:844});await mockApi(page);await signIn(page);
  await expect(page).toHaveURL(/dashboard$/);
  await page.getByRole('button',{name:'Abrir navegação'}).click();
  await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/admin-mobile.png',fullPage:true,caret:"initial"});
});
test('login renders responsive light theme and gateway text error',async({page})=>{
  await page.route('https://localhost:8443/api/v1/**',route=>route.fulfill({status:502,body:'bad gateway',headers:{'access-control-allow-origin':webOrigin}}));
  await page.goto('/login');await page.screenshot({path:'test-results/login-desktop.png',fullPage:true,caret:"initial"});
  await page.getByLabel('E-mail',{exact:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).fill('secret123');await page.getByRole('button',{name:'Entrar no painel'}).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Não foi possível entrar. Verifique os dados informados ou tente novamente mais tarde.');
});

test('invalid email is rejected locally with an accessible message and can be corrected', async ({page}) => {
  const calls = await mockApi(page);
  await page.goto('/login');
  const email = page.getByLabel('E-mail', {exact:true});
  await page.getByLabel('Senha', {exact:true}).fill('secret123');
  for (const value of ['', 'admin@example', 'admin@', 'admin@example..com', 'admin..name@example.com']) {
    await email.fill(value);
    await page.getByRole('button', {name:'Entrar no painel'}).click();
    await expect(page.locator('#email-error')).toHaveText('Insira um endereço email válido');
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(email).toBeFocused();
    expect(calls).toHaveLength(0);
  }
  await email.fill('admin@example.com');
  await expect(page.locator('#email-error')).toHaveCount(0);
  await page.getByRole('button', {name:'Entrar no painel'}).click();
  await expect(page).toHaveURL(/\/admin\/dashboard$/);
});

for (const status of [401, 422, 500]) {
  test(`login normalizes HTTP ${status} without exposing API messages`, async ({page}) => {
    await page.route('https://localhost:8443/api/v1/**', route => route.fulfill({status, json:{error:{code:'validation_error',message:'Payload inválido.'}}, headers:{'access-control-allow-origin':webOrigin}}));
    await signIn(page);
    await expect(page.locator('form').getByRole('alert')).toHaveText(status === 401
      ? 'Login e/ou senha incorretos'
      : 'Não foi possível entrar. Verifique os dados informados ou tente novamente mais tarde.');
    await expect(page.getByText('Payload inválido.', {exact:true})).toHaveCount(0);
  });
}

test('login uses the generic message for connection failures', async ({page}) => {
  await page.route('https://localhost:8443/api/v1/**', route => route.abort('failed'));
  await signIn(page);
  await expect(page.locator('form').getByRole('alert')).toHaveText('Não foi possível entrar. Verifique os dados informados ou tente novamente mais tarde.');
});
