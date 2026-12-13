'use strict';
// Licht — eigen app voor de Quantum Lamp driehoeken (ELK / Magic-Lantern controller)
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEMO = new URLSearchParams(location.search).has('demo');
const svgI = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  play: svgI('<path d="M7 5l12 7-12 7z" fill="currentColor"/>'), stop: svgI('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'),
  music: svgI('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
};

// ---------- opslag ----------
const DEF = { variant: '', color: [53, 224, 200], bright: 100, cct: 50, speed: 60, sens: 55, favs: [], lampNames: {}, music: 'slim', musSrc: 'phone', lastName: '', lastId: '', spClient: '', bzKey: '', spAuto: true, modes: [], fxCat: 'Basic', micLamp: false, micLampSens: 60, micStyle: 0, showLampMic: false, styles: [], spOff: 0, spLearn: false };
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
    mic: on => [0x7e, 4, 7, on ? 1 : 0, 0xff, 0xff, 0xff, 0, E], micSens: v => [0x7e, 4, 6, v, 0xff, 0xff, 0xff, 0, E],
    micStyle: n => [0x7e, 5, 3, 0x80 | n, 4, 0xff, 0xff, 0, E] },
  melk2: { label: 'MELK (variant 2)', melk: true,
    init: () => { const d = new Date(); return [[0x7e, 7, 0x83, d.getHours(), d.getMinutes(), d.getSeconds(), d.getDay() || 7, 0xff, E]]; },
    on: () => [0x7e, 4, 4, 1, 0, 1, 0xff, 0, E], off: () => [0x7e, 4, 4, 0, 0, 0, 0xff, 0, E],
    color: (r, g, b) => [0x7e, 7, 5, 3, r, g, b, 0x10, E], bright: v => [0x7e, 4, 1, v, 1, 0xff, 0xff, 0, E],
    effect: n => [0x7e, 5, 3, n, 6, 0xff, 0xff, 0, E], scene: n => [0x7e, 5, 0x31, n, 7, 0xff, 0xff, 1, E],
    speed: v => [0x7e, 4, 2, v, 0xff, 0xff, 0xff, 0, E], cct: (w, c) => [0x7e, 6, 5, 2, w, c, 0xff, 8, E],
    mic: on => [0x7e, 4, 7, on ? 1 : 0, 0xff, 0xff, 0xff, 0, E], micSens: v => [0x7e, 4, 6, v, 0xff, 0xff, 0xff, 0, E],
    micStyle: n => [0x7e, 5, 3, 0x80 | n, 4, 0xff, 0xff, 0, E] },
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
  else { await initVariant(); if (BLE.manual || !NATIVE) applyAll(); else log('stil verbonden: lamp houdt zijn eigen kleur'); } // automatisch (opnieuw) verbinden verandert de lamp niet
  BLE.manual = false; BLE.conns = (BLE.conns || 0) + 1;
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
    try { BLE.manual = true; await nativeAttach(pick.id, pick.name); }
    catch (e) { log('connect fout', e.message); setStatus('off', 'Niet verbonden', 'Verbinden mislukt, probeer opnieuw'); }
  };
  function draw() {
    if (done) return;
    const list = [...found.values()].filter(d => showAll || KNOWN.test(d.name))
      .sort((a, b) => (KNOWN.test(b.name) - KNOWN.test(a.name)) || b.rssi - a.rssi);
    $('#sheet').innerHTML = `<h2>Kies je lamp</h2><p>${list.length ? 'Tik op je lamp.' : 'Zoeken… Zorg dat de lamp aan staat en Magic-Lantern dicht is.'}</p>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:45vh;overflow:auto;margin-bottom:12px">${list.map(d =>
        `<button class="eff" data-id="${esc(d.id)}"><i class="swc" style="background:var(--acc)"></i><span>${esc(d.name || 'Onbekend apparaat')}</span><small style="color:var(--dim)">${d.rssi > -60 ? 'dichtbij' : d.rssi > -80 ? 'in de buurt' : 'ver'}</small></button>`).join('')}</div>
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
  const gen = BLE.gen = (BLE.gen || 0) + 1; // oude meldingen van een vorige verbinding negeren
  discHandle = await NB().addListener('disconnected|' + id, () => { if (gen === BLE.gen) onDisc(); else log('oude verbreekmelding genegeerd'); });
  await NB().connect({ deviceId: id, timeout: 8000 });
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
let autoBusy = false;
async function nativeAutoConnect(quiet) { // bij openen meteen verbinden: eerst de vorige lamp, anders stil zoeken naar een lamp
  if (autoBusy || BLE.connected || (reconBusy && !quiet) || !await nbInit()) return false; autoBusy = true;
  try {
    if (S.lastId) { try { await nativeAttach(S.lastId, S.lastName); return true; } catch (e) { log('auto direct', e.message); } }
    setStatus('busy', S.lastName || 'Lamp', 'Lamp zoeken…');
    const pick = await new Promise(async res => {
      let sub, end = setTimeout(() => res(null), 15000);
      sub = await NB().addListener('onScanResult', r => {
        const d = r.device || {}, name = d.name || r.localName || '';
        if (d.deviceId === S.lastId || (S.lastName ? name === S.lastName : KNOWN.test(name))) { clearTimeout(end); res({ id: d.deviceId, name }); }
      });
      try { await NB().requestLEScan({ allowDuplicates: false }); } catch (e) { log('scan', e.message); }
      res.sub = sub; nativeAutoConnect.sub = sub;
    });
    try { await NB().stopLEScan(); } catch {} nativeAutoConnect.sub?.remove();
    if (!pick) { if (!quiet) setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); return false; }
    await nativeAttach(pick.id, pick.name); return true;
  } catch (e) { log('auto', e.message); if (!quiet) setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); return false; }
  finally { autoBusy = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && NATIVE && !DEMO && !BLE.connected && !reconBusy) setTimeout(nativeAutoConnect, 400); });

let reconTry = 0, reconBusy = false;
async function onDisc() {
  BLE.connected = false; log('verbinding weg');
  if (reconBusy) return; reconBusy = true;
  setStatus('busy', S.lastName || 'Lamp', 'Verbinding weg, opnieuw…');
  try {
    for (reconTry = 0; !BLE.connected; reconTry++) {
      await sleep(Math.min(5000, 600 + reconTry * 800));
      if (BLE.connected) break;
      try {
        if (NATIVE) {
          BLE.gen = (BLE.gen || 0) + 1; try { await NB().disconnect({ deviceId: BLE.native.id }); } catch {} // oude verbinding opruimen (die melding telt niet)
          if (reconTry % 3 === 2) { if (await nativeAutoConnect(true)) break; } // af en toe opnieuw zoeken
          else await nativeAttach(BLE.native.id, BLE.native.name);
        } else await attach(BLE.device);
        break;
      } catch (e) { log('reconnect', e.message); setStatus('busy', S.lastName || 'Lamp', 'Opnieuw verbinden…'); }
      if (!NATIVE && reconTry >= 6) { setStatus('off', 'Niet verbonden', 'Tik op Verbinden'); break; }
    }
  } finally { reconBusy = false; }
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
  if (M.on) return; // muziekshow stuurt zelf kleuren
  if (S.lastWhite) { const v = S.cct; send(V().cct(Math.round(100 - v), Math.round(v))); } // wit blijft wit na opnieuw verbinden
  else outColor(S.color);
}

// ---------- V-vorm preview (12 driehoeken) ----------
const TRI = (() => { // jouw vorm: 12 driehoeken (foto 8 dec)
  const H = 0.866, U = 72, raw = [];
  const dn = (x, y) => [[x, y], [x + 1, y], [x + 0.5, y + H]], up = (x, y) => [[x, y + H], [x + 1, y + H], [x + 0.5, y]];
  raw.push(dn(-0.5, 0), up(0, 0), up(3, 0), dn(3.5, 0));                  // boven: links 2, rechts 2
  for (let i = 0; i < 7; i++) raw.push(i % 2 ? up(i / 2, H) : dn(i / 2, H)); // midden: 7
  raw.push(dn(1.5, 2 * H));                                               // onder: 1
  return raw.map(t => { const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
    const q = t.map(([x, y]) => [cx + (x - cx) * 0.86, cy + (y - cy) * 0.86]), c = 0.13, poly = [];
    for (let i = 0; i < 3; i++) { const p = q[i], a = q[(i + 2) % 3], b = q[(i + 1) % 3]; // elke hoek schuin afknippen
      poly.push([p[0] + (a[0] - p[0]) * c, p[1] + (a[1] - p[1]) * c], [p[0] + (b[0] - p[0]) * c, p[1] + (b[1] - p[1]) * c]); }
    return poly.map(([x, y]) => [20 + (x + 0.5) * U, 8 + y * U]); });
})();
function drawPreview(cols) { // cols: per paneel [r,g,b] of [[r,g,b],[r,g,b]] (verloop binnen het paneel)
  const svg = $('#preview');
  if (!svg.firstChild) {
    const pts = p => p.map(q => q.map(v => v.toFixed(1)).join(',')).join(' ');
    const grads = TRI.map((p, i) => { const xs = p.map(q => q[0]); return `<linearGradient id="pg${i}" gradientUnits="userSpaceOnUse" x1="${Math.min(...xs)}" y1="0" x2="${Math.max(...xs)}" y2="0"><stop offset="0"/><stop offset="1"/></linearGradient>`; }).join('');
    svg.innerHTML = `<defs>${grads}
      <filter id="gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>
      <radialGradient id="hot" cx=".5" cy=".55" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".6" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient></defs>
      <g id="glow" filter="url(#gl)" opacity=".4">${TRI.map((p, i) => `<polygon points="${pts(p)}" fill="url(#pg${i})" stroke="url(#pg${i})" stroke-width="3" stroke-linejoin="round"/>`).join('')}</g>
      <g id="tris">${TRI.map((p, i) => `<polygon points="${pts(p)}" fill="url(#pg${i})" stroke="url(#pg${i})" stroke-width="4" stroke-linejoin="round"/>`).join('')}</g>
      <g>${TRI.map(p => `<polygon points="${pts(p)}" fill="url(#hot)" stroke="none"/><polygon points="${pts(p)}" fill="url(#rim)" stroke="none"/>`).join('')}</g>`;
    previewStops = TRI.map((_, i) => [...svg.querySelectorAll(`#pg${i} stop`)]);
  }
  if (!cols && simCur) return; // effect-animatie loopt
  const k = power ? S.bright / 100 : 0, sc = c => power ? `rgb(${c.map(v => Math.round(v * (0.12 + 0.88 * k)))})` : '#161d2c';
  previewStops.forEach((st, i) => {
    const c = cols ? cols[i] : out, two = Array.isArray(c[0]);
    st[0].setAttribute('stop-color', sc(two ? c[0] : c)); st[1].setAttribute('stop-color', sc(two ? c[1] : c));
  });
  $('#glow').style.opacity = power ? .4 : 0;
  if (!cols) document.documentElement.style.setProperty('--glow', `rgb(${out})`);
}
let previewStops = [];
const TRI_SIDE = TRI.map(p => Math.sign(p.reduce((a, q) => a + q[0], 0) / p.length - 200) || 1);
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
  S.lastWhite = false;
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
  sendLatest('cct', V().cct(w, c)); S.lastWhite = true;
  out = mix([255, 170, 90], [200, 225, 255], v / 100).map(Math.round); drawPreview(); setLabel('Wit');
});
slider('speed', 'speed', v => v + '%', v => { sendLatest('speed', V().speed(v)); });
{ const mb = $('#mBright'), mv = $('#mBrightV'); const sync = () => { mb.value = S.bright; mv.textContent = S.bright + '%'; }; sync();
  mb.addEventListener('input', () => { S.bright = +mb.value; sync(); $('#bright').value = S.bright; $('#brightV').textContent = S.bright + '%'; sendLatest('bright', V().bright(S.bright)); drawPreview(); save(); });
  $('#bright').addEventListener('input', sync); }
slider('spOff', 'spOff', v => (v > 0 ? '+' : '') + v + ' ms', () => {});
S.sens = 55; // automatisch: drempel past zich aan de muziek aan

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

// ---------- lampeffecten nabootsen op de demo-lamp ----------
// stroom loopt vanaf het paneel midden onder, tegelijk naar links boven en rechts boven
// stap per paneel (index = paneel): 0..6
const DEPTH = [6, 5, 6, 5, 4, 3, 2, 1, 2, 3, 4, 0];
const CC = { R: [255, 0, 0], G: [0, 255, 0], B: [0, 0, 255], Y: [255, 200, 0], C: [0, 230, 255], P: [170, 0, 255], W: [255, 255, 255], O: [255, 110, 0], K: [0, 0, 0] };
const WORD = { Red: 'R', Green: 'G', Blue: 'B', Yellow: 'Y', Cyan: 'C', Purple: 'P', White: 'W' };
const SCENE_PAL = {
  Sunrise: 'ROY', Sunset: 'ROP', Birthday: 'PYCG', Candlelight: 'OY', Fireworks: 'RGBYPW', Party: 'RGBYCP', Dating: 'RP', 'Starry sky': 'BWB', Romantic: 'RPW',
  Disco: 'RGBYCP', Rainbow: 'RYGCBP', Movie: 'BP', Christmas: 'RGW', Flowing: 'CBP', Sleeping: 'OK', Ocean: 'BCB', Forest: 'GYG', Reading: 'WY', Working: 'W',
  Dazzle: 'RGBYCPW', Gentle: 'CP', Wedding: 'WP', Snow: 'WC', Fire: 'ROY', Lightning: 'WB', "Valentine's Day": 'RP', Hallowmas: 'OP', Warning: 'RK' };
function simColors(name) {
  if (/7-Color|Auto|Magic|Energy/.test(name)) return 'RGBYCPW';
  if (/6-Color/.test(name)) return 'RGBYCP';
  const dot = name.match(/(\w+)-Dot in (\w+)/); if (dot) return (WORD[dot[1]] || 'W') + (WORD[dot[2]] || 'K');
  const letters = name.match(/\b([RGBYCPW](?:-[RGBYCPW])+)\b/); if (letters) return letters[1].replace(/-/g, '');
  const w = Object.keys(WORD).find(k => name.includes(k)); return w ? WORD[w] : 'RGBYCPW';
}
function simFrame(name, cat, t) {
  const back = /Back|Close/.test(name) ? -1 : 1, n = 7;
  const pal = (cat === 'Scenes' ? (SCENE_PAL[name] || 'RGB') : simColors(name)).split('').map(c => CC[c]);
  const sp = 0.25 + S.speed / 100 * 2.6, x = t * sp; // stappen per seconde-ish
  const pc = i => pal[((i % pal.length) + pal.length) % pal.length];
  const out12 = new Array(12);
  const set = f => { for (let i = 0; i < 12; i++) out12[i] = f(DEPTH[i]); };
  const setG = f => { for (let i = 0; i < 12; i++) { const d = DEPTH[i], a = f(d - 0.45), b = f(d + 0.45); out12[i] = TRI_SIDE[i] < 0 ? [b, a] : [a, b]; } }; // verloop binnen een paneel (richting naar buiten)
  const smooth = u => { const i = Math.floor(u), f = u - i; return mix(pc(i), pc(i + 1), f); };
  if (cat === 'Scenes') { setG(k => smooth(x * 0.5 - k * 0.25 * back).map(v => v * (name === 'Fire' || name === 'Candlelight' ? 0.6 + 0.4 * Math.random() : 1))); return out12; }
  if (/Run/.test(cat) || /Running|Run Back/.test(name)) {
    const dotM = name.match(/-Dot in/);
    const hp = ((x * 3 * back) % n + n) % n, bg = dotM ? pc(1) : pc(Math.floor(x / 4) + 1), fg = dotM ? pc(0) : pc(Math.floor(x / 4));
    setG(k => { const d = Math.min(Math.abs(k - hp), n - Math.abs(k - hp)); return mix(fg, bg, clamp(d / 1.6, 0, 1)); }); return out12; // loopt door de ledstrip: nooit een los paneel uit
  }
  if (cat === 'Tail') { const head = x * 3 * back; setG(k => { const d = ((head - k) % n + n) % n; return mix(pc(Math.floor(x / 4)), pc(Math.floor(x / 4) + 1), clamp(d / 4, 0, 1)); }); return out12; }
  if (cat === 'Flow') { const p = ((x * 2 * back) % n + n) % n; setG(k => { const d = Math.min(Math.abs(k - p), n - Math.abs(k - p)); return mix(pal[1] || pal[0], CC.W, clamp(d - 1, 0, 1)); }); return out12; }
  if (cat === 'Water' || /Wave|Magic/.test(name)) { setG(k => smooth(x - k * 0.35 * back)); return out12; }
  if (cat === 'Curtain' || /Flush/.test(name)) {
    const step = Math.floor(x * 2), cyc = Math.floor(step / 7), f = step % 7; // 0..6 panelen vanaf het midden of de randen
    const ff = (x * 2) % 7; setG(k => { const u = /Close/.test(name) ? ff - (6 - k) : ff - k; return mix(pc(cyc - 1), pc(cyc), clamp(u + 0.5, 0, 1)); }); return out12; // nieuwe kleur schuift over de oude
  }
  if (/Race|Marquee/.test(name)) { setG(k => { const u = ((k + x * 2 * -back) % 3 + 3) % 3; return mix(pc(Math.floor(x / 3)), pc(Math.floor(x / 3) + 1), clamp(Math.abs(u - 1.5) * 1.2 - 0.3, 0, 1)); }); return out12; }
  if (/Strobe/.test(name)) { const on = Math.floor(x * 4) % 2 === 0; set(() => on ? pc(Math.floor(x * 2)) : [0, 0, 0]); return out12; }
  if (/Jump/.test(name)) { set(() => pc(Math.floor(x))); return out12; }
  set(() => smooth(x * 0.6)); return out12; // Gradual, Trans, Energy, Auto
}
let simRaf = 0, simCur = null;
function simStart(name, cat) { simCur = { name, cat, t0: performance.now() }; if (!simRaf) simLoop(); }
function simStop() { simCur = null; cancelAnimationFrame(simRaf); simRaf = 0; drawPreview(); }
function simLoop() {
  if (!simCur) { simRaf = 0; return; }
  drawPreview(simFrame(simCur.name, simCur.cat, (performance.now() - simCur.t0) / 1000));
  simRaf = requestAnimationFrame(simLoop);
}
function fxInfo(id, scene) { // naam + groep van een lampeffect
  if (!V().melk) return { name: (ELK_FX.find(x => x[0] === id) || [0, 'Effect'])[1], cat: 'Basic' };
  if (scene) return { name: (window.MELK_FX.Scenes.find(x => x[0] === id) || [0, ''])[1], cat: 'Scenes' };
  for (const [cat, l] of Object.entries(window.MELK_FX)) if (cat !== 'Scenes') { const f = l.find(x => x[0] === id); if (f) return { name: f[1], cat }; }
  return { name: 'Effect ' + id, cat: 'Basic' };
}

