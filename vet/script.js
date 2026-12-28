// ВетДом — концепт «Ветпаспорт». Всё в [скобках] — заглушки. Заявки не отправляются (демо).

const MOTION = document.documentElement.classList.contains('motion');
const TZ = 'Europe/Moscow'; // [часовой пояс клиники]
const HOURS = { open: 9, close: 21 };

const KIND_NAME = { dog: 'Собака', cat: 'Кошка', other: 'Другой питомец' };
// Этапы жизни: до года — малыш; старший — с 7 лет у собак (у крупных раньше), с 10 у кошек. Ориентир, не норма.
const STAGE_FROM = { dog: [1, 7], cat: [1, 10] };
const STAGE_NAME = { baby: 'малыш', adult: 'взрослый', senior: 'старший' };

// Что обычно обсуждают с врачом в этом возрасте: [название, id услуги, цена-заглушка]
const AGE_NOTES = {
  dog: {
    baby: [['Курс прививок и ревакцинация', 'vaccination', 'от [000] ₽'], ['Обработка от паразитов', 'therapy', 'от [000] ₽'], ['Чипирование', 'chip', '[000] ₽']],
    adult: [['Ежегодная вакцинация', 'vaccination', 'от [000] ₽'], ['Чистка зубов ультразвуком', 'dental', 'от [0 000] ₽'], ['Стерилизация, если ещё не делали', 'surgery', 'от [0 000] ₽']],
    senior: [['Чек-ап: анализы крови', 'lab', 'от [000] ₽'], ['УЗИ брюшной полости', 'diagnostics', 'от [0 000] ₽'], ['Осмотр зубов и дёсен', 'dental', 'от [0 000] ₽']],
  },
  cat: {
    baby: [['Курс прививок', 'vaccination', 'от [000] ₽'], ['Обработка от паразитов', 'therapy', 'от [000] ₽'], ['Чипирование', 'chip', '[000] ₽']],
    adult: [['Ежегодная вакцинация', 'vaccination', 'от [000] ₽'], ['Стерилизация или кастрация, если ещё не делали', 'surgery', 'от [0 000] ₽'], ['Чистка зубов', 'dental', 'от [0 000] ₽']],
    senior: [['Биохимия крови: почки и печень', 'lab', 'от [0 000] ₽'], ['УЗИ брюшной полости', 'diagnostics', 'от [0 000] ₽'], ['Осмотр зубов', 'dental', 'от [0 000] ₽']],
  },
  other: [['Первичный осмотр у терапевта', 'therapy', 'от [000] ₽'], ['Анализы', 'lab', 'от [000] ₽'], ['Советы по содержанию и рациону', 'therapy', 'на приёме']],
};

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
function formatAge(v) {
  if (v < 1) return 'полгода';
  if (Number.isInteger(v)) return `${v} ${plural(v, 'год', 'года', 'лет')}`;
  return `${String(v).replace('.', ',')} года`;
}

// Общее состояние: линейка задаёт вид и возраст, их подхватывает талон
const pet = { kind: 'dog', age: 3 };

function stageOf(kind, age) {
  if (kind === 'other') return null;
  const [b1, b2] = STAGE_FROM[kind];
  return age < b1 ? 'baby' : age < b2 ? 'adult' : 'senior';
}

// «По-человечески»: собаки — 16·ln(возраст)+31 (UCSD, 2019) с 1 года; кошки — 15 / 24 / +4 в год, диапазоном
function humanAge(kind, age) {
  if (kind === 'other') return { num: '', text: 'у кроликов и птиц свои этапы — расскажем на приёме' };
  if (age < 1) return { num: '', text: kind === 'dog' ? 'щенок: в первый год взрослеет быстрее всего' : 'котёнок: к году — как подросток лет 15' };
  if (kind === 'dog') {
    const n = Math.round(16 * Math.log(age) + 31);
    return { num: `≈ ${n}`, text: `${plural(n, 'год', 'года', 'лет')} по-человечески` };
  }
  const h = Math.round(age < 2 ? 15 + (age - 1) * 9 : 24 + (age - 2) * 4);
  return { num: `≈ ${h - 2}–${h + 2}`, text: `${plural(h + 2, 'год', 'года', 'лет')} по-человечески` };
}

