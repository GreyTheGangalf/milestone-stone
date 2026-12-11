// Milestone Stone — the stone window's script (moved out of index.html so the CSP can forbid inline scripts).
const api = window.stoneAPI || null;
if (!api) document.body.classList.add('preview');

let state = null;
let view = 0;          // arka yüzde bakılan taş
let sound = true;      // mühürlerken ses (tepsi menüsünden)
let source = { name: '', full: '' };   // GitHub modunda taşın gösterdiği depo
// Language of the texts: 'tr' or 'en', from the tray menu (main.js sends it
// with the view). Without the app (preview in a browser) it follows the browser.
let lang = window.StoneI18n.resolveLanguage('auto', navigator.languages);
function T(key, params) { return window.StoneI18n.t(lang, key, params); }

// Texts that sit in the HTML itself.
function applyStaticTexts() {
  document.documentElement.lang = lang;
  document.title = T('appName');
  $('frontSvg').setAttribute('aria-label', T('stone.aria'));
  $('flipBack').title = T('stone.flipBack');
  $('prev').title = T('stone.prev');
  $('next').title = T('stone.next');
  $('retro').placeholder = T('stone.retroPlaceholder');
  $('seal').textContent = T('stone.seal');
  $('hideStone').textContent = T('stone.hide');
  $('hideStone').title = T('stone.hideTitle');
}
const $ = id => document.getElementById(id);
const card = $('card');

// Mühürleme kıvılcımları: yuvarlağın çevresinde 10 kısa ışın
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2 + 0.2;
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  l.setAttribute('x1', (154 + Math.cos(a) * 62).toFixed(1)); l.setAttribute('y1', (196 + Math.sin(a) * 62).toFixed(1));
  l.setAttribute('x2', (154 + Math.cos(a) * (i % 2 ? 70 : 76)).toFixed(1)); l.setAttribute('y2', (196 + Math.sin(a) * (i % 2 ? 70 : 76)).toFixed(1));
  $('sparks').append(l);
}

async function load() {
  if (api) return api.load();
  const saved = localStorage.getItem('stone-state');
  if (saved) return JSON.parse(saved);
  return (await fetch('milestones.json')).json();
}
function save() {
  if (api) api.save(state); else localStorage.setItem('stone-state', JSON.stringify(state));
}
function daysSince(iso) {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}
function curMs() { return state.milestones[state.current]; }

function labelOf(m) { return m ? String(m.id).replace(/^M/i, '') : '✓'; }

function renderFront() {
  if (cutting) return;   // the cut shows the sealed stone until the halves rejoin
  const all = state.current >= state.milestones.length;
  const m = all ? null : curMs();
  const label = labelOf(m);
  $('num').textContent = label; $('numShade').textContent = label;
  const prog = m ? m.items.filter(i => i.done).length / m.items.length : 1;
  $('ring').setAttribute('stroke-dasharray', `${(prog * 283).toFixed(1)} 283`);
  $('ring').style.opacity = prog > 0 ? '' : '0';
  card.classList.toggle('paused', !!m && m.status === 'paused');
  const d = m ? daysSince(m.lastProgress || m.startedAt) : null;
  card.classList.toggle('stale', !!m && m.status === 'active' && d !== null && d >= (state.settings.staleDays || 5));
}

