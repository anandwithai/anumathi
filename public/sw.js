const cacheName='anumathi-VERSION'
const assets=['./','index.html','icon.svg','icon.png','manifest.webmanifest','app.js','style.css','qr.js','core.js']
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)))
self.onactivate=e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('anumathi-') && name!==cacheName)await caches.delete(name)
  await self.clients.claim()
})())
self.onfetch=e=>{
  if(e.request.method==='GET')e.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(e.request))||fetch(e.request)))
}