// Одометр: цифры катятся колонками, остальные знаки стоят на месте
function renderOdo(el, str) {
  const shape = str.replace(/\d/g, '0');
  if (el.dataset.shape !== shape) {
    el.dataset.shape = shape;
    el.innerHTML = [...str].map((ch) => (/\d/.test(ch)
      ? `<span class="odo"><span>${'0123456789'.split('').map((d) => `<span>${d}</span>`).join('')}</span></span>`
      : `<span>${ch === ' ' ? '&nbsp;' : escapeHtml(ch)}</span>`)).join('');
  }
  let i = 0;
  const cols = $$('.odo > span', el);
  [...str].forEach((ch) => { if (/\d/.test(ch)) { cols[i].style.transform = `translateY(${-Number(ch) * 1.15}em)`; i++; } });
}

function initRuler() {
  const ruler = $('#ruler');
  const input = $('#age');
  if (!ruler || !input) return;
  const ticks = $('#ticks');
  const pct = (v) => ((v - 0.5) / 15.5) * 100;
  for (let y = 1; y <= 16; y++) {
    const t = document.createElement('span');
    t.className = 'tick' + (y % 2 ? ' is-odd' : '');
    t.style.left = `${pct(y)}%`;
    t.innerHTML = `<b>${y}</b>`;
    ticks.appendChild(t);
  }
  const tickEls = $$('.tick', ticks);
  const passport = $('#passport');
  const out = $('#ageOut');
  const humanNum = $('#humanNum');
  const humanText = $('#humanText');
  const rows = $('#leafRows');
  const live = $('#ageLive');
  const plans = $$('.plan');
  const coarse = matchMedia('(pointer: coarse)').matches;
  let lastKey = '';
  let lastVal = null;
  let liveTimer;

  const ink = (el, text) => {
    if (el.textContent === text) return;
    el.textContent = text;
    if (MOTION) { el.classList.remove('is-ink'); void el.offsetWidth; el.classList.add('is-ink'); }
  };

  function update() {
    const age = Number(input.value);
    const kind = pet.kind;
    pet.age = age;
    const stage = stageOf(kind, age);
    const ageText = formatAge(age);
    out.textContent = ageText;
    input.setAttribute('aria-valuetext', ageText);
    ruler.dataset.kind = kind;
    ruler.dataset.stage = stage || '';
    passport.dataset.pet = kind;
    $$('.shot', passport).forEach((s) => { s.inert = !s.classList.contains(`shot--${kind}`); });

    // границы этапов на линейке зависят от вида
    const [b1, b2] = STAGE_FROM[kind] || STAGE_FROM.dog;
    ruler.style.setProperty('--b1', `${pct(b1)}%`);
    ruler.style.setProperty('--b2', `${pct(b2)}%`);
    $('[data-age-adult]').textContent = `${b1}–${b2} лет`;
    $('[data-age-senior]').textContent = `${b2}+ лет`;

    const h = humanAge(kind, age);
    renderOdo(humanNum, h.num);
    humanText.textContent = h.text;

    ink($('#fieldKind'), KIND_NAME[kind] === 'Другой питомец' ? 'другой' : KIND_NAME[kind]);
    ink($('#fieldAge'), ageText);
    ink($('#fieldStage'), stage ? STAGE_NAME[stage] : '—');

    tickEls.forEach((t, i) => t.classList.toggle('is-near', Math.abs(i + 1 - age) < 0.5));
    plans.forEach((p) => p.classList.toggle('is-match', p.dataset.stage === stage));

    const key = `${kind}:${stage}`;
    if (key !== lastKey) {
      lastKey = key;
      const list = kind === 'other' ? AGE_NOTES.other : AGE_NOTES[kind][stage];
      rows.innerHTML = list.map(([name, id, price], i) => `
        <li style="--i:${i}"><a href="#svc-${id}" data-open-svc="${id}"><span>${escapeHtml(name)}</span><span class="dots" aria-hidden="true"></span><span class="price">${escapeHtml(price)}</span></a></li>`).join('');
      if (MOTION) { rows.classList.remove('is-swap'); void rows.offsetWidth; rows.classList.add('is-swap'); }
    }

    if (lastVal !== null && lastVal !== age && coarse && navigator.vibrate) navigator.vibrate(4); // щелчок — только Android
    lastVal = age;

    // для читалки — одна фраза после паузы, а не на каждый шаг
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      live.textContent = `${KIND_NAME[kind]}, ${ageText}${stage ? `, этап: ${STAGE_NAME[stage]}` : ''}. ${h.num.replace('≈', 'около')} ${h.text}.`;
    }, 450);
  }

  input.addEventListener('input', update);
  $$('input[name="kind"]', ruler).forEach((r) => r.addEventListener('change', () => { pet.kind = r.value; update(); }));
  update();
}