function renderBack() {
  const m = state.milestones[view];
  $('mid').textContent = m.id;
  $('prev').disabled = view === 0;
  $('next').disabled = view === state.milestones.length - 1;
  $('title').textContent = m.title;

  const d = daysSince(m.lastProgress);
  let meta = T('status.' + m.status);
  if (m.status === 'done' && m.doneAt) meta += ' · ' + new Date(m.doneAt).toLocaleDateString(window.StoneI18n.locale(lang));
  else if (m.status === 'active' || m.status === 'paused') meta += ' · ' + (d === null ? T('stone.noProgress') : d === 0 ? T('stone.progressToday') : T('stone.progressDays', { n: d }));
  $('meta').textContent = meta;

  const editable = m.status === 'active' || m.status === 'paused';
  const ul = $('items'); ul.innerHTML = '';
  m.items.forEach((it, idx) => {
    const li = document.createElement('li');
    if (it.done) li.classList.add('done');
    const t = document.createElement('span'); t.className = 't'; t.textContent = it.text;
    const pm = document.createElement('span'); pm.className = 'pm';
    const plus = document.createElement('button'); plus.textContent = '+'; plus.title = T('stone.itemDone');
    const minus = document.createElement('button'); minus.textContent = '−'; minus.title = T('stone.itemNotDone');
    plus.classList.toggle('on', it.done); minus.classList.toggle('on', !it.done && !!it.touched);
    plus.disabled = minus.disabled = !editable;
    plus.onclick = () => mark(idx, true);
    minus.onclick = () => mark(idx, false);
    pm.append(plus, minus); li.append(t, pm); ul.append(li);
  });

  const allDone = m.items.every(i => i.done);
  $('pause').classList.toggle('hidden', !editable);
  $('pause').textContent = m.status === 'paused' ? T('stone.resume') : T('stone.pause');
  $('seal').classList.toggle('hidden', !(editable && allDone));
  $('retro').classList.toggle('hidden', !(editable && allDone));
  $('retroRead').classList.toggle('hidden', !(m.status === 'done' && m.retro));
  $('retroRead').textContent = m.retro ? '“' + m.retro + '”' : '';
}

function render() { renderFront(); renderBack(); }

// Depo etiketi: kapalı taşın tepesinde kısa ad, açık planın başında owner/name.
function renderSource() {
  $('repoTag').textContent = source.name;
  $('repoTagBox').classList.toggle('hidden', !source.name);
  $('repoLine').textContent = source.full;
  $('repoLine').classList.toggle('hidden', !source.full);
}

function mark(idx, val) {
  const m = state.milestones[view];
  m.items[idx].done = val; m.items[idx].touched = true;
  m.lastProgress = new Date().toISOString();
  if (m.status === 'paused') m.status = 'active';
  save(); render();
}

$('pause').onclick = () => {
  const m = state.milestones[view];
  m.status = m.status === 'paused' ? 'active' : 'paused';
  save(); render();
};

$('seal').onclick = () => {
  const m = state.milestones[view];
  const sealedLabel = labelOf(m);
  m.status = 'done'; m.doneAt = new Date().toISOString(); m.retro = $('retro').value.trim();
  $('retro').value = '';
  const nextIdx = state.milestones.findIndex(x => x.status === 'pending' || x.status === 'active' || x.status === 'paused');
  state.current = nextIdx === -1 ? state.milestones.length : nextIdx;
  if (nextIdx !== -1 && state.milestones[nextIdx].status === 'pending') {
    state.milestones[nextIdx].status = 'active';
    state.milestones[nextIdx].startedAt = new Date().toISOString();
  }
  save();
  closeCard();
  setTimeout(() => { renderBack(); playSeal(sealedLabel); }, 700);
};

// --- Mühürleme anı: Kesik ---
// A samurai appears beside the stone, flashes in with one diagonal draw-cut,
// the halves slide apart along the cut, the blade goes back into its scabbard,
// the halves slam back together with a gold seam, and only then does the stone
// show the next milestone (with the glow, waves and sparks of v0.5).
// Times in seconds from the start; the sound is scheduled on the same clock.
const SEAL_T = { dash: 0.75, split: 1.2, sheath: 1.95, join: 2.05, advance: 2.25, leave: 3.1, end: 4.0 };

let cutting = false;   // true while the sealed stone is shown cut in two
let sealTimers = [];
const fx = $('fx'), samurai = $('samurai'), frontSvg = $('frontSvg');

function later(sec, fn) { sealTimers.push(setTimeout(fn, sec * 1000)); }

function resetSeal() {
  sealTimers.forEach(clearTimeout); sealTimers = [];
  [samurai, $('dashTrail'), $('halfA'), $('halfB'), $('crackLight'), $('seam'), $('slash'), frontSvg]
    .forEach(el => el.getAnimations().forEach(a => a.cancel()));
  fx.classList.remove('on');
  card.classList.remove('cutting', 'sealing');
  cutting = false;
}

