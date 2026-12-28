// PRO ФОРМА — концепт «Интервал». Всё в [скобках] — заглушки. Заявки не отправляются (демо).

const MOTION = document.documentElement.classList.contains('motion');
const TZ = 'Europe/Moscow'; // [часовой пояс клуба]
// Часы работы: будни и выходные (минуты от полуночи)
const HOURS = { week: [7 * 60, 23 * 60], weekend: [9 * 60, 21 * 60] };
const SCALE = [7 * 60, 23 * 60]; // шкала дня 07:00–23:00

// Расписание групповых — ЗАГЛУШКА. d: 1 = пн … 7 = вс; goal: strength | endurance | flex
const SCHEDULE = [
  [1, '7:30', '8:15', 'Кардио', 'endurance'], [1, '9:00', '10:00', 'Растяжка', 'flex'], [1, '11:00', '12:00', 'HIIT', 'endurance'],
  [1, '18:00', '19:30', 'Бодибилдинг', 'strength'], [1, '19:00', '20:00', 'Кроссфит', 'strength'], [1, '20:15', '21:00', 'HIIT', 'endurance'],
  [2, '10:00', '11:00', 'Кардио', 'endurance'], [2, '19:00', '20:00', 'Кроссфит', 'strength'], [2, '20:15', '21:00', 'HIIT', 'endurance'], [2, '21:15', '22:15', 'Растяжка', 'flex'],
  [3, '7:30', '8:15', 'Кардио', 'endurance'], [3, '9:00', '10:00', 'Растяжка', 'flex'], [3, '10:00', '11:00', 'Кардио', 'endurance'],
  [3, '18:00', '19:30', 'Бодибилдинг', 'strength'], [3, '19:00', '20:00', 'Кроссфит', 'strength'], [3, '20:15', '21:00', 'HIIT', 'endurance'],
  [4, '9:00', '10:00', 'Растяжка', 'flex'], [4, '11:00', '12:00', 'HIIT', 'endurance'], [4, '18:00', '19:30', 'Бодибилдинг', 'strength'], [4, '21:15', '22:15', 'Растяжка', 'flex'],
  [5, '7:30', '8:15', 'Кардио', 'endurance'], [5, '9:00', '10:00', 'Растяжка', 'flex'], [5, '11:00', '12:00', 'HIIT', 'endurance'],
  [5, '18:00', '19:30', 'Бодибилдинг', 'strength'], [5, '19:00', '20:00', 'Кроссфит', 'strength'],
  [6, '10:00', '11:00', 'Растяжка', 'flex'], [6, '11:00', '12:00', 'Кардио', 'endurance'], [6, '12:00', '13:00', 'HIIT', 'endurance'],
  [6, '13:00', '14:30', 'Бодибилдинг', 'strength'], [6, '15:00', '16:00', 'Кроссфит', 'strength'],
  [7, '11:00', '12:00', 'Растяжка', 'flex'], [7, '12:00', '13:00', 'Кардио', 'endurance'],
].map(([d, a, b, name, goal], i) => ({ id: i, d, start: toMin(a), end: toMin(b), name, goal }));

const DAY_SHORT = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const DAY_IN = ['', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье'];

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const span = (a, b) => `${hm(a)}–${hm(b)}`;
const pct = (m) => ((m - SCALE[0]) / (SCALE[1] - SCALE[0])) * 100;
const hoursOf = (d) => (d >= 6 ? HOURS.weekend : HOURS.week);
const nextDay = (d) => (d % 7) + 1;
const coarse = matchMedia('(pointer: coarse)').matches;
const tick = () => { if (coarse && navigator.vibrate) navigator.vibrate(5); }; // «тик» — только Android, iOS вибрацию не даёт

function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  return b === 1 ? one : many;
}
function inTime(min) {
  if (min < 1) return 'сейчас';
  const h = Math.floor(min / 60), m = min % 60;
  if (!h) return `через ${m} ${plural(m, 'минуту', 'минуты', 'минут')}`;
  return `через ${h} ч${m ? ` ${m} мин` : ''}`;
}