// Бусина корешка и «вы здесь» в меню — по текущему разделу
const SECTIONS = ['top', 'plans', 'prices', 'visit', 'doctors', 'notes', 'faq', 'contacts'];
let currentSection = 'top';
function initSpine() {
  const nav = $('#spineNav');
  const bead = $('.spine__bead');
  const els = SECTIONS.map((id) => document.getElementById(id)).filter(Boolean);
  let raf = 0;
  const place = () => {
    raf = 0;
    // под открытым меню/талоном страница зафиксирована, scrollY = 0 — не считать, иначе бусина уедет
    if (document.body.classList.contains('is-locked')) return;
    const line = innerHeight * 0.4;
    let cur = els[0];
    els.forEach((el) => { if (el.getBoundingClientRect().top <= line) cur = el; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = els[els.length - 1];
    currentSection = cur.id;
    if (!nav) return;
    const link = $(`a[href="#${cur.id}"]`, nav);
    $$('a', nav).forEach((a) => a.classList.toggle('is-active', a === link));
    if (link && bead) bead.style.setProperty('--y', `${link.offsetTop + link.offsetHeight / 2}px`);
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(place); }, { passive: true });
  addEventListener('resize', place);
  place();
}

// Блокировка прокрутки: overflow:hidden iOS Safari игнорирует — фиксируем body на месте
// Владельцы блокировки — меню и талон; страница отпускается, когда не осталось ни одного
let lockY = 0;
const lockOwners = new Set();
function lockPage(owner) {
  if (lockOwners.has(owner)) return;
  lockOwners.add(owner);
  if (lockOwners.size > 1) return;
  lockY = scrollY;
  document.body.style.top = `-${lockY}px`;
  document.body.classList.add('is-locked');
}
function unlockPage(owner) {
  if (!lockOwners.delete(owner) || lockOwners.size) return;
  document.body.classList.remove('is-locked');
  document.body.style.top = '';
  scrollTo({ top: lockY, behavior: 'instant' });
}
const background = () => [$('#page'), $('.spine'), $('.bar')].filter(Boolean);

function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'start' });
}

