/* Magnata Imobiliário: regras, turnos, adversários e interface. O 3D fica em world.js. */
import {GROUPS, COLORS, LIGHT, BOARD, BUILD_NAMES, buildName, EVENTS, CHANCE, CHEST} from "./data.js";
import * as World0 from "./world.js";
import {PIECES, PIECE_NAME} from "./models.js";
import * as Link from "./link.js";
import * as App from "./app.js";

/* ============================ UTILITÁRIOS ============================ */
const PCOLORS = ["#ff5a3c","#1c9fd8","#8b5cd6","#1f9d57"], BOT_NAMES = ["Rafa","Lúcia","Otávio","Bia"];
const LEVELS = {easy:{reserve:250,label:"Fácil"}, normal:{reserve:120,label:"Normal"}, hard:{reserve:50,label:"Difícil"}};
const OLD_PIECE = {"🎩":"cartola","🚗":"fusca","🐶":"cachorro","🚢":"barco","👑":"coroa","🐈":"gato"};
const $ = id => document.getElementById(id);
const money = n => "R$ " + Math.round(n).toLocaleString("pt-BR");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const shuffle = a => { for(let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
let QUICK = false; const sleep = ms => QUICK ? Promise.resolve() : new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random()*a.length)];
const CANCEL = Symbol("cancel");
const lsGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const lsSet = (k,v) => { try{ localStorage.setItem(k,v); }catch(e){} };
const lsDel = k => { try{ localStorage.removeItem(k); }catch(e){} };
const PATHS = {
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="3"/>',
  trade:'<path d="M4 8h14l-4-4M20 16H6l4 4"/>', home:'<path d="M3 21V10l7-5 7 5v11zM17 21h4V8l-4-3M8 21v-5h4v5"/>', log:'<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>',
  sound:'<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>', mute:'<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>', menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  cam:'<path d="M3 7h12v10H3zM15 11l6-3v8l-6-3"/>', jail:'<path d="M4 4h16v16H4zM9 4v16M15 4v16"/>', card:'<path d="M4 6h16v12H4zM8 12h8"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>', star:'<path d="m12 3 2.700 5.800 6.300.7-4.700 4.300 1.300 6.200-5.600-3.200L6.400 20l1.300-6.200L3 9.500l6.300-.7z"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;
const face = p => `<img src="${World.thumb.piece[p.piece]||""}" alt="">`;

let S = Object.assign({level:"normal", cash:1500, speed:"normal", limit:0, cam:"cine"}, (() => { try{ return JSON.parse(lsGet("magnata.settings")||"{}"); }catch(e){ return {}; } })());
if(!S.slots){ // primeira vez ou configuração da versão antiga
  const mine = OLD_PIECE[S.piece]||"cartola", rest = PIECES.filter(p => p !== mine), n = S.bots == null ? 3 : S.bots;
  S.slots = [0,1,2,3].map(i => ({type:i===0?"human":i<=n?"bot":"off", name:i===0?(S.name||"Você"):BOT_NAMES[i-1], piece:i===0?mine:rest[i-1]}));
}
let G = null, viewer = 0;
/* O mundo 3D, com um espião: na mesa online, cada movimento também vai para os outros aparelhos */
const World = {...World0, roll:(a,b,f) => { ev("r",a,b); return World0.roll(a,b,f); }, hop:(i,p,ms) => { ev("h",i,p,ms); return World0.hop(i,p,ms); }, fly:(i,p,c) => { ev("y",i,p); return World0.fly(i,p,c); }, landFx:(i,c) => { ev("L",i); World0.landFx(i,c); }, beam:(i,c) => { ev("b",i,PCOLORS.indexOf(c)); World0.beam(i,c); },
  coins:(i,n) => { ev("c",i,n); World0.coins(i,n); }, transfer:(a,b,n) => { ev("x",a,b,Math.round(n||8)); World0.transfer(a,b,n); }, shake:v => { ev("k"); World0.shake(v); }};
const loc = p => p.human && !p.remote; // pessoa neste aparelho
let redraw = null;
/* Espera que cancela se outra partida começou e pausa enquanto há janela aberta */
async function T(ms){ const g = G; await sleep(ms*(S.speed==="fast"?.4:1)); while(modalOpen() && G===g) await sleep(100); if(G!==g) throw CANCEL; }
async function W(p){ const g = G; await p; if(G!==g) throw CANCEL; }

/* ---------- Som (Web Audio, sem arquivos) ---------- */
let AC = null, muted = lsGet("magnata.mute") === "1";
function ctx(){ AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if(AC.state === "suspended") AC.resume(); return AC; }
function tone(f, d=.1, type="sine", v=.05, delay=0, f2=null){
  if(muted) return;
  try{
    const c = ctx(), o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if(f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + d);
    g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + d + .02);
  }catch(e){}
}
function noise(d=.1, v=.05, delay=0, freq=1000){   // ruído filtrado: batidas, papel, fogo
  if(muted) return;
  try{
    const c = ctx(), n = Math.max(1, Math.floor(c.sampleRate * d)), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
    for(let k=0;k<n;k++) data[k] = (Math.random()*2 - 1) * (1 - k/n);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t0 = c.currentTime + delay;
    src.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; g.gain.value = v;
    src.connect(f); f.connect(g); g.connect(c.destination); src.start(t0);
  }catch(e){}
}
const arp = (notes, d, type, v, gap) => notes.forEach((f,i) => tone(f, d, type, v, i*gap));
const SND = {
  click:()=>tone(720,.035,"triangle",.025),
  step:()=>tone(430+Math.random()*60,.05,"triangle",.035,0,300),
  land:()=>{ noise(.09,.07,0,320); tone(170,.14,"sine",.08,0,80); },
  dice:()=>{ for(let i=0;i<7;i++){ noise(.04,.06,i*.075,2400); tone(260+Math.random()*320,.03,"square",.012,i*.075); } },
  doubles:()=>arp([660,880,1175],.13,"triangle",.055,.07),
  coin:()=>{ tone(880,.08,"sine",.05); tone(1320,.14,"sine",.05,.08); },
  rent:()=>{ tone(420,.12,"sawtooth",.04,0,200); noise(.14,.05,.02,1200); },
  pay:()=>{ tone(300,.12,"sawtooth",.035); tone(210,.18,"sawtooth",.035,.1); },
  start:()=>arp([523,659,784,1047,1319],.1,"triangle",.045,.06),
  buy:()=>{ arp([523,659,784,1047],.13,"triangle",.05,.07); noise(.05,.05,.3,3200); },
  build:()=>{ for(let i=0;i<3;i++){ noise(.07,.1,i*.13,520); tone(190,.08,"square",.05,i*.13,90); } tone(880,.16,"triangle",.04,.46); },
  card:()=>{ noise(.12,.05,0,4000); tone(660,.1,"triangle",.05,.05); tone(990,.14,"triangle",.05,.15); },
  gavel:()=>{ [0,.2].forEach(d => { noise(.08,.13,d,420); tone(150,.1,"square",.08,d,80); }); },
  bid:()=>tone(920,.06,"square",.03),
  trade:()=>{ arp([523,784],.12,"triangle",.05,.1); tone(1318,.28,"sine",.05,.26); },
  jail:()=>{ noise(.22,.13,0,300); tone(110,.4,"sawtooth",.06,0,60); tone(240,.1,"square",.04,.28); },
  event:()=>arp([392,523,659],.2,"sine",.05,.12),
  twistGood:()=>arp([523,659,784,1047,1319],.17,"triangle",.055,.08),
  twistBad:()=>{ tone(320,.55,"sawtooth",.06,0,90); noise(.35,.09,.05,600); },
  turn:()=>{ tone(784,.1,"sine",.05); tone(1047,.18,"sine",.05,.1); },
  bankrupt:()=>arp([392,330,262,196],.32,"sawtooth",.05,.25),
  lose:()=>arp([440,392,349,294],.3,"triangle",.05,.22),
  win:()=>arp([523,659,784,1047,1319,1568,2093],.24,"triangle",.06,.12)
};
const snd = n => { try{ SND[n](); }catch(e){} };
const buzz = ms => { try{ if(!muted && navigator.vibrate) navigator.vibrate(ms); }catch(e){} };

/* ---------- Janelas ---------- */
function modal({title, sub, body, buttons, dismiss, cls, onMount}){
  buttons = buttons || [{label:"Continuar", value:true, cls:"main"}];
  return new Promise(res => {
    const ov = document.createElement("div"); ov.className = "ov " + (/sheet/.test(cls||"") ? "clear" : "");
    ov.innerHTML = `<div class="dlg ${cls||""}" role="dialog" aria-modal="true" tabindex="-1">${title?"<h2></h2>":""}${sub?'<div class="sub"></div>':""}<div class="mbody"></div><div class="mfoot"></div></div>`;
    const dlg = ov.firstChild, foot = dlg.querySelector(".mfoot"); if(title) dlg.querySelector("h2").innerHTML = title; if(sub) dlg.querySelector(".sub").innerHTML = sub;
    dlg.querySelector(".mbody").innerHTML = body || "";
    const close = v => { ov.remove(); document.removeEventListener("keydown", key); insets(); res(v); };
    const key = e => { if(ov!==[...document.querySelectorAll(".ov")].pop()) return; if(e.key==="Escape" && dismiss) close(false); else if(e.key==="Enter" && document.activeElement===dlg){ const b = foot.querySelector(".main:not(:disabled)"); if(b){ e.preventDefault(); b.click(); } } };
    document.addEventListener("keydown", key);
    buttons.forEach(b => { const el = document.createElement("button"); el.className = "btn "+(b.cls||""); el.innerHTML = b.label; el.disabled = !!b.disabled; if(b.id) el.id = b.id; el.onclick = () => close(b.value);  if(b.fn) el.onclick = () => b.fn(close,el); foot.appendChild(el); });
    if(!buttons.length) foot.remove();
    if(dismiss) ov.addEventListener("click", e => { if(e.target===ov) close(false); });
    document.body.appendChild(ov); if(onMount) onMount(dlg, close); insets();
    dlg.focus({preventScroll:true});
  });
}
const closeAllModals = () => document.querySelectorAll(".ov").forEach(o => o.remove());
const modalOpen = () => !!document.querySelector(".ov");
/* Diz à câmera quanto da tela está coberto, para o tabuleiro ficar sempre à vista */
function insets(){
  const wide = innerWidth >= 960, top = $("players").getBoundingClientRect(), dk = $("dock").getBoundingClientRect(), sh = document.querySelector(".ov.clear .dlg"), sr = sh && sh.getBoundingClientRect(); document.documentElement.style.setProperty("--ptop", top.bottom+"px");
  const playing = !document.body.classList.contains("title");
  if(!playing) return wide ? World.setInsets(0,0,innerWidth*.36,0) : World.setInsets(0,innerHeight*.42,0,0);
  if(wide) World.setInsets(56, sr?Math.min(innerHeight*.6,innerHeight-sr.top+4):20, top.right+10, 330); else World.setInsets(top.bottom+6, Math.max(innerHeight-dk.top, sr?innerHeight-sr.top:0)+4, 4, 4);
}

/* ============================ ESTADO E REGRAS ============================ */
function newGame(seats, gid, opt = {}){
  closeAllModals();
  const on = seats||S.slots.filter(s => s.type !== "off"), used = new Set();
  const players = on.map((s,i) => { let pc = s.piece; if(used.has(pc)) pc = PIECES.find(x => !used.has(x)); used.add(pc);
    return {name:s.name.trim()||("Jogador "+(i+1)), color:PCOLORS[i], piece:pc, human:s.type==="human", remote:s.remote||"", away:false, money:opt.cash||S.cash, pos:0, jail:0, jailFree:0, bankrupt:false, delta:0, dt:0}; });
  G = {gid:gid||"", code:gid&&NET.code||"", players, owners:new Array(40).fill(-1), houses:new Array(40).fill(0), mortgaged:new Array(40).fill(false), chanceDeck:shuffle([...CHANCE]), chestDeck:shuffle([...CHEST]),
    turn:0, round:1, doubles:0, lastRoll:0, over:false, level:opt.level||S.level, cash:opt.cash||S.cash, pot:0, event:null, limit:opt.limit||S.limit, hist:[players.map(() => opt.cash||S.cash)], duel:!!opt.duel, pw:opt.duel?players.map(() => ({olho:1,tomada:1,escudo:1,used:0,on:0})):null};
  startGame();
}
function startGame(){ const g = G; enterTable(); log(g.resumed ? `Partida retomada na rodada ${g.round}.` : `Nova partida! Cada jogador começa com ${money(g.cash)}.`, "s"); runGame(g); }
function enterTable(){
  const g = G; closeAllModals(); document.body.classList.remove("title"); $("log").innerHTML = ""; setActions([]); $("auc").hidden = true; $("dock").classList.remove("inauc"); $("cardx").hidden = true; $("emoBtn").hidden = !NET.role; document.body.classList.toggle("net",!!NET.role); App.awake(!!NET.role); redraw = null;
  if(!g.guest) viewer = Math.max(0, g.players.findIndex(loc)); World.setMenu(false); World.setSpeed((g.sp||S.speed)==="fast"?.5:1); World.reset(); World.setPlayers(g.players); World.jumpTime((g.round-1)/3); renderAll(); insets(); World.setMode(S.cam);
}
function saveGame(){ if(G && !G.over && !G.guest) lsSet("magnata.save", JSON.stringify(G)); }
function loadGame(){
  try{ const s = JSON.parse(lsGet("magnata.save")); if(!s || !s.players || !s.owners) return false;
    s.players.forEach((p,i) => { p.piece = OLD_PIECE[p.piece]||p.piece; p.color = PCOLORS[i]||p.color; p.delta = 0; }); s.hist = s.hist||[]; s.limit = s.limit||0; s.au = null; s.gid = s.gid||""; closeAllModals(); G = s; G.resumed = true;
    if(s.gid && s.players.some(p => p.remote)){ NET.role = "host"; NET.gid = s.gid; NET.me = {name:s.players[0].name,piece:s.players[0].piece}; NET.seats = s.players.filter(p => p.remote).map(p => ({pid:p.remote,name:p.name,piece:p.piece})); NET.ring = []; NET.q = []; netOpen(s.code||"").then(x => { if(!x) toast("Sem conexão online: os robôs assumem","#c0392b",2600); else { say({pid:PID,join:null}); touch(); } }); }
    startGame(); return true;
  }catch(e){ return false; }
}
const cur = () => G.players[G.turn];
const groupSquares = group => BOARD.map((s,i)=>s.group===group?i:-1).filter(i=>i>=0);
const ownsGroup = (idx, group) => groupSquares(group).every(i => G.owners[i] === idx);
const baseRent = i => Math.max(2, Math.round(BOARD[i].price * 0.06));
const RENT_MULT = [1,5,15,40,70,100];

function rentFor(i, diceSum){
  const r = rentRaw(i, diceSum);
  const m = evMult(i); return r && m > 0 ? Math.max(1, Math.round(r * m)) : 0;
}
function rentRaw(i, diceSum){
  const sq = BOARD[i], owner = G.owners[i];
  if(owner < 0 || G.mortgaged[i]) return 0;
  if(sq.type === "rail") return [0,25,50,100,200][BOARD.filter((s,j)=>s.type==="rail" && G.owners[j]===owner).length];
  if(sq.type === "util") return diceSum * (BOARD.filter((s,j)=>s.type==="util" && G.owners[j]===owner).length === 2 ? 10 : 4);
  let rent = baseRent(i) * RENT_MULT[G.houses[i]];
  if(G.houses[i] === 0 && ownsGroup(owner, sq.group)) rent *= 2;
  return rent;
}
const groupHouses = group => groupSquares(group).map(j => G.houses[j]);
const buildCost = i => Math.round(GROUPS[BOARD[i].group].house * ((evOf() && evOf().cost) || 1));
function canBuild(idx, i){
  const sq = BOARD[i];
  if(sq.type !== "prop" || G.owners[i] !== idx || G.mortgaged[i] || G.houses[i] >= 5 || G.players[idx].money < buildCost(i)) return false;
  if(ownsGroup(idx, sq.group))   // grupo completo: até o hotel, construção uniforme
    return G.houses[i] <= Math.min(...groupHouses(sq.group)) && groupSquares(sq.group).every(j => !G.mortgaged[j]);
  return G.houses[i] < 2;        // sem o grupo: dá para chegar até o nível 2
}
const canSell = (idx, i) => BOARD[i].type === "prop" && G.owners[i] === idx && G.houses[i] > 0 && (!ownsGroup(idx, BOARD[i].group) || G.houses[i] >= Math.max(...groupHouses(BOARD[i].group)));
const canMortgage = (idx, i) => G.owners[i] === idx && !G.mortgaged[i] && (!BOARD[i].group || groupHouses(BOARD[i].group).every(h => h === 0));
const unmortgageCost = i => Math.round(BOARD[i].price * 0.55);