// «Сейчас» — по поясу клуба; ?now=18:42&day=3 — для проверки и скриншотов
function clubNow() {
  const q = new URLSearchParams(location.search);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  let day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1;
  let min = Number(get('hour')) * 60 + Number(get('minute'));
  if (/^\d{1,2}:\d{2}$/.test(q.get('now') || '')) min = toMin(q.get('now'));
  if (/^[1-7]$/.test(q.get('day') || '')) day = Number(q.get('day'));
  return { day, min };
}
let now = clubNow();
const isOpen = (n = now) => { const [o, c] = hoursOf(n.day); return n.min >= o && n.min < c; };

// Состояние окна
const win = { day: now.day, start: 0, len: 60, goal: 'all' };
function clampWin() {
  win.len = Math.max(30, Math.min(120, win.len));
  win.start = Math.max(SCALE[0], Math.min(SCALE[1] - win.len, win.start));
}
function defaultWindow() {
  const [o, c] = hoursOf(now.day);
  const up = Math.ceil(now.min / 15) * 15;
  if (now.min < o) { win.day = now.day; win.start = o; }
  else if (up + 30 > c) { win.day = nextDay(now.day); win.start = hoursOf(win.day)[0]; }
  else { win.day = now.day; win.start = up; }
  clampWin();
}

// уже началось или прошло — записаться нельзя
const isPast = (s) => s.d === now.day && win.day === now.day && s.start < now.min;
const isLive = (s) => isPast(s) && s.end > now.min;
const stateLabel = (s) => (fits(s) ? 'подходит' : isLive(s) ? 'идёт' : isPast(s) ? 'прошло' : '');
const goalOk = (s) => win.goal === 'all' || s.goal === win.goal;
const fits = (s) => s.d === win.day && goalOk(s) && !isPast(s) && s.start >= win.start && s.end <= win.start + win.len;
const daySessions = () => SCHEDULE.filter((s) => s.d === win.day).sort((a, b) => a.start - b.start);

// ближайшее будущее занятие (для пробной), начиная с выбранного окна или с «сейчас»
function nearestFrom(day, min) {
  for (let k = 0; k < 7; k++) {
    const d = ((day - 1 + k) % 7) + 1;
    const list = SCHEDULE.filter((s) => s.d === d && (k > 0 || s.start >= min)).sort((a, b) => a.start - b.start);
    if (list.length) return { s: list[0], k };
  }
  return null;
}
const whenText = (s, k) => (k === 0 && s.d === now.day ? `сегодня в ${hm(s.start)}` : k === 1 ? `завтра в ${hm(s.start)}` : `${DAY_IN[s.d]} в ${hm(s.start)}`);

