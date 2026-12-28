// Дента Плюс — концепт «Карта улыбки». Без библиотек. Анимации включены у всех (html.motion), ?motion=off — выключить.
// Прежняя версия — _archive/v1-2026-12-28.

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const motion = document.documentElement.classList.contains('motion');
const fmt = new Intl.NumberFormat('ru-RU');
const money = (n) => fmt.format(n).replace(/ | /g, ' ');
const desktop = window.matchMedia('(min-width: 901px)');
const wide = window.matchMedia('(min-width: 1101px)');   // выноски вокруг схемы помещаются только с 1101 px
const coarse = window.matchMedia('(pointer: coarse)');

// ---------- верх: буквы логотипа поднимаются, когда шрифт загрузился; «Открыто/Закрыто» по времени клиники ----------
function initLogo(done) {
  const logo = $('.logo');
  let fired = false;
  const go = () => { if (fired) return; fired = true; logo.classList.add('is-ready'); done(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(go));
  setTimeout(go, 1500);   // шрифт завис — не ждём
}

const HOURS = { open: 9, close: 21, zone: 'Europe/Moscow' };   // [часы работы клиники] — поменять вместе с текстами
function initStatus() {
  const el = $('#status');
  if (!el) return;
  const paint = () => {
    let h;
    try { h = +new Intl.DateTimeFormat('ru-RU', { hour: 'numeric', hour12: false, timeZone: HOURS.zone }).format(new Date()); } catch (e) { return; }
    const open = h >= HOURS.open && h < HOURS.close;
    el.classList.toggle('is-closed', !open);
    $('span', el).textContent = open ? `Открыто до ${HOURS.close}:00` : `Закрыто · с ${HOURS.open}:00`;
    el.hidden = false;
  };
  paint();
  setInterval(paint, 60000);
}

// «Выделение» под «понятной сметой»: пробегает один раз, в конце мигает каретка
function initSweep() {
  const s = $('.sweep');
  if (!s || !motion) return;
  setTimeout(() => {
    s.classList.add('is-on');
    s.addEventListener('transitionend', () => {
      const c = document.createElement('i');
      c.className = 'caret';
      c.setAttribute('aria-hidden', 'true');
      s.after(c);
      setTimeout(() => c.remove(), 4500);
    }, { once: true });
  }, 400);
}

// ---------- 01. схема зубов (FDI) ----------
// Дуги — параболы-«подковы»: от резцов боковины расходятся к молярам, как у настоящей зубной дуги; верхняя шире нижней,
// моляры сходятся у линии смыкания. Зубы ставятся по длине дуги от средней линии, ширина — по типу зуба.
const VB = { w: 800, h: 560 };
const BITE = 281;   // линия смыкания по высоте схемы
const ARCH = {
  cx: 400, gap: 5, p: 2.4,                        // p — «крутизна» боковин
  upper: { y0: 62, dir: 1, X: 204, depth: 206 },   // от вершины (резцы) вниз к молярам
  lower: { y0: 500, dir: -1, X: 184, depth: 200 }, // от низа (резцы) вверх к молярам
};
// от средней линии к молярам: [ширина вдоль дуги, высота]
const K = 1.32;   // общий масштаб зубов: дуги доходят почти до линии смыкания
const UPPER = [[24, 30], [19, 28], [22, 32], [24, 30], [24, 30], [33, 34], [31, 33], [28, 31]].map(([w, h]) => [w * K, h * K]);
const LOWER = [[17, 27], [18, 27], [21, 31], [23, 29], [24, 29], [34, 33], [32, 32], [29, 30]].map(([w, h]) => [w * K, h * K]);
// подписи зон: точка выноски в координатах схемы, сторона и зуб, к которому идёт линия
const ZONES = {
  treatment: { x: 112, y: 175, side: 'left', tooth: 16 },
  hygiene: { x: 112, y: 405, side: 'left', tooth: 46 },
  whitening: { x: 688, y: 80, side: 'right', tooth: 21 },
  ortho: { x: 688, y: 205, side: 'right', tooth: 23 },   // брекеты видны на передних, линия — к клыку
  implant: { x: 688, y: 430, side: 'right', tooth: 36 },
};
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const f1 = (n) => Math.round(n * 10) / 10;

function roundedRect(w, h) {   // путь прямоугольника со скруглениями, центр в 0,0 (rect с pathLength Safari не любит)
  const r = Math.min(w, h) * 0.38, x = -w / 2, y = -h / 2;
  return `M${f1(x + r)} ${f1(y)}H${f1(x + w - r)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + r)}V${f1(y + h - r)}Q${f1(x + w)} ${f1(y + h)} ${f1(x + w - r)} ${f1(y + h)}H${f1(x + r)}Q${f1(x)} ${f1(y + h)} ${f1(x)} ${f1(y + h - r)}V${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y)}Z`;
}

// точка дуги: u 0 — средняя линия, 1 — конец дуги; side −1 слева, +1 справа; inset — сдвиг внутрь дуги по нормали
const archPt = (a, u, side, inset = 0) => {
  const x = ARCH.cx + side * a.X * u, y = a.y0 + a.dir * a.depth * Math.pow(u, ARCH.p);
  if (!inset) return { x, y };
  const t = archTan(a, u, side), n = { x: -t.y, y: t.x };   // нормаль; внутрь — к центру схемы
  const sgn = (n.x * (ARCH.cx - x) + n.y * (BITE - y)) > 0 ? 1 : -1;
  return { x: x + sgn * n.x * inset, y: y + sgn * n.y * inset };
};
const archTan = (a, u, side) => {   // единичная касательная (численно)
  const p0 = archPt(a, Math.max(0, u - .002), side), p1 = archPt(a, Math.min(1, u + .002), side);
  const l = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
  return { x: (p1.x - p0.x) / l, y: (p1.y - p0.y) / l };
};

function buildArch(svg, a, sizes, quadL, quadR, teeth) {
  const N = 600, len = [0];
  for (let i = 1; i <= N; i++) {
    const p = archPt(a, (i - 1) / N, 1), q = archPt(a, i / N, 1);
    len.push(len[i - 1] + Math.hypot(q.x - p.x, q.y - p.y));
  }
  const uAt = (s) => { let i = 1; while (i < N && len[i] < s) i++; return Math.min(1, (i - 1 + (s - len[i - 1]) / (len[i] - len[i - 1])) / N); };
  [[-1, quadL], [1, quadR]].forEach(([side, quad]) => {
    let s = ARCH.gap / 2;
    sizes.forEach(([w, h], i) => {
      const u = uAt(s + w / 2);
      s += w + ARCH.gap;
      const p = archPt(a, u, side), tg = archTan(a, u, side);
      const ang = Math.atan2(tg.y, tg.x) * 180 / Math.PI;
      const fdi = quad * 10 + i + 1;
      const zone = i < 3 ? 'z-whitening' : 'z-treatment';
      const g = svgEl('g', { transform: `translate(${f1(p.x)} ${f1(p.y)}) rotate(${f1(ang)})` });
      const gap = fdi === 36;   // «нет зуба» — место под имплант
      g.appendChild(svgEl('path', { d: roundedRect(w, h), pathLength: 1, class: gap ? 'tooth tooth--gap' : `tooth ${zone}`, style: `--d:${i}` }));
      if (gap) {   // имплант: винт с витками
        g.appendChild(svgEl('path', { class: 'post', d: `M0 ${-h * .3}V${h * .3}M-5 -4H5M-5 1H5M-5 6H5` }));
      }
      svg.appendChild(g);
      // номер — снаружи дуги, по нормали
      const o = archPt(a, u, side, -(h / 2 + 15));
      const t = svgEl('text', { x: f1(o.x), y: f1(o.y), class: 'num' });
      t.textContent = fdi;
      svg.appendChild(t);
      teeth[fdi] = { x: p.x, y: p.y, ang, w, h };
    });
  });
}

function initChart() {
  const chart = $('#chart'), svg = $('#chartSvg');
  if (!chart || !svg) return;
  const teeth = {};
  buildArch(svg, ARCH.upper, UPPER, 1, 2, teeth);
  buildArch(svg, ARCH.lower, LOWER, 4, 3, teeth);

  // гигиена: пунктир вдоль дёсен (внутри дуги); ортодонтия: брекеты на передних и дуга-проволока
  [ARCH.upper, ARCH.lower].forEach((a) => {
    const pts = [];
    for (let i = -24; i <= 24; i++) {
      const p = archPt(a, Math.abs(i) / 24 * .9, i < 0 ? -1 : 1, 34);
      pts.push(`${f1(p.x)},${f1(p.y)}`);
    }
    svg.appendChild(svgEl('polyline', { class: 'gum', points: pts.join(' ') }));
  });
  [[1, 2], [4, 3]].forEach(([qa, qb]) => {
    const ids = [qa * 10 + 5, qa * 10 + 4, qa * 10 + 3, qa * 10 + 2, qa * 10 + 1, qb * 10 + 1, qb * 10 + 2, qb * 10 + 3, qb * 10 + 4, qb * 10 + 5];
    svg.appendChild(svgEl('polyline', { class: 'wire', points: ids.map((id) => `${f1(teeth[id].x)},${f1(teeth[id].y)}`).join(' ') }));
    ids.forEach((id) => {
      const t = teeth[id];
      svg.appendChild(svgEl('rect', { class: 'bracket', x: -3.5, y: -3.5, width: 7, height: 7, rx: 1.5, transform: `translate(${f1(t.x)} ${f1(t.y)}) rotate(${f1(t.ang)})` }));
    });
  });

  // выноски к зонам (видны на ПК)
  const links = $$('.zone', chart);
  const leads = {};
  links.forEach((a, k) => {
    a.style.setProperty('--k', k);
    const z = ZONES[a.dataset.zone], t = teeth[z.tooth];
    const sx = z.side === 'left' ? z.x + 8 : z.x - 8, bx = z.side === 'left' ? z.x + 34 : z.x - 34;
    const line = svgEl('polyline', { class: 'lead', points: `${sx},${z.y} ${bx},${z.y} ${f1(t.x)},${f1(t.y)}` });
    const dot = svgEl('circle', { class: 'lead-dot', cx: f1(t.x), cy: f1(t.y), r: 3 });
    svg.insertBefore(line, svg.firstChild);   // линия уходит под зубы, точка — поверх
    svg.appendChild(dot);
    leads[a.dataset.zone] = [line, dot, a];
  });

  const layout = () => {
    const placed = wide.matches;
    chart.classList.toggle('is-placed', placed);
    svg.setAttribute('viewBox', placed ? `0 0 ${VB.w} ${VB.h}` : '150 8 500 548');
    $$('.lead, .lead-dot', svg).forEach((e) => { e.style.display = placed ? '' : 'none'; });
    links.forEach((a) => {
      const z = ZONES[a.dataset.zone];
      a.style.setProperty('--x', placed ? `${z.x / VB.w * 100}%` : '');
      a.style.setProperty('--y', placed ? `${z.y / VB.h * 100}%` : '');
      a.style.setProperty('--tx', z.side === 'left' ? '-100%' : '0');
      a.style.textAlign = placed && z.side === 'left' ? 'right' : '';
    });
  };
  layout();
  wide.addEventListener('change', layout);

  const show = (zone) => {
    if (zone) svg.dataset.zone = zone; else delete svg.dataset.zone;
    Object.entries(leads).forEach(([k, [l, d, a]]) => { const on = k === zone; l.classList.toggle('is-on', on); d.classList.toggle('is-on', on); a.classList.toggle('is-on', on); });
  };
  links.forEach((a) => {
    a.addEventListener('mouseenter', () => show(a.dataset.zone));
    a.addEventListener('mouseleave', () => show(null));
    a.addEventListener('focus', () => show(a.dataset.zone));
    a.addEventListener('blur', () => show(null));
  });

  // прорисовка: от центральных резцов к молярам, потом номера и подписи
  if (motion) {
    chart.classList.add('is-wait');
    const start = () => {
      chart.classList.remove('is-wait'); chart.classList.add('is-draw');
      setTimeout(() => chart.classList.remove('is-draw'), 2400);   // снимаем 64 законченные анимации — конечное состояние то же
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(start, 250)); else setTimeout(start, 300);
    setTimeout(() => chart.classList.contains('is-wait') && start(), 1800);
  }
}

// ---------- 02. указатель и смета ----------
const SERVICE_OF = {   // строка указателя → вариант в форме записи
  'svc-consult': 'Осмотр и консультация', 'svc-hygiene': 'Профессиональная гигиена', 'svc-treatment': 'Лечение зубов',
  'svc-extraction': 'Удаление зубов', 'svc-prosthetics': 'Протезирование', 'svc-implant': 'Имплантация',
  'svc-whitening': 'Отбеливание', 'svc-ortho': 'Ортодонтия',
};
const estimate = new Map();   // id строки → { name, price }

function openRow(row, open) {
  row.classList.toggle('is-open', open);
  $('.row__toggle', row).setAttribute('aria-expanded', String(open));
}

function initIndex() {
  const rows = $$('.row');
  rows.forEach((row) => {
    const toggle = $('.row__toggle', row), img = $('img', row);
    toggle.addEventListener('click', () => openRow(row, !row.classList.contains('is-open')));
    // фото в закрытой панели — lazy; начинаем грузить, как только к строке потянулись
    const warm = () => { if (img) img.loading = 'eager'; };
    toggle.addEventListener('pointerenter', warm, { once: true });
    toggle.addEventListener('focus', warm, { once: true });
    $('.row__add', row).addEventListener('click', (e) => toggleEstimate(row, e.currentTarget));
  });
  // зоны схемы и якоря #svc-… — открыть строку и прокрутить к ней
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#svc-"]');
    if (!a) return;
    const row = document.getElementById(a.getAttribute('href').slice(1));
    if (!row) return;
    e.preventDefault();
    openRow(row, true);
    row.scrollIntoView({ behavior: motion ? 'smooth' : 'auto', block: 'start' });
    $('.row__toggle', row).focus({ preventScroll: true });
  });
  const d = new Date();
  $('#estDate').textContent = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
  $('#estList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    const row = document.getElementById(b.dataset.id);
    toggleEstimate(row, $('.row__add', row));
  });
}

