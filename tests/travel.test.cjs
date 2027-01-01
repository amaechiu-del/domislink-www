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
  new vm.Script(app); new vm.Script(sw);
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
  assert.match(sw,/Authorization/);assert.match(sw,/!SHELL_PATHS\.has\(url\.pathname\)/);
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