// Where the samurai stands, in page pixels, from where the closed stone is now.
function samuraiSpots() {
  const r = frontSvg.getBoundingClientRect();
  const s = (r.height * 0.85) / 160;                 // figure is 160 units tall
  const top = r.bottom - r.height * 0.015 - 160 * s;   // feet on the stone's ground line
  const stoneLeft = r.left + r.width * 0.12;           // the stone's left edge inside its 300 x 450 box
  const readyX = stoneLeft - r.width * 0.7 - 104 * s;  // a few steps away, facing the stone
  const strikeX = stoneLeft + r.width * 0.04 - 120 * s; // front foot at the stone after the cut
  const tf = x => `translate(${x.toFixed(1)}px, ${top.toFixed(1)}px) scale(${s.toFixed(4)})`;
  return { s, top, readyX, strikeX, ready: tf(readyX), strike: tf(strikeX) };
}

function playSeal(sealedLabel) {
  if (card.classList.contains('open')) {       // the cut happens on the closed stone
    closeCard();
    setTimeout(() => playSeal(sealedLabel), 700);
    return;
  }
  resetSeal();
  cutting = true;

  // Show the stone that is being sealed, with a full ring, until the halves rejoin.
  const label = sealedLabel || $('num').textContent;
  $('num').textContent = label; $('numShade').textContent = label;
  $('ring').setAttribute('stroke-dasharray', '283 283'); $('ring').style.opacity = '';
  card.classList.remove('paused', 'stale');

  if (sound) sealSound();

  const p = samuraiSpots();
  samurai.dataset.pose = 'ready';
  samurai.style.transform = p.ready;
  fx.classList.add('on');
  // 1. The samurai gathers out of ink, hand on the hilt.
  samurai.animate([
    { opacity: 0, filter: 'blur(4px)', transform: p.ready + ' translateY(6px)' },
    { opacity: 1, filter: 'blur(0px)', transform: p.ready }
  ], { duration: 450, easing: 'ease-out' });

  // 2. The draw: one flash across, the blade's arc over the stone, a white streak.
  later(SEAL_T.dash, () => {
    samurai.dataset.pose = 'strike';
    samurai.style.transform = p.strike;
    const y = p.top + 88 * p.s, w = 16 * p.s;
    const x1 = p.readyX + 100 * p.s, x2 = p.strikeX + 60 * p.s;
    $('dashTrail').setAttribute('points', `${x1},${y} ${x2},${y - w} ${x2},${y + w}`);
    $('dashTrail').animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
    card.classList.add('cutting');
    const slash = $('slash'), len = slash.getTotalLength();
    slash.animate([
      { opacity: 1, strokeDasharray: `0 ${len}`, strokeWidth: 9 },
      { opacity: 1, strokeDasharray: `${len} 0`, strokeWidth: 7, offset: 0.25 },
      { opacity: 0, strokeDasharray: `${len} 0`, strokeWidth: 1 }
    ], { duration: 420, easing: 'ease-out' });
    $('seam').animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.3 }, { opacity: 0.7 }],
      { duration: SEAL_T.split - SEAL_T.dash, fill: 'forwards' });
    frontSvg.animate([
      { transform: 'translateX(0)' }, { transform: 'translateX(3px)' },
      { transform: 'translateX(-2px)' }, { transform: 'translateX(0)' }
    ], { duration: 180 });
  });

  // 3. A held breath, then the halves slide apart along the cut; light from inside.
  later(SEAL_T.split, () => {
    const apart = { duration: (SEAL_T.sheath - SEAL_T.split) * 1000, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' };
    $('halfA').animate([{ transform: 'none' }, { transform: 'translate(-30px, -6px) rotate(-4deg)', offset: 0.35 }, { transform: 'translate(-32px, -7px) rotate(-4.4deg)' }], apart);
    $('halfB').animate([{ transform: 'none' }, { transform: 'translate(9px, 12px) rotate(2deg)', offset: 0.35 }, { transform: 'translate(10px, 13px) rotate(2.2deg)' }], apart);
    $('crackLight').animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.85 }], apart);
    $('seam').getAnimations().forEach(a => a.cancel());
  });

  // 4. The blade returns to its scabbard.
  later(SEAL_T.sheath, () => { samurai.dataset.pose = 'rest'; });

  // 5. The halves slam back together; a gold seam marks the stone as finished.
  later(SEAL_T.join, () => {
    const back = { duration: 160, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' };
    $('halfA').animate([{ transform: 'translate(-32px, -7px) rotate(-4.4deg)' }, { transform: 'none' }], back);
    $('halfB').animate([{ transform: 'translate(10px, 13px) rotate(2.2deg)' }, { transform: 'none' }], back);
    $('crackLight').animate([{ opacity: 0.85 }, { opacity: 0 }], back);
  });

  // 6. The stone moves on: next number, glow, waves, sparks, and the seam fades.
  later(SEAL_T.advance, () => {
    card.classList.remove('cutting');
    cutting = false;
    renderFront();
    void card.offsetWidth;
    card.classList.add('sealing');
    $('seam').animate([{ opacity: 1, strokeWidth: 4 }, { opacity: 0.9, strokeWidth: 2.2, offset: 0.3 }, { opacity: 0 }],
      { duration: 2200, easing: 'ease-in' });
  });

  // 7. The samurai bows out into ink.
  later(SEAL_T.leave, () => {
    samurai.animate([
      { opacity: 1, filter: 'blur(0px)', transform: p.strike },
      { opacity: 0, filter: 'blur(5px)', transform: p.strike + ' translateY(-8px)' }
    ], { duration: 850, easing: 'ease-in', fill: 'forwards' });
  });
  later(SEAL_T.end, () => { fx.classList.remove('on'); card.classList.remove('sealing'); samurai.getAnimations().forEach(a => a.cancel()); });
}

