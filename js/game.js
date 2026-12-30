/* Magnata Imobiliário: regras, turnos, adversários e interface. O 3D fica em world.js. */
import {GROUPS, COLORS, LIGHT, BOARD, BUILD_NAMES, buildName, EVENTS, CHANCE, CHEST, N, SIDE, JAIL, START_PAY, RAILS, UTILS, METROS, FROM40} from "./data.js";
import * as World0 from "./world.js";
import {PIECES, PIECE_NAME} from "./models.js";
import * as Link from "./link.js";
import * as App from "./app.js";

/* ============================ UTILITÁRIOS ============================ */
const PCOLORS = ["#ff5a3c","#1c9fd8","#8b5cd6","#1f9d57","#d6308a","#a86b00"], BOT_NAMES = ["Rafa","Lúcia","Otávio","Bia","Caio","Dora"], MAXP = 6;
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
  trade:'<path d="M4 8h14l-4-4M20 16H6l4 4"/>', home:'<path d="M3 21V10l7-5 7 5v11zM17 21h4V8l-4-3M8 21v-5h4v5"/>', bank:'<path d="M3 10 12 4l9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 20h18"/>', log:'<path d="M5 4h14v16H5zM9 9h6M9 13h6"/>',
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
while(S.slots.length < MAXP){ const i = S.slots.length, u = S.slots.map(s => s.piece), n = S.slots.map(s => s.name); S.slots.push({type:"off",name:BOT_NAMES.find(x => !n.includes(x)),piece:PIECES.find(x => !u.includes(x))}); } // de 4 para 6 lugares
let G = null, viewer = 0;
/* O mundo 3D, com um espião: na mesa online, cada movimento também vai para os outros aparelhos */
const World = {...World0, roll:(a,b,f) => { ev("r",a,b); return World0.roll(a,b,f); }, hop:(i,p,ms) => { ev("h",i,p,ms); return World0.hop(i,p,ms); }, fly:(i,p,c) => { ev("y",i,p); return World0.fly(i,p,c); }, landFx:(i,c) => { ev("L",i); World0.landFx(i,c); }, beam:(i,c) => { ev("b",i,PCOLORS.indexOf(c)); World0.beam(i,c); },
  coins:(i,n) => { ev("c",i,n); World0.coins(i,n); }, transfer:(a,b,n) => { ev("x",a,b,Math.round(n||8)); World0.transfer(a,b,n); }, shake:v => { ev("k"); World0.shake(v); }};
const loc = p => p.human && !p.remote; // pessoa neste aparelho
let redraw = null;
const PACE = {normal:1,fast:.5,turbo:.22};
/* Espera que cancela se outra partida começou. Fora do online, pausa enquanto há janela aberta */
async function T(ms){ const g = G; await sleep(ms*({fast:.4,turbo:.16}[(g&&g.sp)||S.speed]||1)); while(!NET.role && modalOpen() && G===g) await sleep(100); if(G!==g) throw CANCEL; }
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
    return {name:s.name.trim()||("Jogador "+(i+1)), color:PCOLORS[i], piece:pc, human:s.type==="human", remote:s.remote||"", pid:s.remote||(gid && s.type==="human" ? PID : ""), away:false, money:opt.cash||S.cash, pos:0, jail:0, jailFree:0, bankrupt:false, delta:0, dt:0}; });
  G = {gid:gid||"", code:gid&&NET.code||"", ep:1, ph:0, sp:S.speed, players, owners:new Array(N).fill(-1), houses:new Array(N).fill(0), mortgaged:new Array(N).fill(false), chanceDeck:shuffle([...CHANCE]), chestDeck:shuffle([...CHEST]),
    turn:0, round:1, doubles:0, lastRoll:0, over:false, level:opt.level||S.level, cash:opt.cash||S.cash, pot:0, event:null, limit:opt.limit||S.limit,  hist:[players.map(() => opt.cash||S.cash)], duel:!!opt.duel, pw:opt.duel?players.map(() => ({olho:1,tomada:1,escudo:1,used:0,on:0})):null};
  setupExtras(); startGame();
}
function startGame(){ const g = G; enterTable(); if(!g.resumed && !g.duel) toast("Metas: "+g.goals.map(x => GOALS[x.k].t.toLowerCase().replace("r$","R$")).join(", "),"#0b6477",3400); log(g.resumed ? `Partida retomada na rodada ${g.round}.` : `Nova partida! Cada jogador começa com ${money(g.cash)}.`, "s"); runGame(g); }
function enterTable(){
  const g = G; closeAllModals(); document.body.classList.remove("title"); $("log").innerHTML = ""; setActions([]); $("auc").hidden = true; $("dock").classList.remove("inauc"); $("cardx").hidden = $("wheel").hidden = true; $("emoBtn").hidden = !NET.role; document.body.classList.toggle("net",!!NET.role); App.awake(!!NET.role); redraw = null;
  if(!g.guest) viewer = Math.max(0, g.players.findIndex(loc)); World.setMenu(false); World.setSpeed(PACE[g.sp||S.speed]||1); World.reset(); World.setPlayers(g.players); World.jumpTime((g.round-1)/3); renderAll(); insets(); World.setMode(S.cam);
}
function saveGame(){ if(G && !G.over && !G.guest) lsSet("magnata.save", JSON.stringify(G)); }
function loadGame(host){
  try{ const s = JSON.parse(lsGet("magnata.save")); if(!s || !s.players || !s.owners) return false; if(s.gid && s.players.some(p => p.remote) && !host){ resumeOnline(s); return true; }
    s.players.forEach((p,i) => { p.piece = OLD_PIECE[p.piece]||p.piece; p.color = PCOLORS[i]||p.color; p.delta = 0; }); s.hist = s.hist||[]; s.limit = s.limit||0; s.au = null; s.gid = s.gid||""; if(s.owners.length===40){ // partida salva no mapa antigo: cada casa vai para o lugar novo
      const mv = (a,z) => { const b = new Array(N).fill(z); a.forEach((v,i) => { if(BOARD[FROM40[i]].price) b[FROM40[i]] = v; }); return b; }; s.owners = mv(s.owners,-1); s.houses = mv(s.houses,0); s.mortgaged = mv(s.mortgaged,false); s.players.forEach(p => { p.pos = FROM40[p.pos]||0; }); s.chanceDeck = shuffle([...CHANCE]); s.chestDeck = shuffle([...CHEST]); s.nope = {}; }
    closeAllModals(); G = s; G.resumed = true; setupExtras();
    if(s.gid && s.players.some(p => p.remote)){ const me = s.players.find(p => !p.remote && (p.pid===PID || p.human || p.away)); s.players.forEach(p => { p.pid = p.remote||(p===me ? PID : ""); }); if(me && me.away){ me.away = false; me.human = true; } NET.gid = s.gid; startHost((s.ep||1)+1,me); if(host==="solo") toast("Sem conexão online: os robôs assumem","#c0392b",2600); }
    startGame(); return true;
  }catch(e){ return false; }
}
const cur = () => G.players[G.turn];
const groupSquares = group => BOARD.map((s,i)=>s.group===group?i:-1).filter(i=>i>=0);
const ownsGroup = (idx, group) => groupSquares(group).every(i => G.owners[i] === idx);
const baseRent = i => Math.max(2, Math.round(BOARD[i].price * 0.06));
const RENT_MULT = [1,5,15,40,70,100], RAIL_RENT = [0,25,50,100,150,200,300], UTIL_X = [0,4,10,16];

function rentFor(i, diceSum){
  const r = rentRaw(i, diceSum);
  const m = evMult(i); return r && m > 0 ? Math.max(1, Math.round(r * m)) : 0;
}
function rentRaw(i, diceSum){
  const sq = BOARD[i], owner = G.owners[i];
  if(owner < 0 || G.mortgaged[i]) return 0;
  if(sq.type === "rail") return RAIL_RENT[BOARD.filter((s,j)=>s.type==="rail" && G.owners[j]===owner).length];
  if(sq.type === "util") return diceSum * UTIL_X[BOARD.filter((s,j)=>s.type==="util" && G.owners[j]===owner).length];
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
  log(`${p.name} construiu ${buildName(i,G.houses[i])} em ${BOARD[i].name} (${money(cost)}).`, "s"); toast(`${p.name} ergueu ${buildName(i,G.houses[i])} em ${BOARD[i].s||BOARD[i].name}`, p.color); if(G.houses[i]===5) World.beam(i,p.color); renderAll(); market(1,cost);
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
  total += shareVal(idx)-(G.players[idx].loan||0);
  return Math.round(total);
}
const liquid = idx => G.players[idx].money + shareVal(idx) + credit(idx) + BOARD.reduce((t,s,i) => G.owners[i]!==idx ? t : t + (s.group ? G.houses[i]*GROUPS[s.group].house/2 : 0) + (G.mortgaged[i] ? 0 : s.price/2), 0);
/* Pessoa sem caixa: escolhe o que vender antes de pagar */
async function raise(idx, amount, why){ const p = G.players[idx]; if(!p.human || p.money >= amount) return; await dlg(idx,{k:"raise",need:Math.round(amount),why,fb:"auto"}); }
/* Pagamento: se ainda faltar, vende construções, hipoteca e, em último caso, decreta falência */
function pay(idx, amount, creditor){
  const p = G.players[idx]; amount = Math.round(amount); if(amount <= 0) return true;
  cashUp(idx, amount);
  if(p.money >= amount){ settled(idx); gain(idx, -amount); if(creditor >= 0){ gain(creditor, amount); World.transfer(idx, creditor, Math.min(24, 4+amount/40)); } snd(loc(p)?"rent":"coin"); if(!p.human && !p.away && creditor >= 0 && amount >= 250 && Math.random() < .5) bubble(idx,amount > p.money ? 3 : 1); if(loc(p) && amount >= 150){ World.shake(); buzz(80); } renderAll(); return true; }
  if(creditor >= 0) gain(creditor, p.money);
  p.money = 0; p.loan = 0; p.sh = noShares(); p.cards = ""; p.bankrupt = true;
  BOARD.forEach((s,i) => { if(G.owners[i]!==idx) return; G.houses[i] = 0; if(creditor >= 0) G.owners[i] = creditor; else { G.owners[i] = -1; G.mortgaged[i] = false; } });
  if(creditor >= 0) G.players[creditor].jailFree += p.jailFree; p.jailFree = 0;
  log(`${p.name} faliu${creditor >= 0 ? " e entregou tudo para "+G.players[creditor].name : ""}.`, "b"); toast(`${p.name} faliu!`, p.color, 2600); snd("bankrupt"); World.shake(.4); floatAt(p.pos, "Faliu!", "down stamp"); renderAll(); checkEnd(); return false;
}
function checkEnd(){
  if(G.over) return true; const alive = G.players.filter(p => !p.bankrupt);
  if(alive.length > 1 && (G.sim || alive.some(p => p.human||p.away))) return false; finish(alive.length===1 ? "last" : "human-out"); return true;
}

/* ============================ INTERFACE ============================ */
const RACK = [...Object.keys(GROUPS).map(g => ({c:COLORS[g], l:groupSquares(g)})), {c:"#5d7480", l:RAILS}, {c:"#a9b8be", l:UTILS}];
function renderPlayers(){ if(G.sim) return;
  const box = $("players"); box.style.setProperty("--n", G.players.length); box.classList.toggle("many",G.players.length > 4); box.innerHTML = "";
  G.players.forEach((p,idx) => {
    const d = document.createElement("button"), age = Date.now()-p.dt, live = p.delta && age < 1500; d.className = "pl"+(G.turn===idx&&!G.over?" on":"")+(p.bankrupt?" bk":""); d.style.setProperty("--c", p.color);
    d.innerHTML = `<span class="av">${face(p)}</span><span class="pi"><span class="pn">${esc(p.name)}${p.away?" (robô)":""}</span><b class="pm">${p.bankrupt?"Faliu":money(p.money)}</b><span class="rack">${RACK.map(r => `<i style="--g:${r.c}">${r.l.map(i => `<u class="${G.owners[i]===idx?(G.mortgaged[i]?"m":"y"):""}"></u>`).join("")}</i>`).join("")}</span></span>${p.jail?`<span class="bad">${ic("jail")}</span>`:p.jailFree?`<span class="bad ok">${ic("card")}</span>`:""}${live?`<b class="delta ${p.delta>0?"up":"down"}" style="animation-delay:-${age}ms">${p.delta>0?"+":"−"}${money(Math.abs(p.delta)).slice(3)}</b>`:""}${NET.bubbles[idx]&&Date.now()-NET.bubbles[idx].t<2600?`<b class="bub">${EMOTES[NET.bubbles[idx].k]}</b>`:""}`;
    d.setAttribute("aria-label", `${p.name}, ${money(p.money)}`); d.onclick = async () => { if(await portfolio(idx)==="trade" && G && !G.over) openTrade({to:idx}); }; box.appendChild(d);
  });
}
/* Quantos jogam antes de chegar a vez de idx */
function turnsTo(idx){ if(!G.players[idx] || G.players[idx].bankrupt) return 0; let n = 0; for(let i=G.turn;i!==idx;i=(i+1)%G.players.length) if(!G.players[i].bankrupt) n++; return n; }
function renderAll(){ if(G.sim) return;
  World.sync(G); World.layout(G.players, G.turn, G.over); renderPlayers(); const e = evOf();
  $("round").textContent = G.over ? "Fim de jogo" : `${G.duel?"Duelo · ":""}Rodada ${G.round}${G.limit ? " de "+G.limit : ""}${G.players.length > 2 && turnsTo(viewer) ? ` · você em ${turnsTo(viewer)}` : ""}`;
  $("ev").hidden = !e || G.over; if(e) $("ev").innerHTML = `<b>${e.title}</b> ${esc(e.text)}`;
  $("pot").hidden = !(G.pot > 0) || G.over; $("pot").innerHTML = `Pote do Feriadão <b>${money(G.pot||0)}</b>`; $("tradeBtn").disabled = $("propBtn").disabled = $("bankBtn").disabled = G.over || G.players[viewer].bankrupt; ticker(); touch(); if(isHost()){ if(redraw) redraw(); if(!G.over) backBtn(); }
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
function ask(idx, msg, buttons){ const p = G.players[idx]; if(!p.remote){ setMsg(msg); return hold(idx,() => askHere(buttons),buttons[0].value); } setMsg(`Esperando ${p.name}…`); return prompt(idx,{k:"ask",m:msg,b:buttons,fb:buttons[0].value},v => buttons.some(b => b.value===v && !b.disabled)); }
/* Janelas de decisão descritas em dados, para abrirem iguais em qualquer aparelho */
function dlg(idx, spec){ const p = G.players[idx]; if(!p.remote) return p.human || !NET.role ? hold(idx,() => showSpec(idx,spec),spec.fb) : Promise.resolve(spec.fb); if(!p.human) return Promise.resolve(spec.fb); if(spec.k!=="info") setMsg(`Esperando ${p.name}…`); return prompt(idx,spec,v => ["string","number"].includes(typeof v)); }
async function showSpec(me, q){
  const p = G.players[me];
  if(q.k==="ask"){ setMsg(clip(q.m,90)); return askHere(q.b.map(b => ({label:clip(b.label,40),value:b.value,cls:/^[a-z ]*$/.test(b.cls||"")?b.cls:"",d:b.d,disabled:b.disabled}))); }
  if(q.k==="info") return modal({cls:"sheet news",title:`<small>${esc(clip(q.tag,20))}</small>${esc(clip(q.title,60))}`,sub:esc(clip(q.sub,200)),onMount:(d,c) => { if(NET.role) setTimeout(() => { if(d.isConnected) c(0); },8000); }});
  if(q.k==="dil") return modal({cls:"sheet news dil",title:`<small>${q.vote?"Votação da mesa, ":""}${esc(clip(q.who,12))}${q.vote?"":", você decide"}</small>${esc(clip(q.title,60))}`,sub:esc(clip(q.sub,200)),buttons:[{label:esc(clip(q.a,40)),value:0},{label:esc(clip(q.b,40)),value:1,cls:"main"}]});
  if(q.k==="card") return modal({cls:"sheet bare",body:cardHTML(q.deck==="chest"?"chest":"chance",clip(q.t,160))});
  if(q.k==="bid") return renderAuc(q.next);
  if(q.k==="pw") return pickPower(me);
  if(q.k==="raise"){ while(p.money < q.need && !p.bankrupt){ const v = await portfolio(me,{need:q.need,why:clip(q.why,60)}); if(v==="trade" || v==="bank"){ if(!G.guest) viewer = me; await (v==="bank" ? openBank("bolsa") : openTrade()); if(G.guest) await nextState(); } else return v; } return "pay"; }
  if(q.k==="offer"){ const f = G.players[q.from]; snd("event"); const v = await modal({title:`${esc(f.name)} quer negociar`,sub:G.players.filter(loc).length > 1 && !G.guest ? `Proposta para ${esc(p.name)}` : "",body:twoCols("Você recebe",q.give,"Você entrega",q.get)+(q.warn?`<p class="tip">Atenção: isso fecha o grupo ${esc(clip(q.warn,14))} de ${esc(f.name)}.</p>`:"")+(q.mine?`<p class="tip good">E fecha o seu grupo ${esc(clip(q.mine,14))}.</p>`:""),buttons:[{label:"Recusar",value:0},{label:"Contrapropor",value:2},{label:"Aceitar",value:1,cls:"main",disabled:!tradeValid(q.from,me,q.give,q.get)}]}); if(v===2){ if(!G.guest) viewer = me; const go = openTrade({to:q.from,give:q.get,get:q.give}); if(!G.guest) await go; return 0; } return v; }
  if(q.k==="metro"){ const l = metroOpts(me), here = p.pos, other = METROS.find(i => i!==here), mine = i => BOARD[i].group ? groupSquares(BOARD[i].group).filter(j => G.owners[j]===me).length : BOARD[i].type==="rail" ? RAILS.filter(j => G.owners[j]===me).length : 0; l.sort((a,b) => (p.money >= BOARD[b].price+METRO_FARE)-(p.money >= BOARD[a].price+METRO_FARE)||mine(b)-mine(a)||BOARD[b].price-BOARD[a].price);
    const v = await modal({title:`Metrô ${esc(BOARD[here].s||"")}`,sub:l.length?`Pague ${money(METRO_FARE)} e desça em qualquer imóvel livre, já podendo comprar.`:"Não há destino pago disponível agora.",cls:"wide",body:`<div class="minis">${l.map(i => mini(i,mine(i)?`<em>Você tem ${mine(i)} ${BOARD[i].type==="rail"?(mine(i)===1?"aeroporto":"aeroportos"):"da cor"}</em>`:"")).join("")}</div>`,buttons:[{label:"Ficar aqui",value:-1},{label:`Ir ao Metrô ${esc(BOARD[other].s)}, grátis`,value:other}],onMount:(d,c) => d.querySelectorAll(".mini").forEach(b => b.onclick = () => c(+b.dataset.i))}); return typeof v==="number" ? v : -1; }
  if(q.k==="buy"){ const i = q.i, sq = BOARD[i], gs = sq.group ? groupSquares(sq.group) : [], n = gs.filter(j => G.owners[j]===me).length, riv = gs.length && aliveIdx().find(j => j!==me && gs.filter(k => G.owners[k]===j).length===gs.length-1); const tip = gs.length && n===gs.length-1 ? "Fecha o seu grupo de cor!" : riv!=null && riv!==false && riv >= 0 ? `Se não comprar, ${G.players[riv].name} pode fechar o grupo.` : n ? "Você já tem outro imóvel deste grupo." : p.cards.includes("c") ? "Seu Cupom corta o preço pela metade." : ""; World.focus(i,1,true);
    while(true){ const v = await modal({cls:"sheet",body:deedHTML(i,true)+(tip?`<p class="tip">${esc(tip)}</p>`:""),buttons:[{label:"Leiloar",value:"auction"},{label:"Levantar dinheiro",value:"manage"},{label:`Comprar por ${money(priceFor(me,i))}`,value:"buy",cls:"main",disabled:p.money < priceFor(me,i)}]}); if(v!=="manage") return v; if(!G.guest) viewer = me; await portfolio(me); } }
  if(q.k==="build"){ const i = q.i, sq = BOARD[i]; while(G.houses[i] < 5 && G.owners[i]===me){ const n = G.houses[i], can = canBuild(me,i), full = ownsGroup(me,sq.group), why = can ? (full ? "" : "Sem o grupo completo, dá para construir até o nível 2.") : G.mortgaged[i] ? "O imóvel está hipotecado." : p.money < buildCost(i) ? "Falta dinheiro em caixa." : !full ? "Complete o grupo para passar do nível 2." : "Construa antes nos outros imóveis do grupo.";
      const v = await modal({cls:"sheet",body:deedHTML(i,true)+(why?`<p class="tip">${why}</p>`:""),buttons:[{label:"Seguir",value:0},{label:`Construir ${buildName(i,n+1)} por ${money(buildCost(i))}`,value:1,cls:"main",disabled:!can}]}); if(!v) return 0; act("build",me,i); if(G.guest) await nextState(); else await T(700); } return 0; }
}
/* Ordens de gestão: aqui valem na hora; em outro aparelho, viajam para quem comanda e são conferidas lá */
function act(op, idx, i){ if(G.guest) send(op,i); else doAct(op,idx,i); }
function doAct(op, idx, i){ if(op==="loan") return loanStep(idx,i > 0 ? 1 : -1); if(op==="stock"){ const k = Math.floor(i/100), q = i%100-50; if(STOCKS[k] && Math.abs(q) < 6) tradeStock(idx,k,q); return; } if(!BOARD[i]) return; if(op==="build" && canBuild(idx,i)) buildHouse(idx,i); else if(op==="sell" && canSell(idx,i)) sellHouse(idx,i); else if(op==="mort" && canMortgage(idx,i)) mortgage(idx,i); else if(op==="unmort" && G.owners[i]===idx && G.mortgaged[i] && G.players[idx].money >= unmortgageCost(i)) unmortgage(idx,i); }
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
  else if(sq.type==="rail"){ color = "#33546b"; label = "Aeroporto"; const n = o ? BOARD.filter((s,j)=>s.type==="rail"&&G.owners[j]===G.owners[i]).length : 0; body = `<div class="rents">${[1,2,3,4,5,6].map(k => row(k+(k>1?" aeroportos":" aeroporto"),money(RAIL_RENT[k]),n===k)).join("")}</div>${foot()}`; }
  else if(sq.type==="util"){ color = "#1c9aa8"; label = "Companhia"; body = `<div class="rents">${["Uma companhia","Duas companhias","Três companhias"].map((t,k) => row(t,UTIL_X[k+1]+" × dados")).join("")}</div>${foot()}`; }
  else body = `<p class="desc">${{metro:`Pague ${money(METRO_FARE)} e vá direto a qualquer imóvel livre, ou siga de graça até a outra estação.`, roleta:"Gire a roda: dinheiro, obra grátis, habeas corpus, o pote ou a delegacia.", start:"Receba R$ 300 sempre que passar ou parar aqui.", tax:`Pague ${money(sq.amount||0)}. O valor vai para o Pote do Feriadão.`, chance:"Compre uma carta: pode trazer dinheiro, multa ou viagem.", chest:"Compre uma carta do Cofre Comunitário.", jail:"Só visitando, a menos que você esteja preso.", gotojail:"Vá direto para a delegacia, sem passar pela Partida.", free:`Quem parar aqui leva o pote inteiro. Agora: ${money(G.pot||0)}.`}[sq.type]}</p>`;
  const img = World.thumb.land[i];
  return `<div class="deed${compact?" cp":""}" style="--g:${color};--f:${fg}">${img?`<div class="pic"><img src="${img}" alt="Miniatura de ${esc(sq.name)}"></div>`:""}<div class="dh"><small>${label}</small><b>${esc(sq.name)}</b></div><div class="db">${body}${sq.price?`<div class="own">${o?`<span class="av" style="--c:${o.color}">${face(o)}</span> ${esc(o.name)}${G.mortgaged[i]?" (hipotecada)":""}`:"À venda no banco"}</div>`:""}</div></div>`;
}
/* Da escritura já dá para propor: pedir o imóvel do rival ou oferecer o seu */
async function showDeed(i){ const o = G ? G.owners[i] : -1, me = viewer, on = G && !G.over && o >= 0 && G.players[me] && !G.players[me].bankrupt && aliveIdx().length > 1; const v = await modal({body:deedHTML(i), dismiss:true, cls:"slim", buttons:[{label:"Fechar", value:true},...(on ? [{label:o===me?"Oferecer":"Fazer proposta",value:"trade",cls:"main"}] : [])]});
  if(v==="trade" && G && G.owners[i]===o && viewer===me){ const x = {...emptySide(),props:[i]}, to = o===me ? aliveIdx().find(j => j!==me) : o; openTrade(o===me ? {to,give:x} : {to,get:x}); } }

