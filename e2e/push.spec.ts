import {test,expect,type Page} from '@playwright/test';
import {webOrigin} from './support/environment';
import {auditAccessibility} from './support/accessibility';
export async function pushFixture(page:Page,options:{role?:string;provider?:string;count?:number;retry?:number|'abort'|'malformed';statusFailure?:boolean;listFailure?:boolean}={}){
  let items=Array.from({length:options.count??2},(_,i)=>({id:'delivery-'+i,notification_id:'notification-'+i,attempts:3,last_error:i===0?'Falha temporária <script>alert(1)</script>':null}));
  const calls:{path:string;method:string;query:string}[]=[];
  await page.route('https://localhost:8443/api/v1/**',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/api/v1',''),method=request.method();
    const headers={'access-control-allow-origin':webOrigin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
    const respond=(json:unknown,status=200)=>route.fulfill({status,json,headers});
    if(method==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    calls.push({path,method,query:url.search});
    if(path==='/session'||path==='/session/refresh'){await respond({access_token:'mock-access',refresh_token:'mock-refresh',expires_in:900,token_type:'bearer'});return;}
    if(path==='/me'){await respond({id:'operator-a',name:'Ana',surname:'Silva',email:'ana@example.test',country_of_origin:'Brasil',role:options.role??'admin',partner_id:options.role==='supplier'?'partner-a':null});return;}
    expect(request.headers().authorization).toBe('Bearer mock-access');
    if(path==='/admin/push/status'){await respond(options.statusFailure?{error:{code:'unavailable',message:'Raw'}}:{provider:options.provider??'disabled',deliveries:{dead:items.length,sent:4,skipped:1}},options.statusFailure?503:200);return;}
    if(path==='/admin/push/dead-letters'){await respond(options.listFailure?{error:{code:'forbidden',message:'Raw'}}:{items:items.slice(0,Number(url.searchParams.get('limit')))},options.listFailure?403:200);return;}
    if(path.endsWith('/retry')){
      expect(request.postData()).toBeNull();
      if(options.retry==='abort'){await route.abort('failed');return;}
      if(options.retry==='malformed'){await respond({id:'different-id',status:'pending'});return;}
      if(typeof options.retry==='number'){if(options.retry===409||options.retry===404)items=items.filter(item=>item.id!==path.split('/').at(-2));await respond({error:{code:options.retry===409?'not_dead_letter':'error',message:'Raw'}},options.retry);return;}
      const id=path.split('/').at(-2)!;items=items.filter(item=>item.id!==id);await respond({id,status:'pending'});return;
    }
    await respond({error:{code:'unexpected',message:path}},500);
  });return calls;
}
export async function loginPush(page:Page){await page.goto('/admin/notificacoes/push');await page.getByLabel('E-mail',{exact:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).fill('secure123');await page.getByRole('button',{name:'Entrar no painel'}).click();}
const row=(page:Page)=>page.locator('.push-records > li').filter({has:page.getByText('delivery-0',{exact:true})});
test('disabled provider, sparse counters, bounded list and explicit pending retry',async({page})=>{
  const calls=await pushFixture(page);await loginPush(page);await expect(page.getByText('Envio push desativado.',{exact:false})).toBeVisible();await expect(page.locator('.push-counters dd')).toHaveText(['0','4','2','1']);
  await expect(row(page)).toContainText('<script>alert(1)</script>');await expect(page.locator('.push-records script')).toHaveCount(0);
  await row(page).getByRole('button',{name:'Reprocessar entrega'}).click();await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(row(page).getByRole('button')).toBeFocused();expect(calls.filter(call=>call.method==='POST'&&call.path.endsWith('/retry'))).toHaveLength(0);
  await row(page).getByRole('button').click();await page.getByRole('button',{name:'Confirmar reprocessamento'}).dblclick();await expect(page.getByText('Reprocessamento solicitado para delivery-0.',{exact:false})).toBeVisible();await expect(row(page)).toHaveCount(0);expect(calls.filter(call=>call.path.endsWith('/retry'))).toHaveLength(1);
  await expect(page.locator('.push-counters dd').nth(2)).toHaveText('1');await page.screenshot({path:'test-results/p06-push-desktop.png',fullPage:true});
});
for(const status of [409,404,429])test(`retry HTTP ${status} never claims delivery`,async({page})=>{
  const calls=await pushFixture(page,{retry:status});await loginPush(page);await row(page).getByRole('button').click();await page.getByRole('button',{name:'Confirmar reprocessamento'}).click();await expect(page.locator('[role=alert]').filter({hasText:status===409?'não está mais':status===404?'não encontrada':'Limite de solicitações'})).toBeVisible();await expect(page.getByText('Reprocessamento solicitado',{exact:false})).toHaveCount(0);
  if(status!==429){await expect(row(page)).toHaveCount(0);expect(calls.filter(call=>call.path==='/admin/push/status').length).toBeGreaterThan(1);}
});
for(const retry of ['abort','malformed',503] as const)test(`unknown retry ${retry} is not automatically repeated`,async({page})=>{
  const calls=await pushFixture(page,{retry});await loginPush(page);await row(page).getByRole('button').click();await page.getByRole('button',{name:'Confirmar reprocessamento'}).click();await expect(page.getByRole('dialog').getByRole('alert')).toContainText('resultado é desconhecido');await expect(page.getByRole('button',{name:'Confirmar reprocessamento'})).toBeDisabled();await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(row(page).getByRole('button')).toBeDisabled();await page.getByRole('button',{name:'Atualizar dados'}).click();await expect(row(page).getByRole('button')).toBeDisabled();expect(calls.filter(call=>call.path.endsWith('/retry'))).toHaveLength(1);
});
test('status failure does not hide list and list denial is not empty',async({page})=>{
  await pushFixture(page,{statusFailure:true});await loginPush(page);await expect(page.getByRole('region',{name:'Status do provedor'}).getByRole('alert')).toBeVisible();await expect(row(page)).toBeVisible();await page.unroute('https://localhost:8443/api/v1/**');await pushFixture(page,{listFailure:true});await page.getByRole('button',{name:'Atualizar dados'}).click();await expect(page.getByRole('region',{name:'Fila de falhas'}).getByRole('alert')).toContainText('Acesso negado');await expect(page.getByText('Nenhuma entrega com falha nesta consulta.')).toHaveCount(0);
});
test('empty list and custom limit are explicit, mobile dark does not overflow',async({page})=>{
  const calls=await pushFixture(page,{count:0});await page.setViewportSize({width:390,height:844});await loginPush(page);await expect(page.getByText('Nenhuma entrega com falha nesta consulta.')).toBeVisible();await page.getByLabel('Limite de registros').fill('25');await page.getByRole('button',{name:'Aplicar limite'}).click();await expect.poll(()=>calls.some(call=>call.query==='?limit=25')).toBeTruthy();await expect(page.getByText('Lista limitada a 25 registros',{exact:false})).toBeVisible();await page.getByRole('button',{name:/Alternar para tema/}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p06-push-mobile.png',fullPage:true});
});
test('supplier cannot access push or issue administrative requests',async({page})=>{
  const calls=await pushFixture(page,{role:'supplier'});await loginPush(page);await expect(page).toHaveURL(/fornecedor\/validar-cupom$/);await expect(page.getByRole('link',{name:'Notificações',exact:true})).toHaveCount(0);expect(calls.some(call=>call.path.startsWith('/admin/'))).toBeFalsy();
});
test('push is accessible in light and dark, including keyboard confirmation',async({page})=>{
  await pushFixture(page,{provider:'fcm'});await loginPush(page);await expect(row(page)).toBeVisible();await auditAccessibility(page);
  const trigger=row(page).getByRole('button');await trigger.focus();await page.keyboard.press('Enter');await expect(page.getByRole('dialog')).toBeVisible();await auditAccessibility(page);await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
  await page.getByRole('button',{name:/Alternar para tema/}).click();await auditAccessibility(page);
});
test('maximum bounded list renders 500 mocked records without pagination claims',async({page},testInfo)=>{
  await pushFixture(page,{count:500});await loginPush(page);await expect(page.locator('.push-records > li')).toHaveCount(100);await page.getByLabel('Limite de registros').fill('500');const start=Date.now();await page.getByRole('button',{name:'Aplicar limite'}).click();await expect(page.locator('.push-records > li')).toHaveCount(500);
  await testInfo.attach('local-500-records',{body:JSON.stringify({scope:'Mock API, single browser, not backend load or p95',elapsed_ms:Date.now()-start,records:500}),contentType:'application/json'});
  await expect(page.getByText('Lista limitada a 500 registros, sem paginação ou total geral disponível.')).toBeVisible();
});