// --- Sound: generated with Web Audio, no audio files ---
// A drum and a low breath as the samurai gathers, a whoosh and ringing steel
// on the draw, a crack and rumble as the stone parts, a scabbard click, then
// two drum hits under a wide brass-like chord and three bells as it rejoins.
let audio = null, bus = null;

function soundBus() {
  audio = audio || new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  if (bus) return bus;
  const comp = audio.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
  comp.connect(audio.destination);
  const out = audio.createGain(); out.gain.value = 0.5; out.connect(comp);
  // Reverb from decaying noise: gives the hits a large, open space.
  const rate = audio.sampleRate, len = Math.floor(rate * 2.8);
  const ir = audio.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  const verb = audio.createConvolver(); verb.buffer = ir;
  const wet = audio.createGain(); wet.gain.value = 0.35;
  verb.connect(wet).connect(out);
  const noise = audio.createBuffer(1, rate * 2, rate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  bus = { out, verb, noise };
  return bus;
}

// Send a node to the dry output and to the reverb.
function route(node, wet) {
  node.connect(bus.out);
  if (wet > 0) { const g = audio.createGain(); g.gain.value = wet; node.connect(g).connect(bus.verb); }
}

function envelope(param, t, peak, attack, decay) {
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(peak, t + attack);
  param.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(type, freq, t, peak, attack, decay, { to = null, wet = 0.3 } = {}) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay * 0.6);
  envelope(g.gain, t, peak, attack, decay);
  o.connect(g); route(g, wet);
  o.start(t); o.stop(t + attack + decay + 0.05);
}

function hiss(t, peak, attack, decay, type, f1, f2, q, wet) {
  const src = audio.createBufferSource(); src.buffer = bus.noise; src.loop = true;
  const f = audio.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f1, t);
  f.frequency.exponentialRampToValueAtTime(f2, t + attack + decay);
  const g = audio.createGain(); envelope(g.gain, t, peak, attack, decay);
  src.connect(f).connect(g); route(g, wet);
  src.start(t); src.stop(t + attack + decay + 0.05);
}