let shownTotal = 0, totalRaf = 0;
function toggleEstimate(row, btn) {
  const on = !estimate.has(row.id);
  if (on) estimate.set(row.id, { name: row.dataset.name, price: +row.dataset.price });
  else estimate.delete(row.id);
  btn.setAttribute('aria-pressed', String(on));   // подпись «В смету: …» постоянная — состояние говорит aria-pressed
  renderEstimate(on ? row.id : null);
}

function renderEstimate(newId) {
  const list = $('#estList');
  list.textContent = '';
  estimate.forEach((it, id) => {
    const li = document.createElement('li');
    if (id === newId) li.className = 'is-new';
    li.innerHTML = '<span></span><b></b><button type="button">×</button>';
    li.children[0].textContent = it.name;
    li.children[1].textContent = `от ${money(it.price)} ₽`;
    li.children[2].dataset.id = id;
    li.children[2].setAttribute('aria-label', `Убрать из сметы: ${it.name}`);
    list.appendChild(li);
  });
  $('#estEmpty').hidden = estimate.size > 0;
  // итог «прокручивается» к новому значению
  const target = [...estimate.values()].reduce((s, it) => s + it.price, 0);
  const out = $('#estTotal'), from = shownTotal, t0 = performance.now();
  cancelAnimationFrame(totalRaf);
  const step = (now) => {
    const k = motion ? Math.min(1, (now - t0) / 350) : 1;
    shownTotal = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
    out.textContent = shownTotal ? `от ${money(shownTotal)} ₽` : '—';   // пустая смета — не «от 0 ₽»
    if (k < 1) totalRaf = requestAnimationFrame(step);
  };
  totalRaf = requestAnimationFrame(step);
  // счётчик в доке (на телефоне смета видна только так)
  const c = $('#dockCount');
  c.hidden = estimate.size === 0;
  c.textContent = estimate.size;
  c.classList.remove('is-bump'); void c.offsetWidth; c.classList.add('is-bump');
  $('#dockBook').setAttribute('aria-label', estimate.size ? `Записаться, в смете услуг: ${estimate.size}` : 'Записаться');
}

