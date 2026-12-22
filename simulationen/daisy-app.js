{
const $=i=>document.getElementById(i),WIN=300,REC=.4,PACE=.6,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let m,H,run=!still,sp=1,acc=0,hx=null,dirty=true,view='flowers',rot=0,tilt=.5,mouse=null,drag=null,C;
const one=v=>(Math.abs(v)<.05?0:v).toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1}).replace('-','−');
const pc=v=>Math.round(v*100)+' %',deg=v=>v.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1}).replace('-','−')+' °C',dec=v=>v.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}),num=v=>v.toLocaleString('de-DE');
function rec(){H.push([m.t,m.L,mean(m.T),mean(m.T0),m.w,m.b,m.r,m.f]);while(H.length>WIN/REC+1)H.shift()}
function adv(){step(m);if(m.t-H[H.length-1][0]>=REC-1e-6)rec()}
function begin(){m=fresh(m&&{aw:m.aw,ab:m.ab,ga:m.ga,D:m.D,mode:m.mode,zoo:m.zoo});H=[];rec()}

// --- Planet: ein Kreis Boden je Feld, darauf die Blume, die dort wirklich lebt ---
function flower(col,edge,mid,px){const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d');g.scale(px/72,px/72);g.translate(36,36);
  for(let i=0;i<11;i++){g.rotate(Math.PI*2/11);g.beginPath();g.ellipse(0,-21,7,14,0,0,7);g.fillStyle=col;g.fill();g.strokeStyle=edge;g.lineWidth=1.6;g.stroke()}
  g.beginPath();g.arc(0,0,10,0,7);g.fillStyle=mid;g.fill();return c}
// Blumenbilder genau in der Größe, in der sie gebraucht werden: das spart beim Zeichnen am meisten
let FL,WILT,spr=0;
function sprites(px){if(px==spr)return;spr=px;FL=[null,flower('#fff','#cfc4b8','#ffc629',px),flower('#241a1c','#5d4a52','#ffc629',px)];WILT=[null,flower('#d9c3a0','#a98a62','#8a6236',px),flower('#6b4a3a','#4a3026','#8a6236',px)]}
function beast(px,draw){const c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d');g.scale(px/100,px/100);g.translate(9,8);g.scale(.84,.84);g.lineJoin='round';
  const el=(x,y,a,b,t=0)=>{const q=new Path2D();q.ellipse(x,y,a,b,t,0,7);return q};const P=draw(el);
  g.strokeStyle='#fff6e6';g.lineWidth=9;for(const[q]of P)g.stroke(q);for(const[q,f]of P){g.fillStyle=f;g.fill(q)}return c}