/* ---------- Imóveis ---------- */
function portfolio(idx, debt){
  const p = G.players[idx], edit = (G.guest ? idx===viewer : loc(p)) && !G.over && !p.bankrupt && (debt || idx===viewer), hopeless = debt && liquid(idx) < debt.need;
  const subT = () => debt ? `${esc(debt.why)}: <b>${money(debt.need)}</b>. Você tem ${money(p.money)}${p.money < debt.need ? ` e faltam <b class="neg">${money(debt.need-p.money)}</b>` : ". Já dá para pagar"}.` : `${money(p.money)} em caixa e patrimônio de ${money(netWorth(idx))}${p.cards ? `<br>${p.cards.length===1?"1 carta":p.cards.length+" cartas"} na manga${idx===viewer ? ": "+[...p.cards].map(c => POWER[c].n).join(", ") : ""}` : ""}`;
  return modal({title:debt ? (hopeless ? "Não há como pagar" : "Levante dinheiro") : edit ? "Seus imóveis" : `Imóveis de ${esc(p.name)}`, sub:"&nbsp;", dismiss:!debt, cls:"wide",
    buttons:debt ? [{label:"Negociar", value:"trade"}, {label:"Banco", value:"bank"}, {label:hopeless?"Declarar falência":"Vender por mim", value:"auto", cls:hopeless?"main":""}, {label:"Pagar", value:"pay", cls:"main", id:"payNow", disabled:true}] : [{label:"Fechar", value:true},...(idx!==viewer && !G.over && !p.bankrupt && !G.players[viewer].bankrupt ? [{label:"Negociar",value:"trade",cls:"main"}] : [])],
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
async function safe(f){ try{ await f(); }catch(e){ if(e===CANCEL) throw e; console.error(e); $("auc").hidden = $("cardx").hidden = $("wheel").hidden = true; } }
async function runGame(g){
  try{
    if(g.duel && !g.drafted){ await duelDraft(); g.drafted = true; }
    while(G===g && !g.over){
      if(!g.players[g.turn].bankrupt){ saveGame(); await safe(playTurn); }
      if(G!==g || g.over) break; let wrapped = false;
      do{ g.turn = (g.turn+1)%g.players.length; if(g.turn===0){ g.round++; wrapped = true; } }while(g.players[g.turn].bankrupt); g.ph = 0; g.db = false;
      if(wrapped){ g.hist.push(g.players.map((p,i) => p.bankrupt?0:netWorth(i))); if(g.limit && g.round > g.limit){ g.round = g.limit; finish("limit"); break; } World.setTime((g.round-1)/3); await safe(rollEvent); }
    }
  }catch(e){ if(e!==CANCEL) console.error(e); }
}
async function rollAnim(idx, prompt = true){
  const p = G.players[idx]; if(G.duel && prompt && !G.doubles) await duelPower(idx); else if(prompt){ let done = false, st = 0; if(!p.human){ const c = p.cards && !G.doubles ? botPower(idx) : ""; if(c) st = await usePower(idx,c); }
    else while(true){ const n = done || !p.cards ? 0 : [...p.cards].filter(c => usable(idx,c)).length, v = await W2(ask(idx,G.doubles ? "Dupla! Você joga de novo." : "Role os dados.",[{label:"Rolar dados",d:1,value:1,cls:"main big primary"},...(n ? [{label:`Cartas (${n})`,value:3,cls:"big"}] : [])])); if(v!==3) break; const c = await W2(dlg(idx,{k:"pw",fb:""})); if(!c) continue; done = true; st = await usePower(idx,c); if(st || G.over) break; }
    if(st){ G.lastRoll = st; $("dres").hidden = false; $("dres").innerHTML = `<b>${st}</b>`; return {sum:st,doubles:false}; } }
  if(loc(p)) World.focusDice(); snd("dice"); const a = 1+Math.floor(Math.random()*6), b = 1+Math.floor(Math.random()*6);
  await W(World.roll(a,b,() => { snd("land"); buzz(12); })); G.lastRoll = a+b; $("dres").hidden = false; $("dres").innerHTML = `${a} + ${b} = <b>${a+b}</b>`; if(a===b){ snd("doubles"); toast(`${p.name} tirou dupla!`, p.color, 1000); }
  log(`${p.name} rolou ${a} + ${b} = ${a+b}${a===b?" (dupla)":""}.`); await T(p.human?260:380); return {sum:G.duel && !p.jail ? await duelSteps(idx,a,b) : a+b, doubles:a===b};
}
async function moveSteps(idx, steps){
  const p = G.players[idx], ms = steps > 13 ? 70 : 160; if(idx===G.turn){ G.ph = 1; G.mv = (p.pos+steps)%N; }
  for(let s=0;s<steps;s++){ p.pos = (p.pos+1)%N; const h = World.hop(idx,p.pos,ms); if(loc(p)) World.followTok(idx); else World.watch(idx); await W(h); snd("step"); if(p.pos===G.box && !G.duel){ openBox(idx); renderPlayers(); World.sync(G); touch(); } if(p.pos===0){ const e = evOf(), v = START_PAY+(e&&e.partida||0), ju = Math.round((p.loan||0)*.1), dv = dividend(idx); gain(idx,v-ju+dv); snd("start"); World.coins(0,20); floatAt(0,"+"+money(v-ju+dv),"up"); giveCard(idx); log(`${p.name} passou pela Partida e recebeu ${money(v)}${dv?`, mais ${money(dv)} de dividendos`:""}${ju?`, menos ${money(ju)} de juros`:""}.`,"g"); renderPlayers(); } }
  renderAll();
}
async function moveTo(idx, target){ const n = (target-G.players[idx].pos+N)%N; await moveSteps(idx, n||N); }
async function sendToJail(idx){ const p = G.players[idx]; snd("jail"); buzz(150); toast(`${p.name} foi para a delegacia`, p.color, 1800); log(`${p.name} foi para a delegacia.`,"b"); if(loc(p)) World.focus(JAIL,1.200); p.pos = JAIL; p.jail = 3; if(idx===G.turn && G.ph) G.ph = 3; await W(World.fly(idx,JAIL,p.color)); World.shake(); renderAll(); await T(500); }
async function moveAndLand(idx, n){ await moveSteps(idx,n); await landOn(idx); if(idx===G.turn) G.ph = 3; }
const settled = idx => { if(idx===G.turn && G.ph===2) G.ph = 3; }; // a parada já teve efeito: não repete se o comando mudar de mãos

/* G.ph diz em que ponto a vez está: 0 antes de rolar, 1 andando até G.mv, 2 parou e está resolvendo, 3 resolvido, 4 encerrada */
async function playTurn(){
  const idx = G.turn, p = cur(), ph = G.ph||0; if(ph===4) return; if(!ph){ G.doubles = 0; G.db = false; } setBanner(p, loc(p) && (NET.role || G.players.filter(loc).length===1) ? "Sua vez" : `Vez de ${p.name}`); World.release(); World.overview(); renderAll();
  if(p.human){ if(loc(p)){ viewer = idx; snd("turn"); buzz(40); } setActions([]); } else { setMsg("Pensando na jogada…"); setActions([]); if(!ph){ await T(420); await botTradeStep(idx); if(G.over||p.bankrupt) return; } }
  if(ph===1) await moveSteps(idx,(G.mv-p.pos+N)%N); if(ph===1 || ph===2){ await landOn(idx); G.ph = 3; if(G.over||p.bankrupt) return; }
  if(!ph){ await daily(idx); if(G.over||p.bankrupt) return;
    if(p.jail > 0){ const how = await jailChoice(idx); if(G.over||p.bankrupt) return;
      if(how==="roll"){ const r = await rollAnim(idx,false);
        if(r.doubles){ p.jail = 0; log(`${p.name} tirou dados iguais e saiu da delegacia.`,"g"); await moveAndLand(idx,r.sum); }
        else { p.jail--; if(p.jail===0){ log(`${p.name} falhou na terceira tentativa e pagou ${money(50)}.`,"b"); await raise(idx,50,"Fiança"); pay(idx,50,-1); if(!p.bankrupt && !G.over) await moveAndLand(idx,r.sum); } else { G.ph = 3; setMsg(`Não saiu. ${p.jail===1?"Resta 1 tentativa":`Restam ${p.jail} tentativas`}.`); await T(500); } }
        return finishTurn(idx); } renderAll(); } }
  while(!ph || G.db){ if(p.jail > 0) break; const r = await rollAnim(idx); G.db = r.doubles; if(r.doubles && ++G.doubles===3){ G.db = false; log("Três duplas seguidas: direto para a delegacia.","b"); G.ph = 3; await sendToJail(idx); break; }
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
  const p = G.players[idx]; if(G.over||p.bankrupt) return; if(p.human){ if(loc(p)) World.overview(); await W(ask(idx,"Construa, negocie ou passe a vez.",[{label:"Encerrar turno", value:1, cls:"main big primary"}])); } else { botBuild(idx); botBank(idx); await T(320); } G.ph = 4; checkGoals(); if(G.duel) duelCheck();
}
async function landOn(idx){
  if(G.over) return; if(idx===G.turn) G.ph = 2; const p = G.players[idx], i = p.pos, sq = BOARD[i]; World.landFx(idx,p.color); snd("land"); if(loc(p)) World.focus(i,1,!!sq.price); setMsg(`${sq.name}.`);
  if(sq.type==="tax"){ log(`${p.name} caiu em ${sq.name}: ${money(sq.amount)}.`,"b"); await raise(idx,sq.amount,sq.name); if(pay(idx,sq.amount,-1)) G.pot = (G.pot||0)+sq.amount; floatAt(i,"−"+money(sq.amount),"down"); renderAll(); await T(600); return; }
  if(sq.type==="gotojail") return sendToJail(idx); if(sq.type==="metro") return metroStop(idx); if(sq.type==="roleta") return roulette(idx); if(sq.type==="chance"||sq.type==="chest") return drawCard(idx,sq.type);
  if(sq.type==="free"){ const v = G.pot||0; settled(idx); if(v > 0){ G.pot = 0; gain(idx,v); snd("win"); World.coins(i,40); floatAt(i,"+"+money(v),"up"); log(`${p.name} levou o Pote do Feriadão: ${money(v)}!`,"g"); toast(`${p.name} levou o pote: ${money(v)}!`,p.color,2200); renderAll(); await T(900); } else log(`${p.name} curtiu o feriadão. O pote está vazio.`); return; }
  if(!sq.price){ await T(200); return; } const owner = G.owners[i];
  if(owner===-1){ if(!p.human) return botMaybeBuy(idx,i); await T(260); const v = await W2(dlg(idx,{k:"buy",i,fb:"bot"})); if(v==="bot") return botMaybeBuy(idx,i); if(v==="buy" && p.money >= priceFor(idx,i)) buy(idx,i); else await auction(i,idx); await T(550); return; }
  if(owner!==idx){ const rent = rentFor(i,G.lastRoll), o = G.players[owner]; if(rent > 0 && G.duel && G.pw[idx].on){ G.pw[idx].on = 0; snd("twistGood"); floatAt(i,"Blindado!","gold stamp"); toast(`${p.name} usou o Escudo e não pagou ${money(rent)}`,p.color,2000); log(`O Escudo de ${p.name} anulou ${money(rent)} de aluguel.`,"g"); renderAll(); await T(900); } else if(rent >= 60 && p.cards.includes("e")){ settled(idx); spendCard(p,"e"); snd("twistGood"); floatAt(i,"Escudo!","gold stamp"); toast(`O Escudo de ${p.name} anulou ${money(rent)}`,p.color,2000); log(`O Escudo de ${p.name} anulou ${money(rent)} de aluguel.`,"g"); renderAll(); await T(900); } else if(rent > 0){ log(`${p.name} pagou ${money(rent)} de aluguel a ${o.name} em ${sq.name}.`,p.human?"b":""); setMsg(`Aluguel de ${money(rent)} para ${o.name}.`); toast(`${p.name} paga ${money(rent)} a ${o.name}`,o.color); await raise(idx,rent,`Aluguel de ${sq.name}`); const paid = pay(idx,rent,owner); floatAt(i,"−"+money(rent),"down"); if(paid) market(sector(i),rent); await T(p.human?950:600); } else log(`${p.name} caiu em ${sq.name}, sem aluguel a pagar.`); }
  else { log(`${p.name} visitou a própria ${sq.name}.`); if(p.human) await offerBuild(idx,i); }
}
function buy(idx, i, price){
  const p = G.players[idx], sq = BOARD[i]; if(price==null){ price = priceFor(idx,i); if(p.cards.includes("c")){ spendCard(p,"c"); toast(`${p.name} usou o Cupom`,p.color,1400); } } settled(G.turn); gain(idx,-price); G.owners[i] = idx; snd("buy"); log(`${p.name} comprou ${sq.name} por ${money(price)}.`,"s"); toast(`${p.name} comprou ${sq.s||sq.name} por ${money(price)}`,p.color); floatAt(i,"Vendido!","gold stamp"); World.beam(i,p.color);
  if(sq.group && ownsGroup(idx,sq.group)){ groupSquares(sq.group).forEach(j => World.beam(j,p.color)); snd("twistGood"); log(`${p.name} fechou o grupo ${sq.group}!`,"g"); toast(`${p.name} fechou o grupo ${sq.group}!`,p.color,2000); } renderAll();
}
async function offerBuild(idx, i){ if(BOARD[i].type==="prop" && G.houses[i] < 5) await W(dlg(idx,{k:"build",i,fb:0})); }

/* ---------- Cartas ---------- */
const cardHTML = (kind,t) => `<div class="cd ${kind}"><div class="cb">${kind==="chance"?"?":"R$"}</div><div class="cf"><small>${kind==="chance"?"Sorte ou Revés":"Cofre Comunitário"}</small><p>${esc(t)}</p></div></div>`;
async function drawCard(idx, kind){
  const p = G.players[idx], deck = kind==="chance" ? G.chanceDeck : G.chestDeck, card = deck.shift(); deck.push(card); snd("card"); log(`${p.name} tirou uma carta: ${card.t}`);
  ev("C",idx,kind,card.t); if(loc(p)) await W(dlg(idx,{k:"card",deck:kind,t:card.t,fb:0})); else { const c = $("cardx"); c.innerHTML = cardHTML(kind,card.t); c.hidden = false; const w = p.human ? dlg(idx,{k:"card",deck:kind,t:card.t,fb:0}) : 0; await T(1700); c.hidden = true; if(w) await W(w); }
  const toPot = v => { G.pot = (G.pot||0)+v; };
  if(!(card.v < 0 && card.a==="money") && !["gamble","repairs","payEach"].includes(card.a)) settled(idx);
  switch(card.a){
    case "money": if(card.v >= 0){ gain(idx,card.v); snd("coin"); World.coins(p.pos,14); floatAt(p.pos,"+"+money(card.v),"up"); } else { await raise(idx,-card.v,"Carta"); if(pay(idx,-card.v,-1)) toPot(-card.v); floatAt(p.pos,"−"+money(-card.v),"down"); } break;
    case "gamble": { const win = Math.random() < .5; if(p.human) await W(dlg(idx,{k:"info",tag:"Aposta",title:win?"Deu cara: você ganhou!":"Deu coroa: você perdeu",sub:(win?"Receba ":"Pague ")+money(win?card.win:card.lose),fb:0})); log(`${p.name} ${win?"ganhou "+money(card.win):"perdeu "+money(card.lose)} na aposta.`,win?"g":"b"); if(win){ gain(idx,card.win); snd("coin"); } else { await raise(idx,card.lose,"Aposta"); if(pay(idx,card.lose,-1)) toPot(card.lose); } break; }
    case "swap": { const o = G.players.map((x,j)=>j).filter(j => j!==idx && !G.players[j].bankrupt && !G.players[j].jail).sort((a,b) => netWorth(b)-netWorth(a))[0]; if(o==null){ log("Ninguém para trocar de lugar."); break; } const q = G.players[o], a = p.pos, b = q.pos; p.pos = b; q.pos = a; toast(`${p.name} e ${q.name} trocam de lugar`,p.color); await W(Promise.all([World.fly(idx,b,p.color),World.fly(o,a,q.color)])); renderAll(); if(a!==b) await landOn(idx); break; }
    case "freebuild": { const l = BOARD.map((x,j)=>j).filter(j => BOARD[j].type==="prop" && G.owners[j]===idx && !G.mortgaged[j] && ownsGroup(idx,BOARD[j].group) && G.houses[j] < 5 && G.houses[j] <= Math.min(...groupHouses(BOARD[j].group))).sort((a,b) => baseRent(b)-baseRent(a)); if(!l.length){ log("Sem grupo completo, a reforma não se aplica."); break; } const j = l[0]; G.houses[j]++; log(`${p.name} ganhou ${buildName(j,G.houses[j])} em ${BOARD[j].name}!`,"g"); toast(`Obra grátis em ${BOARD[j].s||BOARD[j].name}`,p.color); snd("build"); break; }
    case "losebuild": { const l = BOARD.map((x,j)=>j).filter(j => G.houses[j] > 0 && canSell(idx,j)); if(!l.length){ log("Nenhuma obra para embargar."); break; } G.houses[l[0]]--; log(`Obra embargada: ${p.name} perdeu uma construção em ${BOARD[l[0]].name}.`,"b"); toast(`Obra embargada em ${BOARD[l[0]].s||BOARD[l[0]].name}`,p.color); snd("pay"); break; }
    case "move": await moveTo(idx,card.v); await landOn(idx); break;
    case "steps": { const n = Math.abs(card.v), d = Math.sign(card.v); for(let k=0;k<n;k++){ p.pos = (p.pos+d+N)%N; await W(World.hop(idx,p.pos,190)); snd("step"); } renderAll(); await landOn(idx); break; }
    case "jail": await sendToJail(idx); break;
    case "jailfree": p.jailFree++; break;
    case "repairs": { let t = 0; BOARD.forEach((s,j) => { if(G.owners[j]===idx) t += G.houses[j]===5 ? card.v2 : G.houses[j]*card.v; }); if(t > 0){ await raise(idx,t,"Reparos"); if(pay(idx,t,-1)) toPot(t); } else log(`${p.name} não tem construções para reparar.`); break; }
    case "collectEach": for(let j=0;j<G.players.length;j++) if(j!==idx && !G.players[j].bankrupt && !G.over){ await raise(j,card.v,`Pagamento a ${p.name}`); pay(j,card.v,idx); } break;
    case "payEach": { const o = G.players.map((x,j)=>j).filter(j => j!==idx && !G.players[j].bankrupt); await raise(idx,card.v*o.length,"Carta"); for(const j of o) if(!p.bankrupt) pay(idx,card.v,j); break; }
    case "nearestRail": { const t = RAILS.find(r => r > p.pos) ?? RAILS[0]; await moveTo(idx,t); const o = G.owners[t]; if(o >= 0 && o!==idx){ const v = rentFor(t,G.lastRoll)*2; log(`${p.name} pagou o dobro: ${money(v)}.`,"b"); await raise(idx,v,"Aluguel em dobro"); if(pay(idx,v,o)) market(0,v); } else await landOn(idx); break; }
  }
  renderAll(); if(!G.over) await T(450);
}

/* ============================ IA ============================
   Cada posição vira um número (posVal): caixa, imóveis, grupos e o aluguel esperado pela chance real de
   alguém cair em cada casa. Comprar, dar lance e negociar comparam o "antes" com o "depois" dos dois lados. */
const PROB = (() => { const v = new Array(N).fill(0); let p = 0, x = 12345; const d = () => { x = (x*1103515245+12345)&0x7fffffff; return 1+Math.floor(x/0x7fffffff*5.9999); }; for(let k=0;k<60000;k++){ p = (p+d()+d())%N; v[p]++; if(p===3*JAIL){ p = JAIL; v[JAIL]++; } } return v.map(n => n/60000); })();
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
  const r = RAILS.filter(i => own[i]===idx), u = UTILS.filter(i => own[i]===idx); if(r.length) v += r.reduce((t,i) => t+(G.mortgaged[i]?70:150),0) + r.reduce((t,i) => t+PROB[i],0)*RAIL_RENT[r.length]*foes*HZ*.8; if(u.length) v += u.reduce((t,i) => t+(G.mortgaged[i]?55:115),0)+[0,0,90,190][u.length];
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
  const l = lvOf(idx), base = LEVELS[l].reserve; if(l==="easy") return base; const p = G.players[idx]; let worst = 0, exp = 0; for(let d=2;d<=12;d++){ const i = (p.pos+d)%N, o = G.owners[i], w = (6-Math.abs(7-d))/36; if(o >= 0 && o!==idx){ const r = rentFor(i,7); exp += r*w; if(w > .05) worst = Math.max(worst,r); } }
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
  const p = G.players[idx], spare = BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx && bare(i) && !(BOARD[i].group && GSQ[BOARD[i].group].every(j => G.owners[j]===idx))), res = botReserve(idx)*.5; let best = null; G.nope = G.nope||{};
  for(const o of aliveIdx()){ if(o===idx) continue; const q = G.players[o];
    const want = BOARD.map((s,i)=>i).filter(i => G.owners[i]===o && bare(i) && (BOARD[i].group ? GSQ[BOARD[i].group].some(j => G.owners[j]===idx) && !GSQ[BOARD[i].group].every(j => G.owners[j]===o) : BOARD[i].type==="rail" && RAILS.some(j => G.owners[j]===idx)));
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
  const p = G.players[idx], sq = BOARD[i], l = lvOf(idx), val = valueIf(idx,i), r = botReserve(idx)*.6; if(l!=="easy" && val >= sq.price*1.600) while(p.money < sq.price+60 && credit(idx) >= 100) loanStep(idx,1);
  let want = p.money >= sq.price && val >= sq.price && (p.money-sq.price >= r || (val >= sq.price*1.700 && p.money-sq.price >= 20)); if(l==="easy" && Math.random() < .25) want = false;
  if(!want && l==="hard" && val >= sq.price*1.700 && p.money < sq.price && liquid(idx)-60 > sq.price) { cashUp(idx,sq.price); want = p.money >= sq.price; }
  if(want){ buy(idx,i); await T(750); } else { log(`${p.name} não quis ${sq.name}.`); await auction(i,idx); }
}
function botMaxBid(idx, i){ const p = G.players[idx], f = {easy:.7,normal:.92,hard:1}[lvOf(idx)]; return Math.min(valueIf(idx,i)*f*(.94+Math.random()*.1),p.money-botReserve(idx)*.35); }
/* Levanta dinheiro sacrificando primeiro o que rende menos */
function cashUp(idx, need){
  const p = G.players[idx]; G.stk.forEach((v,k) => { if(p.money < need && p.sh[k]) tradeStock(idx,k,-Math.min(p.sh[k],Math.ceil((need-p.money)/v))); }); for(let k=0;k<120 && p.money < need;k++){ const o = []; BOARD.forEach((s,i) => { if(G.owners[i]!==idx) return; if(canMortgage(idx,i)) o.push({i,m:1,c:(s.group ? PROB[i]*baseRent(i)*(ownsGroup(idx,s.group)?12:1) : 1.200)/s.price}); if(canSell(idx,i)) o.push({i,m:0,c:PROB[i]*baseRent(i)*(RENT_MULT[G.houses[i]]-RENT_MULT[G.houses[i]-1])/(GROUPS[s.group].house/2)}); }); if(!o.length) break;
    o.sort((a,b) => a.c-b.c); const {i,m} = o[0]; if(m){ G.mortgaged[i] = true; gain(idx,BOARD[i].price/2); log(`${p.name} hipotecou ${BOARD[i].name}.`,"b"); } else { G.houses[i]--; gain(idx,GROUPS[BOARD[i].group].house/2); log(`${p.name} vendeu uma construção em ${BOARD[i].name}.`,"b"); } }
  while(p.money < need && credit(idx) >= 100) loanStep(idx,1);
}
function botBuild(idx){
  const p = G.players[idx], l = lvOf(idx), res = botReserve(idx)*(l==="hard"?.75:1);
  for(let k=0;k<15;k++){ const o = BOARD.map((s,i)=>i).filter(i => canBuild(idx,i) && (l==="easy" || ownsGroup(idx,BOARD[i].group) || p.money > 1100)); if(!o.length) break;
    const roi = i => { const n = G.houses[i], t = n < 3 && ownsGroup(idx,BOARD[i].group) ? 3 : n+1; return PROB[i]*baseRent(i)*(RENT_MULT[t]-RENT_MULT[n])/((t-n)*buildCost(i)); }; o.sort((a,b) => roi(b)-roi(a)); if(p.money-buildCost(o[0]) < res+30) break; if(evOf() && evOf().cost > 1 && l!=="easy" && p.money < 900) break; buildHouse(idx,o[0]); }
  BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx && G.mortgaged[i]).sort((a,b) => (BOARD[b].group&&ownsGroup(idx,BOARD[b].group)?1:0)-(BOARD[a].group&&ownsGroup(idx,BOARD[a].group)?1:0)).forEach(i => { if(p.money > unmortgageCost(i)+res+120) unmortgage(idx,i); });
}
/* Vale sair da delegacia? Só se há o que comprar ou o tabuleiro não está perigoso */
function botJail(idx){ const p = G.players[idx], free = BOARD.filter((s,i) => s.price && G.owners[i]===-1).length; let ex = 0; for(let d=2;d<=12;d++){ const i = (JAIL+d)%N, o = G.owners[i]; if(o >= 0 && o!==idx) ex += rentFor(i,7)*(6-Math.abs(7-d))/36; } const go = lvOf(idx)==="easy" ? true : free >= 5 || ex < 45; return !go ? "roll" : p.jailFree > 0 ? "card" : p.money > 50+botReserve(idx)*.5 ? "pay" : "roll"; }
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
        if(p.human){ snd("turn"); if(!p.remote){ viewer = j; v = await W2(hold(j,() => renderAuc(next),-1)); } else v = await W2(prompt(j,{k:"bid",i,next,fb:-1},okv)); if(v===-1) v = next <= max[j] ? next : 0; if(!okv(v)) v = 0; }
        else { await T(430); if(next <= max[j] && next <= p.money) v = max[j]-next > 160 && Math.random() < .35 ? next+50 : next; }
        if(v){ a.bid = v; a.lead = j; a.talk[j] = money(v); log(`${p.name} deu um lance de ${money(v)}.`); snd("bid"); buzz(15); } else { a.act = a.act.filter(x => x!==j); a.talk[j] = "Saiu"; } show(-1); } }
    if(a.lead >= 0){ snd("gavel"); a.talk[a.lead] = "Levou!"; show(-1); await T(800); } }
  finally{ if(G && G.au===a) G.au = null; if(G) renderAuc(); }
  if(a.lead >= 0) buy(a.lead,i,a.bid); else { settled(G.turn); log(`Leilão sem lances. ${sq.name} continua com o banco.`); toast("Leilão sem lances","#33546b"); } await T(650);
}
async function W2(p){ const g = G, v = await p; if(G!==g) throw CANCEL; return v; }