// ---------- 03–04: нить между шагами, блик на фото, гармошка врачей, вопросы ----------
function initReveal() {
  const els = $$('.step, .glint');
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: 0.45 });
  els.forEach((e) => io.observe(e));
}

function initDocs() {
  const docs = $$('.doc');
  const open = (doc) => docs.forEach((d) => {
    const on = d === doc;
    d.classList.toggle('is-open', on);
    if (desktop.matches) $('.doc__btn', d).setAttribute('aria-expanded', String(on));
  });
  docs.forEach((d) => {
    $('.doc__btn', d).addEventListener('click', () => open(d));
    d.addEventListener('mouseenter', () => { if (window.matchMedia('(hover: hover) and (min-width: 901px)').matches) open(d); });
  });
  // на телефоне карточки открыты все, кнопки-портреты не нужны: убираем их из Tab и из «развернуть/свернуть»
  const mode = () => docs.forEach((d) => {
    const b = $('.doc__btn', d);
    if (desktop.matches) { b.removeAttribute('tabindex'); b.setAttribute('aria-controls', $('.doc__info', d).id); b.setAttribute('aria-expanded', String(d.classList.contains('is-open'))); }
    else { b.tabIndex = -1; b.removeAttribute('aria-controls'); b.removeAttribute('aria-expanded'); }
  });
  mode();
  desktop.addEventListener('change', mode);
}