// Меню-картотека
let closeMenu = () => {};
function initMenu() {
  const menu = $('#menu');
  const btn = $('[data-menu]');
  if (!menu || !btn) return;
  $$('.menu__cards li', menu).forEach((li, i) => li.style.setProperty('--i', i));
  let closing = false;

  const open = () => {
    if (!menu.hidden) return;
    $$('.menu__cards li', menu).forEach((li) => li.classList.toggle('is-here', $('a', li).getAttribute('href') === `#${currentSection}`));
    menu.hidden = false;
    menu.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    lockPage('menu');
    background().forEach((el) => { el.inert = true; });
    $('.menu__close', menu).focus({ preventScroll: true });
  };
  closeMenu = (then) => {
    if (menu.hidden || closing) return;
    closing = true;
    btn.setAttribute('aria-expanded', 'false');
    background().forEach((el) => { el.inert = false; });
    const finish = () => {
      closing = false;
      menu.hidden = true;
      menu.classList.remove('is-open', 'is-closing');
      unlockPage('menu');
      if (then) then(); else btn.focus({ preventScroll: true });
    };
    if (!MOTION || then) { finish(); return; }
    menu.classList.add('is-closing');
    setTimeout(finish, 200);
  };
  btn.addEventListener('click', open);
  $('[data-menu-close]', menu).addEventListener('click', () => closeMenu());
  menu.addEventListener('click', (e) => {
    const a = e.target.closest('.menu__cards a');
    if (!a) return;
    e.preventDefault();
    closeMenu(() => scrollToId(a.getAttribute('href').slice(1)));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  matchMedia('(min-width: 1025px)').addEventListener('change', (e) => { if (e.matches) closeMenu(); });
}

// Прейскурант: на ПК всегда открыт один лист; на телефоне строки раскрываются и закрываются
const mqNarrow = matchMedia('(max-width: 900px)');
function initTariff() {
  const items = $$('.svc');
  if (!items.length) return;
  const set = (target, toggle) => {
    items.forEach((it) => {
      const on = it === target ? (toggle ? !it.querySelector('.svc__sheet').classList.contains('is-active') : true) : false;
      $('.svc__tab', it).setAttribute('aria-expanded', String(on));
      $('.svc__sheet', it).classList.toggle('is-active', on);
    });
  };
  items.forEach((it) => $('.svc__tab', it).addEventListener('click', () => set(it, mqNarrow.matches)));
  set(items[0], false);
  // на ПК закрытой строки быть не может — при повороте экрана откроем первую
  mqNarrow.addEventListener('change', (e) => { if (!e.matches && !$('.svc__sheet.is-active')) set(items[0], false); });

  // строки с линейки и любые ссылки #svc-… открывают нужный лист
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-open-svc]');
    if (!a) return;
    const it = document.getElementById(`svc-${a.dataset.openSvc}`);
    if (!it) return;
    e.preventDefault();
    set(it, false);
    // на телефоне строка выше ещё сворачивается — прокручиваем, когда раскладка устоится
    if (mqNarrow.matches) setTimeout(() => it.scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'start' }), MOTION ? 470 : 0);
    else scrollToId('prices');
    $('.svc__tab', it).focus({ preventScroll: true });
  });
}

// Врачи: на ПК раскрывается тот, на кого навели или нажали; на телефоне — по нажатию
function initDocs() {
  const docs = $$('.doc');
  const set = (target, toggle) => docs.forEach((d) => {
    const on = d === target ? (toggle ? !d.classList.contains('is-open') : true) : false;
    d.classList.toggle('is-open', on);
    $('.doc__head', d).setAttribute('aria-expanded', String(on));
  });
  docs.forEach((d) => {
    const head = $('.doc__head', d);
    head.addEventListener('click', () => set(d, mqNarrow.matches));
    head.addEventListener('focus', () => { if (!mqNarrow.matches) set(d, false); });
    d.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !mqNarrow.matches) set(d, false); });
  });
}

function initFaq() {
  $$('.qa__q').forEach((q) => q.addEventListener('click', () => {
    const open = q.getAttribute('aria-expanded') !== 'true';
    q.setAttribute('aria-expanded', String(open));
    q.closest('.qa').classList.toggle('is-open', open);
  }));
}

// Появление при прокрутке
function initReveal() {
  $$('.stamp-item').forEach((el, i) => el.style.setProperty('--i', i));
  $$('.note').forEach((el, i) => el.style.setProperty('--i', i));
  $$('.scheme__streets path').forEach((p, i) => { p.setAttribute('pathLength', '1'); p.style.setProperty('--k', i); });
  const targets = [...$$('.stamp-item'), ...$$('.note'), $('.scheme')];
  $$('.sec__head, .tariff, .docs, .faq, .urgent').forEach((el) => { el.classList.add('reveal'); targets.push(el); });
  if (!MOTION || !('IntersectionObserver' in window)) { targets.forEach((el) => el && el.classList.add('is-in')); return; }
  document.documentElement.classList.add('io'); // прятать «до появления» только когда наблюдатель точно есть
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }), { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  targets.forEach((el) => el && io.observe(el));
}

