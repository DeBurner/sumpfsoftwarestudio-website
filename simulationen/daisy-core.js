// --- Modell: Daisyworld auf einer Kugel, jedes Feld einzeln ---
const S=917,SIG=5.67e-8,Q=2.06e9,AG=.5,CAP=20,DT=.04,LIFE=3,WIND=.15;
const STD={aw:.75,ab:.25,ga:.3,D:.6},RISE=.004,LMIN=.6,LMAX=1.9;
// Gitter: N gleich große Felder (Fibonacci-Kugel); Y zeigt zum Nordpol
let N,X,Y,Z,SUN,NB,H2,flux,e1,e2,SEED;
function grid(n){
  N=n;X=new Float64Array(N);Y=new Float64Array(N);Z=new Float64Array(N);SUN=new Float64Array(N);flux=new Float64Array(N);NB=[];
  SEED=1.2/N; // ruhende Samen: gleich viele je Planet, egal wie groß er ist
  const G=Math.PI*(3-Math.sqrt(5)),E1=[],E2=[],d2=(i,j)=>(X[i]-X[j])**2+(Y[i]-Y[j])**2+(Z[i]-Z[j])**2;
  for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y);X[i]=r*Math.cos(i*G);Y[i]=y;Z[i]=r*Math.sin(i*G);
    SUN[i]=1-.477*(3*y*y-1)/2; // Jahresmittel der Einstrahlung nach Breite, erdähnlich
    NB.push(new Set())}
  const span=Math.ceil(3*Math.sqrt(N));
  for(let i=0;i<N;i++){const d=[];for(let j=Math.max(0,i-span);j<Math.min(N,i+span);j++)if(j!=i)d.push([d2(i,j),j]);
    d.sort((a,b)=>a[0]-b[0]);for(let k=0;k<6;k++){NB[i].add(d[k][1]);NB[d[k][1]].add(i)}}
  H2=0;for(let i=0;i<N;i++){NB[i]=[...NB[i]];for(const j of NB[i])if(j>i){E1.push(i);E2.push(j);H2+=d2(i,j)}}
  H2/=E1.length;e1=Int32Array.from(E1);e2=Int32Array.from(E2);
}
// Größe im Lauf ändern: jedes neue Feld übernimmt den Zustand des nächstgelegenen alten
function resize(m,n){
  const x=X,y=Y,z=Z,o=N;grid(n);const src=new Int32Array(N);
  for(let i=0;i<N;i++){let v=9;for(let j=0;j<o;j++){const q=(X[i]-x[j])**2+(Y[i]-y[j])**2+(Z[i]-z[j])**2;if(q<v){v=q;src[i]=j}}}
  for(const k of['s','gone','at','alb','T','T0','an','en','mv'])m[k]=m[k].constructor.from(src,j=>m[k][j]);
  m.from=Uint16Array.from(src,(_,i)=>i);count(m);
  let a=0,c=0;for(let i=0;i<N;i++){if(m.s[i]==1)a++;else if(m.s[i]==2)c++}m.w=a/N;m.b=c/N;
}
// Wärmehaushalt eines Feldes: Sonne rein, Abstrahlung raus, Austausch mit den Nachbarn
function heat(T,alb,L,D,dt){
  flux.fill(0);const k=4*D/H2/6;
  for(let e=0;e<e1.length;e++){const i=e1[e],j=e2[e],f=k*(T[j]-T[i]);flux[i]+=f;flux[j]-=f}
  for(let i=0;i<N;i++){const t=T[i]*T[i];T[i]+=dt/CAP*(S*L*SUN[i]*(1-(alb?alb[i]:AG))-SIG*t*t+flux[i])}
}
const beta=T=>Math.max(0,1-.003265*(22.5-T)**2);
// Temperatur, die eine Blume mit Albedo a auf Feld i hätte
function own(m,i,a){let A=m.alb[i];for(const j of NB[i])A+=m.alb[j];A/=NB[i].length+1;return Math.max(0,Q*(A-a)+m.T[i]**4)**.25-273.15}
function die(m,i){m.gone[i]=m.s[i];m.s[i]=0;m.at[i]=m.t;m.alb[i]=AG;m.deaths++}
function life(m,dt){
  const w=m.w,b=m.b,okW=m.mode=='both'||m.mode=='w',okB=m.mode=='both'||m.mode=='b';
  for(let i=0;i<N;i++){
    if(m.s[i]){if(Math.random()<m.ga*dt)die(m,i);continue}
    let nw=0,nb=0;for(const j of NB[i]){if(m.s[j]==1)nw++;else if(m.s[j]==2)nb++}
    const n=NB[i].length,q=.85;
    const rw=okW?beta(own(m,i,m.aw))*(q*nw/n+WIND*w+SEED):0,rb=okB?beta(own(m,i,m.ab))*(q*nb/n+WIND*b+SEED):0;
    if(Math.random()<(rw+rb)*dt){const k=Math.random()*(rw+rb)<rw?1:2;m.s[i]=k;m.gone[i]=0;m.at[i]=m.t;m.alb[i]=k==1?m.aw:m.ab;m.births++}
  }
  let a=0,c=0;for(let i=0;i<N;i++){if(m.s[i]==1)a++;else if(m.s[i]==2)c++}m.w=a/N;m.b=c/N;
}
// --- Extra: Tiere. Kaninchen (1) fressen Blumen, Füchse (2) fressen Kaninchen; höchstens ein Tier je Feld ---
const ZOO=[null,{cost:.45,meal:.45,cap:2,brood:1.5,rate:.45,old:.06,go:.35,eat:.33},{cost:.19,meal:.9,cap:2.4,brood:1.7,rate:.25,old:.04,go:.6}];
const any=a=>a[Math.random()*a.length|0];
function put1(m,i,k,e){m.an[i]=k;m.en[i]=e;m.from[i]=i;m.mv[i]=m.t}
function settle(m,k,n){ // kleine Gruppe wandert ein, dort wo es Futter gibt
  for(let q=0;q<400&&n>0;q++){const i=Math.random()*N|0;if(m.an[i])continue;if(k==1?!m.s[i]:!NB[i].some(j=>m.an[j]==1)&&q<300)continue;put1(m,i,k,1.2);n--}}
