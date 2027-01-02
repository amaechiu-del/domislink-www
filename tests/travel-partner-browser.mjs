import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const headers=readFileSync(resolve(root,'_headers'),'utf8');
const csp=headers.match(/\/flight-search\n\s+Content-Security-Policy: ([^\n]+)/)[1];
const server=createServer((req,res)=>{
  const u=new URL(req.url,'http://test.invalid');
  if(u.pathname==='/flight-search'||u.pathname==='/flight-search.html') {res.writeHead(200,{'content-type':'text/html','content-security-policy':csp,'cache-control':'no-store'});res.end(readFileSync(resolve(root,'flight-search.html')));}
  else if(u.pathname==='/partner-search.js') {res.writeHead(200,{'content-type':'application/javascript'});res.end(readFileSync(resolve(root,'partner-search.js')));}
  else {res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const {chromium}=await import(pathToFileURL(process.env.TRAVEL_PLAYWRIGHT).href);
const browser=await chromium.launch({executablePath:process.env.TRAVEL_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']});
const base='http://127.0.0.1:'+server.address().port, exact='https://tpwdgt.com/wl_web/main.js?wl_id=26828';
let calls=0, fail=false;
try {
 const ctx=await browser.newContext({viewport:{width:360,height:820}});
 await ctx.route('**/*',async r=>{
  if(r.request().url().startsWith(base))return r.continue();
  if(r.request().url()===exact){
   calls++;
   if(fail)return r.abort();
   return r.fulfill({status:200,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'const d=document.getElementById("tpwl-search"); d.textContent="Synthetic test search form"; try { localStorage.setItem("unsafe","1"); d.dataset.storage="accessible"; } catch { d.dataset.storage="isolated"; }'});
  }
  return r.abort();
 });
 const p=await ctx.newPage();
 await p.goto(base+'/flight-search');
 assert.equal(calls,0);
 assert.match(await p.locator('#status').textContent(),/not loaded/);
 assert.equal(await p.locator('#search-area').isVisible(),false);
 await p.getByRole('button',{name:'Allow and load partner search'}).click();
 await p.waitForFunction(()=>document.querySelector('#tpwl-search').textContent.includes('Synthetic test'));
 assert.equal(calls,1);
 assert.equal(await p.locator('#tpwl-search').getAttribute('data-storage'),'isolated');
 for(const width of [320,360,768,1440]){await p.setViewportSize({width,height:900});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await p.getByRole('button',{name:'Stop partner search'}).click();
 await p.getByRole('button',{name:'Allow and load partner search'}).waitFor();
 assert.equal(calls,1);
 assert.equal(await p.locator('#search-area').isVisible(),false);
 fail=true;
 await p.getByRole('button',{name:'Allow and load partner search'}).click();
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('unavailable'));
 assert.equal(calls,2);
 assert.equal(await p.getByRole('link',{name:'Use enquiry planner instead'}).getAttribute('href'),'https://airticket.domislink.com');
 await ctx.close();
 console.log('PASS: consent, exact synthetic module, storage isolation, responsive layout, stop, graceful error; no real supplier calls');
} finally {await browser.close();server.close();}