function gain(idx, v){
  const p = G.players[idx]; if(!v) return; p.money += v; p.delta = v; p.dt = Date.now();
  if(v >= 300) World.coins(p.pos, 26); if(v <= -300 && loc(p)){ World.shake(); buzz(120); }
}
function buildHouse(idx, i){
  const cost = buildCost(i), p = G.players[idx]; gain(idx, -cost); G.houses[i]++; snd("build");
  log(`${p.name} construiu ${buildName(i,G.houses[i])} em ${BOARD[i].name} (${money(cost)}).`, "s"); toast(`${p.name} ergueu ${buildName(i,G.houses[i])} em ${BOARD[i].s||BOARD[i].name}`, p.color); if(G.houses[i]===5) World.beam(i,p.color); renderAll();
}
function sellHouse(idx, i){ gain(idx, GROUPS[BOARD[i].group].house/2); G.houses[i]--; snd("coin"); log(`${G.players[idx].name} vendeu uma construção em ${BOARD[i].name}.`); renderAll(); }
function mortgage(idx, i){ G.mortgaged[i] = true; gain(idx, BOARD[i].price/2); snd("coin"); log(`${G.players[idx].name} hipotecou ${BOARD[i].name}.`); renderAll(); }
function unmortgage(idx, i){ G.mortgaged[i] = false; gain(idx, -unmortgageCost(i)); snd("pay"); log(`${G.players[idx].name} quitou a hipoteca de ${BOARD[i].name}.`); renderAll(); }
function netWorth(idx){
  let total = G.players[idx].money;
  BOARD.forEach((sq, i) => {
    if(G.owners[i] !== idx) return;
    total += G.mortgaged[i] ? sq.price/2 : sq.price;
    if(sq.group) total += G.houses[i] * GROUPS[sq.group].house;
  });
  return Math.round(total);
}
const liquid = idx => G.players[idx].money + BOARD.reduce((t,s,i) => G.owners[i]!==idx ? t : t + (s.group ? G.houses[i]*GROUPS[s.group].house/2 : 0) + (G.mortgaged[i] ? 0 : s.price/2), 0);
/* Pessoa sem caixa: escolhe o que vender antes de pagar */
async function raise(idx, amount, why){ const p = G.players[idx]; if(!p.human || p.money >= amount) return; await dlg(idx,{k:"raise",need:Math.round(amount),why,fb:"auto"}); }
/* Pagamento: se ainda faltar, vende construções, hipoteca e, em último caso, decreta falência */
function pay(idx, amount, creditor){
  const p = G.players[idx]; amount = Math.round(amount); if(amount <= 0) return true;
  cashUp(idx, amount);
  if(p.money >= amount){ gain(idx, -amount); if(creditor >= 0){ gain(creditor, amount); World.transfer(idx, creditor, Math.min(24, 4+amount/40)); } snd(loc(p)?"rent":"coin"); if(!p.human && !p.away && creditor >= 0 && amount >= 250 && Math.random() < .5) bubble(idx,amount > p.money ? 3 : 1); if(loc(p) && amount >= 150){ World.shake(); buzz(80); } renderAll(); return true; }
  if(creditor >= 0) gain(creditor, p.money);
  p.money = 0; p.bankrupt = true;
  BOARD.forEach((s,i) => { if(G.owners[i]!==idx) return; G.houses[i] = 0; if(creditor >= 0) G.owners[i] = creditor; else { G.owners[i] = -1; G.mortgaged[i] = false; } });
  if(creditor >= 0) G.players[creditor].jailFree += p.jailFree; p.jailFree = 0;
  log(`${p.name} faliu${creditor >= 0 ? " e entregou tudo para "+G.players[creditor].name : ""}.`, "b"); toast(`${p.name} faliu!`, p.color, 2600); snd("bankrupt"); World.shake(.4); floatAt(p.pos, "Faliu!", "down stamp"); renderAll(); checkEnd(); return false;
}
function checkEnd(){
  if(G.over) return true; const alive = G.players.filter(p => !p.bankrupt);
  if(alive.length > 1 && (G.sim || alive.some(p => p.human||p.away))) return false; finish(alive.length===1 ? "last" : "human-out"); return true;
}

/* ============================ INTERFACE ============================ */
const RACK = [...Object.keys(GROUPS).map(g => ({c:COLORS[g], l:groupSquares(g)})), {c:"#5d7480", l:[5,15,25,35]}, {c:"#a9b8be", l:[12,28]}];
function renderPlayers(){ if(G.sim) return;
  const box = $("players"); box.style.setProperty("--n", G.players.length); box.innerHTML = "";
  G.players.forEach((p,idx) => {
    const d = document.createElement("button"), age = Date.now()-p.dt, live = p.delta && age < 1500; d.className = "pl"+(G.turn===idx&&!G.over?" on":"")+(p.bankrupt?" bk":""); d.style.setProperty("--c", p.color);
    d.innerHTML = `<span class="av">${face(p)}</span><span class="pi"><span class="pn">${esc(p.name)}${p.away?" (robô)":""}</span><b class="pm">${p.bankrupt?"Faliu":money(p.money)}</b><span class="rack">${RACK.map(r => `<i style="--g:${r.c}">${r.l.map(i => `<u class="${G.owners[i]===idx?(G.mortgaged[i]?"m":"y"):""}"></u>`).join("")}</i>`).join("")}</span></span>${p.jail?`<span class="bad">${ic("jail")}</span>`:p.jailFree?`<span class="bad ok">${ic("card")}</span>`:""}${live?`<b class="delta ${p.delta>0?"up":"down"}" style="animation-delay:-${age}ms">${p.delta>0?"+":"−"}${money(Math.abs(p.delta)).slice(3)}</b>`:""}${NET.bubbles[idx]&&Date.now()-NET.bubbles[idx].t<2600?`<b class="bub">${EMOTES[NET.bubbles[idx].k]}</b>`:""}`;
    d.setAttribute("aria-label", `${p.name}, ${money(p.money)}`); d.onclick = () => portfolio(idx); box.appendChild(d);
  });
}
function renderAll(){ if(G.sim) return;
  World.sync(G); World.layout(G.players, G.turn, G.over); renderPlayers(); const e = evOf();
  $("round").textContent = G.over ? "Fim de jogo" : `${G.duel?"Duelo · ":""}Rodada ${G.round}${G.limit ? " de "+G.limit : ""}`;
  $("ev").hidden = !e || G.over; if(e) $("ev").innerHTML = `<b>${e.title}</b> ${esc(e.text)}`;
  $("pot").hidden = !(G.pot > 0) || G.over; $("pot").innerHTML = `Pote do Feriadão <b>${money(G.pot||0)}</b>`; $("tradeBtn").disabled = $("propBtn").disabled = G.over || G.players[viewer].bankrupt; touch();
}
function log(text, kind){ ev("l",text,kind||""); const d = document.createElement("div"); d.textContent = text; if(kind) d.className = kind; const l = $("log"); l.prepend(d); while(l.children.length > 160) l.lastChild.remove(); }
const setMsg = t => { $("msg").textContent = t; touch(); };
function setBanner(p, t){ $("who").innerHTML = p ? `<span class="av" style="--c:${p.color}">${face(p)}</span><b>${esc(t)}</b>` : `<b>${esc(t)}</b>`; $("dres").hidden = true; }
function setActions(list){
  const a = $("actions"); a.innerHTML = ""; a.hidden = !list.length;
  list.forEach(x => { const b = document.createElement("button"); b.className = "btn "+(x.cls||""); b.innerHTML = x.label; b.disabled = !!x.disabled; b.onclick = x.fn; a.appendChild(b); });
}
const label = b => (b.d ? ic("dice") : "")+esc(b.label);
const askHere = buttons => new Promise(res => setActions(buttons.map(b => ({...b, label:label(b), fn:() => { setActions([]); res(b.value); }}))));
/* Pergunta ao jogador da vez, neste aparelho ou no dele */
function ask(idx, msg, buttons){ const p = G.players[idx]; if(!p.remote){ setMsg(msg); return askHere(buttons); } setMsg(`Esperando ${p.name}…`); return prompt(idx,{k:"ask",m:msg,b:buttons,fb:buttons[0].value},v => buttons.some(b => b.value===v && !b.disabled)); }
/* Janelas de decisão descritas em dados, para abrirem iguais em qualquer aparelho */
function dlg(idx, spec){ const p = G.players[idx]; if(!p.remote) return showSpec(idx,spec); if(!p.human) return Promise.resolve(spec.fb); if(spec.k!=="info") setMsg(`Esperando ${p.name}…`); return prompt(idx,spec,v => ["string","number"].includes(typeof v)); }
async function showSpec(me, q){
  const p = G.players[me];
  if(q.k==="ask"){ setMsg(clip(q.m,90)); return askHere(q.b.map(b => ({label:clip(b.label,40),value:b.value,cls:/^[a-z ]*$/.test(b.cls||"")?b.cls:"",d:b.d,disabled:b.disabled}))); }
  if(q.k==="info") return modal({cls:"sheet news",title:`<small>${esc(clip(q.tag,20))}</small>${esc(clip(q.title,60))}`,sub:esc(clip(q.sub,200))});
  if(q.k==="card") return modal({cls:"sheet bare",body:cardHTML(q.deck==="chest"?"chest":"chance",clip(q.t,160))});
  if(q.k==="bid") return renderAuc(q.next);
  if(q.k==="raise"){ while(p.money < q.need && !p.bankrupt){ const v = await portfolio(me,{need:q.need,why:clip(q.why,60)}); if(v==="trade"){ if(!G.guest) viewer = me; await openTrade(); if(G.guest) await nextState(); } else return v; } return "pay"; }
  if(q.k==="offer"){ const f = G.players[q.from]; snd("event"); const v = await modal({title:`${esc(f.name)} quer negociar`,sub:G.players.filter(loc).length > 1 && !G.guest ? `Proposta para ${esc(p.name)}` : "",body:twoCols("Você recebe",q.give,"Você entrega",q.get)+(q.warn?`<p class="tip">Atenção: isso fecha o grupo ${esc(clip(q.warn,14))} de ${esc(f.name)}.</p>`:"")+(q.mine?`<p class="tip good">E fecha o seu grupo ${esc(clip(q.mine,14))}.</p>`:""),buttons:[{label:"Recusar",value:0},{label:"Contrapropor",value:2},{label:"Aceitar",value:1,cls:"main",disabled:!tradeValid(q.from,me,q.give,q.get)}]}); if(v===2){ if(!G.guest) viewer = me; const go = openTrade({to:q.from,give:q.get,get:q.give}); if(!G.guest) await go; return 0; } return v; }
  if(q.k==="buy"){ const i = q.i, sq = BOARD[i], gs = sq.group ? groupSquares(sq.group) : [], n = gs.filter(j => G.owners[j]===me).length, riv = gs.length && aliveIdx().find(j => j!==me && gs.filter(k => G.owners[k]===j).length===gs.length-1); const tip = gs.length && n===gs.length-1 ? "Fecha o seu grupo de cor!" : riv!=null && riv!==false && riv >= 0 ? `Se não comprar, ${G.players[riv].name} pode fechar o grupo.` : n ? "Você já tem outro imóvel deste grupo." : ""; World.focus(i,1,true);
    while(true){ const v = await modal({cls:"sheet",body:deedHTML(i,true)+(tip?`<p class="tip">${esc(tip)}</p>`:""),buttons:[{label:"Leiloar",value:"auction"},{label:"Levantar dinheiro",value:"manage"},{label:`Comprar por ${money(sq.price)}`,value:"buy",cls:"main",disabled:p.money < sq.price}]}); if(v!=="manage") return v; if(!G.guest) viewer = me; await portfolio(me); } }
  if(q.k==="build"){ const i = q.i, sq = BOARD[i]; while(G.houses[i] < 5 && G.owners[i]===me){ const n = G.houses[i], can = canBuild(me,i), full = ownsGroup(me,sq.group), why = can ? (full ? "" : "Sem o grupo completo, dá para construir até o nível 2.") : G.mortgaged[i] ? "O imóvel está hipotecado." : p.money < buildCost(i) ? "Falta dinheiro em caixa." : !full ? "Complete o grupo para passar do nível 2." : "Construa antes nos outros imóveis do grupo.";
      const v = await modal({cls:"sheet",body:deedHTML(i,true)+(why?`<p class="tip">${why}</p>`:""),buttons:[{label:"Seguir",value:0},{label:`Construir ${buildName(i,n+1)} por ${money(buildCost(i))}`,value:1,cls:"main",disabled:!can}]}); if(!v) return 0; act("build",me,i); if(G.guest) await nextState(); else await T(700); } return 0; }
}
/* Ordens de gestão: aqui valem na hora; em outro aparelho, viajam para quem comanda e são conferidas lá */
function act(op, idx, i){ if(G.guest) send(op,i); else doAct(op,idx,i); }
function doAct(op, idx, i){ if(op==="build" && canBuild(idx,i)) buildHouse(idx,i); else if(op==="sell" && canSell(idx,i)) sellHouse(idx,i); else if(op==="mort" && canMortgage(idx,i)) mortgage(idx,i); else if(op==="unmort" && G.owners[i]===idx && G.mortgaged[i] && G.players[idx].money >= unmortgageCost(i)) unmortgage(idx,i); }
let tq = [], tOn = false;
function toast(text, color, ms){ if(G && !G.over) ev("t",text,color||"",ms||1500); tq.push([text,color,ms||1500]); if(tq.length > 3) tq.shift(); if(!tOn) nextToast(); }
function nextToast(){ const t = tq.shift(); if(!t){ tOn = false; return; } tOn = true; const d = document.createElement("div"); d.className = "toast"; d.style.setProperty("--c", t[1]||"#0b6477"); d.textContent = t[0]; $("toasts").replaceChildren(d); setTimeout(() => { d.classList.add("out"); setTimeout(() => { d.remove(); nextToast(); }, 180); }, t[2]*(tq.length?.6:1)*(S.speed==="fast"?.7:1)); }
let floats = [];
function floatAt(i, text, cls){ ev("f",i,text,cls||""); const d = document.createElement("span"); d.className = "fl "+(cls||""); d.textContent = text; $("fx").appendChild(d); const f = {d,i}; floats.push(f); setTimeout(() => { d.remove(); floats = floats.filter(x => x!==f); }, 1450); }
const trackFloats = () => floats.forEach(f => { const p = World.project(f.i, 1.100); f.d.style.left = Math.max(60,Math.min(innerWidth-60,p.x))+"px"; f.d.style.top = p.y+"px"; });

/* ---------- Escritura ---------- */
function deedHTML(i, compact){
  const sq = BOARD[i], o = G && G.owners[i] >= 0 ? G.players[G.owners[i]] : null; let color = "#0b6477", fg = "#fff", body = "", label = "Casa especial";
  const row = (a,b,on) => `<div class="r${on?" now":""}"><span>${a}</span><b>${b}</b></div>`;
  const foot = (extra="") => `<div class="facts"><span>Preço<b>${money(sq.price)}</b></span>${extra}<span>Hipoteca<b>${money(sq.price/2)}</b></span></div>`;
  if(sq.type==="prop"){ const b = baseRent(i), n = G.houses[i], full = o && ownsGroup(G.owners[i],sq.group); color = COLORS[sq.group]; fg = LIGHT.has(sq.group) ? "#12313d" : "#fff"; label = sq.stadium ? "Estádio" : "Cartão-postal";
    body = `<div class="rents">${row("Terreno",money(b),o&&!n&&!full)}${row("Grupo completo",money(b*2),o&&!n&&full)}${[1,2,3,4,5].map(k => row(buildName(i,k),money(b*RENT_MULT[k]),o&&n===k)).join("")}</div>${foot(`<span>Cada obra<b>${money(buildCost(i))}</b></span>`)}`; }
  else if(sq.type==="rail"){ color = "#33546b"; label = "Aeroporto"; const n = o ? BOARD.filter((s,j)=>s.type==="rail"&&G.owners[j]===G.owners[i]).length : 0; body = `<div class="rents">${[1,2,3,4].map(k => row(k+(k>1?" aeroportos":" aeroporto"),money([0,25,50,100,200][k]),n===k)).join("")}</div>${foot()}`; }
  else if(sq.type==="util"){ color = "#1c9aa8"; label = "Companhia"; body = `<div class="rents">${row("Uma companhia","4 × dados")}${row("As duas companhias","10 × dados")}</div>${foot()}`; }
  else body = `<p class="desc">${{start:"Receba R$ 200 sempre que passar ou parar aqui.", tax:`Pague ${money(sq.amount||0)}. O valor vai para o Pote do Feriadão.`, chance:"Compre uma carta: pode trazer dinheiro, multa ou viagem.", chest:"Compre uma carta do Cofre Comunitário.", jail:"Só visitando, a menos que você esteja preso.", gotojail:"Vá direto para a delegacia, sem passar pela Partida.", free:`Quem parar aqui leva o pote inteiro. Agora: ${money(G.pot||0)}.`}[sq.type]}</p>`;
  const img = World.thumb.land[i];
  return `<div class="deed${compact?" cp":""}" style="--g:${color};--f:${fg}">${img?`<div class="pic"><img src="${img}" alt="Miniatura de ${esc(sq.name)}"></div>`:""}<div class="dh"><small>${label}</small><b>${esc(sq.name)}</b></div><div class="db">${body}${sq.price?`<div class="own">${o?`<span class="av" style="--c:${o.color}">${face(o)}</span> ${esc(o.name)}${G.mortgaged[i]?" (hipotecada)":""}`:"À venda no banco"}</div>`:""}</div></div>`;
}
const showDeed = i => modal({body:deedHTML(i), dismiss:true, cls:"slim", buttons:[{label:"Fechar", value:true}]});

/* ---------- Imóveis ---------- */
function portfolio(idx, debt){
  const p = G.players[idx], edit = (G.guest ? idx===viewer : loc(p)) && !G.over && !p.bankrupt && (debt || idx===viewer), hopeless = debt && liquid(idx) < debt.need;
  const subT = () => debt ? `${esc(debt.why)}: <b>${money(debt.need)}</b>. Você tem ${money(p.money)}${p.money < debt.need ? ` e faltam <b class="neg">${money(debt.need-p.money)}</b>` : ". Já dá para pagar"}.` : `${money(p.money)} em caixa e patrimônio de ${money(netWorth(idx))}`;
  return modal({title:debt ? (hopeless ? "Não há como pagar" : "Levante dinheiro") : edit ? "Seus imóveis" : `Imóveis de ${esc(p.name)}`, sub:"&nbsp;", dismiss:!debt, cls:"wide",
    buttons:debt ? [{label:"Negociar", value:"trade"}, {label:hopeless?"Declarar falência":"Vender por mim", value:"auto", cls:hopeless?"main":""}, {label:"Pagar", value:"pay", cls:"main", id:"payNow", disabled:true}] : [{label:"Fechar", value:true}],
    onMount:dlg => { const box = dlg.querySelector(".mbody"); if(hopeless) dlg.querySelector("#payNow").remove();
      const draw = () => { dlg.querySelector(".sub").innerHTML = subT(); if(debt && !hopeless) dlg.querySelector("#payNow").disabled = p.money < debt.need;
        const mine = BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx); box.innerHTML = mine.length ? '<div class="plist"></div>' : '<p class="desc">Nenhum imóvel ainda. Compre os que ficarem livres ou negocie com os rivais.</p>'; const list = box.firstChild;
        const key = i => BOARD[i].group ? Object.keys(GROUPS).indexOf(BOARD[i].group) : BOARD[i].type==="rail" ? 20 : 30; mine.sort((a,b) => key(a)-key(b)||a-b);
        mine.forEach(i => { const sq = BOARD[i], n = G.houses[i], r = document.createElement("div"); r.className = "prow"+(G.mortgaged[i]?" mg":""); r.style.setProperty("--g", sq.group?COLORS[sq.group]:sq.type==="rail"?"#33546b":"#1c9aa8");
          r.innerHTML = `<button class="ph" aria-label="Ver escritura de ${esc(sq.name)}"><img src="${World.thumb.land[i]}" alt=""></button><div class="pt"><b>${esc(sq.s||sq.name)}</b><small>${G.mortgaged[i]?"Hipotecada":sq.type==="prop"?`${n?buildName(i,n):"Terreno"}, aluguel ${money(rentFor(i,7))}`:sq.type==="rail"?`Aluguel ${money(rentFor(i,7))}`:"Aluguel pelos dados"}</small>${sq.type==="prop"?`<span class="lv">${[1,2,3,4,5].map(k=>`<i class="${k<=n?"y":""}"></i>`).join("")}</span>`:""}</div><div class="acts"></div>`;
          r.querySelector(".ph").onclick = () => showDeed(i); const acts = r.querySelector(".acts"); const add = (l,f,ok,c="",a="") => { const b = document.createElement("button"); b.className = "btn sm "+c; b.innerHTML = l; b.disabled = !ok; if(a) b.setAttribute("aria-label",a); b.onclick = () => { f(); draw(); }; acts.appendChild(b); };
          if(edit){ if(sq.type==="prop" && !G.mortgaged[i]){ if(!debt) add(`Construir ${money(buildCost(i))}`, () => act("build",idx,i), canBuild(idx,i), "main"); if(n) add(`Vender +${money(GROUPS[sq.group].house/2)}`, () => act("sell",idx,i), canSell(idx,i)); }
            if(G.mortgaged[i]) add(`Quitar ${money(unmortgageCost(i))}`, () => act("unmort",idx,i), p.money >= unmortgageCost(i)); else if(!n) add(`Hipotecar +${money(sq.price/2)}`, () => act("mort",idx,i), canMortgage(idx,i)); }
          list.appendChild(r); }); };
      draw(); redraw = () => { if(dlg.isConnected) draw(); else redraw = null; }; }});
}

