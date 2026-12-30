/* Mesa online fora do Claude. Os aparelhos conversam por um servidor público de mensagens (MQTT sobre WebSocket),
   sem conta e sem servidor próprio. Tudo vai cifrado com uma chave tirada do código da mesa.
   A sala devolvida tem o mesmo formato da sala do Claude: presence, peers, onPeers, onConnection. */
export const SERVERS = {A:"wss://broker.emqx.io:8084/mqtt", B:"wss://broker.hivemq.com:8884/mqtt", C:"wss://test.mosquitto.org:8081/mqtt", D:"wss://mqtt.eclipseprojects.io:443/mqtt"};
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", enc = new TextEncoder(), dec = new TextDecoder();
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => ABC[v%ABC.length]).join("");
export const cleanCode = s => String(s||"").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
export const validCode = c => /^[A-Z0-9]{6}$/.test(c) && !!SERVERS[c[0]];

/* ---------- MQTT 3.1.1, só o necessário (QoS 0) ---------- */
const str = s => { const b = enc.encode(s); return [b.length>>8,b.length&255,...b]; };
function pack(type, body){ const l = []; let n = body.length; do{ let d = n%128; n = Math.floor(n/128); if(n) d |= 128; l.push(d); }while(n); const o = new Uint8Array(1+l.length+body.length); o[0] = type; o.set(l,1); o.set(body,1+l.length); return o; }
const blob = (topic, data) => { const t = str(topic), o = new Uint8Array(t.length+data.length); o.set(t); o.set(data,t.length); return o; };
function connect(url, id, topic, sub, will, on){
  const ws = new WebSocket(url,"mqtt"); ws.binaryType = "arraybuffer"; let buf = new Uint8Array(0), up = false, ping = 0, seen = Date.now(), dead = false; const end = () => { if(dead) return; dead = true; clearInterval(ping); clearTimeout(late); try{ ws.close(); }catch(e){} on.close(); }, late = setTimeout(() => { if(!up) end(); },8000);
  ws.onopen = () => ws.send(pack(0x10,new Uint8Array([...str("MQTT"),4,0x06,0,30,...str(id),...str(topic),will.length>>8,will.length&255,...will]))); ws.onclose = ws.onerror = end;
  ws.onmessage = e => { seen = Date.now(); const a = new Uint8Array(e.data), j = new Uint8Array(buf.length+a.length); j.set(buf); j.set(a,buf.length); buf = j;
    while(buf.length > 1){ let n = 0, m = 1, k = 1, b; do{ if(k >= buf.length) return; b = buf[k++]; n += (b&127)*m; m *= 128; }while(b&128); if(buf.length < k+n) return; const t = buf[0]>>4, p = buf.slice(k,k+n); buf = buf.slice(k+n);
      if(t===2){ if(p[1]) return end(); ws.send(pack(0x82,new Uint8Array([0,1,...str(sub),0]))); } else if(t===9){ if(p[2]&128) return end(); up = true; clearTimeout(late); ping = setInterval(() => { if(Date.now()-seen > 40000) end(); else if(ws.readyState===1) ws.send(new Uint8Array([0xc0,0])); },12000); on.open(); }
      else if(t===3){ const L = p[0]<<8|p[1]; on.message(dec.decode(p.slice(2,2+L)),p.slice(2+L)); } } };
  return {send:d => { if(up && !dead && ws.readyState===1) ws.send(pack(0x30,blob(topic,d))); }, close:() => { if(!dead && ws.readyState===1) try{ ws.send(new Uint8Array([0xe0,0])); }catch(e){} on = {open(){},close(){},message(){}}; end(); }, get up(){ return up && !dead; }};
}

