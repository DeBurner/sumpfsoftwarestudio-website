"use strict";
// ---------- Feld: 1 Bit pro Zelle, 32 Zellen pro Wort, Ränder verbunden (Torus) ----------
let N, W, cur, nxt, rowLive, nxtLive, gen = 0, pop = 0;

function init(n){
  N = n; W = n >>> 5;
  cur = new Uint32Array(W*N); nxt = new Uint32Array(W*N);
  rowLive = new Uint8Array(N); nxtLive = new Uint8Array(N);
  gen = 0; pop = 0;
}
function bits(v){
  v -= (v>>>1) & 0x55555555;
  v = (v & 0x33333333) + ((v>>>2) & 0x33333333);
  return Math.imul((v + (v>>>4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
function step(){
  const src = cur, dst = nxt, W_ = W, H = N;
  let count = 0;
  for(let y=0;y<H;y++){
    const up = (y===0?H-1:y-1), dn = (y===H-1?0:y+1), o = y*W_;
    if(!(rowLive[up] | rowLive[y] | rowLive[dn])){
      if(nxtLive[y]){ dst.fill(0,o,o+W_); nxtLive[y]=0; }
      continue;
    }
    const u = up*W_, d = dn*W_;
    let any = 0;
    for(let i=0;i<W_;i++){
      const l = i===0?W_-1:i-1, r = i===W_-1?0:i+1;
      const b = src[u+i], m = src[o+i], g = src[d+i];
      const a = (b<<1)|(src[u+l]>>>31), c = (b>>>1)|(src[u+r]<<31);
      const dd = (m<<1)|(src[o+l]>>>31), e = (m>>>1)|(src[o+r]<<31);
      const f = (g<<1)|(src[d+l]>>>31), h = (g>>>1)|(src[d+r]<<31);
      // acht Nachbarn mit Volladdierern aufsummieren
      const s1 = a^b^c, c1 = (a&b)|(c&(a^b));
      const s2 = f^g^h, c2 = (f&g)|(h&(f^g));
      const s3 = dd^e,  c3 = dd&e;
      const ones = s1^s2^s3, c4 = (s1&s2)|(s3&(s1^s2));
      const t = c1^c2^c3, four1 = (c1&c2)|(c3&(c1^c2));
      const twos = t^c4, four2 = t&c4;
      const v = (twos & ~(four1|four2) & (ones|m)) >>> 0;
      dst[o+i] = v;
      if(v){ any = 1; count += bits(v); }
    }
    nxtLive[y] = any;
  }
  [cur,nxt] = [nxt,cur];
  [rowLive,nxtLive] = [nxtLive,rowLive];
  gen++; pop = count;
}
function setCell(x,y,v){
  x = ((x%N)+N)%N; y = ((y%N)+N)%N;
  const k = y*W+(x>>>5), m = (1<<(x&31))>>>0;
  const was = (cur[k]&m)!==0;
  if(was===!!v) return;
  if(v){ cur[k] |= m; rowLive[y]=1; pop++; } else { cur[k] &= ~m; pop--; }
}
const getCell = (x,y)=> (cur[y*W+(x>>>5)]>>>(x&31))&1;

// ---------- Ansicht ----------
const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
let zoom = 6, camX = 0, camY = 0, img, px, dirty = true, cssW = 1, cssH = 1;
const DEAD = 0xff142a0d, OUT = 0xff0b1306, LIVE = 0xff8ae05e; // ABGR

function resize(){
  const r = canvas.getBoundingClientRect();
  const first = cssW===1;
  cssW = Math.max(1,r.width|0); cssH = Math.max(1,r.height|0);
  canvas.width = cssW; canvas.height = cssH;
  img = ctx.createImageData(cssW,cssH);
  px = new Uint32Array(img.data.buffer);
  if(first) center();
  dirty = true;
}
function center(){ camX = N/2 - cssW/zoom/2; camY = N/2 - cssH/zoom/2; dirty = true; }
const minZoom = ()=> Math.min(cssW,cssH)/N*0.9;
function zoomAt(sx,sy,f){
  const z = Math.min(48, Math.max(minZoom(), zoom*f));
  camX += sx/zoom - sx/z; camY += sy/zoom - sy/z; zoom = z; dirty = true;
}
function render(){
  const inv = 1/zoom;
  const x0 = new Int32Array(cssW), x1 = new Int32Array(cssW);
  for(let sx=0;sx<cssW;sx++){
    const a = Math.floor(camX+sx*inv), b = Math.max(a+1, Math.floor(camX+(sx+1)*inv));
    x0[sx] = Math.max(0,a); x1[sx] = Math.min(N,b);
  }
  const row = new Uint32Array(W);
  let prevA = null, prevB = null;
  for(let sy=0;sy<cssH;sy++){
    const o = sy*cssW;
    const a = Math.floor(camY+sy*inv), b = Math.max(a+1, Math.floor(camY+(sy+1)*inv));
    const ya = Math.max(0,a), yb = Math.min(N,b);
    if(ya>=yb){ px.fill(OUT,o,o+cssW); prevA=null; continue; }
    if(ya===prevA && yb===prevB){ px.copyWithin(o,o-cssW,o); continue; }
    prevA = ya; prevB = yb;
    // herausgezoomt: alle Zeilen eines Pixels zusammenfassen, damit nichts verschwindet
    row.fill(0);
    for(let y=ya;y<yb;y++) if(rowLive[y]) for(let i=0,k=y*W;i<W;i++) row[i] |= cur[k+i];
    for(let sx=0;sx<cssW;sx++){
      let x = x0[sx]; const end = x1[sx];
      if(x>=end){ px[o+sx]=OUT; continue; }
      let hit = 0;
      while(x<end && !hit){
        const bit = x&31, len = Math.min(32-bit, end-x);
        const mask = len===32 ? 0xffffffff : ((1<<len)-1)<<bit;
        hit = row[x>>>5] & mask; x += len;
      }
      px[o+sx] = hit ? LIVE : DEAD;
    }
  }
  ctx.putImageData(img,0,0);
  if(zoom>=8){
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    for(let x=Math.max(0,Math.ceil(camX)); x<=N && (x-camX)*zoom<cssW; x++) ctx.fillRect(Math.round((x-camX)*zoom),0,1,cssH);
    for(let y=Math.max(0,Math.ceil(camY)); y<=N && (y-camY)*zoom<cssH; y++) ctx.fillRect(0,Math.round((y-camY)*zoom),cssW,1);
  }
}

// ---------- Muster (RLE) ----------
const PATTERNS = {
  glider:"bo$2bo$3o!",
  gun:"24bo$22bobo$12b2o6b2o12b2o$11bo3bo4b2o12b2o$2o8bo5bo3b2o$2o8bo3bob2o4bobo$10bo5bo7bo$11bo3bo$12b2o!",
  rpent:"b2o$2o$bo!",
  acorn:"bo$3bo$2o2b3o!",
  lwss:"bo2bo$o$o3bo$4o!",
  diehard:"6bo$2o$bo3b3o!",
  pulsar:"2b3o3b3o2$o4bobo4bo$o4bobo4bo$o4bobo4bo$2b3o3b3o2$2b3o3b3o$o4bobo4bo$o4bobo4bo$o4bobo4bo2$2b3o3b3o!"
};
function parseRLE(s){
  const cells=[]; let x=0,y=0,n='';
  for(const ch of s){
    if(ch>='0'&&ch<='9'){ n+=ch; continue; }
    const k = n?+n:1; n='';
    if(ch==='b') x+=k;
    else if(ch==='o') for(let i=0;i<k;i++) cells.push([x++,y]);
    else if(ch==='$'){ y+=k; x=0; }
    else if(ch==='!') break;
  }
  return cells;
}
function place(name){
  const cells = parseRLE(PATTERNS[name]);
  const w = Math.max(...cells.map(c=>c[0]))+1, h = Math.max(...cells.map(c=>c[1]))+1;
  const ox = Math.floor(camX+cssW/zoom/2 - w/2), oy = Math.floor(camY+cssH/zoom/2 - h/2);
  for(const [x,y] of cells) setCell(ox+x, oy+y, 1);
  dirty = true;
}
function randomFill(){
  for(let k=0;k<cur.length;k++) cur[k] = (Math.random()*4294967296) & (Math.random()*4294967296); // ca. 25 %
  rowLive.fill(1); gen = 0; pop = 0;
  for(let k=0;k<cur.length;k++) pop += bits(cur[k]);
  dirty = true;
}

// ---------- Bedienung ----------
const $ = id=>document.getElementById(id);
let running = false, tool = 'draw';
const SPEEDS = [1,2,4,7,12,20,30,60,120,300,Infinity];
let speed = SPEEDS[6];
function speedChanged(){
  speed = SPEEDS[$('speed').value];
  $('speedTxt').textContent = speed===Infinity ? 'max' : speed+'/s';
}
function setRunning(v){ running = v; $('play').textContent = v?'Pause':'Start'; }
function setTool(t){ tool = t; $('draw').setAttribute('aria-pressed',t==='draw'); $('pan').setAttribute('aria-pressed',t==='pan'); canvas.style.cursor = t==='pan'?'grab':'crosshair'; }
$('play').onclick = ()=>setRunning(!running);
$('step').onclick = ()=>{ setRunning(false); step(); record(); dirty = true; };
$('speed').oninput = speedChanged;
$('draw').onclick = ()=>setTool('draw');
$('pan').onclick = ()=>setTool('pan');
$('pattern').onchange = e=>{ if(e.target.value) place(e.target.value); e.target.value=''; e.target.blur(); };
$('random').onclick = ()=>{ randomFill(); resetHist(); };
$('near').onclick = ()=>{ zoom = 6; center(); };
function fresh(name){ init(N); resetHist(); zoom = name==='acorn'?3:6; center(); place(name); setRunning(true); }
$('tryAcorn').onclick = ()=>fresh('acorn');
$('tryGun').onclick = ()=>fresh('gun');

// ---------- Statistik und Reiter ----------
let H = [], every = 1;
function resetHist(){ H = []; every = 1; }
function record(){
  if(H.length && gen-H[H.length-1][0] < every) return;
  H.push([gen,pop]);
  if(H.length>600){ H = H.filter((_,i)=>i%2===0); every *= 2; }
}
function chart(){
  const c = $('cP'), w = c.clientWidth, h = c.clientHeight, d = devicePixelRatio||1;
  if(!w) return;
  if(c.width!==Math.round(w*d)){ c.width = Math.round(w*d); c.height = Math.round(h*d); }
  const g = c.getContext('2d'), cs = getComputedStyle(c);
  g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h);
  g.font = '13px Figtree,system-ui,sans-serif'; g.fillStyle = g.strokeStyle = cs.color;
  if(H.length<2){ g.fillText('Starte das Spiel, dann entsteht hier die Kurve.',0,20); return; }
  const max = Math.max(1,...H.map(r=>r[1])), g0 = H[0][0], span = H[H.length-1][0]-g0 || 1;
  g.fillText('höchstens '+max.toLocaleString('de-DE'),0,12);
  g.fillText('Gen. '+g0.toLocaleString('de-DE'),0,h-3);
  g.textAlign = 'right'; g.fillText(H[H.length-1][0].toLocaleString('de-DE'),w,h-3); g.textAlign = 'left';
  g.beginPath(); H.forEach((r,i)=>g[i?'lineTo':'moveTo']((r[0]-g0)/span*w, h-20-r[1]/max*(h-40)));
  g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke();
}
const TABS = ['steuerung','statistik','regeln','conway'];
let tab = 'steuerung';
function show(t,focus){
  tab = t; $('help').setAttribute('aria-pressed', t==='conway');
  for(const k of TABS){ const b=$('t-'+k), on=k===t; b.setAttribute('aria-selected',on); b.tabIndex=on?0:-1; $('p-'+k).hidden=!on; if(on&&focus) b.focus(); }
}
for(const k of TABS){
  $('t-'+k).onclick = ()=>show(k);
  $('t-'+k).onkeydown = e=>{ const d={ArrowRight:1,ArrowLeft:-1}[e.key]; if(d){ e.preventDefault(); show(TABS[(TABS.indexOf(k)+d+4)%4],true); } };
}
$('help').onclick = ()=>show(tab==='conway'?'steuerung':'conway');
function status(){
  if(!pop) return 'Das Feld ist leer. Zeichne Zellen oder setze ein Muster.';
  if(!running) return gen ? 'Angehalten. Mit Schritt geht es eine Generation weiter.' : 'Bereit. Drück auf Start, dann gelten nur noch die vier Regeln.';
  return 'Läuft. Jede Zelle richtet sich nach ihren acht Nachbarn.';
}
let lastUi = 0;
$('clear').onclick = ()=>{ setRunning(false); init(N); resetHist(); dirty = true; };
$('size').onchange = e=>{ setRunning(false); init(+e.target.value); resetHist(); center(); e.target.blur(); };
$('fit').onclick = ()=>{ zoom = minZoom(); center(); };
addEventListener('keydown', e=>{
  if(e.target.tagName==='SELECT'||e.target.tagName==='INPUT') return;
  if(e.code==='Space'){ e.preventDefault(); if(!e.repeat) setRunning(!running); }
  else if(e.key==='s'||e.key==='S') $('step').click();
});
document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>b.blur()));

const pointers = new Map();
let mode = null, value = 1, last = null, pinch = null;
const pos = e=>{ const r = canvas.getBoundingClientRect(); return {x:e.clientX-r.left, y:e.clientY-r.top}; };
const cellAt = p=>({x:Math.floor(camX+p.x/zoom), y:Math.floor(camY+p.y/zoom)});
const inside = c=>c.x>=0&&c.y>=0&&c.x<N&&c.y<N;
function line(a,b){
  const dx=b.x-a.x, dy=b.y-a.y, n=Math.max(Math.abs(dx),Math.abs(dy),1);
  for(let i=0;i<=n;i++){ const c={x:Math.round(a.x+dx*i/n), y:Math.round(a.y+dy*i/n)}; if(inside(c)) setCell(c.x,c.y,value); }
  dirty = true;
}
function two(){ const [a,b]=[...pointers.values()]; return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, d:Math.hypot(a.x-b.x,a.y-b.y)||1}; }
canvas.oncontextmenu = e=>e.preventDefault();
canvas.onpointerdown = e=>{
  canvas.setPointerCapture(e.pointerId);
  const p = pos(e); pointers.set(e.pointerId,p);
  if(pointers.size===2){ mode='pinch'; pinch=two(); return; }
  if(pointers.size>2) return;
  if(e.button!==0 || e.shiftKey || tool==='pan'){ mode='pan'; last=p; return; }
  mode='draw'; const c = cellAt(p);
  value = inside(c) && getCell(c.x,c.y) ? 0 : 1;
  last = c; line(c,c);
};
canvas.onpointermove = e=>{
  if(!pointers.has(e.pointerId)) return;
  const p = pos(e); pointers.set(e.pointerId,p);
  if(mode==='pinch' && pointers.size>=2){
    const n = two();
    camX -= (n.x-pinch.x)/zoom; camY -= (n.y-pinch.y)/zoom;
    zoomAt(n.x,n.y,n.d/pinch.d); pinch = n;
  } else if(mode==='pan'){
    camX -= (p.x-last.x)/zoom; camY -= (p.y-last.y)/zoom; last = p; dirty = true;
  } else if(mode==='draw'){
    const c = cellAt(p); line(last,c); last = c;
  }
};
canvas.onpointerup = canvas.onpointercancel = e=>{ pointers.delete(e.pointerId); if(!pointers.size) mode=null; else if(mode==='pinch') mode='wait'; };
canvas.addEventListener('wheel', e=>{
  e.preventDefault(); const p = pos(e);
  zoomAt(p.x,p.y,Math.exp(-e.deltaY*(e.deltaMode?0.05:0.0015)));
},{passive:false});