/* Tudo que tem dono pode ser negociado, a qualquer momento: as obras e a hipoteca vão junto com o imóvel */
const tradable = i => G.owners[i] >= 0, bare = i => tradable(i) && (!BOARD[i].group || groupHouses(BOARD[i].group).every(h => h===0));
const freeCash = i => G.players[i].money-(G.au && G.au.lead===i ? G.au.bid : 0); // o lance que está ganhando fica reservado
const emptySide = () => ({props:[], cash:0, card:false});
function tradeValid(f, r, give, get){ // give: de f para r · get: de r para f
  const pf = G.players[f], pr = G.players[r];
  if(pf.bankrupt || pr.bankrupt) return false;
  if(!give.props.every(i => G.owners[i] === f && tradable(i))) return false;
  if(!get.props.every(i => G.owners[i] === r && tradable(i))) return false;
  if(give.cash > Math.max(0,freeCash(f)) || get.cash > Math.max(0,freeCash(r))) return false;
  if((give.card && pf.jailFree < 1) || (get.card && pr.jailFree < 1)) return false;
  return give.props.length + get.props.length + give.cash + get.cash + (give.card?1:0) + (get.card?1:0) > 0;
}
const sideText = s => { const a = s.props.map(i => BOARD[i].s||BOARD[i].name); if(s.cash) a.push(money(s.cash)); if(s.card) a.push("habeas corpus"); return a.length ? a.join(", ") : "nada"; };
function execTrade(f, r, give, get){
  if(!tradeValid(f,r,give,get)) return false; G.deals = (G.deals||0)+1; give.props.forEach(i => G.owners[i] = r); get.props.forEach(i => G.owners[i] = f); gain(f,get.cash-give.cash); gain(r,give.cash-get.cash); const A = G.players[f], B = G.players[r];
  if(give.card){ A.jailFree--; B.jailFree++; } if(get.card){ B.jailFree--; A.jailFree++; } log(`Negócio fechado: ${A.name} dá ${sideText(give)}; ${B.name} dá ${sideText(get)}.`,"s"); toast(`${A.name} e ${B.name} fecharam negócio`,A.color,2000); snd("trade"); give.props.forEach(i => World.beam(i,B.color)); get.props.forEach(i => World.beam(i,A.color)); if(give.cash) World.transfer(f,r); if(get.cash) World.transfer(r,f); renderAll(); return true;
}
const gcol = i => BOARD[i].group ? COLORS[BOARD[i].group] : BOARD[i].type==="rail" ? "#33546b" : "#1c9aa8";
const extra = i => G.mortgaged[i] ? "<small>Hipotecado</small>" : G.houses[i] ? `<small>${buildName(i,G.houses[i])}</small>` : "";
const itemList = s => { const a = s.props.map(i => `<div class="ti" style="--g:${gcol(i)}"><img src="${World.thumb.land[i]}" alt=""><b>${esc(BOARD[i].s||BOARD[i].name)}${extra(i)}</b></div>`); if(s.cash) a.push(`<div class="ti cash"><b>${money(s.cash)}</b></div>`); if(s.card) a.push('<div class="ti cash"><b>Habeas corpus</b></div>'); return a.join("") || '<p class="desc">Nada</p>'; };
const twoCols = (a,x,b,y) => `<div class="tcols"><div class="tcol"><h4>${a}</h4>${itemList(x)}</div><div class="tcol"><h4>${b}</h4>${itemList(y)}</div></div>`;
const lines = new WeakMap(); // propostas para a mesma pessoa esperam em fila
/* Proposta que chega à mesa: robô avalia, pessoa decide no aparelho dela */
async function propose(f, to, give, get){
  const A = G.players[f], q = G.players[to]; if(!A || !q || !tradeValid(f,to,give,get)){ toast("Essa troca não vale mais","#33546b"); return false; }
  if(q.human){ const g = G, line = lines.get(g)||{}; lines.set(g,line); const before = line[to]; let next; line[to] = new Promise(res => { next = res; }); if(before){ toast(`${q.name} já avalia outra proposta. A de ${A.name} é a próxima.`,"#33546b"); await before; } let v = 0; try{ if(G!==g || g.over || !tradeValid(f,to,give,get)) return false; const e = evalOffer(to,f,give,get); v = await dlg(to,{k:"offer",from:f,give,get,warn:e.closes||"",mine:e.mine||"",fb:0}); if(G!==g) return false; } finally{ next(); } if(v===1 && execTrade(f,to,give,get)) return true; toast(`${q.name} recusou a proposta de ${A.name}`,q.color,1800); log(`${q.name} recusou a proposta de ${A.name}.`); return false; }
  const e = evalOffer(to,f,give,get); if(e.ok && execTrade(f,to,give,get)) return true; toast(`${q.name}: ${reply(to,e)}`,q.color,2200); return false;
}
/* Mesa de negociação: conversa com o rival, pergunta de preço, contrapropostas e paciência limitada */
async function openTrade(pre){
  if(!G || G.over) return; const me = viewer, A = G.players[me]; if(!A || A.bankrupt) return; const rivals = G.players.map((p,i)=>i).filter(i => i!==me && !G.players[i].bankrupt); if(!rivals.length) return; pre = pre && rivals.includes(pre.to) ? {give:emptySide(),get:emptySide(),...pre} : null;
  const cp = s => ({props:s.props.slice(),cash:s.cash,card:s.card}); let to = pre ? pre.to : rivals[0], give = pre ? cp(pre.give) : emptySide(), get = pre ? cp(pre.get) : emptySide(), el, talk = "", offer = null, shut;
  const bot = () => { const q = G.players[to]; return !q.human && (!q.remote || q.away); }, hi = () => { const q = G.players[to]; if(!bot()) return `${q.name} recebe a proposta e decide.`; const w = BOARD.map((s,i)=>i).filter(i => G.owners[i]===me && tradable(i) && BOARD[i].group && GSQ[BOARD[i].group].filter(j => G.owners[j]===to).length===GSQ[BOARD[i].group].length-1)[0]; return w!=null ? `Tenho interesse em ${sn(w)}. O que você quer?` : "Escolha o que interessa e me diga o que oferece."; };
  const refresh = () => { const ok = tradeValid(me,to,give,get), m = el.querySelector(".mood"), q = G.players[to]; el.querySelector("#propose").disabled = !ok; el.querySelector("#price").hidden = !bot(); el.querySelector("#price").disabled = !get.props.length; el.querySelectorAll("[data-out]").forEach(o => { o.textContent = money((o.dataset.out==="give"?give:get).cash); }); el.querySelectorAll("input[type=range]").forEach(x => { x.value = (x.dataset.k==="give"?give:get).cash; }); el.querySelectorAll(".tp").forEach(b => b.setAttribute("aria-pressed",(b.dataset.k==="give"?give:get).props.includes(+b.dataset.i)));
    const e = ok ? evalOffer(to,me,give,get) : null, mine = ok ? evalOffer(me,to,get,give) : null; el.querySelector(".say").textContent = talk||hi(); const co = el.querySelector("#take"); co.hidden = !offer; m.hidden = !ok || !bot(); if(ok){ const pc = e.ok ? 100 : Math.max(6,Math.min(92,92+(e.net-e.th)/e.vol*70)); m.className = "mood "+(e.ok?"yes":""); m.innerHTML = `<i style="width:${pc}%"></i><span>${e.ok?"Aceitaria":pc > 70?"Quase lá":pc > 35?"Longe de aceitar":"Sem chance"}</span>`; }
    const w = el.querySelector("#warn"), t = !ok ? "" : e.closes ? `Você fecha o grupo ${e.closes}!` : mine.closes ? `Cuidado: ${q.name} fecha o grupo ${mine.closes}.` : mine.me < -mine.vol*.5 ? "Cuidado: você perde valor nesta troca." : ""; w.textContent = t; w.hidden = !t; w.classList.toggle("good",ok && !!e.closes); };
  const change = () => { talk = ""; offer = null; refresh(); };
  const render = () => { const col = (t,idx,k) => { const p = G.players[idx], l = BOARD.map((s,i)=>i).filter(i => G.owners[i]===idx); return `<div class="tcol"><h4>${t}</h4><div class="tgrid">${l.map(i => `<button class="tp" data-k="${k}" data-i="${i}" style="--g:${gcol(i)}" ><img src="${World.thumb.land[i]}" alt=""><b>${esc(sn(i))}${extra(i)}</b></button>`).join("")||'<p class="desc">Sem imóveis</p>'}</div><label class="tc"><span>Dinheiro <b data-out="${k}">R$ 0</b></span><input type="range" min="0" max="${Math.floor(Math.max(0,freeCash(idx))/10)*10}" step="10" data-k="${k}"></label>${p.jailFree?`<label class="ck"><input type="checkbox" data-k="${k}" ${(k==="give"?give:get).card?"checked":""}> Habeas corpus</label>`:""}</div>`; };
    el.querySelector(".mbody").innerHTML = `<div class="who">${rivals.map(i => `<button class="wp ${i===to?"on":""}" data-to="${i}" style="--c:${G.players[i].color}"><span class="av">${face(G.players[i])}</span>${esc(G.players[i].name)}<small>${G.players[i].human?"Pessoa":trait(i).tag}</small></button>`).join("")}</div><div class="talk" style="--c:${G.players[to].color}"><p class="say" role="status"></p><button class="btn sm main" id="take" hidden>Aceitar contraproposta</button></div><div class="mood"></div><p class="tip" id="warn" hidden></p><div class="tcols">${col("Você oferece",me,"give")}${col(esc(G.players[to].name)+" entrega",to,"get")}</div>`;
    el.querySelectorAll("[data-to]").forEach(b => b.onclick = () => { to = +b.dataset.to; give = emptySide(); get = emptySide(); talk = ""; offer = null; render(); }); const sd = e => e.dataset.k==="give" ? give : get; el.querySelectorAll(".tp").forEach(b => b.onclick = () => { const x = sd(b), i = +b.dataset.i; x.props = x.props.includes(i) ? x.props.filter(y => y!==i) : [...x.props,i]; change(); });
    el.querySelectorAll("input[type=range]").forEach(x => x.oninput = () => { sd(x).cash = +x.value; change(); }); el.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = () => { sd(c).card = c.checked; change(); }); el.querySelector("#take").onclick = () => { if(!offer) return; give = cp(offer.give); get = cp(offer.get); offer = null; go(); }; refresh(); };
  const go = () => { if(!tradeValid(me,to,give,get)) return; const q = G.players[to]; if(bot()){ const e = evalOffer(to,me,give,get); if(!e.ok){ offer = counter(to,me,give,get); talk = reply(to,e)+(offer?" "+offer.say:""); snd("pay"); return refresh(); } }
    shut("sent"); if(G.guest){ send("trade",{to,give,get}); if(!bot()) toast(`Proposta enviada a ${q.name}`,q.color); } else propose(me,to,give,get); };
  const price = () => { offer = counter(to,me,give,get); if(evalOffer(to,me,give,get).ok) talk = "Do jeito que está eu já aceito."; else if(offer) talk = offer.say; else { const e = evalOffer(to,me,give,get); talk = e.breaks ? "Meu grupo completo não está à venda." : "Você não tem nada que me convença agora."; } refresh(); };
  await modal({title:"Negociar",dismiss:true,cls:"wide trade",buttons:[{label:"Fechar",value:false},{label:"Quanto você quer?",id:"price",fn:price},{label:"Propor",cls:"main",id:"propose",fn:go}],onMount:(d,c) => { el = d; shut = c; render(); }});
}

/* ---------- Cartas na manga ----------
   Ficam com o jogador (até 3) como letras em p.cards. Escudo e Cupom agem sozinhos; as outras são usadas antes de rolar. */
const POWER = {e:{n:"Escudo",d:"Anula sozinho o próximo aluguel de R$ 60 ou mais.",auto:1}, c:{n:"Cupom",d:"Sua próxima compra no banco sai pela metade do preço, sozinho.",auto:1}, d:{n:"Dado viciado",d:"Escolha quantas casas andar, de 1 a 6, em vez de rolar."}, p:{n:"PIX coletivo",d:"Cada rival paga R$ 80 a você."}, n:{n:"Denúncia",d:"Mande um rival para a delegacia."}, o:{n:"Obra relâmpago",d:"Ganhe um nível de obra no seu melhor imóvel."}};
const HAND = 3, spendCard = (p, c) => { p.cards = p.cards.replace(c,""); };
function giveCard(idx, c = pick(Object.keys(POWER))){ const p = G.players[idx]; if(G.duel || p.bankrupt || p.cards.length >= HAND) return ""; p.cards += c; log(`${p.name} ganhou uma carta na manga.`,"g"); if(loc(p)) toast(`Carta na manga: ${POWER[c].n}`,p.color,1600); return c; }
const freeRivals = idx => aliveIdx().filter(j => j!==idx && !G.players[j].jail);
const usable = (idx, c) => c==="n" ? freeRivals(idx).length > 0 : c==="o" ? freeSpot(idx)!=null : !POWER[c].auto;
/* Devolve quantas casas andar, se a carta foi o Dado viciado */
async function usePower(idx, v){
  const p = G.players[idx], c = String(v||"")[0], n = +String(v||"").slice(1); if(!POWER[c] || !p.cards.includes(c) || !usable(idx,c)) return 0; if(c==="d" && !(n >= 1 && n <= 6)) return 0; if(c==="n" && !freeRivals(idx).includes(n)) return 0;
  spendCard(p,c); snd("event"); toast(`${p.name} usou ${POWER[c].n}`,p.color,1700); log(`${p.name} usou a carta ${POWER[c].n}.`,"s"); renderAll(); await T(500);
  if(c==="d") return n; if(c==="p"){ for(const j of aliveIdx()) if(j!==idx && !G.over) pay(j,80,idx); } else if(c==="n") await sendToJail(n); else if(c==="o"){ const i = freeSpot(idx); if(i!=null){ G.houses[i]++; snd("build"); World.beam(i,p.color); floatAt(i,"Obra grátis","gold stamp"); log(`${p.name} ergueu ${buildName(i,G.houses[i])} em ${BOARD[i].name} sem pagar.`,"g"); } }
  renderAll(); await T(400); return 0;
}
/* O robô usa a carta quando ela rende de verdade */
function botPower(idx){
  const p = G.players[idx], has = c => p.cards.includes(c) && usable(idx,c); if(lvOf(idx)==="easy" && Math.random() < .6) return ""; if(has("o")) return "o"; if(has("p")) return "p";
  if(has("n")){ const t = freeRivals(idx).sort((a,b) => netWorth(b)-netWorth(a))[0]; if(netWorth(t) > netWorth(idx)) return "n"+t; }
  if(has("d")){ const sc = k => { const i = (p.pos+k)%N, s = BOARD[i], o = G.owners[i]; if(s.type==="gotojail") return -200; if(s.type==="tax") return -s.amount; if(s.type==="free") return G.pot||0; if(!s.price) return 0; return o===-1 ? (p.money > s.price+80 ? valueIf(idx,i)-s.price : 0) : o===idx ? 0 : -rentFor(i,k); }; const b = [1,2,3,4,5,6].map(k => ({k,v:sc(k)+(G.box===(p.pos+k)%N?150:0)})).sort((a,z) => z.v-a.v)[0]; if(b.v > 90) return "d"+b.k; }
  return "";
}
const pickPower = idx => { const p = G.players[idx], cs = [...new Set(p.cards)], act = c => c==="d" ? `<div class="pks">${[1,2,3,4,5,6].map(k => `<button data-v="d${k}"><b>${k}</b>${esc(sn((p.pos+k)%N))}</button>`).join("")}</div>` : c==="n" ? `<div class="pks">${freeRivals(idx).map(j => `<button data-v="n${j}"><b>${esc(G.players[j].name)}</b></button>`).join("")}</div>` : usable(idx,c) ? `<div class="pks"><button data-v="${c}"><b>Usar agora</b></button></div>` : "";
  return modal({title:"Cartas na manga",sub:"Uma por vez de jogar. Você guarda até 3.",dismiss:true,cls:"wide",body:`<div class="golpes">${cs.map(c => `<div class="pw"><b>${POWER[c].n}</b> ${POWER[c].d}${c==="o" && !usable(idx,c)?" Agora não há onde construir.":""}${act(c)}</div>`).join("")}</div>`,buttons:[{label:"Voltar",value:""}],onMount:(d,close) => d.querySelectorAll("[data-v]").forEach(b => b.onclick = () => close(b.dataset.v))}).then(v => v||""); };
