import { defineConfig } from "vite";
export default defineConfig({
  base: process.env.BASE_PATH || "/study-planner/",
  plugins: [
    {
      name: "offline",
      generateBundle: {
        order: "post",
        handler(_, bundle) {
          const html = bundle["index.html"].source;
          const assets = [
            "./app.webmanifest",
            "./logo.svg",
            ...Object.keys(bundle)
              .filter((x) => x !== "index.html" && !x.endsWith(".map"))
              .map((x) => "./" + x),
          ];
          this.emitFile({
            type: "asset",
            fileName: "sw.js",
            source: `const key='study-planner-${Date.now()}'
const assets=${JSON.stringify(assets)}
const home=new URL("./",self.location.href).href
const html=${JSON.stringify(html)}
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()})
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(async c=>{
  await c.addAll(assets.map(path=>new Request(new URL(path,home),{cache:"reload"})))
  await c.put(home,new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8"}}))
})))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim().then(()=>caches.keys()).then(keys=>Promise.all(keys.filter(k=>k.startsWith('study-planner-')&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{if(e.request.method!=="GET")return
const url=new URL(e.request.url)
if(e.request.mode==="navigate" && (url.pathname===new URL(home).pathname||url.pathname===new URL("index.html",home).pathname)){
  e.respondWith(fetch(e.request,{cache:"no-store",signal:AbortSignal.timeout(5000)}).then(r=>{if(!r.ok)throw Error();return r}).catch(()=>caches.open(key).then(c=>c.match(home))))
  return
}
if(assets.some(path=>new URL(path,home).href===url.href))
  e.respondWith(caches.open(key).then(c=>c.match(e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))})`,
          });
        },
      },
    },
  ],
});