// ---------- Schleife ----------
let prev = performance.now(), acc = 0, rateT = prev, rateGen = 0;
function frame(now){
  const dt = Math.min(0.25,(now-prev)/1000); prev = now;
  if(running){
    acc = speed===Infinity ? Infinity : acc + dt*speed;
    const start = performance.now();
    while(acc>=1 && performance.now()-start<30){ step(); record(); acc--; dirty = true; }
    if(acc>1) acc = 1;
  } else acc = 0;
  if(dirty){ render(); dirty = false; }
  if(now-rateT>500){
    $('rate').textContent = Math.round(Math.max(0,gen-rateGen)/((now-rateT)/1000));
    rateT = now; rateGen = gen;
  }
  if(now-lastUi>150){
    lastUi = now;
    $('gen').textContent = gen.toLocaleString('de-DE');
    $('pop').textContent = pop.toLocaleString('de-DE');
    $('status').textContent = status();
    $('count').textContent = `Feld: ${N} × ${N}, also ${(N*N).toLocaleString('de-DE')} Zellen. Davon leben ${pop&&pop/(N*N)<1e-5?'weniger als 0,001':(pop/(N*N)*100).toLocaleString('de-DE',{maximumFractionDigits:3})} %.`;
    if(tab==='statistik') chart();
  }
  requestAnimationFrame(frame);
}
init(4096);
speedChanged();
setTool('draw');
show(tab);
new ResizeObserver(resize).observe(canvas);
resize();
place('gun');
requestAnimationFrame(frame);
