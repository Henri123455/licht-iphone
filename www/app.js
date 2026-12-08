'use strict';
// Licht — eigen app voor de Quantum Lamp driehoeken (ELK / Magic-Lantern controller)
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEMO = new URLSearchParams(location.search).has('demo');

// ---------- opslag ----------
const DEF = { variant: '', color: [53, 224, 200], bright: 100, cct: 50, speed: 60, sens: 55, favs: [], lampNames: {}, music: 'kleur', lastName: '', lastId: '', spClient: '', spAuto: true, modes: [], fxCat: 'Basic', micLamp: false, micLampSens: 60 };
const S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('licht') || '{}'));
const save = () => localStorage.setItem('licht', JSON.stringify(S));

// ---------- controller-varianten ----------
const E = 0xef;
const VARIANTS = {
  melk: { label: 'MELK (Magic-Lantern)', melk: true,
    init: () => { const d = new Date(); return [[0x7e, 7, 0x83, d.getHours(), d.getMinutes(), d.getSeconds(), d.getDay() || 7, 0xff, E]]; },
    on: () => [0x7e, 4, 4, 1, 0, 1, 0xff, 0, E], off: () => [0x7e, 4, 4, 0, 0, 0, 0xff, 0, E],
    color: (r, g, b) => [0x7e, 0, 5, 3, r, g, b, 0, E], bright: v => [0x7e, 4, 1, v, 0xff, 0, 0xff, 0, E],
    effect: n => [0x7e, 5, 3, n, 6, 0xff, 0xff, 0, E], scene: n => [0x7e, 5, 0x31, n, 7, 0xff, 0xff, 1, E],
    speed: v => [0x7e, 4, 2, v, 0xff, 0xff, 0xff, 0, E], cct: (w, c) => [0x7e, 6, 5, 2, w, c, 0xff, 8, E],
    mic: on => [0x7e, 4, 7, on ? 1 : 0, 0xff, 0xff, 0xff, 0, E], micSens: v => [0x7e, 4, 6, v, 0xff, 0xff, 0xff, 0, E] },
  melk2: { label: 'MELK (variant 2)', melk: true,
    init: () => { const d = new Date(); return [[0x7e, 7, 0x83, d.getHours(), d.getMinutes(), d.getSeconds(), d.getDay() || 7, 0xff, E]]; },
    on: () => [0x7e, 4, 4, 1, 0, 1, 0xff, 0, E], off: () => [0x7e, 4, 4, 0, 0, 0, 0xff, 0, E],
    color: (r, g, b) => [0x7e, 7, 5, 3, r, g, b, 0x10, E], bright: v => [0x7e, 4, 1, v, 1, 0xff, 0xff, 0, E],
    effect: n => [0x7e, 5, 3, n, 6, 0xff, 0xff, 0, E], scene: n => [0x7e, 5, 0x31, n, 7, 0xff, 0xff, 1, E],
    speed: v => [0x7e, 4, 2, v, 0xff, 0xff, 0xff, 0, E], cct: (w, c) => [0x7e, 6, 5, 2, w, c, 0xff, 8, E],
    mic: on => [0x7e, 4, 7, on ? 1 : 0, 0xff, 0xff, 0xff, 0, E], micSens: v => [0x7e, 4, 6, v, 0xff, 0xff, 0xff, 0, E] },
  bledom: { label: 'ELK-BLEDOM (klassiek)',
    on: () => [0x7e, 0, 4, 0xf0, 0, 1, 0xff, 0, E], off: () => [0x7e, 0, 4, 0, 0, 0, 0xff, 0, E],
    color: (r, g, b) => [0x7e, 0, 5, 3, r, g, b, 0, E], bright: v => [0x7e, 0, 1, v, 0, 0, 0, 0, E],
    effect: n => [0x7e, 0, 3, n, 3, 0, 0, 0, E], speed: v => [0x7e, 0, 2, v, 0, 0, 0, 0, E],
    cct: (w, c) => [0x7e, 0, 5, 2, w, c, 0, 0, E] },
  bledob: { label: 'ELK-BLEDOB',
    on: () => [0x7e, 7, 4, 0xff, 0, 1, 2, 1, E], off: () => [0x7e, 7, 4, 0, 0, 0, 2, 1, E],
    color: (r, g, b) => [0x7e, 7, 5, 3, r, g, b, 0x10, E], bright: v => [0x7e, 4, 1, v, 1, 0xff, 2, 1, E],
    effect: n => [0x7e, 7, 3, n, 3, 0xff, 0xff, 0, E], speed: v => [0x7e, 7, 2, v, 0xff, 0xff, 0xff, 0, E],
    cct: (w, c) => [0x7e, 7, 5, 2, w, c, 0xff, 0x10, E] },
  ledble: { label: 'LEDBLE',
    on: () => [0x7e, 0, 4, 1, 0, 0, 0, 0, E], off: () => [0x7e, 0, 4, 0, 0, 0, 0xff, 0, E],
    color: (r, g, b) => [0x7e, 0, 5, 3, r, g, b, 0, E], bright: v => [0x7e, 0, 1, v, 0, 0, 0, 0, E],
    effect: n => [0x7e, 0, 3, n, 3, 0, 0, 0, E], speed: v => [0x7e, 0, 2, v, 0, 0, 0, 0, E],
    cct: (w, c) => [0x7e, 0, 5, 2, w, c, 0, 0, E] },
  bledob0a: { label: 'ELK-BLEDOB (alt.)',
    on: () => [0x7e, 7, 4, 0xff, 0, 1, 2, 1, E], off: () => [0x7e, 7, 4, 0, 0, 0, 2, 1, E],
    color: (r, g, b) => [0x7e, 7, 5, 3, r, g, b, 0x0a, E], bright: v => [0x7e, 4, 1, v, 1, 0xff, 2, 1, E],
    effect: n => [0x7e, 7, 3, n, 3, 0xff, 0xff, 0, E], speed: v => [0x7e, 7, 2, v, 0xff, 0xff, 0xff, 0, E],
    cct: (w, c) => [0x7e, 7, 5, 2, w, c, 0xff, 0x0a, E] },
};
const V = () => VARIANTS[S.variant] || VARIANTS.melk;
function guessOrder(name = '') {
  const n = name.toUpperCase(), all = Object.keys(VARIANTS);
  const first = n.startsWith('LEDBLE') ? 'ledble' : n.includes('BLEDOB') ? 'bledob' : n.startsWith('ELK') ? 'bledom' : 'melk';
  return [first, ...all.filter(k => k !== first)];
}

// ---------- logboek ----------
const logLines = [];
function log(...a) {
  const line = new Date().toLocaleTimeString() + ' ' + a.join(' ');
  logLines.push(line); if (logLines.length > 200) logLines.shift();
  const el = $('#log'); if (el.style.display === 'block') { el.textContent = logLines.join('\n'); el.scrollTop = 1e9; }
}
const hex = b => b.map(x => x.toString(16).padStart(2, '0')).join(' ');

// ---------- Bluetooth ----------
const BLE = { device: null, char: null, noResp: false, connected: false };
const SVC = [0xfff0, 0xffe0, 0xffd0, 0xffd5];
const WRITE_CHARS = [0xfff3, 0xffe1, 0xffd9, 0xfff1];

