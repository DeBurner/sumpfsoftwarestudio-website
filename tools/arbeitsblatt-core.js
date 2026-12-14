/* Arbeitsblatt-Generator: Aufgaben erzeugen und als HTML ausgeben. Läuft komplett im Browser. */
(function(root){
'use strict';

function mulberry(seed){
  return function(){
    seed|=0;seed=seed+0x6D2B79F5|0;
    var t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return((t^t>>>14)>>>0)/4294967296;
  };
}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function gcd(a,b){return b?gcd(b,a%b):a}
function fmt(n){return Number(n).toLocaleString('de-DE')}
function frac(a,b){return '<span class="fr"><i>'+a+'</i><i>'+b+'</i></span>'}
var B='<span class="ln"></span>', BW='<span class="ln w"></span>', BOX='<span class="bx"></span>';

function mkCtx(seed,simple){
  var R=mulberry(seed);
  var x={R:R,simple:simple};
  x.ri=function(a,b){return a+Math.floor(R()*(b-a+1))};
  x.pick=function(arr){return arr[Math.floor(R()*arr.length)]};
  x.shuffle=function(arr){var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(R()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a};
  x.T=function(normal,einfach){return simple?einfach:normal};
  /* n verschiedene Aufgaben; fn(i) liefert {q,a}. Gibt weniger zurück, wenn es nicht genug verschiedene gibt. */
  x.uniq=function(n,fn){
    var seen={},out=[],tries=0;
    while(out.length<n&&tries<n*40){
      var t=fn(out.length);tries++;
      if(t.q&&!seen[t.q]){seen[t.q]=1;out.push(t)}
    }
    return out;
  };
  return x;
}

var GEN={};

GEN.einmaleins=function(L,n,o,x){
  var order=[10,2,5,1,3,4,6,9,8,7];
  var rows=(o.reihen.length?o.reihen:[2,3,4,5,6,7,8,9,10]).slice().sort(function(a,b){return order.indexOf(a)-order.indexOf(b)});
  var use=L===1?rows.slice(0,Math.max(1,Math.ceil(rows.length/2))):rows;
  var tasks=x.uniq(n,function(i){
    var a=x.pick(use),b=x.ri(1,10);
    if(L===1)return{q:a+' × '+b+' = '+B,a:a*b};
    if(L===2){return x.R()<.5?{q:a+' × '+b+' = '+B,a:a*b}:{q:b+' × '+a+' = '+B,a:a*b}}
    var k=i%3;
    if(k===0)return{q:a+' × '+b+' = '+B,a:a*b};
    if(k===1)return{q:(a*b)+' : '+a+' = '+B,a:b};
    return x.R()<.5?{q:BOX+' × '+a+' = '+(a*b),a:b}:{q:a+' × '+BOX+' = '+(a*b),a:b};
  });
  return{tasks:tasks,
    instr:L===3?x.T('Rechne. Manchmal fehlt eine Zahl.','Rechne. Welche Zahl fehlt?'):x.T('Rechne die Aufgaben.','Rechne.'),
    hint:L===1?x.T('Tipp: Zähle in Schritten, zum Beispiel 3, 6, 9, 12.','Tipp: Zähle in Schritten.'):''};
};

GEN.addsub=function(L,n,o,x){
  var ZR=[20,100,1000,10000],base=Math.max(0,ZR.indexOf(o.zr)),k=Math.max(0,Math.min(3,base+L-2)),max=ZR[k];
  var tasks=x.uniq(n,function(i){
    if(i%2===0){
      var a=x.ri(Math.max(2,Math.ceil(max*.1)),Math.floor(max*.8)),b=x.ri(2,max-a),c=a+b;
      if(L===3&&i%4===0)return{q:fmt(a)+' + '+BOX+' = '+fmt(c),a:fmt(b)};
      return{q:fmt(a)+' + '+fmt(b)+' = '+B,a:fmt(c)};
    }
    var m=x.ri(Math.ceil(max*.3),max),s=x.ri(1,m-1);
    if(L===3&&i%4===1)return{q:fmt(m)+' − '+BOX+' = '+fmt(m-s),a:fmt(s)};
    return{q:fmt(m)+' − '+fmt(s)+' = '+B,a:fmt(m-s)};
  });
  return{tasks:tasks,instr:x.T('Rechne die Aufgaben.','Rechne.')+(L===3?x.T(' Manchmal fehlt eine Zahl.',' Welche Zahl fehlt?'):''),
    hint:L===1?x.T('Tipp: Rechne erst die Zehner, dann die Einer.','Tipp: Erst Zehner, dann Einer.'):''};
};

GEN.division=function(L,n,o,x){
  var tasks=x.uniq(n,function(i){
    if(L===1){var d=x.pick([2,5,10]),q=x.ri(1,10);return{q:(d*q)+' : '+d+' = '+B,a:q}}
    if(L===2){var d2=x.ri(2,10),q2=x.ri(1,10);return{q:(d2*q2)+' : '+d2+' = '+B,a:q2}}
    if(i%2===0){var d3=x.ri(3,9),q3=x.ri(2,12),r=x.ri(1,d3-1);return{q:(d3*q3+r)+' : '+d3+' = '+B+' Rest '+B,a:q3+' Rest '+r}}
    var d4=x.ri(3,12),q4=x.ri(3,12);return{q:(d4*q4)+' : '+d4+' = '+B,a:q4};
  });
  return{tasks:tasks,instr:x.T('Rechne die Aufgaben.','Rechne.')+(L===3?x.T(' Manchmal bleibt ein Rest.',' Manchmal bleibt etwas übrig (Rest).'):''),
    hint:L===1?x.T('Tipp: Denke an das Einmaleins. 5 × 4 = 20, also 20 : 5 = 4.','Tipp: 5 × 4 = 20, also 20 : 5 = 4.'):''};
};

function simp(p,q){var g=gcd(p,q);return q/g===1?String(p/g):frac(p/g,q/g)}
GEN.brueche=function(L,n,o,x){
  var tasks=x.uniq(n,function(i){
    if(L===1){var d=x.pick([2,3,4,5,10]),m=x.ri(2,10);return{q:frac(1,d)+' von '+(d*m)+' = '+B,a:m}}
    if(L===2){
      if(i%2===0){
        var dd=x.pick([4,5,6,8,10,12]),a=x.ri(1,dd-1),b=x.ri(1,dd-1);
        if(x.R()<.5||a+b>dd){if(a===b)return{q:'',a:''};var hi=Math.max(a,b),lo=Math.min(a,b);return{q:frac(hi,dd)+' − '+frac(lo,dd)+' = '+B,a:simp(hi-lo,dd)}}
        return{q:frac(a,dd)+' + '+frac(b,dd)+' = '+B,a:simp(a+b,dd)};
      }
      var d3=x.pick([3,4,5,10]),k=x.ri(2,d3-1),m3=x.ri(2,8);
      return{q:frac(k,d3)+' von '+(d3*m3)+' = '+B,a:k*m3};
    }
    var t=i%3;
    if(t===0){
      var g=x.ri(2,6),q=x.ri(3,9),p=x.ri(1,q-1);
      if(gcd(p,q)!==1)return{q:'',a:''};
      return{q:'Kürze: '+frac(p*g,q*g)+' = '+B,a:frac(p,q)};
    }
    if(t===1){
      var d1=x.pick([2,3,4,5]),mm=x.ri(2,3),d2=d1*mm,a1=x.ri(1,d1-1),b1=x.ri(1,d2-1);
      if(a1*mm+b1>d2)return{q:'',a:''};
      return{q:frac(a1,d1)+' + '+frac(b1,d2)+' = '+B,a:simp(a1*mm+b1,d2)};
    }
    var q5=x.ri(2,6),p5=x.ri(1,q5-1),f=x.ri(2,5);
    return{q:'Erweitere '+frac(p5,q5)+' mit '+f+': '+B,a:frac(p5*f,q5*f)};
  }).filter(function(t){return t.q});
  return{tasks:tasks,instr:L===1?x.T('Berechne den Bruchteil.','Wie viel ist der Bruchteil?'):x.T('Rechne die Aufgaben. Kürze, wenn es geht.','Rechne. Kürze, wenn es geht.'),
    hint:L===1?x.T('Tipp: Teile die Zahl durch den Nenner (die untere Zahl).','Tipp: Teile durch die untere Zahl.'):L===3?x.T('Tipp: Kürzen heißt, Zähler und Nenner durch dieselbe Zahl zu teilen.','Tipp: Teile oben und unten durch dieselbe Zahl.'):''};
};

GEN.prozent=function(L,n,o,x){
  var items=['Pullover','Rucksack','Mantel','Fahrrad','Buch','Spiel','Handy'];
  var tasks=x.uniq(n,function(i){
    if(L===1){var p=x.pick([50,10,25]),G=20*x.ri(1,20);return{q:p+' % von '+G+' = '+B,a:G*p/100}}
    if(L===2){var p2=x.pick([5,15,20,30,40,60,70,75,80,90]),G2=20*x.ri(2,30);return{q:p2+' % von '+G2+' = '+B,a:fmt(G2*p2/100)}}
    var t=i%3,G3=20*x.ri(2,25);
    if(t===0){
      var pr=x.pick([10,20,25,50]),W=G3*pr/100,it=x.pick(items);
      return{q:x.T('Ein '+it+' kostet '+G3+' €. Der Preis sinkt um '+pr+' %. Wie viel kostet er jetzt?','Ein '+it+' kostet '+G3+' €. Der Preis sinkt um '+pr+' %. Neuer Preis? ')+BW+' €',a:fmt(G3-W)+' €',wrap:1};
    }
    if(t===1){var pc=x.pick([10,20,25,50,75]);return{q:'Wie viel Prozent sind '+(G3*pc/100)+' von '+G3+'? '+B+' %',a:pc+' %',wrap:1}}
    var pg=x.pick([10,20,25,50]);
    return{q:pg+' % von einer Zahl sind '+(G3*pg/100)+'. Wie heißt die Zahl? '+B,a:G3,wrap:1};
  });
  if(L===3)tasks.forEach(function(t){t.wrap=1});
  return{tasks:tasks,instr:L===3?x.T('Löse die Aufgaben. Schreibe die Rechnung auf.','Löse die Aufgaben.'):x.T('Berechne den Prozentwert.','Rechne.'),
    hint:L===1?x.T('Tipp: 50 % ist die Hälfte, 25 % ist ein Viertel, 10 % ist ein Zehntel.','Tipp: 50 % = Hälfte. 25 % = Viertel. 10 % = Zehntel.'):L===2?x.T('Tipp: Rechne erst 10 % aus und dann weiter.','Tipp: Erst 10 % ausrechnen.'):''};
};

var WORTARTEN={
  Nomen:['Hund','Tisch','Schule','Freude','Buch','Garten','Lehrerin','Fenster','Wolke','Apfel','Straße','Kind'],
  Verb:['laufen','spielen','lesen','schlafen','singen','malen','rechnen','springen','kochen','lachen'],
  Adjektiv:['groß','schnell','freundlich','kalt','leise','lustig','rund','mutig','klein','warm','hungrig','bunt']
};
var SAETZE=[
  ['Der <b>kleine</b> Hund bellt laut.','Adjektiv'],['Die Kinder <b>spielen</b> im Garten.','Verb'],['Im <b>Garten</b> blühen viele Blumen.','Nomen'],
  ['Mia trägt einen <b>roten</b> Mantel.','Adjektiv'],['Der Lehrer <b>erklärt</b> die Aufgabe.','Verb'],['Die <b>Aufgabe</b> ist nicht schwer.','Nomen'],
  ['Das Wetter ist heute <b>sonnig</b>.','Adjektiv'],['Opa <b>liest</b> eine Geschichte vor.','Verb'],['Wir essen einen <b>Apfel</b>.','Nomen'],
  ['Der <b>schnelle</b> Zug kommt an.','Adjektiv'],['Lena <b>singt</b> ein Lied.','Verb'],['Die <b>Katze</b> schläft auf dem Sofa.','Nomen']
];
GEN.wortarten=function(L,n,o,x){
  var all=[];
  Object.keys(WORTARTEN).forEach(function(k){WORTARTEN[k].forEach(function(w){all.push([w,k])})});
  var pool=L===3?SAETZE.slice():all;
  pool=x.shuffle(pool).slice(0,n);
  var tasks=pool.map(function(p){
    if(L===3)return{q:p[0]+'<br>Das markierte Wort ist ein '+BW,a:p[1],wrap:1};
    if(L===1)return{q:p[0]+' <small>(Nomen / Verb / Adjektiv)</small> '+BW,a:p[1],wrap:1};
    return{q:p[0]+' → '+BW,a:p[1]};
  });
  return{tasks:tasks,
    instr:L===3?x.T('Welche Wortart hat das markierte Wort? Schreibe auf die Linie.','Welche Wortart ist das Wort?'):x.T('Welche Wortart ist das Wort? Schreibe Nomen, Verb oder Adjektiv.','Nomen, Verb oder Adjektiv? Schreibe es auf.'),
    hint:L===1?x.T('Tipp: Nomen schreibt man groß. Verben kann man tun. Adjektive sagen, wie etwas ist.','Tipp: Nomen: groß geschrieben. Verb: kann man tun. Adjektiv: wie etwas ist.'):''};
};

var IEEI=['Liebe','Biene','Spiegel','Wiese','Ziegel','Papier','Fieber','Sieb','Fliege','Tier','Brief','Kiesel','Riese','Wiege','Zwiebel','Spiel','Schiene','Lied','Zeit','Seife','Leiter','Fleisch','Meister','Reise','Geige','Seil','Kreide','Bleistift','Feier','Teig','Seite','Zeitung'];
GEN.ieei=function(L,n,o,x){
  var pool=IEEI.filter(function(w){return L===3?w.length>=6:w.length<=7});
  var words=x.shuffle(pool).slice(0,n);
  var tasks=words.map(function(w){
    var m=/ie|ei/.exec(w),i=m.index,gap=w.slice(0,i)+'<span class="gap" style="width:1.4em">&nbsp;</span>'+w.slice(i+2);
    var a=w;
    if(L===1)return{q:gap+' <small>(ie / ei)</small>',a:a};
    if(L===2)return{q:gap,a:a};
    return{q:gap+'<br><small>Satz: </small>'+BW+BW,a:a+' (und ein Satz)',wrap:1};
  });
  return{tasks:tasks,instr:L===3?x.T('Setze ie oder ei ein. Schreibe mit zwei Wörtern aus der Liste einen Satz.','Setze ie oder ei ein. Schreibe einen Satz.'):x.T('Setze ie oder ei ein.','ie oder ei? Schreibe das Wort.'),
    hint:L===1?x.T('Tipp: Sprich das Wort laut. Klingt es wie „ii“, schreibst du meist ie.','Tipp: Sprich laut. „ii“ = meist ie.'):''};
};

GEN.luecke=function(L,n,o,x){
  var text=(o.text||'').replace(/\r/g,'').trim();
  if(!text)return{empty:'Bitte links einen Text einfügen.',tasks:[]};
  var parts=text.split(/(\s+)/),re=/^([^\p{L}\p{N}]*)([\p{L}\p{N}][\p{L}\p{N}-]*)([^\p{L}\p{N}]*)$/u;
  var cand=[];
  parts.forEach(function(p,i){var m=re.exec(p);if(m&&m[2].length>=4)cand.push(i)});
  if(!cand.length)return{empty:'Im Text sind keine Wörter mit mindestens vier Buchstaben.',tasks:[]};
  var frac_=[.2,.35,.5][L-1],k=Math.max(1,Math.round(cand.length*frac_));
  var chosen=x.shuffle(cand).slice(0,k).sort(function(a,b){return a-b}),set={},answers=[],bank=[];
  chosen.forEach(function(i){set[i]=1});
  var html=parts.map(function(p,i){
    if(!set[i])return esc(p).replace(/\n/g,'<br>');
    var m=re.exec(p),w=m[2];answers.push(w);bank.push(w);
    var first=L===1?'<b>'+esc(w[0])+'</b>':'';
    return esc(m[1])+'<span class="gap" style="width:'+Math.max(2.2,w.length*.62).toFixed(1)+'em">'+first+'&nbsp;</span>'+esc(m[3]);
  }).join('');
  return{block:html,bank:L<3?x.shuffle(bank):null,answers:answers,tasks:[],
    instr:L===3?x.T('Setze die fehlenden Wörter ein.','Schreibe die fehlenden Wörter.'):x.T('Setze die Wörter aus dem Kasten ein.','Schreibe die Wörter aus dem Kasten in den Text.'),
    hint:L===1?x.T('Tipp: Bei jeder Lücke steht der erste Buchstabe.','Tipp: Der erste Buchstabe steht schon da.'):''};
};

var NAMES={1:'Grundlagen',2:'Standard',3:'Transfer'},STARS={1:'★',2:'★★',3:'★★★'};

function build(c){
  var gen=GEN[c.thema];
  if(!gen)return{html:'',note:''};
  var simple=!!c.simple,out=[],sols=[],note='';
  c.levels.forEach(function(L,idx){
    var x=mkCtx(c.seed+L*7919,simple);
    var g=gen(L,c.n,c,x);
    var lv=c.kenn==='sym'?STARS[L]:c.kenn==='name'?'Stufe '+L+' · '+NAMES[L]:'';
    var h='<section class="ws" aria-label="Arbeitsblatt Stufe '+L+'"><header><h2>'+esc(c.titel)+'</h2>'+(lv?'<span class="lv">'+lv+'</span>':'')+'</header>';
    if(c.who)h+='<div class="who"><span>Name:</span><span>Datum:</span></div>';
    if(g.empty){h+='<p class="empty">'+esc(g.empty)+'</p></section>';out.push(h);return}
    h+='<p class="instr">'+esc(g.instr)+'</p>'+(g.hint?'<p class="tip">'+esc(g.hint)+'</p>':'');
    if(g.block!==undefined){
      if(g.bank)h+='<div class="bank" aria-label="Wörter zum Einsetzen">'+g.bank.map(function(w){return '<span>'+esc(w)+'</span>'}).join('')+'</div>';
      h+='<div class="textblock">'+g.block+'</div>';
    }else{
      var wide=g.tasks.some(function(t){return t.wrap});
      var cols=wide?Math.min(c.cols,L===3&&c.thema==='prozent'?1:c.cols):c.cols;
      if(wide&&c.thema==='prozent')cols=1;
      h+='<div class="tasks c'+cols+'">'+g.tasks.map(function(t,i){return '<div class="t'+(t.wrap?' wrap':'')+'"><b>'+(i+1)+')</b> '+t.q+'</div>'}).join('')+'</div>';
      if(g.tasks.length<c.n)note='Für manche Stufe gibt es nicht genug verschiedene Aufgaben. Es werden weniger angezeigt.';
    }
    h+='</section>';out.push(h);
    var answers=g.block!==undefined?g.answers.map(function(a){return esc(a)}):g.tasks.map(function(t){return String(t.a)});
    sols.push('<h3>Stufe '+L+' · '+NAMES[L]+'</h3><div class="ans">'+answers.map(function(a,i){return '<span><b>'+(i+1)+')</b> '+a+'</span>'}).join('')+'</div>');
  });
  if(c.sol&&sols.length)out.push('<section class="ws" aria-label="Lösungen"><header><h2>Lösungen: '+esc(c.titel)+'</h2></header><div class="sol">'+sols.join('')+'</div></section>');
  return{html:out.join(''),note:note};
}

root.WS={build:build,GEN:GEN};
if(typeof module!=='undefined')module.exports=root.WS;
})(typeof window!=='undefined'?window:globalThis);