function drum(t, p) {
  tone('sine', 95, t, p, 0.005, 0.9, { to: 46, wet: 0.35 });
  tone('triangle', 190, t, p * 0.15, 0.003, 0.15, { to: 90, wet: 0.1 });
  hiss(t, p * 0.5, 0.002, 0.12, 'lowpass', 700, 200, 0.7, 0.2);
}

function chord(t) {
  const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.9;
  f.frequency.setValueAtTime(220, t);
  f.frequency.exponentialRampToValueAtTime(2600, t + 0.35);
  f.frequency.exponentialRampToValueAtTime(700, t + 2.6);
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
  g.gain.setValueAtTime(0.5, t + 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
  f.connect(g); route(g, 0.5);
  // D major, wide: D2 A2 D3 F#3 A3 D4, each as two slightly detuned saws.
  [73.42, 110, 146.83, 185.0, 220, 293.66].forEach((freq, i) => {
    [-7, 7].forEach(cents => {
      const o = audio.createOscillator(), v = audio.createGain();
      o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = cents;
      v.gain.value = i < 2 ? 0.08 : 0.055;
      o.connect(v).connect(f); o.start(t); o.stop(t + 3.1);
    });
  });
}

function sealSound() {
  try {
    soundBus();
    const t = audio.currentTime + 0.04, T = SEAL_T;
    // 1. Gathering: a drum, then a low breath rising toward the draw.
    drum(t, 0.7);
    hiss(t + 0.05, 0.14, T.dash - 0.12, 0.06, 'lowpass', 180, 900, 0.8, 0.3);
    // 2. The draw: a whoosh, the edge, and steel ringing (inharmonic partials).
    hiss(t + T.dash - 0.06, 0.5, 0.05, 0.22, 'bandpass', 700, 5000, 1.2, 0.3);
    hiss(t + T.dash, 0.25, 0.001, 0.04, 'highpass', 4000, 4000, 0.7, 0.2);
    [[1780, 0.2, 1.6], [2610, 0.14, 1.3], [3790, 0.1, 1.0], [5180, 0.07, 0.8], [7020, 0.05, 0.6]]
      .forEach(([f, p, d]) => tone('sine', f, t + T.dash, p, 0.003, d, { to: f * 0.985, wet: 0.5 }));
    // 3. The stone parts: a crack and a ground rumble.
    hiss(t + T.split, 0.45, 0.002, 0.09, 'highpass', 1800, 900, 0.7, 0.3);
    hiss(t + T.split + 0.03, 0.35, 0.01, 0.6, 'lowpass', 260, 90, 0.8, 0.3);
    tone('sine', 58, t + T.split, 0.4, 0.01, 0.7, { to: 40, wet: 0.3 });
    // 4. The scabbard click.
    tone('sine', 3300, t + T.sheath, 0.12, 0.002, 0.12, { wet: 0.4 });
    tone('sine', 4950, t + T.sheath + 0.012, 0.08, 0.002, 0.09, { wet: 0.4 });
    hiss(t + T.sheath, 0.15, 0.001, 0.02, 'highpass', 3500, 3500, 0.7, 0.2);
    // 5. Rejoined: two drum hits under a wide chord, then three bells as it moves on.
    drum(t + T.join, 1); drum(t + T.join + 0.2, 0.75);
    chord(t + T.join + 0.02);
    [[587.33, 0], [880, 0.14], [1174.66, 0.28]].forEach(([f, d]) =>
      tone('triangle', f, t + T.advance + d, 0.16, 0.01, 2.2, { wet: 0.6 }));
  } catch (e) { console.warn('[milestone-stone] sound failed', e); }
}

// --- Sayaç: seri, tamamlanan iş, mühürlenen taş ---
async function renderStats() {
  if (!api) { $('stats').textContent = ''; return; }
  const s = await api.stats();
  const parts = [];
  if (s.streak >= 2) parts.push(T('stats.streak', { n: s.streak }));
  else if (s.streak === 1) parts.push(T('stats.today'));
  parts.push(T('stats.done', { n: s.done }));
  if (s.sealed) parts.push(T('stats.sealed', { n: s.sealed }));
  $('stats').textContent = parts.join(' · ');
}

$('prev').onclick = e => { e.stopPropagation(); if (view > 0) { view--; renderBack(); } };
$('next').onclick = e => { e.stopPropagation(); if (view < state.milestones.length - 1) { view++; renderBack(); } };
$('flipBack').onclick = e => { e.stopPropagation(); closeCard(); };
$('hideStone').onclick = e => {
  e.stopPropagation();
  closeCard();
  if (api) { api.setIgnore(true); api.hide(); }
};

function openCard() {
  view = Math.min(state.current, state.milestones.length - 1);
  renderBack();
  renderStats();
  if (api) api.cardOpen(true);   // kenara yakınsa plan ekrana sığsın diye pencere içeri alınır
  card.classList.add('open');
}

function closeCard() {
  if (!card.classList.contains('open')) return;
  card.classList.remove('open');
  if (api) api.cardOpen(false);
}

// --- Sürükleme: kapalı taşı basılı tutup çek ---
// Birkaç pikselden az kayma tıklama sayılır ve taşı açar.
let drag = null, justDragged = false;
card.addEventListener('pointerdown', e => {
  if (!api || e.button !== 0 || card.classList.contains('open')) return;
  drag = { x: e.screenX, y: e.screenY, id: e.pointerId, started: false };
});
card.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.screenX - drag.x, dy = e.screenY - drag.y;
  if (!drag.started) {
    if (Math.hypot(dx, dy) < 5) return;
    drag.started = true;
    card.setPointerCapture(drag.id);
    card.classList.add('dragging');
    api.dragStart();
  }
  api.dragMove(dx, dy);
});
function endDrag() {
  if (!drag) return;
  if (drag.started) { justDragged = true; card.classList.remove('dragging'); api.dragEnd(); }
  drag = null;
}
card.addEventListener('pointerup', endDrag);
card.addEventListener('pointercancel', endDrag);