async function connect(all = false) {
  if (DEMO) return demoConnect();
  if (NATIVE) return nativeConnect();
  if (!navigator.bluetooth) return showNoBle();
  try {
    setStatus('busy', 'Zoeken…', 'Kies je lamp in het lijstje');
    const opts = all ? { acceptAllDevices: true, optionalServices: SVC }
      : { filters: [{ namePrefix: 'ELK' }, { namePrefix: 'MELK' }, { namePrefix: 'LEDBLE' }, { namePrefix: 'LED' }, { namePrefix: 'XROCKER' }, { namePrefix: 'BJ_' }, { services: [0xfff0] }, { services: [0xffe0] }], optionalServices: SVC };
    const dev = await navigator.bluetooth.requestDevice(opts);
    await attach(dev);
  } catch (e) {
    log('connect fout', e.name, e.message);
    if (e.name === 'NotFoundError' && !all) { setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); askAll(); }
    else setStatus('off', 'Niet verbonden', e.name === 'NotFoundError' ? 'Geannuleerd' : 'Fout: ' + e.message);
  }
}

async function attach(dev) {
  BLE.device = dev;
  dev.removeEventListener('gattserverdisconnected', onDisc);
  dev.addEventListener('gattserverdisconnected', onDisc);
  setStatus('busy', dev.name || 'Lamp', 'Verbinden…');
  const server = await dev.gatt.connect();
  let ch = null;
  for (const s of SVC) {
    try {
      const svc = await server.getPrimaryService(s);
      for (const c of WRITE_CHARS) { try { ch = await svc.getCharacteristic(c); break; } catch {} }
      if (!ch) { const cs = await svc.getCharacteristics(); ch = cs.find(c => c.properties.write || c.properties.writeWithoutResponse) || null; }
      if (ch) break;
    } catch {}
  }
  if (!ch) throw new Error('Geen schrijfbaar kenmerk gevonden');
  BLE.char = ch; BLE.noResp = !!ch.properties.writeWithoutResponse && !ch.properties.write;
  await afterConnect(dev.name || '', ch.uuid, ch.properties);
}

async function afterConnect(name, uuid, props) {
  BLE.connected = true;
  S.lastName = name; save();
  log('verbonden', name, 'char', uuid, props.writeWithoutResponse ? 'wwr' : '', props.write ? 'w' : '');
  $('#techInfo').innerHTML = `Naam: <b>${esc(name || '?')}</b><br>Kenmerk: ${uuid.slice(4, 8)}<br>Type: ${V().label}`;
  setStatus('on', name || 'Lamp', 'Verbonden');
  if (!S.variant) await detectVariant(name);
  else { await initVariant(); applyAll(); }
}

// ---------- Bluetooth in de echte iPhone-app (Capacitor) ----------
const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
let NBp = null;
const NB = () => NBp || (NBp = window.Capacitor?.Plugins?.BluetoothLe || window.capacitorExports.registerPlugin('BluetoothLe'));
const full = n => '0000' + n.toString(16).padStart(4, '0') + '-0000-1000-8000-00805f9b34fb';
const KNOWN = /^(ELK|MELK|LEDBLE|LED|XROCKER|BJ_)/i;
let nbReady = false, discHandle = null;
async function nbInit() {
  if (nbReady) return true;
  try { await NB().initialize(); nbReady = true; return true; }
  catch (e) { log('ble init', e.message); toast('Zet Bluetooth aan en geef de app toestemming'); return false; }
}
async function nativeConnect() {
  if (!await nbInit()) return;
  setStatus('busy', 'Zoeken…', 'Kies je lamp in het lijstje');
  const found = new Map(); let showAll = false, done = false;
  const sub = await NB().addListener('onScanResult', r => {
    const d = r.device || {}; const name = d.name || r.localName || '';
    found.set(d.deviceId, { id: d.deviceId, name, rssi: r.rssi || -100 }); draw();
  });
  try { await NB().requestLEScan({ allowDuplicates: false }); } catch (e) { log('scan', e.message); }
  const finish = async pick => {
    if (done) return; done = true;
    try { await NB().stopLEScan(); } catch {}
    sub.remove(); $('#modal').classList.remove('show');
    if (!pick) return setStatus('off', 'Niet verbonden', 'Tik op Verbinden');
    try { await nativeAttach(pick.id, pick.name); }
    catch (e) { log('connect fout', e.message); setStatus('off', 'Niet verbonden', 'Verbinden mislukt, probeer opnieuw'); }
  };
  function draw() {
    if (done) return;
    const list = [...found.values()].filter(d => showAll || KNOWN.test(d.name))
      .sort((a, b) => (KNOWN.test(b.name) - KNOWN.test(a.name)) || b.rssi - a.rssi);
    $('#sheet').innerHTML = `<h2>Kies je lamp</h2><p>${list.length ? 'Tik op je lamp.' : 'Zoeken… Zorg dat de lamp aan staat en Magic-Lantern dicht is.'}</p>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:45vh;overflow:auto;margin-bottom:12px">${list.map(d =>
        `<button class="eff" data-id="${esc(d.id)}"><i>💡</i><span>${esc(d.name || 'Onbekend apparaat')}</span><small style="color:var(--dim)">${d.rssi > -60 ? 'dichtbij' : d.rssi > -80 ? 'in de buurt' : 'ver'}</small></button>`).join('')}</div>
      <div class="btns"><button class="big sec" id="scAll">${showAll ? 'Alleen lampen' : 'Alles tonen'}</button><button class="big sec" id="scStop">Annuleer</button></div>`;
    $$('#sheet [data-id]').forEach(b => b.onclick = () => finish(found.get(b.dataset.id)));
    $('#scAll').onclick = () => { showAll = !showAll; draw(); };
    $('#scStop').onclick = () => finish(null);
  }
  draw(); $('#modal').classList.add('show');
  setTimeout(() => { if (!done) { NB().stopLEScan().catch(() => {}); } }, 30000);
}
async function nativeAttach(id, name) {
  setStatus('busy', name || 'Lamp', 'Verbinden…');
  if (discHandle) { discHandle.remove(); discHandle = null; }
  discHandle = await NB().addListener('disconnected|' + id, () => onDisc());
  await NB().connect({ deviceId: id, timeout: 12000 });
  const { services } = await NB().getServices({ deviceId: id });
  let svc = null, ch = null;
  for (const s of SVC) {
    svc = services.find(x => x.uuid.toLowerCase() === full(s)); if (!svc) continue;
    for (const c of WRITE_CHARS) { ch = svc.characteristics.find(x => x.uuid.toLowerCase() === full(c)); if (ch) break; }
    if (!ch) ch = svc.characteristics.find(x => x.properties.write || x.properties.writeWithoutResponse);
    if (ch) break;
  }
  if (!ch) { for (const s of services) { ch = s.characteristics.find(x => x.properties.write || x.properties.writeWithoutResponse); if (ch) { svc = s; break; } } }
  if (!ch) throw new Error('Geen schrijfbaar kenmerk gevonden');
  BLE.native = { id, name, service: svc.uuid, char: ch.uuid, noResp: !!ch.properties.writeWithoutResponse };
  S.lastId = id; save();
  await afterConnect(name, ch.uuid.toLowerCase(), ch.properties);
}
async function nativeAutoConnect() {
  if (!S.lastId || !await nbInit()) return;
  try { await nativeAttach(S.lastId, S.lastName); }
  catch (e) { log('auto', e.message); setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); }
}

