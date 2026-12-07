import {webOrigin} from './support/environment';
import {test,expect,type Page} from '@playwright/test';
test('map survives leaving and restoring the dashboard repeatedly',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await fixture(page);await login(page);
  for(let i=0;i<3;i++){
    await expect(page.locator('.leaflet-container:visible .leaflet-interactive')).toBeVisible();
    await page.getByRole('link',{name:'Cupons',exact:true}).click();
    await expect(page).toHaveURL(/admin\/cupons$/);
    await page.getByRole('link',{name:'Visão geral',exact:true}).click();
    await expect(page).toHaveURL(/admin\/dashboard$/);
    await expect(page.locator('.leaflet-container:visible .leaflet-interactive')).toBeVisible();
    await page.locator('.leaflet-container:visible .leaflet-interactive').click();
    await expect(page.locator('.leaflet-popup-content:visible')).toContainText('Encontro das águas');
    await page.locator('.leaflet-popup-close-button:visible').click();
  }
  expect(errors).toEqual([]);
});
const paths=['/dashboard/summary','/accesses','/rankings/tourist-spots','/heatmap','/distributions/country-of-origin','/distributions/interests'];
async function fixture(page:Page,{fail='',empty=false,lookupFail=false}={}){
  const calls:{path:string;query:string}[]=[];let failure=fail;
  await page.route('https://localhost:8443/api/v1/**',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/api/v1','');
    const headers={'access-control-allow-origin':webOrigin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
    const respond=(json:unknown,status=200)=>route.fulfill({status,json,headers});
    if(request.method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    if(path==='/session'||path==='/session/refresh'){await respond({access_token:'mock-access',refresh_token:'mock-refresh',expires_in:900,token_type:'bearer'});return;}
    if(path==='/me'){await respond({id:'operator-a',name:'Ana',surname:'Silva',email:'ana@example.test',country_of_origin:'Brasil',role:'admin',partner_id:null});return;}
    calls.push({path,query:url.search});expect(request.headers().authorization).toBe('Bearer mock-access');
    if(path===failure||(lookupFail&&['/categories','/admin/tourist-spots'].includes(path))){await respond({error:{code:'unavailable',message:'Internal'}},503);return;}
    const from='2026-12-01T04:00:00Z',to='2026-12-06T04:00:00Z';const n=empty?0:url.searchParams.get('period')==='month'?10:20;
    const bodies:Record<string,unknown>={
      '/dashboard/summary':{from,to,registered_tourists:n,tourist_logins:n+1,validated_visits:n+2,guarana_credited:n+3,guarana_spent:n+4},
      '/accesses':{total:n+1,by_period:empty?[]:[{start:from,end:to,count:n+1,tourist_logins:n+1}]},
      '/rankings/tourist-spots':{items:empty?[]:[{tourist_spot_id:'removed-id',visit_count:n}]},
      '/heatmap':{items:empty?[]:[{tourist_spot_id:'spot-a',name:'Encontro das águas',lat:-3.1,lng:-60,visit_count:n,weight:1}],total:empty?0:1,map_provider:'openstreetmap',attribution:'OpenStreetMap'},
      '/distributions/country-of-origin':{items:empty?[]:[{country_of_origin:'Brasil',count:8,share:.8},{country_of_origin:'Peru',count:2,share:.2}],total:empty?0:2,tourists:empty?0:10},
      '/distributions/interests':{items:empty?[]:[{interest:'nature',count:8,share:.8},{interest:'inactive-id',count:7,share:.7}],total:empty?0:2,tourists:empty?0:10,multiple_selection:true},
      '/categories':{items:[{id:'nature',name:'Natureza'}]},'/admin/tourist-spots':{items:[]},
    };await respond(bodies[path]??{error:{code:'unexpected',message:path}},bodies[path]?200:500);
  });return {calls,recover:()=>{failure='';}};
}
async function login(page:Page){await page.goto('/admin/dashboard');await page.getByLabel('E-mail',{exact:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).fill('secure123');await page.getByRole('button',{name:'Entrar no painel'}).click();await expect(page.getByRole('region',{name:'Resumo do período'}).getByText('Turistas cadastrados')).toBeVisible();}
test('six indicators show contracted totals, percentages, fallback IDs and OSM attribution',async({page})=>{
  const api=await fixture(page);await login(page);
  const summary=page.getByRole('region',{name:'Resumo do período'});await expect(summary.locator('dd')).toHaveText(['10','11','12','13','14']);
  await expect(page.getByRole('region',{name:'Acessos de turistas'}).locator('.insights-total')).toHaveText('11 logins');
  await expect(page.getByRole('region',{name:'Pontos mais visitados'})).toContainText('Ponto removed-id');
  const interests=page.getByRole('region',{name:'Interesses dos turistas'});await expect(interests).toContainText('Natureza');await expect(interests).toContainText('Categoria inactive-id');await expect(interests.locator('td')).toHaveText(['8','80%','7','70%']);
  await expect(page.locator('.leaflet-container')).toBeVisible();await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap');
  expect(new Set(api.calls.filter(call=>paths.includes(call.path)).map(call=>call.path)).size).toBe(6);
  await page.screenshot({path:'test-results/p05-desktop.png',fullPage:true});
  await page.reload();await expect(summary.locator('dd')).toHaveText(['10','11','12','13','14']);
});
test('common presets and inclusive custom dates reach all six widgets',async({page})=>{
  const api=await fixture(page);await login(page);await page.getByLabel('Período',{exact:true}).selectOption('week');await page.getByRole('button',{name:'Aplicar período'}).click();await expect(page.getByRole('region',{name:'Resumo do período'}).locator('dd').first()).toHaveText('20');
  await expect.poll(()=>api.calls.filter(call=>paths.includes(call.path)&&call.query==='?period=week').length).toBe(6);
  await page.getByLabel('Período',{exact:true}).selectOption('custom');await page.getByLabel('Data inicial',{exact:true}).fill('2026-12-05');await page.getByLabel('Data final (inclusive)').fill('2026-12-04');await page.getByRole('button',{name:'Aplicar período'}).click();await expect(page.locator('form [role=alert]')).toContainText('data final');expect(api.calls.some(call=>call.query.includes('custom'))).toBeFalsy();
  await page.getByLabel('Data final (inclusive)').fill('2026-12-05');await page.getByRole('button',{name:'Aplicar período'}).click();await expect.poll(()=>api.calls.filter(call=>call.query.includes('custom')).length).toBe(6);
  for(const call of api.calls.filter(call=>call.query.includes('custom'))){const query=new URLSearchParams(call.query);expect(query.get('from')).toBe('2026-12-05T04:00:00.000Z');expect(query.get('to')).toBe('2026-12-06T04:00:00.000Z');expect(query.has('segment')).toBeFalsy();}
});
test('failed widget is isolated and can recover without losing summary or historical rows',async({page})=>{
  const api=await fixture(page,{fail:'/heatmap',lookupFail:true});await login(page);const map=page.getByRole('region',{name:'Mapa de calor de visitas'});await expect(map.getByRole('alert')).toBeVisible();await expect(page.getByRole('region',{name:'Resumo do período'}).locator('dd').first()).toHaveText('10');await expect(page.getByRole('region',{name:'Pontos mais visitados'})).toContainText('Ponto removed-id');await expect(page.getByRole('region',{name:'Interesses dos turistas'})).toContainText('Categoria nature');
  api.recover();await map.getByRole('button',{name:'Tentar novamente'}).click();await expect(map.locator('.leaflet-container')).toBeVisible();
});
test('real zero and empty lists remain distinct and mobile dark layout fits',async({page})=>{
  await fixture(page,{empty:true});await page.setViewportSize({width:390,height:844});await login(page);await expect(page.getByRole('region',{name:'Resumo do período'}).locator('dd').first()).toHaveText('0');await expect(page.getByRole('region',{name:'Pontos mais visitados'})).toContainText('Nenhum registro neste período.');await expect(page.locator('.leaflet-container')).toHaveCount(0);
  await page.getByRole('button',{name:/Alternar para tema/}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p05-mobile-dark.png',fullPage:true});
});
test('slow map leaves summary available and old period responses cannot replace new results',async({page})=>{
  await fixture(page);
  let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/v1/heatmap?period=month',async route=>{
    if(route.request().method()==='OPTIONS'){await route.fallback();return;}
    await gate;await route.fulfill({json:{items:[],total:0,map_provider:'openstreetmap',attribution:'OpenStreetMap'},headers:{'access-control-allow-origin':webOrigin}}).catch(()=>{});
  });
  await login(page);const map=page.getByRole('region',{name:'Mapa de calor de visitas'});await expect(map.getByRole('status')).toContainText('Carregando');await expect(page.getByRole('region',{name:'Resumo do período'}).locator('dd').first()).toHaveText('10');
  await page.getByLabel('Período',{exact:true}).selectOption('year');await page.getByRole('button',{name:'Aplicar período'}).click();await expect(map.getByRole('cell',{name:'20',exact:true})).toBeVisible();release();await expect(map.getByRole('cell',{name:'20',exact:true})).toBeVisible();await expect(map).not.toContainText('Nenhum registro');
});
test('malformed response is unavailable instead of fabricated zeros',async({page})=>{
  await fixture(page);await page.route('**/api/v1/accesses?*',async route=>{if(route.request().method()==='OPTIONS'){await route.fallback();return;}await route.fulfill({json:{total:0},headers:{'access-control-allow-origin':webOrigin}});});await login(page);
  const accesses=page.getByRole('region',{name:'Acessos de turistas'});await expect(accesses.getByRole('alert')).toBeVisible();await expect(accesses.locator('.insights-total')).toHaveCount(0);
});
test('populated mobile map and distributions fit with visible attribution',async({page})=>{
  await fixture(page);await page.setViewportSize({width:390,height:844});await login(page);await page.getByRole('button',{name:/Alternar para tema/}).click();const map=page.getByRole('region',{name:'Mapa de calor de visitas'});await map.scrollIntoViewIfNeeded();await expect(map.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p05-mobile-populated.png',fullPage:true});
});