// Открыто / закрыто — по поясу клиники, а не посетителя
function initStatus() {
  const els = [$('#status'), $('#status2')].filter(Boolean);
  let last = null;
  const tick = () => {
    const parts = new Intl.DateTimeFormat('ru-RU', { timeZone: TZ, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour').value);
    const open = h >= HOURS.open && h < HOURS.close;
    if (open === last) return; // aria-live — переписываем только при смене
    last = open;
    // ночью «примем без записи» неправда — показываем текст для закрытой клиники
    document.documentElement.classList.toggle('is-closed-now', !open);
    els.forEach((el) => {
      el.textContent = open ? `Открыто до ${HOURS.close}:00` : `Закрыто · откроемся в ${HOURS.open}:00`;
      el.classList.toggle('is-open', open);
      el.classList.toggle('is-closed', !open);
    });
  };
  tick();
  setInterval(tick, 60000);
}

// Фото чуть наклоняется за курсором (только мышь)
function initTilt() {
  const cover = $('.cover');
  const card = $('#passport');
  if (!MOTION || !cover || !card || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  let raf = 0, x = 0, y = 0;
  cover.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 1.5)));
    y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.5)));
    if (!raf) raf = requestAnimationFrame(() => {
      raf = 0;
      card.style.setProperty('--ry', `${(x * 3).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-y * 3).toFixed(2)}deg`);
    });
  });
  cover.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
}

// Маска телефона +7 (XXX) XXX-XX-XX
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