let reconTry = 0;
async function onDisc() {
  BLE.connected = false; log('verbinding weg');
  setStatus('busy', S.lastName || 'Lamp', 'Verbinding weg, opnieuw…');
  for (reconTry = 0; reconTry < 4; reconTry++) {
    await sleep(1200 + reconTry * 1500);
    try { if (NATIVE) await nativeAttach(BLE.native.id, BLE.native.name); else await attach(BLE.device); return; } catch (e) { log('reconnect', e.message); }
  }
  setStatus('off', 'Niet verbonden', 'Tik op Verbinden');
}

// schrijfwachtrij: commando's na elkaar, kleuren samengevoegd (alleen de nieuwste)
const queue = []; const latest = new Map(); let pumping = false;
function send(bytes) { queue.push(bytes); pump(); }
function sendLatest(key, bytes) { latest.set(key, bytes); pump(); }
async function pump() {
  if (pumping) return; pumping = true;
  while (queue.length || latest.size) {
    let b;
    if (queue.length) b = queue.shift();
    else { const [k, v] = latest.entries().next().value; latest.delete(k); b = v; }
    await write(b);
    await sleep(DEMO ? 15 : 28);
  }
  pumping = false;
}
async function write(bytes) {
  log('→', hex(bytes));
  if (DEMO || !BLE.connected) return;
  if (NATIVE) {
    const n = BLE.native; if (!n) return;
    const a = { deviceId: n.id, service: n.service, characteristic: n.char, value: hex(bytes) };
    try { n.noResp ? await NB().writeWithoutResponse(a) : await NB().write(a); }
    catch (e) { log('schrijffout', e.message); try { await NB().write(a); } catch {} }
    return;
  }
  if (!BLE.char) return;
  const data = new Uint8Array(bytes);
  try {
    if (BLE.noResp || (BLE.char.properties.writeWithoutResponse && BLE.char.writeValueWithoutResponse)) await BLE.char.writeValueWithoutResponse(data);
    else await BLE.char.writeValue(data);
  } catch (e) {
    log('schrijffout', e.message);
    try { await BLE.char.writeValue(data); } catch {}
  }
}
async function initVariant() { const ini = typeof V().init === 'function' ? V().init() : (V().init || []); for (const b of ini) send(b); await sleep(80); }

// ---------- type herkennen ----------
async function detectVariant(name) {
  const order = guessOrder(name);
  for (let i = 0; i < order.length; i++) {
    S.variant = order[i]; save(); fillVariantSelect();
    await initVariant();
    send(V().on()); send(V().bright(100)); send(V().color(255, 0, 0));
    await sleep(500);
    const ans = await ask('Wordt de lamp rood?', `Test ${i + 1} van ${order.length} (${V().label})`, ['Ja, rood!', 'Nee']);
    if (ans === 0) { toast('Top! Je lamp werkt nu met de app.'); S.color = [255, 0, 0]; save(); applyAll(); renderFx(); renderLampMic(); return true; }
  }
  S.variant = order[0]; save(); fillVariantSelect();
  await ask('Geen van de types werkte', 'Stuur Claude het logboek (Meer → Logboek tonen). Dan zoek ik het verder uit.', ['Oké']);
  return false;
}

// ---------- status / UI-hulp ----------
function setStatus(state, name, sub) {
  $('#dot').className = 'dot' + (state === 'on' ? ' on' : state === 'busy' ? ' busy' : '');
  $('#stName').textContent = name; $('#stSub').textContent = sub;
  $('#btnConnect').style.display = state === 'on' ? 'none' : '';
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2400); }
function ask(title, text, buttons) {
  return new Promise(res => {
    $('#sheet').innerHTML = `<h2>${esc(title)}</h2><p>${text}</p><div class="btns">${buttons.map((b, i) => `<button class="big ${i ? 'sec' : ''}" data-i="${i}">${esc(b)}</button>`).join('')}</div>`;
    $('#modal').classList.add('show');
    $$('#sheet [data-i]').forEach(b => b.onclick = () => { $('#modal').classList.remove('show'); res(+b.dataset.i); });
  });
}
async function askAll() {
  const a = await ask('Lamp niet gezien?', 'Zorg dat de lamp aan staat en Magic-Lantern helemaal dicht is. Je kunt ook alle Bluetooth-apparaten laten zien.', ['Alle apparaten tonen', 'Annuleer']);
  if (a === 0) connect(true);
}
function showNoBle() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  ask('Bluetooth werkt niet in deze browser',
    ios ? 'Op iPhone kan Safari geen Bluetooth. Installeer de gratis app <b>Bluefy</b> en open deze pagina daarin.' : 'Open deze pagina in <b>Chrome</b>.',
    ios ? ['Bluefy downloaden', 'Bekijk zonder lamp'] : ['Bekijk zonder lamp'])
    .then(i => {
      if (ios && i === 0) location.href = 'https://apps.apple.com/app/bluefy-web-ble-browser/id1492822055';
      else location.search = '?demo';
    });
}
function demoConnect() { BLE.connected = true; S.variant = S.variant || 'melk'; setStatus('on', 'Demo-lamp', 'Demo, geen echte lamp'); $('#techInfo').innerHTML = 'Demo-modus: commando\'s komen alleen in het logboek.'; fillVariantSelect(); applyAll(); }

// ---------- uitvoer: kleur/helderheid ----------
let power = true, out = [...S.color];
function outColor(rgb, key = 'color') {
  out = rgb.map(v => clamp(Math.round(v), 0, 255));
  sendLatest(key, V().color(...out));
  drawPreview();
}
function setPower(on) {
  power = on; $('#btnPower').classList.toggle('on', on);
  if (!on) stopAll();
  send(on ? V().on() : V().off());
  drawPreview();
}
function applyAll() {
  send(V().on()); power = true; $('#btnPower').classList.add('on');
  send(V().bright(S.bright));
  outColor(S.color);
}

