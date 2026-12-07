/* GRANIT — поведение страницы. Данные — data/content.js (window.GRANIT), разметка карточек — <template> в index.html.
   Экран без прокрутки; вся информация — в слое START. Что показано, решает html[data-view] по адресу (#menu, #pricing…). */
(function () {
  'use strict';

  var data = window.GRANIT || {};
  var contacts = data.contacts || {};
  var root = document.documentElement;
  var motion = root.classList.contains('motion');   // анимации: без них дуга переключается мгновенно, диск не вращается
  // чем управляют: пальцем/мышью (.by-pointer) или клавиатурой. Обводка фокуса — только для клавиатуры: при открытии меню
  // фокус ставится на активный пункт программно (для клавиатуры и скринридера), и Safari на iPhone рисовал вокруг него рамку
  if (matchMedia('(pointer: coarse)').matches) root.classList.add('by-pointer');
  addEventListener('pointerdown', function () { root.classList.add('by-pointer'); }, true);
  addEventListener('keydown', function (e) { if (!e.metaKey && !e.ctrlKey && !e.altKey) root.classList.remove('by-pointer'); }, true);

  /* ---------- помощники ---------- */
  var NB = ' ';
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // предлоги и союзы не остаются в конце строки
  function glue(s) { return String(s || '').replace(/(^|\s)(в|и|с|к|о|у|а|на|по|под|от|до|для|без|из|за|не)\s/gi, '$1$2' + NB); }
  function setText(el, text) {
    el.textContent = glue(text);
    if (!text) el.hidden = true;
  }
  function isWeb(url) { return /^(https?:|mailto:|tel:|#)/i.test(url || ''); }
  function link(el, url) {
    if (!isWeb(url)) { el.hidden = true; return; }
    el.href = url;
    if (/^(#|mailto:|tel:)/i.test(url)) { el.removeAttribute('target'); el.removeAttribute('rel'); }
  }
  function fromTemplate(id) { return document.getElementById(id).content.firstElementChild.cloneNode(true); }

  /* ---------- деньги и скидка ---------- */
  var pricing = data.pricing || {};
  var fmt = new Intl.NumberFormat('ru-RU');
  function money(n) { return fmt.format(n).replace(/\s/g, NB) + NB + '₽'; }
  // скидка на пакеты: действует по последний день включительно, день считаем по Москве
  var discount = (function () {
    var d = Number(pricing.discount) || 0;
    if (d <= 0 || d >= 100) return 0;
    if (!pricing.discountUntil) return d;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pricing.discountUntil)) return 0;   // дата не в виде 'ГГГГ-ММ-ДД' — скидку не показываем, чтобы не висела вечно
    var today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    return today <= pricing.discountUntil ? d : 0;
  })();
  function priceText(n) { return Number(n) > 0 ? 'от' + NB + money(Number(n)) : 'по запросу'; }
  function planPrice(p) { var full = Number(p.price) || 0; return discount ? Math.round(full * (100 - discount) / 100) : full; }
  var until = discount && pricing.discountUntil
    ? new Date(pricing.discountUntil + 'T00:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(' ', NB)
    : '';
  function findItem(name) {
    var found = null;
    (pricing.list || []).forEach(function (g) { (g.items || []).forEach(function (it) { if (!found && it.name === name) found = it; }); });
    return found;
  }

  /* ---------- первый экран: цена «от» и строка скидки — той же формулой, что в пакетах ---------- */
  function renderOffer() {
    var first = (pricing.plans || [])[0];
    var offer = $('#offer');
    if (first && Number(first.price) > 0) {
      offer.textContent = 'Сайт под ключ ' + priceText(planPrice(first)) + (first.days ? ' · ' + first.days : '');
      offer.hidden = false;
    }
    if (discount) {
      var deal = $('#deal');
      deal.textContent = '−' + discount + '% на пакеты' + (until ? ' до ' + until : '');
      deal.hidden = false;
    }
  }

  /* ---------- контакты: кнопки с data-link="telegram" / "channel" ---------- */
  function renderContacts() {
    $$('[data-link]').forEach(function (a) {
      var url = contacts[a.dataset.link];
      if (url) link(a, url); else a.hidden = true;
    });
    // почта и телефон — только если заполнены
    var box = $('#contact-extra');
    [['mailto:', contacts.email], ['tel:', contacts.phone]].forEach(function (c) {
      if (!c[1]) return;
      var a = document.createElement('a');
      a.href = c[0] + (c[0] === 'tel:' ? c[1].replace(/[^\d+]/g, '') : c[1]);
      a.textContent = c[1];
      box.appendChild(a);
    });
    box.hidden = !box.children.length;
    $('#year').textContent = new Date().getFullYear();
  }

  /* ---------- раздел пуст — прячем его и все ссылки на него ---------- */
  function drop(id) {
    $('#' + id).hidden = true;
    $$('a[href="#' + id + '"]').forEach(function (a) { a.hidden = true; var li = a.closest('li'); if (li) li.hidden = true; });
  }

  /* ---------- услуги: аккордеон — в строке номер, название и цена ---------- */
  function renderServices() {
    var list = $('#services-list');
    var services = data.services || [];
    if (!services.length) { drop('services'); return; }
    services.forEach(function (s, i) {
      var el = fromTemplate('tpl-service');
      $('.service__n', el).textContent = pad(i + 1);
      setText($('.service__title', el), s.title);
      setText($('.service__text', el), s.text);
      (s.includes || []).forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = glue(item);
        $('.service__inc', el).appendChild(li);
      });
      if (!(s.includes || []).length) $('.service__inc', el).hidden = true;
      var item = s.priceFrom && findItem(s.priceFrom);   // цена «от» берётся из прайса — одно число в одном месте
      setText($('.service__price', el), item ? priceText(item.price) : s.price || 'Стоимость обсуждается');
      $('.service__toggle .sr', el).textContent = 'Подробнее' + (s.title ? ': ' + s.title : '');
      list.appendChild(el);
    });
  }

  /* ---------- цены: пакеты и прайс ---------- */
  function renderPricing() {
    var plans = pricing.plans || [];
    var groups = pricing.list || [];
    if (!plans.length && !groups.length) { drop('pricing'); return; }
    setText($('#pricing-note'), pricing.note);
    var box = $('#plans');
    plans.forEach(function (p) {
      var el = fromTemplate('tpl-plan');
      if (p.popular) { el.classList.add('is-main'); $('.plan__badge', el).hidden = false; }
      setText($('.plan__name', el), p.name);
      setText($('.plan__for', el), p.for);
      var full = Number(p.price) || 0;
      if (full) $('.plan__price b', el).textContent = money(planPrice(p));
      else $('.plan__price', el).textContent = 'Цена по запросу';
      // скидка — спокойной строкой, без зачёркнутой цены
      setText($('.plan__deal', el), discount && full ? '−' + discount + '%' + (until ? ' до ' + until : '') + ' · без скидки ' + priceText(full) : '');
      setText($('.plan__days', el), p.days);
      (p.features || []).forEach(function (f) {
        var li = document.createElement('li');
        li.textContent = glue(f);
        $('.plan__list', el).appendChild(li);
      });
      var more = $('.plan__more', el);
      more.dataset.name = p.name || '';
      more.setAttribute('aria-label', 'Показать всё: ' + (p.name || ''));
      if ((p.features || []).length <= 3) more.hidden = true;
      var btn = $('.plan__btn', el);
      btn.textContent = p.button || 'Обсудить';
      btn.classList.add(p.popular ? 'btn--red' : 'btn--line');
      link(btn, p.link || contacts.telegram || '#contact');
      box.appendChild(el);
    });
    if (!plans.length) box.hidden = true;

    var wrap = $('#pricelist');
    groups.forEach(function (g) {
      var el = fromTemplate('tpl-group');
      var items = g.items || [];
      $('.group__title span', el).textContent = g.group || '';
      $('.group__title small', el).textContent = items.length;
      $('.group__toggle .sr', el).textContent = (g.group || 'Прайс') + ', позиций: ' + items.length;
      items.forEach(function (it) {
        var li = document.createElement('li');
        var name = document.createElement('span');
        name.className = 'pl__name';
        name.textContent = it.name;
        if (it.note) {
          var note = document.createElement('small');
          note.textContent = glue(it.note);
          name.appendChild(note);
        }
        var cost = document.createElement('span');
        cost.className = 'pl__price';
        cost.textContent = priceText(it.price) + (it.unit && Number(it.price) > 0 ? ' / ' + it.unit.replace(/^в\s+/, '') : '');
        li.appendChild(name);
        li.appendChild(cost);
        $('.group__list', el).appendChild(li);
      });
      wrap.appendChild(el);
    });
    if (!groups.length) $('.pricelist').hidden = true;
  }

  /* ---------- раскрывашки: услуги, «Показать всё» у пакетов, группы прайса ---------- */
  function initToggles() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.service__toggle, .plan__more, .group__toggle');
      if (!btn) return;
      var box = btn.closest('.service, .plan, .group');
      var open = !box.classList.contains('is-open');
      box.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      if (btn.classList.contains('plan__more')) {
        btn.textContent = open ? 'Свернуть' : 'Показать всё';
        btn.setAttribute('aria-label', btn.textContent + ': ' + btn.dataset.name);
      }
    });
  }

  /* ---------- работы: лента со snap ---------- */
  function renderWorks() {
    var list = $('#work-list');
    var works = data.portfolio || [];
    setText($('#work-note'), data.portfolioNote);
    if (!works.length) { drop('work'); return; }
    works.forEach(function (w) {
      var el = fromTemplate('tpl-work');
      var img = $('img', el);
      if (w.image) { img.src = w.image; img.alt = w.title || ''; } else $('.work__media', el).hidden = true;
      setText($('.work__type', el), w.type);
      setText($('.work__title', el), w.title);
      setText($('.work__text', el), w.text);
      (w.tags || []).forEach(function (t) {
        var li = document.createElement('li');
        li.textContent = t;
        $('.work__tags', el).appendChild(li);
      });
      if (!(w.tags || []).length) $('.work__tags', el).hidden = true;
      var a = $('.work__link', el);
      if (w.link) { a.textContent = (w.linkLabel || 'Открыть') + ' ↗'; link(a, w.link); } else a.hidden = true;
      list.appendChild(el);
    });
  }

  /* ---------- меню-дуга (как primal-instinct /releases): монета слева, строки по окружности ----------
     Строки — из content.js, по группам: перед каждой — строка-заголовок (Услуги, Цены, Работы, Студия). Заголовок стоит на
     дуге как строка, но выбрать его нельзя: колесо, палец, стрелки и тап перескакивают через него. В DOM — обычный список
     в постоянном порядке; крутится только картинка (transform). pos — дробная позиция, target — целая; пустой раздел — строки нет. */
  var arc = null;
  var coin = null;   // 3D-монета на главном экране (initCoin)
  var type = null;   // печать заголовка и «выделение» на главном экране (initType)
  var pending = null;   // «Подробнее» на конкретный пункт: {view, key} — применяет route() после открытия раздела
  /* ---------- тактильный отклик (только сенсорные экраны) ----------
     Android: navigator.vibrate — короткий тик на каждый шаг дуги (vibrateStep из setActive), не чаще раза в 35 мс.
     iPhone: Safari vibrate не знает; тик даёт только системный переключатель <input type="checkbox" switch>:
      · iOS 26.5+ — только настоящее касание пальцем по нему (щелчок из скрипта Apple закрыла: WebKit bug 309082),
        поэтому поверх кнопки START лежит невидимый переключатель (initHaptics) — нажал START/MENU, получил тик;
      · iOS 18–26.4 — щелчок из скрипта работает, но только в жесте (отпускание, тап): iosTick() при отпускании дуги.
     Тики на каждый шаг, пока дугу тянут пальцем, на iPhone невозможны: перетаскивание iOS жестом для этого не считает. */
  var touch = matchMedia('(pointer: coarse)').matches, lastTick = 0;
  function vibrateStep() {
    if (!touch || !navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;   // до первого касания браузер всё равно запретит
    var now = Date.now();
    if (now - lastTick < 35) return;
    lastTick = now;
    navigator.vibrate(8);
  }
  function iosTick() {
    if (!touch || navigator.vibrate) return;
    var label = document.createElement('label'), input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
    label.appendChild(input);
    document.body.appendChild(label);
    label.click();
    document.body.removeChild(label);
  }
  function initHaptics() {
    if (!touch || navigator.vibrate || !start) return;
    var sw = document.createElement('input');
    sw.type = 'checkbox';
    sw.setAttribute('switch', '');
    sw.className = 'start-hx';
    sw.tabIndex = -1;
    sw.setAttribute('aria-hidden', 'true');
    start.parentNode.appendChild(sw);
    sw.addEventListener('click', function () {   // настоящий тап по переключателю: тик дала сама iOS, дальше — как нажатие START
      setTimeout(function () { sw.checked = false; });
      start.click();
    });
  }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; }

  function arcItems() {
    var items = [];
    (data.services || []).forEach(function (s, i) {
      var it = s.priceFrom && findItem(s.priceFrom);
      items.push({ group: 'Услуги', label: s.short || s.title, view: 'services', key: i, big: pad(i + 1), sub: it ? priceText(it.price) : s.price || '' });
    });
    (pricing.plans || []).forEach(function (p, i) {
      items.push({ group: 'Цены', label: p.name, view: 'pricing', key: 'plan' + i, wide: p.name, sub: Number(p.price) > 0 ? priceText(planPrice(p)) : 'по запросу' });
    });
    var count = (pricing.list || []).reduce(function (n, g) { return n + (g.items || []).length; }, 0);
    if (count) items.push({ group: 'Цены', label: 'Прайс', view: 'pricing', key: 'list', big: String(count), sub: plural(count, 'позиция', 'позиции', 'позиций') });
    (data.portfolio || []).forEach(function (w, i) {
      items.push({ group: 'Работы', label: w.short || w.title, view: 'work', key: i, image: w.image, sub: w.type || '' });
    });
    var steps = $$('#process .step').length;
    if (steps) items.push({ group: 'Студия', label: 'Как работаем', view: 'process', big: pad(steps), sub: plural(steps, 'шаг', 'шага', 'шагов') });
    var tg = (/t\.me\/([^/?#]+)/.exec(contacts.telegram || '') || [])[1];
    if (contacts.telegram) items.push({ group: 'Студия', label: 'Написать', view: 'contact', big: tg ? '@' + tg : 'Telegram', sub: 'Telegram' });
    items = items.filter(function (it) { var el = document.getElementById(it.view); return el && !el.hidden; });
    // перед каждой группой — строка-заголовок
    var rows = [];
    items.forEach(function (it, i) {
      if (!i || items[i - 1].group !== it.group) rows.push({ head: it.group });
      rows.push(it);
    });
    return rows;
  }

  function initArc() {
    var items = arcItems();   // строки дуги: пункты и заголовки групп ({head})
    var box = $('#arc');
    if (items.filter(function (it) { return !it.head; }).length < 3) return;   // дуга из пары строк смысла не имеет — остаётся простой список
    var list = $('#arc-list'), disk = $('#arc-disk');
    var N = items.length;
    var BASE = Math.max(10, 120 / (N - 1));   // видно ±60°: строк на дуге меньше, чем в списке — без повторов при зацикливании
    var STEP = BASE * Math.PI / 180;          // в measure ужимается, если видимая часть дуги короче
    var links = items.map(function (it, i) {   // у заголовка вместо ссылки — span: не фокусируется и не нажимается
      var li = document.createElement('li');
      var a = document.createElement(it.head ? 'span' : 'a');
      if (it.head) {
        li.className = 'arc__head';
        a.textContent = it.head;
      } else {
        a.href = '#' + it.view;
        a.dataset.i = i;
        a.innerHTML = '<span class="arc__name"></span>';
        a.firstChild.textContent = it.label;
        a.style.setProperty('--n', it.label.length);
      }
      li.appendChild(a);
      list.appendChild(li);
      return a;
    });
    function isHead(t) { return !!items[wrap(t)].head; }
    // ближайшая к t строка-пункт; dir — куда смотреть сначала (направление движения), 0 — в обе стороны
    function snap(t, dir) {
      if (!isHead(t)) return t;
      for (var k = 1; k < N; k++) {
        var a = t + (dir < 0 ? -k : k), b = t + (dir < 0 ? k : -k);
        if (!isHead(a)) return a;
        if (!dir && !isHead(b)) return b;
      }
      return t;
    }
    function step(t, dir) { var s = t + dir; while (isHead(s)) s += dir; return s; }   // соседний пункт, через заголовки
    box.hidden = false;
    root.classList.add('has-arc');

    var pos = snap(0, 1), target = pos, raf = 0, dragRaf = 0, active = -1, silent = false, drag = null, dragged = false, wheelAcc = 0, wheelIdle = 0, wheelLast = 0;   // первая строка — заголовок, начинаем с первого пункта
    var g = { W: 0, H: 0, R: 0, ax: 0, cy: 0, row: 40 };

    function measure() {
      var r = box.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var W = r.width, H = r.height, padR = 16;
      var textMax = Math.min(W * .46, 320);
      var R = Math.min(W * .86, H * .46);
      var activeX = W - padR - textMax;                       // активная строка начинается здесь
      // на низком экране (маленький телефон, альбомная ориентация) у краёв дуги строки слиплись бы — показываем меньшую часть дуги
      var max = H < 420 ? 34 : H < 560 ? 46 : 60;
      STEP = Math.min(BASE, max - 8) * Math.PI / 180;   // соседи активной строки всегда в видимой части
      g = { W: W, H: H, R: R, ax: activeX - R, cy: H / 2, row: R * Math.sin(STEP), max: max };
      box.style.setProperty('--text-max', textMax + 'px');
      var dr = R * 1.06;   // диск чуть больше дуги: строки ложатся на его край, как на референсе
      disk.style.width = disk.style.height = dr * 2 + 'px';
      disk.style.left = (g.ax - dr) + 'px';
      disk.style.top = (g.cy - dr) + 'px';
      paint();
    }
    function wrap(i) { return ((i % N) + N) % N; }
    function paint() {
      for (var i = 0; i < N; i++) {
        var d = wrap(i - pos);
        if (d >= N / 2) d -= N;
        var th = d * STEP, deg = Math.abs(th) * 180 / Math.PI;
        var m = g.max;   // край видимой дуги: до m−20° — полностью, к m−8° — 70 %, к m+2° — исчезает (шов зацикливания не виден)
        var fade = deg <= m - 20 ? 1 : deg <= m - 8 ? 1 - (deg - m + 20) / 12 * .3 : Math.max(0, .7 - (deg - m + 8) / 10 * .7);
        var on = Math.abs(d) < .5 && !items[i].head;
        var li = links[i].parentNode;
        li.style.transform = 'translate3d(' + (g.ax + g.R * Math.cos(th)).toFixed(1) + 'px,' + (g.cy + g.R * Math.sin(th)).toFixed(1) + 'px,0) translateY(-50%)';
        li.style.opacity = ((on ? 1 : .5) * fade).toFixed(3);
        // за краем дуги — прозрачная и не ловит тапы, но остаётся для Tab и скринридера (фокус на ней поворачивает дугу)
        li.style.pointerEvents = fade < .03 ? 'none' : '';
      }
      if (motion) disk.style.transform = 'rotate(' + (pos * STEP * 180 / Math.PI).toFixed(2) + 'deg)';
      var now = wrap(Math.round(pos));
      if (now !== active && !items[now].head) setActive(now);   // проезжаем заголовок — активной остаётся прежняя строка
    }
    function setActive(i) {
      var hadFocus = active >= 0 && document.activeElement === links[active];
      if (active >= 0) vibrateStep();   // смена пункта — «тик» на Android (первая установка при открытии меню — без него)
      if (active >= 0) { links[active].classList.remove('is-active'); links[active].removeAttribute('aria-current'); }
      active = i;
      links[i].classList.add('is-active');
      links[i].setAttribute('aria-current', 'location');
      // крутили колесом или пальцем, а фокус был на прежней активной строке — переносим его, чтобы стрелки продолжали работать
      if (hadFocus) { silent = true; links[i].focus({ preventScroll: true }); silent = false; }
    }
    function tick() {
      var diff = target - pos;
      if (Math.abs(diff) < .001) { pos = target; paint(); raf = 0; return; }
      pos += diff * .14;
      paint();
      raf = requestAnimationFrame(tick);
    }
    function moveTo(t) {
      target = t;
      if (!motion) { pos = t; paint(); return; }
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function rotateTo(i) {   // кратчайший путь по кругу; на заголовок не встаём
      var d = wrap(i - Math.round(target));
      if (d > N / 2) d -= N;
      moveTo(snap(Math.round(target) + d, d < 0 ? -1 : 1));
    }

    // колесо: копим, каждые 40px — строка, не чаще шага в 60 мс (хвост инерции тачпада не крутит десятки строк);
    // после паузы 150 мс остаток сбрасывается; щепотку (ctrl+колесо) не трогаем
    box.addEventListener('wheel', function (e) {
      if (e.ctrlKey) return;
      e.preventDefault();
      var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? g.H : 1);   // строки / страницы → пиксели (Firefox)
      clearTimeout(wheelIdle);
      wheelIdle = setTimeout(function () { wheelAcc = 0; }, 150);
      wheelAcc += dy;
      if (Math.abs(wheelAcc) < 40 || e.timeStamp - wheelLast < 60) return;
      wheelLast = e.timeStamp;
      moveTo(step(Math.round(target), wheelAcc > 0 ? 1 : -1));
      wheelAcc = 0;
    }, { passive: false });
    // перетаскивание пальцем/мышью; у левого края — не трогаем (жест «назад» в iOS); второй палец игнорируем
    box.addEventListener('pointerdown', function (e) {
      dragged = false;
      if (drag || e.button || e.clientX < 20) return;
      drag = { y: e.clientY, pos: pos, id: e.pointerId, moved: false };
    });
    box.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dy) < 6) return;
      if (!drag.moved) { drag.moved = true; try { box.setPointerCapture(e.pointerId); } catch (x) {} }   // захват — только когда это уже драг, иначе тап по ссылке не дойдёт
      cancelAnimationFrame(raf); raf = 0;
      pos = target = drag.pos - dy / g.row;
      // рисуем раз за кадр: на iPhone (120 Гц) pointermove приходит чаще кадров — лишние paint() давали рывки
      if (!dragRaf) dragRaf = requestAnimationFrame(function () { dragRaf = 0; paint(); });
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      cancelAnimationFrame(dragRaf); dragRaf = 0;
      if (drag.moved) {
        iosTick();   // отпускание — жест: на iOS 18–26.4 тик при отпускании дуги
        dragged = true;   // гасит клик, который браузер пришлёт сразу после драга
        setTimeout(function () { dragged = false; });
        moveTo(snap(Math.round(pos), pos > drag.pos ? 1 : -1));   // отпустили на заголовке — доезжаем до пункта по ходу движения
      }
      drag = null;
    }
    box.addEventListener('pointerup', endDrag);
    box.addEventListener('pointercancel', endDrag);
    // клавиатура: фокус на строке делает её активной; стрелки — соседняя строка
    list.addEventListener('focusin', function (e) {
      var a = e.target.closest('a');
      // только фокус с клавиатуры: мышь фокусирует ссылку на mousedown — тогда клик успел бы сделать её активной и открыть раздел
      if (a && !silent && a.matches(':focus-visible')) rotateTo(+a.dataset.i);
    });
    list.addEventListener('keydown', function (e) {
      var k = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      var i;
      if (k) i = wrap(step(Math.round(target), k));   // от цели, а не от отстающей активной: зажатая клавиша не дублирует шаги
      else if (e.key === 'Home') i = wrap(snap(0, 1));
      else if (e.key === 'End') i = wrap(snap(N - 1, -1));
      else return;
      e.preventDefault();
      rotateTo(i);   // поворачиваем сами, не полагаясь на focusin
      silent = true; links[i].focus(); silent = false;
    });
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(box);
    addEventListener('resize', measure);
    measure();

    arc = {
      measure: measure,
      stop: function () { cancelAnimationFrame(raf); raf = 0; if (target !== pos) { pos = target; paint(); } },
      focusActive: function () { silent = true; links[active].focus({ preventScroll: true }); silent = false; },
      focusView: function (v) {   // вернулись из раздела — фокус на его строку, дугу не крутим
        for (var k = 0; k < N; k++) {
          var i = wrap(active + (k % 2 ? -(k + 1) / 2 : k / 2));   // ближайшая к активной строка этого раздела
          if (!items[i].head && items[i].view === v) { silent = true; links[i].focus({ preventScroll: true }); silent = false; return; }
        }
        this.focusActive();
      },
      // общий перехватчик ссылок спрашивает: это клик по дуге? true — уже обработали (поворот), дальше не идти
      handleClick: function (a, e) {
        if (dragged && e.detail !== 0) { dragged = false; return true; }   // это был драг, а не тап
        if (!a.closest('#arc-list')) return false;
        var i = +a.dataset.i;
        if (i !== active && e.detail !== 0) { iosTick(); rotateTo(i); return true; }   // мышь/палец по неактивной — повернуть (на iOS ≤ 26.4 с тиком)
        pending = itemTarget(items[i]);
        return false;
      },
    };
  }
  function itemTarget(it) { return it.key == null ? null : { view: it.view, key: it.key }; }

  // после открытия раздела — к нужному пункту: раскрыть услугу, прокрутить к пакету, прайсу или работе
  function applyPending(v, el) {
    var p = pending;
    pending = null;
    if (!p || p.view !== v) return;
    var node = null;
    if (v === 'services') {
      node = $$('.service', el)[p.key];
      if (node && !node.classList.contains('is-open')) $('.service__toggle', node).click();
    } else if (v === 'pricing') {
      node = p.key === 'list' ? $('.pricelist', el) : $$('.plan', el)[+String(p.key).slice(4)];
    } else if (v === 'work') {
      var card = $$('.work', el)[p.key];
      var lane = $('#work-list');
      if (card && lane) lane.scrollLeft = card.offsetLeft - lane.offsetLeft - parseFloat(getComputedStyle(lane).paddingLeft);
      return;
    }
    var head = $('.view__head', el);   // под липкую шапку раздела
    if (node) el.scrollTop = Math.max(0, node.offsetTop - (head ? head.offsetHeight : 0) - 16);
  }

  /* ---------- маршрут: '' — экран, 'menu' — меню, остальное — раздел ----------
     Адрес меняем через location.hash (pushState на file:// может упасть) — «Назад» телефона работает сам.
     stack — какие экраны мы прошли внутри сайта: «Закрыть» откатывает их все, «Назад» ведёт в меню. */
  var VIEWS = ['menu', 'services', 'pricing', 'work', 'process', 'contact'];
  var current = '';
  var stack = [];
  var ours = false;        // адрес поменяли мы (новый шаг вперёд)
  var replacing = false;   // адрес заменили без нового шага
  var busy = false;        // переход начат, hashchange ещё не пришёл: повторный тап/Esc не должен откатить историю второй раз
  var busyTimer = 0;
  var start = $('#start');
  var stage = $('#app');   // под слоем недоступен весь экран, включая верхнюю строку
  var baseTitle = document.title;
  var layer = $('#layer');

  function viewOf(hash) {
    var v = (hash || '').replace(/^#/, '');
    var el = v && document.getElementById(v);
    return VIEWS.indexOf(v) >= 0 && el && !el.hidden ? v : '';
  }
  function setInert(el, on) {
    if ('inert' in el) el.inert = on;
    if (on) el.setAttribute('aria-hidden', 'true'); else el.removeAttribute('aria-hidden');   // iOS < 15.5 inert не знает
  }
  function route(v, was) {
    current = v;
    root.setAttribute('data-view', v);
    root.classList.toggle('layer-open', v !== '');
    start.setAttribute('aria-expanded', String(v !== ''));
    start.setAttribute('aria-label', v ? 'Закрыть меню' : 'Открыть меню: услуги, цены, работы');   // на кнопке видно START / MENU
    setInert(stage, v !== '');
    setInert(layer, v === '');
    var el = v && document.getElementById(v);
    var h = el && v !== 'menu' && $('.view__title', el);
    document.title = h ? h.textContent + ' — ' + baseTitle : baseTitle;
    if (arc && v !== 'menu') arc.stop();   // дуга не крутится, пока её не видно
    syncCoin();
    if (type) type.sync();   // печать и «выделение» идут, только пока виден главный экран
    if (h) {
      el.scrollTop = 0;
      h.focus({ preventScroll: true });
      applyPending(v, el);
    } else if (v === 'menu') {
      pending = null;
      if (arc) {
        arc.measure();   // размеры — когда слой уже показан
        if (was && was !== 'menu') arc.focusView(was); else arc.focusActive();
      } else {
        var from = was && was !== 'menu' && $('#menu a[href="#' + was + '"]:not([hidden])');   // вернулись из раздела — фокус на его пункт
        var first = from || $('#menu a:not([hidden])');
        if (first) first.focus({ preventScroll: true });
      }
    } else if (was) {
      pending = null;
      start.focus({ preventScroll: true });
    }
  }
  function lock() {
    busy = true;
    clearTimeout(busyTimer);
    busyTimer = setTimeout(function () { busy = false; }, 600);   // страховка, если hashchange не придёт
  }
  function go(v) {
    if (busy || v === current) { pending = null; return; }   // переход не состоялся — «Подробнее» не должно сработать позже
    if (!v) { close(); return; }
    lock();
    ours = true;
    location.hash = v;
  }
  function close() {
    if (busy || !current) return;
    lock();
    var home = stack.lastIndexOf('');
    var steps = home >= 0 ? stack.length - 1 - home : 0;
    if (steps > 0) history.go(-steps);
    else { replacing = true; location.replace('#'); }   // открыли сайт сразу на разделе — шагов назад нет, заменяем адрес
  }
  function back() {
    if (busy) return;
    lock();
    if (stack[stack.length - 2] === 'menu') history.back();
    else { replacing = true; location.replace('#menu'); }
  }
  function onHash() {
    var v = viewOf(location.hash);
    var was = current;
    if (replacing) stack[stack.length - 1] = v;
    else if (ours) stack.push(v);
    else {   // «Назад»/«Вперёд» браузера: если такой экран уже был в стопке — вернулись к нему, иначе шаг вперёд
      var k = stack.length > 1 ? stack.lastIndexOf(v, stack.length - 2) : -1;
      if (k >= 0) stack.length = k + 1; else stack.push(v);
    }
    ours = replacing = busy = false;
    if (v !== was) route(v, was);
  }
  function initRouter() {
    current = viewOf(location.hash);
    stack.push(current);
    route(current, '');
    addEventListener('hashchange', onHash);
    start.addEventListener('click', function () { if (current) close(); else go('menu'); });
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (arc && arc.handleClick(a, e)) return;   // дуга: тап по неактивной строке поворачивает её, драг — не клик
      if (a.hasAttribute('data-back')) { back(); return; }
      var v = viewOf(a.getAttribute('href'));
      if (v || a.hasAttribute('data-go')) go(v);
    });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && current) close(); });
  }

  /* ---------- заставка при входе: GRANIT AGENCY по центру «собирается из пикселей», шторка уезжает вниз ----------
     Проявление, угасание и шторка — в CSS (.intro); тайминги там же, менять вместе. Здесь — пиксели (canvas) и таймеры.
     Как в «depixelate»-заставках: текст рисуется в скрытый canvas, по его маске строится мозаика — сначала крупные
     пиксели вспыхивают вразброс, потом сетка мельчает шагами до чёткого текста. Рисуется только при смене шага. */
  var INTRO_POP = [100, 900], INTRO_STEP = 160;   // крупные пиксели вспыхивают 0,1–0,9 с; дальше шаг мельче раз в 0,16 с
  var INTRO_LEVELS = [1, .7, .48, .3, .18];       // размер пикселя по шагам — доля от первого (~30% высоты букв GRANIT)

  // canvas поверх надписи: буквы ставятся ровно туда, где их расположил браузер (с разрядкой), — финал совпадает с текстом.
  // Возвращает finish() — сразу чёткий текст (фоновая вкладка, кадры не шли); null — не получилось, остаётся обычный текст
  function pixelIntro(logo) {
    var words = logo.children, lr = logo.getBoundingClientRect(), glyphs = [];
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, size = 0;
    for (var w = 0; w < words.length; w++) {
      var word = words[w], node = word.firstChild, cs = getComputedStyle(word);
      if (!node || node.nodeType !== 3) return null;
      var mark = document.createElement('i');   // нулевой inline-block: его низ — базовая линия слова
      mark.style.cssText = 'display:inline-block;width:0;height:0';
      word.appendChild(mark);
      var base = mark.getBoundingClientRect().bottom;
      word.removeChild(mark);
      size = Math.max(size, parseFloat(cs.fontSize));
      for (var k = 0; k < node.length; k++) {
        var rg = document.createRange();
        rg.setStart(node, k); rg.setEnd(node, k + 1);
        var b = rg.getBoundingClientRect();
        glyphs.push({ ch: node.data.charAt(k), x: b.left - lr.left, y: base - lr.top, font: cs.fontWeight + ' ' + cs.fontSize + ' Unbounded' });
        x0 = Math.min(x0, b.left); x1 = Math.max(x1, b.right); y0 = Math.min(y0, b.top); y1 = Math.max(y1, b.bottom);
      }
    }
    var s0 = Math.max(6, Math.round(size * .3));   // крупный пиксель, CSS px
    var X = Math.floor(x0 - lr.left - s0), Y = Math.floor(y0 - lr.top - s0);
    var W = Math.ceil(x1 - x0) + 2 * s0, H = Math.ceil(y1 - y0) + 2 * s0;
    var dpr = Math.min(window.devicePixelRatio || 1, 3), cw = Math.round(W * dpr), ch = Math.round(H * dpr), k1 = cw / W;
    // маска: тот же текст тем же шрифтом в скрытом canvas, в пикселях экрана — она же и чёткий финальный кадр
    var mask = document.createElement('canvas');
    mask.width = cw; mask.height = ch;
    var mc = mask.getContext('2d'), color = getComputedStyle(logo).color;
    mc.setTransform(k1, 0, 0, k1, -X * k1, -Y * k1);
    mc.fillStyle = color; mc.textBaseline = 'alphabetic';
    glyphs.forEach(function (g) { mc.font = g.font; mc.fillText(g.ch, g.x, g.y); });
    var alpha = mc.getImageData(0, 0, cw, ch).data;   // свой canvas без картинок — работает и на file://

    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    cv.className = 'intro__px';
    cv.width = cw; cv.height = ch;
    cv.style.cssText = 'left:' + X + 'px;top:' + Y + 'px;width:' + W + 'px;height:' + H + 'px';
    ctx.fillStyle = color;
    logo.appendChild(cv);
    logo.classList.add('is-px');

    // сетка s×s CSS px: доля закрашенных точек маски в каждой клетке (0…1)
    function grid(s) {
      var d = s * k1, bw = Math.ceil(cw / d), bh = Math.ceil(ch / d), sum = new Float32Array(bw * bh), col = new Int32Array(cw), x, y;
      for (x = 0; x < cw; x++) col[x] = x / d | 0;
      for (y = 0; y < ch; y++) {
        var row = (y / d | 0) * bw, i = y * cw * 4 + 3;
        for (x = 0; x < cw; x++, i += 4) if (alpha[i]) sum[row + col[x]] += alpha[i];
      }
      var cells = [];
      for (var j = 0; j < sum.length; j++) {
        var c = sum[j] / (d * d * 255);
        if (c > .02) cells.push({ x: Math.round((j % bw) * d), y: Math.round((j / bw | 0) * d), a: Math.min(1, c * 1.3) });
      }
      return { cells: cells, d: d, gap: s >= 8 ? Math.round(k1) : 0 };   // у крупных — щель 1 px: видно, что это пиксели
    }
    function cell(g, c) {
      ctx.globalAlpha = c.a;
      ctx.fillRect(c.x, c.y, Math.round(c.x + g.d) - c.x - g.gap, Math.round(c.y + g.d) - c.y - g.gap);
    }
    function draw(g) { ctx.clearRect(0, 0, cw, ch); g.cells.forEach(function (c) { cell(g, c); }); ctx.globalAlpha = 1; }

    var sizes = [], last = 0;
    INTRO_LEVELS.forEach(function (f) { var s = Math.max(2, Math.round(s0 * f)); if (s !== last) sizes.push(last = s); });
    var first = grid(sizes[0]), order = first.cells.slice();
    for (var i = order.length - 1; i > 0; i--) { var r = Math.random() * (i + 1) | 0, t = order[i]; order[i] = order[r]; order[r] = t; }
    var t0 = performance.now(), shown = 0, step = -1, done = false;
    function finish() {
      if (done) return;
      done = true;
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(mask, 0, 0);
    }
    function frame(now) {
      if (done) return;
      var t = now - t0;
      if (t < INTRO_POP[1]) {   // крупные пиксели вспыхивают вразброс, к концу всё гуще (ease-in)
        var p = Math.max(0, (t - INTRO_POP[0]) / (INTRO_POP[1] - INTRO_POP[0])), n = Math.round(order.length * p * p);
        for (; shown < n; shown++) cell(first, order[shown]);
      } else {
        var lv = Math.floor((t - INTRO_POP[1]) / INTRO_STEP);   // 0 — все крупные, дальше мельче; за последним шагом — чёткий текст
        if (lv > step) {
          step = lv;
          if (step >= sizes.length) { finish(); return; }
          draw(step ? grid(sizes[step]) : first);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return finish;
  }

  var introDone = !motion, introWait = [];
  function afterIntro(fn) { if (introDone) fn(); else introWait.push(fn); }
  function initIntro() {
    var el = document.getElementById('intro');
    if (!el || !motion) { introDone = true; return; }
    var started = false, finish = null;
    function run() {
      if (started) return;
      started = true;
      // пиксели — только когда шрифт уже есть (иначе маска была бы другим шрифтом); нет — обычный текст с проявлением
      var fontOk = !document.fonts || !document.fonts.check || (document.fonts.check('800 1em Unbounded') && document.fonts.check('300 1em Unbounded'));
      if (fontOk) try { finish = pixelIntro(el.querySelector('.intro__logo')); } catch (e) { finish = null; }
      el.classList.add('is-run');
      setTimeout(function () {   // как у референса: страница оживает, пока шторка уезжает (шторка с 2,4 с — здесь 2,85 с)
        el.classList.add('is-done');   // нажатия снова доходят до страницы
        if (finish) finish();
        introDone = true;
        introWait.splice(0).forEach(function (fn) { fn(); });
      }, 2850);
      setTimeout(function () { el.hidden = true; }, 3450);   // шторка ушла (2,4 + 1 с) — убираем слой
    }
    // запуск, когда загрузился шрифт надписи (он в preload — обычно сразу); не успел — не держим чёрный экран
    if (document.fonts && document.fonts.load) document.fonts.load('800 1em Unbounded').then(run, run);
    setTimeout(run, 700);
  }

  /* ---------- логотип GRANIT вверху слева: буквы поднимаются после заставки, когда загрузился широкий шрифт ---------- */
  function initHero() {
    var giant = $('.mark');
    var done = false;
    function go() { if (done) return; done = true; giant.classList.add('is-ready'); }
    afterIntro(function () {
      if (document.fonts && document.fonts.load) document.fonts.load('900 1em Unbounded').then(go, go);
      else go();
      setTimeout(go, 900);   // шрифт долго грузится — показываем слово без ожидания
    });
  }

  /* ---------- 3D-монета на главном экране (assets/js/coin.js) ---------- */
  // Пока текстуры грузятся, без WebGL и на file:// (WebGL там картинки не читает) виден кадр-картинка той же композиции.
  // Под меню и в фоновой вкладке не крутится; на ПК слегка наклоняется за мышью.
  function initCoin() {
    var canvas = document.getElementById('coin');
    if (!canvas || !window.CoinGL || location.protocol === 'file:') return;
    if (navigator.connection && navigator.connection.saveData) return;   // режим экономии трафика — ~1 МБ текстур не качаем
    var dir = 'assets/img/coin/';
    var touch = matchMedia('(pointer: coarse)').matches;
    coin = window.CoinGL(canvas, {
      maps: { gx: dir + 'gx.jpg?v=1', gy: dir + 'gy.jpg?v=1', alb: dir + 'alb.jpg?v=1' },
      place: window.coinPlace, spin: motion, opaque: true, fast: true,
      dpr: touch ? 1.5 : 2,   // на телефоне холст на весь экран в 3× — лишний нагрев
      onReady: function () { root.classList.add('coin-live'); },
    });
    if (!coin) return;
    canvas.addEventListener('webglcontextlost', function () { root.classList.remove('coin-live'); });   // видеокарта сбросилась — снова кадр
    document.addEventListener('visibilitychange', syncCoin);
    syncCoin();
    if (motion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      addEventListener('mousemove', function (e) {
        coin.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
      }, { passive: true });
    }
  }
  function syncCoin() { if (coin) coin.setPaused(current !== '' || document.hidden); }

  /* ---------- главный экран: заголовок «печатается», потом по нему бегает «выделение» ----------
     Как печатная машинка из ролика владельца: мигает тонкий курсор, буквы h1 и строки с ценой появляются по одной.
     Потом бесконечный цикл: белое выделение (как ::selection) идёт по буквам от «Сайты» до «бизнеса», держится,
     снимается обратно, пауза. Тайминги — от дизайнера; основа — от критика:
     · текст не режется на буквы (переносы, кернинг, поисковик и скринридер видят обычный заголовок) — CSS Custom
       Highlight API: ненапечатанное красит ::highlight(type-hide) прозрачным, выделение — ::highlight(type-sel);
     · счёт по времени в одном rAF (зависли — скачок, а не замедление), пауза в меню, разделах и фоновой вкладке;
     · нет Highlight (старый браузер) или без анимаций — текст сразу целиком, ничего не происходит. */
  var TYPE_WAIT = 1150, TYPE_TAIL = 1600;   // курсор мигает до печати; после печати — и исчезает
  var SEL = [1300, 1500, 900, 3000];        // выделение: вперёд / держим / назад / пауза до следующего круга
  function initType() {
    var h1 = $('.stage__title'), offer = $('#offer'), copy = $('.stage__copy');
    if (!motion || !h1 || !copy || !window.Highlight || !window.CSS || !CSS.highlights) return;
    var nodes = [h1.firstChild];
    if (offer && !offer.hidden) nodes.push(offer.firstChild);
    for (var q = 0; q < nodes.length; q++) if (!nodes[q] || nodes[q].nodeType !== 3 || nodes[q].nextSibling) return;

    // расписание: когда появляется каждый знак. h1 — 48–72 мс на букву, после запятой +240, новое слово +35,
    // заглавная «T» +60 (Shift); строка с ценой — вдвое быстрее, перед ней 300 мс. Пробел — вместе с предыдущей буквой
    var chars = [], at = 0;
    nodes.forEach(function (node, w) {
      var s = node.data;
      for (var i = 0; i < s.length; i++) {
        var c = s.charAt(i), prev = s.charAt(i - 1);
        if (!/\s/.test(c)) {
          if (w) at += (i ? 0 : 300) + 25 + Math.random() * 10;
          else at += 48 + Math.random() * 24 + (prev === ',' ? 240 : /\s/.test(prev) ? 35 : 0) + (c === 'T' ? 60 : 0);
        }
        chars.push({ node: node, i: i, at: at, space: /\s/.test(c) });
      }
    });

    var caret = document.createElement('i');
    caret.className = 'caret is-off';
    caret.setAttribute('aria-hidden', 'true');
    copy.appendChild(caret);
    if (offer && nodes[1]) offer.classList.add('is-wait');   // квадратик-маркер цены — вместе с первой её буквой

    var hide = nodes.map(function (node) { var r = new Range(); r.selectNodeContents(node); return r; });
    var sel = new Range();
    sel.setStart(nodes[0], 0); sel.setEnd(nodes[0], 0);
    // Safari/WebKit (iPhone) после смены подсветки перерисовывает только новые участки — старые оставались как были
    // (полупрозрачная буква в конце печати, «залипший» белый квадрат на «С» после снятия выделения). Поэтому после каждой
    // смены цвет текста незаметно меняется на 1 из 255 (#dedcd7 ↔ #dedcd8) — браузер перерисовывает строку целиком
    var flip = false;
    function repaint() {
      flip = !flip;
      h1.style.color = flip ? '#dedcd8' : '';
      if (offer) offer.style.color = flip ? '#dedcd8' : '';
    }
    function paintHide() {
      var hl = new Highlight();
      hide.forEach(function (r) { if (!r.collapsed) hl.add(r); });
      CSS.highlights.set('type-hide', hl);
      repaint();
    }
    paintHide();   // сразу: под заставкой текст уже скрыт, без вспышки полного текста

    var n = 0, k = -1, t = 0, last = 0, raf = 0, running = false, started = false, phase = 'wait', phaseAt = 0;
    function rectOf(ch) {
      var r = new Range();
      r.setStart(ch.node, ch.i); r.setEnd(ch.node, ch.i + 1);
      var rects = r.getClientRects();
      return rects[rects.length - 1];
    }
    function placeCaret() {   // после последней напечатанной буквы (пробелы пропускаем), до первой — перед текстом
      var j = n - 1;
      while (j >= 0 && chars[j].space) j--;
      var ch = chars[Math.max(j, 0)], rc = rectOf(ch);
      if (!rc && ch.node !== nodes[0]) {   // строка с ценой скрыта (низкий экран) — курсор остаётся в конце заголовка
        for (j = chars.length - 1; j >= 0 && (chars[j].node !== nodes[0] || chars[j].space); j--);
        ch = chars[j]; rc = rectOf(ch);
      }
      if (started && phase !== 'sel') caret.classList.toggle('is-off', !rc);
      if (!rc) return;
      var box = copy.getBoundingClientRect(), fs = parseFloat(getComputedStyle(ch.node.parentNode).fontSize);
      caret.style.height = fs + 'px';
      caret.style.transform = 'translate(' + ((j < 0 ? rc.left : rc.right) - box.left + fs * .04).toFixed(1) + 'px,' + (rc.top - box.top + (rc.height - fs) / 2).toFixed(1) + 'px)';
    }
    function setTyped(m) {
      n = m;
      nodes.forEach(function (node, w) {
        var end = 0;
        for (var z = 0; z < n; z++) if (chars[z].node === node) end = chars[z].i + 1;
        hide[w].setStart(node, end);
        if (w && end && offer) offer.classList.remove('is-wait');
      });
      paintHide();
      placeCaret();
    }
    function setSel(m) {   // выделены первые m знаков h1
      if (m === k) return;
      k = m;
      if (!m) CSS.highlights.delete('type-sel');
      else {
        sel.setEnd(nodes[0], m);
        CSS.highlights.set('type-sel', new Highlight(sel));
      }
      repaint();
    }
    function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }   // разгон и торможение, как рукой мышью
    function userSelecting() { var s = window.getSelection && getSelection(); return !!(s && !s.isCollapsed && copy.contains(s.anchorNode)); }

    function step() {
      var len = nodes[0].length;
      if (phase === 'wait') {
        if (t >= TYPE_WAIT) { phase = 'type'; phaseAt = t; caret.classList.add('is-solid'); }
      } else if (phase === 'type') {
        var m = n;
        while (m < chars.length && chars[m].at <= t - phaseAt) m++;
        if (m !== n) setTyped(m);
        if (n >= chars.length) { phase = 'tail'; phaseAt = t; caret.classList.remove('is-solid'); }
      } else if (phase === 'tail') {
        if (t - phaseAt >= TYPE_TAIL) { phase = 'sel'; phaseAt = t; caret.classList.add('is-off'); }
      } else {
        var c = (t - phaseAt) % (SEL[0] + SEL[1] + SEL[2] + SEL[3]), m2 = 0;
        if (c < SEL[0]) m2 = Math.round(ease(c / SEL[0]) * len);
        else if (c < SEL[0] + SEL[1]) m2 = len;
        else if (c < SEL[0] + SEL[1] + SEL[2]) m2 = Math.round((1 - ease((c - SEL[0] - SEL[1]) / SEL[2])) * len);
        setSel(userSelecting() ? 0 : m2);   // человек сам выделил текст — не мешаем
      }
    }
    function fail() {   // любая ошибка по ходу — анимации нет, текст и маркер цены видны целиком
      running = false; cancelAnimationFrame(raf); type = null;
      CSS.highlights.delete('type-hide'); CSS.highlights.delete('type-sel');
      h1.style.color = ''; if (offer) offer.style.color = '';
      if (caret.parentNode) caret.parentNode.removeChild(caret);
      if (offer) offer.classList.remove('is-wait');
    }
    function frame(now) {
      raf = 0;
      if (!running) return;
      t += Math.min(100, now - (last || now));   // долгий кадр (подвисание) не даёт пачку букв
      last = now;
      try { step(); } catch (e) { fail(); return; }
      raf = requestAnimationFrame(frame);
    }
    function sync() {
      var go = started && current === '' && !document.hidden;
      if (go === running) return;
      running = go;
      if (go) { last = 0; raf = requestAnimationFrame(frame); return; }
      cancelAnimationFrame(raf); raf = 0;
      if (phase === 'sel') {   // ушли посреди выделения — снимаем; вернулись — 1,2 с чистого текста и круг заново
        setSel(0);
        phaseAt = t - (SEL[0] + SEL[1] + SEL[2] + SEL[3] - 1200);
      }
    }
    document.addEventListener('visibilitychange', sync);
    var resizeRaf = 0;
    addEventListener('resize', function () {   // раз за кадр: на телефоне resize идёт при каждом сворачивании адресной строки
      if (phase === 'sel' || resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () { resizeRaf = 0; try { placeCaret(); } catch (e) { fail(); } });
    });
    placeCaret();
    type = {
      sync: function () { try { sync(); } catch (e) { fail(); } },
      start: function () {   // после заставки и ещё 0,4 с: шторка открывает низ экрана, где текст, последним
        try {
          started = true;
          caret.classList.remove('is-off');
          placeCaret();
          sync();
        } catch (e) { fail(); }
      },
    };
  }

  renderOffer();
  renderContacts();
  renderServices();
  renderPricing();
  renderWorks();
  initToggles();
  initArc();
  try { initType(); } catch (e) {   // сбой — текст и маркер цены просто видны целиком
    type = null;
    if (window.CSS && CSS.highlights) CSS.highlights.clear();
    $$('.caret').forEach(function (c) { c.parentNode.removeChild(c); });
    if ($('#offer')) $('#offer').classList.remove('is-wait');
  }
  initRouter();
  initHaptics();
  initIntro();
  initHero();
  // монета — после заставки и первого кадра: слияние карт 2048² занимает главный поток, заставка и логотип пусть идут без рывков
  // (пока грузится — виден кадр-картинка той же монеты)
  afterIntro(function () {
    if (window.requestIdleCallback) requestIdleCallback(initCoin, { timeout: 1500 }); else setTimeout(initCoin, 300);
    if (type) setTimeout(type.start, 400);
  });
  window.__granit = true;   // страховка в <head>: скрипт отработал, экран-приложение можно оставить
})();