/* ---------- Caixa surpresa: fica no tabuleiro até alguém passar ou parar nela ---------- */
function dropBox(){ if(G.duel) return; const l = BOARD.map((x,i) => i).filter(i => i%SIDE && !G.players.some(p => p.pos===i)); G.box = pick(l); log(`Uma caixa surpresa apareceu em ${sn(G.box)}.`,"s"); toast(`Caixa surpresa em ${sn(G.box)}! Quem passar leva.`,"#8b5cd6",2200); }
function openBox(idx){ const p = G.players[idx], i = G.box; G.box = -1; snd("win"); World.coins(i,24); if(p.cards.length < HAND && Math.random() < .45){ const c = giveCard(idx); floatAt(i,"Carta!","gold stamp"); toast(`${p.name} abriu a caixa e ganhou uma carta`,p.color,1800); return c; } const v = pick([100,150,200,250,300,500])*(evOf()&&evOf().box||1); gain(idx,v); floatAt(i,"+"+money(v),"up"); log(`${p.name} abriu a caixa surpresa: ${money(v)}.`,"g"); toast(`${p.name} abriu a caixa: ${money(v)}!`,p.color,1800); }
const priceFor = (idx, i) => Math.round(BOARD[i].price*(evOf()&&evOf().buy||1)*(G.players[idx].cards.includes("c")?.5:1));
/* ---------- Votação: a mesa inteira decide, cada um no seu aparelho ---------- */
async function votacao(title, sub, a, b, bot, done){
  snd("event"); log(`Votação: ${title}.`,"s"); toast(`Votação: ${title}`,"#0b6477",1600); const who = aliveIdx(), q = k => dlg(k,{k:"dil",title,sub,a,b,who:nm(k),vote:1,fb:+bot(k)}), out = {}; setMsg("A mesa está votando…");
  const far = who.filter(k => G.players[k].human && G.players[k].remote).map(async k => { out[k] = +await q(k); }); for(const k of who) if(loc(G.players[k])) out[k] = +await W2(q(k)); else if(!G.players[k].human) out[k] = +bot(k); await W(Promise.all(far)); if(far.length < who.length) await T(500);
  const y = who.filter(k => out[k]===1).length, n = who.length-y, pass = y > n; return {title:`${title}: ${pass?b:a}`, text:`${y > n ? y+" a "+n : n+" a "+y}${y===n?", e o empate mantém tudo como está":""}. ${done(pass)}`, who, bad:false};
}

/* ---------- Eventos e reviravoltas ---------- */
const evOf = () => EVENTS.find(e => G && G.event && e.id===G.event.id);
const evMult = i => { const e = evOf(); return e && e.mult ? e.mult(i,G) : 1; };
const aliveIdx = () => G.players.map((p,i)=>i).filter(i => !G.players[i].bankrupt);
const flashSq = i => World.beam(i,"#ff5a3c");
const nm = idx => G.players[idx].name, byWorth = () => aliveIdx().sort((a,b) => netWorth(b)-netWorth(a));
/* Peças comuns das reviravoltas */
const pickSq = f => { const l = BOARD.map((x,i) => i).filter(f); return l.length ? pick(l) : null; };
const toPot = (k, v) => { if(pay(k,v,-1)) G.pot = (G.pot||0)+v; };
const freeSpot = k => { const l = owned(k).filter(i => BOARD[i].type==="prop" && !G.mortgaged[i] && (ownsGroup(k,BOARD[i].group) ? G.houses[i] < 5 && G.houses[i] <= Math.min(...groupHouses(BOARD[i].group)) : G.houses[i] < 2)).sort((a,b) => baseRent(b)-baseRent(a)); return l.length ? l[0] : null; };
/* Dilema: opção segura (0) ou ousada (1). O robô decide pelo temperamento; quem está online recebe a pergunta no próprio aparelho */
async function dilema(k, title, sub, safeT, boldT, odds, done, botBold){
  const p = G.players[k]; snd("event"); log(`${title}: ${p.name} precisa decidir.`,"s"); let v;
  if(p.human) v = await W2(dlg(k,{k:"dil",title,sub,a:safeT,b:boldT,who:p.name,fb:0})); else { toast(`${title}: ${p.name} está decidindo…`,p.color,1300); await T(1100); v = botBold!=null ? +botBold : p.money > 500 && Math.random() < .5 ? 1 : 0; }
  const win = v===1 ? Math.random() < odds : null, text = done(win); return {title, text, who:[k], bad:win===false};
}
const TWISTS = [
  {run(){ const idx = pick(aliveIdx()), v = pick([300,500,800,1000]); gain(idx, v);
    return {title:"Loteria!", text:`${nm(idx)} acertou a quina e ganhou ${money(v)}!`, who:[idx]}; }},
  {run(){ const idx = byWorth()[0], v = pick([300,400,500]); if(pay(idx, v, -1)) G.pot = (G.pot || 0) + v;
    return {title:"Operação da Polícia Federal", text:`${nm(idx)}, o mais rico da mesa, pagou ${money(v)} de multa. O valor vai para o Pote do Feriadão.`, who:[idx], bad:true}; }},
  {run(){ const who = aliveIdx(); who.forEach(idx => { const l = Math.round(G.players[idx].money * .15 / 10) * 10; if(l > 0) gain(idx, -l); }); G.stk = G.stk.map(v => Math.max(20,Math.round(v*.7/5)*5));
    return {title:"Crash na Bolsa", text:"Todo mundo perdeu 15% do caixa e as ações caíram 30%.", who, bad:true}; }},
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
    return {title:"Troca de lugares!", text:`${nm(a)} e ${nm(b)} trocaram de posição no tabuleiro.`, who:[a,b]}; }},
  /* --- cidade e imóveis --- */
  {run(){ const i = pickSq(j => G.owners[j] >= 0 && !G.mortgaged[j]); if(i==null) return null; const o = G.owners[i], v = 150+baseRent(i)*5; gain(o,v); flashSq(i); floatAt(i,"+"+money(v),"up");
    return {title:"Viralizou!", text:`Um vídeo em ${BOARD[i].name} bateu 10 milhões de visualizações. ${nm(o)} ganhou ${money(v)}.`, who:[o]}; }},
  {run(){ const i = pickSq(j => BOARD[j].group && G.owners[j] >= 0); if(i==null) return null; const o = G.owners[i]; gain(o,200); World.coins(i,16);
    return {title:"Capivaras na piscina", text:`Uma família de capivaras se mudou para ${BOARD[i].name}. Os turistas adoraram e ${nm(o)} ganhou ${money(200)}.`, who:[o]}; }},
  {run(){ const l = shuffle(aliveIdx()).sort((a,b) => netWorth(a)-netWorth(b)), idx = l.find(k => freeSpot(k)!=null); if(idx==null) return null; const i = freeSpot(idx); G.houses[i]++; World.beam(i,G.players[idx].color); floatAt(i,"Obra grátis","gold stamp");
    return {title:"Mutirão dos vizinhos", text:`A vizinhança ajudou ${nm(idx)} e ergueu ${buildName(i,G.houses[i])} em ${BOARD[i].name}, de graça.`, who:[idx]}; }},
  {run(){ const i = pickSq(j => G.houses[j] > 0 && canSell(G.owners[j],j)); if(i==null) return null; const o = G.owners[i]; G.houses[i]--; flashSq(i); floatAt(i,"Embargada","down");
    return {title:"Fiscal na obra", text:`Faltava uma assinatura: ${BOARD[i].name}, de ${nm(o)}, perdeu um nível de construção.`, who:[o], bad:true}; }},
  {run(){ const n = k => owned(k).reduce((t,j) => t+G.houses[j],0), idx = aliveIdx().sort((a,b) => n(b)-n(a))[0]; if(!n(idx)) return null; const v = Math.min(400,n(idx)*40); toPot(idx,v);
    return {title:"Vazamento geral", text:`Canos estouraram nos prédios de ${nm(idx)}. O conserto custou ${money(v)}.`, who:[idx], bad:true}; }},
  {run(){ const ok = j => BOARD[j].type==="prop" && G.owners[j] >= 0 && !G.houses[j] && !G.mortgaged[j] && !ownsGroup(G.owners[j],BOARD[j].group) && !groupHouses(BOARD[j].group).some(Boolean), a = pickSq(ok); if(a==null) return null; const b = pickSq(j => ok(j) && G.owners[j]!==G.owners[a] && Math.abs(BOARD[j].price-BOARD[a].price) <= 60); if(b==null) return null;
    const A = G.owners[a], C = G.owners[b]; G.owners[a] = C; G.owners[b] = A; World.beam(a,G.players[C].color); World.beam(b,G.players[A].color);
    return {title:"Confusão no cartório", text:`Trocaram as escrituras: ${sn(a)} agora é de ${nm(C)} e ${sn(b)} é de ${nm(A)}.`, who:[A,C], bad:true}; }},
  {run(){ const l = BOARD.map((x,j) => j).filter(j => BOARD[j].type==="prop" && G.owners[j]===-1).sort((a,b) => BOARD[a].price-BOARD[b].price); if(!l.length || G.round < 4) return null; const idx = byWorth().pop(), i = l[0]; G.owners[i] = idx; World.beam(i,G.players[idx].color); floatAt(i,"Usucapião","gold stamp");
    return {title:"Usucapião", text:`${nm(idx)} cuidou de ${BOARD[i].name} por anos e ganhou a escritura de graça.`, who:[idx]}; }},
  {async run(){ const i = pickSq(j => BOARD[j].price && G.owners[j]===-1); if(i==null) return null; snd("gavel"); toast(`Leilão relâmpago: ${BOARD[i].name}!`,"#0b6477",2000); log(`Leilão relâmpago de ${BOARD[i].name}.`,"s"); World.focus(i,1,true); await T(900); await auction(i,pick(aliveIdx())); return {done:1}; }},
  /* --- dinheiro --- */
  {run(){ if(aliveIdx().length < 2) return null; const [a,b] = shuffle(aliveIdx()), v = Math.min(250,Math.floor(G.players[b].money/2/10)*10); if(v < 50) return null; gain(b,-v); gain(a,v); World.transfer(b,a,14);
    return {title:"PIX errado", text:`${nm(b)} errou a chave e mandou ${money(v)} para ${nm(a)}. Sem estorno.`, who:[a,b], bad:true}; }},
  {run(){ const l = byWorth(); if(l.length < 3) return null; const idx = l.pop(); let t = 0; l.forEach(k => { const v = Math.min(80,G.players[k].money); gain(k,-v); World.transfer(k,idx,6); t += v; }); if(!t) return null; gain(idx,t);
    return {title:"Vaquinha online", text:`A mesa se comoveu e ${nm(idx)} recebeu ${money(t)} dos rivais.`, who:aliveIdx()}; }},
  {run(){ const who = aliveIdx(); who.forEach(k => gain(k,200)); return {title:"Bolão da firma", text:`Todo mundo tinha cota: ${money(200)} para cada jogador.`, who}; }},
  {run(){ G.pot = (G.pot||0)+400; return {title:"Pote acumulado", text:`Um doador anônimo colocou ${money(400)} no Pote do Feriadão. Agora são ${money(G.pot)}.`, who:[]}; }},
  {run(){ const l = aliveIdx().filter(k => G.players[k].loan >= 100); if(!l.length) return null; l.forEach(k => { G.players[k].loan = Math.max(0,G.players[k].loan-300); });
    return {title:"Feirão limpa nome", text:`O banco perdoou até ${money(300)} da dívida de ${l.map(nm).join(", ")}.`, who:l}; }},
  {run(){ if(!G.stk) return null; const k = Math.floor(Math.random()*STOCKS.length), up = Math.random() < .6; G.stk[k] = Math.max(20,Math.min(400,Math.round(G.stk[k]*(up?1.6:.55)/5)*5));
    return {title:up?"Ação disparou!":"Escândalo na bolsa", text:up?`A ${STOCKS[k].n} anunciou lucro recorde e a ação foi a ${money(G.stk[k])}.`:`O presidente da ${STOCKS[k].n} sumiu com o caixa. A ação caiu para ${money(G.stk[k])}.`, who:aliveIdx().filter(j => (G.players[j].sh||[])[k]), bad:!up}; }},
  {run(){ const l = aliveIdx().filter(j => (G.players[j].sh||[]).some(Boolean)); if(!l.length) return null; l.forEach(j => gain(j,G.players[j].sh.reduce((a,b) => a+b,0)*20));
    return {title:"Dia de dividendos", text:`Cada ação pagou ${money(20)}. Receberam: ${l.map(nm).join(", ")}.`, who:l}; }},
  /* --- peões --- */
  {run(){ const l = aliveIdx().filter(k => G.players[k].jail > 0); if(!l.length) return null; l.forEach(k => { G.players[k].jail = 0; }); return {title:"Indulto geral", text:`O juiz acordou de bom humor e soltou ${l.map(nm).join(", ")}.`, who:l}; }},
  {run(){ const l = aliveIdx().filter(k => !G.players[k].jail); if(l.length < 2) return null; const d = pick([-4,-3,3,4,5]); l.forEach(k => { const p = G.players[k]; p.pos = (p.pos+d+N)%N; });
    return {title:"Vendaval!", text:`O vento empurrou todos os peões soltos ${Math.abs(d)} casas para ${d > 0 ? "a frente" : "trás"}. Ninguém paga nem recebe por isso.`, who:l, bad:true}; }},
  {run(){ const l = aliveIdx().filter(k => !G.players[k].jail); if(l.length < 2) return null; const k = pick(l), p = G.players[k]; if(p.jailFree > 0){ p.jailFree--; return {title:"Blitz na avenida", text:`Pararam ${nm(k)}, mas o habeas corpus resolveu.`, who:[k]}; } p.pos = JAIL; p.jail = 3; snd("jail");
    return {title:"Blitz na avenida", text:`O documento de ${nm(k)} estava vencido. Direto para a delegacia.`, who:[k], bad:true}; }},
  {run(){ const k = pick(aliveIdx()); G.players[k].jailFree++; return {title:"Advogado na família", text:`O primo de ${nm(k)} passou na OAB: um habeas corpus de presente.`, who:[k]}; }},
  /* --- dilemas: alguém precisa decidir --- */
  {run(){ const k = pick(aliveIdx()); return dilema(k,"Youtuber na porta",`Querem gravar um desafio no seu imóvel. Cachê fixo ou parte da bilheteria?`,`Cachê de ${money(200)}`,"Arriscar: +600 ou −100",.5,win => { if(win==null){ gain(k,200); return `${nm(k)} pegou o cachê de ${money(200)}.`; } if(win){ gain(k,600); return `O vídeo estourou e ${nm(k)} ganhou ${money(600)}!`; } toPot(k,100); return `O vídeo flopou e ${nm(k)} perdeu ${money(100)}.`; }); }},
  {run(){ const k = pick(aliveIdx().filter(k => !G.players[k].jail)); if(k==null) return null; return dilema(k,"Denúncia anônima","Alguém falou demais. Dá para pagar o acordo ou encarar a investigação.",`Pagar ${money(200)}`,"Encarar: livre ou preso",.55,win => { if(win==null){ toPot(k,200); return `${nm(k)} pagou o acordo de ${money(200)}.`; } if(win) return `Nada foi provado. ${nm(k)} saiu sem pagar.`; const p = G.players[k]; p.pos = JAIL; p.jail = 3; snd("jail"); return `Acharam as planilhas. ${nm(k)} foi para a delegacia.`; }); }},
  {run(){ const l = aliveIdx().filter(k => G.players[k].money >= 350); if(!l.length) return null; const k = pick(l); return dilema(k,"Sócio no quiosque",`Um amigo pede ${money(250)} para abrir um quiosque. Se der certo, volta em duas rodadas.`,"Não, obrigado",`Investir ${money(250)}`,1,win => { if(win==null) return `${nm(k)} preferiu guardar o dinheiro.`; gain(k,-250); (G.later = G.later||[]).push({r:G.round+2,k,v:Math.random() < .65 ? 600 : 0}); return `${nm(k)} virou sócio do quiosque. O resultado sai em duas rodadas.`; }); }},
  {run(){ const i = pickSq(j => BOARD[j].type==="prop" && G.owners[j] >= 0 && !G.houses[j] && !G.mortgaged[j] && !groupHouses(BOARD[j].group).some(Boolean)); if(i==null) return null; const k = G.owners[i], v = BOARD[i].price*2; World.focus(i,1,true); return dilema(k,"Proposta do gringo",`Um investidor oferece ${money(v)} por ${BOARD[i].name}, o dobro do preço. O imóvel volta ao banco.`,"Não vender",`Vender por ${money(v)}`,1,win => { if(win==null) return `${nm(k)} não vendeu ${BOARD[i].name}.`; G.owners[i] = -1; gain(k,v); World.coins(i,24); return `${nm(k)} vendeu ${BOARD[i].name} por ${money(v)}.`; },valueIf(k,i) < v*.8); }},
  {run(){ const k = pick(aliveIdx()); return dilema(k,"Mala no metrô","Você achou uma mala pesada e sem dono.","Entregar e ganhar 150","Abrir: +500 ou −200",.5,win => { if(win==null){ gain(k,150); return `${nm(k)} entregou a mala e recebeu ${money(150)} de recompensa.`; } if(win){ gain(k,500); return `Era dinheiro vivo! ${nm(k)} ficou com ${money(500)}.`; } toPot(k,200); return `Eram boletos. ${nm(k)} pagou ${money(200)}.`; }); }},
  /* --- bolsa --- */
  {run(){ if(!G.stk) return null; G.stk = G.stk.map(v => Math.min(400,Math.round(v*1.25/5)*5)); return {title:"Fundo estrangeiro", text:"Investidores de fora descobriram a mesa: todas as ações subiram 25%.", who:aliveIdx().filter(j => shareVal(j) > 0)}; }},
  {run(){ const l = STOCKS.map((x,k) => k).filter(k => boss(k) >= 0); if(!l.length) return null; const k = pick(l), b = boss(k), v = Math.min(400,Math.round(G.players[b].sh[k]*G.stk[k]*.15/10)*10); toPot(b,v); G.stk[k] = Math.max(20,Math.round(G.stk[k]*.8/5)*5);
    return {title:"Auditoria surpresa", text:`Acharam notas frias na ${STOCKS[k].n}. ${nm(b)}, no controle, pagou ${money(v)} e a ação caiu 20%.`, who:[b], bad:true}; }},
  {run(){ const b = byWorth().pop(), l = STOCKS.map((x,k) => k).filter(k => SHARES-held(k) >= 3 && G.players[b].sh[k] <= SHARE_MAX-3); if(!l.length) return null; const k = pick(l); G.players[b].sh[k] += 3;
    return {title:"Ações na gaveta", text:`${nm(b)} achou 3 ações da ${STOCKS[k].n} no fundo da gaveta. Valem ${money(3*G.stk[k])}.`, who:[b]}; }},
  {run(){ const k = pick(aliveIdx()), c = Math.floor(Math.random()*STOCKS.length), up = Math.random() < .5 ? 1 : -1; return dilema(k,"Dica quente",`Um ex-diretor da ${STOCKS[c].n} vende por ${money(150)} a verdade sobre a próxima rodada.`,"Recusar",`Comprar por ${money(150)}`,1,win => { if(win==null) return `${nm(k)} não quis saber da dica.`; toPot(k,150); G.bo = {k:c,u:up,ok:true}; return `A dica vazou para a mesa toda: a ${STOCKS[c].n} vai ${up > 0?"subir":"cair"} na próxima rodada. Desta vez é certeza.`; },G.players[k].money > 900); }},
  /* --- cartas e caixas --- */
  {run(){ if(G.duel) return null; const who = aliveIdx().filter(k => giveCard(k)); return who.length ? {title:"Baralho novo", text:`Chegou carta na manga para ${who.map(nm).join(", ")}.`, who} : null; }},
  {run(){ if(G.duel) return null; const k = aliveIdx().filter(k => G.players[k].cards.length)[0]; if(k==null || aliveIdx().length < 2) return null; const l = aliveIdx(), h = l.map(j => G.players[j].cards); l.forEach((j,n) => { G.players[j].cards = h[(n+1)%l.length]; }); return {title:"Ventania na mesa", text:"As cartas na manga voaram: cada um ficou com as do jogador seguinte.", who:l, bad:true}; }},
  {run(){ if(G.duel) return null; dropBox(); const w = byWorth().pop(), v = 150; gain(w,v); return {title:"Caminhão tombado", text:`Uma caixa surpresa caiu em ${sn(G.box)}, e ${nm(w)} ganhou ${money(v)} para ajudar na limpeza.`, who:[w]}; }},
  /* --- confusões --- */
  {run(){ const l = aliveIdx().filter(k => G.players[k].money > 50); if(l.length < 2) return null; const [a,b] = shuffle(l), A = G.players[a], B = G.players[b], d = A.money-B.money; if(Math.abs(d) < 60 || Math.abs(d) > 700) return null; gain(a,-d); gain(b,d); return {title:"Contas trocadas", text:`O banco confundiu as senhas: ${nm(a)} e ${nm(b)} trocaram todo o dinheiro em caixa.`, who:[a,b], bad:true}; }},
  {run(){ const l = aliveIdx().filter(k => !G.players[k].jail); if(!l.length) return null; const k = pick(l), i = pickSq(j => BOARD[j].price && j!==G.players[k].pos); G.players[k].pos = i; World.beam(i,"#38d8a8"); return {title:"Disco voador", text:`${nm(k)} foi abduzido e devolvido em ${BOARD[i].name}. Ninguém cobra aluguel de quem cai do céu.`, who:[k]}; }},
  {run(){ const l = aliveIdx().filter(k => !G.players[k].jail); if(l.length < 2) return null; const k = pick(l), p = G.players[k]; gain(k,500); p.pos = JAIL; p.jail = 2; snd("jail"); return {title:"Reality show", text:`${nm(k)} ganhou ${money(500)} para ficar confinado. O estúdio fica na delegacia.`, who:[k]}; }},
  {run(){ const k = aliveIdx().filter(k => !G.players[k].jail).sort((a,b) => G.players[a].pos-G.players[b].pos)[0]; if(k==null) return null; G.players[k].pos = 0; gain(k,START_PAY); World.coins(0,20); return {title:"Trio elétrico", text:`${nm(k)} pegou carona até a Partida e recebeu ${money(START_PAY)}.`, who:[k]}; }},
  {run(){ const g = Object.keys(GROUPS).filter(g => groupHouses(g).some(h => h > 0)); if(!g.length) return null; const x = pick(g), l = groupSquares(x).filter(i => G.houses[i] > 0); l.forEach(i => { G.houses[i]--; flashSq(i); }); return {title:"Enchente", text:`A água subiu no grupo ${x}: ${l.map(sn).join(", ")} perderam um nível de obra.`, who:[...new Set(l.map(i => G.owners[i]))], bad:true}; }},
  {run(){ const l = BOARD.map((x,i) => i).filter(i => G.mortgaged[i]); if(!l.length) return null; const i = pick(l), o = G.owners[i]; G.mortgaged[i] = false; World.beam(i,G.players[o].color); return {title:"Hipoteca perdoada", text:`O gerente rasgou o contrato: ${BOARD[i].name}, de ${nm(o)}, está quitado.`, who:[o]}; }},
  {run(){ const n = k => owned(k).filter(i => BOARD[i].stadium).length, l = aliveIdx().filter(n); if(!l.length) return null; const win = Math.random() < .5; l.forEach(k => win ? gain(k,n(k)*100) : toPot(k,n(k)*60)); return {title:win?"Final do campeonato":"Portões fechados", text:win?`Casa cheia: ${money(100)} por estádio para ${l.map(nm).join(", ")}.`:`Briga de torcida: multa de ${money(60)} por estádio para ${l.map(nm).join(", ")}.`, who:l, bad:!win}; }},
  {run(){ const n = k => owned(k).filter(i => BOARD[i].type==="util").length, l = aliveIdx().filter(n); if(!l.length) return null; l.forEach(k => toPot(k,n(k)*80)); return {title:"Gato na fiação", text:`Descobriram ligações clandestinas. ${l.map(nm).join(", ")} pagou ${money(80)} por companhia.`, who:l, bad:true}; }},
  {run(){ const who = aliveIdx(), v = who.map(k => { const x = pick([50,100,150,200,250,300]); gain(k,x); return `${nm(k)} ${money(x)}`; }); return {title:"Chuva de prêmios", text:v.join(", ")+".", who}; }},
  /* --- mais dilemas --- */
  {run(){ const l = aliveIdx().filter(k => G.players[k].money >= 400); if(!l.length) return null; const k = pick(l); return dilema(k,"Dobro ou nada",`Um desconhecido propõe cara ou coroa valendo ${money(300)}.`,"Melhor não",`Apostar ${money(300)}`,.5,win => { if(win==null) return `${nm(k)} não caiu na conversa.`; if(win){ gain(k,300); return `Deu cara! ${nm(k)} ganhou ${money(300)}.`; } toPot(k,300); return `Deu coroa. ${nm(k)} perdeu ${money(300)}.`; }); }},
  {run(){ const k = byWorth().pop(), i = pickSq(j => BOARD[j].price && G.owners[j]===-1 && BOARD[j].price/2 <= G.players[k].money-60); if(i==null) return null; const v = BOARD[i].price/2; World.focus(i,1,true); return dilema(k,"Oferta de amigo",`O corretor segurou ${BOARD[i].name} para você por ${money(v)}, metade do preço.`,"Deixar passar",`Comprar por ${money(v)}`,1,win => { if(win==null) return `${nm(k)} deixou passar ${BOARD[i].name}.`; buy(k,i,v); return `${nm(k)} levou ${BOARD[i].name} por ${money(v)}.`; },true); }},
  {run(){ const l = aliveIdx().filter(k => freeSpot(k)!=null && G.players[k].money > 150); if(!l.length) return null; const k = pick(l), i = freeSpot(k); return dilema(k,"Pedreiro apressado",`Ele ergue uma obra em ${sn(i)} por ${money(60)}. Barato demais?`,"Dispensar",`Pagar ${money(60)}`,.7,win => { if(win==null) return `${nm(k)} dispensou o pedreiro.`; toPot(k,60); if(win){ G.houses[i]++; World.beam(i,G.players[k].color); return `Ficou ótimo: ${sn(i)} ganhou ${buildName(i,G.houses[i])}.`; } return `Ele sumiu com o dinheiro. ${sn(i)} ficou como estava.`; },true); }},
  /* --- votações --- */
  {run(){ if(aliveIdx().length < 3) return null; const top = byWorth()[0], v = Math.min(400,Math.max(100,Math.round(netWorth(top)*.06/10)*10)); return votacao("Taxar o mais rico?",`Se passar, ${nm(top)} paga ${money(v)} ao Pote do Feriadão.`,"Não taxar","Taxar",k => k!==top,ok => { if(!ok) return `${nm(top)} respirou aliviado.`; toPot(top,v); return `${nm(top)} pagou ${money(v)} ao pote.`; }); }},
  {run(){ const l = aliveIdx(); if(l.length < 3 || (G.pot||0) < 200) return null; const v = Math.floor(G.pot/l.length/10)*10; return votacao("Dividir o pote?",`Há ${money(G.pot)} no Pote do Feriadão. Dá ${money(v)} para cada um.`,"Deixar acumular","Dividir agora",k => k!==byWorth()[0] || Math.random() < .5,ok => { if(!ok) return "O pote continua na praia."; l.forEach(k => gain(k,v)); G.pot -= v*l.length; return `Cada jogador recebeu ${money(v)}.`; }); }},
  {run(){ if(aliveIdx().length < 3) return null; const r = k => owned(k).reduce((t,i) => t+(BOARD[i].type==="prop"?rentFor(i,7):40),0), l = aliveIdx().slice().sort((a,b) => r(b)-r(a)), hi = l.slice(0,Math.floor(l.length/2)); return votacao("Congelar aluguéis?","Se passar, ninguém paga aluguel nesta rodada.","Cobrar normal","Congelar",k => !hi.includes(k),ok => { if(!ok) return "Os aluguéis continuam valendo."; G.event = {id:"congelado"}; return "Ninguém paga aluguel até o fim da rodada."; }); }},
  {run(){ const l = aliveIdx(); if(l.length < 3) return null; return votacao("Festa de rua?",`Cada um paga ${money(50)}. Se passar, todos ganham uma carta na manga.`,"Sem festa","Fazer a festa",k => G.players[k].money > 200 && G.players[k].cards.length < HAND,ok => { if(!ok) return "A rua ficou em silêncio."; l.forEach(k => { toPot(k,50); giveCard(k); }); return "Foi um festão. Quem tinha espaço ganhou uma carta."; }); }}
];
/* Sorteia sem repetir: só volta a sair o que já saiu depois que metade da lista passou */
function fresh(key, n){ const u = G[key] = (G[key]||[]).slice(-Math.floor(n/2)); return shuffle(Array.from({length:n},(_,i) => i).filter(i => !u.includes(i))); }
async function news(r){
  renderAll(); log(`${r.title}: ${r.text}`,r.bad?"b":"g"); snd(r.bad?"twistBad":"twistGood"); if(r.bad) World.shake(); const hs = G.over ? [] : r.who.filter(i => G.players[i].human); hs.filter(i => G.players[i].remote).forEach(i => dlg(i,{k:"info",tag:"Plantão",title:r.title,sub:r.text,fb:0}));
  if(hs.some(i => !G.players[i].remote)){ const w = showSpec(viewer,{k:"info",tag:"Plantão",title:r.title,sub:r.text}); if(!NET.role) await w; } else toast(r.text,r.bad?"#c0392b":"#1f9d57",2600);
}
async function twist(){ for(const i of fresh("twU",TWISTS.length)){ const r = await TWISTS[i].run(); if(!r) continue; G.twU.push(i); if(!r.done) await news(r); return i; } }
async function rollEvent(){
  G.event = Math.random() < .8 ? {id:EVENTS[fresh("evU",EVENTS.length).filter(i => !EVENTS[i].only)[0]].id} : null; const e = evOf(); if(e) G.evU.push(EVENTS.indexOf(e)); moveStocks(); renderAll(); insets(); if(e){ snd("event"); toast(`${e.title}: ${e.text}`,"#0b6477",2400); log(`Evento: ${e.title}. ${e.text}`,"s"); }
  for(const x of (G.later||[]).filter(x => x.r <= G.round)){ G.later = G.later.filter(y => y!==x); if(G.players[x.k].bankrupt) continue; if(x.v) gain(x.k,x.v); await news({title:x.v?"O quiosque bombou!":"O quiosque fechou", text:x.v?`${nm(x.k)} recebeu ${money(x.v)} da sociedade.`:`${nm(x.k)} perdeu o investimento, mas ganhou uma camiseta.`, who:[x.k], bad:!x.v}); }
  if(!G.duel && G.box < 0 && Math.random() < .6) dropBox();
  if(G.round >= 2 && Math.random() < .7) await twist();
  checkEnd();
}
/* Imprevistos do dia a dia: pequenos, rápidos, sem janela, no começo da vez */
const DAILY = [
  ["achou uma nota de cinquenta no casaco",50],["vendeu o sofá velho",90],["ganhou a rifa da igreja",120],["recebeu um cashback esquecido",60],["alugou a vaga da garagem",80],["ganhou o concurso de coxinha",130],["achou um comprador para a coleção de tampinhas",70],["recebeu uma restituição atrasada",110],
  ["furou o pneu na marginal",-60],["esqueceu a torneira aberta",-50],["perdeu a comanda no bar",-80],["pagou a pizza da mesa inteira",-90],["levou o cachorro ao veterinário",-70],["derrubou o celular na privada",-120],["comprou curso de como ficar rico",-100],["pagou estacionamento de shopping",-40],
  ["vendeu brigadeiro na praia",80],["ganhou o bingo da paróquia",110],["achou dinheiro na calça lavada",40],["alugou a casa para um comercial",140],["vendeu figurinha rara da Copa",90],["ganhou aposta com o cunhado",70],
  ["levou uma bolada na janela",-60],["pediu açaí com todos os adicionais",-50],["perdeu o voo e remarcou",-110],["emprestou para o cunhado",-90],["queimou o chuveiro no frio",-70],["assinou três serviços sem querer",-80]
];
async function daily(idx){
  if(G.round < 2 || Math.random() > .14) return; const k = fresh("dyU",DAILY.length)[0], [t,v] = DAILY[k], p = G.players[idx]; if(v < 0 && p.money < -v+60) return; G.dyU.push(k);
  if(v > 0){ gain(idx,v); snd("coin"); } else { toPot(idx,-v); } floatAt(p.pos,(v > 0?"+":"−")+money(Math.abs(v)),v > 0?"up":"down"); log(`${p.name} ${t}: ${v > 0?"+":"−"}${money(Math.abs(v))}.`,v > 0?"g":"b"); toast(`${p.name} ${t}: ${v > 0?"+":"−"}${money(Math.abs(v))}`,p.color,1900); renderAll(); await T(700);
}