/* ============================ TURNOS ============================ */
/* Uma falha isolada não pode travar a partida: registra e passa a vez */
async function safe(f){ try{ await f(); }catch(e){ if(e===CANCEL) throw e; console.error(e); $("auc").hidden = true; $("cardx").hidden = true; } }
async function runGame(g){
  try{
    if(g.duel && !g.drafted){ await duelDraft(); g.drafted = true; }
    while(G===g && !g.over){
      if(!g.players[g.turn].bankrupt){ saveGame(); await safe(playTurn); }
      if(G!==g || g.over) break; let wrapped = false;
      do{ g.turn = (g.turn+1)%g.players.length; if(g.turn===0){ g.round++; wrapped = true; } }while(g.players[g.turn].bankrupt);
      if(wrapped){ g.hist.push(g.players.map((p,i) => p.bankrupt?0:netWorth(i))); if(g.limit && g.round > g.limit){ g.round = g.limit; finish("limit"); break; } World.setTime((g.round-1)/3); await safe(rollEvent); }
    }
  }catch(e){ if(e!==CANCEL) console.error(e); }
}
async function rollAnim(idx, prompt = true){
  const p = G.players[idx]; if(G.duel && prompt && !G.doubles) await duelPower(idx); else if(p.human && prompt) await W(ask(idx,G.doubles ? "Dupla! Você joga de novo." : "Role os dados.",[{label:"Rolar dados",d:1,value:1,cls:"main big primary"}]));
  if(loc(p)) World.focusDice(); snd("dice"); const a = 1+Math.floor(Math.random()*6), b = 1+Math.floor(Math.random()*6);
  await W(World.roll(a,b,() => { snd("land"); buzz(12); })); G.lastRoll = a+b; $("dres").hidden = false; $("dres").innerHTML = `${a} + ${b} = <b>${a+b}</b>`; if(a===b){ snd("doubles"); toast(`${p.name} tirou dupla!`, p.color, 1000); }
  log(`${p.name} rolou ${a} + ${b} = ${a+b}${a===b?" (dupla)":""}.`); await T(p.human?260:380); return {sum:G.duel && !p.jail ? await duelSteps(idx,a,b) : a+b, doubles:a===b};
}
async function moveSteps(idx, steps){
  const p = G.players[idx], ms = steps > 13 ? 85 : 165;
  for(let s=0;s<steps;s++){ p.pos = (p.pos+1)%40; const h = World.hop(idx,p.pos,ms); if(loc(p)) World.followTok(idx); await W(h); snd("step"); if(p.pos===0){ const e = evOf(), v = 200+(e&&e.partida||0); gain(idx,v); snd("start"); World.coins(0,20); floatAt(0,"+"+money(v),"up"); log(`${p.name} passou pela Partida e recebeu ${money(v)}.`,"g"); renderPlayers(); } }
  renderAll();
}
async function moveTo(idx, target){ const n = (target-G.players[idx].pos+40)%40; await moveSteps(idx, n||40); }
async function sendToJail(idx){ const p = G.players[idx]; snd("jail"); buzz(150); toast(`${p.name} foi para a delegacia`, p.color, 1800); log(`${p.name} foi para a delegacia.`,"b"); if(loc(p)) World.focus(10,1.200); p.pos = 10; await W(World.fly(idx,10,p.color)); p.jail = 3; World.shake(); renderAll(); await T(500); }
async function moveAndLand(idx, n){ await moveSteps(idx,n); await landOn(idx); }

async function playTurn(){
  const idx = G.turn, p = cur(); G.doubles = 0; setBanner(p, loc(p) && G.players.filter(loc).length===1 ? "Sua vez" : `Vez de ${p.name}`); World.release(); World.overview(); renderAll();
  if(p.human){ if(loc(p)){ viewer = idx; snd("turn"); buzz(40); } setActions([]); } else { setMsg("Pensando na jogada…"); setActions([]); await T(420); await botTradeStep(idx); if(G.over||p.bankrupt) return; }
  if(p.jail > 0){ const how = await jailChoice(idx); if(G.over||p.bankrupt) return;
    if(how==="roll"){ const r = await rollAnim(idx,false);
      if(r.doubles){ p.jail = 0; log(`${p.name} tirou dados iguais e saiu da delegacia.`,"g"); await moveAndLand(idx,r.sum); }
      else { p.jail--; if(p.jail===0){ log(`${p.name} falhou na terceira tentativa e pagou ${money(50)}.`,"b"); await raise(idx,50,"Fiança"); pay(idx,50,-1); if(!p.bankrupt && !G.over) await moveAndLand(idx,r.sum); } else { setMsg(`Não saiu. ${p.jail===1?"Resta 1 tentativa":`Restam ${p.jail} tentativas`}.`); await T(500); } }
      return finishTurn(idx); } renderAll(); }
  while(true){ const r = await rollAnim(idx); if(r.doubles && ++G.doubles===3){ log("Três duplas seguidas: direto para a delegacia.","b"); await sendToJail(idx); break; }
    await moveAndLand(idx,r.sum); if(G.over||p.bankrupt) return; if(p.jail > 0 || !r.doubles) break; if(p.human){ if(loc(p)) World.overview(); } else { setMsg("Dupla! Joga de novo."); await T(350); } }
  return finishTurn(idx);
}
async function jailChoice(idx){
  const p = G.players[idx], out = t => { p.jail = 0; log(t,"g"); };
  if(p.human){ const o = [{label:"Tentar dupla", d:1, value:"roll", cls:"main primary"}]; if(p.jailFree > 0) o.push({label:"Usar habeas corpus", value:"card"}); o.push({label:`Pagar ${money(50)}`, value:"pay", disabled:liquid(idx)<50});
    const v = await W2(ask(idx,`Você está preso. Tentativa ${4-p.jail} de 3.`,o)); if(v==="pay"){ await raise(idx,50,"Fiança"); if(pay(idx,50,-1)) out(`${p.name} pagou ${money(50)} e saiu da delegacia.`); } if(v==="card"){ p.jailFree--; out(`${p.name} usou o habeas corpus.`); } return v; }
  const v = botJail(idx); if(v==="card"){ p.jailFree--; out(`${p.name} usou o habeas corpus.`); } if(v==="pay"){ pay(idx,50,-1); out(`${p.name} pagou ${money(50)} e saiu da delegacia.`); } return v;
}
async function finishTurn(idx){ if(G.duel && duelCheck()) return;
  const p = G.players[idx]; if(G.over||p.bankrupt) return; if(p.human){ if(loc(p)) World.overview(); await W(ask(idx,"Construa, negocie ou passe a vez.",[{label:"Encerrar turno", value:1, cls:"main big primary"}])); } else { botBuild(idx); await T(320); } if(G.duel) duelCheck();
}
async function landOn(idx){
  if(G.over) return; const p = G.players[idx], i = p.pos, sq = BOARD[i]; World.landFx(idx,p.color); snd("land"); if(loc(p)) World.focus(i,1,!!sq.price); setMsg(`${sq.name}.`);
  if(sq.type==="tax"){ log(`${p.name} caiu em ${sq.name}: ${money(sq.amount)}.`,"b"); await raise(idx,sq.amount,sq.name); if(pay(idx,sq.amount,-1)) G.pot = (G.pot||0)+sq.amount; floatAt(i,"−"+money(sq.amount),"down"); renderAll(); await T(600); return; }
  if(sq.type==="gotojail") return sendToJail(idx); if(sq.type==="chance"||sq.type==="chest") return drawCard(idx,sq.type);
  if(sq.type==="free"){ const v = G.pot||0; if(v > 0){ G.pot = 0; gain(idx,v); snd("win"); World.coins(i,40); floatAt(i,"+"+money(v),"up"); log(`${p.name} levou o Pote do Feriadão: ${money(v)}!`,"g"); toast(`${p.name} levou o pote: ${money(v)}!`,p.color,2200); renderAll(); await T(900); } else log(`${p.name} curtiu o feriadão. O pote está vazio.`); return; }
  if(!sq.price){ await T(200); return; } const owner = G.owners[i];
  if(owner===-1){ if(!p.human) return botMaybeBuy(idx,i); await T(260); const v = await W2(dlg(idx,{k:"buy",i,fb:"bot"})); if(v==="bot") return botMaybeBuy(idx,i); if(v==="buy" && p.money >= sq.price) buy(idx,i); else await auction(i,idx); await T(550); return; }
  if(owner!==idx){ const rent = rentFor(i,G.lastRoll), o = G.players[owner]; if(rent > 0 && G.duel && G.pw[idx].on){ G.pw[idx].on = 0; snd("twistGood"); floatAt(i,"Blindado!","gold stamp"); toast(`${p.name} usou o Escudo e não pagou ${money(rent)}`,p.color,2000); log(`O Escudo de ${p.name} anulou ${money(rent)} de aluguel.`,"g"); renderAll(); await T(900); } else if(rent > 0){ log(`${p.name} pagou ${money(rent)} de aluguel a ${o.name} em ${sq.name}.`,p.human?"b":""); setMsg(`Aluguel de ${money(rent)} para ${o.name}.`); toast(`${p.name} paga ${money(rent)} a ${o.name}`,o.color); await raise(idx,rent,`Aluguel de ${sq.name}`); pay(idx,rent,owner); floatAt(i,"−"+money(rent),"down"); await T(p.human?950:600); } else log(`${p.name} caiu em ${sq.name}, sem aluguel a pagar.`); }
  else { log(`${p.name} visitou a própria ${sq.name}.`); if(p.human) await offerBuild(idx,i); }
}
function buy(idx, i, price){
  price = price==null ? BOARD[i].price : price; const p = G.players[idx], sq = BOARD[i]; gain(idx,-price); G.owners[i] = idx; snd("buy"); log(`${p.name} comprou ${sq.name} por ${money(price)}.`,"s"); toast(`${p.name} comprou ${sq.s||sq.name} por ${money(price)}`,p.color); floatAt(i,"Vendido!","gold stamp"); World.beam(i,p.color);
  if(sq.group && ownsGroup(idx,sq.group)){ groupSquares(sq.group).forEach(j => World.beam(j,p.color)); snd("twistGood"); log(`${p.name} fechou o grupo ${sq.group}!`,"g"); toast(`${p.name} fechou o grupo ${sq.group}!`,p.color,2000); } renderAll();
}
async function offerBuild(idx, i){ if(BOARD[i].type==="prop" && G.houses[i] < 5) await W(dlg(idx,{k:"build",i,fb:0})); }

/* ---------- Cartas ---------- */
const cardHTML = (kind,t) => `<div class="cd ${kind}"><div class="cb">${kind==="chance"?"?":"R$"}</div><div class="cf"><small>${kind==="chance"?"Sorte ou Revés":"Cofre Comunitário"}</small><p>${esc(t)}</p></div></div>`;
async function drawCard(idx, kind){
  const p = G.players[idx], deck = kind==="chance" ? G.chanceDeck : G.chestDeck, card = deck.shift(); deck.push(card); snd("card"); log(`${p.name} tirou uma carta: ${card.t}`);
  ev("C",idx,kind,card.t); if(loc(p)) await modal({cls:"sheet bare", body:cardHTML(kind,card.t)}); else { const c = $("cardx"); c.innerHTML = cardHTML(kind,card.t); c.hidden = false; const w = p.human ? dlg(idx,{k:"card",deck:kind,t:card.t,fb:0}) : 0; await T(1700); c.hidden = true; if(w) await W(w); }
  const toPot = v => { G.pot = (G.pot||0)+v; };
  switch(card.a){
    case "money": if(card.v >= 0){ gain(idx,card.v); snd("coin"); World.coins(p.pos,14); floatAt(p.pos,"+"+money(card.v),"up"); } else { await raise(idx,-card.v,"Carta"); if(pay(idx,-card.v,-1)) toPot(-card.v); floatAt(p.pos,"−"+money(-card.v),"down"); } break;
    case "gamble": { const win = Math.random() < .5; if(p.human) await W(dlg(idx,{k:"info",tag:"Aposta",title:win?"Deu cara: você ganhou!":"Deu coroa: você perdeu",sub:(win?"Receba ":"Pague ")+money(win?card.win:card.lose),fb:0})); log(`${p.name} ${win?"ganhou "+money(card.win):"perdeu "+money(card.lose)} na aposta.`,win?"g":"b"); if(win){ gain(idx,card.win); snd("coin"); } else { await raise(idx,card.lose,"Aposta"); if(pay(idx,card.lose,-1)) toPot(card.lose); } break; }
    case "swap": { const o = G.players.map((x,j)=>j).filter(j => j!==idx && !G.players[j].bankrupt && !G.players[j].jail).sort((a,b) => netWorth(b)-netWorth(a))[0]; if(o==null){ log("Ninguém para trocar de lugar."); break; } const q = G.players[o], a = p.pos, b = q.pos; p.pos = b; q.pos = a; toast(`${p.name} e ${q.name} trocam de lugar`,p.color); await W(Promise.all([World.fly(idx,b,p.color),World.fly(o,a,q.color)])); renderAll(); if(a!==b) await landOn(idx); break; }
    case "freebuild": { const l = BOARD.map((x,j)=>j).filter(j => BOARD[j].type==="prop" && G.owners[j]===idx && !G.mortgaged[j] && ownsGroup(idx,BOARD[j].group) && G.houses[j] < 5 && G.houses[j] <= Math.min(...groupHouses(BOARD[j].group))).sort((a,b) => baseRent(b)-baseRent(a)); if(!l.length){ log("Sem grupo completo, a reforma não se aplica."); break; } const j = l[0]; G.houses[j]++; log(`${p.name} ganhou ${buildName(j,G.houses[j])} em ${BOARD[j].name}!`,"g"); toast(`Obra grátis em ${BOARD[j].s||BOARD[j].name}`,p.color); snd("build"); break; }
    case "losebuild": { const l = BOARD.map((x,j)=>j).filter(j => G.houses[j] > 0 && canSell(idx,j)); if(!l.length){ log("Nenhuma obra para embargar."); break; } G.houses[l[0]]--; log(`Obra embargada: ${p.name} perdeu uma construção em ${BOARD[l[0]].name}.`,"b"); toast(`Obra embargada em ${BOARD[l[0]].s||BOARD[l[0]].name}`,p.color); snd("pay"); break; }
    case "move": await moveTo(idx,card.v); await landOn(idx); break;
    case "steps": { const n = Math.abs(card.v), d = Math.sign(card.v); for(let k=0;k<n;k++){ p.pos = (p.pos+d+40)%40; await W(World.hop(idx,p.pos,190)); snd("step"); } renderAll(); await landOn(idx); break; }
    case "jail": await sendToJail(idx); break;
    case "jailfree": p.jailFree++; break;
    case "repairs": { let t = 0; BOARD.forEach((s,j) => { if(G.owners[j]===idx) t += G.houses[j]===5 ? card.v2 : G.houses[j]*card.v; }); if(t > 0){ await raise(idx,t,"Reparos"); if(pay(idx,t,-1)) toPot(t); } else log(`${p.name} não tem construções para reparar.`); break; }
    case "collectEach": for(let j=0;j<G.players.length;j++) if(j!==idx && !G.players[j].bankrupt && !G.over){ await raise(j,card.v,`Pagamento a ${p.name}`); pay(j,card.v,idx); } break;
    case "payEach": { const o = G.players.map((x,j)=>j).filter(j => j!==idx && !G.players[j].bankrupt); await raise(idx,card.v*o.length,"Carta"); for(const j of o) if(!p.bankrupt) pay(idx,card.v,j); break; }
    case "nearestRail": { const t = [5,15,25,35].find(r => r > p.pos) ?? 5; await moveTo(idx,t); const o = G.owners[t]; if(o >= 0 && o!==idx){ const v = rentFor(t,G.lastRoll)*2; log(`${p.name} pagou o dobro: ${money(v)}.`,"b"); await raise(idx,v,"Aluguel em dobro"); pay(idx,v,o); } else await landOn(idx); break; }
  }
  renderAll(); if(!G.over) await T(450);
}

/* ============================ IA ============================
   Cada posição vira um número (posVal): caixa, imóveis, grupos e o aluguel esperado pela chance real de
   alguém cair em cada casa. Comprar, dar lance e negociar comparam o "antes" com o "depois" dos dois lados. */