// ---------- kleine bewegende lamp per effect ----------
const NL_COL = { R: 'rood', G: 'groen', B: 'blauw', Y: 'geel', C: 'cyaan', P: 'paars', W: 'wit', O: 'oranje' };
function fxDesc(name, cat) {
  const c = cat === 'Scenes' ? '' : simColors(name), cols = c.length >= 6 ? 'alle kleuren' : [...c].map(k => NL_COL[k]).filter(Boolean).join(', ');
  const back = /Back|Close/.test(name);
  const how = cat === 'Scenes' ? 'scène'
    : /Run/.test(cat) || /Running|Run Back/.test(name) ? (/-Dot in/.test(name) ? 'stip loopt' : 'loopt') + (back ? ' naar binnen' : ' naar buiten')
    : cat === 'Tail' ? 'staart loopt' + (back ? ' naar binnen' : ' naar buiten')
    : cat === 'Flow' ? 'stroomt' + (back ? ' terug' : ' naar buiten')
    : cat === 'Water' || /Wave|Magic/.test(name) ? 'golft' + (back ? ' terug' : ' naar buiten')
    : cat === 'Curtain' || /Flush/.test(name) ? (/Close/.test(name) ? 'sluit naar het midden' : 'opent vanuit het midden')
    : /Race|Marquee/.test(name) ? 'lichtjes rennen' : /Strobe/.test(name) ? 'flitst' : /Jump/.test(name) ? 'springt' : 'vloeit over';
  return cols ? cols + ' · ' + how : how;
}
const MINI_S = 0.2, MINI_W = 80, MINI_H = 42;
function drawMini(cv, cols, onState = true) {
  const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height);
  const r = cv.width / MINI_W;
  TRI.forEach((p, i) => {
    const c = cols[i], two = Array.isArray(c[0]), xs = p.map(q => q[0]);
    const g = x.createLinearGradient(Math.min(...xs) * MINI_S * r, 0, Math.max(...xs) * MINI_S * r, 0);
    const f = v => `rgb(${v.map(Math.round)})`;
    g.addColorStop(0, f(two ? c[0] : c)); g.addColorStop(1, f(two ? c[1] : c));
    x.beginPath(); p.forEach((q, j) => x[j ? 'lineTo' : 'moveTo'](q[0] * MINI_S * r, (q[1] - 2) * MINI_S * r)); x.closePath();
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#262f42'; x.fill(); // paneel uit
    if (onState) { x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fill(); x.globalCompositeOperation = 'source-over'; }
  });
}
let miniT0 = performance.now(), miniTimer = 0;
function miniLoop() {
  clearTimeout(miniTimer);
  const t = (performance.now() - miniT0) / 1000, vh = innerHeight;
  for (const cv of document.querySelectorAll('canvas.mini')) {
    const b = cv.getBoundingClientRect(); if (!b.width || b.bottom < 0 || b.top > vh) continue;
    const d = cv.dataset;
    if (d.k === 'lamp') drawMini(cv, simFrame(d.name, d.cat, t));
    else if (d.k === 'app') { const fx = APP_FX.find(f => f.id === d.id); if (fx) { const c = fx.f(t * (0.25 + S.speed / 25)); drawMini(cv, new Array(12).fill(c)); } }
    else if (d.k === 'color' && !cv.dataset.done) { drawMini(cv, new Array(12).fill(JSON.parse(d.c))); cv.dataset.done = 1; }
  }
  miniTimer = setTimeout(miniLoop, 70);
}
const mini = (k, attrs) => `<canvas class="mini" width="${MINI_W * 2}" height="${MINI_H * 2}" data-k="${k}" ${Object.entries(attrs).map(([a, v]) => `data-${a}="${esc(String(v))}"`).join(' ')}></canvas>`;

// ---------- favoriete stijlen ----------
function curStyle() {
  const base = { speed: S.speed, bright: S.bright };
  if (lampActive) { const scene = lampActive[0] === 's', id = +lampActive.slice(1), fi = fxInfo(id, scene); return { ...base, t: 'lamp', id, scene, name: fi.name, cat: fi.cat }; }
  if (fxActive) { const fx = APP_FX.find(f => f.id === fxActive); return { ...base, t: 'app', id: fxActive, name: fx.n }; }
  if (modeActive) { const m = S.modes.find(x => x.id === modeActive); return { ...base, t: 'mode', id: modeActive, name: m?.name || 'Modus' }; }
  if (M.on) return { ...base, t: 'music', music: S.music, src: S.musSrc, name: 'Muziek' };
  return { ...base, t: 'color', color: [...S.color], name: 'Kleur' };
}
function saveStyle() {
  const st = curStyle(), nm = prompt('Naam van deze stijl', st.name);
  if (nm === null) return;
  st.name = nm.trim() || st.name; st.key = Date.now().toString(36);
  S.styles.unshift(st); save(); renderStyles(); toast('Bewaard in favorieten');
}
function applyStyle(st) {
  S.speed = st.speed ?? S.speed; S.bright = st.bright ?? S.bright; save();
  for (const k of ['speed', 'bright']) { const el = $('#' + k); if (el) { el.value = S[k]; const v = $('#' + k + 'V'); if (v) v.textContent = S[k] + '%'; } }
  send(V().bright(S.bright));
  if (st.t === 'lamp') startLampFx(st.id, st.name, st.scene);
  else if (st.t === 'app') { const fx = APP_FX.find(f => f.id === st.id); if (fx) startAppFx(fx); }
  else if (st.t === 'mode') { const m = S.modes.find(x => x.id === st.id); m ? playMode(m) : toast('Deze modus bestaat niet meer'); }
  else if (st.t === 'music') { S.music = st.music; S.musSrc = st.src; save(); stopAll(); startMusic(); }
  else pickColor(st.color);
  setTimeout(() => send(V().speed(S.speed)), 150);
}
function styleMini(st) {
  if (st.t === 'lamp') return mini('lamp', { name: st.name, cat: st.cat });
  if (st.t === 'app') return mini('app', { id: st.id });
  if (st.t === 'color') return mini('color', { c: JSON.stringify(st.color) });
  return `<span class="mini ic">${st.t === 'music' ? ICON.music : ICON.play}</span>`;
}
function renderStyles() {
  const el = $('#styleList'); if (!el) return;
  el.innerHTML = S.styles.length ? '' : '<p class="hint" style="margin:4px 0 0">Nog geen favorieten. Kies een kleur, effect of muziekshow en tik op de ster.</p>';
  S.styles.forEach((st, i) => {
    const b = document.createElement('button'); b.className = 'eff fav';
    b.innerHTML = `${styleMini(st)}<span>${esc(st.name)}<small>${{ lamp: 'Lamp', app: 'Telefoon', mode: 'Eigen modus', music: 'Muziek', color: 'Kleur' }[st.t]} · ${st.speed}%</small></span>`;
    let tm, long = false;
    b.onpointerdown = () => { long = false; tm = setTimeout(() => { long = true; if (confirm(`"${st.name}" uit favorieten halen?`)) { S.styles.splice(i, 1); save(); renderStyles(); } }, 650); };
    b.onpointerup = b.onpointerleave = () => clearTimeout(tm);
    b.onclick = () => { if (!long) applyStyle(st); };
    el.appendChild(b);
  });
}
const swatch = cols => `<i class="swc" style="background:${cols.length > 1 ? `linear-gradient(135deg,${cols.map(c => `rgb(${c})`).join(',')})` : `rgb(${cols[0]})`}"></i>`;
const fxCols = (name, cat) => (cat === 'Scenes' ? (SCENE_PAL[name] || 'RGB') : simColors(name)).split('').map(c => CC[c]).filter(c => c.some(v => v));
const APP_COLS = { regenboog: 'RYGCBP', ademen: 'C', vuur: 'ROY', oceaan: 'BC', zonsop: 'POY', politie: 'RB', strobo: 'WK', disco: 'RGBP', kerst: 'RG', party: 'PYC', kaars: 'OY', liefde: 'RP' };
const MUS_COLS = { gek: 'WRWBW', pro: 'BPRYC', slim: 'RYGCBP', kleur: 'RGB', puls: 'C', regenboog: 'RYGCBP', flits: 'WC', spotify: 'GC' };
const cl = str => str.split('').map(c => CC[c] || CC.W);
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
  const fi = fxInfo(n, scene); simStart(fi.name, fi.cat);
  renderFx(); setLabel((name || 'Effect ' + n) + ' (in de lamp)');
}
function stopAll() { stopAppFx(); stopMusic(); stopMode(); lampActive = null; if (simCur) simStop(); renderFx(); setLabel(''); }