/* ============================ BANCO, BOLSA E METAS ============================ */
const LOAN_MAX = 1000, GOAL_PAY = 400, SHARE_MAX = 20, METRO_FARE = 100;
/* Cada empresa vive de um setor do tabuleiro: aluguel pago ou obra feita no setor movimenta a ação e rende para quem a controla */
const STOCKS = [{n:"VoaBrasil",a:"Voa",t:"Aluguel de aeroportos",c:"#2f6fc2"},{n:"Obra Forte",a:"Obra",t:"Toda construção na mesa",c:"#c9731a"},{n:"Praia e Cia",a:"Praia",t:"Aluguel de cartões-postais",c:"#12a594"},{n:"Arena Brasil",a:"Arena",t:"Aluguel de estádios",c:"#c2348a"},{n:"Luz e Água",a:"Luz",t:"Aluguel de companhias",c:"#7a55cc"}];
const SHARES = 30, CTRL = 10, CUT = .25, DIV = .1;
const STOCK_EV = {classico:[0,0,0,20,0],greve:[-25,0,-5,0,0],boom:[5,20,8,8,5],crise:[-20,-20,-20,-15,-10],mutirao:[0,18,0,0,0],cimento:[0,-18,0,0,0],turismo:[12,0,20,0,0],carnaval:[8,0,16,0,4],junina:[0,0,12,0,4],copa:[15,5,10,30,5],eco:[5,0,14,0,10],virada:[0,0,10,4,0],apagao:[0,-8,-4,-6,-25],feriadao:[14,0,22,0,4],friagem:[-6,0,-16,-4,8],calorao:[0,-4,10,0,25],embarque:[20,0,6,0,0],megashow:[10,0,18,6,0],inquilino:[0,6,-12,-8,0],luxo:[0,14,4,4,0],decimo:[6,6,10,6,4],atraso:[-6,-6,-10,-6,-4],novela:[0,0,10,6,0],liquida:[0,12,0,0,0]};
const sector = i => { const q = BOARD[i]; return q.type==="rail" ? 0 : q.type==="util" ? 4 : q.stadium ? 3 : 2; };
const held = k => G.players.reduce((t,p) => t+((p.sh||[])[k]||0),0);
/* Controla quem tem 10 ações ou mais e está sozinho na frente */
function boss(k){ let b = -1, m = CTRL-1, tie = false; G.players.forEach((p,i) => { const n = p.bankrupt ? 0 : p.sh[k]; if(n > m){ m = n; b = i; tie = false; } else if(n===m && b >= 0) tie = true; }); return tie ? -1 : b; }
/* Dinheiro que girou no setor: puxa a ação na próxima rodada e paga comissão ao controlador */
function market(k, v){ if(!G.ac || G.over || !(v > 0)) return; G.ac[k] += v; const b = boss(k), c = Math.round(v*CUT); if(b < 0 || c < 1) return; const p = G.players[b]; gain(b,c); snd("coin"); log(`${STOCKS[k].n} pagou ${money(c)} de comissão a ${p.name}, que controla a empresa.`,"g"); if(c >= 40) toast(`${STOCKS[k].n} rende ${money(c)} a ${p.name}`,STOCKS[k].c,1500); renderAll(); }
const dividend = idx => Math.round((G.players[idx].sh||[]).reduce((t,n,k) => t+n*(G.stk[k]||0),0)*DIV);
const noShares = () => STOCKS.map(() => 0);
const owned = idx => BOARD.map((s,i) => i).filter(i => G.owners[i]===idx);
/* O banco empresta até 40% do valor dos seus imóveis, com teto */
const credit = idx => Math.max(0,Math.min(LOAN_MAX,Math.floor(owned(idx).reduce((t,i) => t+BOARD[i].price,0)*.4/100)*100)-(G.players[idx].loan||0));
const shareVal = idx => (G.players[idx].sh||[]).reduce((t,n,k) => t+n*((G.stk||[])[k]||0),0);
const GOALS = {
  grupo:{t:"Fechar um grupo de cor",f:i => Object.keys(GROUPS).some(g => ownsGroup(i,g))}, obra:{t:"Erguer uma obra nível 5",f:i => owned(i).some(j => G.houses[j]===5)}, aero:{t:"Ter 3 aeroportos",f:i => RAILS.filter(j => G.owners[j]===i).length > 2},
  oito:{t:"Ter 8 imóveis",f:i => owned(i).length > 7}, estadio:{t:"Ter 4 estádios",f:i => owned(i).filter(j => BOARD[j].stadium).length > 3}, caixa:{t:"Juntar R$ 3.000 em caixa",f:i => G.players[i].money >= 3000 && !G.players[i].loan}, cia:{t:"Ter 2 companhias",f:i => UTILS.filter(j => G.owners[j]===i).length > 1}, ctrl:{t:"Controlar uma empresa",f:i => STOCKS.some((x,k) => boss(k)===i)}, acoes:{t:"Ter 15 ações",f:i => (G.players[i].sh||[]).reduce((a,b) => a+b,0) > 14}, cores:{t:"Ter imóveis de 6 cores",f:i => new Set(owned(i).map(j => BOARD[j].group).filter(Boolean)).size > 5}
};
function setupExtras(){ if(G.box===undefined) G.box = -1; G.players.forEach(p => { if(typeof p.cards!=="string") p.cards = G.duel||G.guest ? "" : pick(Object.keys(POWER)); p.loan = p.loan||0; p.sh = STOCKS.map((x,k) => (p.sh||[])[k]||0); }); const old = G.stk||[]; G.stk = STOCKS.map((x,k) => old[k]||100); G.stp = STOCKS.map((x,k) => (G.stp||[])[k]||G.stk[k]); G.ac = STOCKS.map((x,k) => (G.ac||[])[k]||0); G.sk = STOCKS.map((x,k) => (G.sk||[])[k]||[G.stp[k],G.stk[k]]); if(!G.guest && G.bo===undefined) rumor(); G.goals = G.goals||shuffle(Object.keys(GOALS)).slice(0,3).map(k => ({k,by:-1})); }
function checkGoals(){ if(G.over||G.guest) return; const order = G.players.map((p,i) => (G.turn+i)%G.players.length); G.goals.forEach(g => { if(g.by >= 0) return; const w = order.find(i => !G.players[i].bankrupt && GOALS[g.k].f(i)); if(w==null) return; const p = G.players[w]; g.by = w; gain(w,GOAL_PAY); snd("twistGood"); World.coins(p.pos,30); floatAt(p.pos,"Meta!","gold stamp"); log(`${p.name} cumpriu a meta "${GOALS[g.k].t}" e ganhou ${money(GOAL_PAY)}.`,"g"); toast(`Meta cumprida por ${p.name}: ${GOALS[g.k].t}. +${money(GOAL_PAY)}`,p.color,2600); renderAll(); }); }
/* Boato: aposta pública sobre a próxima rodada. Acerta três em cada quatro */
function rumor(){ G.bo = {k:Math.floor(Math.random()*STOCKS.length), u:Math.random() < .5 ? 1 : -1, ok:Math.random() < .75}; }
const boText = () => G.bo ? `${STOCKS[G.bo.k].n} vai ${G.bo.u > 0 ? "subir" : "cair"}` : "";
function moveStocks(){
  const e = G.event && STOCK_EV[G.event.id]||noShares(), b = G.bo; G.stp = G.stk.slice();
  G.stk = G.stk.map((v,k) => { const act = Math.min(.16,G.ac[k]/2500)-.03, bo = b && b.k===k ? (b.ok?1:-1)*b.u*.2 : 0; return Math.max(20,Math.min(400,Math.round(v*(1+(Math.random()*.2-.1)+(100-v)/900+e[k]/100+act+bo)/5)*5)); });
  if(b){ const d = G.stk[b.k]-G.stp[b.k]; log(`O boato era que a ${boText()}: ${d===0?"ficou estável":d > 0?"subiu":"caiu"}.`); } G.ac = noShares(); stockHist(); rumor(); log(`Novo boato: a ${boText()} na próxima rodada.`,"s");
}
function stockHist(){ G.sk = STOCKS.map((x,k) => [...((G.sk||[])[k]||[]),G.stk[k]].slice(-14)); }
function loanStep(idx, d){ const p = G.players[idx]; if(d > 0 ? credit(idx) < 100 : p.loan < 100 || p.money < 100) return; p.loan += d*100; gain(idx,d*100); snd(d > 0?"coin":"pay"); log(`${p.name} ${d > 0?"pegou":"devolveu"} ${money(100)} ${d > 0?"no":"ao"} banco.`); renderAll(); }
const canBuyStock = (idx, k) => Math.max(0,Math.min(SHARE_MAX-G.players[idx].sh[k],SHARES-held(k),Math.floor(G.players[idx].money/G.stk[k])));
function tradeStock(idx, k, q){
  const p = G.players[idx], v = G.stk[k]; if(!v || !q) return; q = q > 0 ? Math.min(q,canBuyStock(idx,k)) : Math.max(q,-p.sh[k]); if(!q) return; const was = boss(k); p.sh[k] += q; gain(idx,-q*v); snd(q > 0?"buy":"coin"); log(`${p.name} ${q > 0?"comprou":"vendeu"} ${Math.abs(q)} ${Math.abs(q)===1?"ação":"ações"} da ${STOCKS[k].n} a ${money(v)}.`);
  const now = boss(k); if(now!==was){ if(now >= 0){ const c = G.players[now]; snd("twistGood"); World.coins(c.pos,16); toast(`${c.name} assumiu o controle da ${STOCKS[k].n}!`,STOCKS[k].c,2200); log(`${c.name} agora controla a ${STOCKS[k].n}.`,"g"); } else { toast(`${G.players[was].name} perdeu o controle da ${STOCKS[k].n}`,STOCKS[k].c,1800); log(`A ${STOCKS[k].n} ficou sem controlador.`,"b"); } } renderAll();
}
const trend = k => { const v = G.stk[k], o = G.stp[k]||v, d = Math.round((v-o)/o*100); return {v,d,c:d > 0?"up":d < 0?"dn":"",t:d?(d > 0?"▲":"▼")+Math.abs(d)+"%":"="}; };
function spark(k){ const h = (G.sk||[])[k]||[]; if(h.length < 2) return ""; const lo = Math.min(...h)-5, hi = Math.max(...h)+5, X = i => 2+i/(h.length-1)*116, Y = v => 34-(v-lo)/(hi-lo)*30, d = h.map((v,i) => X(i).toFixed(1)+" "+Y(v).toFixed(1)); return `<svg class="spk" viewBox="0 0 120 38" preserveAspectRatio="none" aria-hidden="true"><path d="M2 38L${d.join("L")}L118 38Z" fill="${STOCKS[k].c}" opacity=".16"/><path d="M${d.join("L")}" fill="none" stroke="${STOCKS[k].c}" stroke-width="2.500" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`; }
/* Letreiro com as cotações, sempre à vista */
function ticker(){ const t = $("tick"); t.hidden = !G.stk || G.over; if(t.hidden) return; paint(t,STOCKS.map((x,k) => { const q = trend(k), b = boss(k), n = G.players[viewer].sh[k]; return `<span style="--c:${x.c};--b:${b >= 0?G.players[b].color:"transparent"}"><i>${x.a}${n?` <u>${n}</u>`:""}</i><b>${q.v}</b><em class="${q.c}">${q.t}</em></span>`; }).join("")); }
let bankTab = "bolsa";
function openBank(tab){
  if(!G || G.over) return; if(typeof tab==="string") bankTab = tab; const idx = viewer, can = () => !G.over && !G.players[idx].bankrupt && (G.guest || loc(G.players[idx]));
  return modal({title:"Banco e bolsa",sub:"&nbsp;",dismiss:true,cls:"wide bank",buttons:[{label:"Fechar",value:1}],onMount:d => { const draw = () => { const p = G.players[idx], cr = credit(idx), ok = can(), dv = dividend(idx); d.querySelector(".sub").innerHTML = `${esc(p.name)}: <b>${money(p.money)}</b> em caixa e <b>${money(shareVal(idx))}</b> em ações`;
    const bolsa = () => `<div class="boato"><small>Boato da rodada</small><b>${G.bo?`Dizem que a ${boText()} na próxima rodada`:"Nenhum boato agora"}</b><small>Boatos acertam 3 em cada 4 vezes.</small></div><p class="divi">Ao passar pela Partida você recebe <b>${money(dv)}</b> de dividendos.</p>
      <div class="stocks">${STOCKS.map((s,k) => { const q = trend(k), n = p.sh[k], b = boss(k), c = G.players[b], free = SHARES-held(k), mx = canBuyStock(idx,k); return `<div style="--c:${s.c}"><p><b>${s.n}</b><small>${s.t}</small></p><p class="q"><b>${money(q.v)}</b><small class="${q.c}">${q.d?q.t:"estável"}</small></p>${spark(k)}<div class="cotas" role="img" aria-label="${G.players.filter(x => x.sh[k]).map(x => `${esc(x.name)} tem ${x.sh[k]}`).join(", ")||"Ninguém tem ações"}. ${free} livres.">${G.players.map(x => x.sh[k]?`<i style="width:${x.sh[k]/SHARES*100}%;background:${x.color}">${x.sh[k]}</i>`:"").join("")}</div>
        <p class="own2">${c?`<span class="cb2" style="--c:${c.color}">${b===idx?"Você controla":`${esc(c.name)} controla`}</span>`:n?`Faltam ${Math.max(1,Math.max(CTRL,...G.players.map((x,i) => i===idx?0:x.sh[k]+1))-n)} para controlar`:"Sem controlador"}</p><p class="own2 rt">${free} de ${SHARES} livres</p><span class="bt">${[[-5,"−5"],[-1,"−1"],[1,"+1"],[5,"+5"]].map(([q,t]) => `<button class="btn sm ${q > 0?"main":""}" data-a="stock" data-v="${k*100+q+50}" aria-label="${q > 0?"Comprar":"Vender"} ${Math.abs(q)} da ${s.n}" ${ok && (q > 0 ? mx > 0 : n > 0)?"":"disabled"}>${t}</button>`).join("")}</span></div>`; }).join("")}</div>
      <p class="tip">Quem tem ${CTRL} ações ou mais, e mais que todos, controla a empresa e ganha 25% de tudo que gira no setor dela. Quanto mais aluguel e obra no setor, mais a ação sobe.</p>`;
    const banco = () => `<h4>Empréstimo</h4><div class="loan"><div><b>${money(p.loan)}</b><small>${p.loan?`Juros de ${money(p.loan*.1)} a cada passagem pela Partida`:cr?`Você pode pegar até ${money(cr)}, a 10% por volta`:"Compre imóveis para ter crédito"}</small></div><button class="btn sm" data-a="loan" data-v="-1" ${ok && p.loan >= 100 && p.money >= 100?"":"disabled"}>Pagar 100</button><button class="btn sm main" data-a="loan" data-v="1" ${ok && cr >= 100?"":"disabled"}>Pegar 100</button></div><h4>Metas da partida</h4><div class="goals">${G.goals.map(g => { const w = G.players[g.by]; return `<div class="${w?"done":""}"${w?` style="--c:${w.color}"`:""}><b>${GOALS[g.k].t}</b><small>${w?`Cumprida por ${esc(w.name)}`:`O primeiro ganha ${money(GOAL_PAY)}`}</small></div>`; }).join("")}</div>`;
    d.querySelector(".mbody").innerHTML = `<div class="seg btabs" role="group">${[["bolsa","Bolsa"],["banco","Empréstimo e metas"]].map(([v,l]) => `<button data-tab="${v}" aria-pressed="${bankTab===v}">${l}</button>`).join("")}</div>${bankTab==="bolsa"?bolsa():banco()}`;
    d.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { bankTab = b.dataset.tab; draw(); });
    d.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { act(b.dataset.a,idx,+b.dataset.v); if(!G.guest) draw(); }); }; draw(); redraw = () => { if(d.isConnected) draw(); else redraw = null; }; }});
}
/* Robôs: pagam dívida quando sobra, ouvem o boato, disputam o controle dos setores que mais giram e realizam lucro */
function botBank(idx){
  const p = G.players[idx], r = botReserve(idx), l = lvOf(idx); while(p.loan >= 100 && p.money > r+260) loanStep(idx,-1); if(l==="easy" && Math.random() < .5) return;
  const bo = k => G.bo && G.bo.k===k ? G.bo.u : 0, top = k => Math.max(0,...G.players.map((x,i) => i===idx?0:x.sh[k]));
  STOCKS.forEach((x,k) => { const v = G.stk[k], n = p.sh[k]; if(!n) return; const mine = boss(k)===idx; if(p.money < 100) tradeStock(idx,k,-Math.min(n,5)); else if(mine ? v >= 230 || (bo(k) < 0 && v >= 170) : v >= 150 || (bo(k) < 0 && v > 90)) tradeStock(idx,k,-n); });
  if(G.round < 3) return; const extra = p.money-r-(l==="hard"?220:320); if(extra < 60) return;
  const turn = k => k===1 ? .12 : BOARD.reduce((t,q,i) => t+(q.price && sector(i)===k && G.owners[i] >= 0 ? .012+G.houses[i]*.02 : 0),0);
  const o = STOCKS.map((x,k) => { const need = Math.max(CTRL,top(k)+1)-p.sh[k], can = need > 0 && need <= Math.min(SHARES-held(k),SHARE_MAX-p.sh[k]); return {k,g:(105-G.stk[k])/130+bo(k)*.3+Math.min(.35,turn(k))+(can?p.sh[k]*.03:-.1)}; }).filter(x => canBuyStock(idx,x.k) > 0).sort((a,b) => b.g-a.g)[0];
  if(o && o.g > (l==="hard"?.12:.22)) tradeStock(idx,o.k,Math.min(l==="hard"?8:5,Math.floor(extra/G.stk[o.k])));
}