const PROB = (() => { const v = new Array(40).fill(0); let p = 0, x = 12345; const d = () => { x = (x*1103515245+12345)&0x7fffffff; return 1+Math.floor(x/0x7fffffff*5.9999); }; for(let k=0;k<60000;k++){ p = (p+d()+d())%40; v[p]++; if(p===30){ p = 10; v[10]++; } } return v.map(n => n/60000); })();
/* Temperamento de cada robô: margem que exige, ousadia com o caixa e fala */
const TRAITS = [{greed:1.300,risk:.8,tag:"Jogo duro"},{greed:.8,risk:1.250,tag:"Cautelosa"},{greed:.6,risk:1,tag:"Negociador"},{greed:1,risk:.7,tag:"Ousada"}];
const trait = idx => TRAITS[Math.max(0,BOT_NAMES.indexOf(G.players[idx].name))%4], lvOf = idx => G.players[idx].lv||G.level;
const HZ = 20;
function posVal(idx, own, cash){
  const foes = G.players.filter((p,i) => i!==idx && !p.bankrupt).length||1; let v = cash, spend = Math.max(0,cash-180); if(cash < 120) v -= (120-cash)*1.200;
  const full = [];
  for(const g in GROUPS){ const gs = GSQ[g], mine = gs.filter(i => own[i]===idx); if(!mine.length) continue; const pr = mine.reduce((t,i) => t+BOARD[i].price*(G.mortgaged[i]?.45:1),0);
    if(mine.length===gs.length){ full.push(g); v += pr*1.350; continue; }
    const rest = gs.filter(i => own[i]!==idx), free = rest.every(i => own[i]===-1), near = rest.length===1; v += pr*(near ? (free?1.300:1.180) : free?1.020:.92);
    mine.forEach(i => { v += G.houses[i]*GROUPS[g].house*.6 + PROB[i]*baseRent(i)*RENT_MULT[G.houses[i]]*foes*HZ*.5; }); }
  // grupos completos: quanto dá para erguer com o caixa que sobra e quanto isso rende
  full.sort((a,b) => GROUPS[a].house-GROUPS[b].house).forEach(g => { const gs = GSQ[g], h = GROUPS[g].house, has = gs.reduce((t,i) => t+G.houses[i],0), add = Math.min(gs.length*5-has,Math.floor(spend/h)); spend -= add*h; const lv = (has+add)/gs.length, lo = Math.floor(lv), fr = lv-lo, m = RENT_MULT[lo]*(1-fr)+RENT_MULT[Math.min(5,lo+1)]*fr; const inc = gs.reduce((t,i) => t+PROB[i]*baseRent(i)*Math.max(2,m),0)*foes*HZ; v += has*h*.5 + inc*.62 - add*h*.35; });
  const r = [5,15,25,35].filter(i => own[i]===idx), u = [12,28].filter(i => own[i]===idx); if(r.length) v += r.reduce((t,i) => t+(G.mortgaged[i]?70:150),0) + r.reduce((t,i) => t+PROB[i],0)*[0,25,50,100,200][r.length]*foes*HZ*.8; if(u.length) v += u.reduce((t,i) => t+(G.mortgaged[i]?55:115),0)+(u.length===2?90:0);
  return v;
}
const GSQ = {}; for(const g in GROUPS) GSQ[g] = groupSquares(g);
const swapOwn = (own, props, to) => { const o = own.slice(); props.forEach(i => { o[i] = to; }); return o; };
/* Quanto o imóvel i vale para idx, somando o prejuízo de deixá-lo com um rival */
function valueIf(idx, i){
  const off = swapOwn(G.owners,[i],-1), cash = Math.max(300,G.players[idx].money), mine = posVal(idx,swapOwn(off,[i],idx),cash)-posVal(idx,off,cash); if(lvOf(idx)==="easy") return Math.min(mine,BOARD[i].price*1.500);
  let block = 0; aliveIdx().forEach(j => { if(j===idx) return; const c = Math.max(300,G.players[j].money); block = Math.max(block, posVal(j,swapOwn(off,[i],j),c)-posVal(j,off,c)-BOARD[i].price*1.350); });
  return mine+Math.min(BOARD[i].price*1.200,block*(lvOf(idx)==="hard"?.4:.22));
}
/* Reserva: o pior aluguel provável nas próximas casas (uma jogada) */
function botReserve(idx){
  const l = lvOf(idx), base = LEVELS[l].reserve; if(l==="easy") return base; const p = G.players[idx]; let worst = 0, exp = 0; for(let d=2;d<=12;d++){ const i = (p.pos+d)%40, o = G.owners[i], w = (6-Math.abs(7-d))/36; if(o >= 0 && o!==idx){ const r = rentFor(i,7); exp += r*w; if(w > .05) worst = Math.max(worst,r); } }
  return Math.round(Math.max(base,Math.min(p.money*.75,exp*1.600+worst*(l==="hard"?.4:.5)))*trait(idx).risk);
}
const EV = {easy:{opp:.12,need:-.02}, normal:{opp:.36,need:.03}, hard:{opp:.5,need:.05}};
/* Como r enxerga uma oferta de f: ganho próprio menos o que ela fortalece o rival */
function evalOffer(r, f, give, get){
  const R = G.players[r], F = G.players[f], c = EV[lvOf(r)], n = aliveIdx().length, after = swapOwn(swapOwn(G.owners,give.props,r),get.props,f), dc = give.cash-get.cash;
  const me = posVal(r,after,R.money+dc)-posVal(r,G.owners,R.money)+(give.card?45:0)-(get.card?45:0), he = posVal(f,after,F.money-dc)-posVal(f,G.owners,F.money);
  const vol = Math.max(60,[...give.props,...get.props].reduce((t,i) => t+BOARD[i].price,0)*.5+Math.abs(dc)*.3), th = vol*c.need*(R.human?1:trait(r).greed)*2, net = me-Math.max(0,he)*(c.opp+(n===2?.4:0)), cash = R.money+dc;
  const shut = g => GSQ[g].every(i => after[i]===f) && !GSQ[g].every(i => G.owners[i]===f), closes = Object.keys(GROUPS).find(shut), mine = Object.keys(GROUPS).find(g => GSQ[g].every(i => after[i]===r) && !GSQ[g].every(i => G.owners[i]===r)), breaks = Object.keys(GROUPS).find(g => GSQ[g].every(i => G.owners[i]===r) && !GSQ[g].every(i => after[i]===r));
  return {ok:net >= th && cash >= 20, net, th, me, he, vol, poor:cash < 20, closes, mine, breaks};
}
/* Menor acréscimo em dinheiro que faria r aceitar (ou -1) */
function cashFor(r, f, give, get){
  const max = Math.floor((G.players[f].money-give.cash)/10)*10, t = c => evalOffer(r,f,{...give,cash:give.cash+c},get).ok; if(max <= 0 || !t(max)) return -1; let a = 0, b = max; while(b-a > 10){ const m = Math.round((a+b)/20)*10; if(t(m)) b = m; else a = m; if(m===a && b-a<=10) break; } return b;
}
/* Contraproposta: testa dinheiro, um imóvel a mais e tirar um item, e fica com a mais leve para f */
function counter(r, f, give, get){
  const opts = [], cost = (g,h) => { const a = swapOwn(swapOwn(G.owners,g.props,r),h.props,f), p = G.players[f]; return posVal(f,a,p.money-g.cash+h.cash)-posVal(f,G.owners,p.money); };
  const c = cashFor(r,f,give,get); if(c > 0) opts.push({give:{...give,cash:give.cash+c}, get, say:`Fecho se você colocar mais ${money(c)}.`});
  BOARD.forEach((s,i) => { if(G.owners[i]!==f || !tradable(i) || give.props.includes(i) || (s.group && GSQ[s.group].every(j => G.owners[j]===f))) return; const g = {...give,props:[...give.props,i]}; if(evalOffer(r,f,g,get).ok) opts.push({give:g, get, say:`Inclua ${sn(i)} e está fechado.`}); else { const k = cashFor(r,f,g,get); if(k > 0 && (c < 0 || k < c*.6)) opts.push({give:{...g,cash:g.cash+k}, get, say:`Quero ${sn(i)} e mais ${money(k)}.`}); } });
  if(get.props.length > 1) get.props.forEach(i => { const h = {...get,props:get.props.filter(x => x!==i)}; if(evalOffer(r,f,give,h).ok) opts.push({give, get:h, say:`Topo, mas ${sn(i)} fica comigo.`}); });
  if(get.cash > 0){ for(let k=get.cash-10;k>=0;k-=10) if(evalOffer(r,f,give,{...get,cash:k}).ok){ opts.push({give, get:{...get,cash:k}, say:k?`Consigo pagar ${money(k)}, não mais.`:"Troco, mas sem pôr dinheiro."}); break; } }
  return opts.filter(o => tradeValid(f,r,o.give,o.get)).map(o => ({...o,v:cost(o.give,o.get)})).sort((a,b) => b.v-a.v)[0]||null;
}
const sn = i => BOARD[i].s||BOARD[i].name;
function reply(r, e){ if(e.ok) return e.mine ? `Fecha o meu grupo ${e.mine}. Negócio fechado!` : e.net > e.th+e.vol*.5 ? "Aceito agora mesmo!" : "Justo. Aceito."; if(e.poor) return "Eu ficaria sem dinheiro para a próxima rodada."; if(e.breaks) return `Você quer desmontar o meu grupo ${e.breaks}. Vai custar caro.`; if(e.closes) return `Isso fecha o seu grupo ${e.closes}. Preciso de bem mais em troca.`; return e.net > e.th-e.vol*.25 ? "Quase lá. Falta um pouco." : "Não vale a pena para mim."; }
/* Procura a melhor troca possível com qualquer rival, inclusive as que fecham grupo para os dois lados */
function findTrade(idx){
  const p = G.players[idx], spare = BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx && tradable(i) && !(BOARD[i].group && GSQ[BOARD[i].group].every(j => G.owners[j]===idx))), res = botReserve(idx)*.5; let best = null; G.nope = G.nope||{};
  for(const o of aliveIdx()){ if(o===idx) continue; const q = G.players[o];
    const want = BOARD.map((s,i)=>i).filter(i => G.owners[i]===o && tradable(i) && (BOARD[i].group ? GSQ[BOARD[i].group].some(j => G.owners[j]===idx) && !GSQ[BOARD[i].group].every(j => G.owners[j]===o) : BOARD[i].type==="rail" && [5,15,25,35].some(j => G.owners[j]===idx)));
    const useful = spare.map(i => ({i,v:posVal(o,swapOwn(G.owners,[i],o),q.money)-posVal(idx,G.owners,p.money)+posVal(idx,swapOwn(G.owners,[i],-1),p.money)})).sort((a,b) => b.v-a.v).slice(0,6).map(x => x.i), sets = [[],...useful.map(i => [i])]; useful.slice(0,4).forEach((a,k) => useful.slice(k+1,4).forEach(b => sets.push([a,b])));
    for(const w of want) for(const s of sets){ if(s.includes(w) || (BOARD[w].group && s.some(i => BOARD[i].group===BOARD[w].group))) continue; const give = {props:s,cash:0,card:false}, get = {props:[w],cash:0,card:false}, key = [o,w,...s].join(); if((G.nope[idx+":"+key]||0) > G.round) continue;
      let e = evalOffer(idx,o,get,give); if(e.net < 25) continue; if(!evalOffer(o,idx,give,get).ok){ const c = cashFor(o,idx,give,get); if(c < 0 || p.money-c < res) continue; give.cash = q.human ? Math.min(Math.floor((p.money-res)/10)*10,Math.ceil(c*1.050/10)*10) : c; e = evalOffer(idx,o,get,give); }
      else { let k = 0; const st = Math.max(10,Math.round(q.money/300)*10); while(k+st <= q.money*.5 && evalOffer(o,idx,give,{...get,cash:k+st}).ok) k += st; if(k >= 20){ get.cash = Math.floor(k*(q.human?.4:.6)/10)*10; e = evalOffer(idx,o,get,give); } }
      const min = Math.max(20,e.th); if(e.net > min && (!best || e.net > best.net)) best = {o,give,get,net:e.net,key}; } }
  return best;
}
async function botTradeStep(idx){
  const l = lvOf(idx); if(G.round < 2) return; G.tradeCd = G.tradeCd||{}; if((G.tradeCd[idx]||0) > G.round || Math.random() > {easy:.2,normal:.65,hard:1}[l]) return;
  const b = findTrade(idx); if(!b) return; const p = G.players[idx], q = G.players[b.o]; G.nope[idx+":"+b.key] = G.round+4; G.tradeCd[idx] = G.round+(l==="hard"?1:2);
  if(q.human){ if((G.offered||{})[b.o]===G.round) return; (G.offered = G.offered||{})[b.o] = G.round; snd("event"); const e = evalOffer(b.o,idx,b.give,b.get); if(await dlg(b.o,{k:"offer",from:idx,give:b.give,get:b.get,warn:e.closes||"",mine:e.mine||"",fb:0})) execTrade(idx,b.o,b.give,b.get); else log(`${q.name} recusou a proposta de ${p.name}.`); }
  else { execTrade(idx,b.o,b.give,b.get); await T(1000); }
}
async function botMaybeBuy(idx, i){
  const p = G.players[idx], sq = BOARD[i], l = lvOf(idx), val = valueIf(idx,i), after = p.money-sq.price, r = botReserve(idx)*.6; let want = p.money >= sq.price && val >= sq.price && (after >= r || (val >= sq.price*1.700 && after >= 20)); if(l==="easy" && Math.random() < .25) want = false;
  if(!want && l==="hard" && val >= sq.price*1.700 && p.money < sq.price && liquid(idx)-60 > sq.price) { cashUp(idx,sq.price); want = p.money >= sq.price; }
  if(want){ buy(idx,i); await T(750); } else { log(`${p.name} não quis ${sq.name}.`); await auction(i,idx); }
}
function botMaxBid(idx, i){ const p = G.players[idx], f = {easy:.7,normal:.92,hard:1}[lvOf(idx)]; return Math.min(valueIf(idx,i)*f*(.94+Math.random()*.1),p.money-botReserve(idx)*.35); }
/* Levanta dinheiro sacrificando primeiro o que rende menos */
function cashUp(idx, need){
  const p = G.players[idx]; for(let k=0;k<80 && p.money < need;k++){ const o = []; BOARD.forEach((s,i) => { if(G.owners[i]!==idx) return; if(canMortgage(idx,i)) o.push({i,m:1,c:(s.group ? PROB[i]*baseRent(i)*(ownsGroup(idx,s.group)?12:1) : 1.200)/s.price}); if(canSell(idx,i)) o.push({i,m:0,c:PROB[i]*baseRent(i)*(RENT_MULT[G.houses[i]]-RENT_MULT[G.houses[i]-1])/(GROUPS[s.group].house/2)}); }); if(!o.length) break;
    o.sort((a,b) => a.c-b.c); const {i,m} = o[0]; if(m){ G.mortgaged[i] = true; gain(idx,BOARD[i].price/2); log(`${p.name} hipotecou ${BOARD[i].name}.`,"b"); } else { G.houses[i]--; gain(idx,GROUPS[BOARD[i].group].house/2); log(`${p.name} vendeu uma construção em ${BOARD[i].name}.`,"b"); } }
}
function botBuild(idx){
  const p = G.players[idx], l = lvOf(idx), res = botReserve(idx)*(l==="hard"?.75:1);
  for(let k=0;k<15;k++){ const o = BOARD.map((s,i)=>i).filter(i => canBuild(idx,i) && (l==="easy" || ownsGroup(idx,BOARD[i].group) || p.money > 1100)); if(!o.length) break;
    const roi = i => { const n = G.houses[i], t = n < 3 && ownsGroup(idx,BOARD[i].group) ? 3 : n+1; return PROB[i]*baseRent(i)*(RENT_MULT[t]-RENT_MULT[n])/((t-n)*buildCost(i)); }; o.sort((a,b) => roi(b)-roi(a)); if(p.money-buildCost(o[0]) < res+30) break; if(evOf() && evOf().cost > 1 && l!=="easy" && p.money < 900) break; buildHouse(idx,o[0]); }
  BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx && G.mortgaged[i]).sort((a,b) => (BOARD[b].group&&ownsGroup(idx,BOARD[b].group)?1:0)-(BOARD[a].group&&ownsGroup(idx,BOARD[a].group)?1:0)).forEach(i => { if(p.money > unmortgageCost(i)+res+120) unmortgage(idx,i); });
}
/* Vale sair da delegacia? Só se há o que comprar ou o tabuleiro não está perigoso */
function botJail(idx){ const p = G.players[idx], free = BOARD.filter((s,i) => s.price && G.owners[i]===-1).length; let ex = 0; for(let d=2;d<=12;d++){ const i = (10+d)%40, o = G.owners[i]; if(o >= 0 && o!==idx) ex += rentFor(i,7)*(6-Math.abs(7-d))/36; } const go = lvOf(idx)==="easy" ? true : free >= 5 || ex < 45; return !go ? "roll" : p.jailFree > 0 ? "card" : p.money > 50+botReserve(idx)*.5 ? "pay" : "roll"; }
/* Leilão ao vivo: todos veem os lances; o painel fica no lugar dos botões */
function renderAuc(next){
  const a = G.au, box = $("auc"); if(!a){ if(!box.hidden){ box.hidden = true; $("dock").classList.remove("inauc"); insets(); } return; } const sq = BOARD[a.i], lead = G.players[a.lead]; if(box.hidden) World.focus(a.i,1.150,true); box.hidden = false; $("dock").classList.add("inauc");
  box.innerHTML = `<div class="ah" style="--g:${gcol(a.i)}"><img src="${World.thumb.land[a.i]}" alt=""><div><small>Leilão, vale ${money(sq.price)}</small><b>${esc(sn(a.i))}</b></div><div class="bid"><small>${lead?esc(lead.name):"Sem lances"}</small><b>${money(+a.bid||0)}</b></div></div><div class="ap">${G.players.map((q,j) => q.bankrupt?"":`<span class="${j===a.lead?"ld":""} ${a.act.includes(j)?"":"out"} ${j===a.turn?"tn":""}" style="--c:${q.color}"><i class="av">${face(q)}</i>${esc(clip(a.talk[j]||"",12))||"&nbsp;"}</span>`).join("")}</div><div class="ab"></div>`; insets(); if(!next) return;
  return new Promise(res => [[0,"Sair"],[next],[next+50],[next+100]].forEach(([v,t]) => { const e = document.createElement("button"); e.className = "btn "+(v?"main":""); e.textContent = t||money(v); e.disabled = v > G.players[viewer].money; e.onclick = () => { box.querySelector(".ab").innerHTML = ""; res(v); }; box.querySelector(".ab").appendChild(e); }));
}
async function auction(i, starter){
  const sq = BOARD[i], n = G.players.length, order = []; for(let k=1;k<=n;k++){ const j = (starter+k)%n; if(!G.players[j].bankrupt) order.push(j); } const max = {}, a = G.au = {i,bid:0,lead:-1,act:order.slice(),talk:{},turn:-1}; order.forEach(j => { max[j] = botMaxBid(j,i); });
  log(`Leilão de ${sq.name}!`,"s"); snd("gavel"); World.release(); const show = t => { a.turn = t; renderAuc(); touch(); }; show(-1); await T(500);
  try{ for(let r=0;r<90 && a.act.length;r++){ if(a.lead >= 0 && a.act.length===1) break;
      for(const j of order){ if(!a.act.includes(j) || j===a.lead) continue; if(a.lead >= 0 && a.act.length===1) break; const p = G.players[j], step = a.bid<100?10:a.bid<300?20:50, next = a.bid===0?10:a.bid+step, okv = v => v===0 || ([next,next+50,next+100].includes(v) && v <= p.money); let v = 0; show(j);
        if(p.human){ snd("turn"); if(!p.remote){ viewer = j; v = await W2(renderAuc(next)); } else { v = await W2(prompt(j,{k:"bid",i,next,fb:-1},okv)); if(v===-1) v = next <= max[j] ? next : 0; } if(!okv(v)) v = 0; }
        else { await T(430); if(next <= max[j] && next <= p.money) v = max[j]-next > 160 && Math.random() < .35 ? next+50 : next; }
        if(v){ a.bid = v; a.lead = j; a.talk[j] = money(v); log(`${p.name} deu um lance de ${money(v)}.`); snd("bid"); buzz(15); } else { a.act = a.act.filter(x => x!==j); a.talk[j] = "Saiu"; } show(-1); } }
    if(a.lead >= 0){ snd("gavel"); a.talk[a.lead] = "Levou!"; show(-1); await T(800); } }
  finally{ if(G && G.au===a) G.au = null; if(G) renderAuc(); }
  if(a.lead >= 0) buy(a.lead,i,a.bid); else { log(`Leilão sem lances. ${sq.name} continua com o banco.`); toast("Leilão sem lances","#33546b"); } await T(650);
}
async function W2(p){ const g = G, v = await p; if(G!==g) throw CANCEL; return v; }

