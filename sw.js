// Copyright (c) 2026 DER-Dash. All rights reserved.
// Lets the planner open with no signal: newest copy when online, saved copy when not.
const C='planner-13';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(['./','store.js','icon.png','manifest.json','icon-192.png','icon-512.png','icon-mask.png'].map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('planner-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!(u.origin===location.origin||/^fonts\./.test(u.host)))return;
  e.respondWith((u.origin===location.origin?fetch(e.request.url,{cache:'no-cache'}):fetch(e.request)).then(r=>{if(r.ok||r.type==='opaque'){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true}))))});
