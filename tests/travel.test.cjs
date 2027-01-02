'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const html=read('index.html'), app=read('app.js'), sw=read('sw.js');

test('HTML application scripts parse; no malformed inline script or broken control handler',()=>{
  assert.ok(!html.includes('<script>s"'));
  for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)) new vm.Script(match[1]);
  new vm.Script(app); new vm.Script(sw); new vm.Script(read('planner.js'));
  assert.match(html,/src="\/app.js" defer/);
  assert.doesNotMatch(html,/\bon(?:click|submit|change)=/);
});
test('public navigation links target established endpoints and preserve fragment destinations',()=>{
  assert.doesNotMatch(html,/https:\/\/flights\.domislink\.com|https:\/\/aviation\.domislink\.com|https:\/\/market\.domislink\.com/);
  assert.equal((html.match(/href="https:\/\/airticket\.domislink\.com"/g)||[]).length,4);
  assert.equal((html.match(/href="https:\/\/domislink\.com\/"/g)||[]).length,2);
  for(const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="'+match[1]+'"'));
  for(const match of html.matchAll(/target="_blank"[^>]*>/g))assert.match(match[0],/rel="noopener noreferrer"/);
});
test('PWA assets exist and cache scope is explicit',()=>{
  assert.match(html,/rel="manifest" href="\/manifest.json"/);
  let manifest=JSON.parse(read('manifest.json'));
  assert.equal(manifest.display,'standalone'); assert.equal(manifest.scope,'/'); assert.equal(manifest.start_url,'/');
  for(const icon of manifest.icons)assert.ok(fs.statSync(path.join(__dirname,'..',icon.src)).isFile());
  assert.match(sw,/url\.origin !== self\.location\.origin/);
  assert.match(sw,/Authorization/);assert.match(sw,/!SHELL_PATHS\.has\(url\.pathname \+ url\.search\)/);
  assert.match(sw,/no-store\|private/);assert.match(sw,/await fetch\(request/);
});
function element() {
 const attr=new Map(),handlers=new Map(),classes=new Set();
 return {handlers,classes,focused:false,disabled:false,setAttribute:(k,v)=>attr.set(k,v),getAttribute:k=>attr.get(k),
 classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},
 addEventListener:(k,fn)=>handlers.set(k,fn),querySelectorAll:()=>[],focus(){this.focused=true}};
}
test('mobile menu toggle, fragment link, escape and responsive transition are safe',()=>{
 const menu=element(),nav=element(),link=element(),banner=element(),install=element(),close=element(),documentEvents=new Map(),windowEvents=new Map(),mediaEvents=new Map();
 nav.querySelectorAll=()=>[link]; menu.setAttribute('aria-expanded','false');
 const document={getElementById:k=>({menuToggle:menu,mainNav:nav,pwaBanner:banner,installPWA:install,closePWABanner:close})[k],addEventListener:(k,f)=>documentEvents.set(k,f)};
 const window={addEventListener:(k,f)=>windowEvents.set(k,f),matchMedia:()=>({addEventListener:(k,f)=>mediaEvents.set(k,f)}),isSecureContext:false};
 vm.runInNewContext(app,{document,window,navigator:{}});
 menu.handlers.get('click')(); assert.equal(menu.getAttribute('aria-expanded'),'true');assert.ok(nav.classes.has('active'));
 documentEvents.get('keydown')({key:'Escape'}); assert.equal(menu.getAttribute('aria-expanded'),'false');assert.ok(menu.focused);
 menu.handlers.get('click')();link.handlers.get('click')();assert.equal(menu.getAttribute('aria-expanded'),'false');
 menu.handlers.get('click')();mediaEvents.get('change')();assert.equal(menu.getAttribute('aria-expanded'),'false');
});
test('installation prompt cancellation or rejection cannot degrade navigation',async()=>{
 const menu=element(),nav=element(),banner=element(),install=element(),close=element(),events=new Map();
 const document={getElementById:k=>({menuToggle:menu,mainNav:nav,pwaBanner:banner,installPWA:install,closePWABanner:close})[k],addEventListener(){}};
 const window={addEventListener:(k,f)=>events.set(k,f),isSecureContext:false};
 vm.runInNewContext(app,{document,window,navigator:{}});
 events.get('beforeinstallprompt')({preventDefault(){},async prompt(){throw Error('dismissed')}});
 assert.ok(banner.classes.has('show'));await install.handlers.get('click')();assert.ok(!banner.classes.has('show'));assert.equal(install.disabled,false);
 events.get('beforeinstallprompt')({preventDefault(){}});close.handlers.get('click')();assert.ok(!banner.classes.has('show'));
 let prevented=false;events.get('beforeinstallprompt')({preventDefault(){prevented=true}});assert.equal(prevented,false);
});

const {KEY,tasks,decode,encode,toggle,exportText,createChecklist}=require('../planner.js');
function storage(initial={}){
 const values=new Map(Object.entries(initial));
 return {values,getItem:key=>values.get(key)??null,setItem:(key,val)=>values.set(key,val),removeItem:key=>values.delete(key)};
}
test('fixed checklist HTML, export and public offline cache agree exactly',()=>{
 const ids=[...html.matchAll(/data-checklist-id="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids,tasks.map(t=>t.id));
 for(const task of tasks)assert.ok(html.includes(task.label));
 assert.match(html,/src="\/planner.js\?v=locale20270101" defer/);assert.match(sw,/'\/planner.js'/);
 assert.match(html,/Only checkmarks and your checklist language choice are stored/);assert.doesNotMatch(read('planner.js'),/\bfetch\s*\(|navigator\.sendBeacon/);
 assert.match(exportText(['route']),/\[x\] Confirm destination/);
 assert.match(exportText(['route']),/1 of 12 complete/);
 assert.match(exportText([]),/does not confirm eligibility, bookings/);
});
test('valid progress, unknown identifiers, malformed state and duplicate IDs are strictly checked',()=>{
 assert.deepEqual(decode(null),[]);
 assert.deepEqual(decode(encode(['arrival','route'])),['route','arrival']);
 for(const raw of ['invalid','{}','null','[]', '{"schema":2,"done":[]}', '{"schema":1,"done":["unknown"]}', '{"schema":1,"done":["route","route"]}', '{"schema":1,"done":[],"private":"not allowed"}',' '.repeat(2049)])assert.throws(()=>decode(raw));
 assert.throws(()=>toggle([],'invented',true));assert.throws(()=>toggle([],'route','true'));
});
test('two tabs merge against latest checklist state and reset touches only its own key',()=>{
 const store=storage({otherApp:'preserve'}),a=createChecklist(store),b=createChecklist(store);
 assert.equal(a.change('route',true).mode,'saved');
 b.change('times',true);assert.deepEqual(a.refresh().done,['route','times']);
 a.change('route',false);assert.deepEqual(b.refresh().done,['times']);
 assert.equal(a.reset().mode,'saved');assert.equal(store.values.has(KEY),false);
 assert.equal(store.values.get('otherApp'),'preserve');
});
test('corrupt stored checklist is untouched until intentional reset, storage failures stay session-only',()=>{
 const malformed='broken bytes',store=storage({[KEY]:malformed,other:'preserve'}),c=createChecklist(store);
 assert.equal(c.snapshot().mode,'invalid');assert.deepEqual(c.change('route',true),{done:['route'],mode:'invalid'});
 assert.equal(store.values.get(KEY),malformed);c.reset();assert.equal(store.values.has(KEY),false);
 assert.equal(store.values.get('other'),'preserve');
 const fails=createChecklist({getItem:()=>null,setItem:()=>{throw Error('blocked')},removeItem:()=>{throw Error('blocked')}});
 assert.deepEqual(fails.change('route',true),{done:['route'],mode:'session'});
 assert.deepEqual(fails.change('times',true),{done:['route','times'],mode:'session'});
 assert.deepEqual(fails.reset(),{done:[],mode:'session'});
});

test('exact Registry SDK pins and all three app-owned translations are complete',async()=>{
 const {createHash}=require('node:crypto');
 const pins={'locales.mjs':'bab9eadc5414b8dc8471ecca3cec03bcb3bb3b70','locale-bundles.mjs':'3f021fbfc808447a45e6266a74ed07ef513862fc'};
 for(const [name,expected] of Object.entries(pins)){
  const bytes=require('node:fs').readFileSync(require('node:path').join(__dirname,'../vendor',name));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),expected);
 }
 const {report,localeFor,translator}=await import('../checklist-locale.mjs');
 assert.equal(report.ready,true);assert.deepEqual(report.supportedLocales,['en','fr','es']);
 assert.equal(localeFor('unsupported'),'en');
 assert.equal(localeFor(null,['fr-CA','en-US']),'fr');
 assert.equal(localeFor(null,['de-DE','es-MX','en']),'es');
 assert.equal(localeFor('en',['fr-CA']),'en');
 assert.equal(localeFor(null,['ar-EG']),'en');
 assert.equal(localeFor(null,['invalid,fr','en']),'en');
 assert.equal(exportText(['route'],translator('en')),exportText(['route']));
 assert.match(exportText(['route'],translator('fr')),/1 sur 12 terminées/);
 assert.match(exportText(['route'],translator('es')),/1 de 12 completadas/);
});


test('public travel copy and install metadata accurately describe enquiry-only release',()=>{
 assert.doesNotMatch(html,/Search Flights|secure escrow payments|Secure Payments|24\/7|🏆 Certification/i);
 assert.match(html,/Prepare and compare flight enquiry drafts through AirTicket/);
 assert.match(html,/No live fare, booking, ticket or payment is confirmed/);
 assert.match(html,/Aviation learning resources are planned/);
 assert.match(html,/broader goods marketplace is planned/);
 assert.match(html,/12<\/h3>\s*<p>Trip readiness tasks/);
 assert.match(JSON.parse(read('manifest.json')).description,/No live booking or payment is confirmed/);
 assert.match(sw,/domislink-travel-shell-v10/);
});

 test('FAAN reminder is informational, localized, exportable and does not add identity fields or stored tasks',async()=>{
 const {translator}=await import('../checklist-locale.mjs');
 const official="https://faan.gov.ng/events/vpass-passenger-verification-system-faqs/";
 const snippet=html.match(/<aside class="checklist-summary" id="vpass-reminder"[\s\S]*?<\/aside>/)[0];
 assert.ok(snippet.includes(official));assert.doesNotMatch(snippet,/<(?:input|form|script)\b/);assert.match(snippet,/referrerpolicy="no-referrer"/);
 for(const lang of ['en','fr','es']){const t=translator(lang);for(const k of ['title','notice','link']){assert.notEqual(t('vpass.'+k),'vpass.'+k);assert.ok(exportText([],t).includes(t('vpass.'+k)));}assert.ok(exportText([],t).includes(official));}
 assert.equal(tasks.length,12);assert.deepEqual(decode(encode(['entry'])),['entry']);
 assert.ok(exportText([],key=>key).includes('Flying within Nigeria? FAAN vPASS'));
 });

test('partner search uses the approved exact embed, explicit page-local consent, and no cached third-party activity',()=>{
 const partner=read('flight-search.html'), loader=read('partner-search.js'), headers=read('_headers');
 assert.match(html,/href="\/flight-search"/);
 assert.match(partner,/Affiliate disclosure/);
 assert.match(partner,/id="tpwl-search"/);assert.match(partner,/id="tpwl-tickets"/);
 assert.doesNotMatch(partner,/https:\/\/tpwdgt\.com/);
 assert.match(loader,/button\.addEventListener\('click'/);
 assert.match(loader,/https:\/\/tpwdgt\.com\/wl_web\/main\.js\?wl_id=26828/);
 assert.match(loader,/location\.replace\(location\.pathname\)/);
 assert.doesNotMatch(loader,/localStorage|sessionStorage|document\.cookie|sendBeacon/);
 assert.doesNotMatch(sw,/tpwdgt|flight-search|partner-search/);
 for(const match of headers.matchAll(/\/flight-search(?:\.html)?\n\s+Content-Security-Policy: ([^\n]+)/g)){
  assert.match(match[1],/sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox/);
  assert.doesNotMatch(match[1],/allow-same-origin|allow-top-navigation/);
 }
 assert.equal((headers.match(/Content-Security-Policy: sandbox /g)||[]).length,2);
 new vm.Script(loader);
});