function initFaq() {
  const qs = $$('.faq__q');
  const set = (q, on) => { q.setAttribute('aria-expanded', String(on)); document.getElementById(q.getAttribute('aria-controls')).hidden = !on; };
  qs.forEach((q) => q.addEventListener('click', () => {
    if (desktop.matches) qs.forEach((x) => set(x, x === q));   // на ПК справа всегда один ответ
    else set(q, q.getAttribute('aria-expanded') !== 'true');
  }));
  desktop.addEventListener('change', (e) => {
    if (!e.matches) return;
    const open = qs.filter((q) => q.getAttribute('aria-expanded') === 'true');
    qs.forEach((q) => set(q, q === (open[0] || qs[0])));
  });
}

// ---------- док: текущий раздел; прячется, пока набирают текст в форме (клавиатура телефона) ----------
function initDock() {
  const links = $$('.dock__link');
  if ('IntersectionObserver' in window) {
    // «Контакты» ведут на шапку финала, а подсвечиваться должны на всём финальном блоке
    const map = new Map(links.map((a) => { const el = document.getElementById(a.getAttribute('href').slice(1)); return [el && (el.closest('section') || el), a]; }).filter(([s]) => s));
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      const a = map.get(e.target);
      if (e.isIntersecting) { links.forEach((l) => l.removeAttribute('aria-current')); a.setAttribute('aria-current', 'true'); }
      else if (a.hasAttribute('aria-current')) a.removeAttribute('aria-current');
    }), { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((a, s) => io.observe(s));
    // у финального блока своя форма — док уходит, чтобы не перекрывать её поля
    const fin = $('#booking');
    if (fin) new IntersectionObserver(([e]) => document.body.classList.toggle('at-final', e.isIntersecting), { rootMargin: '0px 0px -35% 0px' }).observe(fin);
  }
  const fields = 'input, select';
  document.addEventListener('focusin', (e) => { if (coarse.matches && e.target.matches(fields) && !e.target.closest('dialog')) document.body.classList.add('is-typing'); });
  document.addEventListener('focusout', () => setTimeout(() => {
    const a = document.activeElement;
    if (!(a && a.matches && a.matches(fields))) document.body.classList.remove('is-typing');
  }, 50));
}

