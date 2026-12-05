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
const model=load('src/features/catalog/model.ts');
const time=load('src/features/catalog/time.ts');
const category={id:'cat-a',name:'Natureza'};
const spot={id:'spot-a',name:'Lugar',description:'Texto',latitude:-3,longitude:-60,address:'Rua',image_url:null,duration_minutes:null,maps_url:null,tolerance_radius_m:50,status:'open',categories:[category],schedule:[],events:[],timezone:'America/Manaus'};
const value={...model.emptySpot,name:'Lugar',description:'Texto',address:'Rua',latitude:'-3',longitude:'-60',category_ids:['cat-a']};

test('spot payload uses snake_case and separates schedule and status',()=>{
  assert.deepEqual(model.validateSpot(value,[category]),{});
  const body=model.spotPayload(value);assert.equal(body.latitude,-3);assert.equal(body.longitude,-60);
  assert.ok(!('status' in body));assert.ok(!('schedule' in body));assert.ok(!('tolerance_radius_m' in body));
  assert.deepEqual(model.changedFields({...body,name:'Outro'},body),{name:'Outro'});
});
test('spot rejects coordinates, URLs and unsupported clearing of image or duration',()=>{
  const errors=model.validateSpot({...value,latitude:'',longitude:'181',image_url:'javascript:bad',duration_minutes:'0'},[category]);
  for(const key of ['latitude','longitude','image_url','duration_minutes'])assert.ok(errors[key]);
  const clearing=model.validateSpot(value,[category],{...spot,image_url:'https://example.test/image.jpg',duration_minutes:30});
  assert.ok(clearing.image_url);assert.ok(clearing.duration_minutes);
});
test('schedules allow empty, multiple windows, Sunday zero and 24:00',()=>{
  assert.equal(model.validateSchedule([]),undefined);
  const windows=[{day_of_week:0,opens_at:'09:00',closes_at:'12:00'},{day_of_week:0,opens_at:'12:00',closes_at:'24:00'}];
  assert.equal(model.validateSchedule(windows),undefined);
  assert.deepEqual(model.normalizeSchedule([{day_of_week:6,opens_at:'',closes_at:'',all_day:true}]),[{day_of_week:6,opens_at:'00:00',closes_at:'24:00',all_day:true}]);
});
test('schedules reject overlap, midnight crossing, invalid days and excessive windows',()=>{
  const base={day_of_week:0,opens_at:'09:00',closes_at:'18:00'};
  for(const windows of [[base,base],[{...base,closes_at:'08:00'}],[{...base,opens_at:'24:00'}],[{...base,day_of_week:7}],Array(169).fill(base)])assert.ok(model.validateSchedule(windows));
});
test('event timezone conversion does not depend on machine timezone and preserves seconds',()=>{
  assert.equal(time.zonedISO('2026-12-05T10:30:45','America/Manaus'),'2026-12-05T14:30:45.000Z');
  assert.equal(time.localDateTime('2026-12-05T14:30:45Z','America/Manaus'),'2026-12-05T10:30:45');
  assert.throws(()=>time.zonedISO('2026-02-30T12:00','America/Manaus'));
  assert.throws(()=>time.zonedISO('2026-03-08T02:30','America/New_York'));
  assert.throws(()=>time.zonedISO('2026-11-01T01:30','America/New_York'));
});
test('event edits never move point and can clear ends_at',()=>{
  const event={title:'Festa',description:'Texto',tourist_spot_id:'spot-a',starts_at:'2026-12-05T10:00',ends_at:'',ticket_price:'0'};
  assert.deepEqual(model.validateEvent(event,'America/Manaus',[spot],false),{});
  const body=model.eventPayload(event,'America/Manaus',true);
  assert.equal(body.ends_at,null);assert.equal(body.starts_at,'2026-12-05T14:00:00.000Z');
  assert.ok(!('tourist_spot_id' in body));assert.ok(!('occurs_at' in body));
  assert.ok(model.validateEvent({...event,ends_at:'2026-12-05T09:59'},'America/Manaus',[spot],true).ends_at);
});
test('route payload preserves order, clears description and uses integer reward',()=>{
  const route={name:'Rota',description:'',points:['spot-b','spot-a'],category_ids:['cat-a'],reward_amount:'0',is_active:false};
  assert.deepEqual(model.validateRoute(route,[spot,{...spot,id:'spot-b',status:'temporarily_closed'}],[category]),{});
  const body=model.routePayload(route);assert.deepEqual(body.points,['spot-b','spot-a']);assert.equal(body.description,null);assert.equal(body.reward_amount,0);assert.equal(body.is_active,false);
});
test('route validation rejects reduced, duplicate, removed, permanently closed points and inactive categories',()=>{
  const route={name:'Rota',description:'',points:['spot-a','spot-b'],category_ids:['cat-a'],reward_amount:'0',is_active:true};
  for(const points of [['spot-a'],['spot-a','spot-a'],['spot-a','removed']])assert.ok(model.validateRoute({...route,points},[spot],[category]).points);
  assert.ok(model.validateRoute(route,[spot,{...spot,id:'spot-b',status:'permanently_closed'}],[category]).points);
  assert.ok(model.validateRoute({...route,reward_amount:'2147483648'},[spot],[category]).reward_amount);
  assert.ok(model.validateRoute(route,[spot],[]).category_ids);
});
test('administrative parsers retain permanently closed spots and inactive reduced routes',()=>{
  assert.equal(model.parseList(model.spotSchema,{items:[{...spot,status:'permanently_closed'}]})[0].id,'spot-a');
  const route={id:'route-a',name:'Rota',description:null,points:['spot-a'],category_ids:['cat-a'],reward_amount:0,is_active:false};
  assert.deepEqual(model.parseList(model.routeSchema,{items:[route]}),[route]);
  assert.throws(()=>model.parseList(model.spotSchema,{items:[{...spot,id:3}]}));
  assert.throws(()=>model.parseList(model.routeSchema,{data:[route]}));
});
