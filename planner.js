'use strict';
(() => {
  const KEY = 'domislink-travel-checklist-v1';
  const tasks = Object.freeze([["route","Confirm destination and planned route"],["times","Check travel date, local times and transfers"],["terms","Check current provider terms and baggage allowance"],["documents","Check required documents and expiry privately"],["entry","Check official destination and transit requirements"],["budget","Review planned transport and accommodation costs"],["packing","Prepare essential clothing, chargers and adapters"],["medication","Pack your usual essentials and check permitted items"],["offline","Save essential directions and provider instructions for offline use"],["arrival","Plan the journey from your arrival point"],["contacts","Keep necessary emergency and provider contact details separately"],["final","Recheck departure details before leaving"]].map(([id,label])=>Object.freeze({id,label})));
  const ids = new Set(tasks.map(task=>task.id));
  const VPASS_URL = 'https://faan.gov.ng/events/vpass-passenger-verification-system-faqs/';
  const VPASS_EN = Object.freeze({"title":"Flying within Nigeria? FAAN vPASS","notice":"Passenger verification for scheduled domestic flights was announced to begin on 1 January 2027, initially in Lagos and Abuja. Confirm the current requirements at your departure airport with your airline. Enrol once using the official vPASS app or authorised airport enrolment. Do not enter identity details here.","link":"Read the official FAAN vPASS guidance"});
  function vpassMessage(translate,key){
    const name='vpass.'+key;
    const value=translate?translate(name,{}):name;
    return value===name||typeof value!=='string'||!value.trim()?VPASS_EN[key]:value;
  }
  function decode(raw) {
    if (raw === null) return [];
    if (typeof raw !== 'string' || raw.length > 2048) throw Error('Invalid checklist');
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
      Object.keys(data).sort().join(',') !== 'done,schema' || data.schema !== 1 ||
      !Array.isArray(data.done) || data.done.length > tasks.length ||
      new Set(data.done).size !== data.done.length || data.done.some(id=>typeof id !== 'string' || !ids.has(id))) throw Error('Invalid checklist');
    return tasks.filter(task=>data.done.includes(task.id)).map(task=>task.id);
  }
  function encode(done) {
    return JSON.stringify({schema:1,done:decode(JSON.stringify({schema:1,done}))});
  }
  function toggle(done,id,checked) {
    if (!ids.has(id) || typeof checked !== 'boolean') throw Error('Unknown checklist item');
    const next = new Set(decode(encode(done)));
    if (checked) next.add(id); else next.delete(id);
    return tasks.filter(task=>next.has(task.id)).map(task=>task.id);
  }
  function exportText(done,translate=null) {
    const valid = new Set(decode(encode(done)));
    const msg=(k,values,fallback)=>translate?translate(k,values):fallback;
    return 'DomisLink '+msg('heading',{},'Travel readiness checklist')+'\n'+msg('count',{done:valid.size,total:tasks.length},valid.size+' of '+tasks.length+' complete')+'\n\n'+vpassMessage(translate,'title')+'\n'+vpassMessage(translate,'notice')+'\n'+vpassMessage(translate,'link')+': '+VPASS_URL+'\n\n'+
      tasks.map(task=>(valid.has(task.id)?'[x] ':'[ ] ')+msg('tasks.'+task.id,{},task.label)).join('\n')+
      '\n\n'+msg('disclaimer',{},'Personal planning aid only. Completion does not confirm eligibility, bookings, travel requirements or payments. Check current official and provider information separately.')+'\n';
  }
  // This controller stores only fixed item IDs. It never reads/writes another key.
  function createChecklist(storage) {
    let done=[], mode='saved';
    function read() {
      try {
        const raw=storage.getItem(KEY);
        try { done=decode(raw); mode='saved'; } catch { mode='invalid'; }
      } catch { mode='session'; }
      return snapshot();
    }
    function snapshot(){return {done:[...done],mode};}
    function change(id,checked){
      if (mode==='saved') read();
      done=toggle(done,id,checked);
      if(mode==='saved')try{storage.setItem(KEY,encode(done));}catch{mode='session';}
      return snapshot();
    }
    function reset(){
      try { storage.removeItem(KEY); done=[]; mode='saved'; }
      catch { done=[]; mode='session'; }
      return snapshot();
    }
    read();
    return {snapshot,change,reset,refresh:()=>mode==='saved'?read():snapshot()};
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports={KEY,tasks,decode,encode,toggle,exportText,createChecklist};return; }
  if (typeof document==='undefined')return;
  const root=document.getElementById('travel-checklist');
  if (!root)return;
  const controls=[...root.querySelectorAll('input[data-checklist-id]')],progress=document.getElementById('checklist-progress'),count=document.getElementById('checklist-count'),status=document.getElementById('checklist-status'),download=document.getElementById('checklist-download'),reset=document.getElementById('checklist-reset');
  if(!progress||!count||!status||!download||!reset||controls.length!==tasks.length||controls.some((input,index)=>input.dataset.checklistId!==tasks[index].id))return;
  const storage={getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value),removeItem:key=>window.localStorage.removeItem(key)};
  const checklist=createChecklist(storage);
  let translate=null, currentNotice='';
  const msg=(key,values,fallback)=>translate?translate(key,values):fallback;
  function render(state,notice='') {
    currentNotice=notice;
    const done=new Set(state.done);
    controls.forEach(input=>{input.checked=done.has(input.dataset.checklistId);input.disabled=false;});
    progress.max=tasks.length;progress.value=done.size;
    count.textContent=msg('count',{done:done.size,total:tasks.length},done.size+' of '+tasks.length+' complete');
    status.textContent=state.mode==='invalid'?msg('invalid',{},'Stored checklist could not be read. It was left untouched; changes are for this visit only. Reset only if you want to clear it.'):
      state.mode==='session'?msg('session',{},'Browser storage unavailable. Changes are for this visit only; download a copy if needed.'):notice==='cleared'?msg('cleared',{},'Checklist progress cleared in this browser.'):msg('saved',{},'Checklist progress saved in this browser only.');
    download.disabled=reset.disabled=false;
  }
  controls.forEach(input=>input.addEventListener('change',()=>render(checklist.change(input.dataset.checklistId,input.checked))));
  reset.addEventListener('click',()=>{
    if(!window.confirm(msg('confirm',{},'Clear all checklist progress from this browser?')))return;
    render(checklist.reset(),'cleared');
  });
  download.addEventListener('click',()=>{
    const current=checklist.refresh();
    render(current);
    const url=URL.createObjectURL(new Blob([exportText(current.done,translate)],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='DomisLink-Travel-checklist.txt';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  window.addEventListener('storage',event=>{if(event.key===KEY||event.key===null)render(checklist.refresh());});
  render(checklist.snapshot());
  // Localized checklist only. A stale shell or missing assets keeps English usable.
  const picker=document.getElementById('checklist-language'),panel=document.getElementById('checklist-language-panel'),languageStatus=document.getElementById('checklist-language-status');
  const labels=controls.map(input=>input.nextElementSibling);
  const nodes=[...root.querySelectorAll('[data-travel-msg]')];
  if(picker&&panel&&languageStatus&&labels.every(Boolean)&&nodes.length===9)import('/checklist-locale.mjs').then(module=>{
    if(!module.report.ready)return;
    const PREF='domislink-travel-checklist-locale-v1';
    let preference=null,persistent=true;
    try{preference=storage.getItem(PREF);}catch{persistent=false;}
    function apply(value){
      const locale=module.localeFor(value,navigator.languages?.length?navigator.languages:[navigator.language]);
      translate=module.translator(locale);
      root.lang=locale;picker.value=locale;
      nodes.forEach(node=>node.textContent=translate(node.dataset.travelMsg));
      const reminder=root.querySelector('#vpass-reminder');
      if(reminder){
        const noticeNodes=[...reminder.querySelectorAll('[data-vpass-msg]')];
        const keys=['title','notice','link'];
        const complete=noticeNodes.length===3&&keys.every(key=>translate('vpass.'+key)!=='vpass.'+key);
        reminder.lang=complete?locale:'en';
        noticeNodes.forEach(node=>node.textContent=vpassMessage(complete?translate:null,node.dataset.vpassMsg.slice(6)));
      }
      labels.forEach((label,index)=>label.textContent=translate('tasks.'+tasks[index].id));
      languageStatus.textContent=persistent?translate('languageScope'):translate('languageTemporary');
      render(checklist.snapshot(),currentNotice);
    }
    apply(preference);panel.hidden=false;picker.disabled=false;
    picker.addEventListener('change',()=>{
      const selected=module.localeFor(picker.value);
      try{storage.setItem(PREF,selected);}catch{persistent=false;}
      apply(selected);
    });
  }).catch(()=>{/* Existing English checklist remains available. */});
})();