function renderFx() {
  const ga = $('#appEffects'); ga.innerHTML = '';
  for (const fx of APP_FX) {
    const b = document.createElement('button'); b.className = 'eff' + (fxActive === fx.id ? ' act' : '');
    b.innerHTML = `${mini('app', { id: fx.id })}<span>${fx.n}</span>`;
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
    b.innerHTML = melk ? `${mini('lamp', { name, cat: S.fxCat })}<span>${esc(name)}<small>${fxDesc(name, S.fxCat)}</small></span>` : `${swatch(cl('RGB'))}<span>${esc(name)}</span>`;
    b.onclick = () => startLampFx(n, name, scene);
    gl.appendChild(b);
  }
  renderModes(); renderStyles();
}
$$('#effSeg button').forEach(b => b.onclick = () => {
  $$('#effSeg button').forEach(x => x.classList.toggle('act', x === b));
  for (const s of ['fav', 'lamp', 'app', 'modes']) $('#eff-' + s).style.display = b.dataset.s === s ? '' : 'none';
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
    if (s.type === 'effect') { send(s.scene && V().scene ? V().scene(s.id) : V().effect(s.id)); send(V().speed(S.speed)); const fi = fxInfo(s.id, s.scene); simStart(fi.name, fi.cat); prev = null; modeTimer = setTimeout(next, dur); }
    else {
      if (simCur) simStop();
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
  if (!S.modes.length) el.innerHTML = '';
  for (const m of S.modes) {
    const row = document.createElement('div'); row.className = 'moderow' + (modeActive === m.id ? ' act' : '');
    const dots = m.steps.slice(0, 8).map(s => `<b style="background:${s.type === 'effect' ? 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)' : s.color}"></b>`).join('');
    row.innerHTML = `<button class="mplay">${modeActive === m.id ? ICON.stop : ICON.play}</button><div class="minfo"><span>${esc(m.name)}</span><div class="mdots">${dots}</div></div><button class="medit">Bewerk</button>`;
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
      ? `<div class="step"><span class="sn">${i + 1}</span><span style="flex:1;display:flex;gap:8px;align-items:center">${swatch(cl('RGB'))}${esc(s.name)}</span><input type="number" min="0.3" step="0.5" value="${s.dur}" data-dur="${i}"><small>sec</small><button data-del="${i}">✕</button></div>`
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

// ---------- muziekmodus (beat + tempo + drops) ----------
const MUSIC = [
  { id: 'gek', i: '', n: 'Gek (hardstyle)' },
  { id: 'pro', i: '', n: 'Pro' },
  { id: 'slim', i: '🧠', n: 'Slim' },
  { id: 'kleur', i: '🎨', n: 'Nieuwe kleur per beat' },
  { id: 'regenboog', i: '🌈', n: 'Regenboog op ritme' },
  { id: 'flits', i: '⚡', n: 'Witte flits op beat' },
  { id: 'spotify', i: '', n: 'Kleuren van de albumhoes' },
];
if (!MUSIC.some(m => m.id === S.music) || !S.mv2) { S.music = 'slim'; S.mv2 = 1; }
if (!S.mv3) { S.mv3 = 1; S.spAuto = false; S.spLearn = false; S.spOff = 0; save(); } // hoes alleen als eigen modus
if (!S.mv4) { S.mv4 = 1; S.spLearn = true; save(); } // leren weer standaard aan (app mengt nu met Spotify)
const LAT = 0.07; // seconden vertraging Bluetooth + lamp: beats worden zo veel eerder verstuurd
const M = { on: false, timer: 0, sendT: 0 };
function renderMusic() {
  const g = $('#musicModes'); g.innerHTML = '';
  for (const m of MUSIC) {
    const b = document.createElement('button'); b.className = 'eff' + (S.music === m.id ? ' act' : '');
    const lr = (m.id === 'pro' || m.id === 'slim' || m.id === 'gek') && SP.track && learnPct(SP.track) >= 100;
    b.innerHTML = `${swatch(m.id === 'puls' || m.id === 'flits' ? [S.color, ...(m.id === 'flits' ? [CC.W] : [])] : cl(MUS_COLS[m.id] || 'W'))}<span>${m.n}</span>${lr ? '<small class="lrn">geleerd</small>' : ''}`;
    b.onclick = () => { S.music = m.id; save(); renderMusic(); if (M.on) switchMusicNow(); };
    g.appendChild(b);
  }
}

function switchMusicNow() { // andere modus tijdens de show: meteen overschakelen
  const L = LOOK;
  if (L.fx === 'mic') send(V().mic(false));
  if (L.fx) { L.fx = 0; if (simCur) simStop(); }
  L.calmFx = 0; L.barN = 0; L.dropBar = 0; L.song = null; PRO.key = ''; PRO.scene = null;
  L.target = nextBase(true); L.base = L.target; L.white = 0;
  M.sendT = 0; outColor(L.base.map(v => v * (L.dim ?? 1)));
}
// --- analyse ---
function makeAnalyzer(ctx, an) {
  const N = an.frequencyBinCount, hz = ctx.sampleRate / an.fftSize;
  const fdb = new Float32Array(N), prev = new Float32Array(N), td = new Float32Array(an.fftSize);
  const range = (a, b) => [Math.max(1, Math.round(a / hz)), Math.min(N - 1, Math.round(b / hz))];
  const bands = { low: range(40, 140), mid: range(180, 2500), high: range(5000, 12000) };
  const hist = { low: [], mid: [], high: [] }, lastOn = { low: 0, mid: 0, high: 0 }, prevFlux = { low: 0, mid: 0, high: 0 };
  const A = { peak: 1e-4, env: 0, shortE: 0, longE: 0, quietSince: 0, wasQuiet: false,
    // tempo
    oenv: new Float32Array(800), oT0: 0, oIdx: -1, bpm: 0, period: 0.5, conf: 0, lastTempo: 0, cand: 0,
    anchor: 0, nextBeat: 0, lastFire: 0, beatN: 0, off: 0 };
  A.frame = t => {
    an.getFloatFrequencyData(fdb); an.getFloatTimeDomainData(td);
    const ev = {};
    for (const k in bands) {
      const [a, b] = bands[k]; let f = 0, en = 0;
      for (let i = a; i <= b; i++) { const m = Math.pow(10, fdb[i] / 20); en += m; const d = m - prev[i]; if (d > 0) f += d; }
      if (k === 'low') { A.lowS = (A.lowS || en) + (en - (A.lowS || en)) * 0.08; A.lowL = (A.lowL || en) + (en - (A.lowL || en)) * 0.003; }
      f /= (b - a + 1);
      const h = hist[k]; h.push(f); if (h.length > 90) h.shift();
      const mean = h.reduce((s, x) => s + x, 0) / h.length, sd = Math.sqrt(h.reduce((s, x) => s + (x - mean) ** 2, 0) / h.length);
      const kf = 2.4 - S.sens / 100 * 1.6;
      const gap = k === 'low' ? 0.18 : k === 'mid' ? 0.12 : 0.08;
      ev[k] = prevFlux[k] > mean + kf * sd && prevFlux[k] > f && prevFlux[k] > 1e-5 && t - lastOn[k] > gap;
      if (k === 'low' && ev[k] && en < A.lowL * 0.5) ev[k] = false; // geen echte bas: geen kick
      if (ev[k]) lastOn[k] = t;
      if (k === 'low') ev.lowStrength = sd ? (prevFlux[k] - mean) / sd : 0;
      prevFlux[k] = f;
      if (k === 'low') pushOnset(t, Math.max(0, f - mean));
    }
    if (ev.mid && !ev.low && !ev.high) { ev.word = true; if (t - (A.lastWord || -9) > 1.5) ev.line = true; A.lastWord = t; }
    ev.sing = t - (A.lastWord || -9) < 0.7;
    for (let i = 0; i < N; i++) prev[i] = Math.pow(10, fdb[i] / 20);
    let rms = 0; for (let i = 0; i < td.length; i++) rms += td[i] * td[i]; rms = Math.sqrt(rms / td.length);
    A.peak = Math.max(rms, A.peak * 0.9993, 1e-4);
    const lv = Math.min(1, rms / A.peak);
    A.env = lv > A.env ? A.env + (lv - A.env) * 0.6 : A.env * 0.93 + lv * 0.07;
    A.shortE += (rms - A.shortE) * 0.05; A.longE += (rms - A.longE) * 0.004;
    ev.level = lv;
    // rustig / drop
    const quiet = A.shortE < A.longE * 0.6 || A.lowS < A.lowL * 0.45; // zachter, of de bas valt weg
    if (quiet) { if (!A.quietSince) A.quietSince = t; if (t - A.quietSince > 2) A.wasQuiet = true; } else A.quietSince = 0;
    ev.quiet = quiet && t - A.quietSince > 1;
    ev.drop = false;
    if (A.wasQuiet && ev.low && !quiet && A.lowS > A.lowL * 0.8) { ev.drop = true; A.wasQuiet = false; }
    A.dim = 1; // vaste felheid: de microfoon weet niet zeker wanneer een drop komt, dus niet zelf dimmen
    // tempo elke halve seconde opnieuw schatten
    if (t - A.lastTempo > 0.5) { A.lastTempo = t; estimateTempo(t); }
    // beat: voorspeld raster als het tempo zeker is, anders direct op de kick
    ev.beat = false;
    if (A.conf > 0.35) A.lastGood = t;
    if (A.bpm && (A.conf > 0.35 || t - (A.lastGood || -99) < 16)) { // tempo bekend: raster loopt door, ook in rustige stukken
      if (!A.anchor) A.anchor = t;
      if (ev.low) { // raster bijsturen op echte kicks
        const k = Math.round((t - A.anchor) / A.period), err = (t - A.anchor) / A.period - k;
        const kt = t - 0.035; // detectie loopt ~35 ms achter op de echte kick
        if (Math.abs(err) < 0.22) { A.off = 0; A.anchor = A.anchor + k * A.period + (kt - A.anchor - k * A.period) * 0.5; }
        else if (!ev.quiet && ++A.off >= 3) { A.off = 0; A.anchor = kt; } // pas na 3 kicks naast het raster opnieuw beginnen
        if (Math.abs(err) < 0.22 || A.off === 0) {
          if (t - A.lastFire > A.period * 0.5) ev.beat = true; // deze beat was nog niet verstuurd
          A.nextBeat = A.anchor + Math.ceil((t + LAT - A.anchor) / A.period + 0.01) * A.period;
        }
      }
      if (!A.nextBeat || A.nextBeat < t - A.period) A.nextBeat = A.anchor + Math.ceil((t - A.anchor) / A.period) * A.period;
      if (!ev.beat && t >= A.nextBeat - LAT) { ev.beat = true; A.nextBeat += A.period; }
    } else if (ev.low && !ev.quiet) ev.beat = true;
    if (ev.beat) { if (t - A.lastFire < A.period * 0.45 && A.bpm) ev.beat = false; else { A.lastFire = t; A.beatN++; } }
    ev.bar = ev.beat && A.beatN % 4 === 1;
    return ev;
  };
  function pushOnset(t, v) { // onset-sterkte in vakjes van 10 ms (laatste 8 seconden)
    if (A.oIdx < 0) { A.oT0 = t; A.oIdx = 0; }
    const idx = Math.floor((t - A.oT0) * 100);
    while (A.oIdx < idx) { A.oIdx++; A.oenv[A.oIdx % 800] = 0; }
    A.oenv[idx % 800] = Math.max(A.oenv[idx % 800], v);
  }
  function estimateTempo() {
    const L = 600; if (A.oIdx < L) return;
    const x = new Float32Array(L); let mean = 0;
    for (let i = 0; i < L; i++) { x[i] = A.oenv[(A.oIdx - L + 1 + i) % 800]; mean += x[i]; } mean /= L;
    for (let i = 0; i < L; i++) x[i] -= mean;
    let best = 0, bl = 0, sum = 0, n = 0; const ac = [];
    for (let lag = 32; lag <= 100; lag++) { // 60..187 BPM
      let s = 0; for (let i = lag; i < L; i++) s += x[i] * x[i - lag];
      const bpm = 6000 / lag, w = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2);
      ac[lag] = s * w; sum += Math.abs(ac[lag]); n++;
      if (ac[lag] > best) { best = ac[lag]; bl = lag; }
    }
    if (!bl || best <= 0) { A.conf *= 0.8; return; }
    const y0 = ac[bl - 1] ?? best, y2 = ac[bl + 1] ?? best, d = (y0 - y2) / (2 * (y0 - 2 * best + y2) || 1);
    const lag = bl + Math.max(-0.5, Math.min(0.5, d)), bpm = 6000 / lag, conf = Math.min(1, best / (sum / n) / 6);
    if (A.bpm && Math.abs(bpm / A.bpm - 1) < 0.04) { A.bpm = A.bpm * 0.8 + bpm * 0.2; A.conf = A.conf * 0.7 + conf * 0.3; }
    else if (A.cand && Math.abs(bpm / A.cand - 1) < 0.04) { A.bpm = bpm; A.conf = conf; A.cand = 0; }
    else { A.cand = bpm; A.conf *= 0.85; }
    if (A.bpm) A.period = 60 / A.bpm;
  }
  return A;
}

// --- licht maken uit de analyse ---
const LOOK = { base: [0, 200, 255], target: [0, 200, 255], hue: Math.random(), pulse: 0, white: 0, dropUntil: 0, pi: 0 };
function vibe(A) { // sfeer 0 (droevig) .. 1 (vrolijk): uit het nummer, anders uit wat de microfoon hoort
  const T = SP.track;
  if (A?.kind === 'sp' && T?.mood != null) return moodAt(T, spPos(), A.part);
  LOOK.vb = LOOK.vb ?? 0.55; const now = clamp(0.35 + (A?.env || 0.5) * 0.5 + (A?.bpm > 120 ? 0.1 : A?.bpm && A.bpm < 90 ? -0.12 : 0), 0, 1);
  LOOK.vb += (now - LOOK.vb) * 0.002; return LOOK.vb;
}
function nextBase(big) {
  const pal = S.music === 'spotify' && SP.palette.length >= 2 ? SP.palette : null; // hoeskleuren alleen in die modus
  if (pal) { LOOK.pi = (LOOK.pi + 1) % pal.length; return pal[LOOK.pi]; }
  if (S.music === 'slim') { // kleuren passen bij de sfeer
    const md = vibe(M.A); LOOK.sh = (LOOK.sh || 0) + (big ? 0.37 : 0.13);
    const st = M.A?.part === 'intro' || M.A?.part === 'break' || M.A?.part === 'outro' ? 0.92 : 1; // rustige stukken: iets zachter, niet bleek
    if (md < 0.4) return hsv(0.56 + Math.abs((LOOK.sh % 2) - 1) * 0.2, 0.88 * st, 1); // droevig: blauw tot paars
    if (md < 0.64) { LOOK.sb = LOOK.sb ?? Math.random(); return hsv((LOOK.sb + (Math.abs((LOOK.sh % 2) - 1) - 0.5) * 0.42 + 1) % 1, st, 1); } // rustig: kleuren dicht bij elkaar
  }
  LOOK.hue = (LOOK.hue + (big ? 0.381966 : 0.09 * (Math.random() < 0.5 ? -1 : 1)) + 1) % 1;
  return hsv(LOOK.hue, 1, 1);
}
const SHOW = { // bewegende effecten uit de lamp zelf (nummers uit Magic-Lantern)
  calm: [199, 39, 3, 23],                       // 7-Color Gradual, Water, Trans, Tail
  hype: [196, 77, 103, 83, 181, 57, 104, 84],   // Strobe, Race, Running, Wave, Flush, Close, Run Back, Wave Back
};
const SHOW_ALL = { calm: [199, 39, 40, 3, 4, 23, 24, 212], hype: [196, 77, 78, 103, 104, 83, 84, 181, 182, 187, 188, 57, 58, 193] };
function songShow(A) { // eigen show per nummer: zelfde nummer = zelfde show
  const key = SP.track?.id || 'bpm' + Math.round((A.bpm || 120) / 2);
  if (LOOK.song === key) return; LOOK.song = key;
  let h = 2166136261; for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
  const pick = (l, n) => l.map(v => [rnd(), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  SHOW.calm = pick(SHOW_ALL.calm, 3); SHOW.hype = pick(SHOW_ALL.hype.filter(x => S.music !== 'slim' || (x !== 196 && x !== 212)), 6); LOOK.sb = rnd();
  const md = SP.track?.mood ?? 0.55, hs = md < 0.4 ? [0.56, 0.66, 0.76] : md < 0.64 ? [LOOK.sb, (LOOK.sb + 0.12) % 1, (LOOK.sb + 0.88) % 1] : null;
  const extra = [79, 80, 81, 82, 85, 86, 87, 88, 183, 184, 185, 194, 195, 105, 106, 107, 108, 59, 60, 61, 62, 41, 42, 43, 44, 5, 6, 7, 8, 197, 198];
  SHOW.many = pick([...SHOW_ALL.hype.filter(x => x !== 212), ...extra, ...themeFx([LOOK.sb, (LOOK.sb + 0.33) % 1, (LOOK.sb + 0.66) % 1])], 16);
  SHOW.calmMany = pick([...SHOW_ALL.calm, 41, 42, 43, 44, 45, 47, 49, 51, 53, 200, 201, 202, 203, 204], 6);
  if (hs) { const tf = themeFx(hs, S.music === 'slim'); if (tf.length >= 4) SHOW.many = pick([...tf, ...tf, ...SHOW.many], 16); if (tf.length >= 2) { SHOW.hype = pick(tf, Math.min(6, tf.length)); SHOW.calm = tf.filter(id => window.MELK_FX.Water.some(x => x[0] === id) || window.MELK_FX.Flow.some(x => x[0] === id)).slice(0, 3); if (!SHOW.calm.length) SHOW.calm = SHOW.hype.slice(0, 2); } }
  LOOK.hue = rnd(); LOOK.fillEvery = [4, 8, 8, 16][Math.floor(rnd() * 4)];
}

// lampeffecten kiezen die bij de kleuren van het nummer passen (i.p.v. altijd regenboog)
const LETTER_H = { R: 0, O: 0.07, Y: 0.13, G: 0.33, C: 0.52, B: 0.67, P: 0.78 };
function themeFx(hues, soft) {
  if (!V().melk || !window.MELK_FX || !hues?.length) return [];
  const out = [], hd = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
  for (const cat of ['Water', 'Flow', 'Tail', 'Curtain', 'Basic', 'Run', 'RunBack']) for (const [id, name] of window.MELK_FX[cat] || []) {
    if (/7-Color|6-Color|Auto|Magic|Strobe|Energy|Marquee/.test(name)) continue;
    if (soft && /Jump|Running|Run Back|Race/.test(name)) continue; // zacht: geen effecten met donkere gaten of harde sprongen
    const cols = simColors(name).split('').filter(c => c !== 'W');
    if (!cols.length || cols.includes('K')) continue;
    if (!cols.every(c => hues.some(h => hd(LETTER_H[c], h) <= 0.085))) continue;
    out.push({ id, sc: new Set(cols).size + (/Water|Flow|Wave|Tail/.test(name) ? 0.5 : 0) });
  }
  return out.sort((a, b) => b.sc - a.sc).map(x => x.id);
}
function showEffect(id, A, boost = 0) {
  const spd = clamp((A.bpm ? Math.round((A.bpm - 60) / 1.2 + 20) : 70) + boost, 15, 100);
  send(V().effect(id)); send(V().speed(spd)); LOOK.fx = id; const fi = fxInfo(id); simStart(fi.name, fi.cat);
}
function lightFrame(ev, t, dt, A) {
  if (S.music === 'pro') return proFrame(ev, t, dt, A);
  if (S.music === 'gek') return gekFrame(ev, t, dt, A);
  if (S.music === 'slim' && A.kind === 'sp' && SP.track?.choreo && SP.track.playing) return choreoFrame(ev, t, dt, A, SP.track, true); // geleerd: clubshow
  if (S.music === 'slim' && LOOK.fx && (vibe(A) < 0.4 || beatsToDrop(A) <= 16) && (ev.beat || ev.quiet)) { if (LOOK.fx === 'mic') send(V().mic(false)); if (simCur) simStop(); LOOK.fx = 0; LOOK.calmFx = 0; }
  if ((S.music === 'slim' || S.music === 'spotify') && V().melk && !(S.music === 'slim' && (vibe(A) < 0.4 || beatsToDrop(A) <= 16))) { // hele show: kleuren op de beat + bewegende lampeffecten
    songShow(A);
    const L = LOOK, inDrop = t < L.dropUntil;
    if (ev.drop) { L.dropUntil = t + A.period * 32; L.dropBar = 0; L.fx = 0; L.white = 1; L.pulse = 1; L.target = nextBase(true); }
    if (ev.bar) L.barN = (L.barN || 0) + 1;
    let want = 0, boost = 0; // 0 = kleuren, anders een lampeffect
    const many = (S.music === 'slim' && SHOW.many?.length) ? SHOW.many : SHOW.hype, b = L.barN || 0;
    if (inDrop) { // drop: elke maat een ander effect, elke 4e maat harde kleur-hits
      if (ev.bar) L.dropBar++;
      if (L.dropBar >= 1 && L.dropBar % 4 !== 0) { want = S.showLampMic && V().mic && L.dropBar % 8 === 7 ? 'mic' : many[(L.dropBar + b) % many.length]; boost = 15; }
    } else if (ev.quiet) { want = (SHOW.calmMany || SHOW.calm)[Math.floor(b / 4) % (SHOW.calmMany || SHOW.calm).length]; boost = -12; } // rustig: elke 4 maten een ander rustig effect
    else if (S.music === 'slim' && A.part === 'chorus') { if (b % 2 === 1) { want = many[(b >> 1) % many.length]; boost = 8; } } // refrein: maat kleur, maat effect
    else if (S.music === 'slim') { if (b % 4 >= 2) want = many[(b >> 1) % many.length]; } // couplet: 2 maten kleur, 2 maten effect
    else if (b % (L.fillEvery || 8) === (L.fillEvery || 8) - 1) want = SHOW.hype[Math.floor(b / (L.fillEvery || 8)) % SHOW.hype.length];
    if (!ev.quiet) L.calmFx = 0;
    if (want) { if (L.fx !== want && (ev.bar || ev.drop || !L.fx || (ev.quiet && ev.beat))) { if (L.fx === 'mic') send(V().mic(false)); if (want === 'mic') { L.fx = 'mic'; L.micN = ((L.micN || 0) + 1) % MIC_STYLES.length; lampMicOn(L.micN); simStart('7-Color Strobe', 'Basic'); } else showEffect(want, A, boost); } return null; }
    if (L.fx && !ev.beat) return null; // wacht met terugschakelen tot de volgende beat
    if (L.fx && simCur) simStop();
    if (L.fx === 'mic') send(V().mic(false));
    L.fx = 0;
  }
  return colorFrame(ev, t, dt, A);
}
function voxOut(ev, t, dt, A) { // laatste stap: zang-tint + wit + vaste felheid
  const L = LOOK;
  if (S.music === 'slim' || S.music === 'pro' || S.music === 'spotify') {
    const [bh] = rgb2hsv(...L.base), sad = (SP.track?.mood ?? 0.55) < 0.4 && A.kind === 'sp';
    if (ev.line) { L.vh = (bh + (sad ? 0.1 : 0.5) + (Math.random() - 0.5) * 0.06 + 1) % 1; L.va = 0.62; } // nieuwe zinsregel: tegenkleur zwelt op
    else if (ev.word && L.vh != null) { L.va = Math.max(L.va || 0, 0.34); L.vw = -(L.vw || 0.03); L.vh = (L.vh + L.vw + 1) % 1; } // elk woord: kleine tik
    L.va = (L.va || 0) * Math.exp(-dt / 0.32);
    if (ev.sing) L.va = Math.max(L.va, 0.14); // tijdens zingen blijft er een vleugje van de zangkleur
  } else L.va = 0;
  let c = L.va > 0.01 && L.vh != null ? mix(L.base, hsv(L.vh, 0.9, 1), L.va) : L.base;
  const mx = Math.max(...c); if (mx > 8) c = c.map(v => v * 255 / mx); // mengen van kleuren mag de lamp niet donkerder maken
  L.dim = L.dim ?? 1; let wd = A.dim ?? 1;
  if (S.music === 'pro') { const T = A.kind === 'sp' ? SP.track : null, p = T ? spPos() : 99, d = T ? T.dur / 1000 : 1e9; if (p > 4 && p < d - 10) wd = Math.max(wd, 0.8); } // Pro: altijd fel
  L.dim = ev.drop ? 1 : L.dim + (wd - L.dim) * (1 - Math.exp(-dt / (wd < L.dim ? 0.35 : 0.15)));
  return mix(c, [255, 255, 255], L.white).map(v => v * L.dim);
}
function colorFrame(ev, t, dt, A) {
  const L = LOOK, per = A.bpm ? A.period : 0.45, inDrop = t < L.dropUntil;
  if (ev.drop) { L.dropUntil = t + per * 32; L.white = 1; L.pulse = 1; L.target = nextBase(true); log('DROP'); }
  switch (S.music) {
    case 'slim': case 'spotify':
      const left = beatsToDrop(A), md0 = vibe(A);
      if (ev.beat) { L.sbt = t; L.soff = false; L.srk = -1; }
      const sph = L.sbt != null ? (t - L.sbt) / per : 0;
      if (left <= 16 && left > 0 && md0 >= 0.4) { // opbouw: kleur-roll die steeds sneller gaat, laatste halve tel zwart
        if (left <= 0.5) { L.base = [0, 0, 0]; L.target = nextBase(true); return [0, 0, 0]; }
        const div = Math.min(Math.max(1, Math.floor(7 * per)), left <= 4 ? 4 : left <= 8 ? 2 : 1), k = Math.floor(sph * div);
        if (k !== L.srk) { L.srk = k; L.target = nextBase(k % 2 === 0); L.base = L.target; L.force = true; }
        return voxOut(ev, t, dt, A);
      }
      const wild = (inDrop || A.part === 'drop' || A.part === 'chorus') && md0 >= 0.4;
      if (wild && !L.soff && sph >= 0.5 && L.sbt != null) { L.soff = true; const [h] = rgb2hsv(...L.target); L.target = hsv((h + 0.5) % 1, 1, 1); L.base = L.target; L.force = true; } // offbeat: tegenkleur-flick
      if (ev.beat && wild) { L.pulse = 1; L.target = nextBase(true); L.base = L.target; } // drop/refrein: elke tel een harde nieuwe kleur
      else if (ev.beat) { // tempo van wisselen past bij de sfeer
        L.pulse = 1; const md = vibe(A);
        if (md < 0.4) { if (ev.bar) L.target = nextBase(false); }
        else if (md > 0.64) { if (ev.bar || inDrop || A.beatN % 2 === 0) L.target = nextBase(ev.bar || inDrop); else L.target = nextBase(false); }
        else if (ev.bar || inDrop) L.target = nextBase(true); else if (A.beatN % 2 === 0) L.target = nextBase(false);
      }
      // geen witte flitsen midden in de drop: felheid blijft gelijk
      if (ev.quiet) { L.hue = (L.hue + dt * 0.03) % 1; L.target = SP.palette.length ? L.target : hsv(L.hue, 1, 1); }
      break;
    case 'kleur': if (ev.beat) { L.pulse = 1; L.target = nextBase(true); } break;
    case 'regenboog': L.hue = (L.hue + dt * (0.04 + A.env * 0.25)) % 1; L.target = hsv(L.hue, 1, 1); if (ev.beat) L.pulse = 1; break;
    case 'flits': L.target = S.color; if (ev.beat) { L.white = 1; L.pulse = 1; } break;
  }
  const snap = ev.beat ? 0.85 : 1 - Math.exp(-dt / 0.25);
  L.base = mix(L.base, L.target, snap);
  L.pulse *= Math.exp(-dt / (per * (inDrop ? 0.22 : 0.38)));
  L.white *= Math.exp(-dt / 0.09);
  // vaste felheid (balk); alleen bij in-/uitfaden en vlak voor een drop anders
  return voxOut(ev, t, dt, A);
}


// ---------- Pro: kijkt naar alles (toonsoort, tempo, tekst, opbouw, volume) ----------
const SAD_W = new Set('cry crying cried cries tears tear alone lonely goodbye miss missing missed hurt hurts hurting pain broken break breaking die dying dead death lost lose losing sorry cold rain sad sadness empty gone leave leaving left fall falling dark darkness grave bleed bleeding scars regret without ghost heartbreak heartache forget apart lie lies hate wrong mistake tired sleep pray funeral huil huilen huilt tranen traan alleen eenzaam afscheid mis missen pijn kapot gebroken dood verloren koud regen verdriet leeg nooit donker spijt zonder vergeet triest'.split(' '));
const HAPPY_W = new Set('dance dancing party happy smile smiling sun sunshine tonight fun celebrate alive free high shine jump club summer wild crazy fire bounce move shake hands up loud feeling good gold dansen dans feest blij lach lachen zon zomer vanavond vrij leven springen'.split(' '));
function lyricMood(lrc, plain) { // per regel: hoeveel droevige / vrolijke woorden
  const lines = [];
  if (lrc) for (const ln of lrc.split('\n')) { const m = ln.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/); if (m) lines.push({ t: +m[1] * 60 + +m[2], x: m[3] }); }
  else if (plain) plain.split('\n').forEach(x => lines.push({ t: null, x }));
  if (!lines.length) return null;
  let H = 0, Sd = 0;
  for (const l of lines) { let h = 0, sd = 0; for (const w of l.x.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/)) { if (SAD_W.has(w)) sd++; if (HAPPY_W.has(w)) h++; } l.h = h; l.s = sd; H += h; Sd += sd; }
  return { all: (H - Sd) / (H + Sd + 4), lines: lines.filter(l => l.t != null && (l.h || l.s)) };
}
function fft(re, im) { // radix-2, in place
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const u = i + k, v = u + len / 2, tr = re[v] * cr - im[v] * ci, ti = re[v] * ci + im[v] * cr; re[v] = re[u] - tr; im[v] = im[u] - ti; re[u] += tr; im[u] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
}
const KEY_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], KEY_MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function keyFromChroma(ch) {
  const corr = (p, r) => { const mx = ch.reduce((a, b) => a + b) / 12, mp = p.reduce((a, b) => a + b) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { const a = ch[(i + r) % 12] - mx, b = p[i] - mp; n += a * b; da += a * a; db += b * b; } return n / Math.sqrt(da * db || 1); };
  const all = []; for (let r = 0; r < 12; r++) { all.push({ tonic: r, minor: false, c: corr(KEY_MAJ, r) }); all.push({ tonic: r, minor: true, c: corr(KEY_MIN, r) }); }
  all.sort((a, b) => b.c - a.c);
  const majBest = all.find(x => !x.minor).c, minBest = all.find(x => x.minor).c;
  return { tonic: all[0].tonic, minor: all[0].minor, conf: +clamp((Math.abs(minBest - majBest)) * 4 + (all[0].c - 0.5), 0, 1).toFixed(2) };
}
async function songKey(T, url) { // toonsoort uit het fragment: mineur klinkt meestal droeviger
  const ck = 'licht_key_' + T.id;
  try { const c = JSON.parse(localStorage.getItem(ck) || 'null'); if (c) { T.key = c; return songMix(T); } } catch {}
  try {
    const sr = 11025, au = await new OfflineAudioContext(1, 1, sr).decodeAudioData(await (await fetch(url)).arrayBuffer());
    const c = new OfflineAudioContext(1, Math.floor(au.duration * sr), sr), src = c.createBufferSource(); src.buffer = au; src.connect(c.destination); src.start();
    const x = (await c.startRendering()).getChannelData(0), N = 4096, ch = new Array(12).fill(0), win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
    for (let o = 0; o + N <= x.length; o += N) {
      const re = new Float32Array(N), im = new Float32Array(N); for (let i = 0; i < N; i++) re[i] = x[o + i] * win[i]; fft(re, im);
      const fr = new Array(12).fill(0);
      for (let k = Math.ceil(65 / sr * N); k < 2000 / sr * N; k++) { const f = k * sr / N, pc = ((Math.round(12 * Math.log2(f / 261.63)) % 12) + 12) % 12; fr[pc] += Math.log1p(Math.hypot(re[k], im[k]) * 10); }
      const mx = Math.max(...fr) || 1; fr.forEach((v, i) => ch[i] += v / mx);
    }
    T.key = keyFromChroma(ch); localStorage.setItem(ck, JSON.stringify(T.key)); log('toonsoort', T.name, T.key.minor ? 'mineur' : 'majeur', T.key.conf);
    if (SP.track === T) songMix(T);
  } catch (e) { log('toonsoort', e.message); }
}
function songMood(T) { // 0 = droevig/rustig, 1 = vrolijk/energiek
  let m = 0.55;
  if (T.key) m += (T.key.minor ? -0.17 : 0.1) * (0.4 + 0.6 * T.key.conf);
  const b = T.bpm || 0; if (b) m += b < 80 ? -0.16 : b < 96 ? -0.08 : b > 124 ? 0.1 : 0;
  if (T.lyr) m += clamp(T.lyr.all * 0.35, -0.22, 0.18);
  if (T.energy) { const av = T.energy.reduce((a, v) => a + v, 0) / T.energy.length; m += (av - 0.55) * 0.3; }
  return +clamp(m, 0, 1).toFixed(2);
}
function moodAt(T, pos, part) { // sfeer op deze plek: nummer + tekst van dit moment + stuk
  let m = T?.mood ?? 0.55;
  if (T?.lyr?.lines?.length) { let h = 0, sd = 0; for (const l of T.lyr.lines) if (Math.abs(l.t - pos) < 14) { h += l.h; sd += l.s; } m += clamp((h - sd) / (h + sd + 2), -1, 1) * 0.12; }
  m += { drop: 0.12, chorus: 0.06, break: -0.06, intro: -0.04, outro: -0.06 }[part] || 0;
  return clamp(m, 0, 1);
}
const PRO = { scene: null, key: '', hi: 0, nextAt: 0 };
function proScene(part, mood, seed) { // hoe dit stuk eruitziet: een palet van duidelijk verschillende kleuren
  const r = (k => () => ((k = Math.imul(k ^ (k >>> 15), 2246822507) ^ Math.imul(k ^ (k >>> 13), 3266489909)) >>> 0) / 4294967296)(seed | 0 || 1);
  const sad = mood < 0.4, happy = mood > 0.64, calm = part === 'intro' || part === 'break' || part === 'outro';
  const w = x => ((x % 1) + 1) % 1, b = sad ? 0.5 + r() * 0.1 : r();
  const pal = (sad ? [b, b + 0.14, b + 0.28, b + 0.4] : happy ? [b, b + 0.33, b + 0.66, b + 0.17, b + 0.5] : [b, b + 0.2, b + 0.5, b + 0.72]).map(w);
  for (let i = pal.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pal[i], pal[j]] = [pal[j], pal[i]]; }
  let rate;
  if (calm) rate = sad ? 'bar' : 'beat2';
  else if (part === 'verse') rate = sad ? 'beat2' : 'beat';
  else if (part === 'chorus') rate = sad ? 'beat' : 'off';
  else rate = sad ? 'off' : 'off'; // drop
  let fx = 0;
  if (V().melk && !sad) fx = part === 'drop' ? 'hype' : part === 'chorus' && happy ? 'fill' : 0;
  return { pal, rate, fx, sad, happy, calm, part, flash: part === 'drop' && !sad, base: pal[0], sat: 1 };
}
function proFrame(ev, t, dt, A) {
  const L = LOOK, T = A.kind === 'sp' ? SP.track : null, pos = T ? spPos() : t;
  if (T?.choreo && T.playing) return choreoFrame(ev, t, dt, A, T); // geleerd nummer: vooraf uitgeschreven clubshow
  const part = A.part || (t < L.dropUntil ? 'drop' : ev.quiet ? 'break' : 'verse');
  if (part === 'drop' && PRO.mc && PRO.mc !== 's') { PRO.gek = true; return gekFrame(ev, t, dt, A); } // energieke drop: hardstyle-flitsen
  if (PRO.gek) { PRO.gek = false; PRO.key = ''; if (L.fx) { if (simCur) simStop(); L.fx = 0; } }
  const mood = T ? moodAt(T, pos, part) : clamp(0.35 + A.env * 0.5 + (A.bpm > 120 ? 0.1 : A.bpm && A.bpm < 90 ? -0.12 : 0), 0, 1);
  const per = A.bpm ? A.period : 0.5;
  PRO.mood = PRO.mood == null || PRO.song !== (T?.id || '') ? mood : PRO.mood + (mood - PRO.mood) * (1 - Math.exp(-dt / (T ? 2 : 10))); PRO.song = T?.id || '';
  const mc = PRO.mc || 'm', mo = PRO.mood; PRO.mc = mo < (mc === 's' ? 0.44 : 0.38) ? 's' : mo > (mc === 'h' ? 0.6 : 0.66) ? 'h' : 'm'; // niet heen en weer springen
  // nieuw stuk: wisselen precies op de eerste tel van de maat (of meteen bij een drop)
  const sk = part + '|' + PRO.mc + '|' + (T?.id || '');
  if (sk !== PRO.key && (ev.bar || ev.drop || !PRO.scene || (part === 'drop' && ev.beat))) {
    const firstScene = !PRO.scene; PRO.key = sk; PRO.n = (PRO.n || 0) + 1;
    let h = 2166136261; for (const ch of (T?.id || 'mic') + part + PRO.n) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    PRO.scene = proScene(part, PRO.mc === 's' ? 0.3 : PRO.mc === 'h' ? 0.75 : 0.52, h); PRO.hi = 0; PRO.bars = 0;
    if (!firstScene) { L.target = hsv(PRO.scene.base, PRO.scene.sat, 1); if (ev.bar || ev.drop) L.base = L.target; }
    if (PRO.scene.flash) L.white = 1;
    log('pro', part, 'sfeer', PRO.mood.toFixed(2), PRO.scene.rate);
  }
  const sc = PRO.scene;
  // opbouw naar een drop/refrein: kleuren wisselen steeds sneller (maat -> tel -> halve tel)
  let build = 0;
  if (T?.map) { const nx = T.map.find(x => x.t > pos && (x.k === 'drop' || x.k === 'chorus')), prev = T.map.filter(x => x.t <= pos).pop(); if (nx && prev && prev.k !== nx.k && prev.k !== 'drop') { const left = (nx.t - pos) / per; if (left < 16) build = left < 4 ? 3 : left < 8 ? 2 : 1; } }
  if (ev.bar) PRO.bars++;
  // lampeffect: bij drop na 2 maten bewegen, in een vrolijk refrein elke 8 maten een bewegende maat
  let want = 0;
  if (sc.fx === 'hype' && PRO.bars >= 2 && !build) { songShow(A); want = SHOW.hype[(PRO.bars >> 1) % SHOW.hype.length]; }
  else if (sc.fx === 'fill' && PRO.bars % 8 === 7) { songShow(A); want = SHOW.hype[(PRO.bars >> 3) % SHOW.hype.length]; }
  if (want) { if (L.fx !== want && (ev.beat || !L.fx)) showEffect(want, A); return null; }
  if (L.fx && !ev.beat) return null;
  if (L.fx) { if (simCur) simStop(); L.fx = 0; }
  const step = () => { PRO.hi++; L.target = hsv(sc.pal[PRO.hi % sc.pal.length], 1, 1); };
  const rate = build === 3 ? 'half' : build === 2 ? 'beat' : build === 1 && sc.rate !== 'beat' ? 'beat2' : sc.rate;
  if (ev.beat) {
    L.pulse = 1;
    if (rate === 'beat' || rate === 'half' || rate === 'off' || (rate === 'beat2' && A.beatN % 2 === 0) || (rate === 'bar' && ev.bar) || (rate === '2bar' && ev.bar && PRO.bars % 2 === 0)) step();
    if (rate === 'half' || rate === 'off') PRO.halfAt = t + per / 2;
  }
  if (rate === 'off' && PRO.halfAt && t >= PRO.halfAt - LAT) { PRO.halfAt = 0; const [h] = rgb2hsv(...L.target); L.target = hsv((h + 0.5) % 1, 1, 1); L.base = L.target; L.force = true; } // offbeat: tegenkleur
  if (rate === 'half' && PRO.halfAt && t >= PRO.halfAt - LAT) { PRO.halfAt = 0; step(); L.force = true; }
  if (sc.flash && ev.mid && t < L.dropUntil) L.white = Math.max(L.white, 0.45);
  if (ev.drop) { L.dropUntil = t + per * 32; L.white = sc?.sad ? 0.4 : 1; }
  const snap = ev.beat ? (sc.calm ? 0.35 : 0.9) : 1 - Math.exp(-dt / (sc.calm ? 0.45 : 0.12));
  L.base = mix(L.base, L.target, snap);
  L.pulse *= Math.exp(-dt / (per * 0.38)); L.white *= Math.exp(-dt / (sc.sad ? 0.25 : 0.09));
  return voxOut(ev, t, dt, A);
}

function bgOn(on) { if (NATIVE) capPlug('Preferences')?.set({ key: 'showOn', value: on ? '1' : '0' }).catch(() => {}); } // show laten doorlopen op de achtergrond

// ---------- clubshow: als een nummer geleerd is wordt de hele show vooraf uitgeschreven ----------
// zoals een lichtontwerper: per frase van 8 maten een look, opbouw die steeds sneller gaat,
// 1 tel zwart vlak voor de drop, op de drop een witte klap, daarna kleur-hits en lampeffecten om en om
function makeChoreo(T) {
  if (!T?.map || !T.bpm || !T.dur || !(learnPct(T) >= 100 || T.bzGrid)) return null;
  const per = 60 / T.bpm, dur = T.dur / 1000;
  const nB = T.beats ? T.beats.length : Math.floor((dur - (T.phase || 0)) / per);
  const bt = i => T.beats ? T.beats[Math.min(i, nB - 1)] : (T.phase || 0) + i * per;
  const isDown = i => T.downs ? T.downs.has(i) : i % 4 === 0;
  const beatAt = t => { let lo = 0, hi = nB - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (bt(m) <= t) lo = m; else hi = m - 1; } return lo; };
  const barAt = t => { let i = beatAt(t - per * 0.5); for (let j = 0; j < 8 && !isDown(i); j++) i++; return i; };
  let h = 2166136261; for (const ch of String(T.id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
  const mood = T.mood ?? 0.55, sad = mood < 0.4, happy = mood > 0.64;
  const h0 = sad ? 0.56 + r() * 0.18 : r(), w = x => ((x % 1) + 1) % 1;
  const P = { // kleurthema van dit nummer
    calm: [h0, w(h0 + 0.06), w(h0 - 0.06)],
    verse: sad ? [h0, w(h0 + 0.08)] : [h0, w(h0 + 0.12), w(h0 - 0.1)],
    chorus: sad ? [h0, w(h0 + 0.1), w(h0 - 0.08)] : happy ? [h0, w(h0 + 0.33), w(h0 + 0.66)] : [h0, w(h0 + 0.18), w(h0 + 0.5)],
    drop: sad ? [w(h0 + 0.05), w(h0 - 0.12)] : [h0, w(h0 + 0.5)],
  };
  const secs = T.map.map((x, i) => ({ k: x.k, b0: i ? barAt(x.t) : 0 })).filter((x, i, a) => !i || x.b0 > a[i - 1].b0);
  secs.forEach((x, i) => { x.b1 = secs[i + 1]?.b0 ?? nB; });
  const fxL = V().melk && !sad ? SHOW_ALL.hype.slice().sort(() => r() - 0.5) : [];
  const cues = []; let drops = 0, choruses = 0;
  secs.forEach((sc, si) => {
    const add = (b0, b1, look, pal, o = {}) => { if (b1 > b0) cues.push({ b0, b1, look, pal, k: sc.k, si, ...o }); };
    if (sc.k === 'drop') {
      const tf = themeFx([...P.drop, ...P.chorus]), pool = tf.length >= 2 ? tf.slice(0, 8).sort(() => r() - 0.5) : fxL;
      const d = drops++, sfx = pool.length ? [pool[(d * 2) % pool.length], pool[(d * 2 + 1) % pool.length]] : [];
      add(sc.b0, Math.min(sc.b1, sc.b0 + 4), sad ? 'bloom' : 'blind', P.drop);
      for (let b = sc.b0 + 4, n = 0; b < sc.b1; b += 16, n++) add(b, Math.min(sc.b1, b + 16), sad ? 'bloom' : sfx.length && n % 2 ? 'fx' : 'hits', P.drop, { fx: sfx[(n >> 1) % 2], acc: !sad });
    } else {
      const c = sc.k === 'chorus' ? choruses++ : 0;
      for (let b = sc.b0, n = 0; b < sc.b1; b += 32, n++) {
        const e = Math.min(sc.b1, b + 32);
        if (sc.k === 'intro' || sc.k === 'break' || sc.k === 'outro') add(b, e, happy && sc.k === 'intro' && n ? 'pulse' : 'wash', P.calm);
        else if (sc.k === 'chorus') add(b, e, 'chase', P.chorus, { acc: !sad && (n % 2 === 1 || c > 0) });
        else add(b, e, n % 2 ? 'pulse2' : 'pulse', P.verse);
      }
    }
  });
  // opbouw: de laatste maten voor een drop of refrein (alleen als het deel ervoor iets anders is)
  for (let s = 1; s < secs.length; s++) {
    const sc = secs[s], pv = secs[s - 1];
    if (!(sc.k === 'drop' || sc.k === 'chorus') || pv.k === sc.k || pv.k === 'drop') continue;
    const L = Math.min(sc.k === 'drop' ? 32 : 16, sc.b0 - pv.b0); if (L < 8) continue;
    const from = sc.b0 - L;
    for (const c of cues) if (c.b1 > from && c.b0 < sc.b0) { if (c.b0 >= from) c.b1 = c.b0; else c.b1 = from; }
    const pvPal = cues.find(c => c.si === s - 1)?.pal || P.verse, toPal = cues.find(c => c.si === s)?.pal || P.chorus;
    cues.push({ b0: from, b1: sc.b0, look: 'build', pal: [pvPal[0], toPal[0], toPal[1] ?? toPal[0]], k: 'build', si: s - 1, black: sc.k === 'drop' && !sad });
  }
  const out = cues.filter(x => x.b1 > x.b0).sort((a, b) => a.b0 - b.b0);
  log('clubshow', T.name || T.id, out.map(x => x.look + '@' + Math.round(bt(x.b0))).join(' '));
  return out;
}
function choreoFrame(ev, t, dt, A, T, soft) { // soft (Slim): geen witte flitsen, alleen op de drop
  const C = T.choreo, L = LOOK, i = Math.max(0, A.beatN || 0);
  if (PRO.cc !== C) { PRO.cc = C; PRO.ci = 0; PRO.cueAt = null; }
  if (!C[PRO.ci] || C[PRO.ci].b0 > i || C[PRO.ci].b1 <= i) PRO.ci = Math.max(0, C.findIndex(x => x.b0 <= i && x.b1 > i));
  const c = C[PRO.ci]; if (!c) return null;
  if (ev.beat) PRO.lastBeatT = t;
  const k = i - c.b0, per = A.period || 0.5, frac = clamp((t - (PRO.lastBeatT ?? t)) / per, 0, 0.999), pal = c.pal, n = pal.length;
  const sat = c.look === 'wash' ? 0.92 : 1; // geen bleke pasteltinten
  if (!soft && c.k === 'drop' && c.look !== 'blind' && (T.mood ?? 0.55) >= 0.45) return gekFrame(ev, t, dt, A); // energieke drop: hardstyle-flitsen
  const col = j => hsv(pal[((j % n) + n) % n], sat, 1), newCue = PRO.cueAt !== c; if (newCue) PRO.cueAt = c;
  // lampeffect
  if (c.look === 'fx' && c.fx && !(soft && (c.fx === 196 || c.fx === 212))) { if (L.fx !== c.fx && (ev.beat || newCue)) { songShow(A); showEffect(c.fx, A); } return null; }
  if (L.fx) { if (!ev.beat && !newCue) return null; if (simCur) simStop(); L.fx = 0; }
  let snapT = 0.12;
  switch (c.look) {
    case 'wash': { const u = (k + frac) / 4, j = Math.floor(u), f = u - j; L.target = mix(col(j), col(j + 1), f * f * (3 - 2 * f)); snapT = 0.4; break; }
    case 'pulse': if (soft ? (ev.bar || newCue) : ((ev.beat && k % 2 === 0) || newCue)) L.target = col(soft ? Math.floor(k / 4) : k >> 1); break;
    case 'pulse2': if ((ev.beat && k % 2 === 0) || newCue) L.target = col(k >> 1); break;
    case 'chase': if (ev.beat || newCue) { L.target = col(k); if (c.acc && !soft && k % 2 === 1) L.white = Math.max(L.white, 0.55); } break;
    case 'blind': if (ev.beat || newCue) { L.target = col(k); if (!soft) L.white = 1; } break;
    case 'fx': case 'hits': if (ev.beat || newCue) { L.target = col(k); if (c.acc && !soft && k % 2 === 1) L.white = Math.max(L.white, 0.5); } break;
    case 'bloom': if (ev.bar || newCue) { L.target = col(k >> 2); if (!soft) L.white = Math.max(L.white, 0.25); } snapT = 0.3; break;
    case 'build': {
      const left = c.b1 - i, len = c.b1 - c.b0;
      if (c.black && left === 1) { L.base = [0, 0, 0]; L.target = col(1); return [0, 0, 0]; } // 1 tel zwart voor de drop
      const step = left > len / 2 ? 2 : left > 4 ? 1 : 0.5; // steeds sneller: halve maat -> tel -> halve tel
      const q = Math.floor((k + frac) / step);
      if (q !== PRO.bq || newCue) { PRO.bq = q; L.target = col(q); if (left <= 4 && !soft) L.white = Math.max(L.white, 0.35); }
      break;
    }
  }
  if (ev.drop) { L.dropUntil = t + per * 32; L.white = (T.mood ?? 0.55) < 0.4 ? 0.4 : 1; }
  const smooth = c.look === 'wash' || c.look === 'bloom';
  L.base = mix(L.base, L.target, smooth ? 1 - Math.exp(-dt / snapT) : ev.beat || newCue ? 0.9 : 1 - Math.exp(-dt / snapT));
  L.white *= Math.exp(-dt / 0.09);
  return voxOut(ev, t, dt, A);
}


// ---------- Gek: hardstyle-show, alles op de kick, offbeat, zang en strobe-rolls ----------
const GEK = {};
function beatsToDrop(A) { // tellen tot de volgende drop/refrein (alleen Spotify kent de opbouw vooraf)
  const T = A.kind === 'sp' ? SP.track : null; if (!T?.map) return 99;
  const per = A.bpm ? A.period : 0.5, pos = spPos() + LAT, nx = T.map.find(x => x.t > pos && (x.k === 'drop' || x.k === 'chorus')), pv = T.map.filter(x => x.t <= pos).pop();
  return nx && pv && pv.k !== nx.k && pv.k !== 'drop' ? (nx.t - pos) / per : 99;
}
function gekFrame(ev, t, dt, A) {
  const L = LOOK, G = GEK, T = A.kind === 'sp' ? SP.track : null, per = A.bpm ? A.period : 0.47;
  let part = A.part || (t < L.dropUntil ? 'drop' : ev.quiet ? 'break' : 'verse');
  const cue = T?.choreo ? T.choreo.find(x => x.b0 <= (A.beatN || 0) && x.b1 > (A.beatN || 0)) : null; // geleerd: precieze opbouw per maat
  if (cue) part = cue.look === 'build' ? 'build' : cue.k;
  const maxDiv = Math.max(1, Math.floor(7 * per)); // strobe nooit sneller dan ~7 flitsen per seconde
  if (G.h == null) { G.h = Math.random(); G.w = 0; }
  if (L.fx && (ev.beat || ev.drop) && !(G.fxUntil > t)) { if (simCur) simStop(); L.fx = 0; }
  // hoeveel tellen tot de volgende drop/refrein (Spotify kent de opbouw vooraf)
  let left = beatsToDrop(A);
  if (cue) left = cue.look === 'build' ? cue.b1 - (A.beatN || 0) - (G.bt != null ? clamp((t - G.bt) / per, 0, 0.99) : 0) : 99;
  if (ev.beat) { G.bt = t; G.offDone = false; G.n = (G.n || 0) + 1; G.rk = -1; }
  const ph = G.bt != null ? (t - G.bt) / per : 0;
  const hard = part === 'drop' || part === 'chorus', calm = part === 'intro' || part === 'break' || part === 'outro';
  let black = false;
  if (ev.drop) { // de drop: zwart -> witte explosie, nieuwe kleur, 1 maat lamp-strobe
    L.dropUntil = t + per * 32; G.w = 1; G.h = (G.h + 0.5) % 1; L.force = true;
    if (V().melk) { send(V().effect(196)); send(V().speed(100)); L.fx = 196; G.fxUntil = t + per * 4; simStart('7-Color Strobe', 'Basic'); return null; }
  }
  if (L.fx) return null;
  if (left <= 16 && left > 0) { // opbouw: strobe-roll die steeds sneller gaat, laatste tel zwart
    if (left <= 1) black = true;
    else {
      const div = Math.min(maxDiv, left <= 4 ? 4 : left <= 8 ? 2 : 1), k = Math.floor(ph * div);
      if (k !== G.rk) { G.rk = k; G.w = left <= 4 ? 0.8 : left <= 8 ? 0.45 : 0.2; G.h = (G.h + (k % 2 ? 0.5 : 0.13)) % 1; L.force = true; } // kleurflitsen, steeds witter
      if (left <= 8 && (ph * div) % 1 > 0.55) black = true; // hakken tussen de flitsen
    }
  } else if (hard) {
    if (ev.beat) { G.w = ev.bar ? 0.85 : 0.4; G.h = (G.h + (ev.bar ? 0.5 : 0.381966)) % 1; L.force = true; } // kick: harde kleurwissel, wit op de 1
    if (!G.offDone && ph >= 0.5) { G.offDone = true; G.h2 = (G.h + 0.5) % 1; G.offT = t; L.force = true; } // offbeat: tegenkleur
    const q = ph % 0.5; if (part === 'drop' && q > 0.36 && q < 0.5) black = true; // gated: korte zwarte gaatjes
    if (part === 'drop' && ev.bar && V().melk && (G.n >> 2) % 4 === 3) { const fx = [193, 196, 181, 83][(G.n >> 4) % 4]; send(V().effect(fx)); send(V().speed(100)); L.fx = fx; G.fxUntil = t + per * 3.5; const fi = fxInfo(fx); simStart(fi.name, fi.cat); return null; } // elke 4 maten 1 maat lampeffect
  } else if (calm) {
    G.h = (G.h + dt * 0.05) % 1; if (ev.beat) { G.w = Math.max(G.w, ev.bar ? 0.35 : 0); if (ev.bar) G.h = (G.h + 0.3) % 1; }
  } else { // couplet: kleur op elke tel, wit op de maat, offbeat tik
    if (ev.beat) { G.h = (G.h + (ev.bar ? 0.381966 : 0.17)) % 1; if (ev.bar) G.w = 0.5; L.force = true; }
    if (!G.offDone && ph >= 0.5) { G.offDone = true; G.h2 = (G.h + 0.5) % 1; G.offT = t; L.force = true; } // offbeat: tegenkleur
  }
  // zang: elke zin dubbele witte flits, elk woord een kleurflip met wit
  if (ev.line) { G.w = 0.7; G.dbl = t + 0.13; G.h = (G.h + 0.5) % 1; L.force = true; } // nieuwe zin: dubbele flits in tegenkleur
  else if (ev.word) { G.h = (G.h + 0.25) % 1; G.w = Math.max(G.w, 0.15); L.force = true; } // elk woord: kleurflip
  if (G.dbl && t >= G.dbl) { G.dbl = 0; G.w = 0.6; G.h = (G.h + 0.5) % 1; L.force = true; }
  G.w *= Math.exp(-dt / 0.06);
  if (black) return [0, 0, 0];
  const offOn = G.offT && t - G.offT < per * 0.22;
  const c = hsv(offOn ? G.h2 : G.h, 1, 1);
  L.base = c; L.dim = L.dim ?? 1; const wd = A.dim ?? 1; L.dim = ev.drop ? 1 : L.dim + (wd - L.dim) * (1 - Math.exp(-dt / 0.2));
  return mix(c, [255, 255, 255], G.w).map(v => v * L.dim);
}

async function startMusic() {
  stopAppFx(); stopMode(); lampActive = null; renderFx();
  if (S.micLamp && V().mic) { S.micLamp = false; save(); send(V().mic(false)); renderLampMic(); }
  if (S.musSrc === 'spotify') return startSpotifyShow();
  const test = new URLSearchParams(location.search).get('testaudio');
  let src, nan = null;
  if (NATIVE && !test) { // eigen microfoon: mengt met Spotify
    try { const nm = await nativeMic(); M.ctx = nm.ctx; nan = nm.an; } catch (e) { log('eigen mic', e.message); }
  }
  if (!nan) M.ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (!nan) try {
    if (test) {
      M.el = new Audio(test); M.el.crossOrigin = 'anonymous'; M.el.loop = true;
      src = M.ctx.createMediaElementSource(M.el); src.connect(M.ctx.destination); await M.el.play();
    } else {
      M.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      src = M.ctx.createMediaStreamSource(M.stream);
    }
  } catch (e) { toast('Geen toegang tot de microfoon'); log('mic', e.message); M.ctx.close(); return; }
  await M.ctx.resume();
  let an = nan; if (!an) { an = M.ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0; src.connect(an); }
  M.A = makeAnalyzer(M.ctx, an); M.on = true; if (!power) setPower(true); if (SP.tok) spStart(true);
  try { M.wake = await navigator.wakeLock?.request('screen'); } catch {}
  $('#btnMic').textContent = '⏹ Stop'; setLabel('Muziekmodus'); bgOn(true);
  let last = M.ctx.currentTime;
  M.timer = setInterval(() => {
    if (!M.on) return;
    const t = M.ctx.currentTime, dt = Math.max(0.001, t - last); last = t;
    const ev = M.A.frame(t), c = lightFrame(ev, t, dt, M.A) || LOOK.lastC || [0, 0, 0], fx = !!LOOK.fx; if (!fx) LOOK.lastC = c;
    if (SP.tok) { learnTick(ev, M.A); pctTick(); } if (DEMO && (ev.beat || ev.drop)) (window._bl = window._bl || []).push([+t.toFixed(3), ev.drop ? 'D' : ev.bar ? 'B' : 'b', Math.round(M.A.bpm)]);
    const A = M.A, inDrop = t < LOOK.dropUntil;
    $('#meter').style.width = Math.round(A.env * 100) + '%';
    const bt = $('#beat'); bt.style.background = `rgb(${c.map(Math.round)})`; bt.style.transform = `scale(${1 + LOOK.pulse * 0.3})`;
    $('#mInfo').textContent = (A.bpm && A.conf > 0.35 ? Math.round(A.bpm) + ' BPM' : 'tempo zoeken…') + (inDrop ? ' · DROP' : ev.quiet ? ' · rustig' : '') + (fx ? ' · effect' : '');
    const now = performance.now();
    if (!fx && (ev.beat || ev.drop || LOOK.force || now - M.sendT > (S.music === 'gek' ? 25 : 45))) { M.sendT = now; LOOK.force = false; outColor(c); }
  }, 12);
}
function songFades(T) { // waar het nummer infadet en uitfadet (seconden)
  const dur = (T.dur || 0) / 1000; if (!dur) return null;
  const e = T.energy;
  if (e && e.length > 40) {
    const ref = e.slice().sort((a, b) => a - b)[Math.floor(e.length * 0.6)] || 1;
    let a = 0; while (a < e.length * 0.25 && e[a] < ref * 0.75) a++;
    let b = e.length - 1; while (b > e.length * 0.7 && e[b] < ref * 0.75) b--;
    // vloeiende curve: in = oplopend maximum, uit = aflopend maximum (geen geflikker door drums)
    const inC = [], outC = []; let m = 0;
    for (let i = 0; i <= a; i++) { m = Math.max(m, e[i]); inC.push(clamp(m / ref, 0.04, 1)); }
    m = 0; for (let i = e.length - 1; i >= b; i--) { m = Math.max(m, e[i]); outC[i - b] = clamp(m / ref, 0.04, 1); }
    return { learned: true, inEnd: a / 2, outStart: b / 2, inC, outC, dur };
  }
  // niet geleerd: intro uit de songtekst, uitfade over het outro (max 14 s)
  const mp = T.map, intro = mp && mp[0]?.k === 'intro' && mp[1] ? mp[1].t : 0, out = mp?.find(x => x.k === 'outro');
  const outStart = out ? Math.max(out.t, dur - 14) : dur - 9;
  return { learned: false, inEnd: Math.min(4, intro ? intro * 0.5 : 3), outStart, dur };
}
function fadeAt(F, pos) {
  if (!F) return 1;
  if (F.learned) {
    if (pos < F.inEnd) { const i = Math.floor(pos * 2), f = pos * 2 - i; return (F.inC[i] ?? 1) + ((F.inC[i + 1] ?? 1) - (F.inC[i] ?? 1)) * f; }
    if (pos > F.outStart) { const i = Math.floor((pos - F.outStart) * 2), f = (pos - F.outStart) * 2 - i; return (F.outC[i] ?? 0.04) + ((F.outC[i + 1] ?? 0.04) - (F.outC[i] ?? 0.04)) * f; }
    return 1;
  }
  const ease = u => u * u * (3 - 2 * u); // zacht begin en eind
  if (pos < F.inEnd) return Math.max(0.06, ease(clamp(pos / F.inEnd, 0, 1)));
  if (pos > F.outStart) return Math.max(0.04, 1 - ease(clamp((pos - F.outStart) / Math.max(1, F.dur - F.outStart), 0, 1)));
  return 1;
}
function songDim(T, pos, per) { // felheid: 1, behalve in-/uitfaden en vlak voor een drop
  let d = fadeAt(T.fade || (T.fade = songFades(T)), pos);
  if (T.map) { // vlak voor een drop: 4 maten zachter, dan op de drop vol
    const nx = T.map.find(x => x.t > pos && x.k === 'drop'); // alleen voor een echte drop, niet voor elk refrein
    const prev = T.map.filter(x => x.t <= pos).pop();
    if (nx && prev && prev.k !== 'drop' && prev.k !== 'chorus') { const left = nx.t - pos, span = per * 16; if (left < span) d = Math.min(d, 0.25 + 0.75 * left / span); }
  }
  return d;
}
const secAt = (m, p) => { let s = m[0]; for (const x of m) if (x.t <= p + 0.05) s = x; return s; };
const PART_NL = { intro: 'intro', verse: 'couplet', chorus: 'refrein', drop: 'drop', break: 'break', outro: 'outro' };
function spotifyAnalyzer() { // zelfde info als de microfoon, maar uit Spotify: tempo + plek in het nummer
  const A = { kind: 'sp', bpm: 0, period: 0.5, conf: 0, env: 0.7, beatN: 0, lastIdx: -1, song: null };
  A.frame = () => {
    const T = SP.track, ev = { beat: false, bar: false, drop: false, quiet: false, low: false, mid: false };
    if (!T || !T.playing) { A.env *= 0.95; ev.quiet = true; return ev; }
    if (A.song !== T.id) { A.song = T.id; A.lastIdx = -1; A.sec = null; }
    if (!T.bpm) { A.bpm = 0; A.conf = 0; A.env = 0.55; ev.quiet = true; return ev; }
    A.bpm = T.bpm; A.period = 60 / T.bpm; A.conf = 1;
    const now = spPos() + LAT + (S.spOff || 0) / 1000; // iets vooruit: Bluetooth-vertraging + eigen bijstelling
    let idx;
    if (T.beats) { // echte beats van het nummer
      idx = now < T.beats[0] ? -1 : T.beatIdx(now);
      const nb = T.beats[idx + 1], pb = T.beats[idx];
      if (nb && pb) A.period = nb - pb;
    } else idx = Math.floor((now - (T.phase || 0)) / A.period); // beatnummer uit tempo (+ geleerde beatplaats)
    if (idx !== A.lastIdx) {
      if (A.lastIdx >= 0 && idx > A.lastIdx && idx - A.lastIdx < 4) {
        ev.beat = true; ev.low = true; A.beatN = idx;
        ev.bar = T.downs ? T.downs.has(idx) : idx % 4 === 0;
        const bar = Math.floor(idx / 4);
        if (T.map) { // echte opbouw: drop/refrein begint op de eerstvolgende maat na de start van dat deel
          const p = T.beats ? T.beats[idx] : idx * A.period + (T.phase || 0), s = secAt(T.map, p);
          if (ev.bar && s !== A.sec) { if ((s.k === 'drop' || s.k === 'chorus') && A.sec && A.sec.k !== s.k) ev.drop = true; A.sec = s; }
        } else ev.drop = ev.bar && bar > 0 && bar % 32 === 0; // geen tekst gevonden: elke 32 maten
        if (idx % 2 === 1) ev.mid = true;
      }
      A.lastIdx = idx;
    }
    if (T.vox) { // zang: nieuwe regel / woord / bezig met zingen
      const V = T.vox, nv = now - LAT * 0.5;
      if (A.vT == null || nv < A.vT - 0.5 || nv - A.vT > 3) { A.li = V.lines.findIndex(x => x.t > nv); A.wi = V.words.findIndex(x => x > nv); if (A.li < 0) A.li = V.lines.length; if (A.wi < 0) A.wi = V.words.length; }
      else {
        while (A.li < V.lines.length && V.lines[A.li].t <= nv) { ev.line = true; A.li++; }
        while (A.wi < V.words.length && V.words[A.wi] <= nv) { ev.word = true; A.wi++; }
      }
      A.vT = nv; const cur = V.lines[A.li - 1]; ev.sing = !!cur && nv < cur.end;
    }
    const bar = Math.floor(idx / 4), k = T.map ? (A.sec || secAt(T.map, spPos())).k : bar < 8 ? 'intro' : '';
    A.part = k;
    ev.quiet = k === 'intro' || k === 'outro' || k === 'break';
    A.env = T.energy ? 0.25 + 0.75 * (T.energy[Math.floor(spPos() * 2)] ?? 0.6) : { intro: 0.4, break: 0.35, outro: 0.35, verse: 0.6, chorus: 0.85, drop: 1 }[k] ?? 0.75;
    A.dim = songDim(T, spPos(), A.period);
    return ev;
  };
  return A;
}
async function startSpotifyShow() {
  if (!SP.tok) { toast('Koppel eerst Spotify'); return spLogin(); }
  spStart(true);
  M.A = spotifyAnalyzer(); M.on = true; M.ctx = null; if (!power) setPower(true);
  if (S.spLearn === true) learnMicOn();
  try { M.wake = await navigator.wakeLock?.request('screen'); } catch {}
  $('#btnMic').textContent = '⏹ Stop'; setLabel('Spotify-show'); bgOn(true);
  const t0 = performance.now(); let last = 0;
  M.timer = setInterval(() => {
    if (!M.on) return;
    const t = (performance.now() - t0) / 1000, dt = Math.max(0.001, t - last); last = t;
    let le = null; if (M.LA && M.ctx) { le = M.LA.frame(M.ctx.currentTime); learnTick(le, M.LA); } pctTick();
    const ev = M.A.frame(t), A = M.A, T = SP.track;
    const c = lightFrame(ev, t, dt, A) || LOOK.lastC || [0, 0, 0], fx = !!LOOK.fx; if (!fx) LOOK.lastC = c;
    $('#meter').style.width = Math.round(A.env * 100) + '%';
    const bt = $('#beat'); bt.style.background = `rgb(${c.map(Math.round)})`; bt.style.transform = `scale(${1 + LOOK.pulse * 0.3})`;
    $('#mInfo').textContent = !T ? 'Speel iets af op Spotify' : !T.playing ? 'Gepauzeerd' : A.bpm ? Math.round(A.bpm) + ' BPM' + (A.part ? ' · ' + PART_NL[A.part] : '') + (LEARN.id === T?.id && M.LA && T?.playing ? ' · leert ' + learnPct(T) + '%' : '') : 'Tempo zoeken…';
    const now = performance.now();
    if (!fx && (ev.beat || ev.drop || LOOK.force || now - M.sendT > (S.music === 'gek' ? 25 : 45))) { M.sendT = now; LOOK.force = false; outColor(c); }
  }, 12);
}
async function nativeMic() { // eigen iPhone-microfoon: mengt met Spotify (de webview-microfoon onderbreekt Spotify)
  const P = capPlug('LichtMic'); if (!P) throw new Error('geen eigen microfoon');
  const N = 2048, ring = new Float32Array(N), win = new Float32Array(N).map((_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N));
  let w = 0, rate = 48000;
  const sub = await P.addListener('pcm', e => {
    const b = atob(e.d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    const f = new Float32Array(u.buffer, 0, u.length >> 2); for (let i = 0; i < f.length; i++) { ring[w] = f[i]; w = (w + 1) % N; }
  });
  try { const r = await P.start(); rate = r?.rate || rate; } catch (e) { sub.remove(); throw e; }
  const t0 = performance.now(), re = new Float32Array(N), im = new Float32Array(N);
  const an = { fftSize: N, frequencyBinCount: N / 2,
    getFloatTimeDomainData(o) { for (let i = 0; i < N; i++) o[i] = ring[(w + i) % N]; },
    getFloatFrequencyData(o) { for (let i = 0; i < N; i++) { re[i] = ring[(w + i) % N] * win[i]; im[i] = 0; } fft(re, im); for (let k = 0; k < N / 2; k++) o[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / N + 1e-12); } };
  const ctx = { sampleRate: rate, get currentTime() { return (performance.now() - t0) / 1000; }, resume: async () => {}, close() { sub.remove(); P.stop().catch(() => {}); } };
  return { ctx, an };
}
async function learnMicOn() { // microfoon luistert stil mee om het hele nummer te leren
  if (M.LA || !M.on || M.A?.kind !== 'sp') return;
  LEARN.state = 'start';
  try {
    if (NATIVE) { // eigen microfoon: Spotify blijft spelen
      const nm = await nativeMic(); if (!M.on || !S.spLearn) return nm.ctx.close();
      M.ctx = nm.ctx; M.LA = makeAnalyzer(M.ctx, nm.an); LEARN.state = 'on'; return;
    }
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (!M.on || !S.spLearn) return st.getTracks().forEach(t => t.stop());
    M.stream = st; M.ctx = new (window.AudioContext || window.webkitAudioContext)(); await M.ctx.resume();
    const an = M.ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0; M.ctx.createMediaStreamSource(st).connect(an);
    M.LA = makeAnalyzer(M.ctx, an); LEARN.state = 'on';
  } catch (e) { log('leren', e.message); LEARN.state = 'nomic'; toast('Geen microfoon: zet hem aan bij Instellingen > Licht'); }
}
function learnMicOff() { learnSave(true); M.LA = null; M.stream?.getTracks().forEach(t => t.stop()); M.stream = null; try { M.ctx?.close(); } catch {} M.ctx = null; LEARN.state = 'off'; }
function learnNote() { // waarom het percentage (niet) stijgt
  if (!S.spLearn) return ' · leren uit';
  const st = LEARN.state;
  if (st === 'nomic') return ' · geen microfoon';
  if (st === 'on' && SP.track?.playing && LEARN.deaf) return ' · hoort niets';
  if (st === 'on' && SP.track?.playing) return ' · leert';
  return '';
}
function showLabel(T) { return T.choreo ? 'Clubshow' : !T.map ? 'Opbouw zoeken' : !T.bpm ? 'Tempo zoeken' : 'Clubshow bij 100%'; }
function pctTick() { const now = performance.now(); if (now - (M.pctT || 0) < 1000) return; M.pctT = now; const el = $('#spPct'); if (el && SP.track) el.textContent = 'Geleerd ' + learnPct(SP.track) + '%' + (M.on && M.A?.kind === 'sp' ? learnNote() : '');
  const T = SP.track, pp = $('#spPart'), sl = $('#spShow');
  if (!T.choreo && !T.mix90 && T.map && T.bpm && learnPct(T) >= 100) { T.mix90 = 1; songMix(T); }
  const lr = learnPct(T) >= 100; if (lr !== M.lrShown) { M.lrShown = lr; renderMusic(); } // net 90% gehaald: show meteen maken
  if (sl) sl.textContent = showLabel(T);
  if (pp) { const k = T.map ? secAt(T.map, spPos()).k : ''; pp.textContent = k ? 'Nu: ' + PART_NL[k] : ''; pp.style.display = k ? '' : 'none'; } }
document.addEventListener('visibilitychange', () => { if (document.hidden && LEARN.id) learnSave(true); });
function stopMusic() {
  if (!M.on) return; M.on = false; bgOn(false); clearInterval(M.timer); learnSave(); M.LA = null; if (simCur) simStop(); if (LOOK.fx === 'mic') send(V().mic(false)); LOOK.fx = 0; LOOK.barN = 0; LOOK.dropUntil = 0; LOOK.calmFx = 0;
  M.stream?.getTracks().forEach(t => t.stop()); M.stream = null; M.el?.pause(); M.el = null; try { M.ctx?.close(); } catch {} M.ctx = null; if (SP.tok) spStart(); M.wake?.release?.().catch(() => {});
  $('#btnMic').textContent = '▶ Start'; $('#meter').style.width = '0'; $('#beat').style.transform = ''; $('#mInfo').textContent = '';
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
function spStart(fast) { clearInterval(SP.timer); spPoll(); SP.timer = setInterval(spPoll, fast ? 2000 : 4000); }
function spPos() { const T = SP.track; if (!T) return 0; return (T.progress + (T.playing ? performance.now() - T.at : 0)) / 1000; }
function jsonp(url) {
  return new Promise(res => {
    const cb = 'dz' + Math.random().toString(36).slice(2), sc = document.createElement('script');
    const done = v => { delete window[cb]; sc.remove(); res(v); };
    window[cb] = done; sc.onerror = () => done(null); setTimeout(() => done(null), 6000);
    sc.src = url + (url.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb; document.head.appendChild(sc);
  });
}
async function songBeats(T) { // exacte beats + maten van het hele nummer (Brizm)
  const key = 'licht_bg_' + T.id;
  let g = null; try { g = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  if (!g && S.bzKey) {
    const url = 'https://api.brizm.dev/v1/beatgrid/spotify:' + T.id, headers = { Authorization: 'Bearer ' + S.bzKey };
    try {
      let j = null, st = 0;
      const H = NATIVE && capPlug('CapacitorHttp');
      if (H) { const r = await H.request({ method: 'GET', url, headers }); st = r.status; j = typeof r.data === 'string' ? JSON.parse(r.data) : r.data; }
      else { const r = await fetch(url, { headers }); st = r.status; j = await r.json(); }
      if (st === 200 && j?.beats?.length > 16) {
        let b = j.beats, d = j.downbeats || [];
        if (b[b.length - 1] > (T.dur / 1000) * 3) { b = b.map(x => x / 1000); d = d.map(x => x / 1000); } // milliseconden
        g = { tempo: j.tempo || 0, b: b.map(x => +x.toFixed(3)), d: d.map(x => +x.toFixed(3)) };
        try { localStorage.setItem(key, JSON.stringify(g)); } catch {}
      } else log('beats', st, j?.error || j?.message || '');
    } catch (e) { log('beats', e.message); }
  }
  if (!g || SP.track !== T) return;
  T.beats = g.b; T.bzGrid = true;
  const ds = new Set(), bi = (t) => { let lo = 0, hi = g.b.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (g.b[m] <= t + 0.02) lo = m; else hi = m - 1; } return lo; };
  g.d.forEach(t => ds.add(bi(t)));
  T.downs = ds.size ? ds : null; T.beatIdx = bi;
  T.bzBpm = normBpm(g.tempo || 0); songMix(T);
  log('beats', T.name, g.b.length, 'beats', ds.size, 'maten');
}
const normBpm = b => { if (!b) return 0; while (b < 80) b *= 2; while (b > 180) b /= 2; return b; };
async function previewTempo(url) { // tempo meten uit het Deezer-fragment
  try {
    const sr = 22050, au = await new OfflineAudioContext(1, 1, sr).decodeAudioData(await (await fetch(url)).arrayBuffer());
    const c = new OfflineAudioContext(1, Math.floor(au.duration * sr), sr), src = c.createBufferSource(), f = c.createBiquadFilter();
    src.buffer = au; f.type = 'lowpass'; f.frequency.value = 150; src.connect(f); f.connect(c.destination); src.start();
    const x = (await c.startRendering()).getChannelData(0), hop = 512, n = Math.floor(x.length / hop), lo = new Float32Array(n);
    for (let i = 0; i < n; i++) { let q = 0; for (let j = i * hop; j < (i + 1) * hop; j++) q += x[j] * x[j]; lo[i] = Math.sqrt(q / hop); }
    const on = new Float32Array(n); let m = 0; for (let i = 1; i < n; i++) { on[i] = Math.max(0, lo[i] - lo[i - 1]); m += on[i]; } m /= n; for (let i = 0; i < n; i++) on[i] -= m;
    const fr = sr / hop, ac = []; let best = 0, bl = 0;
    for (let lag = 13; lag <= 44; lag++) { let q = 0; for (let i = lag; i < n; i++) q += on[i] * on[i - lag]; const bpm = fr * 60 / lag; ac[lag] = q * Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2); if (ac[lag] > best) { best = ac[lag]; bl = lag; } }
    if (!bl) return 0;
    const y0 = ac[bl - 1] ?? best, y2 = ac[bl + 1] ?? best, d = (y0 - y2) / (2 * (y0 - 2 * best + y2) || 1);
    return fr * 60 / (bl + Math.max(-0.5, Math.min(0.5, d)));
  } catch (e) { log('fragment', e.message); return 0; }
}
function songMix(T) { // alle bronnen samen: wat het nauwkeurigst is gaat voor, de rest vult aan
  if (!T || SP.track !== T) return;
  const pr = T.prof;
  T.bpm = T.bzBpm || T.dzBpm || (pr?.bpm ? normBpm(pr.bpm) : 0) || T.pvBpm || 0;
  T.phase = 0;
  if (!T.beats && pr?.bpm && T.bpm) { const per = 60 / T.bpm; T.phase = ((pr.ph || 0) % per + per) % per; } // beatplaats die de microfoon leerde
  const pm = pr ? profMap(pr) : null;
  T.map = mergeMaps(pm, T.lyrMap);
  if (!T.bzGrid && pr?.fit && T.dur) { // geleerd exact raster
    T.beats = fitBeats(pr.fit, T.dur / 1000); T.beatIdx = mkBeatIdx(T.beats); T.downs = guessDowns(T.beats, T.map); T.bpm = normBpm(pr.fit.bpm); T.phase = 0;
  }
  T.learned = !!pr;
  T.energy = pr ? profEnergy(pr) : null;
  T.fade = songFades(T);
  T.mood = songMood(T);
  T.choreo = makeChoreo(T); M.lrShown = null; renderMusic();
  T.src = [T.beats ? 'Beats' : T.bpm ? 'Tempo' : '', T.lyrMap ? 'Tekst' : '', T.key ? (T.key.minor ? 'Mineur' : 'Majeur') : ''].filter(Boolean);
  renderSpotify();
}
function mergeMaps(pm, lm) {
  if (!pm || !lm) return pm || lm || null;
  const out = pm.map(x => ({ ...x })), end = i => out[i + 1]?.t ?? 1e9;
  out.forEach((x, i) => { // tekst zegt of een stuk refrein of couplet is
    if (x.k !== 'verse' && x.k !== 'chorus') return;
    const lk = secAt(lm, (x.t + Math.min(end(i), x.t + 30)) / 2).k;
    if (lk === 'chorus') x.k = 'chorus'; else if (lk === 'verse' && x.k === 'chorus') x.k = 'verse';
  });
  for (const l of lm) { // refreinen die in het geluid niet opvielen
    if (l.k !== 'chorus' && l.k !== 'drop') continue;
    const i = out.findIndex((x, j) => x.t <= l.t && l.t < end(j)), x = out[i];
    if (x && x.k === 'verse' && l.t - x.t > 8 && end(i) - l.t > 8) out.splice(i + 1, 0, { t: l.t, k: l.k === 'drop' ? 'drop' : 'chorus' }, { t: Math.min(end(i), l.t + 20), k: 'verse' });
  }
  return out.filter((x, i) => !i || x.k !== out[i - 1].k);
}
function profEnergy(prof) {
  const a = [...prof.e].map(c => c === '.' ? NaN : +c / 9); let last = 0.6;
  for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) a[i] = last; else last = a[i]; }
  return a.map((_, i) => { let q = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(a.length - 1, i + 2); j++) { q += a[j]; n++; } return q / n; });
}
async function songTempo(T, it) { // tempo van het nummer opzoeken (Deezer kent de BPM van de meeste nummers)
  let bpm = 0;
  const isrc = it.external_ids?.isrc;
  let pv = '';
  if (isrc) { const d = await jsonp('https://api.deezer.com/2.0/track/isrc:' + encodeURIComponent(isrc)); bpm = d?.bpm || 0; pv = d?.preview || ''; }
  if (!bpm) {
    const q = `artist:"${(it.artists?.[0]?.name || '').replace(/"/g, '')}" track:"${it.name.replace(/"/g, '')}"`;
    for (const qq of [q, (it.artists?.[0]?.name || '') + ' ' + it.name]) {
      const r = await jsonp('https://api.deezer.com/search?q=' + encodeURIComponent(qq) + '&limit=6');
      for (const hit of (r?.data || []).slice(0, 6)) { pv = pv || hit.preview || ''; const d = await jsonp('https://api.deezer.com/track/' + hit.id); if (d?.bpm) { bpm = d.bpm; break; } }
      if (bpm) break;
    }
  }
  T.dzBpm = normBpm(bpm); log('tempo', it.name, bpm || 'onbekend');
  if (pv) songKey(T, pv);
  if (!T.dzBpm && pv) T.pvBpm = normBpm(await previewTempo(pv)); // zelf meten uit het fragment
  songMix(T);
}
// ---------- leren: het hele nummer een keer echt meeluisteren via de microfoon ----------
const LEARN = { id: null };
const profKey = id => 'licht_prof_' + id;
function loadProf(id) { try { return JSON.parse(localStorage.getItem(profKey(id)) || 'null'); } catch { return null; } }
function learnTick(ev, A) {
  const T = SP.track; if (!T || !T.playing || !T.dur) return;
  if (LEARN.id !== T.id) { learnSave(); Object.assign(LEARN, { id: T.id, n: Math.ceil(T.dur / 500), e: [], b: [], d: [], bp: [], ph: [], lastPh: 0, k: [], loud: null, savedAt: null, pend: [] }); }
  const pos = spPos(), i = Math.floor(pos * 2); if (i < 0 || i >= LEARN.n) return;
  if ((A.shortE || 0) >= 0.0008) { LEARN.loud = pos; LEARN.deaf = false; }
  else { // stil: rustig stuk of uitfaden telt mee, tenzij de microfoon al lang niets hoort (bv. AirPods)
    const end = T.dur / 1000 - pos < 45, gap = LEARN.loud == null ? 1e9 : pos - LEARN.loud;
    if (LEARN.loud == null || gap < -1 || gap > (end ? 60 : 25)) { LEARN.deaf = true; return; }
  }
  // eerst vasthouden: pas opslaan als Spotify bevestigt dat de plek klopt (doorspoelen/pauze = weggooien)
  LEARN.pend.push({ t: performance.now(), i, e: Math.max(A.shortE || 0, 1e-4), b: Math.max(A.lowS || 0, 1e-4), d: ev.drop ? +pos.toFixed(1) : null, k: ev.low && (ev.lowStrength || 0) > 1 ? Math.round((pos - 0.035) * 1000) : null });
  if (pos - (LEARN.savedAt ?? pos) > 30 || pos < (LEARN.savedAt ?? 0) - 1) { LEARN.savedAt = pos; learnSave(true); } else if (LEARN.savedAt == null) LEARN.savedAt = pos;
  if (A.bpm && A.conf > 0.35 && A.anchor && M.ctx && pos - LEARN.lastPh > 2) { // tempo + waar de beat valt in het nummer
    LEARN.lastPh = pos; const per = A.period, at = pos - (M.ctx.currentTime - A.anchor);
    LEARN.bp.push(A.bpm); LEARN.ph.push(((at % per) + per) % per / per);
  }
}
function learnCommit(upTo) { // bevestigde metingen echt opslaan
  const L = LEARN; if (!L.pend?.length) return;
  const keep = [];
  for (const x of L.pend) {
    if (x.t > upTo) { keep.push(x); continue; }
    L.e[x.i] = Math.max(L.e[x.i] || 0, x.e); L.b[x.i] = Math.max(L.b[x.i] || 0, x.b);
    if (x.d != null && !L.d.some(y => Math.abs(y - x.d) < 3)) L.d.push(x.d);
    if (x.k != null) L.k.push(x.k);
  }
  L.pend = keep;
}
function learnDrop(why) { if (LEARN.pend?.length) { log('leren: laatste seconden weggegooid', why); LEARN.pend = []; } }
function learnPct(T) { // hoeveel van dit nummer is geleerd: 90% gehoord = helemaal geleerd (100)
  if (!T?.dur) return 0;
  const n = Math.ceil(T.dur / 500), old = T.prof?.e, cur = LEARN.id === T.id ? LEARN.e : null;
  let c = 0; for (let i = 0; i < n; i++) if ((cur && cur[i]) || (old && old[i] && old[i] !== '.')) c++;
  return Math.min(100, Math.floor(c / n / 0.9 * 100));
}
function learnSave(keep) { // keep: tussentijds opslaan en doorgaan met leren
  const L = LEARN, id = L.id; if (!id || !L.e) return; learnCommit(keep ? performance.now() - 2500 : Infinity); if (!keep) L.id = null;
  let have = 0; for (let i = 0; i < L.n; i++) if (L.e[i]) have++;
  const cov = have / L.n, old = loadProf(id);
  if (cov < (old ? 0.03 : 0.25)) return; // bij een al geleerd nummer telt elk stukje mee
  const q = a => { const v = a.filter(Boolean).sort((x, y) => x - y), top = v[Math.floor(v.length * 0.95)] || 1; let o = ''; for (let i = 0; i < L.n; i++) o += a[i] ? Math.min(9, Math.round(a[i] / top * 9)) : '.'; return o; };
  const prof = { cov: +cov.toFixed(2), e: q(L.e), b: q(L.b), d: L.d };
  if (old && old.e?.length === prof.e.length) { // samenvoegen met wat al geleerd was
    const mg = (a, b) => [...a].map((c, i) => c === '.' ? b[i] : b[i] === '.' ? c : String(Math.round((+c + +b[i]) / 2))).join('');
    prof.e = mg(prof.e, old.e); prof.b = mg(prof.b, old.b);
    prof.d = [...prof.d, ...(old.d || []).filter(x => !prof.d.some(y => Math.abs(y - x) < 3))].sort((a, b) => a - b);
    prof.cov = +([...prof.e].filter(c => c !== '.').length / prof.e.length).toFixed(2);
    if (old.bpm && !L.bp.length) { prof.bpm = old.bpm; prof.ph = old.ph; }
  }
  if (L.bp.length >= 8) {
    const bpm = [...L.bp].sort((x, y) => x - y)[L.bp.length >> 1], ang = L.ph.reduce((a, f) => [a[0] + Math.cos(f * 2 * Math.PI), a[1] + Math.sin(f * 2 * Math.PI)], [0, 0]);
    prof.bpm = +bpm.toFixed(2); prof.ph = +(((Math.atan2(ang[1], ang[0]) / (2 * Math.PI) + 1) % 1) * 60 / bpm).toFixed(3);
  }
  let ks = L.k.slice(); // kicks samenvoegen met eerdere keren
  if (old?.k) for (const x of old.k.split(',').map(Number)) if (!ks.some(y => Math.abs(y - x) < 40)) ks.push(x);
  ks.sort((a, b) => a - b); if (ks.length > 4000) ks = ks.filter((_, i) => i % Math.ceil(ks.length / 4000) === 0);
  prof.k = ks.join(',');
  const guess = SP.track?.id === id ? (SP.track.bzBpm || SP.track.dzBpm || 0) : 0;
  const fit = fitGrid(ks.map(x => x / 1000), guess || prof.bpm || old?.bpm || 0, L.n / 2);
  if (fit) prof.fit = fit; else if (old?.fit) prof.fit = old.fit;
  try { localStorage.setItem(profKey(id), JSON.stringify(prof)); } catch {}
  if (keep) { L.k = []; L.d = []; } // al opgeslagen; samenvoegen gebeurt de volgende keer
  log('geleerd', id, Math.round(cov * 100) + '%', fit ? `${fit.bpm} BPM, raster ${Math.round(fit.r * 100)}%` : 'geen raster');
  if (SP.track?.id === id) { SP.track.prof = prof; songMix(SP.track); }
}
function fitGrid(k, guess, dur) { // exact tempo + plek van de beat uit alle gehoorde kicks
  if (k.length < 40) return null;
  const tryB = [], g = normBpm(guess);
  if (g) for (let b = g * 0.97; b <= g * 1.03; b += 0.005) tryB.push(b);
  else for (let b = 80; b <= 180; b += 0.02) tryB.push(b);
  let best = null;
  for (const b of tryB) {
    const per = 60 / b; let c = 0, sn = 0;
    for (const t of k) { const a = 2 * Math.PI * t / per; c += Math.cos(a); sn += Math.sin(a); }
    const r = Math.hypot(c, sn) / k.length;
    if (!best || r > best.r) best = { b, r, a: Math.atan2(sn, c) };
  }
  if (!g && best) { // fijn zoeken rond de beste
    const b0 = best.b; for (let b = b0 - 0.03; b <= b0 + 0.03; b += 0.002) { const per = 60 / b; let c = 0, sn = 0; for (const t of k) { const a = 2 * Math.PI * t / per; c += Math.cos(a); sn += Math.sin(a); } const r = Math.hypot(c, sn) / k.length; if (r > best.r) best = { b, r, a: Math.atan2(sn, c) }; }
  }
  if (!best || best.r < 0.3) return null;
  const per = 60 / best.b, ph = ((best.a / (2 * Math.PI) * per) % per + per) % per;
  // per 8 beats kleine bijsturing (nummers die iets versnellen/vertragen)
  const nb = Math.ceil((dur - ph) / per) + 1, blocks = Math.ceil(nb / 8), off = [];
  let j = 0;
  for (let bl = 0; bl < blocks; bl++) {
    const res = [];
    for (let i = bl * 8; i < bl * 8 + 8; i++) {
      const gt = ph + i * per;
      while (j < k.length - 1 && k[j] < gt - per / 2) j++;
      for (let q = Math.max(0, j - 2); q < Math.min(k.length, j + 3); q++) { const d = k[q] - gt; if (Math.abs(d) < per * 0.2) res.push(d); }
    }
    res.sort((a, b) => a - b);
    off.push(res.length >= 3 ? Math.round(res[res.length >> 1] * 1000) : null);
  }
  for (let i = 0; i < off.length; i++) if (off[i] === null) off[i] = off[i - 1] ?? off.find(x => x !== null) ?? 0;
  const sm = off.map((_, i) => { const w = off.slice(Math.max(0, i - 1), i + 2).sort((a, b) => a - b); return w[w.length >> 1]; });
  return { bpm: +best.b.toFixed(3), ph: +ph.toFixed(4), r: +best.r.toFixed(2), off: sm.map(x => Math.max(-80, Math.min(80, x))).join(',') };
}
function fitBeats(fit, dur) { // geleerd raster -> lijst met beat-tijden
  const per = 60 / fit.bpm, off = fit.off.split(',').map(Number), b = [];
  for (let i = 0; fit.ph + i * per < dur + per; i++) {
    const x = i / 8 - 0.5, i0 = Math.max(0, Math.min(off.length - 1, Math.floor(x))), i1 = Math.min(off.length - 1, i0 + 1), f = Math.max(0, Math.min(1, x - i0));
    b.push(+(fit.ph + i * per + (off[i0] * (1 - f) + off[i1] * f) / 1000).toFixed(3));
  }
  return b;
}
const mkBeatIdx = b => t => { let lo = 0, hi = b.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (b[m] <= t + 0.02) lo = m; else hi = m - 1; } return lo; };
function guessDowns(beats, map) { // eerste tel: waar de delen van het nummer beginnen
  if (!map || map.length < 3) return null;
  const idx = mkBeatIdx(beats), votes = [0, 0, 0, 0];
  for (const x of map) if (x.t > 1) { const i = idx(x.t); const n = Math.abs(beats[i + 1] - x.t) < Math.abs(beats[i] - x.t) ? i + 1 : i; votes[n % 4]++; }
  const r = votes.indexOf(Math.max(...votes)), ds = new Set();
  for (let i = r; i < beats.length; i += 4) ds.add(i);
  return ds;
}
function profMap(prof) { // geleerd geluid -> delen van het nummer
  const num = str => { const a = [...str].map(c => c === '.' ? NaN : +c); let last = NaN; for (let i = 0; i < a.length; i++) { if (isNaN(a[i])) a[i] = last; else last = a[i]; } for (let i = a.length - 1; i >= 0; i--) if (isNaN(a[i])) a[i] = a[i + 1] ?? 5; return a; };
  const sm = a => a.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 4); j <= Math.min(a.length - 1, i + 4); j++) { s += a[j]; n++; } return s / n; });
  const raw = num(prof.e), rawB = num(prof.b), e = sm(raw), b = sm(rawB), med = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 1, me = med(e), mb = med(b);
  const cls = e.map((v, i) => v < me * 0.6 || b[i] < mb * 0.45 ? 'break' : v > me * 1.12 && b[i] > mb * 0.9 ? 'drop' : v > me * 1.05 ? 'chorus' : 'verse');
  const sec = [];
  cls.forEach((k, i) => { if (!sec.length || sec[sec.length - 1].k !== k) sec.push({ t: i / 2, k }); });
  for (let i = 1; i < sec.length; i++) { const len = (sec[i + 1]?.t ?? e.length / 2) - sec[i].t; if (len < 5) { sec.splice(i, 1); i--; } } // korte stukjes weg (4 maten break blijft)
  for (let i = 1; i < sec.length; i++) if (sec[i].k === sec[i - 1].k) { sec.splice(i, 1); i--; }
  for (const x of sec) { if (!x.t) continue; const i0 = Math.round(x.t * 2); let bj = i0, bd = 0; for (let j = Math.max(1, i0 - 8); j <= Math.min(raw.length - 1, i0 + 8); j++) { const d = Math.abs(raw[j] - raw[j - 1]) + Math.abs(rawB[j] - rawB[j - 1]); if (d > bd) { bd = d; bj = j; } } x.t = bj / 2; } // grens op de echte sprong (volume + bas)
  for (let i = 1; i < sec.length; i++) { const len = (sec[i + 1]?.t ?? e.length / 2) - sec[i].t; if (len < 4 || sec[i].t <= sec[i - 1].t) { sec.splice(i, 1); i--; } }
  for (let i = 1; i < sec.length; i++) if (sec[i].k === sec[i - 1].k) { sec.splice(i, 1); i--; }
  const avg = (a, f, t) => { let q = 0, n = 0; for (let i = Math.max(0, Math.floor(f * 2)); i < Math.min(a.length, Math.floor(t * 2)); i++) { q += a[i]; n++; } return n ? q / n : 0; };
  for (const d of prof.d || []) { // drops die de microfoon hoorde: alleen als het vlak ervoor echt zachter was
    if (!(avg(b, d - 6, d - 0.5) < avg(b, d + 0.5, d + 6) * 0.7)) continue; // niet zachter ervoor: geen drop
    const near = sec.find(x => Math.abs(x.t - d) <= 3);
    if (near) { if (near.k !== 'break' && near.k !== 'outro') near.k = 'drop'; }
    else if (secAt(sec, d).k !== 'drop') sec.push({ t: d, k: 'drop' });
  }
  sec.sort((x, y) => x.t - y.t);
  if (sec[0].k === 'break' || sec[0].k === 'verse') sec[0].k = 'intro';
  const z = sec[sec.length - 1]; if (z.k === 'break') z.k = 'outro';
  sec.forEach((x, i) => { if (i && x.k === 'break') x.k = 'break'; });
  return sec;
}
async function songMap(T, it) {
  T.prof = loadProf(T.id); songMix(T); // opbouw van het nummer uit de getimede songtekst (LRCLIB)
  const art = it.artists?.[0]?.name || '', dur = Math.round((it.duration_ms || 0) / 1000);
  let d = null;
  try { const r = await fetch('https://lrclib.net/api/get?' + new URLSearchParams({ artist_name: art, track_name: it.name, duration: dur })); if (r.ok) d = await r.json(); } catch {}
  if (!d?.syncedLyrics) {
    try { const r = await fetch('https://lrclib.net/api/search?' + new URLSearchParams({ q: art + ' ' + it.name })); const a = r.ok ? await r.json() : [];
      d = a.filter(x => x.syncedLyrics).sort((x, y) => Math.abs(x.duration - dur) - Math.abs(y.duration - dur))[0] || (a.find(x => x.instrumental) ? { instrumental: true } : null); } catch {}
  }
  if (SP.track !== T) return;
  T.lyrMap = buildMap(d?.syncedLyrics || '', (it.duration_ms || 0) / 1000);
  T.lyr = lyricMood(d?.syncedLyrics || '', d?.plainLyrics || '');
  T.vox = buildVox(d?.syncedLyrics || '', (it.duration_ms || 0) / 1000);
  songMix(T);
  log('opbouw', it.name, T.map ? T.map.map(x => x.k + '@' + Math.round(x.t)).join(' ') : 'onbekend');
}
function buildVox(lrc, dur) { // wanneer er gezongen wordt: begin van elke regel + geschatte woorden
  const L = [];
  for (const ln of lrc.split('\n')) { const m = ln.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/); if (m) L.push({ t: +m[1] * 60 + +m[2], x: m[3].trim() }); }
  const lines = [], words = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; if (!l.x) continue;
    const nx = L[i + 1]?.t ?? dur, n = l.x.split(/\s+/).filter(Boolean).length;
    const end = Math.min(nx - 0.1, l.t + Math.max(1.2, n * 0.42)); // zangers zingen ~2-3 woorden per seconde
    lines.push({ t: l.t, end });
    for (let w = 1; w < n; w++) words.push(l.t + (end - l.t) * w / n);
  }
  return lines.length ? { lines, words } : null;
}
function buildMap(lrc, dur) {
  const L = [];
  for (const ln of lrc.split('\n')) { const m = ln.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/); if (m) L.push({ t: +m[1] * 60 + +m[2], x: m[3].toLowerCase().replace(/[^a-z0-9 ]/g, '').trim() }); }
  if (L.length < 2 || !dur) return null;
  const cnt = {}; L.forEach(l => l.x && (cnt[l.x] = (cnt[l.x] || 0) + 1));
  const sec = [{ t: 0, k: 'intro' }], add = (t, k) => { const last = sec[sec.length - 1]; if (last.k === k) return; if (t - last.t < 4 && last.k !== 'intro') last.k = k; else sec.push({ t, k }); };
  for (let i = 0; i < L.length; i++) {
    const l = L[i], nx = L[i + 1]?.t ?? dur;
    if (!l.x) { add(l.t, nx - l.t > 8 ? 'inst' : 'verse'); continue; }
    const rep = cnt[l.x] >= 2;
    add(l.t, rep ? 'chorus' : 'verse');
    const end = l.t + Math.min(5, nx - l.t);
    if (nx - end > 8) add(end, 'inst'); // lang stuk zonder zang
  }
  // instrumentaal na refrein/zang midden in het nummer = drop; aan het eind = outro
  const lastVocal = Math.max(...L.filter(l => l.x).map(l => l.t));
  sec.forEach((x, i) => {
    if (x.k !== 'inst') return;
    const prev = sec[i - 1]?.k, len = (sec[i + 1]?.t ?? dur) - x.t;
    x.k = x.t > lastVocal ? (len > 20 ? 'drop' : 'outro') : (prev === 'chorus' || len >= 14 ? 'drop' : 'break');
  });
  if (sec[1] && sec[1].t > 45) sec.splice(1, 0, { t: 30, k: 'verse' }); // lange intro: na 30 s bouwt hij op
  while (sec.length > 1 && dur - sec[sec.length - 1].t < 6) sec.pop();
  if (sec[sec.length - 1].k !== 'outro' && dur - sec[sec.length - 1].t > 25) sec.push({ t: dur - 12, k: 'outro' });
  return sec;
}
async function spPoll() {
  const t0 = performance.now(), j = await spApi('/me/player/currently-playing'), t1 = performance.now();
  const it = j && j.item;
  if (!it) { if (SP.track) { SP.track = null; renderSpotify(); } return; }
  const at = (t0 + t1) / 2; // midden van de vraag: daar hoort progress_ms bij
  if (SP.track?.id === it.id) {
    const T = SP.track, meas = j.progress_ms + (t1 - at), pred = spPos() * 1000, err = meas - pred;
    if (T.playing !== j.is_playing || Math.abs(err) > 400) { T.progress = j.progress_ms; T.at = at; learnDrop(T.playing !== j.is_playing ? 'pauze' : 'doorgespoeld'); } // pauze of doorspoelen: meteen goed
    else { T.progress = pred + err * 0.25; T.at = t1; learnCommit(t0); } // klein verschil: rustig bijsturen; metingen tot nu kloppen
    T.playing = j.is_playing; return;
  }
  const old = SP.track;
  if (old && LEARN.id === old.id && old.playing && old.dur && spPos() > old.dur / 1000 - 12) { // natuurlijk afgelopen
    learnCommit(Infinity); const L = LEARN; let last = -1; for (let i = 0; i < L.n; i++) if (L.e[i]) last = i;
    if (last >= 0 && L.n - 1 - last <= 16) for (let i = last + 1; i < L.n; i++) { L.e[i] = 1e-4; L.b[i] = 1e-4; } // laatste stille stukje
    learnSave();
  } else learnDrop('ander nummer');
  const img = (it.album?.images || []).slice(-2)[0]?.url || it.album?.images?.[0]?.url;
  SP.track = { id: it.id, name: it.name, artist: (it.artists || []).map(a => a.name).join(', '), img, playing: j.is_playing, progress: j.progress_ms, at, dur: it.duration_ms, bpm: 0, map: undefined };
  songTempo(SP.track, it); songBeats(SP.track); songMap(SP.track, it);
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
  if (!SP.tok) { el.innerHTML = `<div class="sprow"><div class="spic">${ICON.music}</div><div style="flex:1;min-width:0"><b>Spotify</b><small style="white-space:normal">Kleuren van de albumhoes</small></div><button class="pill acc" id="spIn">Koppelen</button></div>`; $('#spIn').onclick = spLogin; return; }
  const t = SP.track;
  el.innerHTML = `<div class="sprow">${t?.img ? `<img src="${esc(t.img)}" class="spimg">` : '<div class="spic">' + ICON.music + '</div>'}<div style="flex:1;min-width:0"><b>${t ? esc(t.name) : 'Spotify'}</b><small>${t ? esc(t.artist) : 'Niets aan het spelen'}</small>${t ? `<small class="srcs"><span id="spPct">Geleerd ${learnPct(t)}%</span><span id="spPart" style="display:none"></span><span id="spShow">${showLabel(t)}</span>${(t.src || []).map(x => `<span>${x}</span>`).join('')}</small>` : ''}</div><button class="pill" id="spOut">Ontkoppel</button></div>
    ${SP.palette.length ? `<div class="sppal">${SP.palette.map(c => `<button style="background:rgb(${c})" data-c="${c}"></button>`).join('')}</div>` : ''}
    <label class="fd" style="margin-top:10px;display:flex"><input type="checkbox" id="spAuto" ${S.spAuto ? 'checked' : ''}>&nbsp;Kleur wisselt mee met elk liedje</label>
    <label class="fd" style="margin-top:6px;display:flex"><input type="checkbox" id="spLearn" ${S.spLearn === true ? 'checked' : ''}>&nbsp;Nummers leren via microfoon</label>`;
  $('#spOut').onclick = spLogout;
  $$('#spCard .sppal button').forEach(b => b.onclick = () => pickColor(b.dataset.c.split(',').map(Number)));
  $('#spAuto').onchange = e => { S.spAuto = e.target.checked; save(); };
  $('#spLearn').onchange = e => { S.spLearn = e.target.checked; save(); if (S.spLearn) learnMicOn(); else if (M.LA) learnMicOff(); pctTick(M.pctT = 0); };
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
const MIC_STYLES = ['Pulse', 'Springen', 'Knipperen', 'Vloeien', 'Rennen', 'Golf', 'Strobe', 'Regenboog'];
function lampMicOn(style) { send(V().mic(true)); send(V().micSens(S.micLampSens)); if (V().micStyle) send(V().micStyle(style)); }
function renderLampMic() {
  const ok = !!V().mic; $('#musSeg [data-s=lamp]').style.display = ok ? '' : 'none'; if (!ok) return;
  $('#lampMic').textContent = S.micLamp ? '⏹ Stop' : '▶ Start';
  const g = $('#micStyles'); g.innerHTML = '';
  MIC_STYLES.forEach((n, i) => {
    const b = document.createElement('button'); b.className = 'eff' + (S.micLamp && S.micStyle === i ? ' act' : '');
    b.innerHTML = `${swatch(cl(['C', 'RGB', 'WK', 'BCP', 'RYG', 'BC', 'WK', 'RYGCBP'][i]))}<span>${n}</span>`;
    b.onclick = () => { S.micStyle = i; save(); if (!S.micLamp) $('#lampMic').click(); else { lampMicOn(i); renderLampMic(); } };
    g.appendChild(b);
  });
  $('#showLampMic').checked = S.showLampMic;
}
$('#showLampMic').onchange = e => { S.showLampMic = e.target.checked; save(); };
function setMusSrc(src) {
  if (M.on && src !== S.musSrc) { stopMusic(); outColor(S.color); }
  if (src !== 'lamp') { S.musSrc = src; save(); }
  $$('#musSeg button').forEach(x => x.classList.toggle('act', x.dataset.s === src));
  $('#mus-phone').style.display = src === 'lamp' ? 'none' : '';
  $('#mus-lamp').style.display = src === 'lamp' ? '' : 'none';
  $('#spOffRow').style.display = src === 'spotify' ? '' : 'none';
}
$$('#musSeg button').forEach(b => b.onclick = () => setMusSrc(b.dataset.s));
$('#lampMic').onclick = () => {
  S.micLamp = !S.micLamp; save(); if (S.micLamp) { stopAll(); if (!power) setPower(true); lampMicOn(S.micStyle); } else send(V().mic(false)); renderLampMic(); setLabel(S.micLamp ? 'Lamp luistert zelf mee' : '');
};
slider('micLampSens', 'micLampSens', v => v + '%', v => V().micSens && sendLatest('micsens', V().micSens(v)));
$('#spClient').value = S.spClient;
$('#bzKey').value = S.bzKey;
$('#bzKey').onchange = e => { S.bzKey = e.target.value.trim(); save(); toast('Sleutel bewaard'); if (SP.track) songBeats(SP.track); };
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
drawWheel(); markerFromColor(S.color); renderSwatches(); renderFx(); renderMusic(); fillVariantSelect(); drawPreview(); renderSpotify(); renderLampMic(); setMusSrc(S.musSrc || 'phone');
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

$('#btnFav').onclick = saveStyle;
miniLoop();
