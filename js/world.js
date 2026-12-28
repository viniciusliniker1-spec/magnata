/* Mundo 3D: ilha, tabuleiro, câmera, dados, peões e efeitos. Não conhece as regras do jogo. */
import * as T from "../lib/three.module.min.js";
import {Kit, LAND, PIECES, piece, land, building, plane, kitMat, U} from "./models.js";

const PX = 256, HALF = 6, IN = 4.5, RING = 3.8;                 // tabuleiro de 12 × 12, casas de 1 × 1,5
const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
const lerp = (a,b,t) => a+(b-a)*t, clamp = (v,a,b) => Math.max(a, Math.min(b, v)), easeOut = t => 1-Math.pow(1-t,3), easeIO = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const back = t => { const c=1.9; return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2); };
let R, S, cam, B, COL, onTile = ()=>{}, onFrame = ()=>{}, speed = 1, W = 1, H = 1, ins = {t:0,b:0,l:0,r:0};
const clock = new T.Clock(); let now = 0, anims = [], busyUntil = 0;

/* animações: f(t de 0 a 1); devolve promessa */
function anim(ms, f, ease = t => t){ ms = Math.max(1, ms*speed); if(reduced) ms = Math.min(ms, 60); return new Promise(res => anims.push({t0:performance.now(), ms, f:t => f(ease(t)), res})); }

/* ---------- geometria das casas ---------- */
export function cell(i){
  if(i===0) return {x:5.25,z:5.25,s:"c"}; if(i===10) return {x:-5.25,z:5.25,s:"c"}; if(i===20) return {x:-5.25,z:-5.25,s:"c"}; if(i===30) return {x:5.25,z:-5.25,s:"c"};
  if(i<10) return {x:IN-(i-.5), z:5.25, s:"b"}; if(i<20) return {x:-5.25, z:IN-(i-10.5), s:"l"}; if(i<30) return {x:-IN+(i-20.5), z:-5.25, s:"t"}; return {x:5.25, z:-IN+(i-30.5), s:"r"};
}
/* nos cantos o vizinho cede o lugar: estes usam um terreno ao lado */
const LOT = {1:[4,3.950],8:[-2,3.800],9:[-3,3.800],11:[-3.970,3.970],18:[-3.800,-2],19:[-3.800,-3],21:[-3.970,-3.970],29:[3.970,-3.970],31:[3.800,-3],32:[3.800,-2],39:[3.800,2.970]};
const landPos = i => { if(LOT[i]) return LOT[i]; const c = cell(i); return c.s==="b" ? [c.x,RING] : c.s==="t" ? [c.x,-RING] : c.s==="l" ? [-RING,c.z] : [RING,c.z]; };
const bandPos = i => { const c = cell(i); return c.s==="b" ? [c.x,4.67] : c.s==="t" ? [c.x,-4.67] : c.s==="l" ? [-4.67,c.z] : [4.67,c.z]; };
const isSide = i => (i>10&&i<20)||(i>30&&i<40);
function hit(x,z){ const a=Math.abs(x), b=Math.abs(z); if(a>HALF||b>HALF) return -1; for(let i=0;i<40;i++){ const c=cell(i), w=c.s==="c"?.75:isSide(i)?.75:.5, d=c.s==="c"?.75:isSide(i)?.5:.75; if(Math.abs(x-c.x)<=w && Math.abs(z-c.z)<=d) return i; }
  for(let i=0;i<40;i++) if(LAND[i]){ const [lx,lz]=landPos(i); if(Math.abs(x-lx)<.5&&Math.abs(z-lz)<.5) return i; } return -1; }