/* ───────── Окно: шкала, ответ, список ───────── */
function initWindow() {
  const scale = $('#scale');
  if (!scale) return;
  const axis = $('#axis'), bars = $('#bars'), closed = $('#closed'), bracket = $('#bracket'), needle = $('#needle');
  const answer = $('#answer'), read = $('#winRead'), list = $('#dayList'), days = $('#days');

  for (let h = 7; h <= 23; h++) axis.insertAdjacentHTML('beforeend', `<span style="left:${pct(h * 60)}%">${String(h).padStart(2, '0')}</span>`);
  days.innerHTML = [1, 2, 3, 4, 5, 6, 7].map((d) => `<button type="button" class="chip day${d === now.day ? ' is-today' : ''}" data-day="${d}" aria-pressed="false"${d === now.day ? ` aria-label="${DAY_SHORT[d]}, сегодня"` : ''}>${DAY_SHORT[d]}</button>`).join('');

  function buildDay() {
    const ss = daySessions();
    const ends = [];
    bars.innerHTML = ss.map((s, k) => {
      let lane = ends.findIndex((e) => e <= s.start);
      if (lane < 0) lane = Math.min(ends.length, 1);
      ends[lane] = s.end;
      return `<button type="button" class="bar bar--${s.goal}" data-sid="${s.id}" style="left:${pct(s.start)}%;width:${pct(s.end) - pct(s.start)}%;--lane:${lane};--k:${k}"><span class="bar__t">${esc(s.name)}<small>${span(s.start, s.end)}</small></span></button>`;
    }).join('');
    const [o, c] = hoursOf(win.day);
    closed.innerHTML = (o > SCALE[0] ? `<i style="left:0;width:${pct(o)}%"></i>` : '') + (c < SCALE[1] ? `<i style="left:${pct(c)}%;right:0"></i>` : '');
    $$('.day', days).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.day) === win.day)));
  }

  // телефон: столбики — только картинка, кнопки — в списке ниже; убираем дубли из табуляции и читалки
  const mqPhone = matchMedia('(max-width: 700px)');
  const syncInert = () => { bars.inert = mqPhone.matches; };
  mqPhone.addEventListener('change', syncInert);
  syncInert();

  let swapKey = '', listHtml = '';
  function render() {
    clampWin();
    const end = win.start + win.len;
    bracket.style.left = `${pct(win.start)}%`;
    bracket.style.width = `${pct(end) - pct(win.start)}%`;
    $('#bracketLabel').textContent = span(win.start, end);
    read.innerHTML = `${DAY_SHORT[win.day]} · <b>${span(win.start, end)}</b> · ${win.len} мин`;
    $$('[data-len]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.len) === win.len)));
    $$('[data-goal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.goal === win.goal)));

    const ss = daySessions();
    $$('.bar', bars).forEach((b) => {
      const s = SCHEDULE[b.dataset.sid];
      b.classList.toggle('is-fit', fits(s));
      b.classList.toggle('is-past', isPast(s));
      b.classList.toggle('is-off', !fits(s) && !isPast(s));
      b.setAttribute('aria-disabled', String(isPast(s)));
      const st = stateLabel(s);
      b.setAttribute('aria-label', `${s.name}, ${span(s.start, s.end)}${st ? `, ${st}` : ''}`);
    });
    const showNeedle = win.day === now.day && now.min >= SCALE[0] && now.min <= SCALE[1];
    needle.hidden = !showNeedle;
    if (showNeedle) { needle.style.left = `${pct(now.min)}%`; $('#needleTime').textContent = hm(now.min); }

    // список дня (телефон)
    const lh = ss.length ? ss.map((s) => {
      const st = fits(s) ? 'is-fit' : isPast(s) ? 'is-past' : '';
      return `<li class="${st}"><button type="button" data-sid="${s.id}"${isPast(s) ? ' disabled' : ''}><i class="pat pat--${s.goal}"></i><time>${span(s.start, s.end)}</time><b>${esc(s.name)}</b><em>${stateLabel(s)}</em></button></li>`;
    }).join('') : '<li class="is-empty">В этот день групповых нет&nbsp;— зал открыт по расписанию клуба.</li>';
    if (lh !== listHtml) { listHtml = lh; list.innerHTML = lh; } // не пересобирать без нужды — иначе теряется фокус

    // ответ
    const ok = ss.filter(fits);
    const [o, c] = hoursOf(win.day);
    let html, note = '';
    if (ok.length) {
      const s = ok[0];
      note = s.d === now.day && win.day === now.day ? `Начнётся ${inTime(s.start - now.min)}` : `Это ${DAY_IN[s.d]}`;
      html = `<p class="answer__kicker">Помещается в ваше окно</p><p class="answer__what">${esc(s.name)}</p>
        <p class="answer__when">${DAY_SHORT[s.d]} · ${span(s.start, s.end)}</p><p class="answer__note" data-note></p>
        <button class="btn btn--tape" type="button" data-sid="${s.id}">Занять место</button>
        ${ok.length > 1 ? `<div class="answer__more">${ok.slice(1).map((x) => `<button type="button" data-sid="${x.id}">${esc(x.name)} ${hm(x.start)}</button>`).join('')}</div>` : ''}`;
    } else if (win.day === now.day && end <= now.min) {
      const up = Math.ceil(now.min / 15) * 15;
      html = `<p class="answer__kicker">Это время уже прошло</p><p class="answer__what">Окно в прошлом</p>
        <p class="answer__note">Сдвиньте окно вперёд или выберите другой день.</p>
        ${up + 30 <= c ? `<button class="btn btn--tape" type="button" data-move="${up}">Сдвинуть на ${hm(up)}</button>` : `<button class="btn btn--tape" type="button" data-day-next>На завтра</button>`}`;
    } else if (end <= o || win.start >= c) {
      html = `<p class="answer__kicker">Клуб в это время закрыт</p><p class="answer__what">Окно вне часов</p>
        <p class="answer__note">${DAY_SHORT[win.day]}: открыто ${span(o, c)}.</p>
        <button class="btn btn--tape" type="button" data-move="${o}">Перенести на ${hm(o)}</button>`;
    } else {
      const after = ss.find((s) => s.start >= end && goalOk(s) && !isPast(s));
      const closing = end > c ? ` Закрываемся в&nbsp;${hm(c)}.` : '';
      html = `<p class="answer__kicker">Групповых в окне нет</p><p class="answer__what">Свободный зал</p>
        <p class="answer__note">Зал открыт&nbsp;— потренируйтесь сами или&nbsp;с&nbsp;тренером.${closing}${after ? ` Ближайшее после: ${esc(after.name)} в&nbsp;${hm(after.start)}.` : ''}</p>
        <button class="btn btn--tape" type="button" data-book="free">Прийти в зал</button>
        ${after ? `<div class="answer__more"><button type="button" data-move="${after.start}" data-len-fit="${after.end - after.start}">Сдвинуть окно на ${hm(after.start)}</button></div>` : ''}`;
    }
    // ответ пересобираем только при смене смысла; «через N минут» обновляем текстом — фокус и читалка не сбиваются
    const key = html.replace(/\s+/g, ' ');
    if (key !== swapKey) {
      swapKey = key;
      answer.innerHTML = html;
      if (MOTION) { answer.classList.remove('is-swap'); void answer.offsetWidth; answer.classList.add('is-swap'); }
    }
    const noteEl = $('[data-note]', answer);
    if (noteEl && noteEl.textContent !== note) noteEl.textContent = note;
    const cap = $('[data-live="window"]');
    if (cap) cap.textContent = ok.length ? `в ваше окно: ${ok[0].name} ${hm(ok[0].start)}` : 'подберём занятие';
  }
  initWindow.render = render;
  initWindow.buildDay = buildDay;

  const set = (fn) => { fn(); tick(); render(); };
  days.addEventListener('click', (e) => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    win.day = Number(b.dataset.day);
    if (win.day === now.day && win.start + win.len <= now.min) win.start = Math.ceil(now.min / 15) * 15;
    tick(); buildDay(); render();
  });
  $$('[data-goal]').forEach((b) => b.addEventListener('click', () => set(() => { win.goal = b.dataset.goal; })));
  $$('[data-len]').forEach((b) => b.addEventListener('click', () => set(() => { win.len = Number(b.dataset.len); })));
  $$('[data-shift]').forEach((b) => b.addEventListener('click', () => set(() => { win.start += Number(b.dataset.shift); })));
  const PARTS = { morning: () => hoursOf(win.day)[0], day: () => 12 * 60, evening: () => 18 * 60 };
  $$('[data-part]').forEach((b) => b.addEventListener('click', () => set(() => { win.start = PARTS[b.dataset.part](); })));
  answer.addEventListener('click', (e) => {
    if (e.target.closest('[data-day-next]')) {
      win.day = nextDay(now.day); win.start = hoursOf(win.day)[0];
      tick(); buildDay(); render();
      return;
    }
    const m = e.target.closest('[data-move]');
    if (!m) return;
    set(() => { win.start = Number(m.dataset.move); if (m.dataset.lenFit) win.len = Math.max(win.len, Math.ceil(Number(m.dataset.lenFit) / 15) * 15); });
  });

  // ПК: скобку тянут мышью — целиком или за края, шаг 15 минут
  const field = $('#field');
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let drag = null;
    // тянут за подпись сверху (вся скобка) или за края; сама скобка клики пропускает к столбикам
    bracket.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('.bracket__label, .bracket__h')) return;
      drag = { mode: e.target.dataset.drag || 'm', x: e.clientX, start: win.start, len: win.len, w: field.clientWidth };
      bracket.setPointerCapture(e.pointerId);
      bracket.classList.add('is-drag');
      e.preventDefault();
    });
    bracket.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const d = Math.round(((e.clientX - drag.x) / drag.w) * (SCALE[1] - SCALE[0]) / 15) * 15;
      const before = `${win.start}/${win.len}`;
      if (drag.mode === 'm') win.start = drag.start + d;
      else if (drag.mode === 'r') win.len = drag.len + d;
      else { const nl = Math.max(30, Math.min(120, drag.len - d)); win.start = drag.start + drag.len - nl; win.len = nl; }
      if (`${win.start}/${win.len}` !== before) render();
    });
    const stop = () => { drag = null; bracket.classList.remove('is-drag'); };
    bracket.addEventListener('pointerup', stop);
    bracket.addEventListener('pointercancel', stop);
  }

  defaultWindow();
  buildDay();
  render();
  // часы идут: раз в 30 с пересчитываем «сейчас»; через полночь — новый «сегодня»
  setInterval(() => {
    const prev = now.day;
    now = clubNow();
    if (now.day !== prev) $$('.day', days).forEach((b) => b.classList.toggle('is-today', Number(b.dataset.day) === now.day));
    render(); updateClock();
  }, 30000);
}

