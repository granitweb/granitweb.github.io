'use strict';

// Суфлёр: текст сценария фрагментами, как текст песни. Текущий фрагмент — белый и резкий,
// остальные — прозрачные и размытые. Свайп вверх (или тап) — следующий фрагмент.

const STORE = 'prompter:';
const WPM = 140;            // темп начитки, слов в минуту — для оценки оставшегося времени
const FONT_MIN = 20;
const FONT_MAX = 44;
const FONT_DEFAULT = 28;

const $ = (id) => document.getElementById(id);
const scroller = $('scroller');
const track = $('track');

let library = [];           // [{id, title, cover?, file?, md?, custom?}]
let script = null;          // {id, title, items, frags, sections}
let active = -1;
let offsets = [];
let anchor = 240;
let fontSize = FONT_DEFAULT;
let rafPending = false;
let saveTimer = 0;

/* ---------- Хранилище (в приватном режиме может не работать) ---------- */
function load(key, fallback) {
  try {
    const v = localStorage.getItem(STORE + key);
    return v === null ? fallback : JSON.parse(v);
  } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(STORE + key, JSON.stringify(value)); } catch (e) { /* без памяти */ }
}

/* ---------- Разбор текста ---------- */
function splitSentences(text) {
  const parts = text.match(/[^.!?…]+(?:[.!?…]+[»"”)]*|$)/g) || [text];
  return parts.map((s) => s.trim()).filter(Boolean);
}

// Короткие предложения склеиваем со следующим, чтобы не листать по три слова.
function toFragments(paragraph) {
  const out = [];
  for (const s of splitSentences(paragraph)) {
    const last = out[out.length - 1];
    if (last && last.length < 34 && last.length + s.length < 95) out[out.length - 1] = last + ' ' + s;
    else out.push(s);
  }
  if (out.length > 1 && out[out.length - 1].length < 22 && out[out.length - 2].length < 90) {
    const tail = out.pop();
    out[out.length - 1] += ' ' + tail;
  }
  return out;
}

function parse(md, fallbackTitle) {
  md = md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const items = [];
  const sections = [];
  let title = fallbackTitle || 'Сценарий';
  let section = '';
  let para = [];
  let gotTitle = false;

  const clean = (s) => s.replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
  const flush = () => {
    const text = clean(para.join(' '));
    para = [];
    if (!text) return;
    for (const f of toFragments(text)) items.push({ type: 'frag', text: f, section });
  };

  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m;
    if (!gotTitle && (m = line.match(/^#\s+(.+)/))) {
      flush();
      gotTitle = true;
      title = clean(m[1]);
    } else if ((m = line.match(/^#{1,6}\s+(.+)/))) {
      flush();
      section = clean(m[1]).replace(/^B\d+\.\s*/, '');
      sections.push({ title: section, index: items.length });
      items.push({ type: 'label', text: section, section });
    } else if ((m = line.match(/^>\s*(.*)/))) {
      flush();
      if (clean(m[1])) items.push({ type: 'hint', text: clean(m[1]), section });
    } else {
      para.push(line.replace(/^[-*•]\s+/, ''));
    }
  }
  flush();

  const frags = [];
  items.forEach((it, i) => {
    if (it.type === 'frag') {
      it.f = frags.length;
      it.words = it.text.split(/\s+/).length;
      frags.push(i);
    }
  });
  // Заголовки и подсказки размываются вместе со следующим фрагментом
  let next = frags.length - 1;
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i].type === 'frag') next = items[i].f;
    else items[i].f = Math.max(next, 0);
  }
  // Раздел → его первый фрагмент
  for (const s of sections) {
    const first = items.slice(s.index).find((it) => it.type === 'frag');
    s.frag = first ? first.f : frags.length - 1;
  }
  return { title, items, frags, sections: sections.filter((s) => frags.length) };
}

/* ---------- Отрисовка ---------- */
function render() {
  track.textContent = '';
  const frag = document.createDocumentFragment();
  script.items.forEach((it) => {
    const el = document.createElement(it.type === 'frag' ? 'p' : 'div');
    el.className = it.type + ' far';
    el.textContent = it.text;
    if (it.type === 'frag') el.dataset.f = it.f;
    it.el = el;
    frag.appendChild(el);
  });
  if (!script.frags.length) {
    const el = document.createElement('p');
    el.className = 'frag d0';
    el.textContent = 'В сценарии нет текста';
    frag.appendChild(el);
  }
  track.appendChild(frag);

  $('scriptTitle').textContent = script.title;
  document.title = script.title + ' — Суфлёр';
}

function fragEl(f) { return script.items[script.frags[f]].el; }

function measure() {
  const top = document.querySelector('.top').getBoundingClientRect().bottom;
  document.documentElement.style.setProperty('--top-h', Math.round(top) + 'px');
  anchor = Math.round(Math.max(top + 64, scroller.clientHeight * 0.3));
  document.documentElement.style.setProperty('--anchor', anchor + 'px');
  offsets = script.frags.map((i) => script.items[i].el.offsetTop);
}

function setActive(f) {
  if (f === active || !script.frags.length) return;
  const prev = active;
  active = f;
  const touched = new Set();
  for (const c of [prev, f]) {
    if (c < 0) continue;
    for (let k = c - 3; k <= c + 3; k++) touched.add(k);
  }
  // Обновляем классы только у элементов рядом со старым и новым фрагментом
  script.items.forEach((it) => {
    if (!touched.has(it.f) && prev >= 0) return;
    const d = Math.abs(it.f - f);
    const cls = d === 0 ? 'd0' : d === 1 ? 'd1' : d === 2 ? 'd2' : 'far';
    it.el.className = it.type + ' ' + cls;
  });

  const item = script.items[script.frags[f]];
  $('sectionTitle').textContent = item.section || '';
  const total = script.frags.length;
  $('progressFill').style.width = (total > 1 ? (f / (total - 1)) * 100 : 100) + '%';
  $('posLabel').textContent = (f + 1) + ' из ' + total;
  let words = 0;
  for (let k = f; k < total; k++) words += script.items[script.frags[k]].words;
  const min = Math.round(words / WPM);
  $('timeLabel').textContent = f === total - 1 ? 'последний фрагмент' : (min < 1 ? 'меньше минуты' : '≈ ' + min + ' мин');

  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => save('pos:' + script.id, f), 300);
}

function nearest() {
  const y = scroller.scrollTop + anchor;
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (offsets[mid] <= y + 4) lo = mid; else hi = mid - 1;
  }
  if (lo + 1 < offsets.length && offsets[lo + 1] - y < y - offsets[lo]) lo++;
  return lo;
}

function onScroll() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    if (offsets.length) setActive(nearest());
    hideHelp();
  });
}