/* ============================ METRÔ E ROLETA ============================ */
const metroOpts = idx => G.players[idx].money < METRO_FARE ? [] : BOARD.map((s,i) => i).filter(i => BOARD[i].price && G.owners[i]===-1);
async function metroStop(idx){
  const p = G.players[idx], here = p.pos, other = METROS.find(i => i!==here); let v = -1; log(`${p.name} entrou no metrô.`); await T(260);
  if(p.human) v = await W2(dlg(idx,{k:"metro",fb:-1})); else { const c = metroOpts(idx).map(i => ({i,g:valueIf(idx,i)-BOARD[i].price})).filter(x => p.money-METRO_FARE-BOARD[x.i].price > botReserve(idx)*.6).sort((a,b) => b.g-a.g)[0]; if(c && c.g > METRO_FARE+50) v = c.i; }
  if(v===other){ toast(`${p.name} foi até o Metrô ${BOARD[other].s}`,p.color); p.pos = other; await W(World.fly(idx,other,p.color)); renderAll(); await T(300); return; }
  if(!metroOpts(idx).includes(v)) return; if(pay(idx,METRO_FARE,-1)) G.pot = (G.pot||0)+METRO_FARE; toast(`${p.name} pegou o metrô até ${sn(v)}`,p.color,1600); snd("start"); p.pos = v; await W(World.fly(idx,v,p.color)); renderAll(); await landOn(idx);
}
const WHEEL = [{t:"+100",v:100,c:"#ffc93c"},{t:"Obra",a:"obra",c:"#2ea86b"},{t:"+300",v:300,c:"#38b8d8"},{t:"−150",v:-150,c:"#ff5a3c"},{t:"Pote",a:"pote",c:"#ffc93c"},{t:"Habeas",a:"hc",c:"#2ea86b"},{t:"+500",v:500,c:"#38b8d8"},{t:"Preso!",a:"jail",c:"#ff5a3c"}];
/* A roda gira na tela de todos e para no setor k */
function showWheel(k, name){ const b = $("wheel"), a = 360*(S.speed==="normal"?6:4)-(k*45+22.5); b.innerHTML = `<b>Roleta de ${esc(name)}</b><div class="wh"><i></i><div class="wd" style="background:conic-gradient(${WHEEL.map((w,j) => `${w.c} ${j*45}deg ${(j+1)*45}deg`).join(",")})">${WHEEL.map((w,j) => `<span style="transform:rotate(${j*45+22.5}deg)"><u>${w.t}</u></span>`).join("")}</div></div>`; b.hidden = false; const w = b.querySelector(".wd"); void w.offsetWidth; w.style.transform = `rotate(${a}deg)`; for(let t=0;t<16;t++) setTimeout(() => snd("step"),t*t*9); }
async function roulette(idx){
  const p = G.players[idx]; if(p.human) await W(ask(idx,"Gire a Roleta da Sorte.",[{label:"Girar a roleta",value:1,cls:"main big primary"}])); const k = Math.floor(Math.random()*8), w = WHEEL[k]; ev("w",idx,k); showWheel(k,p.name); await T(3300); $("wheel").hidden = true; if(!(w.v < 0)) settled(idx);
  if(w.v > 0){ gain(idx,w.v); snd("coin"); World.coins(p.pos,18); floatAt(p.pos,"+"+money(w.v),"up"); log(`${p.name} ganhou ${money(w.v)} na roleta.`,"g"); }
  else if(w.v){ await raise(idx,-w.v,"Roleta"); if(pay(idx,-w.v,-1)) G.pot = (G.pot||0)-w.v; floatAt(p.pos,"−"+money(-w.v),"down"); log(`${p.name} perdeu ${money(-w.v)} na roleta.`,"b"); }
  else if(w.a==="jail"){ await sendToJail(idx); return; } else if(w.a==="hc"){ p.jailFree++; toast(`${p.name} ganhou um habeas corpus`,p.color); log(`${p.name} ganhou um habeas corpus na roleta.`,"g"); }
  else if(w.a==="pote"){ const v = Math.max(100,G.pot||0); G.pot = 0; gain(idx,v); snd("win"); World.coins(p.pos,30); toast(`${p.name} levou o pote: ${money(v)}!`,p.color,2000); log(`${p.name} levou ${money(v)} do pote na roleta.`,"g"); }
  else { const full = i => ownsGroup(idx,BOARD[i].group), l = owned(idx).filter(i => BOARD[i].type==="prop" && !G.mortgaged[i] && (full(i) ? G.houses[i] < 5 && G.houses[i] <= Math.min(...groupHouses(BOARD[i].group)) : G.houses[i] < 2)).sort((a,b) => baseRent(b)-baseRent(a)); if(l.length){ G.houses[l[0]]++; snd("build"); World.beam(l[0],p.color); toast(`Obra grátis para ${p.name} em ${sn(l[0])}`,p.color,1800); log(`${p.name} ganhou ${buildName(l[0],G.houses[l[0]])} em ${BOARD[l[0]].name}.`,"g"); } else { gain(idx,200); log(`${p.name} não tinha onde construir e recebeu ${money(200)}.`,"g"); } }
  renderAll(); await T(700);
}

/* ============================ DUELO 1x1 ============================
   Partida curta para dois: escolha inicial de imóveis, movimento com decisão e três golpes de uso único. */
