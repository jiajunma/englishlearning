// Only public app files are cached. Learner data remains in the existing localStorage.
const root = new URL(self.registration.scope)
const prefix = 'wordwell:' + root.pathname + ':shell:'
const cacheKey = prefix + '1'
const index = new URL('index.html',root).href
const assets = ['manifest.webmanifest','icons/wordwell-180.png','icons/wordwell-192.png','icons/wordwell-512.png','icons/wordwell.svg'].map(file=>new URL(file,root).href)
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
   const cache=await caches.open(cacheKey)
   await cache.addAll([index,...assets].map(url=>new Request(url,{cache:'reload'})))
   await self.skipWaiting()
 })())
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
   const keys=await caches.keys()
   await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheKey).map(k=>caches.delete(k)))
   await self.clients.claim()
 })())
})
async function navigate(request){
 // Prefer the latest release. A short network timeout keeps a weak connection usable.
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),4000)
 try{
   const response=await fetch(request,{cache:'no-store',signal:controller.signal})
   if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes('text/html'))throw Error('Unavailable release')
   const body=await response.clone().text()
   if(!body.includes('id="words"')||!body.includes('</html>'))throw Error('Incomplete page')
   try{
     const cache=await caches.open(cacheKey)
     await cache.put(index,response.clone())
   }catch{
     // A cache write failure must not block a successful network response.
   }
   return response
 }catch{
   const saved=await caches.match(index,{cacheName:cacheKey})
   return saved||Response.error()
 }finally{clearTimeout(timer)}
}
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 if(url.origin!==root.origin)return
 if(request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===new URL(index).pathname)){
   event.respondWith(navigate(request))
 }else if(assets.includes(url.href)){
   event.respondWith((async()=>{
     const cache=await caches.open(cacheKey)
     const cached=await cache.match(url.href)
     if(cached)return cached
     const response=await fetch(request)
     if(response.ok)await cache.put(url.href,response.clone()).catch(()=>{})
     return response
   })())
 }
})