// beide schauen nach rechts
const RABBIT=el=>[[el(44,66,27,20),'#8d8f98'],[el(18,64,9,9),'#ffffff'],[el(72,50,15,13),'#9b9da6'],[el(62,24,5.5,19,-.25),'#8d8f98'],[el(73,23,5.5,19,.08),'#9b9da6'],[el(73,24,2.5,13,.08),'#f0b6b0'],[el(34,82,15,6),'#7c7e88'],[el(64,83,9,5),'#7c7e88'],[el(77,47,2.6,2.6),'#1d1410'],[el(86,53,2.6,2),'#c9655c']];
const FOX=el=>[[el(16,52,20,10,-.75),'#e2571c'],[el(5,38,8,6,-.75),'#ffffff'],[el(45,60,27,15),'#e2571c'],[el(28,80,5,12),'#3a1d16'],[el(60,80,5,12),'#3a1d16'],[new Path2D('M58 40 60 16 74 32 86 17 88 40 99 52 78 62 62 56Z'),'#e2571c'],[new Path2D('M99 52 78 62 72 54Z'),'#ffffff'],[el(79,43,2.8,2.8),'#1d1410'],[el(97,51,3,2.6),'#1d1410']];
let ANI,aspr=0;
const low=document.createElement('canvas'),LR=80;low.width=low.height=LR*2; // Bodenfarben klein malen, dann vergrößern
const STOPS=[[-20,[84,116,156]],[0,[141,160,170]],[22,[201,143,85]],[45,[198,72,42]],[80,[116,26,34]]];
function heatCol(T){let i=0;while(i<STOPS.length-2&&T>STOPS[i+1][0])i++;const[a,p]=STOPS[i],[b,q]=STOPS[i+1],t=Math.max(0,Math.min(1,(T-a)/(b-a)));return`rgb(${p.map((v,k)=>Math.round(v+(q[k]-v)*t))})`}
const PAL=Array.from({length:101},(_,i)=>heatCol(i-20)),colOf=T=>PAL[Math.max(0,Math.min(100,Math.round(T+20)))];
$('scale').style.background=`linear-gradient(90deg,${STOPS.map(([t,c])=>`rgb(${c}) ${t+20}%`)})`;
function fit(c){const d=Math.min(1.5,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight;if(c.width!=Math.round(w*d)||c.height!=Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return[g,w,h,d]}
const css=()=>{const s=document.createElement('i');document.body.append(s);const o={};for(const k of['ink','sun','line','habit','cool']){s.style.color=`var(--${k})`;o[k]=getComputedStyle(s).color}s.remove();return o};
function see(x,y,z){const co=Math.cos(rot),si=Math.sin(rot),a=x*co+z*si,b=z*co-x*si;return[a,-(y*Math.cos(tilt)-b*Math.sin(tilt)),b*Math.cos(tilt)+y*Math.sin(tilt)]}
let P0={};
function planet(){
  const[g,w,h,d]=fit($('planet')),HS=Math.sqrt(H2),K=Math.min(w,h),R=K*.42*(N/2400)**.25,cx=w*.54,cy=h*.53,sr=K*(.08+.12*m.L);P0={R,cx,cy};
  g.fillStyle=C.sun;for(const[f,a]of[[1.45,.16],[1.2,.28],[1,1]]){g.globalAlpha=a;g.beginPath();g.arc(0,0,sr*f,0,7);g.fill()}g.globalAlpha=1;
  const pole=(s,front)=>{const[x,y,z]=see(0,s,0);if(z>0!=front)return;g.strokeStyle=C.ink;g.lineWidth=4;g.lineCap='round';g.beginPath();g.moveTo(cx+x*R,cy+y*R);g.lineTo(cx+x*R*1.09,cy+y*R*1.09-(front?R*.04:0));g.stroke()};
  pole(1,false);pole(-1,false);
  const co=Math.cos(rot),si=Math.sin(rot),ct=Math.cos(tilt),st=Math.sin(tilt),vis=[],u=HS*R,q=low.getContext('2d'),lr=HS*LR*.8;
  q.fillStyle=colOf(mean(m.T));q.fillRect(0,0,LR*2,LR*2);
  for(let i=0;i<N;i++){const x=X[i]*co+Z[i]*si,b=Z[i]*co-X[i]*si,z=b*ct+Y[i]*st;if(z<.03)continue;
    const y=-(Y[i]*ct-b*st),l=Math.hypot(x,y)||1;vis.push([i,x,y,z,x/l,y/l]);
    q.fillStyle=colOf(m.T[i]-273.15);q.beginPath();q.ellipse(LR+x*LR,LR+y*LR,lr*Math.max(.25,z),lr,Math.atan2(y,x),0,7);q.fill()}
  g.save();g.beginPath();g.arc(cx,cy,R,0,7);g.clip();g.drawImage(low,cx-R,cy-R,2*R,2*R);g.restore();
  if(view=='flowers'){
    g.fillStyle='rgba(50,20,15,.38)';g.beginPath();
    for(const[i,x,y,z,ca,sa]of vis)if(!m.s[i]){const a=Math.atan2(sa,ca),X0=cx+x*R,Y0=cy+y*R,k=u*.13;g.moveTo(X0+k*z*ca,Y0+k*z*sa);g.ellipse(X0,Y0,k*z,k,a,0,Math.PI*2)}
    g.fill();
    const half=u*.54;sprites(Math.max(8,Math.round(half*2*d)));
    const put=(im,x,y,z,ca,sa,k)=>{const f=.2+.8*z;g.setTransform(d*k*f*ca,d*k*f*sa,-d*k*sa,d*k*ca,(cx+x*R)*d,(cy+y*R)*d);g.drawImage(im,-half,-half,2*half,2*half)};
    for(const[i,x,y,z,ca,sa]of vis){const age=m.t-m.at[i];
      if(m.s[i])put(FL[m.s[i]],x,y,z,ca,sa,Math.min(1,.25+age/.9));
      else if(m.gone[i]&&age<.7){g.globalAlpha=1-age/.7;put(WILT[m.gone[i]],x,y,z,ca,sa,1-age/.7*.6);g.globalAlpha=1}}
    g.setTransform(d,0,0,d,0,0);
  }
  if(m.zoo!='none'&&view=='flowers'){const a=u*(N<1000?1.1:1.3),px=Math.max(16,Math.round(a*2*d));if(px!=aspr){aspr=px;ANI=[null,beast(px,RABBIT),beast(px,FOX)]}
    for(let i=0;i<N;i++){const k=m.an[i];if(!k)continue;const f=m.from[i],t=Math.min(1,(m.t-m.mv[i])/.25);
      const[x1,y1]=see(X[f],Y[f],Z[f]),[x2,y2]=see(X[i],Y[i],Z[i]);const[x,y,z]=see(X[f]+(X[i]-X[f])*t,Y[f]+(Y[i]-Y[f])*t,Z[f]+(Z[i]-Z[f])*t);if(z<.12)continue;
      const px0=cx+x*R,py0=cy+y*R-Math.sin(Math.PI*t)*u*(k==1?.35:.12),q=a*(.6+.4*z);
      g.save();g.translate(px0,py0);if(x2<x1-1e-6)g.scale(-1,1);g.drawImage(ANI[k],-q,-q*1.2,2*q,2*q);g.restore()}}
  const sh=g.createRadialGradient(cx-R*.5,cy-R*.5,R*.8,cx-R*.35,cy-R*.35,R*1.5);sh.addColorStop(0,'rgba(45,12,35,0)');sh.addColorStop(1,'rgba(45,12,35,.5)');
  g.fillStyle=sh;g.beginPath();g.arc(cx,cy,R+.5,0,7);g.fill();
  pole(1,true);pole(-1,true);
  pick(g);
}
let cell=-1; // das Feld unter der Maus bleibt gewählt und dreht sich mit, bis sich die Maus bewegt
function aim(){cell=-1;if(!mouse||!P0.R)return;const px=(mouse[0]-P0.cx)/P0.R,py=(mouse[1]-P0.cy)/P0.R;if(px*px+py*py>1)return;
  let v=H2;for(let i=0;i<N;i++){const[x,y,z]=see(X[i],Y[i],Z[i]);if(z<.03)continue;const q=(x-px)**2+(y-py)**2;if(q<v){v=q;cell=i}}}
function pick(g){const e=$('cell'),k=cell,p=k>=0&&k<N&&!drag?.moved?see(X[k],Y[k],Z[k]):null;
  if(!p||p[2]<.03){e.style.display='none';return}
  const sx=P0.cx+p[0]*P0.R,sy=P0.cy+p[1]*P0.R;g.strokeStyle=C.sun;g.lineWidth=3;g.beginPath();g.arc(sx,sy,Math.sqrt(H2)*P0.R*.62,0,7);g.stroke();
  const la=Math.round(Math.asin(Y[k])*180/Math.PI),nm=['Leerer Platz','Weiße Blume','Schwarze Blume'][m.s[k]];
  const own1=m.s[k]?`<br>Blume ${deg(own(m,k,m.s[k]==1?m.aw:m.ab))}`:'';
  const html=`<b>${nm}</b><br>${Math.abs(la)}° ${la<0?'Süd':'Nord'}<br>Boden ${deg(m.T[k]-273.15)}${own1}${m.an[k]?`<br><b>${m.an[k]==1?'Kaninchen':'Fuchs'}</b>`:''}`;
  if(e._h!=html||e.style.display!='block'){e._h=html;e.innerHTML=html;e.style.display='block';e._w=e.offsetWidth;e._t=e.offsetHeight}
  e.style.left=e.style.top='0';e.style.transform=`translate(${Math.max(4,Math.min($('planet').clientWidth-e._w-4,sx+16))}px,${Math.max(4,sy-e._t-12)}px)`}
const pos=e=>{const r=$('planet').getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
$('planet').addEventListener('pointerdown',e=>{mouse=pos(e);aim();drag={x:e.clientX,y:e.clientY,rot,tilt,moved:false};$('planet').setPointerCapture(e.pointerId);dirty=true});
$('planet').addEventListener('pointermove',e=>{mouse=pos(e);if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){rot=drag.rot+dx/P0.R;tilt=Math.max(-1.5,Math.min(1.5,drag.tilt+dy/P0.R))}}aim();dirty=true});
for(const t of['pointerup','pointercancel'])$('planet').addEventListener(t,()=>{drag=null;aim();dirty=true});
$('planet').addEventListener('pointerleave',()=>{mouse=null;cell=-1;dirty=true});

// --- Diagramme ---
const L0=36,PB=26,CLAY='#c98f55',F='14px Figtree,system-ui,sans-serif',FB='600 14px Figtree,system-ui,sans-serif';let geo;
function tempPlot(id,rows,X,xt,lo){
  const[g,w,h]=fit($(id)),hi=100,b=h-PB,Yy=v=>8+(hi-v)/(hi-lo)*(b-8);
  g.textBaseline='middle';g.fillStyle=C.habit;g.fillRect(L0,Yy(40),w-L0,Yy(5)-Yy(40));g.font=F;
  for(let v=lo;v<=100;v+=20){g.fillStyle=C.line;g.fillRect(L0,Yy(v),w-L0,1);g.fillStyle=C.ink;g.textAlign='right';g.fillText(String(v).replace('-','−'),L0-7,Math.min(b-4,Yy(v)))}
  g.save();g.beginPath();g.rect(L0,0,w-L0,b+2);g.clip();
  const ln=(k,col,lw,ds)=>{g.beginPath();rows.forEach((r,j)=>g[j?'lineTo':'moveTo'](X(r[0],w),Yy(r[k])));g.strokeStyle=col;g.lineWidth=lw;g.setLineDash(ds);g.lineJoin='round';g.stroke();g.setLineDash([])};
  // Fläche zwischen den Linien: rot, wo Leben wärmt, blau, wo es kühlt
  for(const[sg,c]of[[1,C.sun],[-1,C.cool]]){g.beginPath();rows.forEach((r,j)=>g[j?'lineTo':'moveTo'](X(r[0],w),Yy(sg*(r[2]-r[3])>0?r[2]:r[3])));for(let j=rows.length-1;j>=0;j--)g.lineTo(X(rows[j][0],w),Yy(rows[j][3]));g.fillStyle=c;g.globalAlpha=.28;g.fill();g.globalAlpha=1}
  ln(3,C.sun,2,[6,5]);ln(2,C.ink,3,[]);g.restore();
  g.textAlign='left';g.font=FB;[['mit Leben',C.ink,3,[]],['ohne Leben',C.sun,2,[6,5]]].forEach(([s,c,lw,ds],i)=>{const x=L0+10+i*116;g.strokeStyle=c;g.lineWidth=lw;g.setLineDash(ds);g.beginPath();g.moveTo(x,24);g.lineTo(x+24,24);g.stroke();g.setLineDash([]);g.fillStyle=C.ink;g.fillText(s,x+30,24)});
  xt(g,w,h-10);return[g,w,b]}
const areaBase=(id)=>{const[g,w,h]=fit($(id)),b=h-PB;g.textBaseline='middle';g.font=F;g.fillStyle=C.ink;g.textAlign='right';g.fillText('100',L0-7,12);g.fillText('0',L0-7,b-5);return[g,w,h,b]};
function charts(){
  const t1=Math.max(WIN,m.t),t0=t1-WIN,last=H[H.length-1],X=(t,w)=>L0+(t-t0)/WIN*(w-L0-4);
  const xt=(g,w,y)=>{g.fillStyle=C.ink;g.font=F;g.textAlign='center';const st=w<360?100:50;for(let t=Math.ceil(t0/st)*st;t<=m.t;t+=st){const r=H[Math.round((t-H[0][0])/REC)];if(!r)continue;const x=X(r[0],w);if(x<L0+18||x>w-22)continue;g.fillText(pc(r[1]),x,y)}};
  const cross=(g,b)=>{if(hx!=null){g.fillStyle=C.sun;g.fillRect(hx-.75,4,1.5,b-4)}};
  {const[g,w,b]=tempPlot('cT',H,X,xt,-20);cross(g,b);geo={w,t0}}
  { // Wirkung des Lebens: Unterschied zum Planeten ohne Blumen
   const[g,w,h]=fit($('cD')),b=h-PB;let mx=10,mn=-10;for(const r of H){const d=r[2]-r[3];mx=Math.max(mx,d);mn=Math.min(mn,d)}
   const hi=Math.ceil(mx/10)*10,lo=Math.floor(mn/10)*10,Yd=v=>8+(hi-v)/(hi-lo)*(b-16);g.textBaseline='middle';g.font=F;
   for(let v=lo;v<=hi;v+=10){g.fillStyle=C.line;g.fillRect(L0,Yd(v),w-L0,1);g.fillStyle=C.ink;g.textAlign='right';g.fillText((v>0?'+':'')+String(v).replace('-','−'),L0-7,Yd(v))}
   for(const[sg,c]of[[1,C.sun],[-1,C.cool]]){g.beginPath();g.moveTo(X(H[0][0],w),Yd(0));for(const r of H){const d=r[2]-r[3];g.lineTo(X(r[0],w),Yd(sg*d>0?d:0))}g.lineTo(X(last[0],w),Yd(0));g.fillStyle=c;g.globalAlpha=.8;g.fill();g.globalAlpha=1}
   g.fillStyle=C.ink;g.fillRect(L0,Yd(0)-.5,w-L0,1.5);xt(g,w,h-10);cross(g,b)}
  {const[g,w,h,b]=areaBase('cA'),xe=X(last[0],w),x0=X(H[0][0],w);g.fillStyle=CLAY;g.fillRect(x0,4,xe-x0,b-4);
   const ar=(k,base,s,col)=>{g.beginPath();g.moveTo(x0,base);H.forEach(r=>g.lineTo(X(r[0],w),base-s*r[k]*(b-4)));g.lineTo(xe,base);g.fillStyle=col;g.fill()};
   ar(5,b,1,'#241a1c');ar(4,4,-1,'#fff');g.strokeStyle=C.line;g.lineWidth=1;g.strokeRect(x0+.5,4.5,Math.max(0,xe-x0-1),b-5);
   g.font=FB;g.textAlign='center';const o=Math.ceil(60*WIN/REC/(w-L0-4));
   const best=k=>{let q=-1,v=0;for(let i=o;i<H.length-o;i+=4){const z=Math.min(H[i][k],H[i-o][k],H[i+o][k]);if(z>v){v=z;q=i}}return v>.16?[X(H[q][0],w),v]:null};
   let z=best(5);if(z){g.fillStyle='#fff';g.fillText('schwarze Blumen',z[0],b-z[1]*(b-4)/2)}
   z=best(4);if(z){g.fillStyle='#1d1410';g.fillText('weiße Blumen',z[0],4+z[1]*(b-4)/2)}
   xt(g,w,h-10);cross(g,b)}
  if(!$('zooPlot').hidden){const[g,w,h]=fit($('cZ')),b=h-PB;let mx=10;for(const r of H)mx=Math.max(mx,r[6]||0,r[7]||0);
   const st=[5,10,20,50,100,200,500].find(v=>mx/v<=4)||1000,hi=Math.ceil(mx/st)*st,Yz=v=>24+(1-v/hi)*(b-24);g.textBaseline='middle';g.font=F;
   for(let v=0;v<=hi;v+=st){g.fillStyle=C.line;g.fillRect(L0,Yz(v),w-L0,1);g.fillStyle=C.ink;g.textAlign='right';g.fillText(v,L0-7,Yz(v))}
   g.textAlign='left';g.font=FB;[['Kaninchen',6,C.ink],['Füchse',7,C.sun]].forEach(([s,k,c],i)=>{g.strokeStyle=c;g.lineWidth=2.5;g.lineJoin='round';g.beginPath();H.forEach((r,j)=>g[j?'lineTo':'moveTo'](X(r[0],w),Yz(r[k]||0)));g.stroke();
     const x=L0+10+i*116;g.beginPath();g.moveTo(x,9);g.lineTo(x+24,9);g.stroke();g.fillStyle=C.ink;g.fillText(s,x+30,9)});
   xt(g,w,h-10);cross(g,b)}
  // Querschnitt nach Breitengrad, in gleich breiten Streifen
  const nb=N<1000?9:18,bw=180/nb,B=Array.from({length:nb},(_,i)=>[-90+bw*(i+.5),0,0,0,0,0,0]);
  for(let i=0;i<N;i++){const r=B[Math.min(nb-1,Math.floor((Math.asin(Y[i])*180/Math.PI+90)/bw))];r[2]+=m.T[i]-273.15;r[3]+=m.T0[i]-273.15;if(m.s[i])r[3+m.s[i]]++;r[6]++}
  for(const r of B)for(let k=2;k<6;k++)r[k]/=r[6];
  const Xl=(l,w)=>L0+(l+90)/180*(w-L0-4);
  const xl=(g,w,y)=>{g.fillStyle=C.ink;g.font=F;for(const[l,s,a]of[[-90,'Südpol','left'],[-45,'45° S','center'],[0,'Äquator','center'],[45,'45° N','center'],[90,'Nordpol','right']]){if(w<310&&Math.abs(l)==45)continue;g.textAlign=a;g.fillText(s,Xl(l,w),y)}};
  tempPlot('pT',B,Xl,xl,-40);
  {const[g,w,h,b]=areaBase('pA');for(const r of B){const x=Xl(r[0]-bw/2,w)+1,W=Xl(r[0]+bw/2,w)-x-1,k=b-4;g.fillStyle=CLAY;g.fillRect(x,4,W,k);g.fillStyle='#fff';g.fillRect(x,4,W,k*r[4]);g.fillStyle='#241a1c';g.fillRect(x,b-k*r[5],W,k*r[5]);g.strokeStyle=C.line;g.strokeRect(x+.5,4.5,W-1,k-1)}xl(g,w,h-10)}
}
function tip(){const e=$('tip');const r=hx==null?null:H[Math.round((geo.t0+(hx-L0)/(geo.w-L0-4)*WIN-H[0][0])/REC)];if(!r){e.style.display='none';return}
  e.innerHTML=`Sonne ${pc(r[1])}<br>Mit Leben ${deg(r[2])}<br>Ohne Leben ${deg(r[3])}<br><b>Wirkung ${r[2]-r[3]>.05?'+':''}${one(r[2]-r[3])} °C</b><br>Weiß ${pc(r[4])}, schwarz ${pc(r[5])}${r[6]||r[7]?`<br>Kaninchen ${r[6]}, Füchse ${r[7]}`:''}`;
  e.style.display='block';e.style.left=Math.max(0,hx>geo.w/2?hx-e.offsetWidth-12:hx+12)+'px'}
$('plots').addEventListener('pointermove',e=>{if(!geo)return;const x=e.clientX-$('plots').getBoundingClientRect().left;hx=x>L0?Math.min(x,geo.w-4):null;dirty=true});
$('plots').addEventListener('pointerleave',()=>{hx=null;dirty=true});

// --- Anzeige ---
function say(T){const T0=mean(m.T0),d=T-T0,a=Math.round(Math.abs(d)),live=m.w+m.b;
  if(m.mode=='none')return'Ohne Leben folgt die Temperatur nur der Sonne.';
  if(live<.004)return mean(m.T0,isEq)<9?'Noch ist es überall zu kalt. Die Samen warten auf eine stärkere Sonne.':mean(m.T0,isPole)>36?'Selbst an den Polen ist es zu heiß. Alles Leben ist erloschen.':'Die ersten Samen keimen dort, wo die Temperatur passt.';
  let e=0,n=0,p=0,q=0;for(let i=0;i<N;i++){const y=Math.abs(Y[i]);if(isEq(y)){n++;if(m.s[i])e++}else if(isPole(y)){q++;if(m.s[i])p++}}
  if(e/n<.1&&T>30)return'Der Äquator ist verbrannt. Nur Richtung Pole ist es noch kühl genug für Blumen.';
  const s=a<1?'Der Planet ist gerade etwa so warm, wie er ohne Leben wäre.':`Die Blumen halten den Planeten im Mittel ${a} °C ${d>0?'wärmer':'kühler'}, als er ohne Leben wäre.`;
  return s+(p/q<.1&&mean(m.T,isPole)<9?' An den Polen ist es noch zu kalt für sie.':'')}
let lastTxt=0;
const put=(i,v)=>{const e=$(i);if(e._v!==v){e._v=v;e.textContent=v}};
function text(now){if(now-lastTxt<200&&!dirty)return;lastTxt=now;const T=mean(m.T);
  for(const[k,f]of[['T'],['E',isEq],['P',isPole]]){const a=mean(m.T,f),b=mean(m.T0,f),d=(Math.round(a*10)-Math.round(b*10))/10;
    put('n'+k,one(a));put('o'+k,one(b));put('d'+k,(d>0?'+':'')+one(d));const c=d>0?'up':d<0?'down':'';if($('d'+k).className!=c)$('d'+k).className=c}
  put('nW',num(Math.round(m.w*N)));put('nB',num(Math.round(m.b*N)));put('nL',num(N-Math.round((m.w+m.b)*N)));
  const an=m.zoo!='none';put('nZ',an?`, ${num(m.r)} Kaninchen${m.zoo=='rf'?`, ${num(m.f)} ${m.f==1?'Fuchs':'Füchse'}`:''}`:'');const zh=!an&&!H.some(q=>q[6]);if($('zooPlot').hidden!=zh)$('zooPlot').hidden=zh;
  put('count',`Seit dem Start geboren: ${num(m.births)}, gestorben: ${num(m.deaths)}`);
  const s=say(T);put('status',s);
  put('sunV',pc(m.L));if(document.activeElement!=$('sun')||m.auto)$('sun').value=m.L;$('auto').checked=m.auto}
function sync(){for(const k of['aw','ab','ga','D']){$(k).value=m[k];$(k+'V').textContent=dec(m[k])}$('mode').value=m.mode;$('size').value=N;$('zoo').value=m.zoo;$('play').textContent=run?'Pause':'Weiter';$('speed').textContent=`Tempo ${sp}×`;for(const v of['flowers','heatmap'])$(v).setAttribute('aria-pressed',view==v);dirty=true}
// Gleichmäßiger Takt: etwa 60 Bilder pro Sekunde; schafft der Rechner das nicht, genau jedes zweite. Diagramme 6-mal pro Sekunde
let prev=0,last=0,chartAt=0,seeP=true,seeC=false,tick=0,every=1,slow=false,gaps=[],spin=0;
function pace(gap){if(gap>250)return;gaps.push(gap);if(gaps.length<60)return;
  gaps.sort((a,b)=>a-b);if(gaps[30]>24)slow=true;every=Math.max(1,Math.round(16.7/gaps[6]))*(slow?2:1);gaps=[]}
function frame(now){requestAnimationFrame(frame);
  pace(now-last);last=now;if(++tick%every)return;
  const dt=Math.min(.07,(now-prev)/1000);prev=now;
  if(run){acc+=dt*PACE*sp;while(acc>=DT){adv();acc-=DT}}
  spin+=((run&&!still&&!drag?.09:0)-spin)*Math.min(1,dt*5);if(drag)spin=0; // sanft an- und auslaufen
  if(spin>.001)rot+=dt*spin;else if(!run&&!dirty)return;
  C=C||css();text(now);if(seeP)planet();
  if(dirty||now-chartAt>160){chartAt=now;if(seeC&&tab=='statistik'){charts();tip()}}
  dirty=false}
const io=new IntersectionObserver(es=>{for(const e of es)if(e.target.id=='planet')seeP=e.isIntersecting;else seeC=e.isIntersecting;dirty=true});io.observe($('planet'));io.observe($('duo'));
// Reiter; das Fragezeichen öffnet die Erklärung und führt beim zweiten Klick zurück
const TABS=['steuerung','statistik','modell','gaia'];let tab='steuerung',before='steuerung';
function show(t,focus){if(t!='gaia')before=t;tab=t;$('help').setAttribute('aria-pressed',t=='gaia');for(const k of TABS){const b=$('t-'+k),on=k==t;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;$('p-'+k).hidden=!on;if(on&&focus)b.focus()}dirty=true}
for(const k of TABS){$('t-'+k).onclick=()=>show(k);$('t-'+k).onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();show(TABS[(TABS.indexOf(k)+d+TABS.length)%TABS.length],true)}}}
$('help').onclick=()=>{if(tab=='gaia')show(before);else{show('gaia');if(innerWidth<=620)$('p-gaia').scrollIntoView({block:'start',behavior:still?'auto':'smooth'})}};
$('play').onclick=()=>{run=!run;sync()};
$('speed').onclick=()=>{sp=sp==1?4:sp==4?15:1;sync()};
$('reset').onclick=()=>{begin();run=true;sync()};
$('size').onchange=e=>{const n=+e.target.value;resize(m,n);cell=-1;slow=false;gaps=[];try{localStorage.setItem('sw-daisy-size',n)}catch{}sync()};
$('flowers').onclick=()=>{view='flowers';sync()};$('heatmap').onclick=()=>{view='heatmap';sync()};
$('sun').oninput=e=>{m.auto=false;m.L=+e.target.value;dirty=true};
$('auto').onchange=e=>{m.auto=e.target.checked;dirty=true};
$('plague').onclick=()=>{for(let i=0;i<N;i++)if(m.s[i]&&Math.random()<.9)die(m,i);run=true;sync()};
$('heat').onclick=()=>{m.auto=false;m.L=1.5;run=true;sync()};
$('mode').onchange=e=>{m.mode=e.target.value;for(let i=0;i<N;i++)if(m.s[i]&&(m.mode=='none'||m.mode=='w'&&m.s[i]==2||m.mode=='b'&&m.s[i]==1))die(m,i);dirty=true};
$('zoo').onchange=e=>{zoo(m,e.target.value);sync()};
function param(){for(let i=0;i<N;i++)if(m.s[i])m.alb[i]=m.s[i]==1?m.aw:m.ab;sync()}
for(const k of['aw','ab','ga','D'])$(k).oninput=e=>{m[k]=+e.target.value;param()};
$('std').onclick=()=>{Object.assign(m,STD);param()};
const mo=new MutationObserver(()=>{C=null;dirty=true});mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>{C=null;dirty=true});
const ro=new ResizeObserver(()=>{dirty=true});for(const i of['planet','cT','pT'])ro.observe($(i));
document.fonts?.ready.then(()=>dirty=true);
function start(){
  let n=1200;try{const q=+localStorage.getItem('sw-daisy-size');if([300,600,1200,2400].includes(q))n=q}catch{}
  grid(n);begin();while(m.L<.95)adv();
  show(tab);sync();requestAnimationFrame(n=>{prev=last=n;frame(n)})}
start();
}
