/* Video-Werkzeug als App: Kürzen, verkleinern, Ton und GIF. Läuft über die Video-Funktionen des Browsers (Abspielen, Canvas, MediaRecorder), ohne Fremdprogramm. */
import {dv, html, render, useState, useEffect, useRef, Shell, Icon, Seg, Range, Toggle, Text, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes, baseName, rd, wr, save} from './common.js';

const V = window.VID, MKEY = 'sw-video-mode', MAXBYTES = 500 * 1024 * 1024, MAXGIF = 15, MAXFRAMES = 200;
const tick = () => new Promise(r => setTimeout(r, 0));
const once = (el, ev) => new Promise(r => el.addEventListener(ev, r, {once: true}));
const BLANK = 'Dein Browser gibt die Bilder dieses Videos nicht heraus, sie bleiben schwarz. Das passiert oft bei HDR-Videos vom Handy oder in Firefox auf Android. Probiere Chrome, oder schalte in der Kamera HDR für Videos aus. Ton als WAV geht trotzdem.';
/* Auf ein Bild springen und warten, bis es wirklich angezeigt wird */
function seekTo(v, t) {
  return new Promise(ok => {
    let done = false; const fin = () => { if (!done) { done = true; ok(); } };
    const seeked = () => { if (v.requestVideoFrameCallback) { v.requestVideoFrameCallback(fin); setTimeout(fin, 500); } else setTimeout(fin, 200); };
    v.addEventListener('seeked', seeked, {once: true}); setTimeout(fin, 4000);
    try { v.currentTime = t; } catch (e) { fin(); }
  });
}
/* Bild aus dem Video holen. Manche Browser (z. B. Firefox auf Android) liefern beim direkten Zeichnen nur schwarze Bilder,
   deshalb gibt es drei Wege: direkt, über ein ImageBitmap und über ein VideoFrame. Der erste Weg, der ein echtes Bild liefert, wird gemerkt. */
let probeX = null, how = null;
const WAYS = ['direct', 'bitmap', 'frame'];
async function grab(v, way) {
  if (way === 'direct') return {img: v, done: () => {}};
  if (way === 'bitmap') { if (!window.createImageBitmap) return null; const bm = await createImageBitmap(v); return {img: bm, done: () => bm.close && bm.close()}; }
  if (way === 'frame') { if (!window.VideoFrame) return null; const fr = new VideoFrame(v); return {img: fr, done: () => fr.close()}; }
  return null;
}
function filled(img) {
  if (!probeX) { const c = document.createElement('canvas'); c.width = 24; c.height = 24; probeX = c.getContext('2d', {willReadFrequently: true}); }
  probeX.clearRect(0, 0, 24, 24); probeX.drawImage(img, 0, 0, 24, 24); const d = probeX.getImageData(0, 0, 24, 24).data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && (d[i] > 8 || d[i + 1] > 8 || d[i + 2] > 8)) return true;
  return false;
}
/* Bild zeichnen; gibt zurück, ob etwas drauf ist (nur wenn check) */
async function draw(x, v, w, h, check = true) {
  const ways = how ? [how] : WAYS;
  for (const way of ways) {
    let g = null; try { g = await grab(v, way); } catch (e) { g = null; } if (!g) continue;
    try {
      if (!check && how) { x.drawImage(g.img, 0, 0, w, h); return true; }
      const ok = filled(g.img);
      if (ok || way === ways[ways.length - 1]) { x.drawImage(g.img, 0, 0, w, h); if (ok) how = way; return ok; }
    } catch (e) {} finally { g.done(); }
  }
  return false;
}
function pickMime() {
  if (!window.MediaRecorder) return null;
  const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const m = c.find(x => MediaRecorder.isTypeSupported(x)); return m ? {mime: m, ext: /mp4/.test(m) ? 'mp4' : 'webm'} : null;
}

