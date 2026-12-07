import {webOrigin} from './support/environment';
import {auditAccessibility} from './support/accessibility';
import { test, expect, type Page } from '@playwright/test';
test('partner and panel user forms pass accessibility checks',async({page})=>{
  await fixture(page);await login(page,'/admin/parceiros/novo');await expect(page.getByRole('heading',{name:'Novo parceiro',exact:true})).toBeVisible();await auditAccessibility(page);
  await page.goto('/admin/usuarios/novo');await expect(page.getByRole('heading',{name:'Novo usuário',exact:true})).toBeVisible();await auditAccessibility(page);
});
type Partner={id:string;name:string;cnpj:string;contact:string;is_active:boolean};
type User={id:string;name:string;surname:string;email:string;role:string;partner_id:string|null;is_active:boolean};
async function fixture(page:Page, options:{partners?:Partner[];users?:User[];role?:string;failure?:{path:string;method:string;status:number;code:string}}={}) {
  const partners:Partner[]=options.partners??[
    {id:'partner-one',name:'Rio Turismo',cnpj:'11222333000181',contact:'contato@rio.example',is_active:true},
    {id:'partner-two',name:'Mata Viagens',cnpj:'04252011000110',contact:'contato@mata.example',is_active:false},
  ];
  const users:User[]=options.users??[
    {id:'admin-one',name:'Ana',surname:'Silva',email:'ana@example.test',role:'admin',partner_id:null,is_active:true},
    {id:'supplier-one',name:'Bruno',surname:'Lima',email:'bruno@example.test',role:'supplier',partner_id:'partner-one',is_active:true},
    {id:'inactive-user',name:'Clara',surname:'Souza',email:'clara@example.test',role:'supplier',partner_id:'partner-two',is_active:false},
  ];
  const calls:{path:string;method:string;body:Record<string,unknown>|null;query:string}[]=[];
  let sequence=0;
  await page.route('https://localhost:8443/api/v1/**',async route=>{
    const req=route.request(),url=new URL(req.url()),path=url.pathname.replace('/api/v1',''),method=req.method();
    const headers={'access-control-allow-origin':webOrigin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS'};
    const respond=(data:unknown,status=200)=>route.fulfill({status,json:data,headers});
    if(method==='OPTIONS'){await route.fulfill({status:204,headers});return;}
    const body=req.postDataJSON();calls.push({path,method,body,query:url.search});
    if(path==='/session'&&method==='POST'){await respond({access_token:'mock-access',refresh_token:'mock-refresh',expires_in:900,token_type:'bearer'});return;}
    if(path==='/session'&&method==='DELETE'){await route.fulfill({status:204,headers});return;}
    if(path==='/me'){const user=users[0]??{id:'admin-one',name:'Ana',surname:'Silva',email:'ana@example.test',role:'admin',partner_id:null};await respond({...user,role:options.role??user.role,partner_id:options.role==='supplier'?'partner-one':user.partner_id,country_of_origin:'Brasil'});return;}
    const failure=options.failure;
    if(failure&&path===failure.path&&method===failure.method){await respond({error:{code:failure.code,message:'Payload inválido.'}},failure.status);return;}
    if(method==='GET'&&path==='/partners'){await respond({items:partners});return;}
    if(method==='GET'&&path==='/panel/users'){await respond({items:users});return;}
    if(method==='GET'&&path.startsWith('/partners/')){const item=partners.find(p=>p.id===path.slice('/partners/'.length));await respond(item??{error:{code:'not_found',message:'Ausente'}},item?200:404);return;}
    if(method==='POST'&&path==='/partners'){const item={...body,id:'new-partner-'+(++sequence),is_active:true} as Partner;partners.push(item);await respond(item,201);return;}
    if(method==='POST'&&path==='/panel/users'){
      const item={id:'new-user-'+(++sequence),name:body.name,surname:body.surname,email:body.email,role:body.role,partner_id:body.partner_id??null,is_active:true} as User;
      users.push(item);await respond(item,201);return;
    }
    if(['PATCH','DELETE'].includes(method)){
      const target=path.startsWith('/partners/')?partners.find(p=>p.id===path.slice('/partners/'.length)):users.find(u=>u.id===path.slice('/panel/users/'.length));
      if(target){if(method==='DELETE'){target.is_active=false;await route.fulfill({status:204,headers});}else{Object.assign(target,body);await respond(target);}return;}
    }
    await respond({error:{code:'unexpected',message:'Endpoint não previsto no teste'}},500);
  });
  return {calls,partners,users};
}
async function login(page:Page,path='/admin/parceiros'){
  await page.goto(path);await expect(page.getByLabel('E-mail',{exact:true}).filter({visible:true})).toBeVisible();
  await page.getByLabel('E-mail',{exact:true}).filter({visible:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).filter({visible:true}).fill('password123');
  await page.getByRole('button',{name:'Entrar no painel'}).click();await expect(page).toHaveURL(new RegExp(path+'$'));
}
async function fillUser(page:Page){
  await expect(page.getByRole('heading',{name:'Novo usuário',exact:true})).toBeVisible();
  await page.getByLabel('Nome',{exact:true}).filter({visible:true}).fill('Daniel');await page.getByLabel('Sobrenome',{exact:true}).filter({visible:true}).fill('Costa');
  await page.getByLabel('E-mail',{exact:true}).filter({visible:true}).fill('daniel@example.com');await page.getByLabel('Senha inicial',{exact:true}).filter({visible:true}).fill('secure123');
}

test('partner creation enables supplier creation with only active options',async({page})=>{
  const api=await fixture(page);await login(page);
  await page.getByRole('link',{name:'Novo parceiro',exact:true}).click();
  await page.getByLabel('Nome do parceiro').filter({visible:true}).fill('Amazônia Experiências');
  await page.getByLabel('CNPJ',{exact:true}).filter({visible:true}).fill('45.723.174/0001-10');
  await page.getByLabel('Contato',{exact:true}).filter({visible:true}).fill('parceria@example.com');
  // Use a known valid CNPJ; the API fixture intentionally permits a duplicate for this UI journey.
  await page.getByLabel('CNPJ',{exact:true}).filter({visible:true}).fill('11.222.333/0001-81');
  await page.getByRole('button',{name:'Criar parceiro',exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/parceiros\/new-partner-/);
  expect(api.calls.find(c=>c.path==='/partners'&&c.method==='POST')?.body).toEqual({name:'Amazônia Experiências',cnpj:'11222333000181',contact:'parceria@example.com'});
  await page.getByRole('link',{name:'Usuários do painel',exact:true}).click();
  await page.getByRole('link',{name:'Novo usuário',exact:true}).click();await fillUser(page);
  await page.getByRole('combobox',{name:'Perfil',exact:true}).selectOption('supplier');
  await expect(page.getByLabel('Parceiro vinculado').filter({visible:true})).not.toContainText('Mata Viagens');
  await page.getByLabel('Parceiro vinculado').filter({visible:true}).selectOption({label:'Amazônia Experiências'});
  await page.getByRole('button',{name:'Criar usuário',exact:true}).click();
  await expect(page).toHaveURL(/\/admin\/usuarios\/new-user-/);
  const body=api.calls.find(c=>c.path==='/panel/users'&&c.method==='POST')?.body;
  expect(body).toMatchObject({role:'supplier',partner_id:api.partners[2].id,password:'secure123'});
  await expect(page.getByLabel('Senha inicial',{exact:true}).filter({visible:true})).toHaveCount(0);
  expect(api.calls.filter(c=>c.method==='GET').every(c=>!c.query)).toBeTruthy();
  const stored=await page.evaluate(()=>Object.entries(localStorage).filter(([key])=>key!=='theme'));
  expect(stored).toHaveLength(1);
  expect(stored[0][0]).toContain('passanorte.refresh.v1:');
  expect(stored[0][1]).not.toContain('mock-access');
  expect(stored[0][1]).not.toContain('secure123');
});

test('partner edit sends partial PATCH; deactivate preserves record and reactivation uses PATCH',async({page})=>{
  const api=await fixture(page);await login(page);
  await page.getByRole('link',{name:'Rio Turismo',exact:true}).click();
  await page.getByLabel('Contato',{exact:true}).filter({visible:true}).fill('Novo contato');
  await page.getByRole('button',{name:'Salvar alterações'}).click();await expect(page.getByText('Cadastro salvo.',{exact:true})).toBeVisible();
  expect(api.calls.find(c=>c.method==='PATCH')?.body).toEqual({contact:'Novo contato'});
  await page.getByRole('link',{name:'Voltar à lista',exact:true}).click();
  let row=page.getByRole('row').filter({hasText:'Rio Turismo'});
  await row.getByRole('button',{name:'Desativar',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('histórico será preservado');
  await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  expect(api.calls.some(c=>c.method==='DELETE')).toBeFalsy();
  await row.getByRole('button',{name:'Desativar',exact:true}).click();await page.getByRole('button',{name:'Confirmar desativação'}).click();
  await expect(row.getByText('Inativo',{exact:true})).toBeVisible();
  await row.getByRole('button',{name:'Reativar',exact:true}).click();await page.getByRole('button',{name:'Confirmar reativação'}).click();
  row=page.getByRole('row').filter({hasText:'Rio Turismo'});await expect(row.getByText('Ativo',{exact:true})).toBeVisible();
  expect(api.calls.filter(c=>c.method==='PATCH').at(-1)?.body).toEqual({is_active:true});
  await page.screenshot({path:'test-results/p02-partners-desktop.png',fullPage:true,caret:'initial'});
});

test('inactive user loads by list on direct URL and can change partner without role or password',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/usuarios/inactive-user');
  await expect(page.getByLabel('Nome',{exact:true}).filter({visible:true})).toHaveValue('Clara');
  await expect(page.getByLabel('Perfil',{exact:true}).filter({visible:true})).toHaveAttribute('readonly','');
  await expect(page.getByLabel('Senha inicial',{exact:true}).filter({visible:true})).toHaveCount(0);
  await page.getByLabel('Parceiro vinculado').filter({visible:true}).selectOption('partner-one');
  await page.getByRole('button',{name:'Salvar alterações'}).click();await expect(page.getByText('Cadastro salvo.',{exact:true})).toBeVisible();
  expect(api.calls.find(c=>c.method==='PATCH')?.body).toEqual({partner_id:'partner-one'});
  expect(api.calls.some(c=>c.method==='GET'&&c.path.startsWith('/panel/users/'))).toBeFalsy();
  await page.getByRole('link',{name:'Voltar à lista',exact:true}).click();
  await expect(page.getByRole('row').filter({hasText:'Ana Silva'}).getByRole('button',{name:'Desativar'})).toBeDisabled();
  const row=page.getByRole('row').filter({hasText:'Clara Souza'});
  await row.getByRole('button',{name:'Reativar',exact:true}).click();await page.getByRole('button',{name:'Confirmar reativação'}).click();
  await expect(row.getByText('Ativo',{exact:true})).toBeVisible();
});

test('validation rejects invalid CNPJ, email, password bytes and missing supplier partner locally',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/parceiros/novo');
  await page.getByLabel('Nome do parceiro').filter({visible:true}).fill('Teste');await page.getByLabel('CNPJ',{exact:true}).filter({visible:true}).fill('11111111111111');await page.getByLabel('Contato',{exact:true}).filter({visible:true}).fill('Contato');
  await page.getByRole('button',{name:'Criar parceiro'}).click();await expect(page.locator('[data-field-error=cnpj]')).toHaveText('Insira um CNPJ válido.');
  await page.getByRole('link',{name:'Usuários do painel',exact:true}).click();await page.getByRole('link',{name:'Novo usuário'}).click();await fillUser(page);
  await page.getByLabel('E-mail',{exact:true}).filter({visible:true}).fill('admin@example');await page.getByLabel('Senha inicial').filter({visible:true}).fill('á'.repeat(37));await page.getByRole('combobox',{name:'Perfil',exact:true}).selectOption('supplier');
  await page.getByRole('button',{name:'Criar usuário'}).click();
  await expect(page.locator('[data-field-error=email]')).toBeVisible();await expect(page.locator('[data-field-error=password]')).toContainText('72 bytes');await expect(page.locator('[data-field-error=partner_id]')).toContainText('parceiro ativo');
  expect(api.calls.filter(c=>c.method==='POST'&&c.path!=='/session')).toHaveLength(0);
});

test('duplicate CNPJ keeps the form and focuses its field',async({page})=>{
  await fixture(page,{failure:{path:'/partners',method:'POST',status:409,code:'duplicate_identity'}});await login(page,'/admin/parceiros/novo');
  await page.getByLabel('Nome do parceiro').filter({visible:true}).fill('Duplicado');await page.getByLabel('CNPJ',{exact:true}).filter({visible:true}).fill('11222333000181');await page.getByLabel('Contato',{exact:true}).filter({visible:true}).fill('Contato');
  await page.getByRole('button',{name:'Criar parceiro'}).click();
  await expect(page.locator('[data-field-error=cnpj]')).toHaveText('Já existe um parceiro com este CNPJ.');
  await expect(page.getByLabel('Nome do parceiro').filter({visible:true})).toHaveValue('Duplicado');await expect(page.getByLabel('CNPJ',{exact:true}).filter({visible:true})).toBeFocused();
});

test('invalid partner is contextual and preserves user input',async({page})=>{
  await fixture(page,{failure:{path:'/panel/users',method:'POST',status:422,code:'invalid_partner'}});await login(page,'/admin/usuarios/novo');await fillUser(page);
  await page.getByRole('combobox',{name:'Perfil',exact:true}).selectOption('supplier');await page.getByLabel('Parceiro vinculado').filter({visible:true}).selectOption('partner-one');
  await page.getByRole('button',{name:'Criar usuário'}).click();await expect(page.locator('[data-field-error=partner_id]')).toContainText('não está disponível');
  await expect(page.getByLabel('Nome',{exact:true}).filter({visible:true})).toHaveValue('Daniel');
});

test('own user changes re-read /me and refresh the header',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/usuarios/admin-one');
  await page.getByLabel('Nome',{exact:true}).filter({visible:true}).fill('Anabela');await page.getByRole('button',{name:'Salvar alterações'}).click();
  await expect(page.locator('.header-identity')).toContainText('Anabela Silva');
  expect(api.calls.filter(c=>c.path==='/me').length).toBeGreaterThan(1);
  expect(api.calls.find(c=>c.method==='PATCH')?.body).toEqual({name:'Anabela'});
});

test('lost write response blocks resubmission until manual verification',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/parceiros/novo');
  let writes=0;
  await page.route('https://localhost:8443/api/v1/partners',async route=>{
    if(route.request().method()==='POST'){writes++;await route.abort('failed');return;}await route.fallback();
  });
  await page.getByLabel('Nome do parceiro').filter({visible:true}).fill('Incerto');await page.getByLabel('CNPJ',{exact:true}).filter({visible:true}).fill('11222333000181');await page.getByLabel('Contato',{exact:true}).filter({visible:true}).fill('Contato');
  await page.getByRole('button',{name:'Criar parceiro'}).click();await expect(page.getByRole('button',{name:'Criar parceiro'})).toBeDisabled();
  await expect(page.getByLabel('Nome do parceiro').filter({visible:true})).toHaveValue('Incerto');expect(writes).toBe(1);
  await page.getByRole('button',{name:'Verificar no servidor'}).click();await expect(page.getByText(/Há um cadastro correspondente/)).toBeVisible();
  expect(api.calls.some(c=>c.path==='/partners'&&c.method==='GET')).toBeTruthy();expect(writes).toBe(1);
});

test('mobile lists filter inactive entries without horizontal page overflow',async({page})=>{
  const api=await fixture(page);await page.setViewportSize({width:390,height:844});await login(page);
  await page.getByLabel('Situação',{exact:true}).filter({visible:true}).selectOption('inactive');
  await expect(page.getByRole('link',{name:'Mata Viagens',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Rio Turismo',exact:true})).toHaveCount(0);
  await page.getByLabel('Buscar parceiros').filter({visible:true}).fill('inexistente');await expect(page.getByRole('heading',{name:'Nenhum resultado encontrado'})).toBeVisible();
  await page.getByLabel('Buscar parceiros').filter({visible:true}).fill('');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  expect(api.calls.filter(c=>c.method==='GET').every(c=>!c.query)).toBeTruthy();
  await page.screenshot({path:'test-results/p02-partners-mobile.png',fullPage:true,caret:'initial'});
});

test('empty partners prevents creating an unlinked supplier',async({page})=>{
  await fixture(page,{partners:[]});await login(page);
  await expect(page.getByRole('heading',{name:'Seu primeiro parceiro começa aqui'})).toBeVisible();
  await page.getByRole('link',{name:'Usuários do painel',exact:true}).click();await page.getByRole('link',{name:'Novo usuário'}).click();
  await expect(page.getByRole('heading',{name:'Novo usuário',exact:true})).toBeVisible();await page.getByRole('combobox',{name:'Perfil',exact:true}).selectOption('supplier');await expect(page.getByText('Não há parceiros ativos.',{exact:false})).toBeVisible();
});

test('administrator creation omits partner and duplicate email keeps the draft',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/usuarios/novo');await fillUser(page);
  await page.getByRole('button',{name:'Criar usuário'}).click();await expect(page).toHaveURL(/\/admin\/usuarios\/new-user-/);
  const body=api.calls.find(call=>call.method==='POST'&&call.path==='/panel/users')?.body;
  expect(body?.role).toBe('admin');expect(body).not.toHaveProperty('partner_id');
  await page.getByRole('link',{name:'Voltar à lista',exact:true}).click();await page.getByRole('link',{name:'Novo usuário',exact:true}).click();await fillUser(page);
  await page.route('https://localhost:8443/api/v1/panel/users',async route=>{
    if(route.request().method()!=='POST'){await route.fallback();return;}
    await route.fulfill({status:409,json:{error:{code:'duplicate_identity',message:'Duplicado'}},headers:{'access-control-allow-origin':webOrigin}});
  });
  await page.getByRole('button',{name:'Criar usuário'}).click();await expect(page.locator('[data-field-error=email]')).toHaveText('Já existe um usuário com este e-mail.');
  await expect(page.getByLabel('E-mail',{exact:true}).filter({visible:true})).toBeFocused();await expect(page.getByLabel('Nome',{exact:true}).filter({visible:true})).toHaveValue('Daniel');
});

test('supplier cannot load management endpoints',async({page})=>{
  const api=await fixture(page,{role:'supplier'});await page.goto('/login');
  await page.getByLabel('E-mail',{exact:true}).filter({visible:true}).fill('ana@example.test');await page.getByLabel('Senha',{exact:true}).filter({visible:true}).fill('password123');await page.getByRole('button',{name:'Entrar no painel'}).click();
  await expect(page).toHaveURL(/\/fornecedor\/validar-cupom$/);
  await page.evaluate(()=>{history.pushState(null,'','/admin/usuarios');window.dispatchEvent(new PopStateEvent('popstate'));});
  await expect(page).toHaveURL(/\/acesso-negado$/);
  expect(api.calls.some(call=>call.path.startsWith('/partners')||call.path.startsWith('/panel/users'))).toBeFalsy();
});

test('server denial is distinct from empty data and missing user uses list lookup',async({page})=>{
  await fixture(page,{failure:{path:'/partners',method:'GET',status:403,code:'forbidden'}});await login(page);
  await expect(page.locator('#main-content').getByRole('alert')).toContainText('Acesso negado');
  await expect(page.getByText('Seu primeiro parceiro começa aqui',{exact:true})).toHaveCount(0);
});

test('missing user can return to the list and user form remains usable on mobile dark theme',async({page})=>{
  const api=await fixture(page);await login(page,'/admin/usuarios/missing');
  await expect(page.getByRole('heading',{name:'Cadastro não encontrado'})).toBeVisible();
  expect(api.calls.some(call=>call.path==='/panel/users/missing')).toBeFalsy();
  await page.getByRole('link',{name:'Voltar à lista',exact:true}).click();await page.getByRole('link',{name:'Novo usuário',exact:true}).click();await fillUser(page);
  await page.getByRole('combobox',{name:'Perfil',exact:true}).selectOption('supplier');await page.getByLabel('Parceiro vinculado').filter({visible:true}).selectOption('partner-one');
  await page.getByRole('button',{name:/Alternar para tema/}).click();await expect(page.locator('html')).toHaveClass(/dark/);
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'test-results/p02-user-mobile-dark.png',fullPage:true,caret:'initial'});
});