const tradable = i => G.owners[i] >= 0 && (!BOARD[i].group || groupHouses(BOARD[i].group).every(h => h===0));
const emptySide = () => ({props:[], cash:0, card:false});
function tradeValid(f, r, give, get){ // give: de f para r · get: de r para f
  const pf = G.players[f], pr = G.players[r];
  if(pf.bankrupt || pr.bankrupt) return false;
  if(!give.props.every(i => G.owners[i] === f && tradable(i))) return false;
  if(!get.props.every(i => G.owners[i] === r && tradable(i))) return false;
  if(give.cash > pf.money || get.cash > pr.money) return false;
  if((give.card && pf.jailFree < 1) || (get.card && pr.jailFree < 1)) return false;
  return give.props.length + get.props.length + give.cash + get.cash + (give.card?1:0) + (get.card?1:0) > 0;
}
const sideText = s => { const a = s.props.map(i => BOARD[i].s||BOARD[i].name); if(s.cash) a.push(money(s.cash)); if(s.card) a.push("habeas corpus"); return a.length ? a.join(", ") : "nada"; };
function execTrade(f, r, give, get){
  if(!tradeValid(f,r,give,get)) return false; G.deals = (G.deals||0)+1; give.props.forEach(i => G.owners[i] = r); get.props.forEach(i => G.owners[i] = f); gain(f,get.cash-give.cash); gain(r,give.cash-get.cash); const A = G.players[f], B = G.players[r];
  if(give.card){ A.jailFree--; B.jailFree++; } if(get.card){ B.jailFree--; A.jailFree++; } log(`Negócio fechado: ${A.name} dá ${sideText(give)}; ${B.name} dá ${sideText(get)}.`,"s"); toast(`${A.name} e ${B.name} fecharam negócio`,A.color,2000); snd("trade"); give.props.forEach(i => World.beam(i,B.color)); get.props.forEach(i => World.beam(i,A.color)); if(give.cash) World.transfer(f,r); if(get.cash) World.transfer(r,f); renderAll(); return true;
}
const gcol = i => BOARD[i].group ? COLORS[BOARD[i].group] : BOARD[i].type==="rail" ? "#33546b" : "#1c9aa8";
const itemList = s => { const a = s.props.map(i => `<div class="ti" style="--g:${gcol(i)}"><img src="${World.thumb.land[i]}" alt=""><b>${esc(BOARD[i].s||BOARD[i].name)}</b></div>`); if(s.cash) a.push(`<div class="ti cash"><b>${money(s.cash)}</b></div>`); if(s.card) a.push('<div class="ti cash"><b>Habeas corpus</b></div>'); return a.join("") || '<p class="desc">Nada</p>'; };
const twoCols = (a,x,b,y) => `<div class="tcols"><div class="tcol"><h4>${a}</h4>${itemList(x)}</div><div class="tcol"><h4>${b}</h4>${itemList(y)}</div></div>`;
/* Proposta que chega à mesa: robô avalia, pessoa decide no aparelho dela */
async function propose(f, to, give, get){
  const A = G.players[f], q = G.players[to]; if(!A || !q || !tradeValid(f,to,give,get)){ toast("Essa troca não vale mais","#33546b"); return false; }
  if(q.human){ if(q.pend) { toast(`${q.name} já está avaliando uma proposta`,"#33546b"); return false; } q.pend = true; const e = evalOffer(to,f,give,get); let v = 0; try{ v = await dlg(to,{k:"offer",from:f,give,get,warn:e.closes||"",mine:e.mine||"",fb:0}); } finally{ q.pend = false; } if(v===1 && execTrade(f,to,give,get)) return true; toast(`${q.name} recusou a proposta de ${A.name}`,q.color,1800); log(`${q.name} recusou a proposta de ${A.name}.`); return false; }
  const e = evalOffer(to,f,give,get); if(e.ok && execTrade(f,to,give,get)) return true; toast(`${q.name}: ${reply(to,e)}`,q.color,2200); return false;
}
/* Mesa de negociação: conversa com o rival, pergunta de preço, contrapropostas e paciência limitada */
async function openTrade(pre){
  if(!G || G.over) return; const me = viewer, A = G.players[me]; if(!A || A.bankrupt) return; const rivals = G.players.map((p,i)=>i).filter(i => i!==me && !G.players[i].bankrupt); if(!rivals.length) return; pre = pre && rivals.includes(pre.to) ? pre : null;
  const cp = s => ({props:s.props.slice(),cash:s.cash,card:s.card}); let to = pre ? pre.to : rivals[0], give = pre ? cp(pre.give) : emptySide(), get = pre ? cp(pre.get) : emptySide(), el, talk = "", offer = null, shut; const heat = G.heat = G.heat && G.heat.r===G.round ? G.heat : {r:G.round};
  const bot = () => { const q = G.players[to]; return !q.human && (!q.remote || q.away); }, hi = () => { const q = G.players[to]; if(!bot()) return `${q.name} recebe a proposta e decide.`; const w = BOARD.map((s,i)=>i).filter(i => G.owners[i]===me && tradable(i) && BOARD[i].group && GSQ[BOARD[i].group].filter(j => G.owners[j]===to).length===GSQ[BOARD[i].group].length-1)[0]; return w!=null ? `Tenho interesse em ${sn(w)}. O que você quer?` : "Escolha o que interessa e me diga o que oferece."; };
  const refresh = () => { const ok = tradeValid(me,to,give,get), m = el.querySelector(".mood"), q = G.players[to]; el.querySelector("#propose").disabled = !ok; el.querySelector("#price").hidden = !bot(); el.querySelector("#price").disabled = !get.props.length; el.querySelectorAll("[data-out]").forEach(o => { o.textContent = money((o.dataset.out==="give"?give:get).cash); }); el.querySelectorAll("input[type=range]").forEach(x => { x.value = (x.dataset.k==="give"?give:get).cash; }); el.querySelectorAll(".tp").forEach(b => b.setAttribute("aria-pressed",(b.dataset.k==="give"?give:get).props.includes(+b.dataset.i)));
    const e = ok ? evalOffer(to,me,give,get) : null, mine = ok ? evalOffer(me,to,get,give) : null; el.querySelector(".say").textContent = talk||hi(); const co = el.querySelector("#take"); co.hidden = !offer; m.hidden = !ok || !bot(); if(ok){ const pc = e.ok ? 100 : Math.max(6,Math.min(92,92+(e.net-e.th)/e.vol*70)); m.className = "mood "+(e.ok?"yes":""); m.innerHTML = `<i style="width:${pc}%"></i><span>${e.ok?"Aceitaria":pc > 70?"Quase lá":pc > 35?"Longe de aceitar":"Sem chance"}</span>`; }
    const w = el.querySelector("#warn"), t = !ok ? "" : e.closes ? `Você fecha o grupo ${e.closes}!` : mine.closes ? `Cuidado: ${q.name} fecha o grupo ${mine.closes}.` : mine.me < -mine.vol*.5 ? "Cuidado: você perde valor nesta troca." : ""; w.textContent = t; w.hidden = !t; w.classList.toggle("good",ok && !!e.closes); };
  const change = () => { talk = ""; offer = null; refresh(); };
  const render = () => { const col = (t,idx,k) => { const p = G.players[idx], l = BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx).sort((a,b) => tradable(b)-tradable(a)||a-b); return `<div class="tcol"><h4>${t}</h4><div class="tgrid">${l.map(i => `<button class="tp" data-k="${k}" data-i="${i}" style="--g:${gcol(i)}" ${tradable(i)?"":'disabled title="O grupo tem construções"'}><img src="${World.thumb.land[i]}" alt=""><b>${esc(sn(i))}</b></button>`).join("")||'<p class="desc">Sem imóveis</p>'}</div><label class="tc"><span>Dinheiro <b data-out="${k}">R$ 0</b></span><input type="range" min="0" max="${Math.floor(Math.max(0,p.money)/10)*10}" step="10" data-k="${k}"></label>${p.jailFree?`<label class="ck"><input type="checkbox" data-k="${k}" ${(k==="give"?give:get).card?"checked":""}> Habeas corpus</label>`:""}</div>`; };
    el.querySelector(".mbody").innerHTML = `<div class="who">${rivals.map(i => `<button class="wp ${i===to?"on":""}" data-to="${i}" style="--c:${G.players[i].color}"><span class="av">${face(G.players[i])}</span>${esc(G.players[i].name)}<small>${G.players[i].human?"Pessoa":trait(i).tag}</small></button>`).join("")}</div><div class="talk" style="--c:${G.players[to].color}"><p class="say" role="status"></p><button class="btn sm main" id="take" hidden>Aceitar contraproposta</button></div><div class="mood"></div><p class="tip" id="warn" hidden></p><div class="tcols">${col("Você oferece",me,"give")}${col(esc(G.players[to].name)+" entrega",to,"get")}</div>`;
    el.querySelectorAll("[data-to]").forEach(b => b.onclick = () => { to = +b.dataset.to; give = emptySide(); get = emptySide(); talk = ""; offer = null; render(); }); const sd = e => e.dataset.k==="give" ? give : get; el.querySelectorAll(".tp").forEach(b => b.onclick = () => { const x = sd(b), i = +b.dataset.i; x.props = x.props.includes(i) ? x.props.filter(y => y!==i) : [...x.props,i]; change(); });
    el.querySelectorAll("input[type=range]").forEach(x => x.oninput = () => { sd(x).cash = +x.value; change(); }); el.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = () => { sd(c).card = c.checked; change(); }); el.querySelector("#take").onclick = () => { if(!offer) return; give = cp(offer.give); get = cp(offer.get); offer = null; go(); }; refresh(); };
  const go = () => { if(!tradeValid(me,to,give,get)) return; const q = G.players[to]; if(bot()){ const e = evalOffer(to,me,give,get); if(!e.ok){ heat[to] = (heat[to]||0)+1; if(heat[to] > 5){ talk = "Chega por agora. Volte na próxima rodada."; offer = null; } else { offer = counter(to,me,give,get); talk = reply(to,e)+(offer?" "+offer.say:""); } snd("pay"); return refresh(); } if(heat[to] > 5){ talk = "Chega por agora. Volte na próxima rodada."; return refresh(); } }
    shut("sent"); if(G.guest){ send("trade",{to,give,get}); if(!bot()) toast(`Proposta enviada a ${q.name}`,q.color); } else propose(me,to,give,get); };
  const price = () => { offer = counter(to,me,give,get); if(evalOffer(to,me,give,get).ok) talk = "Do jeito que está eu já aceito."; else if(offer) talk = offer.say; else { const e = evalOffer(to,me,give,get); talk = e.breaks ? "Meu grupo completo não está à venda." : "Você não tem nada que me convença agora."; } refresh(); };
  await modal({title:"Negociar",dismiss:true,cls:"wide trade",buttons:[{label:"Fechar",value:false},{label:"Quanto você quer?",id:"price",fn:price},{label:"Propor",cls:"main",id:"propose",fn:go}],onMount:(d,c) => { el = d; shut = c; render(); }});
}

/* ---------- Eventos e reviravoltas ---------- */
const evOf = () => EVENTS.find(e => G && G.event && e.id===G.event.id);
const evMult = i => { const e = evOf(); return e && e.mult ? e.mult(i) : 1; };
const aliveIdx = () => G.players.map((p,i)=>i).filter(i => !G.players[i].bankrupt);
const flashSq = i => World.beam(i,"#ff5a3c");
const nm = idx => G.players[idx].name, byWorth = () => aliveIdx().sort((a,b) => netWorth(b)-netWorth(a));
const TWISTS = [
  {run(){ const idx = pick(aliveIdx()), v = pick([300,500,800,1000]); gain(idx, v);
    return {title:"Loteria!", text:`${nm(idx)} acertou a quina e ganhou ${money(v)}!`, who:[idx]}; }},
  {run(){ const idx = byWorth()[0], v = pick([300,400,500]); if(pay(idx, v, -1)) G.pot = (G.pot || 0) + v;
    return {title:"Operação da Polícia Federal", text:`${nm(idx)}, o mais rico da mesa, pagou ${money(v)} de multa. O valor vai para o Pote do Feriadão.`, who:[idx], bad:true}; }},
  {run(){ const who = aliveIdx(); who.forEach(idx => { const l = Math.round(G.players[idx].money * .15 / 10) * 10; if(l > 0) gain(idx, -l); });
    return {title:"Crash na Bolsa", text:"Todo mundo perdeu 15% do dinheiro em caixa.", who, bad:true}; }},
  {run(){ const owned = BOARD.map((x,i)=>i).filter(i => G.owners[i] >= 0 && BOARD[i].price); if(!owned.length) return null;
    const i = pick(owned), o = G.owners[i]; gain(o, 350); floatAt(i, "+R$ 350", "up");
    return {title:"Petróleo no terreno!", text:`Acharam petróleo em ${BOARD[i].name}. ${nm(o)} ganhou ${money(350)}!`, who:[o]}; }},
  {run(){ const b = BOARD.map((x,i)=>i).filter(i => G.houses[i] > 0); if(!b.length) return null;
    const i = pick(b), o = G.owners[i]; G.houses[i] = 0; floatAt(i, "", "down"); flashSq(i);
    return {title:"Incêndio!", text:`Um incêndio destruiu todas as construções de ${BOARD[i].name}, de ${nm(o)}.`, who:[o], bad:true}; }},
  {run(){ const c = BOARD.map((x,i)=>i).filter(i => G.owners[i] >= 0 && BOARD[i].price && G.houses[i] === 0 && !G.mortgaged[i]); if(!c.length) return null;
    const i = pick(c), o = G.owners[i], v = BOARD[i].price / 2; G.owners[i] = -1; gain(o, v); floatAt(i, "Desapropriada", "down");
    return {title:"Desapropriação!", text:`O governo desapropriou ${BOARD[i].name}. ${nm(o)} recebeu ${money(v)} de indenização e o terreno voltou ao banco.`, who:[o], bad:true}; }},
  {run(){ const who = aliveIdx(); who.forEach(idx => gain(idx, Math.round(netWorth(idx) * .04 / 10) * 10));
    return {title:"Boom imobiliário", text:"Os imóveis valorizaram: cada jogador ganhou 4% do patrimônio.", who}; }},
  {run(){ const w = byWorth(); if(w.length < 3) return null; const top = w[0], tax = Math.round(netWorth(top) * .1 / 10) * 10, others = w.slice(1);
    const share = Math.floor(tax / others.length / 10) * 10; if(share <= 0) return null; others.forEach(o => pay(top, share, o));
    return {title:"Imposto sobre grandes fortunas", text:`${nm(top)} pagou ${money(share)} a cada rival.`, who:[top, ...others], bad:true}; }},
  {run(){ const w = aliveIdx().sort((a,b) => G.players[a].money - G.players[b].money), idx = w[0]; gain(idx, 600);
    return {title:"Herança de um tio distante", text:`${nm(idx)}, o mais apertado de caixa, recebeu ${money(600)}!`, who:[idx]}; }},
  {run(){ const w = aliveIdx().filter(i => !G.players[i].jail); if(w.length < 2) return null;
    const [a,b] = shuffle(w), A = G.players[a], B = G.players[b]; [A.pos, B.pos] = [B.pos, A.pos];
    return {title:"Troca de lugares!", text:`${nm(a)} e ${nm(b)} trocaram de posição no tabuleiro.`, who:[a,b]}; }}
];
async function rollEvent(){
  const prev = G.event && G.event.id; G.event = Math.random() < .7 ? {id:pick(EVENTS.filter(e => e.id!==prev)).id} : null; const e = evOf(); renderAll(); insets(); if(e){ snd("event"); toast(`${e.title}: ${e.text}`,"#0b6477",2400); log(`Evento: ${e.title}. ${e.text}`,"s"); }
  if(G.round >= 2 && Math.random() < .4) for(const t of shuffle([...TWISTS])){ const r = t.run(); if(!r) continue; renderAll(); log(`${r.title}: ${r.text}`,r.bad?"b":"g"); snd(r.bad?"twistBad":"twistGood"); if(r.bad) World.shake(); const hs = G.over ? [] : r.who.filter(i => G.players[i].human); hs.filter(i => G.players[i].remote).forEach(i => dlg(i,{k:"info",tag:"Plantão",title:r.title,sub:r.text,fb:0})); if(hs.some(i => !G.players[i].remote)) await showSpec(viewer,{k:"info",tag:"Plantão",title:r.title,sub:r.text}); else toast(r.text,r.bad?"#c0392b":"#1f9d57",2600); break; }
  checkEnd();
}

/* ============================ DUELO 1x1 ============================
   Partida curta para dois: escolha inicial de imóveis, movimento com decisão e três golpes de uso único. */
