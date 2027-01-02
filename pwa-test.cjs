// Test the actual worker handlers with isolated caches. No browser or user data.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const file=name=>fs.readFileSync(path.join(__dirname,name))
const scope='https://jiajunma.github.io/englishlearning/'
const url=name=>new URL(name,scope).href
const manifest=JSON.parse(file('manifest.webmanifest'))
const original=file('index.html').toString()
for(const field of ['start_url','id','scope'])assert.equal(url(manifest[field]),scope)
assert.equal(manifest.display,'standalone')
assert(original.includes('href="./manifest.webmanifest"'))
assert(original.includes('rel="apple-touch-icon"'))
assert(original.includes("worker.register('./sw.js'"))
for(const icon of [...manifest.icons,{src:'icons/wordwell-180.png',sizes:'180x180'}]){
 const bytes=file(icon.src)
 assert.equal(bytes.toString('ascii',1,4),'PNG')
 assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes)
}
const handlers={},saved=new Map(),removed=[]
let online=true,claimed=false,updated=original,status=200
async function fetch(request){
 if(!online)throw Error('offline')
 const name=new URL(request.url).pathname.slice(new URL(scope).pathname.length)||'index.html'
 return new Response(name==='index.html'?updated:file(name),{status,headers:{'content-type':name.endsWith('.html')?'text/html':'application/octet-stream'}})
}
const cache={
 async addAll(requests){for(const req of requests)saved.set(req.url,await fetch(req))},
 async put(key,response){saved.set(key,response)},
 async match(key){return saved.get(key)?.clone()}
}
const prefix='wordwell:/englishlearning/:shell:'
const caches={open:async()=>cache,match:cache.match,keys:async()=>['other-site',prefix+'0',prefix+'1'],delete:async k=>removed.push(k)}
const self={registration:{scope},clients:{claim(){claimed=true}},skipWaiting(){},addEventListener(type,f){handlers[type]=f}}
vm.runInNewContext(file('sw.js').toString(),{self,caches,fetch,URL,Request,Response,AbortController,setTimeout,clearTimeout})
async function lifecycle(type){
 let result
 handlers[type]({waitUntil(task){result=task}})
 assert(result);await result
}
function visit(name,mode='navigate',method='GET'){
 let result
 handlers.fetch({request:{url:url(name),method,mode},respondWith(task){result=task}})
 return result
}
async function test(){
 await lifecycle('install')
 await lifecycle('activate')
 assert(claimed)
 assert.deepEqual(removed,[prefix+'0'])
 assert.equal(saved.size,6)
 online=false
 for(const name of ['./','index.html','?v=12'])assert.equal(await (await visit(name)).text(),original)
 for(const name of ['manifest.webmanifest',...manifest.icons.map(i=>i.src),'icons/wordwell-180.png']){
   assert.deepEqual(Buffer.from(await (await visit(name,'cors')).arrayBuffer()),file(name))
 }
 assert.equal(visit('/other/'),undefined)
 assert.equal(visit('https://example.org/'),undefined)
 assert.equal(visit('./','navigate','POST'),undefined)
 assert.equal(visit('corpus/reading.tsv','cors'),undefined)
 online=true
 updated=original.replace('Wordwell · Sight words','Wordwell updated')
 assert.equal(await (await visit('./')).text(),updated)
 const expected=updated
 updated='<html>broken'
 assert.equal(await (await visit('./')).text(),expected)
 status=503
 assert.equal(await (await visit('./')).text(),expected)
 online=false
 assert.equal(await (await visit('./')).text(),expected)
 console.log('PASS: install metadata, icons, offline reload, updates, invalid release fallback and scope isolation')
}
test().catch(error=>{console.error(error);process.exitCode=1})
