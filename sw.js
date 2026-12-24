const release={"version":"1.11.0","notes":"Egalizator refăcut: profiluri mai clare la volum apropiat, comparație prin apăsare, 10 benzi și bas pentru difuzor mic.","files":{"0.flac":"8176951a5812274f67fbc26592ee84299d9f0e8f2cd73fb553a47b2420037de1","0.jpg":"21529333047baa29edc89978c6d08133cc3afa8d8f81266b37db47bab5411274","1.flac":"cabd1068fb438cf09cc6241a0e548872a61521b8246df0c84504bea103a4f797","1.jpg":"44648605c24b4aa99622e55c2e356f483b132948dea8f167a4fd38d0011b0a75","192.png":"5e30553cb3cd97e59c2c79da0f7a85830cc4b54bd196138ee07acc8aacb8f2a4","2.flac":"4a6a954ac6dafdbb094d61d3ab73ef850909a1c94bf21516487bd62ab9cb4894","2.jpg":"ae15bdc814a226950a0e676df3c6372269dbb8078022920a2ff38e972c1ff94f","3.flac":"9f4a0e18d4deeb754e941407decb42fc6ac910b18698c94a6d5a3e9be2fc79b4","3.jpg":"b6619a9c5da2f03b5d2b874a63f82f10d429b33914d50a6c5fab7f7dcffe7c8e","512.png":"23341dd7ff5d44025296138a6d7c24bba9d6a41bc697475bde725b1c6376b0a6","DM-Sans-LICENSE.txt":"6fbd040a29c2037a765dfb9f2561e9965b5c95c6dcb5dce516089d63d5f17af7","album.js":"54da16e63145b4e499b3c474c051951fe895b3d57eb7cde92334dff04900b1bd","analyzer.js":"b5277f014f64f06831f5c614e3223a193389f355f21e65ca807c7f237c85d057","app.js":"4537dbc8e79522e52db950703b4218c749059afdd49e1e7ec67b26482f6826e5","app.webmanifest":"203750c2734041cf67609478361f4ef6a959c4fcb2f763c1549ce2cabd733ade","background.js":"3fac8d91faedc844aed1e857e574d5ec526cb928caba07cc0d897d743fa0b10d","cloud.js":"5238181876cf55d83decd745e9a3a000cc4538dd6cd838bcf9c9da4dd364a89e","config.js":"fdbc3ab12201edbf7e0b504f6882e0c6683265114fdc288f33287c1cb86e2d19","devices.js":"ead36dfc9f8482a3bdf785f0d53b526fa6e330d341ae6bddac76d6415305842a","dm-sans-latin-ext-wght-normal.woff2":"a5d38fe99f930275684999b462c7123faa063d9e44e73b4b241723d884aa0f49","dm-sans-latin-wght-normal.woff2":"9fea608a947e67020c33cad9a6fe3d60c54119dfb8cff87768a8117a15ed7543","extras.js":"b34bacec6f1ec58e9cd67c949514d2dbe6216643efc9bc00542b7c31acc85809","format.js":"d35db8a7aa7de8885d788ab02c5fde11029bfeceddfa54792a8e1beb9bd937da","icons.js":"250572d50200f243fe26fc997c69cf66b20c48696ecb1eb8c21a8049544095cc","icons.txt":"b495047bd93a9b06913511076f504daba17d5bbeb3e0650f3bb53a4220329c57","index.html":"a579ebde572b25712e1244ecbdff99b72e71ccc095a434af6e180b7b69c740f8","library.js":"c51e705e7a6ff163003136b37235c37ed63895c19760e7326b9665db429f8e9a","licenses.txt":"feb0b348010f357f8edb8448a357fe408b6dd9148ba5aa61f1d2deae3d06a715","limiter.js":"ddaaf704eb16d40724d14711fb4c4ecd253c167776f8ec4bfac6cc188b1fb6e9","menu.js":"2ec76abc5336f6b3565eb0e32a9055adc22f01750497a040a917e52e67e1ee8f","quality.js":"c2753f9e2cf97baee1bf682f151c053866ac8cb037b1416644defdd7aabcbb1c","sound.js":"874fbf3e9ed6e58e2669bb6a80a64f68bc9e86b9ad0bb5108184f452507851a9","spectrum.js":"d1fdbf28486a6a1d9aebf559fc2c26dd417a59b84f97c689017b7330f94d401c","studio.js":"0c15ffc2a89fe7f61f6e96003b4646f836bd80eea0c332ba65c78d18efa4c506","style.css":"6ee65903151b94713c3017c94ca8fc0f9395afcfede8f2e1ddffa224b7df8cb0","unda-180.png":"68c88bda44375be00302bf520a8df163203850855e12ef8b139ee35b9454ebb4","unda-192.png":"56535b8665d77768463361dc602b4b8d52e8132e336fd3fc02427909a290bb60","unda-512.png":"114a1c9d0785411312388453741485050e2a12c12430415d9cf5b321bff78f2f","unda-mask.png":"79890844c01f73e8cc263e84f8586ef81e026eb7ba69ca40794b4bb48bae3dfd","updates.js":"aa6dff9ab8c3cea4427464b2f774675a5cfee80853a3a7f7b6b769508885d97b","viewport.js":"217ce2e2f9c519cf9c2a5504c93f83529862cf34ca7bfa6ee10c6a8ac2d74e1f","views.js":"d02c4d92547484122c4b1c2055a119a631e16370962b817747f0d62b0d045910"},"worker":"c56d2477362c43f971f06f65f66041ca627845dd9e4b5f8da3b5768128659342"}
const cacheName=v=>'unda-release-'+v
const marker=new URL('__unda_current__',self.registration.scope).href
async function currentVersion(){
 const state=await caches.open('unda-state')
 return (await (await state.match(marker))?.text())||release.version
}
async function setVersion(v){
 const state=await caches.open('unda-state')
 await state.put(marker,new Response(v))
}
async function installRelease(){
 const target=await caches.open(cacheName(release.version))
 const previous=await caches.open(cacheName(await currentVersion()))
 const names=Object.keys(release.files)
 async function copy(){
  while(names.length){
   const path=names.pop(),expected=release.files[path]
   let res=await previous.match(path)
   if(res?.headers.get('X-Unda-Hash')===expected){await target.put(path,res);continue}
   res=await fetch(path,{cache:'no-store'})
   if(!res.ok)throw Error(path)
   const bytes=await res.arrayBuffer()
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
   if(hash!==expected)throw Error('Fișier incomplet: '+path)
   const headers=new Headers(res.headers)
   for(const h of ['content-encoding','content-length','vary'])headers.delete(h)
   headers.set('X-Unda-Hash',hash)
   await target.put(path,new Response(bytes,{headers}))
  }
 }
 await Promise.all([copy(),copy(),copy()])
 await self.skipWaiting()
}
self.oninstall=e=>e.waitUntil(installRelease())
self.onactivate=e=>e.waitUntil((async()=>{
 let v=await currentVersion()
 if(!await (await caches.open(cacheName(v))).match('index.html'))v=release.version
 await setVersion(v)
 for(const key of await caches.keys()){
  if(/^unda-\d+$/.test(key)||(key.startsWith('unda-release-')&&key!==cacheName(v)&&key!==cacheName(release.version)))await caches.delete(key)
 }
 // Keep the transport of any in-flight audio unchanged until navigation.
 for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true}))c.postMessage({type:'unda-ready'})
})())
self.onmessage=e=>{
 if(!e.ports[0])return
 e.waitUntil((async()=>{
 const {version,notes}=release
 if(e.data.type==='apply'&&e.data.version===version)await setVersion(version)
 e.ports[0].postMessage({version,notes,active:await currentVersion()})
 })())
}
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
 const cache=await caches.open(cacheName(await currentVersion()))
 const path=url.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html'
 const res=await cache.match(path)
 if(!res)return fetch(e.request)
 const range=e.request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
 if(!range)return res
 const b=await res.blob(),start=+range[1],end=Math.min(b.size-1,range[2]?+range[2]:b.size-1)
 if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}})
 return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+b.size,'Content-Length':end-start+1,'Content-Type':b.type,'Accept-Ranges':'bytes'}})
 })())
}
