import {webOrigin} from './support/environment';
import {auditAccessibility} from './support/accessibility';
import {test,expect,type Page} from '@playwright/test';
test('catalog forms have accessible labels, controls and map alternatives',async({page})=>{
  await fixture(page);await login(page,'/admin/pontos/spot-a');await expect(field(page,'Nome do ponto')).toBeVisible();await expect(page.locator('.leaflet-marker-icon:visible')).toBeVisible();await auditAccessibility(page);
  await page.goto('/admin/rotas/route-a');await expect(page.getByRole('heading',{name:'Editar rota',exact:true})).toBeVisible();await auditAccessibility(page);
  await page.goto('/admin/eventos/event-a');await expect(page.getByRole('heading',{name:'Editar evento',exact:true})).toBeVisible();await auditAccessibility(page);
});
test('new spot starts in Manaus and wraps longitude after panning across world copies',async({page})=>{
  await fixture(page);await login(page,'/admin/pontos/novo');
  await expect(page.getByRole('button',{name:'Atualizar categorias'})).toHaveCount(0);
  await expect(page.getByRole('checkbox',{name:'Natureza'})).toBeVisible();
  await expect(field(page,'Latitude')).toHaveValue('');await expect(field(page,'Longitude')).toHaveValue('');
  const map=page.locator('.leaflet-container:visible');await expect(map).toBeVisible();
  await map.click({position:{x:300,y:144}});
  expect(Math.abs(Number(await field(page,'Latitude').inputValue())+3.119)).toBeLessThan(.1);
  expect(Math.abs(Number(await field(page,'Longitude').inputValue())+60.0217)).toBeLessThan(.1);
  await map.getByRole('button',{name:'Zoom out'}).click({clickCount:14,delay:300});
  await map.scrollIntoViewIfNeeded();const box=(await map.boundingBox())!;
  for(let i=0;i<3;i++){
    await page.mouse.move(box.x+box.width-30,box.y+110);await page.mouse.down();await page.mouse.move(box.x+30,box.y+110,{steps:20});await page.mouse.up();
  }
  await map.click({position:{x:300,y:144}});
  const lng=Number(await field(page,'Longitude').inputValue());expect(lng).toBeGreaterThanOrEqual(-180);expect(lng).toBeLessThanOrEqual(180);
  await expect(map.locator('.leaflet-marker-icon')).toBeVisible();
  await map.getByRole('button',{name:'Zoom out'}).click({clickCount:15,delay:300});
  const marker=(await map.locator('.leaflet-marker-icon').boundingBox())!;
  await page.mouse.move(marker.x+marker.width/2,marker.y+10);await page.mouse.down();await page.mouse.move(box.x+box.width-30,marker.y+10,{steps:30});await page.mouse.up();
  const dragged=Number(await field(page,'Longitude').inputValue());expect(dragged).toBeGreaterThanOrEqual(-180);expect(dragged).toBeLessThanOrEqual(180);
});
test('spot map survives route restoration and remains interactive',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await fixture(page);await login(page,'/admin/pontos/spot-a');
  await expect(page.locator('.leaflet-container:visible .leaflet-marker-icon')).toBeVisible();
  await page.getByRole('link',{name:'Eventos',exact:true}).click();
  await expect(page).toHaveURL(/admin\/eventos$/);
  await page.goBack();
  const map=page.locator('.leaflet-container:visible');
  await expect(map.locator('.leaflet-marker-icon')).toBeVisible();
  await map.getByRole('button',{name:'Zoom in'}).click();
  await expect(field(page,'Latitude')).toHaveValue('-3');
  expect(errors).toEqual([]);
});
test.use({timezoneId:'America/Los_Angeles'});
const category={id:'cat-a',name:'Natureza'};
const baseSpot={id:'spot-a',name:'Bosque',description:'Área natural',latitude:-3,longitude:-60,address:'Rua do Bosque',image_url:null,duration_minutes:null,maps_url:null,tolerance_radius_m:50,status:'open',categories:[category],schedule:[] as {day_of_week:number;opens_at:string;closes_at:string;all_day?:boolean}[],events:[],timezone:'America/Manaus'};
async function fixture(page:Page,options:{scheduleFailure?:boolean;role?:string;denied?:boolean;routeFailure?:boolean}={}){
  const spots=[{...baseSpot},{...baseSpot,id:'spot-b',name:'Museu',status:'temporarily_closed'},{...baseSpot,id:'spot-c',name:'Porto Antigo',status:'permanently_closed'}];
  const events=[{id:'event-a',tourist_spot_id:'spot-a',title:'Festa histórica',description:'Celebração',starts_at:'2025-01-01T14:00:00Z',occurs_at:'2025-01-01T14:00:00Z',ends_at:'2025-01-01T18:00:00Z' as string|null,ticket_price:0}];
  const routes=[{id:'route-a',name:'Rota reduzida',description:null as string|null,points:['spot-a'],category_ids:['cat-a'],reward_amount:10,is_active:false}];
  const calls:{path:string;method:string;body:Record<string,unknown>|null;search:string}[]=[];let sequence=0,scheduleFailed=false,routeFailed=false;
  await page.route('https://tile.openstreetmap.org/**',route=>route.abort());
  await page.route('https://localhost:8443/api/v1/**',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api/v1',''),method=req.method();
    const headers={'access-control-allow-origin':webOrigin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,PUT,DELETE,OPTIONS'};
    const respond=(data:unknown,status=200)=>route.fulfill({status,json:data,headers});
    if(method==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    const body=req.postDataJSON();calls.push({path,method,body,search:url.search});
    if((path==='/session'||path==='/session/refresh')&&method==='POST'){await respond({access_token:'mock-access',refresh_token:'mock-refresh',expires_in:900,token_type:'bearer'});return;}
    if(path==='/session'&&method==='DELETE'){await route.fulfill({status:204,headers});return;}
    if(path==='/me'){await respond({id:'admin-one',name:'Ana',surname:'Silva',email:'ana@example.test',country_of_origin:'Brasil',role:options.role??'admin',partner_id:options.role==='supplier'?'partner-one':null});return;}
    if(options.denied){await respond({error:{code:'forbidden',message:'Negado'}},403);return;}
    if(path==='/categories'){await respond({items:[category]});return;}
    if(path==='/admin/tourist-spots'){await respond({items:spots});return;}
    if(path.startsWith('/admin/tourist-spots/')){const found=spots.find(s=>s.id===path.split('/').at(-1));await respond(found??{error:{code:'not_found',message:'Ausente'}},found?200:404);return;}
    if(path==='/admin/events'){await respond({items:events});return;}
    if(path==='/admin/routes'){await respond({items:routes});return;}
    if(path==='/tourist-spots'&&method==='POST'){const item={...baseSpot,...body,id:'new-spot-'+(++sequence),categories:[category]};spots.push(item);await respond({id:item.id,name:item.name,status:item.status},201);return;}
    if(path.startsWith('/tourist-spots/')){
      const id=path.split('/')[2],index=spots.findIndex(s=>s.id===id);if(index<0){await respond({error:{code:'not_found',message:'Ausente'}},404);return;}
      if(method==='DELETE'){spots.splice(index,1);await route.fulfill({status:204,headers});return;}
      if(path.endsWith('/schedule')){
        if(options.scheduleFailure&&!scheduleFailed){scheduleFailed=true;await respond({error:{code:'schedule_overlap',message:'Payload inválido.'}},422);return;}
        spots[index].schedule=body.schedule;await respond({id,schedule:body.schedule});return;
      }
      if(path.endsWith('/status')&&spots[index].status==='permanently_closed'){await respond({error:{code:'invalid_status_transition',message:'Conflito'}},409);return;}
      Object.assign(spots[index],body);await respond({id,name:spots[index].name,status:spots[index].status});return;
    }
    if(path==='/events'&&method==='POST'){const item={...events[0],...body,id:'new-event-'+(++sequence)};events.push(item);await respond(item,201);return;}
    if(path.startsWith('/events/')){const index=events.findIndex(e=>e.id===path.split('/').at(-1));if(index<0){await respond({},404);return;}if(method==='DELETE'){events.splice(index,1);await route.fulfill({status:204,headers});return;}Object.assign(events[index],body);await respond(events[index]);return;}
    if(path==='/routes'&&method==='POST'){const item={...routes[0],...body,id:'new-route-'+(++sequence)};routes.push(item);await respond(item,201);return;}
    if(path.startsWith('/routes/')){
      const index=routes.findIndex(r=>r.id===path.split('/').at(-1));if(index<0){await respond({},404);return;}
      if(method==='DELETE'){routes.splice(index,1);await route.fulfill({status:204,headers});return;}
      if(options.routeFailure&&!routeFailed){routeFailed=true;await respond({error:{code:'invalid_route_points',message:'Payload inválido.'}},422);return;}
      Object.assign(routes[index],body);await respond(routes[index]);return;
    }
    await respond({error:{code:'unexpected_endpoint',message:path}},500);
  });return {calls,spots,events,routes};
}
async function login(page:Page,path:string){await page.goto(path);await expect(page).toHaveURL(/login/);await page.getByLabel('E-mail',{exact:true}).filter({visible:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).filter({visible:true}).fill('secure123');await page.getByRole('button',{name:'Entrar no painel'}).click();}
const field=(page:Page,name:string)=>page.getByLabel(name,{exact:true}).filter({visible:true});
async function fillSpot(page:Page){await field(page,'Nome do ponto').fill('Jardim');await field(page,'Descrição').fill('Jardim aberto à visitação');await field(page,'Endereço').fill('Rua das Flores');await field(page,'Latitude').fill('-3.1');await field(page,'Longitude').fill('-60.1');await page.getByRole('checkbox',{name:'Natureza'}).check();}

test('spot creation recovers partial schedule failure without recreating the point',async({page})=>{
  const api=await fixture(page,{scheduleFailure:true});await login(page,'/admin/pontos/novo');await fillSpot(page);
  await page.getByRole('button',{name:'Adicionar intervalo'}).click();await page.getByRole('checkbox',{name:'24 horas'}).check();await page.getByRole('button',{name:'Criar ponto'}).click();
  await expect(page.getByText('Os dados do ponto foram salvos.',{exact:false})).toBeVisible();await expect(field(page,'Nome do ponto')).toHaveValue('Jardim');
  await page.getByRole('button',{name:'Salvar horários pendentes'}).click();await expect(page).toHaveURL(/pontos\/new-spot-/);await expect(page.getByRole('heading',{name:'Editar ponto',exact:true})).toBeVisible();
  expect(api.calls.filter(c=>c.path==='/tourist-spots'&&c.method==='POST')).toHaveLength(1);
  expect(api.calls.filter(c=>c.method==='PUT')).toHaveLength(2);
  expect(api.calls.find(c=>c.method==='PUT')?.body).toEqual({schedule:[{day_of_week:0,opens_at:'00:00',closes_at:'24:00',all_day:true}]});
  expect(api.calls.find(c=>c.method==='POST'&&c.path==='/tourist-spots')?.body).not.toHaveProperty('schedule');
  await expect(page.locator('.leaflet-marker-icon').filter({visible:true})).toBeVisible();
  expect(await page.locator('.leaflet-marker-icon').filter({visible:true}).getAttribute('src')).not.toContain('[object Object]');
  await page.screenshot({path:'test-results/p03-spot-desktop.png',fullPage:true});
});

test('spot editing sends partial patch, supports empty schedule and terminal status with confirmed removal',async({page})=>{
  const api=await fixture(page);api.spots[0].schedule=[{day_of_week:1,opens_at:'09:00',closes_at:'18:00'}];await login(page,'/admin/pontos/spot-a');
  await field(page,'Endereço').fill('Novo endereço');await page.getByRole('button',{name:'Remover intervalo 1'}).click();await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Cadastro salvo.',{exact:true})).toBeVisible();
  expect(api.calls.find(c=>c.path==='/tourist-spots/spot-a'&&c.method==='PATCH')?.body).toEqual({address:'Novo endereço'});
  expect(api.calls.find(c=>c.method==='PUT')?.body).toEqual({schedule:[]});
  await field(page,'Novo status').selectOption('permanently_closed');await page.getByRole('button',{name:'Alterar status'}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(page.getByText('O fechamento é permanente e não pode ser revertido.')).toBeVisible();
  await page.getByRole('button',{name:'Remover ponto',exact:true}).click();await page.getByRole('button',{name:'Cancelar',exact:true}).click();expect(api.calls.some(c=>c.method==='DELETE')).toBeFalsy();
  await page.getByRole('button',{name:'Remover ponto',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(page).toHaveURL(/\/admin\/pontos$/);
  expect(api.calls.filter(c=>c.method==='DELETE')).toHaveLength(1);
});

test('overlapping schedules fail locally and preserve entered fields',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/pontos/novo');await fillSpot(page);
  await page.getByRole('button',{name:'Adicionar intervalo'}).click();await page.getByRole('button',{name:'Adicionar intervalo'}).click();await page.getByRole('button',{name:'Criar ponto'}).click();
  await expect(page.getByText('Os intervalos de um mesmo dia não podem se sobrepor.')).toBeVisible();expect(api.calls.some(c=>c.path==='/tourist-spots'&&c.method==='POST')).toBeFalsy();await expect(field(page,'Nome do ponto')).toHaveValue('Jardim');
});

test('event creation uses configured timezone and excludes terminal points',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/eventos/novo');await field(page,'Ponto turístico').selectOption('spot-b');await expect(field(page,'Ponto turístico').locator('option[value="spot-c"]')).toHaveCount(0);
  await field(page,'Título').fill('Encontro');await field(page,'Descrição').fill('Uma experiência');await field(page,'Início').fill('2027-01-01T10:30');await field(page,'Fim (opcional)').fill('2027-01-01T12:00');await page.getByRole('button',{name:'Criar evento'}).click();await expect(page).toHaveURL(/eventos\/new-event-/);
  const body=api.calls.find(c=>c.path==='/events'&&c.method==='POST')?.body;expect(body?.starts_at).toBe('2027-01-01T14:30:00.000Z');expect(body?.ends_at).toBe('2027-01-01T16:00:00.000Z');expect(body?.tourist_spot_id).toBe('spot-b');expect(body).not.toHaveProperty('occurs_at');
});

test('historic event is loaded through admin list, clears end without changing point and can be deleted',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/eventos/event-a');await expect(field(page,'Ponto turístico')).toHaveAttribute('readonly','');await field(page,'Fim (opcional)').fill('');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Cadastro salvo.',{exact:true})).toBeVisible();
  expect(api.calls.find(c=>c.path==='/events/event-a'&&c.method==='PATCH')?.body).toEqual({ends_at:null});expect(api.calls.some(c=>c.method==='GET'&&c.path.includes('/events/'))).toBeFalsy();
  await page.getByRole('button',{name:'Remover evento',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(page).toHaveURL(/\/admin\/eventos$/);
});

test('inactive reduced route must be repaired, preserves order and recovers server conflict',async({page})=>{
  const api=await fixture(page,{routeFailure:true});await login(page,'/admin/rotas/route-a');await page.getByRole('checkbox',{name:'Rota ativa'}).check();await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Escolha de 2 a 100 pontos distintos e disponíveis.',{exact:false})).toBeVisible();
  await field(page,'Adicionar ponto').selectOption('spot-b');await page.getByRole('button',{name:'Adicionar à rota'}).click();await expect(field(page,'Adicionar ponto').locator('option[value="spot-b"]')).toHaveCount(0);
  await page.getByRole('button',{name:'Mover Museu para cima'}).click();await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Há pontos indisponíveis na rota.',{exact:false}).first()).toBeVisible();
  await expect(page.locator('.catalog-route-points li').first()).toContainText('Museu');await page.getByRole('button',{name:'Atualizar opções'}).click();await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Cadastro salvo.',{exact:true})).toBeVisible();
  expect(api.calls.filter(c=>c.path==='/routes/route-a'&&c.method==='PATCH').at(-1)?.body).toEqual({points:['spot-b','spot-a'],is_active:true});expect(api.calls.some(c=>c.method==='GET'&&c.path.includes('/routes/'))).toBeFalsy();
  await page.getByRole('checkbox',{name:'Rota ativa'}).uncheck();await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect.poll(()=>api.routes[0].is_active).toBe(false);
  expect(api.calls.some(c=>c.method==='DELETE')).toBeFalsy();
});

test('route creation, optional description clearing and permanent removal use distinct payloads',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/rotas/nova');await field(page,'Nome da rota').fill('Caminho');await field(page,'Descrição (opcional)').fill('Passeio');await page.getByRole('checkbox',{name:'Natureza'}).check();
  for(const id of ['spot-a','spot-b']){await field(page,'Adicionar ponto').selectOption(id);await page.getByRole('button',{name:'Adicionar à rota'}).click();}
  await page.getByRole('button',{name:'Criar rota'}).click();await expect(page).toHaveURL(/rotas\/new-route-/);await field(page,'Descrição (opcional)').fill('');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Cadastro salvo.',{exact:true}).filter({visible:true})).toBeVisible();
  expect(api.calls.find(c=>c.path.startsWith('/routes/')&&c.method==='PATCH')?.body).toEqual({description:null});
  await page.getByRole('button',{name:'Remover rota',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(page).toHaveURL(/\/admin\/rotas$/);expect(api.calls.filter(c=>c.method==='DELETE')).toHaveLength(1);
});

test('catalog filters are local and mobile views do not overflow',async({page})=>{
  const api=await fixture(page);await page.setViewportSize({width:390,height:844});await login(page,'/admin/pontos');await field(page,'Situação').selectOption('permanently_closed');await expect(page.locator('.catalog-record')).toHaveCount(1);await expect(page.locator('.catalog-record')).toContainText('Porto Antigo');
  expect(api.calls.filter(c=>c.method==='GET').every(c=>!c.search)).toBeTruthy();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p03-list-mobile.png',fullPage:true});
  await page.goto('/admin/eventos/novo');await expect(page.getByRole('heading',{name:'Novo evento',exact:true})).toBeVisible();await page.getByRole('button',{name:/Alternar para tema/}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p03-event-mobile-dark.png',fullPage:true});
});

test('supplier does not load catalog endpoints and denied data is not displayed as empty',async({page})=>{
  const api=await fixture(page,{role:'supplier'});await login(page,'/admin/pontos');await expect(page).toHaveURL(/fornecedor\/validar-cupom/);expect(api.calls.some(c=>c.path.includes('/admin/')||c.path==='/categories')).toBeFalsy();
});

test('server denial and missing event have explicit recovery',async({page})=>{
  await fixture(page,{denied:true});await login(page,'/admin/eventos');await expect(page.locator('.empty-module [role="alert"]')).toContainText('Acesso negado');await expect(page.getByText('Nenhum cadastro disponível')).toHaveCount(0);
  await page.unroute('https://localhost:8443/api/v1/**');await fixture(page);await page.goto('/admin/eventos/missing');await expect(page.getByRole('heading',{name:'Cadastro não encontrado'})).toBeVisible();await page.getByRole('link',{name:'Voltar à lista',exact:true}).click();await expect(page.getByRole('heading',{name:'Eventos',exact:true})).toBeVisible();
});

test('unknown schedule result requires consultation and never recreates the saved spot',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/pontos/novo');await fillSpot(page);await page.getByRole('button',{name:'Adicionar intervalo'}).click();let writes=0;
  await page.route('https://localhost:8443/api/v1/tourist-spots/*/schedule',async route=>{if(route.request().method()==='PUT'){writes++;await route.abort('failed');}else await route.fallback();});
  await page.getByRole('button',{name:'Criar ponto'}).click();await expect(page.getByRole('button',{name:'Consultar servidor'})).toBeVisible();await expect(page.getByRole('button',{name:'Salvar horários pendentes'})).toBeDisabled();
  await page.getByRole('button',{name:'Consultar servidor'}).click();await expect(page.getByText('Ponto encontrado:',{exact:false})).toBeVisible();
  expect(writes).toBe(1);expect(api.calls.filter(c=>c.path==='/tourist-spots'&&c.method==='POST')).toHaveLength(1);
  await page.unroute('https://localhost:8443/api/v1/tourist-spots/*/schedule');await page.getByRole('button',{name:'Conferi os dados, permitir nova tentativa'}).click();await page.getByRole('button',{name:'Salvar horários pendentes'}).click();await expect(page).toHaveURL(/pontos\/new-spot-/);
  expect(api.calls.filter(c=>c.path==='/tourist-spots'&&c.method==='POST')).toHaveLength(1);
});

test('route controls and spot schedule fit mobile screens',async({page})=>{
  await fixture(page);await page.setViewportSize({width:390,height:844});await login(page,'/admin/rotas/route-a');await expect(page.getByRole('heading',{name:'Editar rota',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p03-route-mobile.png',fullPage:true});
  await page.goto('/admin/pontos/spot-a');await page.getByRole('button',{name:'Adicionar intervalo'}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