function count(m){let r=0,f=0;for(let i=0;i<N;i++){if(m.an[i]==1)r++;else if(m.an[i]==2)f++}m.r=r;m.f=f}
function fauna(m,dt){
  const done=new Uint8Array(N);
  for(let i=0;i<N;i++){const k=m.an[i];if(!k||done[i])continue;const z=ZOO[k];let at=i;
    m.en[i]-=z.cost*dt;if(m.en[i]<=0||Math.random()<z.old*dt){m.an[i]=0;continue}
    const nb=NB[i];let to=-1;
    if(k==2&&m.en[i]<z.cap-.5){const prey=nb.filter(j=>m.an[j]==1);if(prey.length&&Math.random()<.5){to=any(prey);m.en[i]=Math.min(z.cap,m.en[i]+z.meal)}}
    if(to<0&&Math.random()<z.go){const free=nb.filter(j=>!m.an[j]);
      if(free.length){const good=k==1?free.filter(j=>m.s[j]):free.filter(j=>NB[j].some(q=>m.an[q]==1));to=good.length&&Math.random()<.8?any(good):any(free)}}
    if(to>=0){m.an[to]=k;m.en[to]=m.en[i];m.from[to]=i;m.mv[to]=m.t;m.an[i]=0;at=to}
    done[at]=1;
    if(k==1&&m.s[at]&&m.en[at]<z.cap-z.meal&&Math.random()<z.eat){die(m,at);m.en[at]+=z.meal;m.eaten++}
    if(m.en[at]>z.brood&&Math.random()<z.rate*dt){const free=NB[at].filter(j=>!m.an[j]);if(free.length>2){const j=any(free);m.en[at]/=2;m.an[j]=k;m.en[j]=m.en[at];m.from[j]=at;m.mv[j]=m.t;done[j]=1}}
  }
  count(m);
  if(m.r<N*.005&&m.w+m.b>.15&&Math.random()<.3*dt)settle(m,1,Math.max(4,N*.01));
  if(m.zoo=='rf'&&!m.f&&m.r>N*.02&&Math.random()<.3*dt)settle(m,2,Math.max(3,N*.004));
}
// Tiere ein- oder ausschalten: 'none', 'r' nur Kaninchen, 'rf' Kaninchen und Füchse
function zoo(m,z){const had=m.zoo;m.zoo=z;
  for(let i=0;i<N;i++)if(z=='none'||z=='r'&&m.an[i]==2)m.an[i]=0;
  count(m);if(z!='none'&&!m.r&&m.w+m.b>.05)settle(m,1,N*.04);count(m);if(z=="rf"&&!m.f&&m.r)settle(m,2,Math.max(2,N*.004));count(m)}
function step(m){
  if(m.auto)m.L=Math.min(LMAX,m.L+RISE*DT);
  heat(m.T,m.alb,m.L,m.D,DT);heat(m.T0,null,m.L,m.D,DT);
  m.t+=DT;if(++m.n%LIFE==0){life(m,DT*LIFE);if(m.zoo!='none')fauna(m,DT*LIFE)}
}
const mean=(T,f)=>{let s=0,n=0;for(let i=0;i<N;i++)if(!f||f(Math.abs(Y[i]))){s+=T[i];n++}return s/n-273.15};
const isEq=y=>y<.259,isPole=y=>y>.94; // bis 15° und ab 70° Breite
function fresh(p){
  const m={t:0,n:0,L:LMIN,auto:true,mode:'both',zoo:'none',...STD,...p,w:0,b:0,births:0,deaths:0,s:new Uint8Array(N),gone:new Uint8Array(N),at:new Float64Array(N).fill(-9),alb:new Float64Array(N).fill(AG),an:new Uint8Array(N),en:new Float64Array(N),from:new Uint16Array(N),mv:new Float64Array(N),r:0,f:0,eaten:0,T0:new Float64Array(N)};
  for(let i=0;i<N;i++)m.T0[i]=(S*m.L*(1-AG)/SIG)**.25;
  for(let i=0;i<750;i++)heat(m.T0,null,m.L,m.D,DT);
  m.T=m.T0.slice();return m;
}