const DUEL = {cash:1200, limit:12, goal:3};
const GOLPES = {
  olho:{n:"Olho Clínico", d:"Compre qualquer imóvel livre do tabuleiro pelo preço normal."},
  tomada:{n:"Tomada Hostil", d:"Leve um imóvel sem obras do rival pagando o dobro do preço a ele."},
  escudo:{n:"Escudo", d:"O próximo aluguel que você pagaria sai de graça."}
};
const rival = idx => 1-idx;
const fullGroups = idx => Object.keys(GROUPS).filter(g => ownsGroup(idx,g));
function duelCheck(){ if(G.over) return true; const w = [G.turn,rival(G.turn)].find(i => fullGroups(i).length >= DUEL.goal); if(w==null) return false; G.win = w; finish("dominio"); return true; }
function duelStart(o){ const two = [S.slots[0],S.slots[1]], a = {type:"human",name:o.n1||two[0].name||"Você",piece:two[0].piece}, b = {type:o.foe,name:o.foe==="bot"?"Lúcia":(o.n2||"Jogador 2"),piece:two[1].piece}; if(NET.role) leaveOnline(); newGame([a,b],"",{duel:true,cash:DUEL.cash,limit:DUEL.limit,level:o.level}); }
function openDuel(){
  const D = Object.assign({foe:"bot",level:"normal",n1:S.slots[0].name,n2:"Jogador 2"},(() => { try{ return JSON.parse(lsGet("magnata.duel")||"{}"); }catch(e){ return {}; } })());
  const seg = (k,o) => `<div class="seg" role="group">${o.map(([v,l]) => `<button data-s="${k}" data-v="${v}" aria-pressed="${D[k]===v}">${l}</button>`).join("")}</div>`; let el;
  const draw = () => { const box = el.querySelector(".mbody"), pc = [S.slots[0].piece,S.slots[1].piece];
    box.innerHTML = `<div class="vs"><div style="--c:${PCOLORS[0]}"><img src="${World.thumb.piece[pc[0]]}" alt=""><input id="d1" maxlength="12" aria-label="Seu nome" value="${esc(D.n1)}" autocomplete="off"></div><b>x</b><div style="--c:${PCOLORS[1]}"><img src="${World.thumb.piece[pc[1]]}" alt=""><input id="d2" maxlength="12" aria-label="Nome do rival" value="${D.foe==="bot"?"Lúcia":esc(D.n2)}" ${D.foe==="bot"?"disabled":""} autocomplete="off"></div></div>
      <div class="opts"><div><h4>Rival</h4>${seg("foe",[["bot","Robô"],["human","Pessoa aqui"]])}</div>${D.foe==="bot"?`<div><h4>Dificuldade</h4>${seg("level",Object.entries(LEVELS).map(([k,v]) => [k,v.label]))}</div>`:""}</div>
      <p class="tip">12 rodadas. Vence quem completar 3 grupos de cor, falir o rival ou terminar mais rico.</p><div class="golpes">${Object.values(GOLPES).map(g => `<p><b>${g.n}</b> ${g.d}</p>`).join("")}</div>`;
    box.querySelector("#d1").oninput = e => { D.n1 = e.target.value; }; box.querySelector("#d2").oninput = e => { D.n2 = e.target.value; };
    box.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { D[b.dataset.s] = b.dataset.v; draw(); }); };
  modal({title:"Duelo 1x1",dismiss:true,cls:"wide",buttons:[{label:"Voltar",value:false},{label:"Começar duelo",value:"go",cls:"main"}],onMount:d => { el = d; draw(); }}).then(v => { if(v!=="go") return; lsSet("magnata.duel",JSON.stringify(D)); duelStart(D); });
}
const mini = (i,extra="") => { const sq = BOARD[i], gs = sq.group?groupSquares(sq.group):[], c = sq.group?COLORS[sq.group]:sq.type==="rail"?"#33546b":"#1c9aa8"; return `<button class="mini" data-i="${i}" style="--g:${c};--f:${LIGHT.has(sq.group)?"#12313d":"#fff"}"><img src="${World.thumb.land[i]||""}" alt=""><b>${esc(sq.s||sq.name)}</b><small>${money(sq.price)}${gs.length?` · grupo de ${gs.length}`:""}</small>${extra}</button>`; };
/* Cada rodada abre três imóveis: um escolhe, o outro fica com um dos dois que sobraram */
async function duelDraft(){
  const deck = shuffle(BOARD.map((s,i) => i).filter(i => BOARD[i].type==="prop"));
  toast("Escolha inicial: três imóveis por rodada","#0b6477",2200);
  for(let k=0;k<3;k++){ const open = deck.splice(0,3);
    for(const idx of k%2 ? [1,0] : [0,1]){ const p = G.players[idx]; let i;
      if(loc(p)){ viewer = idx; i = await W2(modal({title:`${esc(p.name)}, escolha um imóvel`,sub:`Rodada ${k+1} de 3. O que você deixar fica para o rival.`,cls:"wide",body:`<div class="minis">${open.map(j => mini(j,groupSquares(BOARD[j].group).some(x => G.owners[x]===idx)?'<em>Seu grupo</em>':"")).join("")}</div>`,buttons:[],onMount:(d,close) => d.querySelectorAll(".mini").forEach(b => b.onclick = () => close(+b.dataset.i))})); }
      else { i = open.slice().sort((a,b) => valueIf(idx,b)-valueIf(idx,a))[0]; await T(300); }
      open.splice(open.indexOf(i),1); G.owners[i] = idx; snd("buy"); World.beam(i,p.color); log(`${p.name} começou com ${BOARD[i].name}.`,"s"); toast(`${p.name} ficou com ${BOARD[i].s||BOARD[i].name}`,p.color); renderAll(); await T(650); } }
  viewer = Math.max(0,G.players.findIndex(loc)); renderAll();
}
/* Onde cada dado leva: o jogador escolhe entre A, B e a soma */
function stepValue(idx, n){ const p = G.players[idx], i = (p.pos+n)%40, sq = BOARD[i], o = G.owners[i]; let v = p.pos+n >= 40 ? 200 : 0;
  if(sq.type==="tax") v -= sq.amount; else if(sq.type==="gotojail") v -= 160; else if(sq.type==="free") v += G.pot||0; else if(sq.price){ if(o===-1) v += p.money >= sq.price ? Math.max(10,valueIf(idx,i)-sq.price*.8) : -20; else if(o!==idx) v -= G.pw[idx].on ? 0 : rentFor(i,G.lastRoll)*1.2; else v += 15; } return v; }
async function duelSteps(idx, a, b){
  const p = G.players[idx], o = [...new Set([a,b,a+b])];
  if(!p.human){ const n = o.sort((x,y) => stepValue(idx,y)-stepValue(idx,x))[lvOf(idx)==="easy" && Math.random() < .4 ? o.length-1 : 0]; if(n!==a+b) log(`${p.name} preferiu andar ${n}.`); return n; }
  const info = n => { const i = (p.pos+n)%40, sq = BOARD[i], w = G.owners[i]; return sq.price ? w===-1 ? money(sq.price) : w===idx ? "seu" : G.mortgaged[i] ? "hipotecado" : "−"+money(rentFor(i,G.lastRoll)) : sq.type==="tax" ? "−"+money(sq.amount) : ""; };
  o.forEach(n => World.beam((p.pos+n)%40,p.color)); setMsg("Ande um dado, o outro ou a soma.");
  return W2(new Promise(res => { setActions(o.map(n => { const i = (p.pos+n)%40, sq = BOARD[i], bad = info(n)[0]==="−"; return {cls:"step"+(n===a+b?" primary":""),label:`<em>${n}</em><span>${esc(sq.s||sq.name)}<small class="${bad?"neg":""}">${info(n)}</small></span>`,fn:() => { setActions([]); res(n); }}; })); }));
}
const golpeTargets = (idx,k) => BOARD.map((s,i) => i).filter(i => BOARD[i].price && (k==="olho" ? G.owners[i]===-1 && G.players[idx].money >= BOARD[i].price : G.owners[i]===rival(idx) && !G.houses[i] && G.players[idx].money >= BOARD[i].price*2));
async function golpe(idx, k, i){
  const p = G.players[idx], pw = G.pw[idx]; pw[k]--; pw.used = G.round; buzz(80);
  if(k==="escudo"){ pw.on = 1; snd("twistGood"); toast(`${p.name} ergueu o Escudo`,p.color,1800); log(`${p.name} usou Escudo.`,"s"); }
  else if(k==="olho"){ toast(`Olho Clínico de ${p.name}!`,p.color,1500); World.focus(i,1,true); buy(idx,i); }
  else { const v = BOARD[i].price*2, was = G.mortgaged[i]; toast(`Tomada Hostil de ${p.name}!`,p.color,1800); World.focus(i,1,true); World.shake(.35); gain(rival(idx),v); World.transfer(idx,rival(idx),16); buy(idx,i,v); if(was) G.mortgaged[i] = true; }
  renderAll(); await T(1100);
}
async function duelPower(idx){
  const p = G.players[idx], pw = G.pw[idx];
  if(!p.human){ if(pw.used===G.round || lvOf(idx)==="easy" && Math.random() < .6) return; const near = i => { const s = BOARD[i]; return s.group && groupSquares(s.group).every(j => j===i || G.owners[j]===idx); };
    const t1 = pw.tomada ? golpeTargets(idx,"tomada").filter(i => near(i) && p.money-BOARD[i].price*2 > 60)[0] : null, t2 = pw.olho ? golpeTargets(idx,"olho").filter(i => near(i) && p.money-BOARD[i].price > 60)[0] : null;
    if(t2!=null) return golpe(idx,"olho",t2); if(t1!=null) return golpe(idx,"tomada",t1);
    if(pw.escudo && !pw.on){ let w = 0; for(let d=1;d<=12;d++){ const i = (p.pos+d)%40; if(G.owners[i]===rival(idx)) w = Math.max(w,rentFor(i,7)); } if(w > Math.max(120,p.money*.3)) return golpe(idx,"escudo"); } return; }
  while(true){ const n = pw.used===G.round ? 0 : pw.olho+pw.tomada+pw.escudo;
    const v = await W2(ask(idx,`${pw.on?"Escudo ativo. ":""}Seus grupos: ${fullGroups(idx).length} de ${DUEL.goal}.`,[{label:n?`Golpes (${n})`:"Sem golpe agora",value:2,cls:"big",disabled:!n},{label:"Rolar dados",d:1,value:1,cls:"main big primary"}])); if(v===1) return;
    const k = await W2(modal({title:"Golpes",sub:"Cada um vale uma vez por partida. Só um por rodada.",dismiss:true,cls:"wide",body:`<div class="golpes pickg">${Object.entries(GOLPES).map(([k,g]) => `<button data-k="${k}" ${pw[k] && (k==="escudo" || golpeTargets(idx,k).length)?"":"disabled"}><b>${g.n}</b> ${pw[k]?g.d:"Já usado."}</button>`).join("")}</div>`,buttons:[{label:"Voltar",value:0}],onMount:(d,close) => d.querySelectorAll("[data-k]").forEach(b => b.onclick = () => close(b.dataset.k))}));
    if(!k) continue; if(k==="escudo"){ await golpe(idx,k); continue; }
    const mine = i => BOARD[i].group && groupSquares(BOARD[i].group).filter(j => G.owners[j]===idx).length, l = golpeTargets(idx,k).sort((a,b) => mine(b)-mine(a)||a-b);
    const i = await W2(modal({title:GOLPES[k].n,sub:k==="olho"?"Qual imóvel livre você quer?":`Qual imóvel de ${esc(G.players[rival(idx)].name)} você toma? Custa o dobro.`,dismiss:true,cls:"wide",body:`<div class="minis">${l.map(j => mini(j,mine(j)?`<em>Você tem ${mine(j)} do grupo</em>`:"")).join("")}</div>`,buttons:[{label:"Voltar",value:-1}],onMount:(d,close) => d.querySelectorAll(".mini").forEach(b => b.onclick = () => close(+b.dataset.i))}));
    if(typeof i==="number" && i >= 0) await golpe(idx,k,i); }
}

/* ============================ ONLINE ============================
   Quem cria a mesa roda a partida. O estado inteiro e os últimos acontecimentos viajam na presença da sala
   (até 4 KB), então quem chega ou volta recebe tudo. Os outros aparelhos só mostram e respondem perguntas. */
const EMOTES = ["Boa!","Que azar!","Negocia comigo?","Tô quebrado!","Vou te falir!","Hahaha!"];
const clip = (s,n) => String(s==null?"":s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g,"").slice(0,n);
const NET = {room:null, role:"", gid:"", ring:[], n:0, q:[], qid:Date.now(), seats:[], cmd:Date.now(), cmds:[], res:{}, seen:{}, last:0, queue:[], st:null, busy:false, done:new Set(), hostPeer:"", bubbles:{}, watch:null};
const PID = (() => { let v = lsGet("magnata.pid"); if(!/^[a-z0-9]{8,16}$/.test(v||"")){ v = Math.random().toString(36).slice(2,12).padEnd(10,"x"); lsSet("magnata.pid",v); } return v; })();
const bytes = o => new TextEncoder().encode(JSON.stringify(o)).length, isHost = () => NET.role==="host", isGuest = () => NET.role==="guest";
let netP = null;
const IN_CLAUDE = !!(window.claude && window.claude.use);
function netClose(){ if(NET.room && NET.room.close){ NET.room.close(); NET.room = null; netP = null; NET.code = ""; } }
/* No site, abre a mesa pelo código (ou cria uma); dentro do Claude, usa a sala da própria página */
function netOpen(code){ if(!IN_CLAUDE){ if(NET.room && code && NET.code===code) return Promise.resolve(NET.room); netClose(); return (code ? Link.openTable(code) : Link.newTable()).then(r => { if(!r) return null; sent = {}; NET.room = r; NET.code = r.code; r.onPeers(() => netTick()); let was = true; r.onConnection(c => { if(NET.room!==r || c===was) return; was = c; if(NET.role) toast(c?"Conexão de volta":"Sem conexão. Tentando de novo…","#33546b",1500); if(c) touch(); }); return r; }).catch(e => { console.error(e); return null; }); }
  return netP = netP || (async () => { if(!window.claude || !claude.use) return null; const r = await Promise.race([claude.use("room"),sleep(15000).then(() => null)]); if(!r){ netP = null; return null; } NET.room = r; r.onPeers(() => netTick(),() => { NET.room = null; netP = null; if(NET.role) toast("A conexão online caiu","#c0392b",3000); }); r.onConnection(c => { if(!c && NET.role) toast("Reconectando…","#33546b",1500); }); return r; })().catch(() => { netP = null; return null; }); }
let sent = {}; const say = patch => { if(!NET.room) return; const d = {}; let any = 0; for(const k in patch){ const j = JSON.stringify(patch[k]); if(sent[k]!==j){ sent[k] = j; d[k] = patch[k]; any = 1; } } if(any) NET.room.presence(d).catch(() => { for(const k in d) delete sent[k]; }); }; // só manda o que mudou
const paint = (b, h) => { if(b.dataset.h!==h){ b.dataset.h = h; b.innerHTML = h; return true; } return false; };
const others = () => NET.room ? NET.room.peers().filter(p => !p.sameTab) : [];
const online = pid => others().some(p => p.presence.pid===pid);
function netTick(){ if(isHost()) hostTick(); else if(isGuest()) guestTick(); if(NET.watch) NET.watch(); }

/* ---------- quem comanda ---------- */
function ev(...a){ if(!isHost()) return; NET.ring.push([++NET.n,...a]); if(NET.ring.length > 90) NET.ring.shift(); touch(); }
let tch = 0; function touch(){ if(!isHost() || tch) return; tch = setTimeout(() => { tch = 0; flush(); },45); }
function flush(){
  if(!isHost()) return; const h = {g:NET.gid, name:clip(NET.me.name,12), st:G&&G.gid===NET.gid?(G.over?"over":"play"):"open", seats:NET.seats.map(s => [s.pid,s.name,s.piece]), hp:NET.me.piece}; if(!G || G.gid!==NET.gid) return say({h,s:null,e:null,q:null});
  const s = {g:NET.gid,t:G.turn,r:G.round,L:G.limit,lv:G.level,sp:S.speed,o:G.owners.map(x => x<0?"-":x).join(""),h:G.houses.join(""),m:G.mortgaged.map(x => x?1:0).join(""),P:G.players.map(p => [p.money,p.pos,p.jail,p.jailFree,p.bankrupt?1:0,p.human?1:0,p.away?1:0]),N:G.players.map(p => [p.name,p.piece,p.remote||""]),pot:G.pot,ev:G.event?G.event.id:"",ov:G.over?1:0,why:G.why||"",lr:G.lastRoll,msg:clip($("msg").textContent,90),A:G.au||null};
  const q = NET.q.map(x => x.spec), base = bytes({pid:PID,h,s,q}); let e = NET.ring.slice(); while(e.length && base+bytes(e) > 3700) e.shift(); say({h,s,q,e});
}
function hostTick(){
  if(!G || G.gid!==NET.gid){ NET.seats = NET.seats.filter(s => online(s.pid)); others().forEach(p => { const d = p.presence, pid = clip(d.pid,16); if(d.join!==NET.gid || !pid) return; const nm2 = clip(d.name,12).trim()||"Visitante", pc = PIECES.includes(d.piece)?d.piece:"gato", s = NET.seats.find(x => x.pid===pid); if(s){ s.name = nm2; s.want = pc; } else if(NET.seats.length < 3) NET.seats.push({pid,name:nm2,piece:pc,want:pc}); }); { const u = new Set([NET.me.piece]); NET.seats.forEach(s => { s.piece = u.has(s.want) ? PIECES.find(x => !u.has(x)) : s.want; u.add(s.piece); }); } flush(); return; }
  others().forEach(p => { const d = p.presence, idx = G.players.findIndex(x => x.remote && x.remote===d.pid); if(idx < 0 || d.join!==NET.gid) return;
    if(d.r && typeof d.r==="object") NET.q.slice().forEach(x => { if(x.to===idx && Object.hasOwn(d.r,x.spec.id) && x.ok(d.r[x.spec.id])) settle(x,d.r[x.spec.id]); });
    if(Array.isArray(d.c)) d.c.forEach(c => { if(Array.isArray(c) && Number.isFinite(c[0]) && c[0] > (NET.seen[d.pid]||0)){ NET.seen[d.pid] = c[0]; try{ command(idx,c[1],c[2]); }catch(e){ console.error(e); } } }); });
}
function settle(x, v){ NET.q = NET.q.filter(y => y!==x); clearInterval(x.t); if(x.btn) setActions([]); x.res(v); touch(); }
/* Pergunta a um jogador remoto; se ele sumir ou demorar, o robô assume */
function prompt(to, spec, ok = () => true){ return new Promise(res => { const p = G.players[to], x = {to,res,ok,spec:{...spec,id:"q"+(++NET.qid),to}}; let gone = 0, tm = 0; NET.q.push(x); touch();
  x.t = setInterval(() => { tm++; gone = online(p.remote) ? 0 : gone+1; if(gone > 25) return away(to); if(tm===45 && spec.k!=="info" && !x.btn && $("actions").hidden){ x.btn = true; setActions([{label:`Robô joga por ${esc(p.name)}`,fn:() => away(to)}]); } },1000); }); }
function away(idx){ const p = G.players[idx]; if(!p.remote || p.away) return; p.human = false; p.away = true; toast(`${p.name} saiu. O robô assume.`,p.color,2200); log(`${p.name} ficou ausente e o robô assumiu.`); NET.q.filter(x => x.to===idx).forEach(x => settle(x,x.spec.fb)); renderAll(); }
const okProps = a => Array.isArray(a) && a.length <= 28 && a.every(i => Number.isInteger(i) && i >= 0 && i < 40) ? [...new Set(a)] : null;
const okSide = s => { const p = s && okProps(s.props); return p && Number.isInteger(s.cash) && s.cash >= 0 ? {props:p,cash:s.cash,card:!!s.card} : null; };
function command(idx, op, a){
  const p = G.players[idx]; if(op==="m"){ if(EMOTES[a]) bubble(idx,a); return; } if(G.over || p.bankrupt) return; if(p.away){ p.away = false; p.human = true; toast(`${p.name} voltou ao jogo`,p.color); renderAll(); } if(op==="back") return;
  if(op==="trade"){ const g = a && okSide(a.give), h = a && okSide(a.get); if(g && h && Number.isInteger(a.to) && G.players[a.to] && a.to!==idx) propose(idx,a.to,g,h); return; } if(Number.isInteger(a) && BOARD[a]) doAct(op,idx,a);
}

