import { defineConfig } from "vite";
export default defineConfig({
  base: process.env.BASE_PATH || "/study-planner/",
  plugins: [
    {
      name: "offline",
      generateBundle(_, bundle) {
        const assets = [
          "./",
          "./app.webmanifest",
          "./logo.svg",
          ...Object.keys(bundle)
            .filter((x) => !x.endsWith(".map"))
            .map((x) => "./" + x),
        ];
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `const key='study-planner-${Date.now()}'
const assets=${JSON.stringify(assets)}
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()})
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(assets))))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim().then(()=>caches.keys()).then(keys=>Promise.all(keys.filter(k=>k.startsWith('study-planner-')&&k!==key).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.open(key).then(c=>c.match(e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))})`,
        });
      },
    },
  ],
});