// ---------- V-vorm preview (12 driehoeken) ----------
const TRI = (() => { // jouw vorm: 12 driehoeken (foto 8 dec)
  const H = 0.866, U = 72, raw = [];
  const dn = (x, y) => [[x, y], [x + 1, y], [x + 0.5, y + H]], up = (x, y) => [[x, y + H], [x + 1, y + H], [x + 0.5, y]];
  raw.push(dn(-0.5, 0), up(0, 0), up(3, 0), dn(3.5, 0));                  // boven: links 2, rechts 2
  for (let i = 0; i < 7; i++) raw.push(i % 2 ? up(i / 2, H) : dn(i / 2, H)); // midden: 7
  raw.push(dn(1.5, 2 * H));                                               // onder: 1
  return raw.map(t => { const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
    return t.map(([x, y]) => [20 + (cx + (x - cx) * 0.9 + 0.5) * U, 8 + (cy + (y - cy) * 0.9) * U]); });
})();
function drawPreview() {
  const svg = $('#preview');
  if (!svg.firstChild) {
    svg.innerHTML = `<defs><filter id="gl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter></defs><g id="glow" filter="url(#gl)" opacity=".75"></g><g id="tris"></g>`;
    const mk = () => TRI.map(p => `<polygon points="${p.map(q => q.join(',')).join(' ')}" />`).join('');
    $('#glow').innerHTML = mk(); $('#tris').innerHTML = mk();
  }
  const k = power ? S.bright / 100 : 0;
  const c = out.map(v => Math.round(v * (0.15 + 0.85 * k)));
  const col = power ? `rgb(${c})` : '#1a2234';
  $$('#tris polygon').forEach(p => { p.setAttribute('fill', col); p.setAttribute('stroke', '#0b1220'); p.setAttribute('stroke-width', '3'); });
  $$('#glow polygon').forEach(p => p.setAttribute('fill', power ? col : 'transparent'));
  document.documentElement.style.setProperty('--glow', `rgb(${out})`);
}
function setLabel(t) { $('#prevLbl').textContent = t || ''; }

// ---------- kleurenwiel ----------
const wheel = $('#wheel'), wctx = wheel.getContext('2d');
function drawWheel() {
  const W = wheel.width, R = W / 2, img = wctx.createImageData(W, W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = x - R, dy = y - R, d = Math.hypot(dx, dy); const i = (y * W + x) * 4;
    if (d > R) { img.data[i + 3] = 0; continue; }
    const [r, g, b] = hsv((Math.atan2(dy, dx) / Math.PI / 2 + 1) % 1, Math.min(1, d / R), 1);
    img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = d > R - 1.5 ? 255 * (R - d) / 1.5 : 255;
  }
  wctx.putImageData(img, 0, 0);
  wheelBase = wctx.getImageData(0, 0, W, W);
  drawMarker();
}
let wheelBase, marker = null;
function drawMarker() {
  if (!wheelBase) return; wctx.putImageData(wheelBase, 0, 0);
  if (!marker) return; const [x, y] = marker;
  wctx.lineWidth = 6; wctx.strokeStyle = '#fff'; wctx.beginPath(); wctx.arc(x, y, 20, 0, 7); wctx.stroke();
  wctx.lineWidth = 2; wctx.strokeStyle = '#0008'; wctx.beginPath(); wctx.arc(x, y, 24, 0, 7); wctx.stroke();
}
function markerFromColor([r, g, b]) {
  const [h, s] = rgb2hsv(r, g, b), R = wheel.width / 2;
  marker = [R + Math.cos(h * Math.PI * 2) * s * R, R + Math.sin(h * Math.PI * 2) * s * R]; drawMarker();
}
function pickWheel(e) {
  const r = wheel.getBoundingClientRect(), W = wheel.width, R = W / 2;
  let x = (e.clientX - r.left) / r.width * W - R, y = (e.clientY - r.top) / r.height * W - R;
  const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; }
  marker = [x + R, y + R]; drawMarker();
  const c = hsv((Math.atan2(y, x) / Math.PI / 2 + 1) % 1, Math.min(1, Math.hypot(x, y) / R), 1);
  pickColor(c, false);
}
function pickColor(c, moveMarker = true) {
  stopAll(); if (!power) { power = true; $('#btnPower').classList.add('on'); send(V().on()); }
  S.color = c; save(); outColor(c); if (moveMarker) markerFromColor(c); renderSwatches(); setLabel('');
}
let dragging = false;
wheel.addEventListener('pointerdown', e => { dragging = true; wheel.setPointerCapture(e.pointerId); pickWheel(e); });
wheel.addEventListener('pointermove', e => dragging && pickWheel(e));
wheel.addEventListener('pointerup', () => dragging = false);

// ---------- kleurfuncties ----------
function hsv(h, s, v) {
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6];
  return [r * 255, g * 255, b * 255].map(Math.round);
}
function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [((h / 6) + 1) % 1, mx ? d / mx : 0, mx];
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- kleurvakjes ----------
const BASE = [[255, 0, 0], [255, 90, 0], [255, 200, 0], [0, 255, 60], [0, 230, 255], [0, 60, 255], [140, 0, 255], [255, 0, 170], [255, 255, 255], [255, 170, 80]];
function renderSwatches() {
  const el = $('#swatches'); el.innerHTML = '';
  const same = c => c.every((v, i) => Math.abs(v - S.color[i]) < 3);
  [...BASE, ...S.favs].forEach((c, i) => {
    const b = document.createElement('button'); b.style.background = `rgb(${c})`; if (same(c)) b.className = 'sel';
    b.onclick = () => pickColor(c);
    if (i >= BASE.length) { let t; b.onpointerdown = () => t = setTimeout(() => { S.favs.splice(i - BASE.length, 1); save(); renderSwatches(); toast('Kleur gewist'); }, 650); b.onpointerup = b.onpointerleave = () => clearTimeout(t); }
    el.appendChild(b);
  });
  const add = document.createElement('button'); add.className = 'add'; add.textContent = '+';
  add.onclick = () => { S.favs.push([...S.color]); save(); renderSwatches(); toast('Kleur bewaard'); };
  el.appendChild(add);
}

// ---------- sliders ----------
function slider(id, key, fmt, onInput) {
  const el = $('#' + id), v = $('#' + id + 'V');
  el.value = S[key]; if (v) v.textContent = fmt(S[key]);
  el.addEventListener('input', () => { S[key] = +el.value; if (v) v.textContent = fmt(S[key]); onInput(S[key]); save(); });
}
slider('bright', 'bright', v => v + '%', v => { sendLatest('bright', V().bright(v)); drawPreview(); });
slider('cct', 'cct', v => v < 40 ? 'warm' : v > 60 ? 'koud' : 'neutraal', v => {
  stopAll(); const w = Math.round(100 - v), c = Math.round(v);
  sendLatest('cct', V().cct(w, c));
  out = mix([255, 170, 90], [200, 225, 255], v / 100).map(Math.round); drawPreview(); setLabel('Wit');
});
slider('speed', 'speed', v => v + '%', v => { sendLatest('speed', V().speed(v)); });
slider('sens', 'sens', v => v + '%', () => {});