/* ---------- quem está em outro aparelho ---------- */
function send(op, a){ NET.cmd = Math.max(NET.cmd+1,Date.now()); NET.cmds = [...NET.cmds,[NET.cmd,op,a]].slice(-6); while(NET.cmds.length > 1 && bytes(NET.cmds) > 2600) NET.cmds.shift(); say({c:NET.cmds}); }
function answer(id, v){ NET.res[id] = v; const k = Object.keys(NET.res); if(k.length > 5) delete NET.res[k[0]]; say({r:{...NET.res}}); }
function guestTick(){
  const hp = others().find(p => p.presence.h && p.presence.h.g===NET.gid); if(!hp){ if(NET.on && !NET.lost){ NET.lost = setTimeout(() => { if(G && isGuest() && !G.over){ setMsg("Quem criou a mesa saiu. Esperando voltar…"); setActions([]); } },4000); } return; } clearTimeout(NET.lost); NET.lost = 0; NET.on = true;
  const d = hp.presence; if(!d.s || d.s.g!==NET.gid) return; if(!Array.isArray(d.s.P) || !Array.isArray(d.s.N)) return;
  if(!G || G.gid!==NET.gid){ const me = d.s.N.findIndex(n => n[2]===PID); if(me < 0){ leaveOnline(); modal({title:"A partida começou sem você",sub:"A mesa estava cheia. Peça para entrar na próxima.",buttons:[{label:"Certo",value:1,cls:"main"}]}); return; } joinTable(d.s,me); NET.last = Math.max(0,...(d.e||[]).map(e => e[0])); }
  if(NET.peer && NET.peer!==hp.peer) NET.last = 0; NET.peer = hp.peer; const fresh = (d.e||[]).filter(e => Array.isArray(e) && e[0] > NET.last); if(fresh.length){ NET.last = fresh[fresh.length-1][0]; NET.queue.push(...fresh); } NET.st = d.s; NET.pq = Array.isArray(d.q) ? d.q : []; pump();
}
function joinTable(s, me){
  G = {gid:s.g, guest:true, players:s.N.slice(0,4).map((n,i) => ({name:clip(n[0],12),piece:PIECES.includes(n[1])?n[1]:"gato",color:PCOLORS[i],remote:n[2],human:true,money:s.P[i][0],pos:s.P[i][1]%40||0,jail:0,jailFree:0,bankrupt:false,delta:0,dt:0})), owners:new Array(40).fill(-1), houses:new Array(40).fill(0), mortgaged:new Array(40).fill(false), turn:0, round:s.r, over:false, level:s.lv, limit:s.L, pot:0, event:null, hist:[], lastRoll:0};
  viewer = me; readState(s); G.resumed = s.r > 1; enterTable();
}
function readState(s){
  const num = (v,d=0) => Number.isFinite(v) ? v : d; for(let i=0;i<40;i++){ const o = String(s.o)[i]; G.owners[i] = o==="-"||!G.players[+o] ? -1 : +o; G.houses[i] = Math.min(5,+String(s.h)[i]||0); G.mortgaged[i] = String(s.m)[i]==="1"; }
  G.players.forEach((p,i) => { const q = s.P[i]||[]; if(num(q[0])!==p.money){ p.delta = num(q[0])-p.money; p.dt = Date.now(); } p.money = num(q[0]); p.pos = Math.abs(num(q[1]))%40; p.jail = num(q[2]); p.jailFree = num(q[3]); p.bankrupt = !!q[4]; p.human = !!q[5]; p.away = !!q[6]; }); if(s.r > G.round) G.hist.push(G.players.map((p,i) => p.bankrupt?0:netWorth(i)));
  G.turn = Math.min(G.players.length-1,num(s.t)); G.round = num(s.r,1); G.limit = num(s.L); G.level = LEVELS[s.lv]?s.lv:"normal"; G.pot = num(s.pot); G.event = EVENTS.some(e => e.id===s.ev) ? {id:s.ev} : null; G.lastRoll = num(s.lr); G.au = s.A && BOARD[s.A.i] ? s.A : null; G.sp = s.sp;
}
async function pump(){
  if(NET.busy) return; NET.busy = true; const g = G;
  try{ while(G===g && (NET.queue.length || NET.st)){
      while(NET.queue.length && G===g){ const e = NET.queue.shift(), k = e[1], a = e.slice(2), late = NET.queue.length > 34, P = i => G.players[i]; World.setSpeed(late?.15:NET.queue.length > 16?.5:G.sp==="fast"?.5:1);
        if(k==="r"){ setTurn(); $("dres").hidden = true; World.overview(); snd("dice"); await World.roll(+a[0]||1,+a[1]||1,() => snd("land")); $("dres").hidden = false; $("dres").innerHTML = `${+a[0]} + ${+a[1]} = <b>${+a[0]+ +a[1]}</b>`; }
        else if(k==="h" && P(a[0])){ P(a[0]).pos = a[1]%40; const h = World.hop(a[0],a[1]%40,Math.min(200,+a[2]||150)); if(a[0]===viewer) World.followTok(viewer); await h; snd("step"); }
        else if(k==="y" && P(a[0])){ P(a[0]).pos = a[1]%40; await World.fly(a[0],a[1]%40,P(a[0]).color); } else if(k==="L" && P(a[0])){ World.landFx(a[0],P(a[0]).color); snd("land"); }
        else if(k==="b" && BOARD[a[0]]) World.beam(a[0],PCOLORS[a[1]]||"#ff5a3c"); else if(k==="c") World.coins(a[0]%40,Math.min(40,+a[1]||10)); else if(k==="x") World.transfer(a[0],a[1],Math.min(24,+a[2]||8)); else if(k==="k") World.shake(); else if(k==="t") toast(clip(a[0],140),/^#[0-9a-f]{6}$/i.test(a[1])?a[1]:"#0b6477",Math.min(3000,+a[2]||1500)); else if(k==="l") log(clip(a[0],220),/^[gbs]$/.test(a[1])?a[1]:""); else if(k==="s" && SND[a[0]]) snd(a[0]); else if(k==="f" && BOARD[a[0]]) floatAt(a[0],clip(a[1],30),/^[a-z ]*$/.test(a[2]||"")?a[2]:""); else if(k==="m" && P(a[0]) && EMOTES[a[1]]) bubble(a[0],a[1]);
        else if(k==="C" && a[0]!==viewer){ const c = $("cardx"); c.innerHTML = cardHTML(a[1]==="chest"?"chest":"chance",clip(a[2],160)); c.hidden = false; setTimeout(() => { c.hidden = true; },1700); } }
      const s = NET.st; NET.st = null; if(!s || G!==g) continue; readState(s); renderAll(); setTurn(); setMsg(clip(s.msg,90)); World.setTime((G.round-1)/3); if(!NET.asking) renderAuc(); if(redraw) redraw();
      if(s.ov && !G.over){ finish(clip(s.why,12)); break; } NET.pq.filter(q => q && q.to===viewer && typeof q.id==="string" && !NET.done.has(q.id)).forEach(q => { NET.done.add(q.id); askMe(q); });
      const live = new Set(NET.pq.map(q => q.id)); if(NET.cur && !live.has(NET.cur) && !(NET.cur in NET.res)){ NET.cur = null; setActions([]); } backBtn();
    } }catch(e){ console.error(e); } NET.busy = false;
}
const setTurn = () => { const p = cur(); if($("who").dataset.k!==G.gid+G.turn+G.over){ setBanner(p,G.turn===viewer?"Sua vez":`Vez de ${p.name}`); $("who").dataset.k = G.gid+G.turn+G.over; if(G.turn===viewer){ snd("turn"); buzz(60); } World.release(); World.overview(); } };
function backBtn(){ const p = G.players[viewer]; if(p.away && $("actions").hidden) setActions([{label:"Voltar ao jogo",cls:"main big",fn:() => { setActions([]); send("back"); }}]); }
const cleanSide = s => okSide(s)||emptySide();
async function askMe(q){
  if(["buy","build","bid"].includes(q.k) && !BOARD[q.i]) return answer(q.id,q.fb); if(q.k==="offer"){ if(!G.players[q.from]) return; q = {...q,give:cleanSide(q.give),get:cleanSide(q.get)}; } NET.cur = q.id; const big = q.k!=="ask" && q.k!=="info"; if(big) NET.asking = q.k==="bid"; buzz(40); const g = G; const v = await showSpec(viewer,q); if(q.k==="bid") NET.asking = false; if(G===g) answer(q.id,v===undefined?q.fb:typeof v==="boolean"?+v:v);
}
const nextState = () => new Promise(r => { const t0 = Date.now(), f = () => Date.now()-t0 > 260 && !NET.busy || Date.now()-t0 > 2500 ? r() : setTimeout(f,60); setTimeout(f,300); });

/* ---------- mesa e convite ---------- */
function leaveOnline(keep){ NET.q.forEach(x => clearInterval(x.t)); clearTimeout(NET.lost); NET.lost = 0; Object.assign(NET,{role:"",gid:"",ring:[],q:[],seats:[],queue:[],st:null,watch:null,asking:false,cur:null,on:false,peer:"",cmds:[],res:{}}); say({h:null,s:null,e:null,q:null,join:null,c:null,r:null}); if(!keep) netClose(); }
const seatRow = (s,i,tag) => `<div class="seat" style="--c:${PCOLORS[i]}"><span class="av">${face(s)}</span><b>${esc(s.name)}</b><small>${tag}</small></div>`;
async function openOnline(){ if(!IN_CLAUDE) return openByCode();
  const me = NET.me = {name:S.slots[0].name==="Você"?"":S.slots[0].name, piece:S.slots[0].piece}; let el, box; const wait = modal({title:"Jogar online",sub:"Conectando…",dismiss:true,buttons:[{label:"Voltar",value:0}],onMount:(d,c) => { box = c; }}); let left = false; wait.then(v => { if(v!=="ok") left = true; }); const r = await netOpen(); if(left) return; box("ok");
  if(!r) return modal({title:"Online indisponível aqui",sub:"Abra o jogo pelo link do Claude, com a sua conta conectada. Quem você convidar também precisa entrar com uma conta do Claude.",dismiss:true,buttons:[{label:"Entendi",value:1,cls:"main"}]});
  let pick2 = null; const list = () => { const l = others().filter(p => p.presence.h && typeof p.presence.h.g==="string"), b = el.querySelector("#mesas"); if(!b) return; if(paint(b,l.map((p,i) => { const h = p.presence.h, st = Array.isArray(h.seats)?h.seats:[], mine = st.some(x => x[0]===PID), can = mine || (h.st==="open" && st.length < 3); return `<div class="seat" style="--c:${PCOLORS[i%4]}"><span class="av">${face({piece:h.hp})}</span><b>Mesa de ${esc(clip(h.name,12))}</b><small>${h.st==="open"?`${st.length+1} de 4 jogadores`:"Partida em andamento"}</small><button class="btn sm main" data-g="${esc(clip(h.g,24))}" ${can?"":"disabled"}>${mine&&h.st!=="open"?"Voltar":"Entrar"}</button></div>`; }).join("")||'<p class="desc">Nenhuma mesa aberta agora. Crie a sua e convide a turma.</p>')) b.querySelectorAll("[data-g]").forEach(x => x.onclick = () => { pick2 = x.dataset.g; saveMe(); x.closest(".dlg").dataset.go = "1"; closeIt("join"); }); }; let closeIt; const saveMe = () => { me.name = clip(el.querySelector("#myname").value,12).trim()||"Jogador"; S.slots[0].name = me.name; S.slots[0].piece = me.piece; lsSet("magnata.settings",JSON.stringify(S)); };
  const v = await modal({title:"Jogar online",dismiss:true,buttons:[{label:"Voltar",value:0},{label:"Criar mesa",value:"host",cls:"main",id:"mk"}],body:`<div class="slot" style="--c:${PCOLORS[0]}"><button class="av" id="mypc" aria-label="Trocar peão"></button><input id="myname" maxlength="12" placeholder="Seu nome" aria-label="Seu nome" autocomplete="off"><small>Toque no peão para trocar</small></div><h4 class="mt">Mesas abertas</h4><div id="mesas"></div>${inviteHTML}`,onMount:(d,c) => { el = d; closeIt = c; d.querySelector("#myname").value = me.name; const pc = d.querySelector("#mypc"), dr = () => { pc.innerHTML = face(me); }; dr(); pc.onclick = () => { me.piece = PIECES[(PIECES.indexOf(me.piece)+1)%PIECES.length]; dr(); }; d.querySelector("#mk").addEventListener("click",saveMe,true); NET.watch = list; list(); }}); NET.watch = null;
  if(v==="host") hostLobby(); else if(v==="join" && pick2) joinLobby(pick2);
}
/* ---------- mesa por código (site e app instalado) ---------- */
const mesaUrl = () => location.origin+location.pathname.replace(/index\.html$/,"")+"?mesa="+NET.code;
const codeBox = () => `<div class="code"><small>Código da mesa</small><b>${NET.code}</b><div><button class="btn sm main" id="convidar">Convidar</button><button class="btn sm" id="copiar">Copiar link</button></div></div>`;
function bindCode(d){ const u = mesaUrl(), c = d.querySelector("#convidar"), k = d.querySelector("#copiar"); const copy = async () => { try{ await navigator.clipboard.writeText(u); toast("Link copiado","#1f9d57",1200); }catch(e){ toast(`Passe o código ${NET.code}`,"#33546b",2600); } }; if(!navigator.share) c.remove(); else c.onclick = () => navigator.share({title:"Magnata Imobiliário",text:`Entre na minha mesa do Magnata! Código ${NET.code}`,url:u}).catch(e => { if(e.name!=="AbortError") copy(); }); k.onclick = copy; }
async function busy(text, job){ let close, out = false; modal({title:text,sub:"Só um instante.",dismiss:true,buttons:[{label:"Cancelar",value:0}],onMount:(d,c) => { close = c; }}).then(v => { if(v!=="ok") out = true; }); const x = await job(() => out); if(out) return CANCEL; close("ok"); return x; }
const lastTable = () => { try{ const v = JSON.parse(lsGet("magnata.mesa")||"{}"); return Date.now()-v.t < 108e5 && Link.validCode(v.c) ? v.c : ""; }catch(e){ return ""; } };
async function openByCode(code){
  const me = NET.me = {name:S.slots[0].name==="Você"?"":S.slots[0].name, piece:S.slots[0].piece}; let el, typed = code||lastTable();
  const v = await modal({title:code?"Entrar na mesa":"Jogar online",dismiss:true,cls:"online",buttons:[{label:"Voltar",value:0},...(code?[]:[{label:"Criar mesa",value:"host",cls:"main"}])],body:`<div class="slot" style="--c:${PCOLORS[0]}"><button class="av" id="mypc" aria-label="Trocar peão"></button><input id="myname" maxlength="12" placeholder="Seu nome" aria-label="Seu nome" autocomplete="off"><small>Toque no peão para trocar</small></div><h4 class="mt">Tem um código?</h4><div class="join"><input id="mycode" maxlength="6" placeholder="Código" aria-label="Código da mesa" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn main" id="entrar">Entrar</button></div><p class="desc" id="cerr" role="status">Ninguém precisa de conta: basta o código ou o link da mesa.</p>`,onMount:(d,close) => { el = d; const nm = d.querySelector("#myname"), cd = d.querySelector("#mycode"), pc = d.querySelector("#mypc"), dr = () => { pc.innerHTML = face(me); }; nm.value = me.name; cd.value = typed; dr(); pc.onclick = () => { me.piece = PIECES[(PIECES.indexOf(me.piece)+1)%PIECES.length]; dr(); }; nm.oninput = () => { me.name = nm.value; }; cd.oninput = () => { cd.value = typed = Link.cleanCode(cd.value); }; const go = () => Link.validCode(typed) ? close("join") : (d.querySelector("#cerr").textContent = "Confira o código: são 6 letras e números."); d.querySelector("#entrar").onclick = go; cd.onkeydown = e => { if(e.key==="Enter") go(); }; }});
  if(!v) return; me.name = clip(me.name,12).trim()||"Jogador"; S.slots[0].name = me.name; S.slots[0].piece = me.piece; lsSet("magnata.settings",JSON.stringify(S));
  if(v==="join") return joinCode(typed); const r = await busy("Abrindo a mesa",() => netOpen()); if(r===CANCEL) return netClose(); if(!r) return offline(); hostLobby();
}
const offline = () => modal({title:"Sem conexão com a mesa",sub:"Confira a internet e tente de novo. Redes de empresa podem bloquear o jogo online; os dados móveis costumam resolver.",dismiss:true,buttons:[{label:"Jogar offline",value:0},{label:"Tentar de novo",value:1,cls:"main"}]}).then(v => { if(v) openOnline(); });
async function joinCode(code){
  NET.me = NET.me || {name:S.slots[0].name,piece:S.slots[0].piece}; let full = false; const host = () => others().map(p => p.presence.h).find(h => h && typeof h.g==="string" && (Array.isArray(h.seats)?h.seats:[]).some(x => x[0]===PID) && h.st!=="over") || others().map(p => p.presence.h).find(h => { if(!h || typeof h.g!=="string" || h.st==="over") return false; if(h.st==="open" && (h.seats||[]).length < 3) return true; full = true; return false; });
  const g = await busy("Procurando a mesa",async out => { const r = await netOpen(code); if(!r) return "rede"; for(let k=0;k<75 && !out();k++){ const h = host(); if(h) return h; if(full && k > 15) return "cheia"; await sleep(200); } return ""; });
  if(g===CANCEL) return netClose(); if(g==="rede") return offline(); if(!g || g==="cheia"){ netClose(); return modal({title:g?"Mesa ocupada":"Mesa não encontrada",sub:g?"A partida já começou ou não há mais vagas.":"Confira o código e veja se quem criou a mesa está com o jogo aberto.",dismiss:true,buttons:[{label:"Voltar",value:1,cls:"main"}]}).then(() => openOnline()); }
  lsSet("magnata.mesa",JSON.stringify({c:code,t:Date.now()})); joinLobby(g.g);
}
const inviteHTML = `<div class="tip inv"><b>Como convidar</b><span>Toque em Compartilhar, convide pelo e-mail e peça para a pessoa abrir o link com a conta dela do Claude.</span><claude-share hidden><button class="btn sm">Compartilhar o jogo</button></claude-share></div>`;
async function hostLobby(){
  NET.role = "host"; NET.gid = "m"+Date.now().toString(36)+Math.random().toString(36).slice(2,5); NET.seats = []; NET.ring = []; NET.q = []; G = null; const o = {bots:1,level:S.level,cash:S.cash,limit:S.limit||30,speed:S.speed}; say({pid:PID,join:null}); flush(); let el; const seg = (k,l) => `<div class="seg">${l.map(([v,t]) => `<button data-s="${k}" data-v="${v}" aria-pressed="${String(o[k])===String(v)}">${t}</button>`).join("")}</div>`;
  const seats = () => { const b = el.querySelector("#seats"), n = NET.seats.length+1; paint(b,seatRow(NET.me,0,"Você comanda a mesa")+NET.seats.map((s,i) => seatRow(s,i+1,"Pronto")).join("")+(n < 4 ? `<p class="desc">${o.bots?`Robôs completam ${4-n===1?"a vaga":`as ${4-n} vagas`}.`:"Esperando mais gente entrar…"}</p>` : "")); el.querySelector("#go").disabled = n < 2 && !o.bots; };
  const v = await modal({title:"Sua mesa está aberta",sub:IN_CLAUDE?"Ela aparece para quem abrir o jogo e tocar em Jogar online.":"Mande o link ou passe o código. Mantenha o jogo aberto na tela.",cls:"wide",buttons:[{label:"Fechar mesa",value:0},{label:"Começar",value:"go",cls:"main",id:"go"}],body:`${IN_CLAUDE?"":codeBox()}<div id="seats"></div>${IN_CLAUDE?inviteHTML:""}<div class="opts" id="opts"></div>`,onMount:d => { el = d; if(!IN_CLAUDE) bindCode(d); const op = () => { d.querySelector("#opts").innerHTML = `<div><h4>Vagas livres</h4>${seg("bots",[[1,"Robôs"],[0,"Vazias"]])}</div><div><h4>Robôs</h4>${seg("level",Object.entries(LEVELS).map(([k,x]) => [k,x.label]))}</div><div><h4>Dinheiro inicial</h4>${seg("cash",[[1000,"1.000"],[1500,"1.500"],[2500,"2.500"]])}</div><div><h4>Duração</h4>${seg("limit",[[15,"15 rodadas"],[30,"30 rodadas"],[0,"Até falir"]])}</div>`; d.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { const k = b.dataset.s; o[k] = k==="level" ? b.dataset.v : +b.dataset.v; op(); seats(); }); }; op(); NET.watch = seats; seats(); }}); NET.watch = null;
  if(v!=="go"){ leaveOnline(); return openOnline(); }
  const list = [{type:"human",...NET.me},...NET.seats.map(s => ({type:"human",name:s.name,piece:s.piece,remote:s.pid}))]; if(o.bots) for(let i=0;list.length<4;i++) list.push({type:"bot",name:BOT_NAMES[i],piece:PIECES.find(x => !list.some(y => y.piece===x))}); S.level = o.level; S.cash = o.cash; S.limit = o.limit; newGame(list,NET.gid);
}
async function joinLobby(gid){
  NET.role = "guest"; NET.gid = gid; NET.on = false; NET.done = new Set(); NET.last = 0; G = null; say({pid:PID,name:NET.me.name,piece:NET.me.piece,join:gid,h:null,s:null,e:null,q:null,r:null,c:null}); let el, close; const draw = () => { const p = others().find(x => x.presence.h && x.presence.h.g===gid); if(G) return; if(!p){ return; } const h = p.presence.h; paint(el.querySelector("#seats"),seatRow({piece:h.hp,name:clip(h.name,12)},0,"Comanda a mesa")+(h.seats||[]).map((s,i) => seatRow({name:clip(s[1],12),piece:s[2]},i+1,s[0]===PID?"Você":"Pronto")).join("")); };
  const w = modal({title:"Você está na mesa",sub:"A partida começa quando o anfitrião tocar em Começar.",buttons:[{label:"Sair da mesa",value:"out"}],body:'<div id="seats"></div>',onMount:(d,c) => { el = d; close = c; NET.watch = draw; draw(); }}); guestTick(); const v = await w; NET.watch = null; if(v==="out"){ leaveOnline(); openOnline(); }
}
function bubble(idx, k){ NET.bubbles[idx] = {k,t:Date.now()}; ev("m",idx,k); renderPlayers(); setTimeout(() => { if(G) renderPlayers(); },2700); }
function openEmotes(){ modal({title:"Mandar para a mesa",dismiss:true,cls:"slim emo",buttons:EMOTES.map((t,i) => ({label:t,value:"e"+i}))}).then(v => { if(!v) return; const k = +v.slice(1); if(isGuest()) send("m",k); else bubble(viewer,k); }); }