/* ---------- arte do tabuleiro (canvas) ---------- */
const INK = "#12313d";
const ICON = {
  plane:"M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.500z",
  bolt:"M13 2 4 14h6l-1 8 9-12h-6z", drop:"M12 2c4 5.500 7 8.700 7 12.500A7 7 0 0 1 5 14.500C5 10.700 8 7.500 12 2z"
};
function fit(c, words, maxW, size, min, font){ let lines; for(;size>=min;size-=2){ c.font = `${font.w} ${size}px ${font.f}`; lines=[]; let l=""; for(const w of words){ const t=l?l+" "+w:w; if(c.measureText(t).width<=maxW||!l) l=t; else{ lines.push(l); l=w; } } lines.push(l); if(lines.length<=(font.n||3) && lines.every(x=>c.measureText(x).width<=maxW)) break; } return {lines,size:Math.max(size,min)}; }
function drawBoard(cv){
  const c = cv.getContext("2d"), P = v => (v+HALF)*PX; c.fillStyle = "#6cc070"; c.fillRect(0,0,cv.width,cv.height);
  const TF = '"Paytone One","Arial Black",sans-serif', BF = 'Figtree,"Segoe UI",sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  B.forEach((sq,i) => {
    const m = cell(i), w = (m.s==="c"||isSide(i)?1.5:1)*PX, h = (m.s==="c"||!isSide(i)?1.5:1)*PX, x0 = P(m.x)-w/2, y0 = P(m.z)-h/2;
    c.save(); c.translate(x0,y0); c.beginPath(); c.rect(0,0,w,h); c.clip();
    const tint = {start:"#ff5a3c",jail:"#ffb347",free:"#38b8d8",gotojail:"#33546b",chance:"#ff7a59",chest:"#1c9aa8",tax:"#f4d35e",rail:"#e9f1f4",util:"#e9f1f4"}[sq.type] || "#fffaf0";
    c.fillStyle = tint; c.fillRect(0,0,w,h);
    // miolo útil da casa (sem a faixa de cor)
    const bw = .34*PX, a = {x:0,y:0,w,h}; if(sq.group){ if(m.s==="b"){a.y=bw;a.h-=bw;} if(m.s==="t") a.h-=bw; if(m.s==="l") a.w-=bw; if(m.s==="r"){a.x=bw;a.w-=bw;} }
    const cx = a.x+a.w/2, cy = a.y+a.h/2, txt = (t,y,o) => { const f = fit(c,t.split(" "),(o.mw||a.w-22),o.s,o.min||18,{w:o.w||400,f:o.f||TF,n:o.n}); c.fillStyle=o.c||INK; const lh=f.size*1.04; f.lines.forEach((l,k)=>c.fillText(l,o.x||cx,y+(k-(f.lines.length-1)/2)*lh)); };
    const ico = (d,x,y,s,col) => { c.save(); c.translate(x-12*s,y-12*s); c.scale(s,s); c.fillStyle=col; c.fill(new Path2D(d)); c.restore(); };
    if(sq.group){ txt(sq.s||sq.name, cy-a.h*.1, {s:50}); txt("R$ "+sq.price, a.y+a.h*.84, {s:52,w:800,f:BF,c:"#36525d",n:1}); }
    else if(sq.type==="rail"){ if(isSide(i)){ ico(ICON.plane,w*.2,h*.5,4.200,"#2f5d73"); txt(sq.s,h*.38,{s:46,x:w*.64,mw:w*.62}); txt("R$ "+sq.price,h*.76,{s:52,w:800,f:BF,c:"#36525d",n:1,x:w*.64}); } else { ico(ICON.plane,cx,h*.25,5,"#2f5d73"); txt(sq.s,h*.57,{s:46}); txt("R$ "+sq.price,h*.85,{s:52,w:800,f:BF,c:"#36525d",n:1}); } }
    else if(sq.type==="util"){ const el=i===12; if(isSide(i)){ ico(el?ICON.bolt:ICON.drop,w*.17,h*.5,3.800,el?"#f2a900":"#1c9aa8"); txt(sq.s,h*.38,{s:46,x:w*.63,mw:w*.62}); txt("R$ "+sq.price,h*.76,{s:52,w:800,f:BF,c:"#36525d",n:1,x:w*.63}); } else { ico(el?ICON.bolt:ICON.drop,cx,h*.25,4.500,el?"#f2a900":"#1c9aa8"); txt(sq.s,h*.57,{s:46}); txt("R$ "+sq.price,h*.85,{s:52,w:800,f:BF,c:"#36525d",n:1}); } }
    else if(sq.type==="chance"){ txt("?",h*(isSide(i)?.44:.4),{s:isSide(i)?170:230,c:"#fff"}); txt("Sorte ou Revés",h*(isSide(i)?.86:.82),{s:36,c:"#fff",n:isSide(i)?1:2}); }
    else if(sq.type==="chest"){ const y=h*(isSide(i)?.4:.36), s=1.150; c.fillStyle="#ffc93c"; c.beginPath(); c.roundRect(cx-64*s,y-14*s,128*s,62*s,10); c.fill(); c.beginPath(); c.roundRect(cx-64*s,y-60*s,128*s,42*s,[34,34,4,4]); c.fill(); c.fillStyle="#fff"; c.beginPath(); c.roundRect(cx-13*s,y-28*s,26*s,34*s,7); c.fill(); txt("Cofre",h*(isSide(i)?.84:.8),{s:42,c:"#fff",n:1}); }
    else if(sq.type==="tax"){ txt("R$",h*(isSide(i)?.34:.26),{s:isSide(i)?84:100,c:"#c0392b"}); txt(sq.s,h*(isSide(i)?.66:.57),{s:38}); txt("Pague "+sq.amount,h*(isSide(i)?.88:.86),{s:32,w:700,f:BF,c:"#7a5b12",n:1}); }
    else if(m.s==="c"){ const L = {0:["Partida","Receba R$ 200"],10:["Delegacia","Só visitando"],20:["Feriadão","Leve o pote"],30:["Teje preso!","Vá para a delegacia"]}[i]; txt(L[0],h*.8,{s:66,c:i===10?INK:"#fff",n:1}); txt(L[1],h*.925,{s:32,w:700,f:BF,c:i===10?INK:"#fff",n:1}); }
    c.restore(); c.strokeStyle = "#12313d"; c.lineWidth = 5; c.strokeRect(x0,y0,w,h);
  });
  // interior: gramado, rua e calçadão
  const a = P(-IN), s = IN*2*PX; c.fillStyle="#74c878"; c.fillRect(a,a,s,s); c.fillStyle="#6abf6f"; for(let k=0;k<26;k++) if(k%2) c.fillRect(a,a+k*s/26,s,s/26);
  const rr = (v,r,col) => { c.fillStyle=col; c.beginPath(); c.roundRect(P(-v),P(-v),v*2*PX,v*2*PX,r*PX); c.fill(); };
  rr(3.300,.55,"#f2ead8"); rr(3.240,.5,"#56636a"); c.setLineDash([34,30]); c.strokeStyle="#ffe08a"; c.lineWidth=7; c.beginPath(); c.roundRect(P(-3.020),P(-3.020),6.040*PX,6.040*PX,.36*PX); c.stroke(); c.setLineDash([]);
  rr(2.800,.24,"#f2ead8"); c.save(); c.beginPath(); c.roundRect(P(-2.700),P(-2.700),5.400*PX,5.400*PX,.18*PX); c.clip(); c.fillStyle="#f7f3ea"; c.fillRect(P(-2.700),P(-2.700),5.400*PX,5.400*PX);
  c.fillStyle="#2b3a42"; const st=.3*PX, amp=.17*PX, wl=1.350*PX; for(let k=-2;k<20;k++){ if(k%2) continue; const y=P(-2.700)+k*st; c.beginPath(); for(let x=P(-2.800);x<=P(2.800);x+=8) c.lineTo(x,y+Math.sin(x/wl*Math.PI*2)*amp); for(let x=P(2.800);x>=P(-2.800);x-=8) c.lineTo(x,y+st+Math.sin(x/wl*Math.PI*2+.5)*amp); c.fill(); } c.restore();
  const O = P(0); c.fillStyle="#f7f3ea"; c.beginPath(); c.arc(O,O,1.800*PX,0,7); c.fill(); c.fillStyle="#0b6477"; c.beginPath(); c.arc(O,O,1.680*PX,0,7); c.fill(); c.strokeStyle="#ffc93c"; c.lineWidth=9; c.beginPath(); c.arc(O,O,1.550*PX,0,7); c.stroke();
  for(let k=0;k<16;k++){ const t=k/16*Math.PI*2; c.fillStyle=k%2?"#0e7288":"#0b6477"; c.beginPath(); c.moveTo(O,O); c.arc(O,O,1.500*PX,t,t+Math.PI/8); c.fill(); }
  c.fillStyle="#fff"; c.font=`400 ${.5*PX}px ${TF}`; c.fillText("Magnata",O,O-.98*PX); c.fillStyle="#ffc93c"; c.font=`700 ${.2*PX}px ${BF}`; c.fillText("IMOBILIÁRIO",O,O+1.200*PX);
}

/* ---------- céu e mar ---------- */
const TIMES = [ // manhã, tarde, pôr do sol, noite
  {top:"#4db8ea",mid:"#bdeaf5",sun:"#fff1d6",si:3.100,hs:"#dff4ff",hg:"#e8d3a4",hi:1.150,deep:"#0d8fb5",shal:"#4fe0d8",n:0,pos:[7,13,8]},
  {top:"#3aa6e8",mid:"#d6f1f4",sun:"#fffaf0",si:3.300,hs:"#e6f6ff",hg:"#ecd9ae",hi:1.200,deep:"#0a7fb0",shal:"#42d9dc",n:0,pos:[-4,15,8]},
  {top:"#6d5bb5",mid:"#ffb27a",sun:"#ffb070",si:3.000,hs:"#ffd9c4",hg:"#c98a74",hi:1.000,deep:"#2f5f9c",shal:"#f39c86",n:.45,pos:[-11,7.500,6]},
  {top:"#0c1c44",mid:"#27488a",sun:"#a9c3ff",si:1.350,hs:"#7f9fe0",hg:"#3b4a78",hi:.95,deep:"#0b2450",shal:"#1d6f94",n:1,pos:[6,13,7]}
].map(t => { ["top","mid","sun","hs","hg","deep","shal"].forEach(k => t[k] = new T.Color(t[k])); return t; });
const sky = {top:{value:new T.Color()},mid:{value:new T.Color()}}, sea = {uT:{value:0},deep:{value:new T.Color()},shal:{value:new T.Color()},mid:sky.mid,uN:U.night};
let sun, hemi, tCur = 0, tGoal = 0;
function applyTime(t){ const n = TIMES.length, i = Math.floor(t)%n, j = (i+1)%n, f = t-Math.floor(t), a = TIMES[i], b = TIMES[j];
  sky.top.value.lerpColors(a.top,b.top,f); sky.mid.value.lerpColors(a.mid,b.mid,f); sea.deep.value.lerpColors(a.deep,b.deep,f); sea.shal.value.lerpColors(a.shal,b.shal,f);
  sun.color.lerpColors(a.sun,b.sun,f); sun.intensity = lerp(a.si,b.si,f); hemi.color.lerpColors(a.hs,b.hs,f); hemi.groundColor.lerpColors(a.hg,b.hg,f); hemi.intensity = lerp(a.hi,b.hi,f); U.night.value = lerp(a.n,b.n,f); if(glowP) glowP.material.opacity = U.night.value*.8;
  sun.position.set(...a.pos.map((v,k) => lerp(v,b.pos[k],f))); if(S.fog) S.fog.color.copy(sky.mid.value); S.environmentIntensity = lerp(.5,.22,U.night.value); }