/* ---------- sala ---------- */
export async function openTable(code){
  const url = SERVERS[code[0]], h = new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode("magnata-sala:"+code))), room = [...h.slice(0,10)].map(b => b.toString(16).padStart(2,"0")).join(""), base = "magnata-imob/"+room+"/", me = rnd(12);
  const mk = await crypto.subtle.importKey("raw",enc.encode("magnata-chave:"+code),"PBKDF2",false,["deriveKey"]), key = await crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt:h,iterations:60000},mk,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  const seal = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify(o)))), r = new Uint8Array(12+c.length); r.set(iv); r.set(c,12); return r; }, open = async d => JSON.parse(dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:d.slice(0,12)},key,d.slice(12))));
  const all = new Map(), hs = new Set(), cs = new Set(), will = await seal({f:me,bye:1}); let mine = {}, n = Date.now(), snap = [], link = null, closed = false, fire = 0, tx = 0, wait = 700, online = false, out = Promise.resolve(), inn = Promise.resolve(), retry = 0;
  const tell = () => { if(fire) return; fire = setTimeout(() => { fire = 0; snap = [{peer:me,sameTab:true,isMe:true,presence:mine},...all.values()]; hs.forEach(f => f({peers:snap})); },30); };
  const push = hi => { const o = {f:me,n:++n,p:mine}; if(hi) o.hi = 1; out = out.then(() => seal(o)).then(d => { if(link) link.send(d); }).catch(() => {}); };
  const soon = () => { if(!tx) tx = setTimeout(() => { tx = 0; push(); },110); };
  const got = async (topic, d) => { let m; try{ m = await open(d); }catch(e){ return; } const f = topic.slice(base.length); if(!m || m.f!==f || f===me) return; if(m.bye){ if(all.delete(f)) tell(); return; } if(!m.p || typeof m.p!=="object") return; const old = all.get(f); if(old && old.n >= m.n) { old.at = Date.now(); return; } all.set(f,{peer:f,sameTab:false,isMe:false,presence:m.p,n:m.n,at:Date.now()}); if(m.hi || !old) soon(); tell(); };
  const state = v => { if(v!==online){ online = v; cs.forEach(f => f(v)); } };
  let ready; const first = new Promise(r => { ready = r; });
  const dial = () => { if(closed) return; clearTimeout(retry); link = connect(url,"mgn"+me+rnd(4),base+me,base+"+",will,{open:() => { wait = 700; state(true); push(true); ready(true); },close:() => { link = null; state(false); ready(false); if(!closed) retry = setTimeout(dial,wait = Math.min(8000,wait*1.7)); },message:(t,d) => { inn = inn.then(() => got(t,d)); }}); };
  const beat = setInterval(() => { if(link && link.up) push(); let gone = false; for(const [k,p] of all) if(Date.now()-p.at > 24000 && online){ all.delete(k); gone = true; } if(gone) tell(); },7000);
  const wake = () => { if(!document.hidden && !closed){ if(link && link.up) push(true); else { wait = 700; if(!link) dial(); } } }; document.addEventListener("visibilitychange",wake); addEventListener("online",wake); dial();
  const close = () => { if(closed) return; closed = true; clearInterval(beat); clearTimeout(retry); document.removeEventListener("visibilitychange",wake); removeEventListener("online",wake); if(link){ const l = link; l.send(will); setTimeout(() => l.close(),150); } };
  addEventListener("pagehide",() => { if(link) link.send(will); });
  if(!await first){ close(); return null; }
  return {code, presence:async p => { const o = {...mine}; for(const k in p) if(p[k]===null) delete o[k]; else o[k] = p[k]; mine = o; tell(); soon(); }, peers:() => snap, onPeers:f => { hs.add(f); tell(); return () => hs.delete(f); }, onConnection:f => { cs.add(f); setTimeout(() => f(online)); return () => cs.delete(f); }, connected:() => online, now:() => { clearTimeout(tx); tx = 0; push(); }, close};
}
/* Cria a mesa no primeiro servidor que responder; a primeira letra do código diz qual foi */
export async function newTable(){ for(const k of Object.keys(SERVERS)){ const r = await openTable(k+rnd(5)); if(r) return r; } return null; }