card.addEventListener('click', (e) => {
  if (justDragged) { justDragged = false; return; }
  if (card.classList.contains('open') || e.target.closest('.back')) return;
  openCard();
});

// Electron: taşın dışı tıklanabilir masaüstü olarak kalsın
if (api) {
  card.addEventListener('mouseenter', () => api.setIgnore(false));
  card.addEventListener('mouseleave', () => { if (!(drag && drag.started)) api.setIgnore(true); });
  api.onExternalChange(async () => {
    // Skill ya da GitHub taşı mühürlediyse mühürleme anını burada da oynat.
    const before = state && state.milestones[state.current];
    state = await load(); render();
    const after = before && state.milestones.find(m => m.id === before.id);
    if (after && before.status !== 'done' && after.status === 'done') playSeal(labelOf(before));
  });
  api.onStatsChanged(() => { if (card.classList.contains('open')) renderStats(); });
  api.onView(v => {
    $('stage').style.setProperty('--closed', String(v.closedScale));   // taş ve depo etiketi birlikte
    sound = v.sound;
    if (v.lang && v.lang !== lang) {
      lang = v.lang;
      applyStaticTexts();
      if (state) { renderBack(); if (card.classList.contains('open')) renderStats(); }
    }
  });
  api.onOpenCard(() => { if (state) openCard(); });
  // Tepsideki "Dene" kimliksiz gelir; başka depoya geçince orada mühürlenen taşın kimliğiyle gelir.
  api.onPlaySeal(id => playSeal(id ? labelOf({ id }) : undefined));
  // Taş başka bir depoya geçti: planı yeniden yükle, bunu bir değişiklik sayma.
  api.onSource(async s => {
    source = s || { name: '', full: '' };
    renderSource();
    if (!s || !s.reload) return;
    if (cutting) resetSeal();   // önceki deponun kesiği yarıda kalsın
    state = await load();
    view = Math.min(state.current, state.milestones.length - 1);
    render();
    if (card.classList.contains('open')) renderStats();
  });
}

(async () => {
  applyStaticTexts();
  state = await load();
  const m = state.milestones[state.current];
  if (m && m.status === 'active' && !m.startedAt) { m.startedAt = new Date().toISOString(); save(); }
  render();
})();