function buildSea(){
  const m = new T.ShaderMaterial({uniforms:sea, vertexShader:"varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",
    fragmentShader:`varying vec3 vW; uniform float uT,uN; uniform vec3 deep,shal,mid;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ vec2 p=vW.xz; vec2 q=abs(p)-vec2(5.7); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-2.0;
      float w=n(p*.7+uT*.12)+.5*n(p*1.7-uT*.17); float s=exp(-max(d,0.)*.42);
      vec3 c=mix(deep,shal,clamp(s+.16*(w-.75),0.,1.)); 
      float caus=pow(1.-abs(n(p*1.5+uT*.22)-n(p*1.5-uT*.19+7.)),9.); c+=caus*.13*(.35+s)*mix(1.,.5,uN);
      float f1=sin(d*4.2-uT*1.1+w*2.4); float foam=smoothstep(.86,.98,f1)*smoothstep(1.9,.1,d)*.75+smoothstep(.22,.04,d+.1*w-.08); c=mix(c,vec3(1.)*mix(1.,.6,uN),clamp(foam,0.,.92));
      c=mix(c,mid,smoothstep(26.,72.,length(p))); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}); m.toneMapped = false;
  const o = new T.Mesh(new T.CircleGeometry(80,64), m); o.rotation.x = -Math.PI/2; o.position.y = -.62; S.add(o);
  const k = new T.Mesh(new T.SphereGeometry(85,24,16), new T.ShaderMaterial({side:T.BackSide, depthWrite:false, uniforms:sky, vertexShader:"varying float y; void main(){ y=normalize(position).y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader:"varying float y; uniform vec3 top,mid; void main(){ gl_FragColor=vec4(mix(mid,top,smoothstep(0.,.55,y)),1.);\n#include <colorspace_fragment>\n}"})); S.add(k);
}
function rounded(half, r){ const s = new T.Shape(), a = half; s.moveTo(-a+r,-a); s.lineTo(a-r,-a); s.quadraticCurveTo(a,-a,a,-a+r); s.lineTo(a,a-r); s.quadraticCurveTo(a,a,a-r,a); s.lineTo(-a+r,a); s.quadraticCurveTo(-a,a,-a,a-r); s.lineTo(-a,-a+r); s.quadraticCurveTo(-a,-a,-a+r,-a); return s; }
const slab = (half,r,h,bev,color,y) => { const g = new T.ExtrudeGeometry(rounded(half,r),{depth:h,bevelEnabled:true,bevelThickness:bev[0],bevelSize:bev[1],bevelSegments:5,curveSegments:14}), m = new T.Mesh(g, new T.MeshStandardMaterial({color,roughness:.8})); m.rotation.x = -Math.PI/2; m.position.y = y; m.castShadow = m.receiveShadow = true; S.add(m); return m; };

/* ---------- cenário ---------- */
let glowP, boardTex, boardCv, lands = [], plinths = [], owners = [], morts = [], builds = [], cars = [], clouds = [], jet, cage, siren, boats = [];
function buildIsland(){
  slab(6.850,1.200,.1,[.5,.75],"#f5dfa8",-.72); slab(6.180,.35,.24,[.06,.09],"#0b6477",-.38); slab(6.070,.2,.03,[.02,.03],"#ffc93c",-.055);
  boardCv = document.createElement("canvas"); boardCv.width = boardCv.height = HALF*2*PX; drawBoard(boardCv);
  boardTex = new T.CanvasTexture(boardCv); boardTex.colorSpace = T.SRGBColorSpace; boardTex.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
  const b = new T.Mesh(new T.PlaneGeometry(12,12), new T.MeshStandardMaterial({map:boardTex, roughness:.55})); b.rotation.x = -Math.PI/2; b.position.y = .002; b.receiveShadow = true; S.add(b);
  // faixas de cor em relevo
  const k = new Kit();
  B.forEach((sq,i) => { if(!sq.group) return; const [x,z] = bandPos(i); isSide(i) ? k.box(.32,.045,.94,COL[sq.group],x,0,z) : k.box(.94,.045,.32,COL[sq.group],x,0,z); });
  // praia
  [[-7.050,6.900,1.500],[-6.650,7.250,1.150],[7.100,-6.600,1.450],[7.050,6.800,1.350],[-7.100,-6.850,1.500],[6.750,7.200,1.050],[-7.200,-2,1.250],[7.250,1.500,1.200]].forEach(([x,z,s],i) => k.palm(x,z,s,-.13,i%2?.14:-.14));
  [[-3.200,7.050,"#ff5a3c"],[-1.900,7.150,"#ffc93c"],[2.600,7.080,"#38b8d8"],[4,7.180,"#ff5a3c"],[7.100,-3.100,"#ffc93c"],[-7.100,1.600,"#ff7a59"]].forEach(([x,z,c]) => { k.rod([x,-.14,z],[x+.05,.42,z],.016,"#fff").add(new T.ConeGeometry(.33,.17,12),c,x+.05,.4,z,{rz:-.1}).add(new T.ConeGeometry(.335,.17,6),"#fff",x+.05,.392,z,{rz:-.1,sx:.98,sz:.98}).box(.18,.03,.42,"#fff",x+.32,-.1,z+.05,{rx:-.12}); });
  [[-7.350,4.300,.24],[-7.500,4.700,.16],[7.450,4.200,.22],[1,-7.350,.24],[-4,-7.350,.2],[7.500,-1,.2]].forEach(([x,z,r],i) => k.rock(r,"#9b9486",x,-.18,z,{seed:i+1,sy:.7}));
  // píer e farol
  for(let i=0;i<7;i++) k.box(.42,.035,.17,i%2?"#a5764a":"#b78453",0,-.2,7.350+i*.2); [7.500,8.100,8.550].forEach(z => [-1,1].forEach(s => k.cyl(.03,.03,.5,"#7a5232",s*.2,-.65,z,{seg:7})));
  k.rock(.7,"#8b8578",-10.200,-.62,-7,{sy:.5,seed:3}); for(let i=0;i<5;i++) k.cyl(.27-i*.025,.295-i*.025,.32,i%2?"#ffffff":"#e8483b",-10.200,-.32+i*.32,-7); k.cyl(.16,.16,.2,"#fff3c4",-10.200,1.280,-7,{glow:1}).cone(.23,.2,"#e8483b",-10.200,1.480,-7);
  // preenchimento verde atrás das casas especiais e nos cantos do gramado
  [2,4,22,36].forEach(i => { const [x,z] = landPos(i); [[-.3,-.25,1],[.25,-.1,1.250],[-.05,.27,.95],[.33,.32,.8]].forEach(([a,b2,s],j) => k.tree(x+a,z+b2,s,["#2f9e55","#46b86a","#8dc63f","#ff8f5a"][(i+j)%4])); k.house(x-.05,z+.02,.2,.15,.2,["#fff8e8","#ffd9c2","#d6eef5"][i%3],"#c9543a"); });
  // postes no calçadão
  [[-2.450,-2.450],[2.450,-2.450],[-2.450,2.450],[2.450,2.450],[0,-2.550],[-2.550,0],[2.550,0]].forEach(([x,z]) => k.cyl(.02,.035,.55,"#23424f",x,0,z,{seg:8}).ball(.075,"#fff6d8",x,.6,z,{glow:1,seg:12}));
  // cantos do tabuleiro
  k.at(5.250,0,5.020); k.box(.09,.75,.09,"#ffffff",-.45).box(.09,.75,.09,"#ffffff",.45).box(1.120,.2,.1,"#ffc93c",0,.68).box(.95,.09,.104,"#12313d",0,.735); for(let j=0;j<7;j++) k.box(.11,.045,.006,j%2?"#12313d":"#fff",-.33+j*.11,.755,.055);
  k.at(-5.250,0,5.180,.78); k.box(1.050,.62,.32,"#f2ead8",0,0,-.25).box(1.130,.07,.4,"#23424f",0,.62,-.25).box(.5,.09,.02,"#38b8d8",0,.49,-.08,{glow:.7}); for(let j=0;j<9;j++) k.box(.022,.4,.022,"#46565e",-.4+j*.1,.04,-.075);
  k.at(-5.250,0,-5.400); k.cyl(.52,.52,.02,"#f5dfa8",0,0,0,{sz:.62,seg:30}).palm(-.32,-.05,1.050).rod([.1,0,-.05],[.13,.55,-.05],.015,"#fff").add(new T.ConeGeometry(.3,.15,12),"#ff5a3c",.13,.53,-.05).box(.14,.04,.36,"#ffc93c",.33,.04,.08,{rx:-.2}).ball(.06,"#ff7a59",-.08,.08,.18);
  k.at(5.250,0,-5.400); k.box(.7,.15,.32,"#ffffff",0,.08).box(.36,.13,.28,"#12313d",-.03,.23,0,{glow:.2}).box(.34,.02,.27,"#ffffff",-.03,.36).box(.702,.05,.322,"#1f6fb5",0,.12).box(.24,.045,.07,"#ff3b30",-.03,.38,0,{glow:1}); [[-.22,.16],[.22,.16],[-.22,-.16],[.22,-.16]].forEach(([x,z]) => k.add(new T.CylinderGeometry(.075,.075,.05,14),"#23282f",x,.075,z,{rx:Math.PI/2}));
  k.at(0,0,0);
  // montes de cartas na praça
  [[-2,-1.950,"#ff7a59"],[2,-1.950,"#1c9aa8"]].forEach(([x,z,c]) => { for(let j=0;j<6;j++) k.box(.62,.024,.42,j===5?c:j%2?"#fff":"#e9e1cf",x,j*.024,z,{ry:.05*(j%3-1)}); k.box(.3,.004,.1,"#fff",x,.144,z); });
  S.add(k.mesh());
  siren = new T.PointLight("#ff3b30",0,2.500); siren.position.set(5.220,.7,-5.400); S.add(siren);

  B.forEach((sq,i) => {
    if(LAND[i]){ const m = land(i), [x,z] = landPos(i); m.position.set(x,.035,z); S.add(m); lands[i] = m;
      const p = new T.Mesh(new T.BoxGeometry(.985,.034,.985), new T.MeshStandardMaterial({color:"#f2ead8",roughness:.6})); p.position.set(x,.017,z); p.receiveShadow = true; S.add(p); plinths[i] = p; }
    if(sq.price){ // marca do dono: borda externa e bandeira
      const c = cell(i), g = new T.Group(), mt = new T.MeshStandardMaterial({color:"#fff",roughness:.4}); const s = isSide(i), o = new T.Mesh(new T.BoxGeometry(s?.13:.94,.07,s?.94:.13), mt); const out = c.s==="b"?[0,.67]:c.s==="t"?[0,-.67]:c.s==="l"?[-.67,0]:[.67,0]; o.position.set(c.x+out[0],.035,c.z+out[1]); o.castShadow = true; g.add(o);
      const [lx,lz] = landPos(i), pole = new T.Mesh(new T.CylinderGeometry(.012,.012,.62,6), new T.MeshStandardMaterial({color:"#fff"})), fl = new T.Mesh(new T.PlaneGeometry(.27,.17,6,1), mt); mt.side = T.DoubleSide; pole.position.set(lx+.44,.33,lz+.44); fl.position.set(lx+.44+.14,.55,lz+.44); if(lx>3.500){ fl.position.x = lx+.44-.14; } pole.castShadow = fl.castShadow = true; g.add(pole,fl); g.visible = false; g.userData = {mt,fl}; S.add(g); owners[i] = g;
      const mo = new T.Mesh(new T.PlaneGeometry(s?1.480:.98,s?.98:1.480), new T.MeshBasicMaterial({map:mortTex(),transparent:true})); mo.rotation.x = -Math.PI/2; mo.position.set(c.x,.05,c.z); mo.visible = false; S.add(mo); morts[i] = mo; }
  });
  // poças de luz que aparecem à noite
  { const c = document.createElement("canvas"); c.width = c.height = 768; const x = c.getContext("2d"), spot2 = (wx,wz,r,a) => { const X = (wx+HALF)*64, Y = (wz+HALF)*64, g = x.createRadialGradient(X,Y,0,X,Y,r*64); g.addColorStop(0,`rgba(255,196,110,${a})`); g.addColorStop(1,"rgba(255,196,110,0)"); x.fillStyle = g; x.fillRect(0,0,768,768); };
    x.globalCompositeOperation = "lighter"; [[-2.450,-2.450],[2.450,-2.450],[-2.450,2.450],[2.450,2.450],[0,-2.550],[-2.550,0],[2.550,0]].forEach(([a,b]) => spot2(a,b,1.500,.75)); Object.keys(LAND).forEach(i => { const [a,b] = landPos(+i); spot2(a,b,1.050,.5); }); [[-5.250,5.250],[5.250,5.250],[-5.250,-5.250]].forEach(([a,b]) => spot2(a,b,1.300,.5));
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; glowP = new T.Mesh(new T.PlaneGeometry(12,12), new T.MeshBasicMaterial({map:t,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0})); glowP.rotation.x = -Math.PI/2; glowP.position.y = .058; S.add(glowP); }
  // carros
  ["#ff5a3c","#ffc93c","#ffffff","#38b8d8","#2ea86b","#8b5cd6"].forEach((c,i) => { const q = new Kit(); q.box(.24,.06,.11,c,0,.03).box(.13,.05,.1,"#23424f",-.01,.09,0).box(.12,.012,.1,c,-.01,.14).box(.008,.025,.09,"#fff6cf",.121,.045,0,{glow:1}); [[-.07,.055],[.07,.055],[-.07,-.055],[.07,-.055]].forEach(([x,z]) => q.add(new T.CylinderGeometry(.027,.027,.02,8),"#23282f",x,.027,z,{rx:Math.PI/2})); const m = q.mesh(); m.userData = {p:i/6, d:i%2?1:-1}; S.add(m); cars.push(m); });
  // nuvens, avião e barcos
  const cm = new T.MeshStandardMaterial({color:"#fff",roughness:1,transparent:true,opacity:.94});
  [[-12,3.400,-9,1.300],[11,3.800,-11,1.500],[13,2.800,-2,1],[-13.500,2.600,1,1.050],[2,4.200,-15,1.700]].forEach(([x,y,z,s],i) => { const g = new T.Group(); [[0,0,0,.8],[.75,-.1,.1,.55],[-.75,-.12,0,.6],[.2,.32,-.1,.55]].forEach(([a,b2,c2,r]) => { const m = new T.Mesh(new T.IcosahedronGeometry(r,3), cm); m.position.set(a,b2,c2); m.scale.y = .72; g.add(m); }); g.position.set(x,y,z); g.scale.setScalar(s); g.userData = {x,sp:.05+i*.012}; S.add(g); clouds.push(g); });
  const jk = new Kit(); plane(jk,0,0,0,2.200,"#ff5a3c"); jet = jk.mesh(); jet.castShadow = false; S.add(jet);
  [[9.500,3,"#ff5a3c"],[-9.800,5,"#ffc93c"],[-3,-10.500,"#ffffff"],[4.500,10,"#2ea86b"],[-5.500,9.800,"#ffffff"]].forEach(([x,z,c],i) => { const b2 = new Kit(); b2.shape([[-.4,.14],[.42,.14],[.28,0],[-.3,0]],.24,"#fff",0,0,0).box(.82,.03,.25,c,0,.13,0).rod([0,.14,0],[0,1.050,0],.014,"#8a5a2b").shape([[.03,0],[.4,0],[.03,.82]],.008,c,0,.2,0).shape([[-.03,0],[-.28,0],[-.03,.6]],.008,"#fff",0,.2,0); const m = b2.mesh(); m.position.set(x,-.62,z); m.rotation.y = i*1.300; m.userData.x = i; S.add(m); boats.push(m); });
  // grade para quem está preso
  const g = new Kit(); for(let j=0;j<12;j++){ const a = j/12*Math.PI*2; g.cyl(.018,.018,.85,"#46565e",Math.cos(a)*.38,0,Math.sin(a)*.38,{seg:7}); } g.tor(.38,.025,"#23424f",0,.85,0,{rx:Math.PI/2}).tor(.38,.02,"#23424f",0,.45,0,{rx:Math.PI/2}); cage = g; 
}
let _mt; function mortTex(){ if(_mt) return _mt; const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"); x.fillStyle = "rgba(18,49,61,.72)"; x.fillRect(0,0,256,256); x.translate(128,128); x.rotate(-.35); x.fillStyle = "#e8483b"; x.fillRect(-190,-30,380,60); x.fillStyle = "#fff"; x.font = "700 38px Figtree,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("HIPOTECA",0,2); _mt = new T.CanvasTexture(c); _mt.colorSpace = T.SRGBColorSpace; return _mt; }

/* ---------- peões ---------- */
let toks = [], ringM, arrow;
export function setPlayers(ps){
  toks.forEach(t => { S.remove(t.g); }); toks = ps.map((p,i) => { const g = new T.Group(), m = piece(p.piece, p.color); g.add(m); m.scale.setScalar(1.120); const cg = cage.mesh(); cg.visible = false; g.add(cg); S.add(g); return {g,m,cg,pos:p.pos,x:0,z:0,ang:0}; });
}
const SLOT = [[0,0],[-.24,-.2],[.24,.2],[.24,-.2],[-.24,.2],[0,.38]];
function spot(i, k, n){ const c = cell(i), side = isSide(i), corner = c.s==="c"; let ox = 0, oz = 0; if(c.s==="b") oz = .12; if(c.s==="t") oz = -.12; if(c.s==="l") ox = -.12; if(c.s==="r") ox = .12; if(corner) oz = .3; if(n>1){ const o = SLOT[1+k%5]; ox += side||corner ? o[0]*1.350 : o[0]*.95; oz += side ? o[1] : o[1]*1.300; } return [c.x+ox, c.z+oz, n>2?.72:n>1?.82:1]; }
export function layout(ps, turn, over){ // coloca todos nas casas certas, dividindo o espaço
  const by = {}; ps.forEach((p,i) => { if(!p.bankrupt) (by[p.pos] = by[p.pos]||[]).push(i); });
  toks.forEach((t,i) => { const p = ps[i]; if(!p) return; t.g.visible = !p.bankrupt; if(p.bankrupt) return; const g = by[p.pos], [x,z,s] = spot(p.pos, g.indexOf(i), g.length); t.gx = x; t.gz = z; t.gs = s; t.pos = p.pos; t.cg.visible = !!p.jail; if(t.fresh !== 1){ t.g.position.set(x,.05,z); t.g.scale.setScalar(s); t.fresh = 1; } });
  const c = toks[turn]; ringM.visible = arrow.visible = !!c && !over; if(c){ ringM.material.color.set(ps[turn].color); arrow.material.color.set(ps[turn].color); ringM.userData.t = c; }
}
export function hop(idx, pos, ms = 150){ // um pulo até a casa pos
  const t = toks[idx]; if(!t) return Promise.resolve(); const x0 = t.g.position.x, z0 = t.g.position.z, [x,z] = spot(pos,0,1); t.busy = true; t.pos = pos; t.gx = x; t.gz = z; t.gs = 1; const a0 = t.m.rotation.y; let a1 = Math.atan2(x-x0, z-z0), d = a1-a0; d = Math.atan2(Math.sin(d),Math.cos(d)); const s0 = t.g.scale.x;
  return anim(ms, k => { t.g.position.set(lerp(x0,x,k), .05+Math.sin(k*Math.PI)*.42, lerp(z0,z,k)); t.m.rotation.y = a0+d*Math.min(1,k*2); t.g.scale.setScalar(lerp(s0,1,k)); const q = Math.sin(k*Math.PI); t.m.scale.set(1.120*(1-q*.08),1.120*(1+q*.14),1.120*(1-q*.08)); }).then(() => { t.busy = false; });
}
export function landFx(idx, color){ const t = toks[idx]; if(!t) return; const x = t.g.position.x, z = t.g.position.z; anim(320, k => { const b = Math.sin(k*Math.PI)*(1-k)*.55; t.m.scale.set(1.120*(1+b),1.120*(1-b),1.120*(1+b)); }).then(() => { t.m.scale.setScalar(1.120); faceCam(t); }); ripple(x,z,color); puff(x,z); }
function faceCam(t){ const a0 = t.m.rotation.y, d = Math.atan2(Math.sin(-a0),Math.cos(-a0)); anim(260, k => { t.m.rotation.y = a0+d*k; }, easeOut); }
export function fly(idx, pos, color){ const t = toks[idx]; if(!t) return Promise.resolve(); const x0 = t.g.position.x, z0 = t.g.position.z, [x,z] = spot(pos,0,1); t.busy = true; t.gx = x; t.gz = z; t.pos = pos; return anim(850, k => { t.g.position.set(lerp(x0,x,k), .05+Math.sin(k*Math.PI)*2.600, lerp(z0,z,k)); t.m.rotation.y = k*Math.PI*4; }, easeIO).then(() => { t.busy = false; t.m.rotation.y = 0; ripple(x,z,color); }); }

/* ---------- dados ---------- */
let dice = [];
function roundCube(r){ const g = new T.BoxGeometry(1,1,1,10,10,10), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(); for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); c.set(clamp(v.x,-.5+r,.5-r),clamp(v.y,-.5+r,.5-r),clamp(v.z,-.5+r,.5-r)); v.sub(c).normalize(); n.setXYZ(i,v.x,v.y,v.z); p.setXYZ(i,c.x+v.x*r,c.y+v.y*r,c.z+v.z*r); } return g; }
const PIP = {1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]};
const FACE = [3,4,1,6,2,5]; // +x −x +y −y +z −z
const UP = {1:[0,0,0],6:[Math.PI,0,0],2:[-Math.PI/2,0,0],5:[Math.PI/2,0,0],3:[0,0,Math.PI/2],4:[0,0,-Math.PI/2]};
function buildDice(){
  const mats = FACE.map(n => { const c = document.createElement("canvas"); c.width = c.height = 192; const x = c.getContext("2d"); x.fillStyle = "#e8392b"; x.fillRect(0,0,192,192); x.fillStyle = "#fff"; PIP[n].forEach(([a,b]) => { x.beginPath(); x.arc(96+a*48,96+b*48,n===1?27:19,0,7); x.fill(); }); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshPhysicalMaterial({map:t,roughness:.22,clearcoat:1,clearcoatRoughness:.12}); });
  const g = roundCube(.17); for(let i=0;i<2;i++){ const m = new T.Mesh(g,mats); m.castShadow = true; m.scale.setScalar(.72); m.position.set(i?.55:-.55,.37,.4); m.quaternion.setFromEuler(new T.Euler(...UP[i?4:3])); S.add(m); dice.push(m); }
}
export function setDice(a,b){ [a,b].forEach((v,i) => dice[i] && dice[i].quaternion.setFromEuler(new T.Euler(...UP[v]))); }
export function roll(a, b, onBounce = ()=>{}){
  const from = Math.random()<.5 ? 1 : -1;
  return Promise.all([a,b].map((v,i) => { const d = dice[i], qf = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),(Math.random()-.5)*.9).multiply(new T.Quaternion().setFromEuler(new T.Euler(...UP[v]))), ax = new T.Vector3(1,.35*(Math.random()-.5),-from*.7+Math.random()*.4).normalize(), turns = 11+Math.random()*4, x1 = (i?.56:-.56)+(Math.random()-.5)*.2, z1 = .42+(Math.random()-.5)*.35, x0 = from*(1.900+i*.75), z0 = 2.300, qs = new T.Quaternion(); let bn = 0;
    return anim(1150+i*130, t => { const k = 1-Math.pow(1-t,2.200); let y = 0; const seg = [[0,.38,2],[.38,.66,.85],[.66,.86,.3],[.86,1,.07]]; for(let s=0;s<4;s++){ const[p,q2,h] = seg[s]; if(t>=p&&t<=q2){ const u=(t-p)/(q2-p); y = s ? h*4*u*(1-u) : lerp(1.500,0,u*u)+.5*Math.sin(u*Math.PI); if(s>bn){ bn = s; onBounce(s); } break; } }
      d.position.set(lerp(x0,x1,k),.36+y+(t<.9?.12*(1-k):0),lerp(z0,z1,k)); qs.setFromAxisAngle(ax,-turns*(1-k)); d.quaternion.copy(qs).multiply(qf); }).then(() => { d.quaternion.copy(qf); d.position.y = .36; }); }));
}

/* ---------- propriedades ---------- */
let bg = {}; let shown = [];
export function sync(G){
  for(let i=0;i<40;i++){ const g = owners[i]; if(!g) continue; const o = G.owners[i]; g.visible = o>=0; if(o>=0) g.userData.mt.color.set(G.players[o].color); if(plinths[i]) plinths[i].material.color.set(o>=0?G.players[o].color:"#f2ead8"); morts[i].visible = !!G.mortgaged[i]; if(shown[i] !== G.houses[i]) setBuild(i, G.houses[i]); }
}
export function reset(){ owners.forEach((g,i) => { if(g){ g.visible = false; morts[i].visible = false; plinths[i].material.color.set('#f2ead8'); } }); for(let i=0;i<40;i++) setBuild(i,0,true); shown = []; }
function setBuild(i, n, quiet){
  const old = builds[i]||[], prev = shown[i]||0; shown[i] = n; const st = !!B[i].stadium, same = n<5 && prev<5; if(same && n>prev){ /* mantém as existentes */ } else { old.forEach(m => S.remove(m)); builds[i] = []; }
  if(!n) return; const [x,z] = bandPos(i), s = isSide(i), list = builds[i] = builds[i]||[]; const make = (lvl,k) => { const key = lvl+(st?"s":"c"); bg[key] = bg[key]||building(lvl,st); const m = new T.Mesh(bg[key],kitMat); m.castShadow = m.receiveShadow = true; const off = lvl===5?0:-.345+k*.23; m.position.set(x+(s?0:off),.045,z+(s?off:0)); if(lvl===5) m.scale.setScalar(1); S.add(m); list.push(m); return m; };
  if(n===5) drop(make(5,0),quiet); else for(let k=list.length;k<n;k++){ const m = make(1,k); if(k>=prev) drop(m,quiet); }
}
function drop(m,quiet){ if(quiet) return; const y = m.position.y; anim(620, t => { m.position.y = y+(t<.5?(1-Math.pow(t*2,2))*2.200:Math.sin((t-.5)*2*Math.PI)*.18); m.scale.setScalar(t<.5?.7+t*.6:1); }).then(() => { m.position.y = y; m.scale.setScalar(1); puff(m.position.x,m.position.z,8); }); }

/* ---------- efeitos ---------- */
let parts, pd = [], ripples = [], beams = [];
function buildFx(){
  parts = new T.InstancedMesh(new T.CylinderGeometry(.11,.11,.03,14), new T.MeshStandardMaterial({roughness:.35,metalness:.25}), 170); parts.instanceMatrix.setUsage(T.DynamicDrawUsage); parts.frustumCulled = false; for(let i=0;i<170;i++){ pd.push({l:0}); parts.setColorAt(i,new T.Color("#ffc93c")); parts.setMatrixAt(i,new T.Matrix4().makeScale(0,0,0)); } S.add(parts);
  ringM = new T.Mesh(new T.RingGeometry(.4,.5,40), new T.MeshBasicMaterial({transparent:true,opacity:.95,side:T.DoubleSide})); ringM.rotation.x = -Math.PI/2; S.add(ringM);
  arrow = new T.Mesh(new T.ConeGeometry(.13,.24,4), new T.MeshStandardMaterial({roughness:.4,emissiveIntensity:.3})); arrow.rotation.x = Math.PI; S.add(arrow);
}
let pi = 0; function spawn(o){ const i = pi = (pi+1)%pd.length; pd[i] = Object.assign({l:1,life:1.300,g:9,s:1,r:Math.random()*6,y:.3,vx:0,vy:4,vz:0,sp:8,delay:0},o); parts.setColorAt(i,new T.Color(o.c||"#ffc93c")); parts.instanceColor.needsUpdate = true; }
export function puff(x,z,n=7){ for(let k=0;k<n;k++){ const a = Math.random()*6.28; spawn({x,z,y:.06,vx:Math.cos(a)*1.100,vz:Math.sin(a)*1.100,vy:.7+Math.random()*.6,g:3,life:.5,s:.55,c:"#fff8e8"}); } }
export function coins(i,n=16){ const [x,z] = spot(i,0,1); for(let k=0;k<n;k++){ const a = Math.random()*6.28, v = .5+Math.random()*1.300; spawn({x,z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:3.500+Math.random()*2.600,life:1.250}); } }
export function transfer(a,b,n=10){ const A = toks[a], C = toks[b]; if(!A||!C) return; const p = A.g.position, q2 = C.g.position, T0 = .95; for(let k=0;k<n;k++) spawn({x:p.x,z:p.z,y:.7,vx:(q2.x-p.x)/T0,vz:(q2.z-p.z)/T0,vy:9*T0/2,life:T0,delay:k*.055}); }
export function confetti(){ const C = ["#ff5a3c","#ffc93c","#38b8d8","#2ea86b","#ffffff","#8b5cd6"]; for(let k=0;k<150;k++){ const a = Math.random()*6.28, v = Math.random()*3.400; spawn({x:Math.cos(a)*.4,z:Math.sin(a)*.4,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:7+Math.random()*6,g:6,life:3.200,s:.9,c:C[k%6],delay:Math.random()*.7}); } }
function ripple(x,z,color){ const m = new T.Mesh(new T.RingGeometry(.4,.48,40), new T.MeshBasicMaterial({color:color||"#fff",transparent:true,side:T.DoubleSide})); m.rotation.x = -Math.PI/2; m.position.set(x,.07,z); S.add(m); anim(650, t => { m.scale.setScalar(1+t*1.700); m.material.opacity = 1-t; }, easeOut).then(() => { S.remove(m); m.geometry.dispose(); m.material.dispose(); }); }
export function beam(i, color){ // holofote colorido e monumento que salta
  const [x,z] = lands[i] ? landPos(i) : bandPos(i), m = new T.Mesh(new T.CylinderGeometry(.5,.62,4.500,28,1,true), new T.MeshBasicMaterial({color,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})); m.position.set(x,2.250,z); S.add(m); anim(1100, t => { m.material.opacity = .55*(1-t); m.scale.set(1-t*.35,1,1-t*.35); }).then(() => { S.remove(m); m.geometry.dispose(); m.material.dispose(); });
  if(lands[i]) anim(700, t => { const s = t<1 ? lerp(.55,1,back(t)) : 1; lands[i].scale.set(s,s*(1+Math.sin(t*Math.PI)*.18),s); }).then(() => lands[i].scale.setScalar(1)); puff(x,z,10);
}
let shakeA = 0; export const shake = (v=.22) => { if(!reduced) shakeA = v; };

/* ---------- câmera ---------- */
const V = {x:0,z:0,d:26,az:0,po:.62}, goal = {...V}; let mode = "cine", userHold = false, home = {d:26,po:.62,x:0,z:0};
const FOV = 30; const v3 = new T.Vector3();
function place(o){ const s = Math.sin(o.po), c = Math.cos(o.po); cam.position.set(o.x+Math.sin(o.az)*s*o.d, c*o.d, o.z+Math.cos(o.az)*s*o.d); cam.lookAt(o.x,.1,o.z); }
function computeHome(){
  const w = W-ins.l-ins.r, h = H-ins.t-ins.b, po = w/h<.9 ? .5 : .72, e = 6.350; let d = 12;
  for(;d<90;d+=.4){ place({x:0,z:0,d,az:0,po}); cam.updateMatrixWorld(); let ok = true; for(const[x,z]of[[-e,e],[e,e],[-e,-e],[e,-e]]){ v3.set(x,0,z).project(plain()); if(Math.abs(v3.x)*W>w||Math.abs(v3.y)*H>h){ ok = false; break; } } if(ok) break; }
  home = {d,po,x:0,z:.12};
}
function plain(){ cam.clearViewOffset(); cam.aspect = W/H; cam.updateProjectionMatrix(); return cam; }
const off = {x:0,y:0};
function applyOffset(){ cam.setViewOffset(W,H,off.x,off.y,W,H); }
export function setInsets(t,b,l,r){ if(t===ins.t&&b===ins.b&&l===ins.l&&r===ins.r) return; ins = {t,b,l,r}; if(R&&cam) refit(); }
function refit(){ plain(); computeHome(); applyOffset(); if(menu) return menuView(); if(!userHold && !focused) overview(); }
function resize(){ W = innerWidth; H = innerHeight; R.setSize(W,H,false); refit(); }
let menu = false;
function menuView(){ const n = W/H<.9; Object.assign(goal,{x:0,z:n?.4:0,d:home.d*(n?.8:.82),po:n?.95:1.02}); }
export function setMenu(v){ menu = v; focused = userHold = false; if(v){ tGoal = 0; menuView(); } else overview(); }
export function demo(c){ [39,37,21,24,16,18,19,6,8,9,32,34,26,29,5,15].forEach((i,k) => { const o = owners[i], col = c[Math.floor(k/4)%4]; o.visible = true; o.userData.mt.color.set(col); plinths[i].material.color.set(col); }); [[39,5],[37,4],[21,3],[24,2],[16,4],[18,4],[19,5],[6,2],[8,2],[9,3],[32,3],[34,5]].forEach(([i,n]) => setBuild(i,n,true)); }
let focused = false;
export function overview(){ focused = false; userHold = false; Object.assign(goal, home, {az:0}); if(mode==="top") goal.po = .02; }
export function focus(i, zoom = 1, useLand = false){ if(mode!=="cine"||userHold) return; focused = true; const c = cell(i), l = useLand&&lands[i] ? landPos(i).map((v,k) => v*.28+[c.x,c.z][k]*.72) : [c.x,c.z], narrow = (W-ins.l-ins.r)/(H-ins.t-ins.b)<.9; goal.x = l[0]*.95; goal.z = l[1]*.95; goal.d = Math.min(home.d*.8, (narrow?15.500:12.500)*zoom); goal.po = narrow?.68:.86; goal.az = clamp(l[0]*.035,-.2,.2); }
export function followTok(idx){ const t = toks[idx]; if(!t||mode!=="cine"||userHold) return; focused = true; const narrow = (W-ins.l-ins.r)/(H-ins.t-ins.b)<.9; goal.x = t.gx*.86; goal.z = t.gz*.86; goal.d = Math.min(home.d*.85, narrow?17:14.500); goal.po = narrow?.6:.8; goal.az = t.gx*.018; }
export function focusDice(){ if(mode!=="cine"||userHold) return; focused = true; const narrow = (W-ins.l-ins.r)/(H-ins.t-ins.b)<.9; Object.assign(goal,{x:0,z:.2,d:Math.min(home.d*.7,narrow?16:12),po:narrow?.55:.72,az:0}); }
export function setMode(m){ mode = m; overview(); }
export const release = () => { userHold = false; };
export const setSpeed = v => { speed = v; };
export function setTime(t){ tGoal = t; } export function jumpTime(t){ tCur = tGoal = t; applyTime(t); }
function controls(el){
  const P = new Map(); let moved = 0, pd0 = 0;
  el.addEventListener("pointerdown", e => { P.set(e.pointerId,{x:e.clientX,y:e.clientY}); if(P.size===1) moved = 0; try{ el.setPointerCapture(e.pointerId); }catch(_){} pd0 = 0; });
  el.addEventListener("pointermove", e => { const p = P.get(e.pointerId); if(!p) return; const dx = e.clientX-p.x, dy = e.clientY-p.y; moved += Math.abs(dx)+Math.abs(dy); p.x = e.clientX; p.y = e.clientY; if(moved<9) return; userHold = true;
    if(P.size===1){ if(e.pointerType==="touch"||e.shiftKey===false&&e.buttons===1){ const k = goal.d*.00125; if(goal.d < home.d*.82){ goal.x = clamp(goal.x-dx*k,-6,6); goal.z = clamp(goal.z-dy*k,-6,6); } else { goal.az = clamp(goal.az-dx*.005,-1.100,1.100); goal.po = clamp(goal.po-dy*.004,.02,1.150); } } else { goal.az = clamp(goal.az-dx*.005,-1.100,1.100); goal.po = clamp(goal.po-dy*.004,.02,1.150); } }
    else if(P.size===2){ const [a,b] = [...P.values()], d = Math.hypot(a.x-b.x,a.y-b.y); if(pd0) goal.d = clamp(goal.d*pd0/d,6,home.d*1.300); pd0 = d; } });
  const up = e => { const had = P.delete(e.pointerId); pd0 = 0; if(had && moved<9 && e.type==="pointerup"){ const i = pickAt(e.clientX,e.clientY); if(i>=0) onTile(i); } };
  el.addEventListener("pointerup",up); el.addEventListener("pointercancel",up);
  el.addEventListener("wheel", e => { e.preventDefault(); userHold = true; goal.d = clamp(goal.d*(1+Math.sign(e.deltaY)*.09),6,home.d*1.300); },{passive:false});
}
function pickAt(px,py){ const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(px/W*2-1,1-py/H*2),cam); const p = r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.05),new T.Vector3()); return p ? hit(p.x,p.z) : -1; }
export function project(i, y=.8){ const [x,z] = spot(i,0,1); v3.set(x,y,z).project(cam); return {x:(v3.x+1)/2*W, y:(1-v3.y)/2*H}; }

/* ---------- retratos: peões e monumentos viram imagens para a interface ---------- */
export const thumb = {piece:{}, land:{}};
function portraits(){
  const r = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); r.toneMapping = T.NeutralToneMapping; const s = new T.Scene(), c = new T.PerspectiveCamera(26,1,.1,20); s.add(new T.HemisphereLight("#eaf7ff","#e8d3a4",2)); const l = new T.DirectionalLight("#fff4e0",3.200); l.position.set(-2,4,3); s.add(l); r.shadowMap.enabled = false;
  const shot = (m,w,h,p,t) => { r.setSize(w,h,false); c.aspect = w/h; c.updateProjectionMatrix(); c.position.set(...p); c.lookAt(...t); s.add(m); r.render(s,c); s.remove(m); return r.domElement.toDataURL("image/png"); };
  PIECES.forEach(p => { const m = piece(p,"#ffffff"); m.rotation.y = p==="barco"?.35:-.45; thumb.piece[p] = shot(m,168,168,[0,.95,2.150],[0,.29,0]); });
  Object.keys(LAND).forEach(i => { const m = land(+i); m.rotation.y = -.38; const tall = [21,24,26,27,29,31,32,6].includes(+i); thumb.land[i] = shot(m,440,300,[0,1.500,tall?3.150:2.750],[0,tall?.31:.16,0]); });
  r.dispose(); r.forceContextLoss();
}

/* ---------- partida ---------- */
let last = 0, slow = 0, frames = 0, pr = 1; export let auto = true; export const stop = () => { auto = false; };
export async function init(canvas, o){
  B = o.board; COL = o.colors; onTile = o.onTile; onFrame = o.onFrame||onFrame; S = new T.Scene(); cam = new T.PerspectiveCamera(FOV,1,.5,200);
  R = new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"}); pr = Math.min(devicePixelRatio||1,2); R.setPixelRatio(pr); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.020; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  sun = new T.DirectionalLight("#fff",3); sun.castShadow = true; const sm = Math.min(W,innerWidth)<800?1536:2048; sun.shadow.mapSize.set(sm,sm); Object.assign(sun.shadow.camera,{left:-9.500,right:9.500,top:9.500,bottom:-9.500,near:1,far:40}); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3; hemi = new T.HemisphereLight("#fff","#fff",1); S.add(sun,sun.target,hemi); S.fog = new T.Fog("#fff",75,150);
  buildSea(); applyTime(0); { const pm = new T.PMREMGenerator(R), e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(10,16,12),new T.MeshBasicMaterial({color:"#bfe3f2",side:T.BackSide}))); const a = new T.Mesh(new T.BoxGeometry(6,.2,4),new T.MeshBasicMaterial({color:new T.Color(6,5.600,5)})); a.position.set(2,6,3); e.add(a); const g = new T.Mesh(new T.BoxGeometry(18,.2,18),new T.MeshBasicMaterial({color:"#c9b98c"})); g.position.y = -4; e.add(g); S.environment = pm.fromScene(e,.04).texture; pm.dispose(); }
  buildIsland(); buildDice(); buildFx(); applyTime(0); portraits(); controls(canvas); addEventListener("resize",resize); resize(); Object.assign(V,goal,{d:goal.d*1.500,az:-.5,po:1}); 
  if(auto) R.setAnimationLoop(tick);
}
export function redrawBoard(){ drawBoard(boardCv); boardTex.needsUpdate = true; }
export function tick(){
  const t = performance.now(), active = anims.length || Math.abs(V.d-goal.d)>.02 || Math.abs(V.x-goal.x)+Math.abs(V.z-goal.z)>.01 || pd.some(p=>p.l>0);
  if(auto && !active && t-last<30) return; // parado: 30 quadros por segundo, poupa bateria
  const raw = t-last, dt = Math.min(.05,raw/1000); last = t; now += dt;
  if(auto && active && raw<400){ frames++; slow += raw; if(frames===50){ if(slow/50>27 && pr>1){ pr = Math.max(1,pr-.3); R.setPixelRatio(pr); R.setSize(W,H,false); applyOffset(); } frames = slow = 0; } }
  const done = []; anims = anims.filter(a => { const k = Math.min(1,(t-a.t0)/a.ms); a.f(k); if(k>=1){ done.push(a.res); return false; } return true; }); done.forEach(f => f());
  // câmera suave
  const f = 1-Math.exp(-dt*(reduced?30:3.600)); for(const k in V) V[k] = lerp(V[k],goal[k],f); off.x = lerp(off.x,(ins.r-ins.l)/2,f); off.y = lerp(off.y,(ins.b-ins.t)/2,f); applyOffset(); if(menu) goal.az = Math.sin(now*.11)*.75; place(V); if(shakeA>.004){ cam.position.x += (Math.random()-.5)*shakeA; cam.position.y += (Math.random()-.5)*shakeA; shakeA *= Math.exp(-dt*7); }
  if(Math.abs(tCur-tGoal)>.001){ tCur = Math.abs(tGoal-tCur)<.01 ? tGoal : lerp(tCur,tGoal,1-Math.exp(-dt*.8)); applyTime(tCur); }
  sea.uT.value = now;
  toks.forEach(k => { if(k.busy||k.gx==null) return; const p = k.g.position; p.x = lerp(p.x,k.gx,f*1.500>1?1:f*1.500); p.z = lerp(p.z,k.gz,Math.min(1,f*1.500)); p.y = lerp(p.y,.05,.3); k.g.scale.setScalar(lerp(k.g.scale.x,k.gs,Math.min(1,f*2))); });
  const c = ringM.userData.t; if(c){ const p = c.g.position, s = c.g.scale.x; ringM.position.set(p.x,.075,p.z); ringM.scale.setScalar(s*(1+Math.sin(now*4)*.06)); arrow.position.set(p.x,p.y+(1.030+Math.sin(now*4)*.07)*s+.1,p.z); arrow.rotation.y = now*2; arrow.scale.setScalar(s); }
  cars.forEach(m => { const u = m.userData; u.p = (u.p+dt*.022*u.d+1)%1; const r = 3.020+(u.d>0?.1:-.1), L = u.p*4, e = Math.floor(L), q2 = (L-e)*2-1, k = [[q2,1],[1,-q2],[-q2,-1],[-1,q2]][e]; const cr = .42/r, cl = v => v; let x = k[0]*r, z = k[1]*r; const ax = Math.abs(x), az = Math.abs(z), lim = r-.42; let ang = [0,Math.PI/2,Math.PI,-Math.PI/2][e]; if(ax>lim&&az>lim){ const a = ax-lim, b = az-lim, n = Math.hypot(a,b)||1; x = Math.sign(x)*(lim+a/n*.42); z = Math.sign(z)*(lim+b/n*.42); ang = Math.atan2(Math.sign(x)*a,Math.sign(z)*b); } m.position.set(x,.006,z); m.rotation.y = ang+(u.d<0?Math.PI:0); });
  clouds.forEach(g => { g.position.x += dt*g.userData.sp*2; if(g.position.x>18) g.position.x = -18; }); { const a = -now*.13; jet.position.set(Math.cos(a)*11.500,4.300,Math.sin(a)*11.500-3); jet.rotation.set(0,-a+Math.PI/2,.0); jet.rotation.x = -.25; }
  boats.forEach((m,i) => { m.position.y = -.64+Math.sin(now*1.200+i)*.035; m.rotation.z = Math.sin(now+i*2)*.05; }); siren.intensity = Math.sin(now*7)>0?2.500*(.3+U.night.value):0; siren.color.set(Math.sin(now*3.500)>0?"#ff3b30":"#3b7bff");
  owners.forEach((g,i) => { if(g&&g.visible){ const p = g.userData.fl; p.rotation.y = Math.sin(now*2.500+i)*.22; } });
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P3 = new T.Vector3(), S3 = new T.Vector3(); let dirty = false; pd.forEach((p,i) => { if(p.l<=0) return; dirty = true; if(p.delay>0){ p.delay -= dt; return; } p.t = (p.t||0)+dt; p.vy -= p.g*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; if(p.y<.04&&p.vy<0&&p.life-p.t>.12){ p.y = .04; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } if(p.t>=p.life) p.l = 0; E.set(p.r+p.t*p.sp,p.r,p.t*p.sp*.7); Q.setFromEuler(E); const s = p.l<=0?0:p.s*Math.min(1,(p.life-p.t)*5); M.compose(P3.set(p.x,p.y,p.z),Q,S3.set(s,s,s)); parts.setMatrixAt(i,M); }); if(dirty) parts.instanceMatrix.needsUpdate = true;
  R.render(S,cam); onFrame();
}
export const debug = {V, goal, get info(){ return R.info.render; }, get R(){ return R; }};
