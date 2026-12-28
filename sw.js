/* O jogo inteiro fica guardado no aparelho: abre na hora e sem internet.
   A cada visita, compara os arquivos com os do site; se algo mudou, troca todos de uma vez e avisa a página.
   Não é preciso mudar número de versão ao publicar. Arquivo novo no jogo? Inclua em FILES. */
const CACHE = "magnata-app-2";
const FILES = ["./", "style.css", "manifest.webmanifest", "js/game.js", "js/world.js", "js/models.js", "js/data.js", "js/link.js", "js/app.js", "lib/three.module.min.js", "fonts/figtree-latin-500-normal.woff2", "fonts/figtree-latin-700-normal.woff2", "fonts/figtree-latin-800-normal.woff2", "fonts/paytone-one-latin-400-normal.woff2", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];
const url = f => new URL(f, self.registration.scope).href;
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(url(f), {cache: "reload"})))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("magnata-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const key = r.mode === "navigate" ? url("./") : u.origin + u.pathname;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || fetch(r)));
});
let busy = false;
const same = (a, b) => { if (a.byteLength !== b.byteLength) return false; const x = new Uint8Array(a), y = new Uint8Array(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
async function check() {
  const c = await caches.open(CACHE), fresh = await Promise.all(FILES.map(f => fetch(url(f), {cache: "no-cache"})));
  if (fresh.some(r => !r.ok)) return;
  let changed = false;
  for (let i = 0; i < FILES.length && !changed; i++) { const old = await c.match(url(FILES[i])); changed = !old || !same(await old.arrayBuffer(), await fresh[i].clone().arrayBuffer()); }
  if (!changed) return;
  await Promise.all(fresh.map((r, i) => c.put(url(FILES[i]), r)));
  (await self.clients.matchAll()).forEach(p => p.postMessage("atualizado"));
}
self.addEventListener("message", e => { if (e.data !== "conferir" || busy) return; busy = true; e.waitUntil(check().catch(() => {}).then(() => { busy = false; })); });