/* ───────── Часы в шапке, «сейчас открыто», пробная в финале ───────── */
function updateClock() {
  const open = isOpen();
  const [o, c] = hoursOf(now.day);
  const t = $('#clockText');
  if (t) {
    t.textContent = `${DAY_SHORT[now.day]} ${hm(now.min)} · ${open ? `открыто до ${hm(c)}` : now.min < o ? `откроемся в ${hm(o)}` : 'закрыто'}`;
    t.parentElement.classList.toggle('is-open', open);
  }
  const st = $('#nowState');
  if (st) st.textContent = open ? '· сейчас открыто' : '· сейчас закрыто';
  const nx = nearestFrom(now.day, now.min);
  const sn = $('#startNext');
  if (sn) sn.textContent = nx ? `Ближайшее занятие для пробной: ${whenText(nx.s, nx.k)} — ${nx.s.name}` : '';
  // табло в финале: время ближайшего занятия
  const bt = $('#bigTime'), bw = $('#bigWhat');
  if (bt && nx) {
    bt.textContent = hm(nx.s.start).padStart(5, '0');
    bw.textContent = `${nx.s.name} · ${nx.k === 0 && nx.s.d === now.day ? 'сегодня' : nx.k === 1 ? 'завтра' : DAY_SHORT[nx.s.d]}`;
  }
}