function go(f, instant) {
  if (!script.frags.length) return;
  f = Math.max(0, Math.min(script.frags.length - 1, f));
  scroller.scrollTo({ top: offsets[f] - anchor, behavior: instant ? 'auto' : 'smooth' });
  setActive(f);
}

/* ---------- Сценарии ---------- */
async function loadLibrary() {
  let builtIn = [];
  try {
    const res = await fetch('scripts/index.json', { cache: 'no-cache' });
    if (res.ok) builtIn = await res.json();
  } catch (e) { /* без встроенных сценариев */ }
  const custom = load('custom', []).map((c) => Object.assign({ custom: true }, c));
  library = custom.concat(builtIn);
}

async function openScript(id) {
  const entry = library.find((e) => e.id === id) || library[0];
  if (!entry) {
    script = parse('# Суфлёр\n\nДобавьте сценарий через меню «•••»: вставьте текст или откройте файл.');
    script.id = 'empty';
  } else {
    let md = entry.md;
    if (md === undefined) {
      try {
        const res = await fetch(entry.file, { cache: 'no-cache' });
        md = res.ok ? await res.text() : '# ' + entry.title + '\n\nНе удалось загрузить сценарий.';
      } catch (e) {
        md = '# ' + entry.title + '\n\nНе удалось загрузить сценарий — нет связи.';
      }
    }
    script = parse(md, entry.title);
    script.title = entry.title;
    script.id = entry.id;
    save('current', entry.id);
  }
  active = -1;
  render();
  measure();
  const pos = Math.min(load('pos:' + script.id, 0), Math.max(script.frags.length - 1, 0));
  go(pos, true);
}

function addCustom(title, md) {
  const id = 'c' + Date.now().toString(36);
  const custom = load('custom', []);
  custom.unshift({ id, title: title || 'Без названия', md });
  save('custom', custom);
  return id;
}

function removeCustom(id) {
  save('custom', load('custom', []).filter((c) => c.id !== id));
  try { localStorage.removeItem(STORE + 'pos:' + id); } catch (e) { /* ничего */ }
}

/* ---------- Размер шрифта ---------- */
function applyFont(size, keep) {
  fontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, size));
  document.documentElement.style.setProperty('--fs', fontSize + 'px');
  $('fontValue').textContent = fontSize + ' px';
  save('font', fontSize);
  if (keep && script) {
    const f = active;
    measure();
    go(f, true);
  }
}

/* ---------- Меню ---------- */
function renderMenu() {
  const list = $('scriptList');
  list.textContent = '';
  for (const e of library) {
    const b = document.createElement('div');
    b.className = 'item' + (script && e.id === script.id ? ' current' : '');
    b.setAttribute('role', 'button');
    b.tabIndex = 0;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = e.title;
    b.appendChild(name);
    if (e.custom) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'del';
      del.textContent = 'Удалить';
      del.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (del.dataset.armed) {
          removeCustom(e.id);
          library = library.filter((x) => x.id !== e.id);
          if (script.id === e.id) openScript(library[0] && library[0].id);
          renderMenu();
        } else {
          del.dataset.armed = '1';
          del.textContent = 'Точно?';
        }
      });
      b.appendChild(del);
    }
    b.addEventListener('click', () => { closeMenu(); if (e.id !== script.id) openScript(e.id); });
    list.appendChild(b);
  }

  const sec = $('sectionList');
  sec.textContent = '';
  let current = -1;
  script.sections.forEach((s, i) => { if (s.frag <= active) current = i; });
  script.sections.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item' + (i === current ? ' current' : '');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = s.title;
    const meta = document.createElement('span');
    meta.className = 'meta';
    meta.textContent = s.frag + 1;
    b.append(name, meta);
    b.addEventListener('click', () => { closeMenu(); go(s.frag); });
    sec.appendChild(b);
  });
  $('sectionList').previousElementSibling.hidden = !script.sections.length;
  sec.hidden = !script.sections.length;
}

