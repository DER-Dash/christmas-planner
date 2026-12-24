// Copyright (c) 2026 DER-Dash. All rights reserved.
/* Keeps the planner on this phone, and backs it up to a private Google Sheet.
   No names or addresses live in this website: they come from the Sheet or a backup file. */
(() => {
const KEY='christmas-planner',LINK='christmas-planner-link';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const isO=v=>v&&typeof v==='object'&&!Array.isArray(v);
const merge=(a,b)=>{for(const k of Object.keys(b))if(k!=='__proto__')isO(b[k])?merge(isO(a[k])?a[k]:(a[k]={}),b[k]):a[k]=b[k];return a};
let live=false,touched=Date.now(),last=0;
const cl=structuredClone,any=o=>Object.keys(o).length>0;
const FKEY='christmas-planner-file';let file=read(FKEY,{since:0,saved:0,edits:0});const keep=()=>{try{localStorage.setItem(FKEY,JSON.stringify(file))}catch{}};
let {S={},out={},at=0}=read(KEY,{}),link=read(LINK,null),flying=null,cb,timer,state='',full=false;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({S,out:flying?merge(cl(flying),cl(out)):out,at}));full=false}catch{full=true}tell()};
const snap=()=>({docs:Object.keys(S).map(id=>({id,data:()=>cl(S[id])})),metadata:{fromCache:false}});
const show=()=>cb?.(snap());
const parse=t=>{const m=/#g=([\w-]{20,})\.([A-Za-z0-9]{16,})/.exec(t);return m&&{id:m[1],key:m[2]}};
const hash=l=>'#g='+l.id+'.'+l.key;

function connect(l){ // anything already on this phone joins what is in the Sheet
  link=l;out=merge(cl(S),out);localStorage.setItem(LINK,JSON.stringify(l));history.replaceState(history.state,'',hash(l));save();return sync()}
async function sync(){
  clearTimeout(timer);if(!link||flying)return;
  last=Date.now();const stop=new AbortController(),late=setTimeout(()=>stop.abort(),30000);
  flying=out;out={};state='busy';tell();const body=JSON.stringify({key:link.key,patch:flying});
  try{
    const r=await fetch(`https://script.google.com/macros/s/${link.id}/exec`,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body,signal:stop.signal,keepalive:body.length<50000});
    const j=await r.json();if(!j.ok)throw Object.assign(Error(),{why:j.error});
    flying=null;S=merge(j.data,cl(out));at=Date.now();state='ok';save();show();
    if(any(out))soon(live?300:1500)
  }catch(e){out=merge(flying||{},out);flying=null;state=e.why==='key'?'key':'fail';save();if(any(out)&&state==='fail')soon(30000)}finally{clearTimeout(late)}}
const soon=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
function change(patch){file.since||=Date.now();file.edits++;keep();merge(S,cl(patch));merge(out,cl(patch));save();show();soon(live?300:1500)}

const words=()=>{
  if(full)return'This phone’s storage is full, so changes may not be kept.';
  if(!link)return'Your lists are saved on this device. '+(file.saved?'Last backup file: '+new Date(file.saved).toLocaleDateString('en-GB',{day:'numeric',month:'long'})+'.':'No backup file saved yet.');
  if(state==='key')return'Google Sheets didn’t accept the passcode. Check it and connect again.';
  if(state==='busy')return'Backing up…';
  if(any(out))return state==='fail'?'Can’t reach Google Sheets. Changes are safe on this device and will be sent later.':'Changes waiting to back up…';
  if(state==='fail')return'Can’t reach Google Sheets just now.';
  return at?'Backed up to Google Sheets, '+new Date(at).toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'}):'Connecting…'};
const tell=()=>{const e=document.getElementById('backup');if(e)e.textContent=words()};

window.store={words,sync,
  live(on){live=on},
  // nudge once there is something worth keeping and it has been a while
  get due(){return!link&&(file.edits>=40||file.edits>3&&Date.now()-(file.saved||file.since)>7*864e5)},
  filed(){file={since:file.since,saved:Date.now(),edits:0};keep()},
  get empty(){return!any(S)},get linked(){return!!link},
  share:()=>location.origin+location.pathname+hash(link),
  open(t){const l=parse(t);if(l)connect(l);return!!l},
  join(url,key){const m=/\/s\/([\w-]{20,})/.exec(url);key=key.trim();if(!m||!/^[A-Za-z0-9]{16,}$/.test(key))return false;connect({id:m[1],key});return true},
  file:()=>new File([JSON.stringify({planner:1,data:S})],`christmas-planner-backup-${new Date().toLocaleDateString('en-CA')}.json`,{type:'application/json'}),
  load(t){const j=JSON.parse(t);if(j.planner!==1||!isO(j.data))throw Error();change(j.data)},
  blank(){change({notes:{y:{}}})}};
window.claude={use:async()=>({collection:()=>({onSnapshot(f){cb=f;show()},doc:id=>({update:async p=>change({[id]:p}),set:async p=>change({[id]:p})})})})};

const h=parse(location.hash);
if(h&&(!link||h.id!==link.id||h.key!==link.key))connect(h);
else if(link){history.replaceState(history.state,'',hash(link));sync()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden||any(out))sync()});
addEventListener('online',sync);
// While the shopping list is open and in use, look for the other phone's changes every few seconds.
addEventListener('pointerdown',()=>{touched=Date.now()},true);
setInterval(()=>{if(document.hidden||flying)return;const quick=live&&state!=='fail'&&Date.now()-touched<6e5;if(Date.now()-last>=(quick?5000:60000))sync()},1000);
addEventListener('hashchange',()=>{const l=parse(location.hash);if(l&&(l.id!==link?.id||l.key!==link?.key))connect(l)});
navigator.storage?.persist?.();
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js');
})();
