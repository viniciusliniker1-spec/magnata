/* Miniaturas do Magnata: tudo modelado por código, sem arquivos externos.
   Kit junta várias formas numa malha só (poucas chamadas de desenho no celular). */
import * as T from "../lib/three.module.min.js";

export const U = {night:{value:0}};
export const kitMat = new T.MeshStandardMaterial({vertexColors:true, roughness:.62, metalness:.04, side:T.DoubleSide});
kitMat.onBeforeCompile = s => {
  s.uniforms.uNight = U.night;
  s.vertexShader = "attribute float glow; varying float vGlow;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vGlow = glow;");
  s.fragmentShader = "uniform float uNight; varying float vGlow;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>",
    "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.,.72,.34) * vGlow * uNight * 2.6;");
};
const col = new T.Color(), mtx = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler();
export class Kit{
  constructor(){ this.p = []; this.n = []; this.c = []; this.g = []; this.ox = this.oy = this.oz = 0; this.s = 1; }
  at(x, y, z, s = 1){ this.ox = x; this.oy = y; this.oz = z; this.s = s; return this; }
  add(geo, color, x=0, y=0, z=0, o={}){
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), s = this.s;
    eu.set(o.rx||0, o.ry||0, o.rz||0); q.setFromEuler(eu);
    mtx.compose(new T.Vector3(this.ox + x*s, this.oy + y*s, this.oz + z*s), q, new T.Vector3((o.sx||1)*s, (o.sy||1)*s, (o.sz||1)*s));
    g.applyMatrix4(mtx); if(o.flat) g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array; col.set(color);
    for(let i=0;i<P.length;i+=3){ this.p.push(P[i],P[i+1],P[i+2]); this.n.push(N[i],N[i+1],N[i+2]); this.c.push(col.r,col.g,col.b); this.g.push(o.glow||0); }
    g.dispose(); return this;
  }
  /* y = base da forma (não o centro) */
  box(w,h,d,c,x=0,y=0,z=0,o){ return this.add(new T.BoxGeometry(w,h,d), c, x, y+h/2, z, o); }
  cyl(r1,r2,h,c,x=0,y=0,z=0,o={}){ return this.add(new T.CylinderGeometry(r1,r2,h,o.seg||20,1,!!o.open), c, x, y+h/2, z, o); }
  cone(r,h,c,x=0,y=0,z=0,o={}){ return this.add(new T.ConeGeometry(r,h,o.seg||16), c, x, y+h/2, z, o); }
  ball(r,c,x=0,y=0,z=0,o={}){ return this.add(new T.SphereGeometry(r,o.seg||18,o.seg2||12), c, x, y, z, o); }
  dome(r,c,x=0,y=0,z=0,o={}){ return this.add(new T.SphereGeometry(r,20,10,0,Math.PI*2,0,Math.PI/2), c, x, y, z, o); }
  tor(r,t,c,x=0,y=0,z=0,o={}){ return this.add(new T.TorusGeometry(r,t,8,o.seg||28,o.arc||Math.PI*2), c, x, y, z, o); }
  lathe(pts,c,x=0,y=0,z=0,o={}){ const g = new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])), o.seg||40); if(o.sq) squircle(g, o.sq); return this.add(g, c, x, y, z, o); }
  rock(r,c,x=0,y=0,z=0,o={}){ const g = new T.IcosahedronGeometry(r, o.det==null?2:o.det), a = g.attributes.position; const sd = o.seed||1;
    for(let i=0;i<a.count;i++){ const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i), k = 1+.09*Math.sin(X/r*4+sd)*Math.cos(Z/r*5+sd*2)+.05*Math.sin(Y/r*9+sd*3); a.setXYZ(i,X*k,Y*k,Z*k); }
    return this.add(g, c, x, y, z, {...o, flat:true}); }
  shape(pts,depth,c,x=0,y=0,z=0,o={}){ const s = new T.Shape(pts.map(p=>new T.Vector2(p[0],p[1]))); return this.add(new T.ExtrudeGeometry(s,{depth,bevelEnabled:false}), c, x, y, z-depth/2, o); }
  rod(a,b,r,c,o={}){ // haste entre dois pontos
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = new T.CylinderGeometry(r,r,L,o.seg||5);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), d.normalize())); const m = A.add(B).multiplyScalar(.5); return this.add(g, c, m.x, m.y, m.z, o); }
  /* prédio com faixas de janelas que acendem à noite */
  tower(w,h,d,c,win,x=0,z=0,y=0,step=.085){ this.box(w,h,d,c,x,y,z); for(let k=step*.7;k<h-step*.5;k+=step) this.box(w*.86,step*.42,d+.012,win,x,y+k,z,{glow:(k*97%1)>.28?1:.15}).box(w+.012,step*.42,d*.8,win,x,y+k,z,{glow:(k*57%1)>.4?1:.1}); return this.box(w*.5,.03,d*.5,"#9aa4a8",x,y+h,z); }
  tree(x,z,s=1,c="#2f9e55",y=0){ this.cyl(.018*s,.024*s,.12*s,"#7a5232",x,y,z,{seg:6}); this.ball(.095*s,c,x,y+.17*s,z,{seg:9,seg2:7,sy:1.1}); return this.ball(.065*s,c,x+.05*s,y+.23*s,z-.02*s,{seg:8,seg2:6}); }
  palm(x,z,s=1,y=0,lean=.12){ let px=x, py=y; for(let k=0;k<5;k++){ const nx = x+lean*s*(k+1)*(k+1)/25; this.rod([px,py,z],[nx,py+.12*s,z],.02*s*(1-k*.08),"#a5764a",{seg:7}); px=nx; py+=.12*s; }
    for(let k=0;k<8;k++){ const a=k/8*Math.PI*2, L=.27*s; const g = new T.BufferGeometry(); const dx=Math.cos(a), dz=Math.sin(a), w=.05*s, nX=-dz*w, nZ=dx*w;
      const P=[[0,0,0],[dx*L*.5+nX,.05*s,dz*L*.5+nZ],[dx*L*.5-nX,.05*s,dz*L*.5-nZ],[dx*L*.5+nX,.05*s,dz*L*.5+nZ],[dx*L,-.1*s,dz*L],[dx*L*.5-nX,.05*s,dz*L*.5-nZ]].flat();
      g.setAttribute("position", new T.Float32BufferAttribute(P,3)); g.computeVertexNormals(); this.add(g, k%2?"#2fae5e":"#23914c", px, py, z); }
    return this.ball(.028*s,"#8a5a2b",px,py-.02*s,z+.02*s,{seg:6,seg2:5}); }
  house(x,z,w,h,d,wall,roof,y=0){ this.box(w,h,d,wall,x,y,z); this.shape([[-w*.58,0],[w*.58,0],[0,w*.5]],d*1.1,roof,x,y+h,z); this.box(w*.2,h*.5,.01,"#5a3a28",x,y,z+d/2+.004); return this.box(w*.18,h*.28,.01,"#ffe9a8",x+w*.28,y+h*.45,z+d/2+.004,{glow:1}); }
  geo(){ const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p,3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n,3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c,3)); g.setAttribute("glow", new T.Float32BufferAttribute(this.g,1)); return g; }
  mesh(){ const m = new T.Mesh(this.geo(), kitMat); m.castShadow = m.receiveShadow = true; return m; }
}
function squircle(g, n){ const a = g.attributes.position; for(let i=0;i<a.count;i++){ const x=a.getX(i), z=a.getZ(i), r=Math.hypot(x,z)||1, cs=Math.abs(x/r), sn=Math.abs(z/r), f=1/Math.pow(Math.pow(cs,n)+Math.pow(sn,n),1/n); a.setX(i,x*f); a.setZ(i,z*f); } g.computeVertexNormals(); }
const ring = (n, f) => { for(let k=0;k<n;k++) f(k/n*Math.PI*2, k); };