/* ───────── Запись: одна панель под шкалой ───────── */
function initBook() {
  const book = $('#book');
  const form = $('#bookForm');
  if (!book || !form) return;
  const bib = $('#bib'), go = $('#bookGo'), status = $('#bookStatus');
  let opener = null, sent = true, closeT, current = null, countT = null;

  const stopCount = () => {
    clearInterval(countT);
    countT = null;
    go.disabled = false;
    go.classList.remove('is-count');
    go.textContent = 'Занять место';
  };

  function open(spec, from) {
    clearTimeout(closeT);
    stopCount();
    opener = from || null;
    current = spec;
    if (sent) { form.reset(); sent = false; }
    form.hidden = false;
    bib.hidden = true;
    status.textContent = '';
    $$('.is-invalid', form).forEach((el) => el.classList.remove('is-invalid'));
    $('#bookWhat').textContent = spec.what;
    $('#bookWhen').textContent = spec.when;
    book.hidden = false;
    void book.offsetWidth;
    book.classList.add('is-open');
    // к панели — когда она раскрылась (иначе прокрутка считается по ещё низкой панели);
    // фокус на заголовок, не в поле — на iPhone сразу выскочила бы клавиатура
    $('#bookWhat').focus({ preventScroll: true });
    setTimeout(() => book.scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'nearest' }), MOTION ? 480 : 0);
  }
  function close() {
    if (book.hidden) return;
    stopCount();
    book.classList.remove('is-open');
    closeT = setTimeout(() => { book.hidden = true; }, MOTION ? 460 : 0);
    if (opener && opener.isConnected) {
      // пришли из тарифов или финала — возвращаем туда же
      if (!opener.closest('#window')) opener.scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'center' });
      opener.focus({ preventScroll: true });
    }
  }
  initBook.open = open;

  const sessionSpec = (s, prefix = '') => ({ what: `${prefix}${s.name}`, when: `${DAY_SHORT[s.d]} · ${span(s.start, s.end)}` });
  function trialSpec() {
    const ok = daySessions().filter(fits);
    if (ok.length) return sessionSpec(ok[0], 'Пробная · ');
    const nx = nearestFrom(now.day, now.min);
    return nx ? sessionSpec(nx.s, 'Пробная · ') : { what: 'Пробная тренировка', when: 'время подберёт администратор' };
  }

  document.addEventListener('click', (e) => {
    const sb = e.target.closest('[data-sid]');
    if (sb) {
      const s = SCHEDULE[sb.dataset.sid];
      if (isPast(s)) return; // уже идёт или прошло — записи нет
      // нажали на занятие мимо окна — двигаем окно к нему (и показываем все цели)
      if (!fits(s) && initWindow.render) {
        win.goal = 'all';
        win.start = s.start - (s.start % 15);
        win.len = Math.max(win.len, Math.ceil((s.end - win.start) / 15) * 15);
        initWindow.render();
      }
      open(sessionSpec(s), sb);
      return;
    }
    const b = e.target.closest('[data-book]');
    if (!b) return;
    const kind = b.dataset.book;
    let spec;
    if (kind === 'trial') spec = trialSpec();
    else if (kind === 'free') spec = { what: 'Свободный зал', when: `${DAY_SHORT[win.day]} · ${span(win.start, win.start + win.len)}` };
    else if (kind === 'personal') spec = { what: 'С тренером один на один', when: 'время согласуем по телефону' };
    else spec = { what: b.dataset.planName || 'Абонемент', when: 'администратор перезвонит и расскажет условия' };
    // кнопки вне «Окна» сначала возвращают к нему
    if (!b.closest('#window')) $('#window').scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'start' });
    open(spec, b);
  });
  $$('[data-book-close]', book).forEach((b) => b.addEventListener('click', close));
  book.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', (e) => { if (e.target.closest('a[href="#"]')) e.preventDefault(); });

  const phone = form.elements.phone, consent = form.elements.consent;
  phone.addEventListener('input', (e) => {
    if (e.inputType && e.inputType.startsWith('delete')) return;
    phone.value = formatPhone(phone.value);
    phone.classList.remove('is-invalid');
    phone.removeAttribute('aria-invalid');
  });
  consent.addEventListener('change', () => consent.closest('.check').classList.toggle('is-invalid', !consent.checked));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (go.disabled) return;
    const phoneOk = phone.value.replace(/\D/g, '').length === 11;
    phone.classList.toggle('is-invalid', !phoneOk);
    if (phoneOk) phone.removeAttribute('aria-invalid'); else phone.setAttribute('aria-invalid', 'true');
    consent.closest('.check').classList.toggle('is-invalid', !consent.checked);
    if (!phoneOk || !consent.checked) {
      status.textContent = !phoneOk ? 'Проверьте номер телефона.' : 'Нужно согласие на обработку данных.';
      (phoneOk ? consent : phone).focus();
      return;
    }
    status.textContent = '';
    // TODO: отправка (send.php → Telegram / почта). Пока заявка никуда не уходит.
    const spec = current; // своя копия: панель могут переоткрыть с другим занятием во время отсчёта
    const finish = () => {
      stopCount();
      $('#bibNo').textContent = String(Math.floor(Math.random() * 900) + 100).padStart(3, '0');
      $('#bibWhat').textContent = `${spec.what} · ${spec.when}`;
      $('#bibName').textContent = form.elements.name.value.trim() || 'Гость';
      form.hidden = true;
      bib.hidden = false;
      sent = true;
      $('.bib .btn', book).focus({ preventScroll: true });
    };
    if (!MOTION) { finish(); return; }
    // отсчёт 3 · 2 · 1 на кнопке
    go.disabled = true;
    go.classList.add('is-count');
    let n = 3;
    go.textContent = n;
    countT = setInterval(() => {
      n -= 1;
      if (n > 0) { go.textContent = n; return; }
      finish();
    }, 250);
  });
}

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