function openMenu() {
  renderMenu();
  $('panelMain').hidden = false;
  $('panelPaste').hidden = true;
  $('sheet').hidden = false;
}
function closeMenu() {
  $('sheet').hidden = true;
  scroller.focus({ preventScroll: true });
}

/* ---------- Экран не гаснет ---------- */
let wakeLock = null;
async function keepAwake() {
  const note = $('wakeNote');
  if (!('wakeLock' in navigator)) {
    note.textContent = 'Этот браузер не умеет держать экран включённым — увеличьте время автоблокировки в настройках телефона.';
    return;
  }
  if (wakeLock || document.visibilityState !== 'visible') return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    note.textContent = 'Экран не гаснет, пока открыт суфлёр.';
    wakeLock.addEventListener('release', () => { wakeLock = null; });
  } catch (e) {
    note.textContent = 'Не удалось запретить экрану гаснуть — коснитесь текста ещё раз.';
  }
}

/* ---------- Подсказка при первом запуске ---------- */
function showHelp() {
  if (load('seenHelp', false)) return;
  $('help').hidden = false;
}
let helpTimer = 0;
function hideHelp() {
  const h = $('help');
  if (h.hidden || helpTimer) return;
  helpTimer = setTimeout(() => {
    h.classList.add('out');
    setTimeout(() => { h.hidden = true; }, 400);
    save('seenHelp', true);
  }, 1200);
}

/* ---------- События ---------- */
scroller.addEventListener('scroll', onScroll, { passive: true });

scroller.addEventListener('click', (e) => {
  const el = e.target.closest('.frag');
  if (!el || el.dataset.f === undefined) return;
  const f = Number(el.dataset.f);
  go(f === active ? active + 1 : f);
});

document.addEventListener('keydown', (e) => {
  if (!$('sheet').hidden) {
    if (e.key === 'Escape') closeMenu();
    return;
  }
  const next = ['ArrowDown', 'ArrowRight', 'PageDown', ' ', 'Enter'];
  const prev = ['ArrowUp', 'ArrowLeft', 'PageUp', 'Backspace'];
  if (next.includes(e.key)) { e.preventDefault(); go(active + 1); }
  else if (prev.includes(e.key)) { e.preventDefault(); go(active - 1); }
  else if (e.key === 'Home') { e.preventDefault(); go(0); }
  else if (e.key === 'End') { e.preventDefault(); go(script.frags.length - 1); }
});

document.addEventListener('pointerdown', keepAwake, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (!script) return; const f = active; measure(); go(f, true); }, 150);
});

$('menuBtn').addEventListener('click', openMenu);
$('sheet').addEventListener('click', (e) => { if (e.target.hasAttribute('data-close')) closeMenu(); });
$('fontMinus').addEventListener('click', () => applyFont(fontSize - 2, true));
$('fontPlus').addEventListener('click', () => applyFont(fontSize + 2, true));
$('restartBtn').addEventListener('click', () => { closeMenu(); go(0); });

$('pasteBtn').addEventListener('click', () => {
  $('panelMain').hidden = true;
  $('panelPaste').hidden = false;
  $('pasteTitle').value = '';
  $('pasteText').value = '';
  $('pasteText').focus();
});
$('pasteCancel').addEventListener('click', () => { $('panelPaste').hidden = true; $('panelMain').hidden = false; });
$('pasteSave').addEventListener('click', async () => {
  const text = $('pasteText').value.trim();
  if (!text) { $('pasteText').focus(); return; }
  const parsed = parse(text, $('pasteTitle').value.trim() || '');
  const title = $('pasteTitle').value.trim() || (parsed.title !== 'Сценарий' ? parsed.title : text.slice(0, 40));
  const id = addCustom(title, text);
  await loadLibrary();
  closeMenu();
  openScript(id);
});

$('fileInput').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const text = await file.text();
  const parsed = parse(text, '');
  const title = parsed.title && parsed.title !== 'Сценарий' ? parsed.title : file.name.replace(/\.[^.]+$/, '');
  const id = addCustom(title, text);
  await loadLibrary();
  closeMenu();
  openScript(id);
});

/* ---------- Запуск ---------- */
(async function init() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  applyFont(load('font', FONT_DEFAULT), false);
  await loadLibrary();
  await openScript(load('current', library[0] && library[0].id));
  showHelp();
  scroller.focus({ preventScroll: true });
})();