/* Estádio: arquibancada em dois anéis, gramado e cobertura */
function stadium(k, o){
  const sx = o.sx||1, sz = o.sz||.84, h = o.h||.24, e = {sx, sz, sq:o.sq||2.3};
  k.lathe([[.465,0],[.475,h*.9],[.44,h]], o.wall, 0,0,0, e);
  k.lathe([[.25,.035],[.34,h*.5]], o.a, 0,0,0, e).lathe([[.345,h*.56],[.44,h]], o.b, 0,0,0, e).lathe([[.34,h*.5],[.345,h*.56]], "#ffffff", 0,0,0, e);
  k.cyl(.27,.27,.03,"#c9593f",0,0,0,{sx,sz});
  for(let i=0;i<6;i++) k.box(.062*sx,.036,.25*sz, i%2?"#38b25a":"#2b9d4c", (-.155+i*.062)*sx, 0, 0);
  k.tor(.045,.0035,"#ffffff",0,.038,0,{rx:Math.PI/2,seg:18}).box(.004,.004,.24*sz,"#ffffff",0,.036,0);
  if(o.roof){ k.lathe([[.31,h+.075],[.48,h+.035],[.485,h+.02],[.31,h+.06]], o.roof, 0,0,0, e); }
  if(o.ribs) ring(o.ribs, a => { const c=Math.cos(a), s=Math.sin(a), f = 1/Math.pow(Math.pow(Math.abs(c),e.sq)+Math.pow(Math.abs(s),e.sq),1/e.sq); k.rod([c*.49*f*sx,0,s*.49*f*sz],[c*.475*f*sx,h+.03,s*.475*f*sz],.011,o.ribc||"#ffffff"); });
  if(o.masts) [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([a,b]) => k.rod([a*.42,0,b*.36],[a*.4,h+.3,b*.34],.01,"#8b979c").box(.1,.05,.02,"#fff6cf",a*.4,h+.28,b*.34,{glow:1}));
}
function airport(k, accent){
  k.box(.94,.02,.9,"#7d8a90",0,0,0); for(let i=0;i<5;i++) k.box(.1,.004,.018,"#ffffff",-.36+i*.18,.02,.3);
  k.box(.56,.12,.2,"#eef3f5",-.16,.02,-.26).box(.56,.06,.012,"#2f5d73",-.16,.05,-.154,{glow:1}).add(new T.CylinderGeometry(.11,.11,.58,16,1,false,0,Math.PI),accent,-.16,.14,-.26,{rz:Math.PI/2,sx:.35});
  k.cyl(.03,.045,.36,"#e8eef0",.3,.02,-.27).cyl(.085,.055,.07,"#2f5d73",.3,.38,-.27,{seg:10,glow:1}).cyl(.09,.09,.025,accent,.3,.45,-.27,{seg:10}).rod([.3,.47,-.27],[.3,.57,-.27],.005,"#d33");
  plane(k,.02,.13,.17,1,accent);
}
export function plane(k,x,y,z,s,accent){ const f=(px,py,pz)=>[x+px*s,y+py*s,z+pz*s];
  k.add(new T.CapsuleGeometry(.05*s,.42*s,6,12),"#ffffff",x,y,z,{rz:Math.PI/2}); 
  k.add(new T.BoxGeometry(.13*s,.012*s,.66*s),"#dfe7ea",x-.01*s,y-.012*s,z); k.add(new T.BoxGeometry(.07*s,.01*s,.24*s),"#dfe7ea",x-.22*s,y+.02*s,z);
  k.shape([[-.05,0],[.06,0],[-.04,.15],[-.09,.15]].map(p=>[p[0]*s,p[1]*s]),.014*s,accent,x-.2*s,y+.03*s,z);
  k.add(new T.BoxGeometry(.3*s,.014*s,.104*s),"#2f5d73",...f(.02,.014,0),{glow:1}); [-1,1].forEach(d=>k.add(new T.CylinderGeometry(.026*s,.026*s,.1*s,10),accent,...f(.03,-.045,d*.17),{rz:Math.PI/2})); return k; }