// ---------- effecten vanaf telefoon ----------
const P = t => (Math.sin(t) + 1) / 2;
const APP_FX = [
  { id: 'regenboog', i: '🌈', n: 'Regenboog', f: t => hsv((t * 0.05) % 1, 1, 1) },
  { id: 'ademen', i: '🫁', n: 'Ademen', f: t => S.color.map(v => v * (0.08 + 0.92 * P(t * 0.6))) },
  { id: 'vuur', i: '🔥', n: 'Vuur', f: t => { const k = 0.55 + 0.45 * Math.random(); return [255 * k, 70 * k * Math.random() + 20 * k, 0]; }, rate: 90 },
  { id: 'oceaan', i: '🌊', n: 'Oceaan', f: t => mix([0, 40, 255], [0, 230, 200], P(t * 0.4)) },
  { id: 'zonsop', i: '🌅', n: 'Zonsopkomst', f: t => { const k = (t * 0.02) % 1; return k < .5 ? mix([40, 0, 60], [255, 60, 0], k * 2) : mix([255, 60, 0], [255, 210, 120], (k - .5) * 2); } },
  { id: 'politie', i: '🚨', n: 'Politie', f: t => (Math.floor(t * 1.5) % 2 ? [255, 0, 0] : [0, 0, 255]) },
  { id: 'strobo', i: '⚡', n: 'Stroboscoop', f: t => (Math.floor(t * 3) % 2 ? S.color : [0, 0, 0]), rate: 40 },
  { id: 'disco', i: '🪩', n: 'Disco', f: t => hsv((Math.floor(t * 1.2) * 0.37) % 1, 1, 1) },
  { id: 'kerst', i: '🎄', n: 'Kerst', f: t => mix([255, 0, 0], [0, 255, 40], P(t * 0.8)) },
  { id: 'party', i: '🎉', n: 'Party', f: t => hsv((Math.floor(t * 2) * 0.618) % 1, 1, 1) },
  { id: 'kaars', i: '🕯️', n: 'Kaars', f: () => { const k = 0.75 + 0.25 * Math.random(); return [255 * k, 120 * k, 20 * k]; }, rate: 120 },
  { id: 'liefde', i: '💗', n: 'Valentijn', f: t => mix([255, 0, 60], [255, 120, 200], P(t * 0.9)) },
];
let fxTimer = null, fxActive = null;
function startAppFx(fx) {
  stopAll(); fxActive = fx.id; if (!power) setPower(true);
  const t0 = performance.now();
  const tick = () => {
    const t = (performance.now() - t0) / 1000 * (0.25 + S.speed / 25);
    outColor(fx.f(t));
    fxTimer = setTimeout(tick, fx.rate || 66);
  };
  tick(); renderFx(); setLabel(fx.n + ' (vanaf telefoon)');
}
function stopAppFx() { clearTimeout(fxTimer); fxTimer = null; fxActive = null; }

// ---------- effecten in de lamp ----------
// ---------- effecten in de lamp ----------
const CAT_NL = { Basic: 'Basis', Curtain: 'Gordijn', Trans: 'Overgang', Water: 'Water', Flow: 'Stroom', Tail: 'Staart', Run: 'Rennen', RunBack: 'Terug', Scenes: 'Scènes' };
const ELK_FX = [
  [0x87, 'Spring RGB'], [0x88, 'Spring 7 kleuren'], [0x89, 'Vloei RGB'], [0x8a, 'Vloei 7 kleuren'], [0x95, 'Knipper 7 kleuren'],
  [0x8b, 'Vloei rood'], [0x8c, 'Vloei groen'], [0x8d, 'Vloei blauw'], [0x8e, 'Vloei geel'], [0x8f, 'Vloei cyaan'], [0x90, 'Vloei paars'], [0x91, 'Vloei wit'],
  [0x92, 'Rood-groen'], [0x93, 'Rood-blauw'], [0x94, 'Groen-blauw'], [0x96, 'Knipper rood'], [0x97, 'Knipper groen'], [0x98, 'Knipper blauw'],
  [0x99, 'Knipper geel'], [0x9a, 'Knipper cyaan'], [0x9b, 'Knipper paars'], [0x9c, 'Knipper wit'],
];
const fxIcon = n => /7-Color|Rainbow|Auto|Magic|Dazzle|Party|Disco/i.test(n) ? '🌈' : /Red/i.test(n) ? '🔴' : /Green/i.test(n) ? '🟢' : /Blue/i.test(n) ? '🔵' : /Yellow/i.test(n) ? '🟡' : /Cyan/i.test(n) ? '🩵' : /Purple/i.test(n) ? '🟣' : /White/i.test(n) ? '⚪' : /R-G-B/.test(n) ? '🔴' : /Y-C-P/.test(n) ? '🟡' : '✨';
let lampActive = null;
function startLampFx(n, name, scene = false) {
  stopAll(); lampActive = (scene ? 's' : 'e') + n; if (!power) setPower(true);
  send(scene && V().scene ? V().scene(n) : V().effect(n)); send(V().speed(S.speed));
  renderFx(); setLabel((name || 'Effect ' + n) + ' (in de lamp)');
}
function stopAll() { stopAppFx(); stopMusic(); stopMode(); lampActive = null; renderFx(); setLabel(''); }

function renderFx() {
  const ga = $('#appEffects'); ga.innerHTML = '';
  for (const fx of APP_FX) {
    const b = document.createElement('button'); b.className = 'eff' + (fxActive === fx.id ? ' act' : '');
    b.innerHTML = `<i>${fx.i}</i><span>${fx.n}</span>`;
    b.onclick = () => fxActive === fx.id ? (stopAll(), outColor(S.color), setLabel('')) : startAppFx(fx);
    ga.appendChild(b);
  }
  const melk = !!V().melk, chips = $('#fxCats'), gl = $('#lampEffects');
  chips.style.display = melk ? '' : 'none';
  if (melk) {
    chips.innerHTML = Object.keys(window.MELK_FX).map(k => `<button data-c="${k}" class="${S.fxCat === k ? 'act' : ''}">${CAT_NL[k] || k} <small>${window.MELK_FX[k].length}</small></button>`).join('');
    $$('#fxCats button').forEach(b => b.onclick = () => { S.fxCat = b.dataset.c; save(); renderFx(); });
  }
  const scene = melk && S.fxCat === 'Scenes';
  const list = melk ? (window.MELK_FX[S.fxCat] || window.MELK_FX.Basic) : ELK_FX;
  gl.innerHTML = '';
  for (const [n, name] of list) {
    const key = (scene ? 's' : 'e') + n;
    const b = document.createElement('button'); b.className = 'eff' + (lampActive === key ? ' act' : '');
    b.innerHTML = `<i>${melk ? fxIcon(name) : '✨'}</i><span>${esc(name)}</span>`;
    b.onclick = () => startLampFx(n, name, scene);
    gl.appendChild(b);
  }
  renderModes();
}
$$('#effSeg button').forEach(b => b.onclick = () => {
  $$('#effSeg button').forEach(x => x.classList.toggle('act', x === b));
  for (const s of ['lamp', 'app', 'modes']) $('#eff-' + s).style.display = b.dataset.s === s ? '' : 'none';
});

