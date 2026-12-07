import {webOrigin} from './support/environment';
import {auditAccessibility} from './support/accessibility';
import {test,expect,type Page} from '@playwright/test';
test('coupon editor and supplier validation pass accessibility checks',async({page})=>{
  await fixture(page);await login(page,'/admin/cupons/novo');await expect(page.getByLabel('Título do cupom',{exact:true})).toBeVisible();await auditAccessibility(page);
  await page.goto('/admin/validar-cupom');await expect(page.getByRole('heading',{name:'Validar cupom',exact:true})).toBeVisible();await auditAccessibility(page);
});
import {QRCodeWriter,BarcodeFormat} from '@zxing/library';
const original={id:'coupon-a',partner_id:'partner-a',partner_name:'Rio Turismo',partner_cnpj:'11222333000181',title:'Passeio',benefit:'Desconto',conditions:'Apresente o código',cost:10,availability:0,is_active:true,already_redeemed:false,redeemable:false};
async function fixture(page:Page,options:{supplier?:boolean;validation?:{status:number;code:string};abort?:boolean;malformed?:boolean;inactive?:boolean}={}){
  const coupons=[{...original},{...original,id:'coupon-b',title:'Oferta inativa',is_active:false,availability:5}];
  const partners=[{id:'partner-a',name:'Rio Turismo',cnpj:'11222333000181',contact:'Contato',is_active:true},{id:'partner-b',name:'Mata',cnpj:'04252011000110',contact:'Contato',is_active:false}];
  const calls:{path:string;method:string;body:Record<string,unknown>|null;query:string}[]=[];let sequence=0;
  await page.route('https://localhost:8443/api/v1/**',async route=>{
    const request=route.request(),url=new URL(request.url()),path=url.pathname.replace('/api/v1',''),method=request.method();
    const headers={'access-control-allow-origin':webOrigin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS'};
    const respond=(json:unknown,status=200)=>route.fulfill({status,json,headers});
    if(method==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    const body=request.postDataJSON();calls.push({path,method,body,query:url.search});
    if((path==='/session'||path==='/session/refresh')&&method==='POST'){await respond({access_token:'mock-access',refresh_token:'mock-refresh',expires_in:900,token_type:'bearer'});return;}
    if(path==='/me'){await respond({id:'operator-a',name:'Ana',surname:'Silva',email:'ana@example.test',country_of_origin:'Brasil',role:options.supplier?'supplier':'admin',partner_id:options.supplier?'partner-a':null});return;}
    if(path==='/session'&&method==='DELETE'){await route.fulfill({status:204,headers});return;}
    if(path==='/partners'){await respond({items:partners});return;}
    if(path==='/admin/coupons'){await respond({items:coupons});return;}
    if(path==='/coupons'&&method==='POST'){
      if(options.inactive){await respond({error:{code:'inactive_partner',message:'Raw backend'}},409);return;}
      const item={...original,...body,id:'new-coupon-'+(++sequence)};coupons.push(item);await respond(item,201);return;
    }
    if(path.startsWith('/coupons/')){
      const item=coupons.find(c=>c.id===path.split('/').at(-1));if(!item){await respond({error:{code:'not_found',message:'Missing'}},404);return;}
      if(method==='DELETE'){item.is_active=false;await route.fulfill({status:204,headers});return;}
      if(method==='PATCH')Object.assign(item,body);await respond(item);return;
    }
    if(path==='/coupon-validations'){
      if(options.abort){await route.abort('failed');return;}
      if(options.validation){await respond({error:{code:options.validation.code,message:'Raw backend'}},options.validation.status);return;}
      await respond(options.malformed?{status:'ok'}:{redemption_id:'redemption-a',status:'used',used_at:'2026-12-05T14:30:00Z',validated_by:'operator-a'});return;
    }
    await respond({error:{code:'unexpected',message:path}},500);
  });return {calls,coupons,partners};
}
const field=(page:Page,label:string)=>page.getByLabel(label,{exact:true}).filter({visible:true});
async function login(page:Page,path:string){await page.goto(path);await expect(page).toHaveURL(/login/);await field(page,'E-mail').fill('ana@example.test');await field(page,'Senha').fill('secure123');await page.getByRole('button',{name:'Entrar no painel'}).click();}
async function fillCoupon(page:Page){await field(page,'Parceiro vinculado').selectOption('partner-a');await field(page,'Título do cupom').fill(' Oferta nova ');await field(page,'Benefício').fill(' Passeio ');await field(page,'Condições de utilização').fill(' Apresente o código ');await field(page,'Custo em guaranás').fill('20');await field(page,'Estoque restante').fill('10');}

test('create coupon with active partner and exact contract, then edit without overwriting stock',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/cupons/novo');await fillCoupon(page);await expect(field(page,'Parceiro vinculado').locator('option[value="partner-b"]')).toHaveCount(0);await page.getByRole('button',{name:'Criar cupom'}).click();await expect(page).toHaveURL(/cupons\/new-coupon-/);
  expect(api.calls.find(c=>c.path==='/coupons'&&c.method==='POST')?.body).toEqual({partner_id:'partner-a',title:'Oferta nova',benefit:'Passeio',conditions:'Apresente o código',cost:20,availability:10});
  await field(page,'Título do cupom').fill('Novo título');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Cadastro salvo.',{exact:true}).filter({visible:true})).toBeVisible();expect(api.calls.find(c=>c.method==='PATCH')?.body).toEqual({title:'Novo título'});await expect(field(page,'Parceiro vinculado')).toHaveAttribute('readonly','');
});

test('exhausted coupon preserves zero on text edit and confirms absolute stock replacement',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/cupons/coupon-a');await expect(field(page,'Estoque restante')).toHaveValue('0');await field(page,'Benefício').fill('Outro benefício');await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByText('Cadastro salvo.',{exact:true})).toBeVisible();expect(api.calls.find(c=>c.method==='PATCH')?.body).toEqual({benefit:'Outro benefício'});
  await page.getByRole('checkbox',{name:'Alterar estoque restante'}).check();await field(page,'Estoque restante').fill('10');api.coupons[0].availability=3;await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('Estoque consultado: 3. Novo estoque: 10.');await page.getByRole('button',{name:'Cancelar',exact:true}).click();expect(api.calls.filter(c=>c.method==='PATCH')).toHaveLength(1);
  await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(field(page,'Estoque restante')).toHaveValue('10');expect(api.calls.filter(c=>c.method==='PATCH').at(-1)?.body).toEqual({availability:10});
});