const G = "#6cc070", W = "#35b6d6";
export const LAND = {
  1(k){ k.box(.94,.03,.9,"#d9c7a0").box(.94,.022,.24,W,0,.012,.34);
    k.box(.66,.2,.34,"#4f8fc0",0,.03,-.08); k.shape([[-.38,0],[.38,0],[.24,.11],[-.24,.11]],.38,"#3a6d98",0,.23,-.08); k.box(.4,.05,.2,"#e8f0f4",0,.33,-.08).shape([[-.22,0],[.22,0],[0,.07]],.24,"#3a6d98",0,.38,-.08);
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{ k.cyl(.055,.055,.3,"#6aa6d2",a*.34,.03,-.08+b*.17,{seg:10}).cone(.078,.17,"#2f5a80",a*.34,.33,-.08+b*.17,{seg:10}).ball(.014,"#ffd24a",a*.34,.51,-.08+b*.17,{seg:6}); });
    for(let i=0;i<5;i++) k.box(.07,.1,.01,"#ffe9a8",-.24+i*.12,.06,.095,{glow:1});
    [[-.28,"#e8483b"],[0,"#f7b731"],[.27,"#2ea86b"]].forEach(([x,c])=>{ k.ball(.075,c,x,.05,.35,{sx:1.3,sy:.4,sz:.55}).rod([x,.05,.35],[x,.2,.35],.005,"#6b4a2b").shape([[0,0],[.08,0],[0,.13]],.006,"#ffffff",x+.005,.07,.35); }); },
  3(k){ k.box(.94,.03,.9,"#cbbba0"); const C=["#f25f4c","#ffd23f","#3bb4c1","#f78fb3","#7bc950","#ff9f43","#5c7cfa"];
    for(let i=0;i<4;i++){ const h=.3+(i*37%3)*.05, x=-.345+i*.23; k.box(.22,h,.28,C[i],x,.03,-.24).box(.235,.025,.3,"#ffffff",x,.03+h,-.24).shape([[-.12,0],[.12,0],[0,.08]],.3,"#b5532f",x,.055+h,-.24); for(const wx of[-.05,.05]) for(const wy of[.08,.2]) k.box(.045,.075,.01,"#fff3c4",x+wx,.03+wy,-.096,{glow:1}); }
    for(let i=0;i<2;i++){ const s=i?1:-1, h=.24; k.box(.2,h,.36,C[4+i],s*.35,.03,.16).box(.215,.02,.375,"#fff",s*.35,.27,.16).shape([[-.11,0],[.11,0],[0,.07]],.37,"#b5532f",s*.35,.29,.16); for(const z of[.06,.2]) k.box(.01,.08,.05,"#fff3c4",s*.246,.1,z,{glow:1}); }
    k.cyl(.05,.05,.09,"#e8483b",-.04,.03,.18).cyl(.052,.052,.012,"#ffffff",-.04,.12,.18).cyl(.04,.04,.07,"#ffd23f",.07,.03,.24).cyl(.042,.042,.012,"#ffffff",.07,.1,.24); },
  6(k){ k.box(.94,.03,.9,"#f3dca6").box(.94,.024,.2,W,0,.012,.36).box(.94,.034,.07,"#e9e4da",0,0,-.08);
    k.tower(.17,.72,.2,"#f7f3ea","#3f8aa8",-.33,-.28,.03).tower(.18,.56,.2,"#ffd9c2","#3f8aa8",-.1,-.3,.03).tower(.17,.84,.2,"#e5f2f5","#2f7893",.12,-.28,.03).tower(.18,.62,.2,"#fff","#3f8aa8",.34,-.3,.03);
    k.palm(-.3,.05,.62,.03).palm(.05,.03,.7,.03,-.1).palm(.36,.06,.6,.03); [[-.14,"#ff5a3c"],[.22,"#ffc93c"]].forEach(([x,c])=>k.rod([x,.03,.19],[x,.16,.19],.006,"#fff").cone(.085,.05,c,x,.14,.19,{seg:10})); },
  8(k){ k.box(.94,.03,.9,"#f6ecd2"); [[-.25,-.25,.3,.2],[.22,-.2,.32,.26],[-.05,.02,.34,.15],[.3,.2,.24,.13],[-.32,.22,.22,.12]].forEach(([x,z,r,h],i)=>k.ball(r,i%2?"#fff8e6":"#f9efd6",x,.02,z,{sx:1.05,sy:h/r,sz:.62,seg:22}));
    [[.02,-.12,.15],[-.17,.16,.13],[.14,.33,.17],[-.38,-.02,.08]].forEach(([x,z,r])=>k.cyl(r,r*.95,.05,"#2cc5d8",x,.02,z,{sz:.55,seg:22}).cyl(r*.7,r*.7,.052,"#1ba3c4",x,.02,z,{sz:.5,seg:20})); k.palm(.4,.36,.5,.03); },
  9(k){ k.box(.94,.028,.9,W).cyl(.36,.42,.04,"#f3dca6",-.03,.01,-.05,{sz:.8}); [[-.17,-.12,.17,.62],[.11,-.14,.15,.5]].forEach(([x,z,r,h],i)=>{ k.rock(r,"#6f8a5a",x,.05+h*.3,z,{sy:h/r*.55,seed:i+2}).rock(r*.8,"#4fae5c",x,.05,z+.02,{sy:.7,seed:i+4}); });
    k.rock(.13,"#4fae5c",-.34,.06,.05,{sy:.7,seed:7}).palm(.3,.02,.5,.04); // tartaruga
    k.dome(.09,"#3c8f4f",.16,.035,.3,{sz:.85,sy:.7}).ball(.035,"#7fc97f",.27,.05,.3,{seg:8}); [[.08,.22],[.22,.22],[.08,.38],[.22,.38]].forEach(([x,z])=>k.ball(.03,"#7fc97f",x,.035,z,{sx:1.4,sy:.35,seg:8})); },
  11(k){ stadium(k,{wall:"#c8ced0",a:"#3a6ea8",b:"#5b8fc9",roof:"#eef2f3",ribs:24,ribc:"#aab4b8",h:.25}); },
  12(k){ k.box(.94,.03,.9,"#8fb573").box(.94,.16,.32,W,0,.02,-.29); k.shape([[-.47,0],[.47,0],[.47,.34],[-.47,.34]],.09,"#d7dbd8",0,.02,-.1); k.box(.94,.03,.13,"#b8bfbd",0,.36,-.1);
    for(let i=0;i<7;i++) k.rod([-.36+i*.12,.34,-.05],[-.36+i*.12,.06,.17],.038,"#ffffff",{seg:12}).box(.09,.09,.09,"#e9b949",-.36+i*.12,.03,.21); k.box(.94,.026,.24,"#7fdcec",0,.012,.35); [-.3,.3].forEach(x=>k.rod([x,.38,-.1],[x,.66,-.1],.008,"#6f7d83").rod([x-.09,.58,-.1],[x+.09,.58,-.1],.006,"#6f7d83").ball(.016,"#ff5a3c",x,.67,-.1,{glow:1,seg:6})); },
  13(k){ stadium(k,{wall:"#f1f1ee",a:"#d6453c",b:"#2f6fc2",roof:"#ffffff",ribs:16,h:.27,sq:2.6}); k.box(.2,.14,.06,"#d6453c",0,.2,.39); },
  14(k){ stadium(k,{wall:"#c43a34",a:"#d6453c",b:"#e8635a",h:.23}); ring(22,a=>{ const c=Math.cos(a), s=Math.sin(a); k.rod([c*.5,.0,s*.43],[c*.53,.22,s*.455],.022,"#ffffff",{seg:6}).rod([c*.53,.22,s*.455],[c*.33,.36,s*.28],.02,"#f4f4f2",{seg:6}); }); k.lathe([[.32,.35],[.47,.3]],"#f7f7f5",0,0,0,{sz:.84}); },
  16(k){ stadium(k,{wall:"#b9b4a8",a:"#d23b38",b:"#f2efe8",h:.33,ribs:30,ribc:"#cfcabd"}); k.lathe([[.47,.33],[.485,.37],[.42,.36]],"#a9a498",0,0,0,{sz:.84,sq:2.3}); },
  18(k){ stadium(k,{wall:"#cfd8d4",a:"#1f8f4f",b:"#2fae62",roof:"#dfe8e4",h:.29,sq:4,sz:.8,ribs:28,ribc:"#7fa893"}); k.box(.24,.05,.02,"#1f8f4f",0,.18,.4); },
  19(k){ k.box(.94,.02,.9,"#c7ccd0"); for(let i=0;i<6;i++) k.box(.08,.03,.4,i%2?"#38b25a":"#2b9d4c",-.2+i*.08,.02,0); [-1,1].forEach(s=>{ for(let j=0;j<5;j++) k.box(.72,.05+j*.045,.045,j%2?"#2b2f33":"#4a5056",0,.02,s*(.235+j*.04)); k.box(.86,.028,.3,"#ffffff",0,.36,s*.33,{rx:s*.08}).box(.86,.3,.02,"#eef1f3",0,.04,s*.44); [-.4,.4].forEach(x=>k.box(.03,.34,.03,"#dfe4e7",x,.02,s*.42)); }); [-1,1].forEach(s=>{ for(let j=0;j<3;j++) k.box(.05,.05+j*.04,.38,j%2?"#2b2f33":"#4a5056",s*(.3+j*.05),.02,0); }); k.box(.3,.09,.01,"#ffe9a8",0,.2,.452,{glow:1}); },
  21(k){ k.box(.94,.03,.9,W); k.rock(.24,"#7d7f74",.16,.3,-.13,{sy:1.75,seed:3,det:3}).rock(.25,"#4fae5c",.17,.02,-.09,{sy:.7,seed:5}); k.rock(.21,"#7d8a68",-.25,.08,.08,{sy:.95,sx:1.1,seed:9}).rock(.2,"#4fae5c",-.25,.02,.12,{sy:.7,seed:6});
    k.rod([-.25,.31,.08],[.16,.74,-.13],.005,"#2a2f33").rod([-.25,.3,.1],[.16,.73,-.11],.004,"#2a2f33").box(.1,.055,.06,"#e8483b",-.04,.45,-.02).box(.104,.025,.062,"#fff3c4",-.04,.472,-.02,{glow:1}).rod([-.04,.5,-.02],[-.04,.53,-.02],.005,"#2a2f33"); k.box(.09,.05,.08,"#ffffff",.16,.71,-.13).box(.08,.045,.08,"#ffffff",-.25,.27,.08);
    k.ball(.05,"#fff",.25,.035,.34,{sx:1.5,sy:.4,seg:8}).shape([[0,0],[.08,0],[0,.14]],.006,"#ffc93c",.25,.05,.34); },
  23(k){ k.box(.94,.03,.9,"#c9b896").box(.94,.034,.26,"#8b959a",0,0,.24); const n=5, w=.18; for(const[y,h]of[[.03,.25],[.29,.21]]){ for(let i=0;i<=n;i++) k.box(.045,h,.12,"#fdfbf5",-.45+i*w,y,-.14); for(let i=0;i<n;i++) k.add(new T.TorusGeometry(.068,.023,6,14,Math.PI),"#fdfbf5",-.36+i*w,y+h-.085,-.14,{sz:2.6}); k.box(.945,.05,.13,"#ffffff",0,y+h-.02,-.14); }
    k.box(.26,.1,.09,"#ffc93c",.08,.535,-.14).box(.23,.045,.094,"#2f5d73",.08,.57,-.14,{glow:1}).box(.27,.015,.1,"#e8483b",.08,.635,-.14); k.palm(-.33,.3,.55,.03).palm(.34,.33,.6,.03,-.1); },
  24(k){ k.rock(.42,"#4fae5c",0,.02,0,{sy:.72,sz:.95,seed:4,det:3}).rock(.24,"#5b8d58",0,.2,-.02,{sy:.95,seed:8}); k.cyl(.1,.13,.05,"#d9d4c6",0,.4,0,{seg:10}).box(.1,.09,.1,"#c9c3b2",0,.45,0);
    k.cyl(.042,.07,.27,"#f4f1e6",0,.54,0,{seg:12}).box(.46,.045,.05,"#f4f1e6",0,.74,0).box(.2,.07,.055,"#efeadb",-.09,.7,0,{rz:.1}).box(.2,.07,.055,"#efeadb",.09,.7,0,{rz:-.1}).cyl(.05,.045,.05,"#f4f1e6",0,.78,0,{seg:10}).ball(.04,"#f4f1e6",0,.86,.005,{seg:12,sy:1.2}); k.tree(-.34,.22,.7,"#2f9e55",.02).tree(.36,.18,.7,"#38b25a",.02).tree(.24,.34,.6,"#2f9e55"); },
  26(k){ k.box(.94,.03,.9,"#aab2b6").box(.94,.034,.3,"#4d565b",0,0,.28); for(let i=0;i<6;i++) k.box(.08,.036,.012,"#fff",-.4+i*.16,0,.28); k.box(.94,.037,.02,"#e8483b",0,0,.42);
    k.tower(.2,.74,.2,"#dfe6ea","#2f6f92",-.34,-.28,.03).rod([-.34,.8,-.28],[-.34,1.08,-.28],.009,"#ff5a3c").tower(.18,.52,.2,"#c7a27a","#28495c",-.13,-.3,.03).tower(.2,.86,.2,"#4e6e86","#9fd4e8",.12,-.3,.03).tower(.18,.64,.2,"#f0e6d2","#2f6f92",.35,-.29,.03);
    k.box(.05,.26,.14,"#e23b32",-.2,.03,.03).box(.05,.26,.14,"#e23b32",.24,.03,.03).box(.49,.035,.05,"#e23b32",.02,.28,-.02).box(.49,.035,.05,"#e23b32",.02,.28,.08).box(.4,.11,.13,"#39454c",.02,.15,.03).box(.38,.06,.134,"#bfe6f2",.02,.17,.03,{glow:1}); },
  27(k){ k.box(.94,.028,.9,"#8fb573").box(.94,.03,.34,"#4b93a8",0,0,.05); k.rod([-.1,.02,.05],[.06,.82,.05],.026,"#d9dde0",{seg:8}).rod([.1,.02,.05],[-.06,.82,.05],.026,"#d9dde0",{seg:8}).rod([-.02,.5,.05],[.02,.5,.05],.02,"#d9dde0");
    k.box(.96,.028,.1,"#5a646a",0,.2,-.06,{ry:.12}).box(.96,.028,.1,"#5a646a",0,.27,.16,{ry:-.12}); for(let i=1;i<9;i++){ const y=.44+i*.045, x=.05+i*.05; k.rod([.05,y,.05],[x,.23,-.06-x*.12],.0045,"#ffc21a").rod([-.05,y,.05],[-x,.23,-.06+x*.12],.0045,"#ffc21a").rod([.05,y,.05],[x,.3,.16+x*.12],.0045,"#ffc21a").rod([-.05,y,.05],[-x,.3,.16-x*.12],.0045,"#ffc21a"); } k.tower(.13,.5,.13,"#bcd3de","#3f8aa8",-.37,-.33,.02).tower(.13,.6,.13,"#dfe6ea","#3f8aa8",.36,-.33,.02); },
  29(k){ k.box(.94,.03,.9,G).cyl(.27,.27,.034,W,.1,0,.16,{sz:.62,seg:26}); k.shape([[-.055,0],[.055,0],[.03,.62],[-.03,.62]],.055,"#f7f5ee",-.28,.03,-.2); k.dome(.17,"#ffffff",.24,.03,-.24,{sy:.75}).box(.1,.05,.02,"#2f5d73",.24,.03,-.075); [[-.38,.05],[-.36,.3],[-.2,.36],[.02,-.32],[-.08,-.12],[.4,-.05],[.39,.34],[-.12,.05],[.02,-.17]].forEach(([x,z],i)=>k.tree(x,z,.75+(i%3)*.18,["#2f9e55","#46b86a","#8dc63f"][i%3],.03)); k.ball(.02,"#fff",.12,.045,.14,{sx:1.5,seg:7}).ball(.02,"#fff",.02,.045,.2,{sx:1.5,seg:7}); },
  31(k){ k.box(.94,.03,.9,"#7cc47a").box(.84,.075,.28,"#fbfbf8",0,.03,-.02).box(.8,.035,.285,"#2f5d73",0,.05,-.02,{glow:.8}).box(.3,.036,.3,W,0,0,.3); [-.045,.045].forEach(x=>k.tower(.065,.62,.1,"#ffffff","#3f6f88",x,-.2,.03,.07)); k.box(.05,.05,.04,"#ffffff",0,.36,-.2); k.dome(.12,"#ffffff",-.27,.105,-.02,{sy:.6}); k.lathe([[.02,0],[.09,.02],[.15,.085],[.14,.085]],"#ffffff",.27,.105,-.02); k.rod([.4,.03,.3],[.4,.5,.3],.007,"#8b979c").box(.13,.085,.006,"#1f9d4f",.335,.41,.3).box(.06,.045,.008,"#ffdf3a",.335,.43,.3,{rz:.6}); },
  32(k){ k.box(.94,.03,.9,"#e6e2d6").cyl(.34,.34,.012,W,0,.03,0,{seg:32}).cyl(.29,.29,.02,"#d9d4c6",0,.03,0,{seg:32}); const R=y=>.1+.17*Math.pow(1-y,2.2)+.05*Math.pow(y,4); ring(16,a=>{ let p=null; for(let j=0;j<=8;j++){ const y=j/8, r=R(y)+(y>.8?(y-.8)*.35:0), c=[Math.cos(a)*r,.05+y*.6,Math.sin(a)*r]; if(p) k.rod(p,c,.0125,"#ffffff",{seg:6}); p=c; } }); k.lathe(Array.from({length:8},(_,j)=>{const y=j/9;return[R(y)*.96,.05+y*.6];}),"#5cc0d8",0,0,0,{glow:.9}); k.rod([0,.55,0],[0,.82,0],.008,"#fff").rod([-.045,.75,0],[.045,.75,0],.008,"#fff"); [-1,0,1].forEach(i=>k.cyl(.018,.026,.15,"#5b5f57",.34+i*.0,.03,.1+i*.13,{seg:7}).ball(.02,"#5b5f57",.34,.2,.1+i*.13,{seg:7})); },
  34(k){ k.box(.94,.03,.9,"#7cc47a").box(.94,.034,.2,"#d9d4c6",0,0,.32).box(.5,.036,.12,W,-.18,0,.2); k.box(.62,.2,.26,"#a9d6e2",0,.07,-.12,{glow:.7}).box(.8,.04,.42,"#fbfbf8",0,.05,-.12).box(.84,.035,.46,"#ffffff",0,.3,-.12).box(.3,.1,.16,"#f1f1ec",.05,.335,-.14); for(let i=0;i<7;i++) k.shape([[0,0],[.045,.13],[.012,.26],[-.012,.26],[-.0,.13]],.016,"#ffffff",-.36+i*.12,.05,.09); k.shape([[-.02,0],[.2,0],[.2,.0],[0,.06]],.1,"#e6e2d6",.12,.03,.17); k.rod([-.4,.03,.33],[-.4,.55,.33],.007,"#8b979c").box(.14,.09,.006,"#1f9d4f",-.325,.45,.33).box(.06,.045,.008,"#ffdf3a",-.325,.472,.33,{rz:.6}); },
  37(k){ k.box(.94,.03,.9,"#4fae5c"); for(const[y,z,w]of[[.42,-.32,.94],[.24,-.12,.94]]){ k.box(w,y,.24,"#7a6248",0,.02,z).box(w,.03,.24,"#46a856",0,y+.02,z); } for(let i=0;i<6;i++){ const x=-.38+i*.152; k.box(.1,.21,.02,i%2?"#e9fbff":"#bff1fb",x,.26,-.196,{rx:-.06}).box(.11,.25,.02,i%2?"#d3f6fd":"#f5feff",x+.02,.02,.012,{rx:-.08}).box(.09,.012,.22,"#8fe3f3",x,.445,-.32).box(.1,.012,.22,"#8fe3f3",x+.01,.268,-.11); } k.cyl(.42,.42,.04,W,0,.01,.24,{sz:.52}); [[-.3,.08],[-.12,.06],[.08,.08],[.3,.07],[-.2,.12],[.2,.12]].forEach(([x,z],i)=>k.ball(.075,"#ffffff",x,.055,z,{sy:.55,seg:9})); k.tor(.36,.009,"#ff5a3c",.02,.05,.14,{arc:Math.PI,seg:30}).tor(.345,.009,"#ffc93c",.02,.05,.14,{arc:Math.PI,seg:30}).tor(.33,.009,"#38b8d8",.02,.05,.14,{arc:Math.PI,seg:30}); k.tree(-.4,.38,.7).tree(.4,.38,.75,"#38b25a"); },
  39(k){ stadium(k,{wall:"#d8dfe2",a:"#ffc93c",b:"#2f6fc2",roof:"#ffffff",sq:2,sz:.92,h:.26,ribs:36,ribc:"#c2ccd0"}); ring(36,a=>k.rod([Math.cos(a)*.31,.336,Math.sin(a)*.285],[Math.cos(a)*.48,.3,Math.sin(a)*.44],.004,"#b9c4c9")); },
  28(k){ k.box(.94,.03,.9,"#7cc47a").cyl(.3,.3,.036,W,-.1,0,.2,{sz:.6,seg:26}); [[-.25,-.22,.17],[.12,-.26,.14]].forEach(([x,z,r])=>k.cyl(r,r,.22,"#ffffff",x,.03,z,{seg:24}).cyl(r*1.02,r*1.02,.05,"#38b8d8",x,.12,z,{seg:24}).cyl(r*.2,r,.05,"#d5e4ea",x,.25,z,{seg:24})); k.cyl(.035,.05,.5,"#e9eef0",.36,.03,-.1,{seg:10}).lathe([[.04,0],[.14,.06],[.14,.18],[.04,.23]],"#38b8d8",.36,.5,-.1); k.rod([-.08,.08,-.22],[.36,.08,-.1],.022,"#8b979c",{seg:8}); k.tree(.35,.3,.9,"#2f9e55",.03).tree(.24,.38,.7,"#46b86a",.03); },
  5(k){ airport(k,"#ff5a3c"); }, 15(k){ airport(k,"#2f8fd6"); }, 25(k){ airport(k,"#2ea86b"); }, 35(k){ airport(k,"#8b5cd6"); }
};