// ---------- mijn modi (zelf gemaakt: reeks kleuren en effecten) ----------
let modeTimer = null, modeActive = null, editing = null;
function stopMode() { clearTimeout(modeTimer); modeTimer = null; modeActive = null; }
function playMode(m) {
  stopAll(); if (!m.steps.length) return toast('Deze modus is nog leeg');
  modeActive = m.id; if (!power) setPower(true); renderFx(); setLabel(m.name + ' (mijn modus)');
  let i = 0, prev = null;
  const step = () => {
    if (modeActive !== m.id) return;
    const s = m.steps[i % m.steps.length], dur = Math.max(0.3, +s.dur || 2) * 1000;
    if (s.type === 'effect') { send(s.scene && V().scene ? V().scene(s.id) : V().effect(s.id)); send(V().speed(S.speed)); prev = null; modeTimer = setTimeout(next, dur); }
    else {
      const to = hex2rgb(s.color);
      if (s.fade && prev) {
        const from = prev, t0 = performance.now();
        const fade = () => {
          if (modeActive !== m.id) return;
          const k = Math.min(1, (performance.now() - t0) / dur);
          outColor(mix(from, to, k));
          if (k < 1) modeTimer = setTimeout(fade, 60); else next();
        };
        fade();
      } else { outColor(to); modeTimer = setTimeout(next, dur); }
      prev = to;
    }
  };
  const next = () => { i++; step(); };
  step();
}
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
function renderModes() {
  const el = $('#modeList'); if (!el) return; el.innerHTML = '';
  if (!S.modes.length) el.innerHTML = '<p class="hint" style="margin:0 0 10px">Nog geen eigen modi. Maak er een: een reeks kleuren (met of zonder overvloeien) en effecten die steeds herhaalt.</p>';
  for (const m of S.modes) {
    const row = document.createElement('div'); row.className = 'moderow' + (modeActive === m.id ? ' act' : '');
    const dots = m.steps.slice(0, 8).map(s => `<b style="background:${s.type === 'effect' ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : s.color}"></b>`).join('');
    row.innerHTML = `<button class="mplay">${modeActive === m.id ? '⏹' : '▶'}</button><div class="minfo"><span>${esc(m.name)}</span><div class="mdots">${dots}</div></div><button class="medit">Bewerk</button>`;
    row.querySelector('.mplay').onclick = () => modeActive === m.id ? (stopAll(), outColor(S.color), setLabel('')) : playMode(m);
    row.querySelector('.medit').onclick = () => editMode(m);
    el.appendChild(row);
  }
}
function editMode(m) {
  editing = m ? JSON.parse(JSON.stringify(m)) : { id: Date.now().toString(36), name: 'Mijn modus ' + (S.modes.length + 1), steps: [{ type: 'kleur', color: rgb2hex(S.color), dur: 2, fade: true }] };
  drawEditor(); $('#modal').classList.add('show');
}
function drawEditor() {
  const m = editing;
  const effName = lampActive ? (() => { const sc = lampActive[0] === 's', id = +lampActive.slice(1); const l = V().melk ? window.MELK_FX[sc ? 'Scenes' : S.fxCat] : ELK_FX; return (l.find(x => x[0] === id) || [id, 'Effect ' + id])[1]; })() : null;
  $('#sheet').innerHTML = `<h2>Eigen modus</h2>
    <input type="text" id="mName" value="${esc(m.name)}" style="margin-bottom:10px">
    <div class="steps">${m.steps.map((s, i) => s.type === 'effect'
      ? `<div class="step"><span class="sn">${i + 1}</span><span style="flex:1">✨ ${esc(s.name)}</span><input type="number" min="0.3" step="0.5" value="${s.dur}" data-dur="${i}"><small>sec</small><button data-del="${i}">✕</button></div>`
      : `<div class="step"><span class="sn">${i + 1}</span><input type="color" value="${s.color}" data-col="${i}"><label class="fd"><input type="checkbox" ${s.fade ? 'checked' : ''} data-fade="${i}"> vloeien</label><input type="number" min="0.3" step="0.5" value="${s.dur}" data-dur="${i}"><small>sec</small><button data-del="${i}">✕</button></div>`).join('')}</div>
    <div class="btns" style="margin:10px 0"><button class="big sec" id="mAddC">+ Kleur</button><button class="big sec" id="mAddE" ${effName ? '' : 'disabled style="opacity:.45"'}>+ Effect</button></div>
    <p class="hint" style="margin:0 0 12px">${effName ? `+ Effect voegt het lampeffect toe dat nu aan staat: <b>${esc(effName)}</b>.` : 'Wil je een lampeffect toevoegen? Zet het eerst aan bij Effecten → Lamp.'}</p>
    <div class="btns"><button class="big" id="mSave">Bewaar & speel</button>${S.modes.some(x => x.id === m.id) ? '<button class="big sec" id="mDel">Wissen</button>' : ''}<button class="big sec" id="mCancel">Sluit</button></div>`;
  const sync = () => { m.name = $('#mName').value.trim() || 'Mijn modus'; };
  $$('#sheet [data-col]').forEach(e => e.oninput = () => { m.steps[+e.dataset.col].color = e.value; outColor(hex2rgb(e.value)); });
  $$('#sheet [data-fade]').forEach(e => e.onchange = () => m.steps[+e.dataset.fade].fade = e.checked);
  $$('#sheet [data-dur]').forEach(e => e.onchange = () => m.steps[+e.dataset.dur].dur = Math.max(0.3, +e.value || 2));
  $$('#sheet [data-del]').forEach(e => e.onclick = () => { sync(); m.steps.splice(+e.dataset.del, 1); drawEditor(); });
  $('#mAddC').onclick = () => { sync(); const last = m.steps.filter(s => s.type !== 'effect').pop(); const h = last ? (rgb2hsv(...hex2rgb(last.color))[0] + 0.17) % 1 : 0; m.steps.push({ type: 'kleur', color: rgb2hex(hsv(h, 1, 1)), dur: 2, fade: true }); drawEditor(); };
  $('#mAddE').onclick = () => { if (!effName) return; sync(); m.steps.push({ type: 'effect', id: +lampActive.slice(1), scene: lampActive[0] === 's', name: effName, dur: 10 }); drawEditor(); };
  $('#mSave').onclick = () => { sync(); const i = S.modes.findIndex(x => x.id === m.id); if (i >= 0) S.modes[i] = m; else S.modes.push(m); save(); $('#modal').classList.remove('show'); playMode(m); };
  if ($('#mDel')) $('#mDel').onclick = () => { S.modes = S.modes.filter(x => x.id !== m.id); save(); stopAll(); $('#modal').classList.remove('show'); renderFx(); };
  $('#mCancel').onclick = () => $('#modal').classList.remove('show');
}
$('#btnNewMode').onclick = () => editMode(null);