/* ============================ TELAS ============================ */
function chart(){
  const h = [...G.hist, G.players.map((p,i) => p.bankrupt?0:netWorth(i))], w = 320, H = 120, mx = Math.max(1,...h.flat()), X = i => 4+i/Math.max(1,h.length-1)*(w-8), Y = v => H-6-v/mx*(H-14);
  return `<svg class="chart" viewBox="0 0 ${w} ${H}" role="img" aria-label="Patrimônio de cada jogador por rodada"><path d="M4 ${H-6}H${w-4}" stroke="#cfdadd"/>${G.players.map((p,j) => `<polyline fill="none" stroke="${p.color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${h.map((r,i) => X(i).toFixed(1)+","+Y(r[j]).toFixed(1)).join(" ")}"/>`).join("")}</svg><small class="cap">Patrimônio por rodada</small>`;
}
function finish(why){
  if(G.over) return; const g = G; G.over = true; G.why = why; if(!G.guest) lsDel("magnata.save"); touch(); const rk = G.players.map((p,i) => ({p,w:p.bankrupt?-1:netWorth(i)})).sort((a,b) => why==="dominio" ? (b.p===G.players[G.win])-(a.p===G.players[G.win]) : b.w-a.w), win = rk[0].p; setActions([]); setBanner(win,`${win.name} venceu!`); setMsg(why==="limit"?"Maior patrimônio ao fim das rodadas.":why==="dominio"?`Domínio: ${DUEL.goal} grupos completos.`:""); renderAll(); World.release(); World.overview(); World.confetti(); snd(win===G.players[viewer]?"win":"lose"); log(`Fim de jogo. Vencedor: ${win.name}.`,"s");
  setTimeout(() => { if(G!==g) return; closeAllModals(); modal({title:win.human?`${esc(win.name)} é o novo magnata!`:`${esc(win.name)} venceu`, sub:why==="dominio"?`Vitória por domínio: ${DUEL.goal} grupos completos na rodada ${G.round}.`:`Partida encerrada na rodada ${G.round}.`, cls:"end", body:`<div class="rank">${rk.map((r,k) => `<div style="--c:${r.p.color}"><em>${k+1}</em><span class="av">${face(r.p)}</span><b>${esc(r.p.name)}</b><span>${r.p.bankrupt?"Faliu":money(r.w)}</span></div>`).join("")}</div>${chart()}`, buttons:[{label:"Ver tabuleiro", value:0}, {label:"Jogar de novo", value:1, cls:"main"}]}).then(v => v ? again() : setActions([{label:"Nova partida", cls:"main big", fn:again}])); }, 2200);
}
const again = () => { if(!NET.role) return G && G.duel ? openDuel() : openSetup(); const m = NET.me, c = NET.code; if(isHost()){ leaveOnline(true); NET.me = m; G = null; titleScreen(); hostLobby(); } else { leaveOnline(!!c); NET.me = m; G = null; titleScreen(); c ? joinCode(c) : openOnline(); } };
function openSetup(){
  const D = JSON.parse(JSON.stringify(S)); let el; const seg = (k,o) => `<div class="seg" role="group">${o.map(([v,l]) => `<button data-s="${k}" data-v="${v}" aria-pressed="${String(D[k])===String(v)}">${l}</button>`).join("")}</div>`;
  const draw = () => { const box = el.querySelector(".mbody"); box.innerHTML = `<div class="slots">${D.slots.map((s,i) => `<div class="slot ${s.type==="off"?"off":""}" style="--c:${PCOLORS[i]}"><button class="av" data-p="${i}" aria-label="Trocar peão de ${esc(s.name)}"><img src="${World.thumb.piece[s.piece]}" alt="${PIECE_NAME[s.piece]}"></button><input id="nm${i}" maxlength="12" value="${esc(s.name)}" aria-label="Nome do jogador ${i+1}" ${s.type==="off"?"disabled":""} autocomplete="off"><div class="seg sm">${[["human","Pessoa"],["bot","Robô"],["off","Vazio"]].map(([v,l]) => `<button data-t="${i}" data-v="${v}" aria-pressed="${s.type===v}">${l}</button>`).join("")}</div></div>`).join("")}</div>
      <p class="tip">Toque no peão para trocar. Com mais de uma pessoa, joguem passando o aparelho.</p><div class="opts"><div><h4>Dificuldade</h4>${seg("level",Object.entries(LEVELS).map(([k,v]) => [k,v.label]))}</div><div><h4>Dinheiro inicial</h4>${seg("cash",[[1000,"1.000"],[1500,"1.500"],[2500,"2.500"]])}</div><div><h4>Duração</h4>${seg("limit",[[15,"15 rodadas"],[30,"30 rodadas"],[0,"Até falir"]])}</div><div><h4>Ritmo</h4>${seg("speed",[["normal","Normal"],["fast","Rápido"]])}</div></div>`;
    box.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { const s = D.slots[+b.dataset.p], u = D.slots.filter(x => x!==s).map(x => x.piece); let k = PIECES.indexOf(s.piece); do k = (k+1)%PIECES.length; while(u.includes(PIECES[k])); s.piece = PIECES[k]; draw(); }); box.querySelectorAll("input").forEach((x,i) => x.oninput = () => { D.slots[i].name = x.value; });
    box.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { D.slots[+b.dataset.t].type = b.dataset.v; draw(); }); box.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { const k = b.dataset.s; D[k] = ["cash","limit"].includes(k) ? +b.dataset.v : b.dataset.v; draw(); });
    const on = D.slots.filter(s => s.type!=="off"); el.querySelector("#go").disabled = on.length < 2 || !on.some(s => s.type==="human"); };
  modal({title:"Nova partida", dismiss:true, cls:"wide", buttons:[{label:"Voltar", value:false}, {label:"Começar", value:"go", cls:"main", id:"go"}], onMount:d => { el = d; draw(); }}).then(v => { if(v!=="go") return; S = D; lsSet("magnata.settings",JSON.stringify(S)); if(NET.role) leaveOnline(); newGame(); });
}
const openRules = () => modal({title:"Como jogar", dismiss:true, cls:"wide rules", buttons:[{label:"Entendi", value:true, cls:"main"}], body:`
  <h4>Objetivo</h4><p>Leve os rivais à falência ou termine com o maior patrimônio, se a partida tiver limite de rodadas.</p>
  <h4>Seu turno</h4><p>Role os dados e ande. Dupla joga de novo; três duplas seguidas levam à delegacia. Ao passar pela Partida você recebe R$ 200.</p>
  <h4>Comprar e leiloar</h4><p>Parou em um imóvel livre? Compre pelo preço ou mande a leilão, com lances de todos. O monumento ganha a bandeira do dono.</p>
  <h4>Aluguel e obras</h4><p>O grupo de cor completo dobra o aluguel do terreno e libera obras até o nível 5, sempre por igual entre os imóveis. Sem o grupo, o limite é o nível 2.</p>
  <h4>Duelo 1x1</h4><p>Partida rápida para dois. Vocês escolhem os primeiros imóveis, decidem se andam um dado, o outro ou a soma, e têm três golpes de uso único. Vence quem completar 3 grupos, falir o rival ou tiver mais patrimônio na rodada 12.</p>
  <h4>Negociar</h4><p>Escolha o que quer e toque em Quanto você quer? para ouvir o preço, ou monte a sua oferta. Os robôs fazem contrapropostas, mas perdem a paciência se você insistir em oferta ruim.</p>
  <h4>Jogar online</h4><p>Crie uma mesa e convide até 3 pessoas pelo link ou pelo código. Quem cria deve manter o jogo aberto na tela. Se alguém sair, um robô assume até a pessoa voltar.</p>
  <h4>Faltou dinheiro</h4><p>Venda obras, hipoteque por metade do preço ou negocie. Quitar a hipoteca custa 55% do preço. Sem bens suficientes, é falência.</p>
  <h4>Eventos e pote</h4><p>Cada rodada pode trazer Copa, Carnaval, greve ou crise. Impostos e multas vão para o pote, que fica com quem parar no Feriadão.</p>
  <h4>Câmera</h4><p>Arraste para girar, use dois dedos ou a roda do mouse para aproximar e toque em qualquer casa para ver a escritura.</p>`});
async function openMenu(){
  const live = G && !G.over, b = []; if(live) b.push({label:"Continuar", value:0, cls:"main"}); if(isGuest()) b.push({label:"Como jogar", value:"rules"},{label:"Sair da mesa", value:"title"}); else b.push({label:"Nova partida", value:"new"}, {label:"Como jogar", value:"rules"}); if(live && !isGuest()) b.push({label:"Encerrar por patrimônio", value:"end"}, {label:"Tela inicial", value:"title"});
  const v = await modal({title:"Pausa", sub:NET.role && NET.code ? `Código da mesa: <b>${NET.code}</b>` : "", dismiss:true, cls:"slim menu", buttons:b}); if(v==="new") openSetup(); else if(v==="rules"){ await openRules(); openMenu(); } else if(v==="end"){ if(G && !G.over) finish("limit"); } else if(v==="title"){ saveGame(); G = null; if(NET.role) leaveOnline(); titleScreen(); }
}
function titleScreen(){ closeAllModals(); App.awake(false); document.body.classList.add("title"); $("resume").hidden = !lsGet("magnata.save"); $("play").classList.toggle("main",$("resume").hidden); World.reset(); World.setPlayers(S.slots.map((s,i) => ({piece:s.piece,color:PCOLORS[i],pos:[39,24,5,12][i]}))); World.layout([39,24,5,12].map((pos,i) => ({pos,color:PCOLORS[i]})),-1,true); World.demo(PCOLORS); insets(); World.setMenu(true); }

/* ============================ INÍCIO ============================ */
document.addEventListener("keydown", e => { if(modalOpen() || (e.key!==" " && e.key!=="Enter") || /^(BUTTON|INPUT)$/.test(document.activeElement.tagName)) return; const b = document.querySelector("#actions .primary:not(:disabled)"); if(b){ e.preventDefault(); b.click(); } });
document.addEventListener("pointerdown", () => { try{ if(!muted) ctx(); }catch(e){} }); document.addEventListener("click", e => { if(e.target.closest && e.target.closest("button")) snd("click"); });
const syncSound = () => { $("soundBtn").innerHTML = ic(muted?"mute":"sound"); $("soundBtn").setAttribute("aria-label",muted?"Ligar som":"Desligar som"); };
$("soundBtn").onclick = () => { muted = !muted; lsSet("magnata.mute",muted?"1":"0"); syncSound(); snd("coin"); }; syncSound(); $("menuBtn").innerHTML = ic("menu"); $("menuBtn").onclick = openMenu; $("camBtn").innerHTML = ic("cam");
$("camBtn").onclick = () => { const o = ["cine","fixed","top"]; S.cam = o[(o.indexOf(S.cam)+1)%3]; lsSet("magnata.settings",JSON.stringify(S)); World.setMode(S.cam); toast({cine:"Câmera acompanha a jogada",fixed:"Câmera parada",top:"Visão de cima"}[S.cam],"#0b6477",1200); };
$("tradeBtn").insertAdjacentHTML("afterbegin",ic("trade")); $("propBtn").insertAdjacentHTML("afterbegin",ic("home")); $("logBtn").insertAdjacentHTML("afterbegin",ic("log")); $("tradeBtn").onclick = openTrade; $("propBtn").onclick = () => portfolio(viewer); $("logBtn").onclick = () => modal({title:"Diário da partida", dismiss:true, cls:"wide", body:`<div class="log">${$("log").innerHTML}</div>`, buttons:[{label:"Fechar", value:1}]});
$("play").onclick = openSetup; $("duel").onclick = openDuel; $("onl").onclick = openOnline; $("emoBtn").onclick = openEmotes; $("rulesBtn").onclick = openRules; $("resume").onclick = () => { if(!loadGame()) openSetup(); };
addEventListener("resize",insets);
/* ---------- aplicativo ---------- */
App.onInstallable(() => { $("instalar").hidden = !App.canInstall(); });
$("instalar").onclick = async () => { if(await App.install()!=="ios") return; modal({title:"Instalar no iPhone",sub:"Abra esta página no Safari e siga os passos.",dismiss:true,body:'<ol class="passos"><li>Toque em <b>Compartilhar</b>, o quadrado com a seta para cima.</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>. O Magnata vira um app, em tela cheia.</li></ol>',buttons:[{label:"Entendi",value:1,cls:"main"}]}); };
if(!IN_CLAUDE) App.startWorker(() => { $("nova").hidden = false; }); $("nova").onclick = () => location.reload(); // a partida fica salva a cada turno
function openLink(){ const q = new URLSearchParams(location.search), m = Link.cleanCode(q.get("mesa")), ir = q.get("ir"); if(!m && !ir) return; history.replaceState(null,"",location.pathname+location.hash); if(!IN_CLAUDE && Link.validCode(m)) openByCode(m); else if(ir==="nova") openSetup(); else if(ir==="duelo") openDuel(); else if(ir==="online") openOnline(); }
(async () => {
  const f = Promise.all([document.fonts.load('400 40px "Paytone One"'),document.fonts.load('700 40px Figtree')]).catch(() => {}); await Promise.race([f,sleep(2500)]);
  try{ await World.init($("world"),{board:BOARD, colors:COLORS, onTile:i => { if(G && !modalOpen()) showDeed(i); }, onFrame:trackFloats}); }catch(e){ console.error(e); $("boot").textContent = "Este aparelho não conseguiu abrir o 3D. Tente em outro navegador."; return; }
  f.then(() => World.redrawBoard()); titleScreen(); $("boot").remove(); openLink();
})();
if(location.hash==="#teste") window.MG = {get G(){ return G; }, set S(v){ S = v; }, get S(){ return S; }, newGame, openDuel, duelStart, World, NET, set quick(v){ QUICK = v; }, evalOffer, findTrade, counter, cashFor, posVal, openTrade, propose, finish, rollEvent, auction, buy, renderAll, buildHouse, drawCard, get floats(){ return floats; }};