const DUEL = {cash:1300, limit:15, goal:3};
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
      <p class="tip">15 rodadas. Vence quem completar 3 grupos de cor, falir o rival ou terminar mais rico.</p><div class="golpes">${Object.values(GOLPES).map(g => `<p><b>${g.n}</b> ${g.d}</p>`).join("")}</div>`;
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
function stepValue(idx, n){ const p = G.players[idx], i = (p.pos+n)%N, sq = BOARD[i], o = G.owners[i]; let v = p.pos+n >= N ? START_PAY : 0;
  if(sq.type==="tax") v -= sq.amount; else if(sq.type==="gotojail") v -= 160; else if(sq.type==="free") v += G.pot||0; else if(sq.price){ if(o===-1) v += p.money >= sq.price ? Math.max(10,valueIf(idx,i)-sq.price*.8) : -20; else if(o!==idx) v -= G.pw[idx].on ? 0 : rentFor(i,G.lastRoll)*1.2; else v += 15; } return v; }
async function duelSteps(idx, a, b){
  const p = G.players[idx], o = [...new Set([a,b,a+b])];
  if(!p.human){ const n = o.sort((x,y) => stepValue(idx,y)-stepValue(idx,x))[lvOf(idx)==="easy" && Math.random() < .4 ? o.length-1 : 0]; if(n!==a+b) log(`${p.name} preferiu andar ${n}.`); return n; }
  const info = n => { const i = (p.pos+n)%N, sq = BOARD[i], w = G.owners[i]; return sq.price ? w===-1 ? money(sq.price) : w===idx ? "seu" : G.mortgaged[i] ? "hipotecado" : "−"+money(rentFor(i,G.lastRoll)) : sq.type==="tax" ? "−"+money(sq.amount) : ""; };
  o.forEach(n => World.beam((p.pos+n)%N,p.color)); setMsg("Ande um dado, o outro ou a soma.");
  return W2(new Promise(res => { setActions(o.map(n => { const i = (p.pos+n)%N, sq = BOARD[i], bad = info(n)[0]==="−"; return {cls:"step"+(n===a+b?" primary":""),label:`<em>${n}</em><span>${esc(sq.s||sq.name)}<small class="${bad?"neg":""}">${info(n)}</small></span>`,fn:() => { setActions([]); res(n); }}; })); }));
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
    if(pw.escudo && !pw.on){ let w = 0; for(let d=1;d<=12;d++){ const i = (p.pos+d)%N; if(G.owners[i]===rival(idx)) w = Math.max(w,rentFor(i,7)); } if(w > Math.max(120,p.money*.3)) return golpe(idx,"escudo"); } return; }
  while(true){ const n = pw.used===G.round ? 0 : pw.olho+pw.tomada+pw.escudo;
    const v = await W2(ask(idx,`${pw.on?"Escudo ativo. ":""}Seus grupos: ${fullGroups(idx).length} de ${DUEL.goal}.`,[{label:n?`Golpes (${n})`:"Sem golpe agora",value:2,cls:"big",disabled:!n},{label:"Rolar dados",d:1,value:1,cls:"main big primary"}])); if(v===1) return;
    const k = await W2(modal({title:"Golpes",sub:"Cada um vale uma vez por partida. Só um por rodada.",dismiss:true,cls:"wide",body:`<div class="golpes pickg">${Object.entries(GOLPES).map(([k,g]) => `<button data-k="${k}" ${pw[k] && (k==="escudo" || golpeTargets(idx,k).length)?"":"disabled"}><b>${g.n}</b> ${pw[k]?g.d:"Já usado."}</button>`).join("")}</div>`,buttons:[{label:"Voltar",value:0}],onMount:(d,close) => d.querySelectorAll("[data-k]").forEach(b => b.onclick = () => close(b.dataset.k))}));
    if(!k) continue; if(k==="escudo"){ await golpe(idx,k); continue; }
    const mine = i => BOARD[i].group && groupSquares(BOARD[i].group).filter(j => G.owners[j]===idx).length, l = golpeTargets(idx,k).sort((a,b) => mine(b)-mine(a)||a-b);
    const i = await W2(modal({title:GOLPES[k].n,sub:k==="olho"?"Qual imóvel livre você quer?":`Qual imóvel de ${esc(G.players[rival(idx)].name)} você toma? Custa o dobro.`,dismiss:true,cls:"wide",body:`<div class="minis">${l.map(j => mini(j,mine(j)?`<em>Você tem ${mine(j)} do grupo</em>`:"")).join("")}</div>`,buttons:[{label:"Voltar",value:-1}],onMount:(d,close) => d.querySelectorAll(".mini").forEach(b => b.onclick = () => close(+b.dataset.i))}));
    if(typeof i==="number" && i >= 0) await golpe(idx,k,i); }
}

/* ============================ ONLINE ============================
   Um aparelho por vez roda a partida: começa com quem criou a mesa e passa sozinho para outro jogador se esse
   aparelho sair da tela, fechar ou perder a rede (veja "troca de comando"). O estado inteiro e os últimos acontecimentos viajam na presença da sala
   (até 4 KB), então quem chega ou volta recebe tudo. Os outros aparelhos mostram a jogada e respondem perguntas. */
const EMOTES = ["Boa!","Que azar!","Negocia comigo?","Tô quebrado!","Vou te falir!","Hahaha!"];
const clip = (s,n) => String(s==null?"":s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g,"").slice(0,n);
const NET = {room:null, role:"", gid:"", ring:[], n:0, q:[], qid:Date.now(), seats:[], cmd:Date.now(), cmds:[], res:{}, seen:{}, last:0, queue:[], st:null, busy:false, done:new Set(), lq:[], ep:1, bt:0, raw:null, bubbles:{}, watch:null};
const PID = (() => { let v = lsGet("magnata.pid"); if(!/^[a-z0-9]{8,16}$/.test(v||"")){ v = Math.random().toString(36).slice(2,12).padEnd(10,"x"); lsSet("magnata.pid",v); } return v; })();
const bytes = o => new TextEncoder().encode(JSON.stringify(o)).length, isHost = () => NET.role==="host", isGuest = () => NET.role==="guest";
let netP = null;
const IN_CLAUDE = !!(window.claude && window.claude.use) || /(^|\.)claude/.test(location.hostname);
function netClose(){ if(NET.room && NET.room.close){ NET.room.close(); NET.room = null; netP = null; NET.code = ""; } }
/* No site, abre a mesa pelo código (ou cria uma); dentro do Claude, usa a sala da própria página */
function netOpen(code){ if(!IN_CLAUDE){ if(NET.room && code && NET.code===code) return Promise.resolve(NET.room); netClose(); return (code ? Link.openTable(code) : Link.newTable()).then(r => { if(!r) return null; sent = {}; NET.room = r; NET.code = r.code; r.onPeers(() => netTick()); let was = true; r.onConnection(c => { if(NET.room!==r || c===was) return; was = c; if(NET.role) toast(c?"Conexão de volta":"Sem conexão. Tentando de novo…","#33546b",1500); if(c) touch(); }); return r; }).catch(e => { console.error(e); return null; }); }
  return netP = netP || (async () => { if(!window.claude || !claude.use) return null; const r = await Promise.race([claude.use("room"),sleep(15000).then(() => null)]); if(!r){ netP = null; return null; } NET.room = r; r.onPeers(() => netTick(),() => { NET.room = null; netP = null; if(NET.role) toast("A conexão online caiu","#c0392b",3000); }); r.onConnection(c => { if(!c && NET.role) toast("Reconectando…","#33546b",1500); }); return r; })().catch(() => { netP = null; return null; }); }
let sent = {}; const say = patch => { if(!NET.room) return; const d = {}; let any = 0; for(const k in patch){ const j = JSON.stringify(patch[k]); if(sent[k]!==j){ sent[k] = j; d[k] = patch[k]; any = 1; } } if(any) NET.room.presence(d).catch(() => { for(const k in d) delete sent[k]; }); }; // só manda o que mudou
const paint = (b, h) => { if(b.dataset.h!==h){ b.dataset.h = h; b.innerHTML = h; return true; } return false; };
const others = () => NET.room ? NET.room.peers().filter(p => !p.sameTab) : [];
const online = pid => others().some(p => p.presence.pid===pid), present = pid => others().some(p => p.presence.pid===pid && p.presence.vis!==0);
function netTick(){ if(isHost()) hostTick(); else if(isGuest()) guestTick(); if(NET.watch) NET.watch(); }

/* ---------- quem comanda ---------- */
function ev(...a){ if(!isHost()) return; NET.ring.push([++NET.n,...a]); if(NET.ring.length > 90) NET.ring.shift(); touch(); }
let tch = 0; function touch(){ if(!isHost() || tch) return; tch = setTimeout(() => { tch = 0; flush(); },45); }
function flush(){
  if(!isHost()) return; const h = {g:NET.gid, ep:NET.ep, b:NET.bt, name:clip(NET.me.name,12), st:G&&G.gid===NET.gid?(G.over?"over":"play"):"open", seats:NET.seats.map(s => [s.pid,s.name,s.piece]), hp:NET.me.piece}; if(!G || G.gid!==NET.gid) return say({h,s:null,e:null,q:null});
  const s = {g:NET.gid,t:G.turn,r:G.round,L:G.limit,lv:G.level,sp:G.sp||S.speed,o:G.owners.map(x => x<0?"-":x).join(""),h:G.houses.join(""),m:G.mortgaged.map(x => x?1:0).join(""),P:G.players.map(p => [p.money,p.pos,p.jail,p.jailFree,p.bankrupt?1:0,p.human?1:0,p.away?1:0,p.loan,...p.sh,p.cards]),N:G.players.map(p => [p.name,p.piece,p.pid||p.remote||""]),pot:G.pot,bx:G.box,K:G.stk,Kp:G.stp,B:G.bo?[G.bo.k,G.bo.u]:null,M:G.goals.map(g => [g.k,g.by]),ev:G.event?G.event.id:"",ov:G.over?1:0,why:G.why||"",lr:G.lastRoll,msg:clip($("msg").textContent,90),A:G.au||null,X:[G.ph||0,G.mv||0,G.db?1:0,G.doubles||0,G.ac||[],G.later||[]]};
  const q = NET.q.map(x => x.spec), base = bytes({pid:PID,h,s,q}); let e = NET.ring.slice(); while(e.length && base+bytes(e) > 3700) e.shift(); say({h,s,q,e});
}
function hostTick(){
  if(G && G.gid===NET.gid){ const o = bestHost(); if(o && (epOf(o) > NET.ep || (epOf(o)===NET.ep && String(o.presence.pid) < PID))) return stepDown(false); }
  if(!G || G.gid!==NET.gid){ NET.seats = NET.seats.filter(s => online(s.pid)); others().forEach(p => { const d = p.presence, pid = clip(d.pid,16); if(d.join!==NET.gid || !pid) return; const nm2 = clip(d.name,12).trim()||"Visitante", pc = PIECES.includes(d.piece)?d.piece:"gato", s = NET.seats.find(x => x.pid===pid); if(s){ s.name = nm2; s.want = pc; } else if(NET.seats.length < MAXP-1) NET.seats.push({pid,name:nm2,piece:pc,want:pc}); }); { const u = new Set([NET.me.piece]); NET.seats.forEach(s => { s.piece = u.has(s.want) ? PIECES.find(x => !u.has(x)) : s.want; u.add(s.piece); }); } flush(); return; }
  others().forEach(p => { const d = p.presence, idx = G.players.findIndex(x => x.remote && x.remote===d.pid); if(idx < 0 || d.join!==NET.gid) return;
    if(d.r && typeof d.r==="object") NET.q.slice().forEach(x => { if(x.to===idx && Object.hasOwn(d.r,x.spec.id) && x.ok(d.r[x.spec.id])) settle(x,d.r[x.spec.id]); });
    if(Array.isArray(d.c)) d.c.forEach(c => { if(Array.isArray(c) && Number.isFinite(c[0]) && c[0] > (NET.seen[d.pid]||0)){ NET.seen[d.pid] = c[0]; try{ command(idx,c[1],c[2]); }catch(e){ console.error(e); } } }); });
}
function settle(x, v){ NET.q = NET.q.filter(y => y!==x); clearInterval(x.t); if(x.btn) setActions([]); x.res(v); touch(); }
/* Pergunta a um jogador remoto; se ele sair da tela ou demorar, o robô assume */
const IDLE = 45, GONE = 8;
function prompt(to, spec, ok = () => true){ return new Promise(res => { const p = G.players[to], x = {to,res,ok,spec:{...spec,id:"q"+(++NET.qid),to}}; let gone = 0, tm = 0; NET.q.push(x); touch();
  x.t = setInterval(() => { tm++; gone = present(p.remote) ? 0 : gone+1; if(gone > GONE || tm >= IDLE) away(to); },1000); }); }
/* O mesmo prazo vale para quem está no aparelho que comanda */
function hold(idx, job, fb){ if(!isHost()) return job(); return new Promise(res => { let tm = 0; const x = {to:idx, end:v => { clearInterval(x.t); NET.lq = NET.lq.filter(y => y!==x); res(v); }, fb}; NET.lq.push(x); x.t = setInterval(() => { if(++tm===IDLE-20) hurry(); if(tm >= IDLE) away(idx); },1000); job().then(v => x.end(v)); }); }
const hurry = () => { toast("Sua vez! Em 20 segundos o robô joga por você","#c0392b",3000); snd("turn"); buzz(200); };
function away(idx){ const p = G.players[idx]; if(!isHost() || !p.human || p.away) return; p.human = false; p.away = true; toast(`O robô joga por ${p.name} até a volta`,p.color,2200); log(`${p.name} ficou ausente e o robô assumiu.`); NET.q.filter(x => x.to===idx).forEach(x => settle(x,x.spec.fb)); const l = NET.lq.filter(x => x.to===idx); if(l.length){ closeAllModals(); insets(); setActions([]); l.forEach(x => x.end(x.fb)); } renderAll(); }
function comeBack(){ const p = G && G.players[viewer]; if(!p || !p.away || !NET.role || Date.now()-(NET.bk||0) < 2500) return; NET.bk = Date.now(); if(isGuest()){ ["pid","join","vis"].forEach(k => delete sent[k]); say({pid:PID,join:NET.gid,vis:1}); return send("back"); } p.away = false; p.human = true; toast("Você voltou ao jogo",p.color,1200); setActions([]); renderAll(); }

/* ---------- troca de comando ----------
   h.ep conta quantas vezes o comando mudou: vale sempre o maior. h.b bate a cada 2,5 s enquanto o aparelho está vivo.
   Quando o comando some, o primeiro jogador presente, na ordem da mesa, assume com o último estado recebido. */
const epOf = p => +p.presence.h.ep||1;
const bestHost = () => others().filter(p => p.presence.h && p.presence.h.g===NET.gid).sort((a,b) => epOf(b)-epOf(a) || (String(a.presence.pid) < String(b.presence.pid) ? -1 : 1))[0];
const heirs = not => G.players.map(p => p.pid).filter(id => id && id!==not && (id===PID ? !document.hidden : present(id)));
const stopAsking = () => { NET.q.forEach(x => clearInterval(x.t)); NET.lq.forEach(x => clearInterval(x.t)); NET.q = []; NET.lq = []; closeAllModals(); setActions([]); $("cardx").hidden = $("wheel").hidden = true; NET.asking = false; NET.cur = null; redraw = null; };
function startHost(ep, me){ NET.role = "host"; NET.ep = G.ep = ep; NET.me = {name:me.name,piece:me.piece}; NET.seats = G.players.filter(p => p.pid && p.pid!==PID).map(p => ({pid:p.pid,name:p.name,piece:p.piece})); NET.ring = []; NET.q = []; NET.lq = []; NET.queue = []; NET.st = null; NET.seen = {}; others().forEach(p => { if(Array.isArray(p.presence.c)) NET.seen[p.presence.pid] = Math.max(0,...p.presence.c.map(c => +c[0]||0)); }); say({pid:PID,vis:1,join:null,r:null,c:null}); NET.cmds = []; NET.res = {}; touch(); }
/* Este aparelho passa a rodar a partida, do ponto em que ela estava */
function takeOver(){
  const s = NET.raw, X = Array.isArray(s.X)?s.X:[], num = v => Number.isFinite(v)?v:0, from = NET.hName; stopAsking(); readState(s); G = {...G, guest:false, au:null, ph:Math.min(4,num(X[0])), mv:num(X[1])%N, db:!!X[2], doubles:num(X[3]), ac:STOCKS.map((x,k) => num((X[4]||[])[k])), later:(Array.isArray(X[5])?X[5]:[]).filter(x => x && G.players[x.k]).map(x => ({r:num(x.r),k:x.k,v:num(x.v)})), chanceDeck:shuffle([...CHANCE]), chestDeck:shuffle([...CHEST]), nope:{}, tradeCd:{}, offered:{}, code:NET.code||"", cash:S.cash};
  if(G.bo) G.bo.ok = Math.random() < .75; G.players.forEach(p => { p.remote = p.pid && p.pid!==PID ? p.pid : ""; }); const me = G.players[viewer]; if(me.away){ me.away = false; me.human = true; } setupExtras(); startHost((NET.hEp||1)+1,me); renderAuc(); log(`${from||"Quem comandava a mesa"} saiu da tela. A partida continua.`,"s"); runGame(G);
}
/* Deixa de comandar. leaving: saindo da tela agora, com o estado final à disposição dos outros */
function stepDown(leaving){ clearTimeout(tch); tch = 0; if(leaving) flush(); const h = JSON.parse(sent.h||"null"); stopAsking(); NET.role = "guest"; G = {...G, guest:true, au:null}; renderAuc(); NET.raw = JSON.parse(sent.s||"null")||NET.raw; NET.hEp = NET.ep; NET.hName = ""; NET.last = 0; NET.peer = ""; NET.queue = []; NET.st = null; NET.done = new Set(); NET.on = true; NET.dead = "";
  if(leaving){ say({h:{...h,out:1},q:null,join:NET.gid,name:NET.me.name,piece:NET.me.piece}); if(NET.room && NET.room.now) NET.room.now(); } else { say({h:null,s:null,e:null,q:null,join:NET.gid,name:NET.me.name,piece:NET.me.piece}); lsDel("magnata.save"); guestTick(); } }
setInterval(() => { if(isHost() && G && G.gid===NET.gid && !G.over){ NET.bt++; flush(); } },2500);
setInterval(() => { // vigia: alguém precisa estar comandando
  const now = Date.now(), slept = now-(NET.wk||now) > 2500; NET.wk = now; if(!isGuest() || !G || G.over || G.gid!==NET.gid || !NET.raw || document.hidden || !NET.room || (NET.room.connected && !NET.room.connected())){ NET.dead = ""; NET.seenAt = now; return; }
  const o = bestHost(), h = o && o.presence.h, id = h ? o.peer+h.b : ""; if(slept || id!==NET.hb){ NET.hb = id; NET.seenAt = now; } const dead = !o ? "gone" : h.out ? "out" : now-NET.seenAt > 9000 ? "stale" : ""; if(dead!==NET.dead){ NET.dead = dead; NET.deadAt = now; if(dead) setMsg("Passando o comando da mesa…"); } if(!dead) return;
  const k = heirs(o ? o.presence.pid : NET.hPid===PID ? "" : NET.hPid).indexOf(PID); if(k >= 0 && now-NET.deadAt >= ({out:250,gone:2200,stale:0}[dead])+k*2500) takeOver();
},400);
document.addEventListener("visibilitychange",() => { if(!NET.role) return; if(document.hidden){ say({vis:0}); if(isHost() && G && G.gid===NET.gid && !G.over && heirs(PID).length) stepDown(true); else if(NET.room && NET.room.now) NET.room.now(); } else { NET.wk = 0; NET.dead = ""; NET.seenAt = Date.now(); say({vis:1}); setTimeout(comeBack,1200); } });
document.addEventListener("pointerdown",() => { if(NET.role) comeBack(); });
/* Reabriu o jogo no meio de uma mesa: se outro aparelho já comanda, entra como jogador; senão, volta a comandar */
async function resumeOnline(s){ const r = await busy("Voltando à mesa",async out => { const x = await netOpen(s.code||""); if(!x) return null; NET.gid = s.gid; for(let k=0;k<20 && !out();k++){ if(bestHost()) return "guest"; await sleep(200); } return "host"; }); if(r===CANCEL) return netClose(); if(r==="guest"){ const m = s.players.find(p => !p.remote)||{}; NET.me = {name:m.name||S.slots[0].name,piece:m.piece||S.slots[0].piece}; return joinLobby(s.gid); } loadGame(r||"solo"); }
const okProps = a => Array.isArray(a) && a.length <= 43 && a.every(i => Number.isInteger(i) && i >= 0 && i < N) ? [...new Set(a)] : null;
const okSide = s => { const p = s && okProps(s.props); return p && Number.isInteger(s.cash) && s.cash >= 0 ? {props:p,cash:s.cash,card:!!s.card} : null; };
function command(idx, op, a){
  const p = G.players[idx]; if(op==="m"){ if(EMOTES[a]) bubble(idx,a); return; } if(G.over || p.bankrupt) return; if(p.away){ p.away = false; p.human = true; toast(`${p.name} voltou ao jogo`,p.color); renderAll(); } if(op==="back") return;
  if(op==="trade"){ const g = a && okSide(a.give), h = a && okSide(a.get); if(g && h && Number.isInteger(a.to) && G.players[a.to] && a.to!==idx) propose(idx,a.to,g,h); return; } if(Number.isInteger(a) && a > -2 && a < 1000) doAct(op,idx,a);
}

/* ---------- quem está em outro aparelho ---------- */
function send(op, a){ NET.cmd = Math.max(NET.cmd+1,Date.now()); NET.cmds = [...NET.cmds,[NET.cmd,op,a]].slice(-6); while(NET.cmds.length > 1 && bytes(NET.cmds) > 2600) NET.cmds.shift(); say({c:NET.cmds}); }
function answer(id, v){ NET.res[id] = v; const k = Object.keys(NET.res); if(k.length > 5) delete NET.res[k[0]]; say({r:{...NET.res}}); }
function guestTick(){
  const hp = bestHost(); if(!hp) return; NET.on = true; if(hp.presence.h.out && NET.raw) return; if(sent.h && sent.h!=="null"){ say({h:null,s:null,e:null,q:null}); lsDel("magnata.save"); }
  const d = hp.presence; if(!d.s || d.s.g!==NET.gid) return; if(!Array.isArray(d.s.P) || !Array.isArray(d.s.N)) return;
  if(!G || G.gid!==NET.gid){ const me = d.s.N.findIndex(n => n[2]===PID); if(me < 0){ leaveOnline(); modal({title:"A partida começou sem você",sub:"A mesa estava cheia. Peça para entrar na próxima.",buttons:[{label:"Certo",value:1,cls:"main"}]}); return; } joinTable(d.s,me); NET.last = Math.max(0,...(d.e||[]).map(e => e[0])); NET.peer = hp.peer; }
  if(NET.peer && NET.peer!==hp.peer) NET.last = 0; NET.peer = hp.peer; const fresh = (d.e||[]).filter(e => Array.isArray(e) && e[0] > NET.last); if(fresh.length){ NET.last = fresh[fresh.length-1][0]; NET.queue.push(...fresh); } NET.st = NET.raw = d.s; NET.hEp = epOf(hp); NET.hPid = d.pid; NET.hName = clip(d.h.name,12); NET.pq = Array.isArray(d.q) ? d.q : []; pump();
}
function joinTable(s, me){
  G = {gid:s.g, guest:true, players:s.N.slice(0,MAXP).map((n,i) => ({name:clip(n[0],12),piece:PIECES.includes(n[1])?n[1]:"gato",color:PCOLORS[i],pid:clip(n[2],16),remote:n[2]===PID?"":clip(n[2],16),human:true,money:s.P[i][0],pos:s.P[i][1]%N||0,jail:0,jailFree:0,bankrupt:false,delta:0,dt:0})), owners:new Array(N).fill(-1), houses:new Array(N).fill(0), mortgaged:new Array(N).fill(false), turn:0, round:s.r, over:false, level:s.lv, limit:s.L, pot:0, event:null, hist:[], lastRoll:0};
  viewer = me; readState(s); G.resumed = s.r > 1; enterTable();
}
function readState(s){
  const num = (v,d=0) => Number.isFinite(v) ? v : d; for(let i=0;i<N;i++){ const o = String(s.o)[i]; G.owners[i] = o==="-"||!G.players[+o] ? -1 : +o; G.houses[i] = Math.min(5,+String(s.h)[i]||0); G.mortgaged[i] = String(s.m)[i]==="1"; }
  G.players.forEach((p,i) => { const q = s.P[i]||[]; if(num(q[0])!==p.money){ p.delta = num(q[0])-p.money; p.dt = Date.now(); } p.money = num(q[0]); p.pos = Math.abs(num(q[1]))%N; p.jail = num(q[2]); p.jailFree = num(q[3]); p.bankrupt = !!q[4]; p.human = !!q[5]; p.away = !!q[6]; p.loan = num(q[7]); p.sh = STOCKS.map((x,k) => num(q[8+k])); p.cards = String(q[8+STOCKS.length]||"").replace(/[^ecdpno]/g,"").slice(0,HAND); }); G.box = Number.isInteger(s.bx) && BOARD[s.bx] ? s.bx : -1; G.stk = STOCKS.map((x,k) => num((s.K||[])[k],100)||100); G.stp = STOCKS.map((x,k) => num((s.Kp||[])[k],100)||100); G.bo = Array.isArray(s.B) && STOCKS[s.B[0]] ? {k:s.B[0],u:s.B[1] > 0?1:-1} : null; if(s.r > G.round || !G.sk) stockHist(); G.goals = (Array.isArray(s.M)?s.M:[]).filter(m => Array.isArray(m) && Object.hasOwn(GOALS,m[0])).slice(0,3).map(m => ({k:m[0],by:G.players[m[1]]?m[1]:-1})); if(s.r > G.round) G.hist.push(G.players.map((p,i) => p.bankrupt?0:netWorth(i)));
  G.turn = Math.min(G.players.length-1,num(s.t)); G.round = num(s.r,1); G.limit = num(s.L); G.level = LEVELS[s.lv]?s.lv:"normal"; G.pot = num(s.pot); G.event = EVENTS.some(e => e.id===s.ev) ? {id:s.ev} : null; G.lastRoll = num(s.lr); G.au = s.A && BOARD[s.A.i] ? s.A : null; G.sp = s.sp;
}
async function pump(){
  if(NET.busy) return; NET.busy = true; const g = G;
  try{ while(G===g && (NET.queue.length || NET.st)){
      while(NET.queue.length && G===g){ const e = NET.queue.shift(), k = e[1], a = e.slice(2), late = NET.queue.length > 34, P = i => G.players[i]; World.setSpeed(late?.15:NET.queue.length > 16?.4:PACE[G.sp]||1);
        if(k==="r"){ setTurn(); $("dres").hidden = true; World.overview(); snd("dice"); await World.roll(+a[0]||1,+a[1]||1,() => snd("land")); $("dres").hidden = false; $("dres").innerHTML = `${+a[0]} + ${+a[1]} = <b>${+a[0]+ +a[1]}</b>`; }
        else if(k==="h" && P(a[0])){ P(a[0]).pos = a[1]%N; const h = World.hop(a[0],a[1]%N,Math.min(200,+a[2]||150)); if(a[0]===viewer) World.followTok(viewer); else World.watch(a[0]); await h; snd("step"); }
        else if(k==="y" && P(a[0])){ P(a[0]).pos = a[1]%N; await World.fly(a[0],a[1]%N,P(a[0]).color); } else if(k==="L" && P(a[0])){ World.landFx(a[0],P(a[0]).color); snd("land"); }
        else if(k==="b" && BOARD[a[0]]) World.beam(a[0],PCOLORS[a[1]]||"#ff5a3c"); else if(k==="c") World.coins(a[0]%N,Math.min(40,+a[1]||10)); else if(k==="x") World.transfer(a[0],a[1],Math.min(24,+a[2]||8)); else if(k==="k") World.shake(); else if(k==="t") toast(clip(a[0],140),/^#[0-9a-f]{6}$/i.test(a[1])?a[1]:"#0b6477",Math.min(3000,+a[2]||1500)); else if(k==="l") log(clip(a[0],220),/^[gbs]$/.test(a[1])?a[1]:""); else if(k==="s" && SND[a[0]]) snd(a[0]); else if(k==="f" && BOARD[a[0]]) floatAt(a[0],clip(a[1],30),/^[a-z ]*$/.test(a[2]||"")?a[2]:""); else if(k==="m" && P(a[0]) && EMOTES[a[1]]) bubble(a[0],a[1]);
        else if(k==="w" && P(a[0]) && WHEEL[a[1]]){ showWheel(a[1],P(a[0]).name); setTimeout(() => { $("wheel").hidden = true; },3300*(PACE[G.sp]||1)); }
        else if(k==="C" && a[0]!==viewer){ const c = $("cardx"); c.innerHTML = cardHTML(a[1]==="chest"?"chest":"chance",clip(a[2],160)); c.hidden = false; setTimeout(() => { c.hidden = true; },1700); } }
      const s = NET.st; NET.st = null; if(!s || G!==g) continue; readState(s); renderAll(); setTurn(); setMsg(clip(s.msg,90)); World.setTime((G.round-1)/3); if(!NET.asking) renderAuc(); if(redraw) redraw();
      if(s.ov && !G.over){ finish(clip(s.why,12)); break; } NET.pq.filter(q => q && q.to===viewer && typeof q.id==="string" && !NET.done.has(q.id)).forEach(q => { NET.done.add(q.id); askMe(q); });
      const live = new Set(NET.pq.map(q => q.id)); if(NET.cur && !live.has(NET.cur) && !(NET.cur in NET.res)){ if(NET.curk==="ask") setActions([]); else if(NET.curk==="bid"){ NET.asking = false; renderAuc(); } else { closeAllModals(); insets(); } NET.cur = null; } backBtn();
    } }catch(e){ console.error(e); } NET.busy = false;
}
const setTurn = () => { const p = cur(); if($("who").dataset.k!==G.gid+G.turn+G.over){ setBanner(p,G.turn===viewer?"Sua vez":`Vez de ${p.name}`); $("who").dataset.k = G.gid+G.turn+G.over; if(G.turn===viewer){ snd("turn"); buzz(60); } World.release(); World.overview(); } };
function backBtn(){ const p = G.players[viewer]; if(p.away && $("actions").hidden) setActions([{label:"Voltar ao jogo",cls:"main big",fn:() => { NET.bk = 0; comeBack(); }}]); }
const cleanSide = s => okSide(s)||emptySide();
async function askMe(q){
  if(["buy","build","bid"].includes(q.k) && !BOARD[q.i]) return answer(q.id,q.fb); if(q.k==="offer"){ if(!G.players[q.from]) return; q = {...q,give:cleanSide(q.give),get:cleanSide(q.get)}; } NET.cur = q.id; NET.curk = q.k; if(q.k!=="info") setTimeout(() => { if(NET.cur===q.id && !(q.id in NET.res) && isGuest()) hurry(); },(IDLE-20)*1000); const big = q.k!=="ask" && q.k!=="info"; if(big) NET.asking = q.k==="bid"; buzz(40); const g = G; const v = await showSpec(viewer,q); if(q.k==="bid") NET.asking = false; if(G===g) answer(q.id,v===undefined?q.fb:typeof v==="boolean"?+v:v);
}
const nextState = () => new Promise(r => { const t0 = Date.now(), f = () => Date.now()-t0 > 260 && !NET.busy || Date.now()-t0 > 2500 ? r() : setTimeout(f,60); setTimeout(f,300); });

/* ---------- mesa e convite ---------- */
function leaveOnline(keep){ NET.q.forEach(x => clearInterval(x.t)); NET.lq.forEach(x => clearInterval(x.t)); Object.assign(NET,{role:"",gid:"",ring:[],q:[],seats:[],queue:[],st:null,watch:null,asking:false,cur:null,on:false,peer:"",cmds:[],res:{},lq:[],raw:null,ep:1,dead:"",hName:"",hPid:""}); say({h:null,s:null,e:null,q:null,join:null,c:null,r:null}); if(!keep) netClose(); }
const seatRow = (s,i,tag) => `<div class="seat" style="--c:${PCOLORS[i]}"><span class="av">${face(s)}</span><b>${esc(s.name)}</b><small>${tag}</small></div>`;
async function openOnline(){ if(!IN_CLAUDE) return openByCode();
  const me = NET.me = {name:S.slots[0].name==="Você"?"":S.slots[0].name, piece:S.slots[0].piece}; let el, box; const wait = modal({title:"Jogar online",sub:"Conectando…",dismiss:true,buttons:[{label:"Voltar",value:0}],onMount:(d,c) => { box = c; }}); let left = false; wait.then(v => { if(v!=="ok") left = true; }); const r = await netOpen(); if(left) return; box("ok");
  if(!r) return modal({title:"Online indisponível aqui",sub:"Abra o jogo pelo link do Claude, com a sua conta conectada. Quem você convidar também precisa entrar com uma conta do Claude.",dismiss:true,buttons:[{label:"Entendi",value:1,cls:"main"}]});
  let pick2 = null; const list = () => { const l = others().filter(p => p.presence.h && typeof p.presence.h.g==="string"), b = el.querySelector("#mesas"); if(!b) return; if(paint(b,l.map((p,i) => { const h = p.presence.h, st = Array.isArray(h.seats)?h.seats:[], mine = st.some(x => x[0]===PID), can = mine || (h.st==="open" && st.length < MAXP-1); return `<div class="seat" style="--c:${PCOLORS[i%6]}"><span class="av">${face({piece:h.hp})}</span><b>Mesa de ${esc(clip(h.name,12))}</b><small>${h.st==="open"?`${st.length+1} de ${MAXP} jogadores`:"Partida em andamento"}</small><button class="btn sm main" data-g="${esc(clip(h.g,24))}" ${can?"":"disabled"}>${mine&&h.st!=="open"?"Voltar":"Entrar"}</button></div>`; }).join("")||'<p class="desc">Nenhuma mesa aberta agora. Crie a sua e convide a turma.</p>')) b.querySelectorAll("[data-g]").forEach(x => x.onclick = () => { pick2 = x.dataset.g; saveMe(); x.closest(".dlg").dataset.go = "1"; closeIt("join"); }); }; let closeIt; const saveMe = () => { me.name = clip(el.querySelector("#myname").value,12).trim()||"Jogador"; S.slots[0].name = me.name; S.slots[0].piece = me.piece; lsSet("magnata.settings",JSON.stringify(S)); };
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
  NET.me = NET.me || {name:S.slots[0].name,piece:S.slots[0].piece}; let full = false; const hs = () => others().map(p => p.presence.h).filter(Boolean).sort((a,b) => (b.ep||1)-(a.ep||1)), host = () => hs().find(h => h && typeof h.g==="string" && (Array.isArray(h.seats)?h.seats:[]).some(x => x[0]===PID) && h.st!=="over") || hs().find(h => { if(!h || typeof h.g!=="string" || h.st==="over") return false; if(h.st==="open" && (h.seats||[]).length < MAXP-1) return true; full = true; return false; });
  const g = await busy("Procurando a mesa",async out => { const r = await netOpen(code); if(!r) return "rede"; for(let k=0;k<300 && !out();k++){ if(k===40) toast("Esperando quem criou a mesa voltar para o jogo…","#33546b",4000); const h = host(); if(h) return h; if(full && k > 15) return "cheia"; await sleep(200); } return ""; });
  if(g===CANCEL) return netClose(); if(g==="rede") return offline(); if(!g || g==="cheia"){ netClose(); return modal({title:g?"Mesa ocupada":"Mesa não encontrada",sub:g?"A partida já começou ou não há mais vagas.":"Confira o código e veja se quem criou a mesa está com o jogo aberto.",dismiss:true,buttons:[{label:"Voltar",value:1,cls:"main"}]}).then(() => openOnline()); }
  lsSet("magnata.mesa",JSON.stringify({c:code,t:Date.now()})); joinLobby(g.g);
}
const inviteHTML = `<div class="tip inv"><b>Como convidar</b><span>Toque em Compartilhar, convide pelo e-mail e peça para a pessoa abrir o link com a conta dela do Claude.</span><claude-share hidden><button class="btn sm">Compartilhar o jogo</button></claude-share></div>`;
async function hostLobby(){
  NET.role = "host"; NET.gid = "m"+Date.now().toString(36)+Math.random().toString(36).slice(2,5); NET.seats = []; NET.ring = []; NET.q = []; NET.lq = []; NET.ep = 1; G = null; if(NET.code) lsSet("magnata.mesa",JSON.stringify({c:NET.code,t:Date.now()})); const o = {bots:4,level:S.level,cash:S.cash,limit:S.limit||30,speed:S.speed}; say({pid:PID,vis:1,join:null}); flush(); let el; const seg = (k,l) => `<div class="seg">${l.map(([v,t]) => `<button data-s="${k}" data-v="${v}" aria-pressed="${String(o[k])===String(v)}">${t}</button>`).join("")}</div>`;
  const seats = () => { const b = el.querySelector("#seats"), n = NET.seats.length+1; paint(b,seatRow(NET.me,0,"Você comanda a mesa")+NET.seats.map((s,i) => seatRow(s,i+1,"Pronto")).join("")+(n < MAXP ? `<p class="desc">${o.bots > n?`${o.bots-n===1?"Um robô completa":o.bots-n+" robôs completam"} a mesa.`:"Ainda cabe mais gente, até 6 pessoas."}</p>` : "")); el.querySelector("#go").disabled = Math.max(n,o.bots) < 2; };
  const v = await modal({title:"Sua mesa está aberta",sub:IN_CLAUDE?"Ela aparece para quem abrir o jogo e tocar em Jogar online.":"Mande o link ou passe o código. Depois de começar, a partida segue mesmo se você sair.",cls:"wide",buttons:[{label:"Fechar mesa",value:0},{label:"Começar",value:"go",cls:"main",id:"go"}],body:`${IN_CLAUDE?"":codeBox()}<div id="seats"></div>${IN_CLAUDE?inviteHTML:""}<div class="opts" id="opts"></div>`,onMount:d => { el = d; if(!IN_CLAUDE) bindCode(d); const op = () => { d.querySelector("#opts").innerHTML = `<div><h4>Robôs completam a mesa</h4>${seg("bots",[[0,"Sem robôs"],[4,"Até 4"],[6,"Até 6"]])}</div><div><h4>Nível dos robôs</h4>${seg("level",Object.entries(LEVELS).map(([k,x]) => [k,x.label]))}</div><div><h4>Dinheiro inicial</h4>${seg("cash",[[1000,"1.000"],[1500,"1.500"],[2500,"2.500"]])}</div><div><h4>Duração</h4>${seg("limit",[[15,"15 rodadas"],[30,"30 rodadas"],[0,"Até falir"]])}</div>`; d.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { const k = b.dataset.s; o[k] = k==="level" ? b.dataset.v : +b.dataset.v; op(); seats(); }); }; op(); NET.watch = seats; seats(); }}); NET.watch = null;
  if(v!=="go"){ leaveOnline(); return openOnline(); }
  const list = [{type:"human",...NET.me},...NET.seats.map(s => ({type:"human",name:s.name,piece:s.piece,remote:s.pid}))]; for(let i=0;list.length<o.bots;i++) list.push({type:"bot",name:BOT_NAMES[i],piece:PIECES.find(x => !list.some(y => y.piece===x))}); S.level = o.level; S.cash = o.cash; S.limit = o.limit; newGame(list,NET.gid);
}
async function joinLobby(gid){
  NET.role = "guest"; NET.gid = gid; NET.on = false; NET.done = new Set(); NET.last = 0; NET.raw = null; NET.peer = ""; G = null; say({pid:PID,vis:1,name:NET.me.name,piece:NET.me.piece,join:gid,h:null,s:null,e:null,q:null,r:null,c:null}); let el, close; const draw = () => { const p = others().find(x => x.presence.h && x.presence.h.g===gid); if(G) return; if(!p){ return; } const h = p.presence.h; paint(el.querySelector("#seats"),seatRow({piece:h.hp,name:clip(h.name,12)},0,"Comanda a mesa")+(h.seats||[]).map((s,i) => seatRow({name:clip(s[1],12),piece:s[2]},i+1,s[0]===PID?"Você":"Pronto")).join("")); };
  const w = modal({title:"Você está na mesa",sub:"A partida começa quando quem criou a mesa tocar em Começar.",buttons:[{label:"Sair da mesa",value:"out"}],body:'<div id="seats"></div>',onMount:(d,c) => { el = d; close = c; NET.watch = draw; draw(); }}); guestTick(); const v = await w; NET.watch = null; if(v==="out"){ leaveOnline(); openOnline(); }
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
      <p class="tip">Toque no peão para trocar. Com mais de uma pessoa, joguem passando o aparelho.</p><div class="opts"><div><h4>Dificuldade</h4>${seg("level",Object.entries(LEVELS).map(([k,v]) => [k,v.label]))}</div><div><h4>Dinheiro inicial</h4>${seg("cash",[[1000,"1.000"],[1500,"1.500"],[2500,"2.500"]])}</div><div><h4>Duração</h4>${seg("limit",[[15,"15 rodadas"],[30,"30 rodadas"],[0,"Até falir"]])}</div><div><h4>Ritmo</h4>${seg("speed",[["normal","Normal"],["fast","Rápido"],["turbo","Turbo"]])}</div></div>`;
    box.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { const s = D.slots[+b.dataset.p], u = D.slots.filter(x => x!==s).map(x => x.piece); let k = PIECES.indexOf(s.piece); do k = (k+1)%PIECES.length; while(u.includes(PIECES[k])); s.piece = PIECES[k]; draw(); }); box.querySelectorAll("input").forEach((x,i) => x.oninput = () => { D.slots[i].name = x.value; });
    box.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { D.slots[+b.dataset.t].type = b.dataset.v; draw(); }); box.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { const k = b.dataset.s; D[k] = ["cash","limit"].includes(k) ? +b.dataset.v : b.dataset.v; draw(); });
    const on = D.slots.filter(s => s.type!=="off"); el.querySelector("#go").disabled = on.length < 2 || !on.some(s => s.type==="human"); };
  modal({title:"Nova partida", dismiss:true, cls:"wide", buttons:[{label:"Voltar", value:false}, {label:"Começar", value:"go", cls:"main", id:"go"}], onMount:d => { el = d; draw(); }}).then(v => { if(v!=="go") return; S = D; lsSet("magnata.settings",JSON.stringify(S)); if(NET.role) leaveOnline(); newGame(); });
}
const openRules = () => modal({title:"Como jogar", dismiss:true, cls:"wide rules", buttons:[{label:"Entendi", value:true, cls:"main"}], body:`
  <h4>Objetivo</h4><p>Leve os rivais à falência ou termine com o maior patrimônio, se a partida tiver limite de rodadas.</p>
  <h4>Seu turno</h4><p>Role os dados e ande. Dupla joga de novo; três duplas seguidas levam à delegacia. Ao passar pela Partida você recebe R$ 300.</p>
  <h4>Comprar e leiloar</h4><p>Parou em um imóvel livre? Compre pelo preço ou mande a leilão, com lances de todos. O monumento ganha a bandeira do dono.</p>
  <h4>Metrô e roleta</h4><p>No metrô, pague R$ 100 e desça em qualquer imóvel livre, ou siga de graça até a outra estação. Na roleta, gire e veja: dinheiro, obra grátis, habeas corpus, o pote ou a delegacia.</p>
  <h4>Banco</h4><p>Pegue empréstimo de até 40% do valor dos seus imóveis, com teto de R$ 1.000 e juros de 10% a cada passagem pela Partida. Dívida reduz o seu patrimônio.</p>
  <h4>Bolsa</h4><p>São 5 empresas com 30 ações cada, e cada uma vive de um setor: aeroportos, obras, cartões-postais, estádios e companhias. Aluguel e obra no setor fazem a ação subir. Com 10 ações ou mais, e mais que todos, você controla a empresa e ganha 25% do que gira no setor. A cada passagem pela Partida, suas ações pagam 10% do valor em dividendos. O boato da rodada acerta 3 em cada 4 vezes.</p>
  <h4>Cartas na manga</h4><p>Você começa com uma, ganha outra ao passar pela Partida e guarda até três. Escudo e Cupom agem sozinhos. Dado viciado, PIX coletivo, Denúncia e Obra relâmpago você usa antes de rolar, uma por vez de jogar.</p>
  <h4>Caixa surpresa</h4><p>Quando uma caixa aparece no tabuleiro, o primeiro que passar por ela leva dinheiro ou uma carta.</p>
  <h4>Votação</h4><p>De vez em quando a mesa toda decide junta: taxar o mais rico, dividir o pote, congelar aluguéis. Empate mantém tudo como está.</p>
  <h4>Metas</h4><p>Cada partida sorteia três metas. O primeiro a cumprir cada uma ganha R$ 400.</p>
  <h4>Aluguel e obras</h4><p>O grupo de cor completo dobra o aluguel do terreno e libera obras até o nível 5, sempre por igual entre os imóveis. Sem o grupo, o limite é o nível 2.</p>
  <h4>Duelo 1x1</h4><p>Partida rápida para dois. Vocês escolhem os primeiros imóveis, decidem se andam um dado, o outro ou a soma, e têm três golpes de uso único. Vence quem completar 3 grupos, falir o rival ou tiver mais patrimônio na rodada 15.</p>
  <h4>Negociar</h4><p>Escolha o que quer e toque em Quanto você quer? para ouvir o preço, ou monte a sua oferta. Vale para qualquer imóvel com dono, de qualquer jogador, a qualquer momento, mesmo fora da sua vez: obras e hipoteca vão junto. Um toque no jogador ou na escritura já abre a proposta.</p>
  <h4>Jogar online</h4><p>Crie uma mesa e convide até 5 pessoas pelo link ou pelo código. Depois de começar, a partida não depende de ninguém: se quem criou sair da tela, outro aparelho assume o comando. Quem sai ou demora mais de um minuto é substituído por um robô e volta ao tocar na tela.</p>
  <h4>Faltou dinheiro</h4><p>Venda obras, hipoteque por metade do preço ou negocie. Quitar a hipoteca custa 55% do preço. Sem bens suficientes, é falência.</p>
  <h4>Eventos e pote</h4><p>Cada rodada pode mudar as regras (Copa, frente fria, décimo terceiro) e trazer um plantão com reviravolta. Às vezes é você quem decide: garantir o certo ou arriscar. Imprevistos do dia a dia também mexem no caixa. Impostos e multas vão para o pote, que fica com quem parar no Feriadão.</p>
  <h4>Câmera</h4><p>Arraste para girar, use dois dedos ou a roda do mouse para aproximar e toque em qualquer casa para ver a escritura.</p>`});