function App() {
  const [adv, setAdv] = useState(() => rd(MKEY) === 'advanced');
  const [tab, setTab] = useState('src'), [file, setFile] = useState(null), [info, setInfo] = useState(null), [url, setUrl] = useState('');
  const [a, setA] = useState(0), [b, setB] = useState(0), [level, setLevel] = useState('mail'), [target, setTarget] = useState(''), [fps, setFps] = useState(30);
  const [audio, setAudio] = useState('keep'), [gw, setGw] = useState(480), [gfps, setGfps] = useState(10), [gcol, setGcol] = useState(128);
  const [prog, setProg] = useState(-1), [step, setStep] = useState(''), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [cur, setCur] = useState(0);
  const [msg, say] = useToast();
  const vref = useRef(), audioRef = useRef(null), fileRef = useRef(), cancel = useRef(false), lock = useRef(null);
  const mime = pickMime();
  useEffect(() => { wr(MKEY, adv ? 'advanced' : 'simple'); }, [adv]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function take(files) {
    const f = Array.from(files || [])[0]; if (!f) return;
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm|mkv|avi|3gp)$/i.test(f.name)) return say('Das ist kein Video. Wähle eine Datei wie MP4, MOV oder WebM.');
    if (f.size > MAXBYTES) return say('Das Video ist größer als 500 MB. Das ist für den Browser zu viel. Kürze es zuerst mit der Kamera-App.');
    const u = URL.createObjectURL(f), v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.src = u;
    say('Wird gelesen …', true);
    try {
      await Promise.race([once(v, 'loadedmetadata').then(() => { if (!v.videoWidth) throw new Error('x'); }), once(v, 'error').then(() => { throw new Error('x'); }), new Promise((_, no) => setTimeout(() => no(new Error('x')), 15000))]);
    } catch (e) { URL.revokeObjectURL(u); return say('Dieser Browser kann das Video nicht abspielen. Oft ist es ein HEVC-Video vom Handy. Stelle die Kamera auf „Kompatibel“ (H.264) oder probiere einen anderen Browser.'); }
    if (!isFinite(v.duration)) { URL.revokeObjectURL(u); return say('Die Länge des Videos ist unbekannt. Das Video lässt sich so nicht bearbeiten.'); }
    setUrl(u); setFile(f); setInfo({dur: v.duration, w: v.videoWidth, h: v.videoHeight, size: f.size}); setA(0); setB(v.duration); setCur(0); setTab(null);
    say(mime ? '' : 'Dieser Browser kann keine Videos neu speichern. Ton als WAV und GIF gehen trotzdem.', !!mime);
  }
  const takeRef = useRef(); takeRef.current = take;
  useEffect(() => {
    let depth = 0; const has = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    const on = {dragenter: e => { if (has(e)) { depth++; setOver(true); } }, dragleave: e => { if (has(e)) { depth = Math.max(0, depth - 1); if (!depth) setOver(false); } },
      dragover: e => { if (has(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }, drop: e => { if (!has(e)) return; e.preventDefault(); depth = 0; setOver(false); takeRef.current(e.dataTransfer.files); }};
    Object.entries(on).forEach(([k, f]) => addEventListener(k, f)); return () => Object.entries(on).forEach(([k, f]) => removeEventListener(k, f));
  }, []);

  const dur = Math.max(0, b - a), short = V.LEVELS[level].short;
  const [ow, oh] = info ? V.scaleDims(info.w, info.h, level === 'best' ? 0 : short) : [0, 0];
  const targetMB = adv && +String(target).replace(',', '.') > 0 ? +String(target).replace(',', '.') : 0;
  const bps = info ? V.bitrate(level, ow, oh, dur, targetMB, audio !== 'mute') : 0;
  const est = info ? V.estimateBytes(bps, dur, audio !== 'mute') : 0;

  /* Vorschau: beim Verschieben der Regler das passende Bild zeigen */
  const seek = t => { const v = vref.current; if (v && isFinite(t)) { try { v.currentTime = t; } catch (e) {} } };
  const setStart = x => { const n = Math.min(+x, b - 0.1); setA(n); seek(n); }, setEnd = x => { const n = Math.max(+x, a + 0.1); setB(n); seek(n); };
  const timeInput = (set, cur, lim) => v => { const t = V.parseTime(v); if (!isNaN(t)) set(Math.max(0, Math.min(lim, t))); };

  async function keepAwake() { try { if (navigator.wakeLock) lock.current = await navigator.wakeLock.request('screen'); } catch (e) {} }
  async function release() { try { if (lock.current) await lock.current.release(); } catch (e) {} lock.current = null; }
  const begin = txt => { setBusy(true); cancel.current = false; setProg(0); setStep(txt); say(''); keepAwake(); };
  const end = () => { setBusy(false); setProg(-1); setStep(''); release(); };
  const guard = e => { if (e && e.message === 'cancel') say('Abgebrochen.', true); else say((e && e.message) || 'Das hat nicht geklappt. Versuche es mit einem kürzeren Video.'); };

  /* Video neu aufnehmen: Bild über ein Canvas, Ton über Web Audio. Läuft in Echtzeit.
     Wir nehmen das sichtbare Vorschau-Video: Aus einem Video, das nicht auf der Seite steht, liefern manche Handy-Browser nur leere Bilder. */
  function audioGraph(v) {
    const g = audioRef.current; if (g && g.el === v) return g;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    if (g) try { g.ctx.close(); } catch (e) {}
    const ctx = new AC(), src = ctx.createMediaElementSource(v); src.connect(ctx.destination);
    return (audioRef.current = {el: v, ctx, src});
  }
  async function saveVideo() {
    if (busy || !info) return; if (!mime) return say('Dieser Browser kann keine Videos neu speichern. Probiere Chrome, Edge oder Firefox.');
    if (dur < 0.2) return say('Der gewählte Ausschnitt ist zu kurz.');
    const v = vref.current; if (!v) return;
    begin('Aufnahme läuft, Seite offen lassen'); let rec, g = null, dest = null; const was = {muted: v.muted, volume: v.volume, controls: v.controls};
    try {
      v.pause(); v.controls = false;
      if (v.readyState < 2) { v.preload = 'auto'; v.load(); await once(v, 'loadeddata'); }
      const cv = document.createElement('canvas'); cv.width = ow; cv.height = oh; const x = cv.getContext('2d');
      const stream = cv.captureStream(adv ? fps : 30);
      if (audio !== 'mute') { g = audioGraph(v); if (g) { dest = g.ctx.createMediaStreamDestination(); g.src.disconnect(); g.src.connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); if (g.ctx.state === 'suspended') await g.ctx.resume(); } }
      v.muted = audio === 'mute'; v.volume = 1;
      const chunks = []; rec = new MediaRecorder(stream, {mimeType: mime.mime, videoBitsPerSecond: bps, audioBitsPerSecond: 96e3}); rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise(r => { rec.onstop = r; });
      await seekTo(v, a); let seen = await draw(x, v, ow, oh);
      rec.start(500); await v.play();
      await new Promise((ok, no) => {
        const next = cb => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(cb) : requestAnimationFrame(cb);
        const loop = async () => {
          if (cancel.current) return no(new Error('cancel')); if (document.hidden) setStep('Seite wieder öffnen, sonst stockt die Aufnahme');
          if (await draw(x, v, ow, oh, !seen)) seen = true; const p = (v.currentTime - a) / dur; setProg(Math.max(0, Math.min(1, p)));
          if (v.currentTime >= b - 0.03 || v.ended) return ok(); next(loop);
        };
        v.onerror = () => no(new Error('Beim Abspielen ist ein Fehler aufgetreten.')); v.onended = () => ok(); next(loop);
      });
      v.pause(); if (await draw(x, v, ow, oh, !seen)) seen = true; await new Promise(r => setTimeout(r, 150)); rec.stop(); await stopped;
      if (!seen) throw new Error(BLANK);
      const blob = new Blob(chunks, {type: mime.mime.split(';')[0]}); if (!blob.size) throw new Error('Es wurde nichts aufgenommen.');
      save(blob, baseName(file.name) + '-' + (level === 'chat' ? 'chat' : level === 'best' ? 'neu' : 'klein') + '.' + mime.ext);
      say('Gespeichert: ' + fmtBytes(blob.size) + ' (vorher ' + fmtBytes(info.size) + ', ' + ow + ' × ' + oh + ', ' + mime.ext.toUpperCase() + '). Das Original bleibt unverändert.' + (mime.ext === 'webm' ? ' WebM läuft in Browsern und auf Android, nicht überall auf iPhones.' : ''), true);
    } catch (e) { try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (x) {} guard(e); }
    try { v.pause(); } catch (e) {} v.onended = null; v.onerror = null;
    if (g) { try { g.src.disconnect(); g.src.connect(g.ctx.destination); } catch (e) {} }
    v.muted = was.muted; v.volume = was.volume; v.controls = was.controls; end();
  }

  /* Nur den Ton als WAV */
  async function saveAudio() {
    if (busy || !info) return;
    if (info.size > 200 * 1024 * 1024) return say('Für den Ton aus so großen Videos reicht der Speicher oft nicht. Kürze das Video zuerst.');
    begin('Ton wird gelesen'); setProg(-1);
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) throw new Error('Dieser Browser kann den Ton nicht lesen.');
      const ctx = new AC(), ab = await file.arrayBuffer(); let buf;
      try { buf = await ctx.decodeAudioData(ab); } catch (e) { ctx.close(); throw new Error('Aus diesem Video konnte der Ton nicht gelesen werden. Vielleicht hat es keinen Ton.'); }
      const r = buf.sampleRate, s0 = Math.floor(a * r), s1 = Math.min(buf.length, Math.ceil(b * r)), chs = [];
      for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) chs.push(buf.getChannelData(c).slice(s0, s1)); ctx.close();
      if (!chs.length || chs[0].length < 10) throw new Error('Der gewählte Ausschnitt ist zu kurz.');
      const w = V.wav(chs, r); save(new Blob([w], {type: 'audio/wav'}), baseName(file.name) + '.wav'); say('Gespeichert: ' + fmtBytes(w.length) + ' als WAV. Das ist unkomprimiert und deshalb groß.', true);
    } catch (e) { guard(e); }
    end();
  }

  /* GIF aus dem gewählten Ausschnitt: Bild für Bild aus dem Vorschau-Video */
  async function saveGif() {
    if (busy || !info) return; const v = vref.current; if (!v) return; const len = Math.min(dur, MAXGIF);
    if (dur > MAXGIF) say('Das GIF zeigt nur die ersten ' + MAXGIF + ' Sekunden des Ausschnitts.', true);
    begin('Bilder werden gesammelt'); const ctl = v.controls;
    try {
      v.pause(); v.controls = false; if (v.readyState < 2) { v.preload = 'auto'; v.load(); await once(v, 'loadeddata'); }
      const w = Math.min(gw, info.w), h = Math.max(2, Math.round(w * info.h / info.w)), n = Math.max(1, Math.min(MAXFRAMES, Math.round(len * gfps)));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', {willReadFrequently: true}), frames = []; let seen = false;
      for (let i = 0; i < n; i++) {
        if (cancel.current) throw new Error('cancel'); await seekTo(v, Math.min(b - 0.01, a + i * len / n));
        let ok = await draw(x, v, w, h); for (let k = 0; !ok && k < 3 && !seen; k++) { await new Promise(r => setTimeout(r, 150)); ok = await draw(x, v, w, h); }
        if (ok) seen = true; frames.push({data: x.getImageData(0, 0, w, h).data, w, h}); setProg(0.9 * (i + 1) / n); if (i % 4 === 0) await tick();
        if (i === Math.min(n - 1, 5) && !seen) throw new Error(BLANK);
      }
      if (!seen) throw new Error(BLANK);
      setStep('GIF wird gebaut'); await tick(); const gf = V.gif(frames, 1000 * len / n, gcol); setProg(1);
      save(new Blob([gf], {type: 'image/gif'}), baseName(file.name) + '.gif'); say('Gespeichert: ' + fmtBytes(gf.length) + ' (' + w + ' × ' + h + ', ' + n + ' Bilder).' + (gf.length > 8 * 1024 * 1024 ? ' Das GIF ist groß. Nimm eine kleinere Breite oder weniger Bilder pro Sekunde.' : ''), true);
    } catch (e) { guard(e); }
    v.controls = ctl; end();
  }

  const fn = tab === 'sound' ? 'sound' : tab === 'gif' ? 'gif' : 'video';
  const main = {video: ['Video speichern', saveVideo, 'download'], sound: [audio === 'only' ? 'Ton speichern (WAV)' : 'Video speichern', audio === 'only' ? saveAudio : saveVideo, 'download'], gif: ['GIF erstellen', saveGif, 'sparkle']}[fn];
  const tabs = [{id: 'src', label: 'Video', icon: 'docimg'}, {id: 'trim', label: 'Kürzen', icon: 'ruler'}, {id: 'small', label: 'Klein', icon: 'sliders'}, {id: 'sound', label: 'Ton', icon: 'phone'}, {id: 'gif', label: 'GIF', icon: 'sparkle'}];
  const panels = {
    src: html`<div><button class="btn sm full" type="button" onClick=${() => fileRef.current.click()}><${Icon} n="docimg"/>Video wählen</button>
      <p class="hint">Am PC geht auch Ziehen auf die Seite. Videos bis 500 MB.</p>
      ${info && html`<ul class="facts"><li>Länge: ${V.fmtTime(info.dur)}</li><li>Größe: ${fmtBytes(info.size)}</li><li>Bild: ${info.w} × ${info.h}</li></ul>`}
      <p class="hint"><strong>Wichtig:</strong> Das Tool nimmt das Video im Browser neu auf. Das dauert so lange wie das Video selbst, und die Seite muss dabei offen und vorn bleiben. Der Bildschirm bleibt, wo der Browser es erlaubt, an.</p>
      <p class="safe"><${Icon} n="shield"/><span>Dein Video bleibt auf deinem Gerät. Es gibt keinen Server, der es sehen könnte.</span></p></div>`,
    trim: html`<div>${info ? html`<${Range} label=${'Start: ' + V.fmtTime(a)} v=${a} set=${setStart} min=${0} max=${info.dur} step=${0.1} show=${false}/>
      <${Range} label=${'Ende: ' + V.fmtTime(b)} v=${b} set=${setEnd} min=${0} max=${info.dur} step=${0.1} show=${false}/>
      <p class="sum">Ausschnitt: ${V.fmtTime(dur)} von ${V.fmtTime(info.dur)}</p>
      ${adv && html`<div class="g2"><${Text} label="Start genau" v=${V.fmtTime(a)} set=${timeInput(setStart, a, b)} autocomplete="off"/><${Text} label="Ende genau" v=${V.fmtTime(b)} set=${timeInput(setEnd, b, info.dur)} autocomplete="off"/></div>`}
      <button class="btn alt sm full" type="button" onClick=${() => { setA(0); setB(info.dur); seek(0); }}>Ganzes Video</button>` : html`<p class="hint">Wähle erst ein Video.</p>`}</div>`,
    small: html`<div><${Seg} label="Verwendung" v=${level} set=${setLevel} opts=${[['chat', 'Chat'], ['mail', 'Mail'], ['best', 'Beste']]}/>
      <p class="hint">${level === 'chat' ? 'Chat: kurze Kante 480 Pixel, sehr klein. Gut für WhatsApp und Messenger.' : level === 'mail' ? 'Mail: kurze Kante 720 Pixel, ein guter Mittelweg für E-Mail und Discord.' : 'Beste Qualität: Größe bleibt, höhere Datenrate. Die Datei wird nicht unbedingt kleiner.'}</p>
      ${info && html`<p class="sum">${ow} × ${oh} · etwa ${fmtBytes(est)}</p>`}
      ${adv && html`<${Text} label="Zielgröße in MB (leer = automatisch)" v=${target} set=${setTarget} inputmode="decimal" placeholder="zum Beispiel 16" autocomplete="off"/>
        <${Seg} label="Bilder pro Sekunde" v=${String(fps)} set=${v => setFps(+v)} opts=${[['15', '15'], ['24', '24'], ['30', '30'], ['60', '60']]}/>`}
      <p class="hint">Die Größe ist ein Richtwert, der Browser hält sie nicht genau ein.</p></div>`,
    sound: html`<div><${Seg} label="Ton" v=${audio} set=${setAudio} opts=${[['keep', 'Behalten'], ['mute', 'Entfernen'], ['only', 'Nur Ton']]}/>
      <p class="hint">${audio === 'keep' ? 'Das Video behält seinen Ton.' : audio === 'mute' ? 'Das Video wird ohne Ton gespeichert.' : 'Speichert nur den Ton des Ausschnitts als WAV-Datei. Sie ist unkomprimiert und deshalb groß.'}</p></div>`,
    gif: html`<div><${Seg} label="Breite" v=${String(gw)} set=${v => setGw(+v)} opts=${[['320', '320'], ['480', '480'], ['640', '640']]}/>
      <${Seg} label="Bilder pro Sekunde" v=${String(gfps)} set=${v => setGfps(+v)} opts=${[['6', '6'], ['10', '10'], ['15', '15']]}/>
      ${adv && html`<${Seg} label="Farben" v=${String(gcol)} set=${v => setGcol(+v)} opts=${[['32', '32'], ['64', '64'], ['128', '128'], ['256', '256']]}/>`}
      <p class="hint">Das GIF zeigt den Ausschnitt aus „Kürzen“, höchstens ${MAXGIF} Sekunden. Kurz und klein bleibt das GIF handlich.</p></div>`
  };
  const stage = html`<${Fragment}>
    ${msg.t && html`<p class="toast ${msg.ok ? 'ok' : ''}" role="status">${msg.t}</p>`}
    <div class="work vidwork">${!file
      ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="docimg"/><strong>Video wählen</strong><span>${dv('Tippen', 'Klicken')} oder hierher ziehen. Das Video bleibt auf deinem Gerät.</span></button>`
      : html`<video ref=${vref} key=${url} class="vidpv" src=${url} controls playsInline preload="metadata" onTimeUpdate=${e => setCur(e.target.currentTime)}/>`}</div>
    <div>
      <p class="vnote"><strong>In Arbeit:</strong> Auf dem Handy funktioniert das Video-Werkzeug noch nicht richtig.</p>
      ${prog >= 0 && html`<div class="prog"><i style=${'width:' + Math.round(prog * 100) + '%'}/></div><p class="sum">${step} · ${Math.round(prog * 100)} %</p>`}
      ${busy && prog < 0 && html`<p class="sum">${step} …</p>`}
      <div class="row2">
        <button class="ib" type="button" aria-label="Video wählen" disabled=${busy} onClick=${() => fileRef.current.click()}><${Icon} n="plus"/></button>
        ${busy ? html`<button class="btn alt" type="button" onClick=${() => { cancel.current = true; }}>Abbrechen</button>` : html`<button class="btn" type="button" disabled=${!info} onClick=${main[1]}><${Icon} n=${main[2]}/>${main[0]}</button>`}
      </div>
    </div>
    <input ref=${fileRef} class="sr" type="file" accept="video/*" tabindex="-1" onChange=${e => { const f = e.target.files; take(f); e.target.value = ''; }}/>
  <//>`;
  const bar = html`<button class="btn alt sm" type="button" aria-pressed=${adv} onClick=${() => setAdv(!adv)} style=${adv ? 'background:var(--moss-d);color:#fff' : ''}>Experte</button>`;
  return html`<${Shell} title="Video-Werkzeug" current="video-werkzeug.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${t => { setTab(t); say(''); }} dirty=${!!file}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