// Талон: одна карточка, три шага; все шаги в DOM — «назад» ничего не теряет
function initTalon() {
  const talon = $('#talon');
  const veil = $('#veil');
  const form = $('#talonForm');
  if (!talon || !form) return;
  const steps = $$('.step', form);
  const done = $('#talonDone');
  const status = $('#talonStatus');
  const ageOut = $('#tAge');
  let tAge = 3;
  let current = 1;
  let opener = null;
  let closeTimer;

  const setAge = (v) => { tAge = Math.min(25, Math.max(0.5, v)); ageOut.textContent = formatAge(tAge); };
  $$('[data-age-step]', form).forEach((b) => b.addEventListener('click', () => setAge(tAge + Number(b.dataset.ageStep))));

  const summary = (n) => {
    if (n === 1) return `${form.elements.kind.value} · ${formatAge(tAge)}`;
    if (n === 2) { const v = form.elements.service.value; return v === 'Не знаю' ? 'подскажет администратор' : v; }
    return '';
  };
  function goTo(n, focus = true) {
    current = n;
    steps.forEach((s, i) => {
      const k = i + 1;
      s.classList.toggle('is-current', k === n);
      s.classList.toggle('is-done', k < n);
      $('.step__value', s).textContent = k < n ? summary(k) : '';
      const sum = $('.step__sum', s);
      sum.disabled = k >= n; // ещё не пройденный шаг — не кнопка
      sum.tabIndex = 0;
      if (k < n) sum.setAttribute('aria-label', `Шаг ${k}: ${summary(k)}. Изменить`);
      else sum.removeAttribute('aria-label');
    });
    if (focus) {
      const first = $('input:checked, input, button[data-next]', steps[n - 1].querySelector('.step__body'));
      setTimeout(() => first && first.focus({ preventScroll: true }), MOTION ? 260 : 0);
    }
  }
  steps.forEach((s, i) => $('.step__sum', s).addEventListener('click', () => { if (i + 1 < current) goTo(i + 1); }));
  $$('[data-next]', form).forEach((b) => b.addEventListener('click', () => goTo(current + 1)));

  let sent = true; // первое открытие — как после отправки: чистый талон
  function open(btn) {
    if (talon.classList.contains('is-open')) return;
    clearTimeout(closeTimer);
    opener = btn;
    // случайно закрыли — введённое не теряем; новый талон только после отправки
    if (sent) {
      form.reset();
      sent = false;
      $('#talonNo').textContent = String(Math.floor(1000 + Math.random() * 9000));
    }
    form.hidden = false;
    done.hidden = true;
    status.textContent = '';
    $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
    // вид и возраст — с линейки на обложке
    form.elements.kind.value = KIND_NAME[pet.kind];
    setAge(pet.age);
    const svc = btn && btn.dataset.service;
    if (svc && [...form.elements.service].some((r) => r.value === svc)) form.elements.service.value = svc;
    goTo(1, false);

    talon.hidden = false;
    veil.hidden = false;
    talon.classList.remove('is-closing');
    void talon.offsetWidth;
    talon.classList.add('is-open');
    veil.classList.add('is-open');
    document.body.classList.add('talon-open');
    lockPage('talon');
    background().forEach((el) => { el.inert = true; });
    $('#talonTitle').focus({ preventScroll: true });
  }
  function close() {
    if (talon.hidden || !talon.classList.contains('is-open')) return;
    talon.classList.remove('is-open');
    talon.classList.add('is-closing');
    veil.classList.remove('is-open');
    document.body.classList.remove('talon-open');
    background().forEach((el) => { el.inert = false; });
    closeTimer = setTimeout(() => {
      talon.hidden = true;
      veil.hidden = true;
      talon.classList.remove('is-closing');
      unlockPage('talon');
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    }, MOTION ? 340 : 0);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-talon]');
    if (!btn) return;
    if (btn.closest('#menu')) closeMenu(() => open($('[data-menu]')));
    else open(btn);
  });
  // заглушки href="#" (политика, мессенджеры) не должны прыгать наверх
  document.addEventListener('click', (e) => { if (e.target.closest('a[href="#"]')) e.preventDefault(); });
  $$('[data-talon-close]', talon).forEach((b) => b.addEventListener('click', close));
  veil.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  const phone = form.elements.phone;
  const consent = form.elements.consent;
  phone.addEventListener('input', (e) => {
    if (e.inputType && e.inputType.startsWith('delete')) return;
    phone.value = formatPhone(phone.value);
    phone.classList.remove('is-invalid');
    phone.removeAttribute('aria-invalid');
  });
  consent.addEventListener('change', () => consent.closest('.check').classList.toggle('is-invalid', !consent.checked));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    // Enter на шагах 1–2 — это «Дальше», а не отправка
    if (current < steps.length) { goTo(current + 1); return; }
    const phoneOk = phone.value.replace(/\D/g, '').length === 11;
    phone.classList.toggle('is-invalid', !phoneOk);
    if (phoneOk) phone.removeAttribute('aria-invalid'); else phone.setAttribute('aria-invalid', 'true');
    consent.closest('.check').classList.toggle('is-invalid', !consent.checked);
    if (!phoneOk || !consent.checked) {
      status.textContent = !phoneOk ? 'Проверьте номер телефона.' : 'Нужно согласие на обработку данных.';
      (phoneOk ? consent : phone).focus();
      return;
    }
    // TODO: отправка (send.php → Telegram / почта). Пока заявка никуда не уходит.
    const d = new Date();
    $('#talonDate').textContent = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
    form.hidden = true;
    done.hidden = false;
    sent = true;
    const card = $('.talon__card', talon);
    card.classList.remove('is-recoil'); void card.offsetWidth; card.classList.add('is-recoil');
    $('.btn', done).focus({ preventScroll: true });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // сбой одного блока не должен оставить остальные (и скрытые до появления) неработающими
  [initReveal, initRuler, initSpine, initMenu, initTariff, initDocs, initFaq, initStatus, initTilt, initTalon].forEach((fn) => {
    try { fn(); } catch (err) { console.error(fn.name, err); }
  });
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
});
