/* Rechen- und PDF-Kern des Rechnungsgenerators (unverändert aus der bisherigen Seite herausgelöst).
   Reine Logik ohne Oberfläche: Beträge, Steuern, Prüfungen, PDF-Erzeugung. Läuft komplett im Browser. */
window.INV=(function(){
  var st=null,mode='simple',logoBytes=null,logoType=null;
  function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function blank(){return {sender:{name:'',street:'',zip:'',city:'',tax:'',vatId:'',iban:'',bic:'',bank:'',email:'',phone:''},
    rec:{name:'',extra:'',street:'',zip:'',city:'',no:'',vatId:''},
    inv:{no:'RE-'+new Date().getFullYear()+'-001',date:today(),service:'',vat:'19',days:'14',intro:'',outro:'',klein:false,mode:'normal',type:'Rechnung',ref:'',gross:false,pay:'open',anz:'',payDate:'',payMethod:'',giro:true,skP:'',skD:'8',pageNo:true},
    items:[newItem()]}}
  function newItem(){return {desc:'',qty:'1',unit:'',price:'',disc:'',vat:''}}
  function get(o,p){return p.split('.').reduce(function(a,k){return a&&a[k]},o)}
  function set(o,p,v){var a=p.split('.'),l=a.pop(),t=a.reduce(function(x,k){return x[k]},o);t[l]=v}

  /* Zahlen */
  function num(s){if(typeof s==='number')return s;s=String(s||'').trim().replace(/\s/g,'');if(!s)return 0;if(s.indexOf(',')>=0)s=s.replace(/\./g,'').replace(',','.');var n=parseFloat(s);return isFinite(n)?n:0}
  function r2(n){return Math.round((n+Number.EPSILON)*100)/100}
  function eur(n){return n.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})}
  function qtyFmt(n){return n.toLocaleString('de-DE',{maximumFractionDigits:3})}
  function dateDe(iso){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');return m?m[3]+'.'+m[2]+'.'+m[1]:''}
  function addDays(iso,n){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||'');if(!m)return '';var d=new Date(+m[1],+m[2]-1,+m[3]+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

  function lineVat(it){if(noVat())return 0;if(mode==='advanced'&&it.vat!=='')return num(it.vat);return num(st.inv.vat)}
  function calc(){
    var rows=[],g={},gm=!!st.inv.gross;
    st.items.forEach(function(it,i){
      var q=num(it.qty),p=num(it.price),d=mode==='advanced'?Math.min(100,Math.max(0,num(it.disc))):0;
      var amt=r2(q*p*(1-d/100)),v=lineVat(it);
      rows.push({i:i,q:q,p:p,d:d,net:amt,vat:v,it:it});
      var o=g[v]||(g[v]={n:0,g:0});
      if(gm&&v>0)o.g=r2(o.g+amt);else o.n=r2(o.n+amt);
    });
    var net=0,vatSum=0,vats=[];
    Object.keys(g).map(Number).sort(function(a,b){return b-a}).forEach(function(v){
      var o=g[v],vg=v>0?r2(o.g*v/(100+v)):0,vn=v>0?r2(o.n*v/100):0,nt=r2(o.n+(o.g-vg));
      net=r2(net+nt);
      if(v>0){vatSum=r2(vatSum+vg+vn);vats.push({rate:v,base:nt,amt:r2(vg+vn)})}
    });
    return {rows:rows,net:net,vats:vats,vatSum:vatSum,gross:r2(net+vatSum)};
  }
  function openAmount(c){
    var p=st.inv.pay;if(p==='paid')return 0;if(p==='anz')return Math.max(0,r2(c.gross-num(st.inv.anz)));return c.gross;
  }
  function noVat(){return st.inv.mode!=='normal'}
  function used(it){return it.desc.trim()||num(it.price)!==0}
  var TAX={normal:['Umsatzsteuer ausweisen',''],klein:['Kleinunternehmer, keine Umsatzsteuer (§ 19 UStG)','Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.'],rc:['Reverse-Charge (§ 13b UStG)','Steuerschuldnerschaft des Leistungsempfängers (Reverse-Charge, § 13b UStG).'],eu:['Innergemeinschaftliche Lieferung, steuerfrei','Steuerfreie innergemeinschaftliche Lieferung gemäß § 4 Nr. 1 Buchst. b i. V. m. § 6a UStG.'],export:['Ausfuhrlieferung, steuerfrei','Steuerfreie Ausfuhrlieferung gemäß § 4 Nr. 1 Buchst. a i. V. m. § 6 UStG.']};
  var IBANLEN={AD:24,AT:20,BE:16,BG:22,CH:21,CY:28,CZ:24,DE:22,DK:18,EE:20,ES:24,FI:18,FR:27,GB:22,GR:27,HR:21,HU:28,IE:22,IS:26,IT:27,LI:21,LT:20,LU:20,LV:21,MC:27,MT:31,NL:18,NO:15,PL:28,PT:25,RO:24,SE:24,SI:19,SK:24,SM:27};
  function ibanOk(v){
    v=String(v||'').replace(/\s/g,'').toUpperCase();if(!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(v))return false;
    var L=IBANLEN[v.slice(0,2)];if(!L||v.length!==L)return false;
    var r=v.slice(4)+v.slice(0,4),rem=0;
    for(var i=0;i<r.length;i++){var ch=r.charCodeAt(i),d=ch>=65?String(ch-55):r[i];for(var k=0;k<d.length;k++)rem=(rem*10+(+d[k]))%97}
    return rem===1;
  }
  function ibanMsg(v){
    v=String(v||'').replace(/\s/g,'').toUpperCase();if(!v)return '';
    if(!/^[A-Z]{2}\d{2}/.test(v))return 'Die IBAN beginnt mit zwei Buchstaben und zwei Ziffern.';
    var L=IBANLEN[v.slice(0,2)];if(L&&v.length!==L)return 'Die IBAN hat '+v.length+' Zeichen, '+v.slice(0,2)+'-IBANs haben '+L+'.';
    return ibanOk(v)?'':'Die Prüfziffer der IBAN stimmt nicht, vermutlich ein Tippfehler.';
  }
  function vatIdOk(v){v=String(v||'').replace(/[\s.-]/g,'').toUpperCase();if(/^DE/.test(v))return /^DE\d{9}$/.test(v);return /^[A-Z]{2}[A-Z0-9]{2,12}$/.test(v)}
  function taxNoOk(v){v=String(v||'').trim();if(vatIdOk(v)&&/^[A-Za-z]{2}/.test(v))return true;var d=v.replace(/\D/g,'');return /^[\d\/\s.-]+$/.test(v)&&(d.length===10||d.length===11||d.length===13)}
  function bicOk(v){return /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(String(v||'').replace(/\s/g,'').toUpperCase())}
  function mailOk(v){return /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(v||'').trim())}
  function hints(){
    var h=[],s=st.sender,r=st.rec,I=st.inv,bad={};
    function flag(id,msg,sev){h.push({t:msg,sev:sev||'warn'});if(id)bad[id]=1}
    if(!s.name.trim())flag('s-name','Name oder Firma des Absenders fehlt.');
    if(!s.street.trim()||!s.zip.trim()||!s.city.trim())flag(!s.street.trim()?'s-street':!s.zip.trim()?'s-zip':'s-city','Die vollständige Anschrift des Absenders fehlt.');
    if(s.zip.trim()&&!/^\d{5}$/.test(s.zip.trim()))flag('s-zip','Die PLZ des Absenders hat nicht 5 Ziffern (gilt für Deutschland).');
    if(!(s.tax.trim()||s.vatId.trim()))flag('s-tax','Steuernummer oder USt-IdNr. fehlt.');
    if(s.tax.trim()&&!taxNoOk(s.tax))flag('s-tax','Die Steuernummer sieht ungewöhnlich aus (üblich sind 10 bis 11 Ziffern, meist mit Schrägstrichen, oder eine USt-IdNr. wie DE123456789).');
    if(s.vatId.trim()&&!vatIdOk(s.vatId))flag('s-vat','Die USt-IdNr. sieht ungewöhnlich aus (Deutschland: DE und 9 Ziffern).');
    var m=ibanMsg(s.iban);if(m)flag('s-iban',m,'bad');
    if(s.bic.trim()&&!bicOk(s.bic))flag('s-bic','Die BIC sieht ungewöhnlich aus (8 oder 11 Zeichen).');
    if(s.email.trim()&&!mailOk(s.email))flag('s-mail','Die E-Mail-Adresse des Absenders sieht ungewöhnlich aus.');
    if(!r.name.trim())flag('r-name','Name des Empfängers fehlt.');
    if(!r.street.trim()||!r.zip.trim()||!r.city.trim())flag(!r.street.trim()?'r-street':!r.zip.trim()?'r-zip':'r-city','Die vollständige Anschrift des Empfängers fehlt.');
    if(r.zip.trim()&&!/^\d{5}$/.test(r.zip.trim()))flag('r-zip','Die PLZ des Empfängers hat nicht 5 Ziffern (gilt für Deutschland).');
    if(!I.no.trim())flag('i-no','Die Nummer fehlt.');
    if(!I.date)flag('i-date','Das Datum fehlt.');
    if(I.mode==='rc'||I.mode==='eu'){if(!r.vatId.trim()||!vatIdOk(r.vatId))flag('r-vat','Für diesen Steuerfall braucht es die gültige USt-IdNr. des Empfängers.');if(!s.vatId.trim()&&!vatIdOk(s.tax))flag('s-vat','Für diesen Steuerfall braucht es deine USt-IdNr.')}
    if(I.mode==='eu'||I.mode==='export')h.push({t:'Steuerfreie Lieferungen haben weitere Nachweispflichten. Frag im Zweifel dein Steuerbüro.',sev:'warn'});
    if(I.pay==='anz'&&!(num(I.anz)>0))flag('i-anz','Bei einer Anzahlung fehlt der Betrag.');
    if(!st.items.some(used))h.push({t:'Es gibt noch keine Position.',sev:'warn'});
    if(I.type!=='Angebot'&&I.type!=='Gutschrift'&&!I.service.trim())flag('i-service','Das Leistungsdatum fehlt und steht deshalb nicht auf der Rechnung. Bei Rechnungen gehört es üblicherweise dazu. Frag im Zweifel dein Steuerbüro.');
    var skP=num(I.skP);
    if(skP>0&&(skP>=100||skP>10))flag('i-skp','Der Skonto-Satz ist ungewöhnlich hoch. Üblich sind 2 bis 3 %.');
    if(skP>0&&Math.floor(num(I.skD))>=Math.floor(num(I.days)))flag('i-skd','Die Skonto-Frist ist nicht kürzer als das Zahlungsziel, der Skonto bringt dann nichts.');
    h.bad=bad;
    return h;
  }
  var A4=[595.28,841.89],M=50;
  function safeT(font,t){var o='';for(var ch of String(t||'')){if(ch==='\n'||ch==='\r'){o+=' ';continue}try{font.encodeText(ch);o+=ch}catch(e){o+='?'}}return o}
  function wrap(font,size,text,maxW){
    var out=[];String(text||'').split(/\r?\n/).forEach(function(par){
      var words=par.split(/\s+/).filter(Boolean),line='';
      if(!words.length){out.push('');return}
      words.forEach(function(w){
        w=safeT(font,w);
        while(font.widthOfTextAtSize(w,size)>maxW){var k=w.length;while(k>1&&font.widthOfTextAtSize(w.slice(0,k),size)>maxW)k--;if(line){out.push(line);line=''}out.push(w.slice(0,k));w=w.slice(k)}
        var t=line?line+' '+w:w;
        if(font.widthOfTextAtSize(t,size)<=maxW)line=t;else{out.push(line);line=w}
      });
      out.push(line);
    });
    return out;
  }
  async function buildPdf(){
    var PL=PDFLib,doc=await PL.PDFDocument.create(),F=await doc.embedFont(PL.StandardFonts.Helvetica),B=await doc.embedFont(PL.StandardFonts.HelveticaBold);
    var c=calc(),s=st.sender,r=st.rec,I=st.inv,rowsHit=[],pages=[],y,P,gray=PL.rgb(.38,.38,.35),ink=PL.rgb(.13,.15,.12),moss=PL.rgb(.18,.36,.27),line=PL.rgb(.8,.78,.72);
    function txt(t,x,yy,size,font,color,opt){P.drawText(safeT(font,t),Object.assign({x:x,y:yy,size:size,font:font,color:color||ink},opt||{}))}
    function rtxt(t,xr,yy,size,font,color){t=safeT(font,t);P.drawText(t,{x:xr-font.widthOfTextAtSize(t,size),y:yy,size:size,font:font,color:color||ink})}
    function newPage(){P=doc.addPage(A4);pages.push(P);y=A4[1]-M}
    newPage();
    var W=A4[0]-2*M;
    /* Kopf: Logo oder Name */
    var top=y;
    if(logoBytes){try{var im=logoType==='png'?await doc.embedPng(logoBytes):await doc.embedJpg(logoBytes);var sc=Math.min(150/im.width,56/im.height,1);P.drawImage(im,{x:M,y:y-im.height*sc,width:im.width*sc,height:im.height*sc})}catch(e){}}
    else if(s.name.trim())txt(s.name.trim(),M,y-12,14,B,moss);
    /* Infoblock rechts */
    var TY=I.type||'Rechnung',ang=TY==='Angebot',gut=TY==='Gutschrift';
    var info=[[ang?'Angebotsnummer':gut?'Gutschriftnummer':'Rechnungsnummer',I.no],[ang?'Angebotsdatum':gut?'Datum':'Rechnungsdatum',dateDe(I.date)]];
    if(!ang&&I.service.trim())info.push(['Leistungsdatum',I.service.trim()]);
    if(I.ref.trim())info.push(['Referenz',I.ref.trim()]);
    if(r.no.trim())info.push(['Kundennummer',r.no.trim()]);
    info=info.filter(function(p){return String(p[1]||'').trim()});
    var iy=y-96;
    info.forEach(function(p){txt(p[0],350,iy,8,F,gray);rtxt(p[1],A4[0]-M,iy,9.5,B);iy-=15});
    /* Absenderzeile + Empfänger */
    var ay=y-100;
    var sline=[s.name.trim(),s.street.trim(),[s.zip.trim(),s.city.trim()].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
    if(sline){txt(sline,M,ay,7,F,gray);P.drawLine({start:{x:M,y:ay-3},end:{x:M+Math.min(260,F.widthOfTextAtSize(safeT(F,sline),7)),y:ay-3},thickness:.5,color:line})}
    var ry=ay-18,rl=[r.name.trim(),r.extra.trim(),r.street.trim(),[r.zip.trim(),r.city.trim()].filter(Boolean).join(' ')].filter(Boolean);
    rl.forEach(function(t,k){txt(t,M,ry,10.5,k===0?B:F);ry-=14});
    y=Math.min(ry,iy)-34;
    txt(TY,M,y,18,B,moss);if(I.pay==='paid'&&!ang&&!gut){var bw=B.widthOfTextAtSize('BEZAHLT',10)+16;P.drawRectangle({x:M+B.widthOfTextAtSize(safeT(B,TY),18)+14,y:y-3,width:bw,height:19,borderColor:moss,borderWidth:1.2,color:PL.rgb(.93,.97,.94)});txt('BEZAHLT',M+B.widthOfTextAtSize(safeT(B,TY),18)+22,y+2,10,B,moss)}y-=24;
    if(I.intro.trim()){wrap(F,10,I.intro,W).forEach(function(l){txt(l,M,y,10,F);y-=13});y-=6}
    /* Tabelle */
    var anyUnit=c.rows.some(function(x){return x.it.unit.trim()&&used(x.it)}),anyDisc=c.rows.some(function(x){return x.d>0&&used(x.it)}),showVat=!I.klein;
    var cols=[{k:'pos',w:24,l:'Pos.',a:'l'},{k:'desc',w:0,l:'Beschreibung',a:'l'},{k:'qty',w:44,l:'Menge',a:'r'}];
    if(anyUnit)cols.push({k:'unit',w:38,l:'Einheit',a:'l'});
    cols.push({k:'price',w:62,l:'Einzelpreis',a:'r'});
    if(anyDisc)cols.push({k:'disc',w:40,l:'Rabatt',a:'r'});
    if(showVat)cols.push({k:'vat',w:36,l:'MwSt',a:'r'});
    cols.push({k:'tot',w:66,l:'Netto',a:'r'});
    cols[cols.length-1].l=noVat()?'Betrag':(I.gross?'Brutto':'Netto');
    var fixed=cols.reduce(function(a,x){return a+x.w},0);cols.forEach(function(x){if(!x.w)x.w=W-fixed-6*(cols.length-1)});
    var gap=6,xs=[],cx=M;cols.forEach(function(x){xs.push(cx);cx+=x.w+gap});
    function head(){
      P.drawRectangle({x:M,y:y-5,width:W,height:17,color:PL.rgb(.9,.87,.81)});
      cols.forEach(function(x,k){var xx=xs[k];if(x.a==='r')rtxt(x.l,xx+x.w,y,8.5,B);else txt(x.l,xx,y,8.5,B)});
      y-=19;
    }
    head();
    var pos=0;
    for(var k=0;k<c.rows.length;k++){
      var x=c.rows[k],it=x.it;if(!used(it))continue;pos++;
      var dcol=cols[1],lines=wrap(F,9.5,it.desc.trim()||'–',dcol.w),h=lines.length*12+8;
      if(y-h<135){newPage();y=A4[1]-M;head()}
      var yTop=y+9;
      cols.forEach(function(col,ci){var xx=xs[ci],v='';
        if(col.k==='pos')v=String(pos);else if(col.k==='qty')v=qtyFmt(x.q);else if(col.k==='unit')v=it.unit.trim();else if(col.k==='price')v=eur(x.p);else if(col.k==='disc')v=x.d?String(x.d).replace('.',',')+' %':'';else if(col.k==='vat')v=String(x.vat).replace('.',',')+' %';else if(col.k==='tot')v=eur(x.net);
        if(col.k==='desc'){lines.forEach(function(l,li){txt(l,xx,y-li*12,9.5,F)})}
        else if(col.a==='r')rtxt(v,xx+col.w,y,9.5,F);else txt(v,xx,y,9.5,F)});
      rowsHit.push({page:pages.length-1,idx:k,y:yTop,h:h});
      y-=h;P.drawLine({start:{x:M,y:y+12},end:{x:M+W,y:y+12},thickness:.4,color:line});
    }
    /* Summen */
    var tl=[];
    if(!noVat()){tl.push(['Zwischensumme netto',c.net]);c.vats.forEach(function(v){tl.push(['zzgl. '+String(v.rate).replace('.',',')+' % MwSt auf '+eur(v.base),v.amt])})}
    var paidAmt=I.pay==='paid'?c.gross:(I.pay==='anz'?Math.min(c.gross,num(I.anz)):0),showPaid=paidAmt>0&&!ang&&!gut,open=r2(c.gross-(showPaid?paidAmt:0));
    var extra=(showPaid?2:0);
    if(y-((tl.length+extra)*15+60)<120){newPage();y=A4[1]-M}
    y-=12;
    var lx=300;
    tl.forEach(function(p){txt(p[0],lx,y,9,F,gray);rtxt(eur(p[1])+' €',A4[0]-M,y,9.5,F);y-=15});
    P.drawLine({start:{x:lx,y:y+9},end:{x:A4[0]-M,y:y+9},thickness:.8,color:ink});
    y-=6;
    txt(gut?'Gutschriftbetrag':ang?'Angebotssumme':noVat()?'Rechnungsbetrag':'Gesamtbetrag',lx,y,11,B);rtxt(eur(c.gross)+' €',A4[0]-M,y,12,B);y-=22;
    if(showPaid){
      var plabel=I.pay==='paid'?'bereits bezahlt':'abzüglich Anzahlung';
      if(I.payDate)plabel+=' am '+dateDe(I.payDate);
      txt(plabel,lx,y,9,F,gray);rtxt('− '+eur(paidAmt)+' €',A4[0]-M,y,9.5,F);y-=16;
      P.drawLine({start:{x:lx,y:y+10},end:{x:A4[0]-M,y:y+10},thickness:.5,color:line});
      txt(open===0?'Offener Betrag':'Noch zu zahlen',lx,y,10.5,B);rtxt(eur(open)+' €',A4[0]-M,y,11.5,B,open===0?moss:ink);y-=22;
    }
    var note=TAX[I.mode]&&TAX[I.mode][1];
    if(note){wrap(F,9,note,W).forEach(function(l){txt(l,M,y,9,F,gray);y-=12});y-=4}
    var due=String(I.days==null?'':I.days).trim()===''?'':addDays(I.date,Math.max(0,Math.floor(num(I.days))));
    var payLines=[];
    if(ang){if(due)payLines.push('Dieses Angebot ist bis zum '+dateDe(due)+' gültig.')}
    else if(gut){payLines.push('Der Betrag wird Ihnen gutgeschrieben beziehungsweise erstattet.')}
    else if(I.pay==='paid'){payLines.push('Der Rechnungsbetrag wurde'+(I.payDate?' am '+dateDe(I.payDate):'')+(I.payMethod.trim()?' '+I.payMethod.trim():'')+' dankend erhalten. Es ist nichts mehr zu zahlen.')}
    else{
      var pay='Bitte überweisen Sie '+(I.pay==='anz'?'den Restbetrag von '+eur(open)+' €':'den Rechnungsbetrag')+(due?' bis zum '+dateDe(due):'')+' ohne Abzug';
      if(s.iban.trim())pay+=' auf das Konto IBAN '+s.iban.trim()+(s.bic.trim()?', BIC '+s.bic.trim():'')+(s.bank.trim()?' ('+s.bank.trim()+')':'')+'.';else pay+='.';
      payLines.push(pay);
      var skP=num(I.skP),skD=Math.floor(num(I.skD));
      if(skP>0&&skP<100&&skD>=0&&open>0)payLines.push('Bei Zahlung bis zum '+dateDe(addDays(I.date,skD))+' gewähren wir '+String(skP).replace('.',',')+' % Skonto. Sie zahlen dann '+eur(r2(open*(1-skP/100)))+' €.');
    }
    var giroOn=I.giro!==false&&!ang&&!gut&&I.pay!=='paid'&&open>0&&ibanOk(s.iban)&&s.name.trim()&&window.QR;
    var qrSize=giroOn?74:0;
    if(y<120+qrSize){newPage();y=A4[1]-M}
    var py=y,tw=giroOn?W-qrSize-16:W;
    payLines.forEach(function(t){wrap(F,9.5,t,tw).forEach(function(l){txt(l,M,y,9.5,F);y-=13})});
    if(!ang&&!gut&&I.pay!=='paid'&&I.no.trim()){txt('Verwendungszweck: '+I.no.trim(),M,y,9.5,F);y-=13}
    if(giroOn){
      var epc=['BCD','002','1','SCT',s.bic.replace(/\s/g,'').toUpperCase(),s.name.trim().slice(0,70),s.iban.replace(/\s/g,'').toUpperCase(),'EUR'+open.toFixed(2),'','',('Rechnung '+I.no.trim()).slice(0,140),''].join('\n');
      try{var qr=QR.encode(epc,'M'),mod=qrSize/(qr.size+4),ox=A4[0]-M-qrSize,oy=py+9;
        P.drawRectangle({x:ox,y:oy-qrSize,width:qrSize,height:qrSize,color:PL.rgb(1,1,1)});
        for(var qy=0;qy<qr.size;qy++){var qx=0;while(qx<qr.size){if(qr.modules[qy][qx]){var st0=qx;while(qx<qr.size&&qr.modules[qy][qx])qx++;P.drawRectangle({x:ox+(st0+2)*mod,y:oy-(qy+3)*mod,width:(qx-st0)*mod+.15,height:mod+.15,color:PL.rgb(0,0,0)})}else qx++}}
        txt('GiroCode: mit der Banking-App scannen',ox-30,oy-qrSize-9,6.5,F,gray);
        y=Math.min(y,oy-qrSize-14);
      }catch(e){}
    }
    if(I.outro.trim()){y-=6;wrap(F,9.5,I.outro,W).forEach(function(l){if(y<100){newPage();y=A4[1]-M}txt(l,M,y,9.5,F);y-=13})}
    /* Fuß */
    var n=pages.length,foot=[[s.name.trim(),s.street.trim(),[s.zip.trim(),s.city.trim()].filter(Boolean).join(' ')].filter(Boolean).join(' · '),[s.email.trim(),s.phone.trim()].filter(Boolean).join(' · '),[s.tax.trim()?'Steuernr.: '+s.tax.trim():'',s.vatId.trim()?'USt-IdNr.: '+s.vatId.trim():''].filter(Boolean).join(' · ')].filter(Boolean);
    var showNo=I.pageNo!==false&&n>1;
    pages.forEach(function(pg,i){P=pg;var fy=48;if(foot.length||showNo)P.drawLine({start:{x:M,y:fy+22},end:{x:A4[0]-M,y:fy+22},thickness:.4,color:line});
      foot.slice(0,3).forEach(function(t,k){txt(t,M,fy+12-k*9.5,7.5,F,gray)});
      if(showNo)rtxt('Seite '+(i+1)+' von '+n,A4[0]-M,fy+12,7.5,F,gray)});
    doc.setTitle('Rechnung '+I.no);doc.setProducer('Sumpfsoftwarestudio Rechnungsgenerator');doc.setCreator('Sumpfsoftwarestudio');
    var bytes=await doc.save();
    return {bytes:bytes,pages:n,hits:rowsHit,w:A4[0],h:A4[1],calc:c};
  }

  return {blank:blank,newItem:newItem,get:get,set:set,calc:calc,openAmount:openAmount,noVat:noVat,used:used,hints:hints,buildPdf:buildPdf,TAX:TAX,
    ibanOk:ibanOk,eur:eur,num:num,dateDe:dateDe,addDays:addDays,
    setCtx:function(s,m,lb,lt){st=s;mode=m;logoBytes=lb;logoType=lt}};
})();
