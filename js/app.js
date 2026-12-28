/* Parte de aplicativo: instalar, abrir offline, atualizar e manter a tela acesa */
export const standalone = () => matchMedia("(display-mode: standalone),(display-mode: fullscreen)").matches || navigator.standalone===true;
export const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints > 1);
let ask = null; const subs = []; export const canInstall = () => !standalone() && (!!ask || ios()); export const onInstallable = f => { subs.push(f); f(); }; const ping = () => subs.forEach(f => f());
addEventListener("beforeinstallprompt",e => { e.preventDefault(); ask = e; ping(); }); addEventListener("appinstalled",() => { ask = null; ping(); });
/* Devolve "ios" quando a instalação é manual */
export async function install(){ if(!ask) return ios() ? "ios" : ""; const e = ask; ask = null; e.prompt(); await e.userChoice; ping(); return "ok"; }
export function startWorker(onUpdate){
  if(!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return; const sw = navigator.serviceWorker, check = () => { if(sw.controller && navigator.onLine) sw.controller.postMessage("conferir"); };
  sw.addEventListener("message",e => { if(e.data==="atualizado") onUpdate(); }); sw.register("sw.js").then(r => { setTimeout(check,4000); document.addEventListener("visibilitychange",() => { if(!document.hidden){ r.update().catch(() => {}); check(); } }); }).catch(() => {});
}
let lock = null, want = false; const grab = async () => { if(!want || lock || document.hidden || !navigator.wakeLock) return; try{ lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release",() => { lock = null; }); }catch(e){} };
export function awake(v){ want = v; if(v) grab(); else if(lock) lock.release().catch(() => {}); } document.addEventListener("visibilitychange",grab);