async function openMenu(){
  const live = G && !G.over, b = []; if(live) b.push({label:"Continuar", value:0, cls:"main"}); if(isGuest()) b.push({label:"Como jogar", value:"rules"},{label:"Sair da mesa", value:"title"}); else b.push({label:"Nova partida", value:"new"}, {label:"Como jogar", value:"rules"}); if(live && !isGuest()) b.push({label:"Encerrar por patrimônio", value:"end"}, {label:"Tela inicial", value:"title"});
  const v = await modal({title:NET.role?"Menu":"Pausa", sub:NET.role && NET.code ? `Código da mesa: <b>${NET.code}</b>` : "", dismiss:true, cls:"slim menu", buttons:b}); if(v==="new") openSetup(); else if(v==="rules"){ await openRules(); openMenu(); } else if(v==="end"){ if(G && !G.over) finish("limit"); } else if(v==="title"){ saveGame(); G = null; if(NET.role) leaveOnline(); titleScreen(); }
}
function titleScreen(){ closeAllModals(); App.awake(false); document.body.classList.add("title"); $("resume").hidden = !lsGet("magnata.save"); $("play").classList.toggle("main",$("resume").hidden); World.reset(); World.setPlayers(S.slots.map((s,i) => ({piece:s.piece,color:PCOLORS[i],pos:[55,32,7,16,20,46][i]}))); World.layout([55,32,7,16,20,46].map((pos,i) => ({pos,color:PCOLORS[i]})),-1,true); World.demo(PCOLORS); insets(); World.setMenu(true); }

/* ============================ INÍCIO ============================ */
document.addEventListener("keydown", e => { if(modalOpen() || (e.key!==" " && e.key!=="Enter") || /^(BUTTON|INPUT)$/.test(document.activeElement.tagName)) return; const b = document.querySelector("#actions .primary:not(:disabled)"); if(b){ e.preventDefault(); b.click(); } });
document.addEventListener("pointerdown", () => { try{ if(!muted) ctx(); }catch(e){} }); document.addEventListener("click", e => { if(e.target.closest && e.target.closest("button")) snd("click"); });
const syncSound = () => { $("soundBtn").innerHTML = ic(muted?"mute":"sound"); $("soundBtn").setAttribute("aria-label",muted?"Ligar som":"Desligar som"); };
$("soundBtn").onclick = () => { muted = !muted; lsSet("magnata.mute",muted?"1":"0"); syncSound(); snd("coin"); }; syncSound(); $("menuBtn").innerHTML = ic("menu"); $("menuBtn").onclick = openMenu; $("camBtn").innerHTML = ic("cam");
$("camBtn").onclick = () => { const o = ["cine","fixed","top"]; S.cam = o[(o.indexOf(S.cam)+1)%3]; lsSet("magnata.settings",JSON.stringify(S)); World.setMode(S.cam); toast({cine:"Câmera acompanha a jogada",fixed:"Câmera parada",top:"Visão de cima"}[S.cam],"#0b6477",1200); };
$("tradeBtn").insertAdjacentHTML("afterbegin",ic("trade")); $("propBtn").insertAdjacentHTML("afterbegin",ic("home")); $("logBtn").insertAdjacentHTML("afterbegin",ic("log")); $("bankBtn").insertAdjacentHTML("afterbegin",ic("bank")); $("bankBtn").onclick = () => openBank("banco"); $("tick").onclick = () => openBank("bolsa"); $("tradeBtn").onclick = openTrade; $("propBtn").onclick = () => portfolio(viewer); $("logBtn").onclick = () => modal({title:"Diário da partida", dismiss:true, cls:"wide", body:`<div class="log">${$("log").innerHTML}</div>`, buttons:[{label:"Fechar", value:1}]});
$("play").onclick = openSetup; $("duel").onclick = openDuel; $("onl").onclick = openOnline; $("emoBtn").onclick = openEmotes; $("rulesBtn").onclick = openRules; $("resume").onclick = () => { if(!loadGame()) openSetup(); };
addEventListener("resize",insets);
/* ---------- aplicativo ---------- */
App.onInstallable(() => { $("instalar").hidden = IN_CLAUDE || !App.canInstall(); });
$("instalar").onclick = async () => { if(await App.install()!=="ios") return; modal({title:"Instalar no iPhone",sub:"Abra esta página no Safari e siga os passos.",dismiss:true,body:'<ol class="passos"><li>Toque em <b>Compartilhar</b>, o quadrado com a seta para cima.</li><li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>. O Magnata vira um app, em tela cheia.</li></ol>',buttons:[{label:"Entendi",value:1,cls:"main"}]}); };
if(!IN_CLAUDE) App.startWorker(() => { $("nova").hidden = false; }); $("nova").onclick = () => location.reload(); // a partida fica salva a cada turno
function openLink(){ const q = new URLSearchParams(location.search), m = Link.cleanCode(q.get("mesa")), ir = q.get("ir"); if(!m && !ir) return; history.replaceState(null,"",location.pathname+location.hash); if(!IN_CLAUDE && Link.validCode(m)) openByCode(m); else if(ir==="nova") openSetup(); else if(ir==="duelo") openDuel(); else if(ir==="online") openOnline(); }
(async () => {
  const f = Promise.all([document.fonts.load('400 40px "Paytone One"'),document.fonts.load('700 40px Figtree')]).catch(() => {}); await Promise.race([f,sleep(2500)]);
  try{ await World.init($("world"),{board:BOARD, colors:COLORS, onTile:i => { if(G && !modalOpen()) showDeed(i); }, onFrame:trackFloats}); }catch(e){ console.error(e); $("boot").textContent = "Este aparelho não conseguiu abrir o 3D. Tente em outro navegador."; return; }
  f.then(() => World.redrawBoard()); titleScreen(); $("boot").remove(); openLink();
})();
if(location.hash==="#teste") window.MG = {get G(){ return G; }, set S(v){ S = v; }, get S(){ return S; }, newGame, openBank, tradeStock, boss, market, botBank, STOCKS, shareVal, dividend, netWorth, metroStop, roulette, loadGame, openDuel, duelStart, World, NET, set quick(v){ QUICK = v; }, evalOffer, findTrade, counter, cashFor, posVal, openTrade, propose, finish, rollEvent, TWISTS, EVENTS, DAILY, news, POWER, usePower, giveCard, dropBox, showDeed, showSpec, dlg, tradeValid, auction, buy, renderAll, buildHouse, drawCard, get floats(){ return floats; }};