test('deactivation is reversible and inactive coupons remain in administrative list',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/cupons/coupon-a');await page.getByRole('button',{name:'Desativar cupom'}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(page.getByRole('button',{name:'Reativar cupom'})).toBeVisible();expect(api.calls.filter(c=>c.method==='DELETE')).toHaveLength(1);
  await page.getByRole('button',{name:'Reativar cupom'}).click();await page.getByRole('button',{name:'Confirmar',exact:true}).click();await expect(page.getByRole('button',{name:'Desativar cupom'})).toBeVisible();expect(api.calls.find(c=>c.method==='PATCH')?.body).toEqual({is_active:true});
  await page.getByRole('link',{name:'Voltar à lista',exact:true}).click();await field(page,'Situação').selectOption('inactive');await expect(page.locator('.catalog-record')).toHaveCount(1);await expect(page.locator('.catalog-record')).toContainText('Oferta inativa');expect(api.calls.filter(c=>c.method==='GET').every(c=>!c.query)).toBeTruthy();
});

test('inactive partner conflict retains draft and local validation rejects zero stock',async({page})=>{
  const api=await fixture(page,{inactive:true});await login(page,'/admin/cupons/novo');await fillCoupon(page);await field(page,'Estoque restante').fill('0');await page.getByRole('button',{name:'Criar cupom'}).click();await expect(page.getByText('Informe um inteiro de 1 a 2147483647.')).toBeVisible();expect(api.calls.some(c=>c.path==='/coupons')).toBeFalsy();
  await field(page,'Estoque restante').fill('10');await page.getByRole('button',{name:'Criar cupom'}).click();await expect(page.locator('form [role=alert]')).toContainText('parceiro está inativo');await expect(field(page,'Título do cupom')).toHaveValue(' Oferta nova ');
});

test('supplier manual validation confirms authoritative result and never loads management data',async({page})=>{
  const api=await fixture(page,{supplier:true});await login(page,'/fornecedor/validar-cupom');await field(page,'Código do resgate').fill(' abc-123 ');await page.getByRole('button',{name:'Confirmar validação'}).click();await expect(page.getByRole('heading',{name:'Uso confirmado'})).toBeVisible();await expect(page.getByText('redemption-a',{exact:true})).toBeVisible();
  expect(api.calls.filter(c=>c.path==='/coupon-validations')).toHaveLength(1);expect(api.calls.find(c=>c.path==='/coupon-validations')?.body).toEqual({code:'ABC-123'});expect(api.calls.some(c=>c.path.includes('/admin/')||c.path==='/partners'||c.path.startsWith('/coupons'))).toBeFalsy();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).not.toContain('ABC-123');await page.getByRole('button',{name:'Validar outro código'}).click();await field(page,'Código do resgate').fill('abc-123');await page.getByRole('button',{name:'Confirmar validação'}).click();await expect(page.locator('form [role=alert]')).toContainText('já teve uso confirmado');expect(api.calls.filter(c=>c.path==='/coupon-validations')).toHaveLength(1);
});