/* ───────── Навигация: табло (ПК) и «раунд» (телефон) ───────── */
const SECTIONS = ['window', 'formats', 'club', 'coaches', 'plans', 'start'];
let currentIdx = 0;
function initNav() {
  const top = $('#top');
  const links = $$('#segs a');
  const pill = $('#pill');
  const menu = $('#planMenu');
  const els = SECTIONS.map((id) => document.getElementById(id));
  let raf = 0;
  const place = () => {
    raf = 0;
    const vh = innerHeight, y = scrollY, line = y + vh * 0.35;
    const tops = els.map((el) => el.getBoundingClientRect().top + y);
    let idx = 0;
    tops.forEach((t, i) => { if (t <= line) idx = i; });
    const max = document.documentElement.scrollHeight - vh;
    if (y >= max - 4) idx = els.length - 1;
    currentIdx = idx;
    const h = els[idx].offsetHeight || 1;
    const p = Math.max(0, Math.min(1, (line - tops[idx]) / h));
    links.forEach((a, i) => {
      a.classList.toggle('is-active', i === idx);
      if (i === idx) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      a.firstElementChild && a.querySelector('i > i').style.setProperty('--p', i < idx ? 1 : i === idx ? p.toFixed(3) : 0);
    });
    top.classList.toggle('is-compact', y > 40);
    if (pill) {
      pill.style.setProperty('--p', max > 0 ? (y / max).toFixed(3) : 0);
      const num = `${String(idx + 1).padStart(2, '0')}/${String(els.length).padStart(2, '0')}`;
      $('#pillNum').textContent = num;
      pill.setAttribute('aria-label', `Разделы ${num}`);
    }
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(place); }, { passive: true });
  addEventListener('resize', place);
  document.fonts && document.fonts.ready.then(place);
  place();

  if (!pill || !menu) return;
  $$('.plan-menu__list li', menu).forEach((li, i) => li.style.setProperty('--i', i));
  let closing = false;
  const open = () => {
    $$('.plan-menu__list li', menu).forEach((li, i) => li.classList.toggle('is-here', i === currentIdx));
    menu.hidden = false;
    menu.classList.add('is-shut');
    void menu.offsetWidth;
    menu.classList.remove('is-shut');
    pill.setAttribute('aria-expanded', 'true');
    tick();
    $('a', menu).focus({ preventScroll: true });
  };
  const close = (focusPill = true) => {
    if (menu.hidden || closing) return;
    closing = true;
    pill.setAttribute('aria-expanded', 'false');
    menu.classList.add('is-shut');
    setTimeout(() => { menu.hidden = true; closing = false; }, MOTION ? 420 : 0);
    if (focusPill) pill.focus({ preventScroll: true });
  };
  pill.addEventListener('click', () => (menu.hidden ? open() : close()));
  menu.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"], [data-book]')) close(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !pill.contains(e.target)) close(false); });
  matchMedia('(min-width: 961px)').addEventListener('change', (e) => { if (e.matches) close(false); });
}