// ---------- muziekmodus ----------
const MUSIC = [
  { id: 'kleur', i: '🎨', n: 'Nieuwe kleur per beat' },
  { id: 'puls', i: '💓', n: 'Pulse in jouw kleur' },
  { id: 'regenboog', i: '🌈', n: 'Regenboog op ritme' },
  { id: 'flits', i: '⚡', n: 'Witte flits op beat' },
  { id: 'spotify', i: '🎧', n: 'Spotify-kleuren op beat' },
];
const M = { ctx: null, stream: null, an: null, raf: 0, on: false, hist: [], last: 0, hue: 0, lvl: 0, flash: 0, sendT: 0 };
function renderMusic() {
  const g = $('#musicModes'); g.innerHTML = '';
  for (const m of MUSIC) {
    const b = document.createElement('button'); b.className = 'eff' + (S.music === m.id ? ' act' : '');
    b.innerHTML = `<i>${m.i}</i><span>${m.n}</span>`;
    b.onclick = () => { S.music = m.id; save(); renderMusic(); };
    g.appendChild(b);
  }
}
async function startMusic() {
  stopAppFx(); lampActive = null; renderFx();
  try {
    M.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) { toast('Geen toegang tot de microfoon'); log('mic', e.message); return; }
  M.ctx = new (window.AudioContext || window.webkitAudioContext)();
  await M.ctx.resume();
  const src = M.ctx.createMediaStreamSource(M.stream);
  M.an = M.ctx.createAnalyser(); M.an.fftSize = 1024; M.an.smoothingTimeConstant = 0.3; src.connect(M.an);
  M.on = true; M.hist = []; if (!power) setPower(true);
  $('#btnMic').textContent = '⏹ Stop muziekmodus'; setLabel('Muziekmodus');
  const buf = new Uint8Array(M.an.frequencyBinCount), binHz = M.ctx.sampleRate / M.an.fftSize;
  const bassEnd = Math.max(2, Math.round(160 / binHz));
  const loop = now => {
    if (!M.on) return;
    M.an.getByteFrequencyData(buf);
    let bass = 0; for (let i = 1; i <= bassEnd; i++) bass += buf[i]; bass /= bassEnd * 255;
    let all = 0; for (let i = 1; i < buf.length / 2; i++) all += buf[i]; all /= (buf.length / 2) * 255;
    M.hist.push(bass); if (M.hist.length > 45) M.hist.shift();
    const avg = M.hist.reduce((a, b) => a + b, 0) / M.hist.length;
    const thr = 1.5 - S.sens / 200; // gevoeligheid 1..100 -> drempel 1.5..1.0
    const beat = bass > avg * thr && bass > 0.12 && now - M.last > 160;
    if (beat) { M.last = now; M.hue = (M.hue + 0.17 + Math.random() * 0.2) % 1; M.flash = 1; if (S.music === 'spotify') M.spc = spNextColor() || hsv(M.hue, 1, 1); }
    M.flash *= 0.86; M.lvl = M.lvl * 0.6 + all * 0.4;
    $('#meter').style.width = Math.min(100, M.lvl * 260) + '%';
    let c;
    switch (S.music) {
      case 'kleur': c = hsv(M.hue, 1, 0.25 + 0.75 * Math.max(M.flash, Math.min(1, M.lvl * 2.5))); break;
      case 'puls': c = S.color.map(v => v * (0.1 + 0.9 * Math.max(M.flash, M.lvl * 1.5))); break;
      case 'regenboog': M.hue = (M.hue + 0.002 + M.lvl * 0.02) % 1; c = hsv(M.hue, 1, 0.3 + 0.7 * Math.max(M.flash, M.lvl * 2)); break;
      case 'flits': c = mix(S.color.map(v => v * 0.35), [255, 255, 255], M.flash); break;
      case 'spotify': c = (M.spc || SP.palette[0] || S.color).map(v => v * (0.2 + 0.8 * Math.max(M.flash, Math.min(1, M.lvl * 2.5)))); break;
    }
    const bt = $('#beat'); bt.style.background = `rgb(${c.map(Math.round)})`; bt.style.transform = `scale(${1 + M.flash * 0.35})`;
    if (now - M.sendT > 50 || beat) { M.sendT = now; outColor(c); }
    M.raf = requestAnimationFrame(loop);
  };
  M.raf = requestAnimationFrame(loop);
}
function stopMusic() {
  if (!M.on) return; M.on = false; cancelAnimationFrame(M.raf);
  M.stream?.getTracks().forEach(t => t.stop()); M.ctx?.close();
  $('#btnMic').textContent = '🎤 Start muziekmodus'; $('#meter').style.width = '0'; $('#beat').style.transform = '';
  setLabel('');
}
$('#btnMic').onclick = () => M.on ? (stopMusic(), outColor(S.color)) : startMusic();