for(const scenario of [
  {status:403,code:'wrong_partner',text:'outro parceiro',blocked:false},
  {status:403,code:'invalid_validator',text:'vínculo válido',blocked:true},
  {status:403,code:'inactive_validator',text:'conta está inativa',blocked:true},
  {status:403,code:'inactive_partner',text:'parceiro está inativo',blocked:true},
  {status:404,code:'invalid_code',text:'Código não encontrado',blocked:false},
  {status:409,code:'already_used',text:'já foi utilizado',blocked:false},
  {status:503,code:'unavailable',text:'resultado é desconhecido',blocked:false},
])test(`validation handles ${scenario.code} without false success`,async({page})=>{
  const api=await fixture(page,{supplier:true,validation:scenario});await login(page,'/fornecedor/validar-cupom');await field(page,'Código do resgate').fill('OTHER');await page.getByRole('button',{name:'Confirmar validação'}).click();await expect(page.locator('form [role=alert]')).toContainText(scenario.text);await expect(page.getByRole('heading',{name:'Uso confirmado'})).toHaveCount(0);
  if(scenario.blocked)await expect(page.getByRole('button',{name:'Confirmar validação'})).toBeDisabled();expect(api.calls.filter(c=>c.path==='/coupon-validations')).toHaveLength(1);
});

for(const scenario of ['abort','malformed'] as const)test(`validation ${scenario} blocks repetition and has no invented lookup`,async({page})=>{
  const api=await fixture(page,{[scenario]:true});await login(page,'/admin/validar-cupom');await field(page,'Código do resgate').fill('UNCERTAIN');await page.getByRole('button',{name:'Confirmar validação'}).click();await expect(page.locator('form [role=alert]')).toContainText('resultado é desconhecido');await page.getByRole('button',{name:'Confirmar validação'}).click();await expect(page.locator('form [role=alert]')).toContainText('resultado desconhecido nesta sessão');
  expect(api.calls.filter(c=>c.path==='/coupon-validations')).toHaveLength(1);expect(api.calls.filter(c=>c.method==='GET').map(c=>c.path)).toEqual(['/me']);await expect(page.getByRole('heading',{name:'Uso confirmado'})).toHaveCount(0);
});

test('camera permission denial keeps manual entry usable on mobile dark theme',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{throw new DOMException('Denied','NotAllowedError');}}}));
  await fixture(page,{supplier:true});await page.setViewportSize({width:390,height:844});await login(page,'/fornecedor/validar-cupom');await page.getByRole('button',{name:'Ler QR com câmera'}).click();await expect(page.getByText('Permissão de câmera recusada.',{exact:false})).toBeVisible();await field(page,'Código do resgate').fill('MANUAL');await expect(page.getByRole('button',{name:'Confirmar validação'})).toBeEnabled();await page.getByRole('button',{name:/Alternar para tema/}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p04-validation-mobile-dark.png',fullPage:true});
});

test('camera QR only fills code, stops tracks and never navigates to QR URLs',async({page})=>{
  const code='https://example.test/not-a-navigation';const matrix=new QRCodeWriter().encode(code,BarcodeFormat.QR_CODE,320,320,new Map());
  const black:number[]=[];for(let y=0;y<320;y++)for(let x=0;x<320;x++)if(matrix.get(x,y))black.push(y*320+x);
  await page.addInitScript(({black})=>{
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{
      const canvas=document.createElement('canvas');canvas.width=canvas.height=320;const ctx=canvas.getContext('2d')!;
      const draw=()=>{ctx.fillStyle='white';ctx.fillRect(0,0,320,320);ctx.fillStyle='black';for(const pixel of black)ctx.fillRect(pixel%320,Math.floor(pixel/320),1,1);};draw();const stream=canvas.captureStream(10),timer=setInterval(draw,100);
      for(const track of stream.getTracks()){const stop=track.stop.bind(track);track.stop=()=>{clearInterval(timer);(window as unknown as {cameraStops:number}).cameraStops=((window as unknown as {cameraStops:number}).cameraStops??0)+1;stop();};}return stream;
    }}});
  },{black});
  const api=await fixture(page);await login(page,'/admin/validar-cupom');await page.getByRole('button',{name:'Ler QR com câmera'}).click();await expect(field(page,'Código do resgate')).toHaveValue(code,{timeout:15000});await expect(page).toHaveURL(/\/admin\/validar-cupom$/);expect(api.calls.some(c=>c.path==='/coupon-validations')).toBeFalsy();await expect.poll(()=>page.evaluate(()=>(window as unknown as {cameraStops:number}).cameraStops??0)).toBeGreaterThan(0);
  await page.getByRole('button',{name:'Confirmar validação'}).click();await expect(page.getByRole('heading',{name:'Uso confirmado'})).toBeVisible();expect(api.calls.filter(c=>c.path==='/coupon-validations')).toHaveLength(1);
});