/* ───────── Форматы: переход к «Окну» с нужной целью ───────── */
function initFormats() {
  $$('[data-goal-jump]').forEach((b) => b.addEventListener('click', () => {
    win.goal = b.dataset.goalJump;
    if (initWindow.render) initWindow.render();
    $('#window').scrollIntoView({ behavior: MOTION ? 'smooth' : 'auto', block: 'start' });
  }));
}

/* ───────── Зал в цифрах: счёт ───────── */
function initNums() {
  const total = SCHEDULE.length;
  const cc = $('#classCount');
  if (cc) { cc.dataset.count = total; cc.textContent = total; }
  initNums.run = () => {
    $$('.num[data-count]').forEach((el) => {
      const to = Number(el.dataset.count);
      if (!to) return;
      const br = el.id !== 'classCount'; // у заглушек — скобки
      const fmt = (n) => (br ? `[${n}]` : String(n));
      if (!MOTION) { el.textContent = fmt(to); return; }
      const t0 = performance.now(), dur = 900;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
}

/* ───────── Абонементы: подбор по частоте ───────── */
function initCalc() {
  const out = $('#calcOut');
  const box = $('.calc');
  if (!out || !box) return;
  const NAMES = { base: 'Базовый', standard: 'Стандарт', premium: 'Премиум' };
  const upd = () => {
    const freq = Number($('input[name="freq"]:checked', box).value);
    const when = $('input[name="when"]:checked', box).value;
    const coach = $('input[name="coach"]', box).checked;
    const plan = coach ? 'premium' : when === 'day' ? 'base' : 'standard';
    const card = $(`.tariff[data-plan="${plan}"]`);
    $$('.tariff').forEach((t) => t.classList.toggle('is-pick', t === card));
    const perOf = (t) => Math.round(Number(t.dataset.price) / (freq * 4.3) / 10) * 10;
    // «за тренировку» — сразу у всех тарифов табло
    $$('.tariff').forEach((t) => { $('.tariff__per', t).textContent = `≈ [${perOf(t).toLocaleString('ru-RU')}] ₽`; });
    const ph = $('#perHead');
    if (ph) ph.textContent = `За тренировку · ${freq}/нед`;
    out.innerHTML = `Вам подойдёт <b>«${NAMES[plan]}»</b><span class="per">≈&nbsp;[${perOf(card).toLocaleString('ru-RU')}]&nbsp;₽</span> за&nbsp;тренировку при ${freq}&nbsp;${plural(freq, 'занятии', 'занятиях', 'занятиях')} в&nbsp;неделю`;
  };
  box.addEventListener('change', () => { tick(); upd(); setTag('под ваш ответ'); });
  // телефон: свёрнутые тарифы — строки; нажатие раскрывает выбранный
  const setTag = (t) => $$('.tariff__tag').forEach((el) => { el.textContent = t; });
  $$('.tariff').forEach((t) => t.addEventListener('click', (e) => {
    if (t.classList.contains('is-pick') || e.target.closest('button')) return;
    $$('.tariff').forEach((x) => x.classList.toggle('is-pick', x === t));
    setTag('вы выбрали');
    tick();
  }));
  upd();
}

/* ───────── Появление при прокрутке ───────── */
function initReveal() {
  $$('.coach').forEach((el, i) => el.style.setProperty('--i', i));
  $$('.sec__head, .calc, .tariffs, .start__text').forEach((el) => el.classList.add('reveal'));
  const targets = [...$$('.tape'), $('.scale'), ...$$('.fmt li'), $('.nums'), ...$$('.coach'), ...$$('.reveal')].filter(Boolean);
  const onIn = (el) => { el.classList.add('is-in'); if (el.classList.contains('nums') && initNums.run) initNums.run(); };
  if (!MOTION || !('IntersectionObserver' in window)) { targets.forEach(onIn); return; }
  document.documentElement.classList.add('io'); // прятать «до появления» — только когда наблюдатель точно есть
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    onIn(e.target);
    io.unobserve(e.target);
  }), { threshold: 0.2, rootMargin: '0px 0px -5% 0px' });
  targets.forEach((el) => io.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
  // сбой одного блока не должен оставить остальные (и скрытые до появления) неработающими
  [initNums, initReveal, initWindow, initBook, initNav, initFormats, initCalc, updateClock].forEach((fn) => {
    try { fn(); } catch (err) { console.error(fn.name, err); }
  });
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
});
