/* Video-Werkzeug als App: Kürzen, verkleinern, Ton und GIF. Läuft über die Video-Funktionen des Browsers (Abspielen, Canvas, MediaRecorder), ohne Fremdprogramm. */
import {html, render, useState, useEffect, useRef, Shell, Icon, Seg, Range, Toggle, Text, useToast, register} from '../assets/app/app.js';
import {Fragment, fmtBytes, baseName, rd, wr, save} from './common.js';

const V = window.VID, MKEY = 'sw-video-mode', MAXBYTES = 500 * 1024 * 1024, MAXGIF = 15, MAXFRAMES = 200;
const tick = () => new Promise(r => setTimeout(r, 0));
const once = (el, ev) => new Promise(r => el.addEventListener(ev, r, {once: true}));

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
  const vref = useRef(), fileRef = useRef(), cancel = useRef(false), lock = useRef(null);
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

  /* Video neu aufnehmen: Bild über ein Canvas, Ton über Web Audio. Läuft in Echtzeit. */
  async function saveVideo() {
    if (busy || !info) return; if (!mime) return say('Dieser Browser kann keine Videos neu speichern. Probiere Chrome, Edge oder Firefox.');
    if (dur < 0.2) return say('Der gewählte Ausschnitt ist zu kurz.');
    begin('Aufnahme läuft, Seite offen lassen'); let ctx, rec;
    const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto';
    try {
      await once(v, 'loadeddata'); const cv = document.createElement('canvas'); cv.width = ow; cv.height = oh; const x = cv.getContext('2d');
      const stream = cv.captureStream(adv ? fps : 30); let dest = null;
      if (audio !== 'mute') { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ctx = new AC(); const srcN = ctx.createMediaElementSource(v); dest = ctx.createMediaStreamDestination(); srcN.connect(dest); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t)); } }
      const chunks = []; rec = new MediaRecorder(stream, {mimeType: mime.mime, videoBitsPerSecond: bps, audioBitsPerSecond: 96e3}); rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise(r => { rec.onstop = r; });
      v.currentTime = a; await once(v, 'seeked'); x.drawImage(v, 0, 0, ow, oh); rec.start(500); if (ctx && ctx.state === 'suspended') await ctx.resume(); await v.play();
      await new Promise((ok, no) => {
        const loop = () => {
          if (cancel.current) return no(new Error('cancel')); if (document.hidden) setStep('Seite wieder öffnen, sonst stockt die Aufnahme');
          x.drawImage(v, 0, 0, ow, oh); const p = (v.currentTime - a) / dur; setProg(Math.max(0, Math.min(1, p)));
          if (v.currentTime >= b - 0.03 || v.ended) return ok(); requestAnimationFrame(loop);
        }; v.onerror = () => no(new Error('Beim Abspielen ist ein Fehler aufgetreten.')); loop();
      });
      v.pause(); x.drawImage(v, 0, 0, ow, oh); await new Promise(r => setTimeout(r, 150)); rec.stop(); await stopped;
      const blob = new Blob(chunks, {type: mime.mime.split(';')[0]}); if (!blob.size) throw new Error('Es wurde nichts aufgenommen.');
      save(blob, baseName(file.name) + '-' + (level === 'chat' ? 'chat' : level === 'best' ? 'neu' : 'klein') + '.' + mime.ext);
      say('Gespeichert: ' + fmtBytes(blob.size) + ' (vorher ' + fmtBytes(info.size) + ', ' + ow + ' × ' + oh + ', ' + mime.ext.toUpperCase() + '). Das Original bleibt unverändert.' + (mime.ext === 'webm' ? ' WebM läuft in Browsern und auf Android, nicht überall auf iPhones.' : ''), true);
    } catch (e) { try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (x) {} guard(e); }
    try { v.pause(); } catch (e) {} if (ctx) try { ctx.close(); } catch (e) {} end();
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

  /* GIF aus dem gewählten Ausschnitt */
  async function saveGif() {
    if (busy || !info) return; const len = Math.min(dur, MAXGIF);
    if (dur > MAXGIF) say('Das GIF zeigt nur die ersten ' + MAXGIF + ' Sekunden des Ausschnitts.', true);
    begin('Bilder werden gesammelt'); const v = document.createElement('video'); v.src = url; v.muted = true; v.preload = 'auto';
    try {
      await once(v, 'loadeddata'); const w = Math.min(gw, info.w), h = Math.max(2, Math.round(w * info.h / info.w)), n = Math.max(1, Math.min(MAXFRAMES, Math.round(len * gfps)));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', {willReadFrequently: true}), frames = [];
      for (let i = 0; i < n; i++) {
        if (cancel.current) throw new Error('cancel'); v.currentTime = Math.min(b - 0.01, a + i * len / n); await once(v, 'seeked'); x.drawImage(v, 0, 0, w, h);
        frames.push({data: x.getImageData(0, 0, w, h).data, w, h}); setProg(0.9 * (i + 1) / n); if (i % 4 === 0) await tick();
      }
      setStep('GIF wird gebaut'); await tick(); const g = V.gif(frames, 1000 * len / n, gcol); setProg(1);
      save(new Blob([g], {type: 'image/gif'}), baseName(file.name) + '.gif'); say('Gespeichert: ' + fmtBytes(g.length) + ' (' + w + ' × ' + h + ', ' + n + ' Bilder).' + (g.length > 8 * 1024 * 1024 ? ' Das GIF ist groß. Nimm eine kleinere Breite oder weniger Bilder pro Sekunde.' : ''), true);
    } catch (e) { guard(e); }
    end();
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
      ? html`<button type="button" class="empty ${over ? 'over' : ''}" onClick=${() => fileRef.current.click()}><${Icon} n="docimg"/><strong>Video wählen</strong><span>Tippen oder hierher ziehen. Das Video bleibt auf deinem Gerät.</span></button>`
      : html`<video ref=${vref} class="vidpv" src=${url} controls playsInline preload="metadata" onTimeUpdate=${e => setCur(e.target.currentTime)}/>`}</div>
    <div>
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
  return html`<${Shell} title="Video-Werkzeug" current="video-werkzeug.html" bar=${bar} stage=${stage} tabs=${tabs} panels=${panels} tab=${tab} setTab=${t => { setTab(t); say(''); }}/>`;
}
render(html`<${App}/>`, document.getElementById('app'));
register('../sw.js');