// ---------- Spotify (liedje + kleuren van de albumhoes) ----------
const SP = { tok: JSON.parse(localStorage.getItem('licht_sp') || 'null'), track: null, palette: [], timer: null, pi: 0 };
const SP_REDIRECT = () => NATIVE ? 'licht://spotify' : location.origin + location.pathname;
const capPlug = n => window.Capacitor?.Plugins?.[n] || window.capacitorExports?.registerPlugin?.(n);
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function spLogin() {
  if (!S.spClient) { toast('Vul eerst je Spotify Client ID in (tabblad Meer)'); $$('#nav button')[3].click(); return; }
  const ver = b64url(crypto.getRandomValues(new Uint8Array(48)));
  localStorage.setItem('licht_sp_ver', ver);
  const ch = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver)));
  const url = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: S.spClient, response_type: 'code', redirect_uri: SP_REDIRECT(), code_challenge_method: 'S256', code_challenge: ch, scope: 'user-read-currently-playing user-read-playback-state' });
  if (NATIVE) { const B = capPlug('Browser'); B ? B.open({ url, presentationStyle: 'popover' }) : (location.href = url); }
  else location.href = url;
}
async function spToken(body) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: S.spClient, ...body }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error_description || j.error || r.status);
  SP.tok = { a: j.access_token, r: j.refresh_token || SP.tok?.r, exp: Date.now() + (j.expires_in - 60) * 1000 };
  localStorage.setItem('licht_sp', JSON.stringify(SP.tok));
}
async function spHandleCode(code) {
  try { await spToken({ grant_type: 'authorization_code', code, redirect_uri: SP_REDIRECT(), code_verifier: localStorage.getItem('licht_sp_ver') || '' }); toast('Spotify gekoppeld!'); spStart(); }
  catch (e) { log('spotify', e.message); toast('Spotify koppelen mislukt: ' + e.message); }
  renderSpotify();
}
async function spApi(path) {
  if (!SP.tok) return null;
  if (Date.now() > SP.tok.exp) { try { await spToken({ grant_type: 'refresh_token', refresh_token: SP.tok.r }); } catch (e) { log('spotify refresh', e.message); spLogout(); return null; } }
  const r = await fetch('https://api.spotify.com/v1' + path, { headers: { Authorization: 'Bearer ' + SP.tok.a } });
  if (r.status === 204) return {};
  if (r.status === 401) { SP.tok.exp = 0; return null; }
  return r.ok ? r.json() : null;
}
function spLogout() { SP.tok = null; localStorage.removeItem('licht_sp'); clearInterval(SP.timer); SP.track = null; renderSpotify(); }
function spStart() { clearInterval(SP.timer); spPoll(); SP.timer = setInterval(spPoll, 4000); }
async function spPoll() {
  const j = await spApi('/me/player/currently-playing');
  const it = j && j.item;
  if (!it) { if (SP.track) { SP.track = null; renderSpotify(); } return; }
  if (SP.track?.id === it.id) { SP.track.playing = j.is_playing; return; }
  const img = (it.album?.images || []).slice(-2)[0]?.url || it.album?.images?.[0]?.url;
  SP.track = { id: it.id, name: it.name, artist: (it.artists || []).map(a => a.name).join(', '), img, playing: j.is_playing };
  SP.palette = img ? await paletteOf(img) : [];
  SP.pi = 0; renderSpotify();
  if (!M.on && S.spAuto && SP.palette.length) outColor(SP.palette[0]);
}
function paletteOf(url) {
  return new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48);
        const d = x.getImageData(0, 0, 48, 48).data, bins = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const [h, s, v] = rgb2hsv(d[i], d[i + 1], d[i + 2]); if (v < 0.18) continue;
          const k = Math.round(h * 18) % 18 + (s < 0.25 ? 100 : 0); const b = bins.get(k) || { n: 0, r: 0, g: 0, b: 0, s: 0 };
          b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.s += s; bins.set(k, b);
        }
        const cols = [...bins.values()].map(b => ({ c: [b.r / b.n, b.g / b.n, b.b / b.n], w: b.n * (0.3 + b.s / b.n) }))
          .sort((a, b) => b.w - a.w).slice(0, 5).map(o => { const [h, s] = rgb2hsv(...o.c); return hsv(h, Math.max(s, 0.55), 1); });
        res(cols.length ? cols : []);
      } catch (e) { log('palet', e.message); res([]); }
    };
    im.onerror = () => res([]); im.src = url;
  });
}
function spNextColor() { if (!SP.palette.length) return null; SP.pi = (SP.pi + 1) % SP.palette.length; return SP.palette[SP.pi]; }
function renderSpotify() {
  const el = $('#spCard'); if (!el) return;
  if (!SP.tok) { el.innerHTML = `<div class="sprow"><div class="spic">🎧</div><div style="flex:1;min-width:0"><b>Spotify</b><small style="white-space:normal">Koppel Spotify voor de kleuren van de albumhoes</small></div><button class="pill acc" id="spIn">Koppelen</button></div>`; $('#spIn').onclick = spLogin; return; }
  const t = SP.track;
  el.innerHTML = `<div class="sprow">${t?.img ? `<img src="${esc(t.img)}" class="spimg">` : '<div class="spic">🎧</div>'}<div style="flex:1;min-width:0"><b>${t ? esc(t.name) : 'Spotify gekoppeld'}</b><small>${t ? esc(t.artist) : 'Speel iets af op Spotify'}</small></div><button class="pill" id="spOut">Ontkoppel</button></div>
    ${SP.palette.length ? `<div class="sppal">${SP.palette.map(c => `<button style="background:rgb(${c})" data-c="${c}"></button>`).join('')}</div>` : ''}
    <label class="fd" style="margin-top:10px;display:flex"><input type="checkbox" id="spAuto" ${S.spAuto ? 'checked' : ''}>&nbsp;Lamp krijgt vanzelf de kleur van elk nieuw liedje</label>`;
  $('#spOut').onclick = spLogout;
  $$('#spCard .sppal button').forEach(b => b.onclick = () => pickColor(b.dataset.c.split(',').map(Number)));
  $('#spAuto').onchange = e => { S.spAuto = e.target.checked; save(); };
}
// terugkomen na inloggen
(function spReturn() {
  const q = new URLSearchParams(location.search);
  if (q.get('code') && !NATIVE) { history.replaceState(null, '', location.pathname); spHandleCode(q.get('code')); }
  if (NATIVE) {
    const App = capPlug('App');
    App?.addListener('appUrlOpen', d => {
      if (!d.url?.startsWith('licht://spotify')) return;
      capPlug('Browser')?.close().catch(() => {});
      const code = new URL(d.url.replace('licht://', 'https://x/')).searchParams.get('code');
      if (code) spHandleCode(code);
    });
  }
  if (SP.tok) spStart();
})();

// ---------- microfoon in de lamp ----------
function renderLampMic() {
  const ok = !!V().mic; $('#lampMicCard').style.display = ok ? '' : 'none'; if (!ok) return;
  $('#lampMic').classList.toggle('act', S.micLamp); $('#lampMic').textContent = S.micLamp ? '⏹ Lamp-microfoon uit' : '🎙️ Lamp-microfoon aan';
}
$('#lampMic').onclick = () => {
  S.micLamp = !S.micLamp; save(); if (S.micLamp) { stopAll(); if (!power) setPower(true); send(V().micSens(S.micLampSens)); }
  send(V().mic(S.micLamp)); renderLampMic(); setLabel(S.micLamp ? 'Lamp luistert zelf mee' : '');
};
slider('micLampSens', 'micLampSens', v => v + '%', v => V().micSens && sendLatest('micsens', V().micSens(v)));
$('#spClient').value = S.spClient;
$('#spClient').onchange = e => { S.spClient = e.target.value.trim(); save(); toast('Client ID bewaard'); renderSpotify(); };
$('#spRedirect').textContent = SP_REDIRECT();

// ---------- meer ----------
function fillVariantSelect() {
  $('#variant').innerHTML = Object.entries(VARIANTS).map(([k, v]) => `<option value="${k}" ${k === S.variant ? 'selected' : ''}>${v.label}</option>`).join('');
}
$('#variant').onchange = async e => { S.variant = e.target.value; save(); await initVariant(); applyAll(); renderFx(); renderLampMic(); toast('Type: ' + V().label); };
$('#btnTest').onclick = () => BLE.connected ? detectVariant(BLE.device?.name || S.lastName) : toast('Eerst verbinden');
$('#btnLog').onclick = () => { const el = $('#log'); const vis = el.style.display === 'block'; el.style.display = vis ? 'none' : 'block'; el.textContent = logLines.join('\n'); $('#btnLog').textContent = vis ? 'Logboek tonen' : 'Logboek verbergen'; };

// ---------- navigatie / knoppen ----------
$$('#nav button').forEach(b => b.onclick = () => {
  $$('#nav button').forEach(x => x.classList.toggle('act', x === b));
  $$('.view').forEach(v => v.classList.toggle('act', v.id === 'v-' + b.dataset.v));
  window.scrollTo(0, 0);
});
$('#btnConnect').onclick = () => connect();
$('#btnPower').onclick = () => setPower(!power);
$('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').classList.remove('show'); };

// ---------- start ----------
drawWheel(); markerFromColor(S.color); renderSwatches(); renderFx(); renderMusic(); fillVariantSelect(); drawPreview(); renderSpotify(); renderLampMic();
$('#btnPower').classList.add('on');
if (DEMO) demoConnect();
else if (NATIVE) { document.querySelectorAll('.webonly').forEach(e => e.remove()); nativeAutoConnect(); }
else if (navigator.bluetooth?.getDevices) { // automatisch opnieuw verbinden met de vorige lamp (Chrome)
  navigator.bluetooth.getDevices().then(async ds => {
    const d = ds.find(x => x.name === S.lastName) || ds[0]; if (!d) return;
    setStatus('busy', d.name || 'Lamp', 'Opnieuw verbinden…');
    try {
      if (d.watchAdvertisements) { const ac = new AbortController(); d.addEventListener('advertisementreceived', async () => { ac.abort(); try { await attach(d); } catch (e) { setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); } }, { once: true }); await d.watchAdvertisements({ signal: ac.signal }); setTimeout(() => { if (!BLE.connected) { ac.abort(); setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); } }, 8000); }
      else await attach(d);
    } catch { setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); }
  }).catch(() => {});
}
if (!NATIVE && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