// ---------- окно записи: на ПК вырастает из нажатой кнопки (clip-path + пружинка), на телефоне выезжает снизу ----------
const SPRING = CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)')
  ? 'linear(0, .006, .025 2.8%, .101 6.1%, .539 18.9%, .721 25.3%, .849 31.5%, .937 38.1%, .968 41.8%, .991 45.7%, 1.006 50.1%, 1.015 55%, 1.017 63.9%, 1.001)'
  : 'cubic-bezier(.34, 1.4, .64, 1)';

function initBooking() {
  const modal = $('#bookingModal'), card = $('#modalCard');
  if (!modal || typeof modal.showModal !== 'function') return;   // нет <dialog> — ссылки ведут к форме внизу
  const form = $('form', modal);
  let opener = null, from = null, scrollY = 0, closing = false;
  const sheet = () => window.matchMedia('(max-width: 640px)').matches;

  const lock = () => { scrollY = window.scrollY; document.body.style.top = `-${scrollY}px`; document.body.classList.add('is-locked', 'modal-open'); };
  const unlock = () => { document.body.classList.remove('is-locked', 'modal-open'); document.body.style.top = ''; window.scrollTo({ top: scrollY, behavior: 'instant' }); };
  const insetFrom = (r) => {   // прямоугольник кнопки → clip-path внутри карточки
    const c = card.getBoundingClientRect();
    return `inset(${f1(r.top - c.top)}px ${f1(c.right - r.right)}px ${f1(c.bottom - r.bottom)}px ${f1(r.left - c.left)}px round 999px)`;
  };

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href="#booking"]');
    if (!link) return;
    e.preventDefault();
    opener = link;
    from = link.getBoundingClientRect();
    resetForm(form);
    const select = form.elements.service;
    const items = [...estimate.entries()];
    const wanted = link.dataset.service || (items[0] && SERVICE_OF[items[0][0]]);
    if (wanted) select.value = [...select.options].some((o) => o.value === wanted) ? wanted : 'Другое';
    // выбранное в смете — списком в окне (в заявку уходят только названия услуг)
    const box = $('#modalEst'), ul = $('#modalEstList');
    ul.textContent = '';
    const row = (name, sum, cls) => { const li = document.createElement('li'); if (cls) li.className = cls; li.innerHTML = '<span></span><b></b>'; li.children[0].textContent = name; li.children[1].textContent = sum; ul.appendChild(li); };
    items.forEach(([, it]) => row(it.name, `от ${money(it.price)} ₽`));
    if (items.length > 1) row('Ориентир', `от ${money(items.reduce((s, [, it]) => s + it.price, 0))} ₽`, 'modal__sum');
    box.hidden = !items.length;
    lock();
    modal.classList.remove('is-closing');
    modal.showModal();
    card.scrollTop = 0;
    if (!motion) return;
    // лист снизу — без перелёта: пружина приподняла бы его над краем экрана и открыла щель
    if (sheet()) card.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2, .8, .2, 1)' });
    else {
      card.animate([{ clipPath: insetFrom(from), transform: 'scale(.98)' }, { clipPath: 'inset(0px 0px 0px 0px round 24px)', transform: 'none' }], { duration: 620, easing: SPRING });
      card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
    }
  });

  const close = () => {
    if (closing || !modal.open) return;
    if (!motion) { modal.close(); return; }
    closing = true;
    modal.classList.add('is-closing');   // подложка гаснет вместе с карточкой
    // схлопываемся в сохранённую кнопку: страница залочена, координаты те же, а док к этому моменту уже уехал
    const opts = { duration: 280, easing: 'cubic-bezier(.5, 0, .75, 0)', fill: 'forwards' };
    const anim = sheet()
      ? card.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], opts)
      : card.animate([{ clipPath: 'inset(0px 0px 0px 0px round 24px)', opacity: 1 }, { clipPath: insetFrom(from), opacity: 0 }], opts);
    anim.onfinish = () => { closing = false; modal.close(); anim.cancel(); };
  };
  modal.addEventListener('cancel', (e) => { e.preventDefault(); close(); });   // Esc — тоже с анимацией
  // закрываем по подложке, только если и нажали, и отпустили на ней (выделение текста в поле не закроет окно)
  let downOnBackdrop = false;
  modal.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === modal; });
  modal.addEventListener('click', (e) => { if ((e.target === modal && downOnBackdrop) || e.target.closest('[data-close]')) close(); });
  modal.addEventListener('close', () => { modal.classList.remove('is-closing'); unlock(); if (opener) opener.focus({ preventScroll: true }); });
}