/* ---------- Peões ---------- */
export const PIECES = ["cartola","fusca","cachorro","barco","coroa","gato"];
export const PIECE_NAME = {cartola:"Cartola", fusca:"Carrinho", cachorro:"Cachorro", barco:"Barco", coroa:"Coroa", gato:"Gato"};
const paw = (k,c,l) => [[-.09,.08],[.09,.08],[-.09,-.1],[.09,-.1]].forEach(([x,z])=>k.cyl(.035,.04,l,c,x,.09,z,{seg:9}));
const PIECE = {
  cartola(k){ k.cyl(.28,.28,.035,"#23282f",0,.09,0,{seg:32}).tor(.275,.02,"#343b44",0,.115,0,{rx:Math.PI/2}).cyl(.21,.175,.36,"#23282f",0,.12,0,{seg:32}).cyl(.183,.179,.075,"#ff5a3c",0,.135,0,{seg:32}).cyl(.2,.2,.012,"#343b44",0,.478,0,{seg:32}); },
  fusca(k){ k.add(new T.SphereGeometry(.2,24,16),"#38b8d8",0,.2,0,{sx:.85,sy:.62,sz:1.5}).add(new T.SphereGeometry(.17,24,16),"#4cc9e6",0,.3,-.02,{sx:.86,sy:.85,sz:1.05}).add(new T.SphereGeometry(.172,20,14),"#1d3f4f",0,.315,-.02,{sx:.87,sy:.62,sz:.98}).ball(.13,"#4cc9e6",0,.365,-.02,{sx:.95,sy:.55,sz:1.1}); [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(([a,b])=>{ k.add(new T.CylinderGeometry(.078,.078,.06,16),"#23282f",a*.155,.155,b*.175,{rz:Math.PI/2}).add(new T.CylinderGeometry(.036,.036,.066,12),"#fff",a*.155,.155,b*.175,{rz:Math.PI/2}); if(b>0) k.ball(.034,"#fff6cf",a*.085,.225,.265,{seg:10,glow:1}); }); k.box(.3,.03,.03,"#e6ecee",0,.125,.3).box(.3,.03,.03,"#e6ecee",0,.125,-.3); },
  cachorro(k){ const c="#c98a4b",d="#8a5527"; paw(k,c,.14); k.add(new T.CapsuleGeometry(.115,.17,6,14),c,0,.29,-.01,{rx:Math.PI/2}).ball(.09,"#fff3df",0,.27,.1,{seg:12}).ball(.125,c,0,.45,.13,{seg:18}).ball(.065,"#fff3df",0,.42,.235,{seg:12,sz:1.2}).ball(.024,"#23282f",0,.44,.315,{seg:8}); [-1,1].forEach(s=>k.ball(.05,d,s*.12,.45,.1,{sy:1.8,sx:.55,seg:10}).ball(.018,"#23282f",s*.05,.485,.235,{seg:8})); k.rod([0,.33,-.18],[0,.47,-.27],.022,d,{seg:8}).tor(.1,.018,"#ff5a3c",0,.365,.09,{rx:1.1,seg:18}); },
  barco(k){ k.shape([[-.32,.13],[.32,.13],[.23,0],[-.23,0]],.2,"#e8483b",0,.1,0).add(new T.CylinderGeometry(.1,.07,.13,20),"#e8483b",.27,.165,0,{sx:1}).box(.66,.025,.22,"#ffffff",0,.225,0).box(.34,.12,.15,"#fff8e8",-.04,.25,0).box(.3,.05,.155,"#2f5d73",-.04,.285,0,{glow:1}).box(.38,.02,.19,"#38b8d8",-.04,.37,0).cyl(.045,.05,.15,"#ffc93c",-.1,.38,0).cyl(.047,.047,.04,"#23282f",-.1,.5,0).rod([.12,.38,0],[.12,.56,0],.008,"#6b4a2b").shape([[0,0],[.11,.04],[0,.08]],.008,"#2ea86b",.125,.47,0); },
  coroa(k){ k.cyl(.215,.19,.13,"#ffc21a",0,.09,0,{seg:30}).tor(.2,.022,"#ffdb6b",0,.11,0,{rx:Math.PI/2}).tor(.218,.018,"#ffdb6b",0,.215,0,{rx:Math.PI/2}).ball(.18,"#c9302b",0,.22,0,{sy:.75}); ring(6,a=>{ const c=Math.cos(a),s=Math.sin(a); k.cone(.075,.2,"#ffc21a",c*.21,.2,s*.21,{seg:4,ry:-a}).ball(.034,"#fff",c*.215,.42,s*.215,{seg:10}).ball(.026,["#38b8d8","#e8483b","#2ea86b"][Math.round(a)%3],c*.21,.155,s*.21,{seg:8}); }); },
  gato(k){ const c="#f59a3c"; k.add(new T.SphereGeometry(.16,20,16),c,0,.24,-.04,{sy:1.15}).ball(.1,"#fff3df",0,.23,.065,{sy:1.2,seg:14}).ball(.135,c,0,.46,.03,{seg:18,sx:1.1}); [-1,1].forEach(s=>k.cone(.055,.11,c,s*.085,.55,.02,{seg:8,rz:-s*.25}).ball(.022,"#1f6d4a",s*.052,.485,.145,{seg:8}).ball(.045,"#fff3df",s*.07,.115,.09,{seg:10}).rod([s*.04,.435,.15],[s*.17,.45,.13],.0035,"#fff")); k.ball(.017,"#e8635a",0,.45,.168,{seg:6}); let p=[.1,.13,-.15]; for(const n of[[.23,.15,-.12],[.29,.24,-.08],[.26,.34,-.06]]){ k.rod(p,n,.03,c,{seg:8}).ball(.03,c,...n,{seg:8}); p=n; } }
};
export function piece(id, color){ const k = new Kit(); k.cyl(.3,.33,.055,color,0,0,0,{seg:36}).cyl(.27,.3,.035,"#ffffff",0,.055,0,{seg:36}); (PIECE[id]||PIECE.cartola)(k); return k.mesh(); }
export function land(i){ const k = new Kit(); LAND[i](k); return k.mesh(); }

/* ---------- Construções (níveis 1 a 5) ---------- */
export function building(level, stadium){
  const k = new Kit();
  if(level < 5){ if(stadium) k.box(.19,.05,.15,"#e6ecee").box(.17,.05,.11,"#ff7a59",0,.05,-.015).box(.15,.05,.07,"#ffffff",0,.1,-.03).box(.19,.018,.15,"#38b8d8",0,.18,-.01).rod([.08,0,.05],[.08,.19,.05],.007,"#fff").rod([-.08,0,.05],[-.08,.19,.05],.007,"#fff"); else k.house(0,0,.17,.13,.17,"#fff8e8","#ff5a3c"); }
  else { k.box(.6,.05,.25,"#23424f").tower(.24,.62,.2,"#ffc93c","#1d5f78",0,0,.05,.075).tower(.15,.36,.18,"#fff3d0","#1d5f78",-.2,0,.05,.075).tower(.15,.44,.18,"#fff3d0","#1d5f78",.2,0,.05,.075).cone(.07,.13,"#ff5a3c",0,.69,0,{seg:4,ry:Math.PI/4}).ball(.018,"#fff",0,.84,0,{glow:1,seg:8}); }
  return k.geo();
}