test('coupon administration remains usable on mobile and direct unknown ID is explicit',async({page})=>{
  await fixture(page);await page.setViewportSize({width:390,height:844});await login(page,'/admin/cupons');await expect(page.locator('.catalog-record')).toHaveCount(2);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'test-results/p04-coupons-mobile.png',fullPage:true});
  await page.goto('/admin/cupons/coupon-a');await expect(page.getByRole('heading',{name:'Editar cupom'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'test-results/p04-coupon-desktop.png',fullPage:true});await page.goto('/admin/cupons/missing');await expect(page.locator('.empty-module [role=alert]')).toContainText('Cadastro não encontrado');
});

test('camera tracks stop when permission resolves after cancellation and on route exit',async({page})=>{
  await page.addInitScript(()=>{
    const state=window as unknown as {releaseCamera?:()=>void;cameraStops:number};state.cameraStops=0;
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:()=>new Promise<MediaStream>(resolve=>{
      state.releaseCamera=()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=100;canvas.getContext('2d')!.fillRect(0,0,100,100);const stream=canvas.captureStream(5);for(const track of stream.getTracks()){const stop=track.stop.bind(track);track.stop=()=>{state.cameraStops++;stop();};}resolve(stream);};
    })}});
  });
  await fixture(page);await login(page,'/admin/validar-cupom');await page.getByRole('button',{name:'Ler QR com câmera'}).click();await expect.poll(()=>page.evaluate(()=>typeof (window as unknown as {releaseCamera?:()=>void}).releaseCamera)).toBe('function');await page.getByRole('button',{name:'Parar câmera'}).click();await page.evaluate(()=>(window as unknown as {releaseCamera:()=>void}).releaseCamera());await expect.poll(()=>page.evaluate(()=>(window as unknown as {cameraStops:number}).cameraStops)).toBeGreaterThan(0);
  const stopped=await page.evaluate(()=>(window as unknown as {cameraStops:number}).cameraStops);await page.evaluate(()=>{(window as unknown as {releaseCamera?:()=>void}).releaseCamera=undefined;});await page.getByRole('button',{name:'Ler QR com câmera'}).click();await expect.poll(()=>page.evaluate(()=>typeof (window as unknown as {releaseCamera?:()=>void}).releaseCamera)).toBe('function');await page.evaluate(()=>(window as unknown as {releaseCamera:()=>void}).releaseCamera());await page.getByRole('link',{name:'Meu perfil',exact:true}).click();await expect(page).toHaveURL(/\/perfil$/);await expect.poll(()=>page.evaluate(()=>(window as unknown as {cameraStops:number}).cameraStops)).toBeGreaterThan(stopped);
});

test('validation cannot send a second request while confirmation is pending',async({page})=>{
  const api=await fixture(page);let release:()=>void=()=>{};const gate=new Promise<void>(resolve=>{release=resolve;});let submitted=0;
  await page.route('https://localhost:8443/api/v1/coupon-validations',async route=>{if(route.request().method()==='POST'){submitted++;await gate;}await route.fallback();});await login(page,'/admin/validar-cupom');await field(page,'Código do resgate').fill('ONCE');await page.locator('form').filter({has:page.locator('input[name=code]')}).evaluate(form=>{(form as HTMLFormElement).requestSubmit();(form as HTMLFormElement).requestSubmit();});await expect(page.getByRole('button',{name:'Validando…'})).toBeDisabled();await expect.poll(()=>submitted).toBe(1);release();await expect(page.getByRole('heading',{name:'Uso confirmado'})).toBeVisible();expect(api.calls.filter(c=>c.path==='/coupon-validations')).toHaveLength(1);
});