// ---------- формы: маска телефона и проверка. Отправки нет — концепт ----------
function formatPhone(value) {
  let d = value.replace(/\D/g, '');
  if (d.startsWith('8') || d.startsWith('7')) d = d.slice(1);
  d = d.slice(0, 10);
  if (!d) return '';
  let out = '+7 (' + d.slice(0, 3);
  if (d.length >= 3) out += ') ' + d.slice(3, 6);
  if (d.length >= 6) out += '-' + d.slice(6, 8);
  if (d.length >= 8) out += '-' + d.slice(8, 10);
  return out;
}
function resetForm(form) {
  form.reset();
  $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
  $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
  const st = $('.form__status', form);
  st.textContent = ''; st.className = 'form__status';
}
function initForms() {
  $$('.js-form').forEach((form) => {
    const phone = form.elements.phone, consent = form.elements.consent, status = $('.form__status', form);
    const mark = (el, bad) => (bad ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'));
    phone.addEventListener('input', (e) => {
      if (e.inputType && e.inputType.startsWith('delete')) return;
      phone.value = formatPhone(phone.value);
      phone.classList.remove('is-invalid'); mark(phone, false);
    });
    consent.addEventListener('change', () => { consent.closest('.check').classList.toggle('is-invalid', !consent.checked); mark(consent, !consent.checked); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = phone.value.replace(/\D/g, '').length === 11;
      phone.classList.toggle('is-invalid', !ok); mark(phone, !ok);
      consent.closest('.check').classList.toggle('is-invalid', !consent.checked); mark(consent, !consent.checked);
      if (!ok || !consent.checked) {
        status.className = 'form__status is-error';
        status.textContent = !ok ? 'Проверьте номер телефона.' : 'Нужно согласие на обработку данных.';
        (ok ? consent : phone).focus();
        return;
      }
      // TODO: отправка (send.php → Telegram/почта). Номера зубов и смета в заявку не идут — только название услуги
      status.className = 'form__status is-ok';
      status.textContent = 'Демо: заявка не отправлена — отправку подключим при запуске.';
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  document.addEventListener('click', (e) => { if (e.target.closest('a[href="#"]')) e.preventDefault(); });   // заглушки
  initLogo(initSweep);
  initStatus();
  initChart();
  initIndex();
  initReveal();
  initDocs();
  initFaq();
  initDock();
  initBooking();
  initForms();
  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();
});
