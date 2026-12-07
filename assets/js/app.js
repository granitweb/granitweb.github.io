/* GRANIT — поведение страницы. Данные — data/content.js (window.GRANIT), разметка карточек — <template> в index.html.
   Экран без прокрутки; вся информация — в слое START. Что показано, решает html[data-view] по адресу (#menu, #pricing…). */
(function () {
  'use strict';

  var data = window.GRANIT || {};
  var contacts = data.contacts || {};
  var root = document.documentElement;
  var motion = root.classList.contains('motion');   // анимации: без них дуга переключается мгновенно, диск не вращается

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

  /* ---------- меню-дуга (как primal-instinct /releases): диск слева, строки по окружности, превью активной ----------
     Строки — из content.js: услуги, пакеты, прайс, работы, процесс, контакты. В DOM — обычный список ссылок в постоянном
     порядке; крутится только картинка (transform). pos — дробная позиция, target — целая; пустой раздел — строки нет. */
  var arc = null;
  var coin = null;   // 3D-монета на главном экране (initCoin)
  var pending = null;   // «Подробнее» на конкретный пункт: {view, key} — применяет route() после открытия раздела
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; }

  function arcItems() {
    var items = [];
    (data.services || []).forEach(function (s, i) {
      var it = s.priceFrom && findItem(s.priceFrom);
      items.push({ label: s.short || s.title, kind: 'Услуга', view: 'services', key: i, big: pad(i + 1), sub: it ? priceText(it.price) : s.price || '' });
    });
    (pricing.plans || []).forEach(function (p, i) {
      items.push({ label: p.name, kind: 'Пакет', view: 'pricing', key: 'plan' + i, wide: p.name, sub: Number(p.price) > 0 ? priceText(planPrice(p)) : 'по запросу' });
    });
    var count = (pricing.list || []).reduce(function (n, g) { return n + (g.items || []).length; }, 0);
    if (count) items.push({ label: 'Прайс', kind: count + ' ' + plural(count, 'позиция', 'позиции', 'позиций'), view: 'pricing', key: 'list', big: String(count), sub: plural(count, 'позиция', 'позиции', 'позиций') });
    (data.portfolio || []).forEach(function (w, i) {
      items.push({ label: w.short || w.title, kind: w.type || 'Работа', view: 'work', key: i, image: w.image, sub: w.type || '' });
    });
    var steps = $$('#process .step').length;
    if (steps) items.push({ label: 'Как работаем', kind: steps + ' ' + plural(steps, 'шаг', 'шага', 'шагов'), view: 'process', big: pad(steps), sub: plural(steps, 'шаг', 'шага', 'шагов') });
    var tg = (/t\.me\/([^/?#]+)/.exec(contacts.telegram || '') || [])[1];
    if (contacts.telegram) items.push({ label: 'Написать', kind: 'Telegram', view: 'contact', big: tg ? '@' + tg : 'Telegram', sub: 'Telegram' });
    return items.filter(function (it) { var el = document.getElementById(it.view); return el && !el.hidden; });
  }

  function initArc() {
    var items = arcItems();
    var box = $('#arc');
    if (items.length < 3) return;   // дуга из пары строк смысла не имеет — остаётся простой список
    var list = $('#arc-list'), disk = $('#arc-disk');
    var N = items.length;
    var BASE = Math.max(10, 120 / (N - 1));   // видно ±60°: строк на дуге меньше, чем в списке — без повторов при зацикливании
    var STEP = BASE * Math.PI / 180;          // в measure ужимается, если видимая часть дуги короче
    var links = items.map(function (it, i) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + it.view;
      a.dataset.i = i;
      a.innerHTML = '<span class="arc__name"></span><i aria-hidden="true"></i><span class="arc__kind"></span>';
      a.firstChild.textContent = it.label;
      a.lastChild.textContent = it.kind;
      a.style.setProperty('--n', (it.label + it.kind).length + 3);
      li.appendChild(a);
      list.appendChild(li);
      return a;
    });
    box.hidden = false;
    root.classList.add('has-arc');

    var pos = 0, target = 0, raf = 0, active = -1, silent = false, drag = null, dragged = false, wheelAcc = 0, wheelIdle = 0, wheelLast = 0;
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
        var on = Math.abs(d) < .5;
        var li = links[i].parentNode;
        li.style.transform = 'translate3d(' + (g.ax + g.R * Math.cos(th)).toFixed(1) + 'px,' + (g.cy + g.R * Math.sin(th)).toFixed(1) + 'px,0) translateY(-50%)';
        li.style.opacity = ((on ? 1 : .5) * fade).toFixed(3);
        // за краем дуги — прозрачная и не ловит тапы, но остаётся для Tab и скринридера (фокус на ней поворачивает дугу)
        li.style.pointerEvents = fade < .03 ? 'none' : '';
      }
      if (motion) disk.style.transform = 'rotate(' + (pos * STEP * 180 / Math.PI).toFixed(2) + 'deg)';
      var now = wrap(Math.round(pos));
      if (now !== active) setActive(now);
    }
    function setActive(i) {
      var hadFocus = active >= 0 && document.activeElement === links[active];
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
    function rotateTo(i) {   // кратчайший путь по кругу
      var d = wrap(i - Math.round(target));
      if (d > N / 2) d -= N;
      moveTo(Math.round(target) + d);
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
      moveTo(Math.round(target) + (wheelAcc > 0 ? 1 : -1));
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
      paint();
    });
    function endDrag(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        dragged = true;   // гасит клик, который браузер пришлёт сразу после драга
        setTimeout(function () { dragged = false; });
        moveTo(Math.round(pos));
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
      if (k) i = wrap(Math.round(target) + k);   // от цели, а не от отстающей активной: зажатая клавиша не дублирует шаги
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = N - 1;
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
          if (items[i].view === v) { silent = true; links[i].focus({ preventScroll: true }); silent = false; return; }
        }
        this.focusActive();
      },
      // общий перехватчик ссылок спрашивает: это клик по дуге? true — уже обработали (поворот), дальше не идти
      handleClick: function (a, e) {
        if (dragged && e.detail !== 0) { dragged = false; return true; }   // это был драг, а не тап
        if (!a.closest('#arc-list')) return false;
        var i = +a.dataset.i;
        if (i !== active && e.detail !== 0) { rotateTo(i); return true; }   // мышь/палец по неактивной — повернуть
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

  /* ---------- логотип GRANIT вверху слева: буквы поднимаются, когда загрузился широкий шрифт ---------- */
  function initHero() {
    var giant = $('.mark');
    var done = false;
    function go() { if (done) return; done = true; giant.classList.add('is-ready'); }
    if (document.fonts && document.fonts.load) document.fonts.load('900 1em Unbounded').then(go, go);
    else go();
    setTimeout(go, 900);   // шрифт долго грузится — показываем слово без ожидания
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

  renderOffer();
  renderContacts();
  renderServices();
  renderPricing();
  renderWorks();
  initToggles();
  initArc();
  initRouter();
  initHero();
  // монета — после первого кадра страницы: слияние карт 2048² занимает главный поток, логотип пусть появится без рывков
  if (window.requestIdleCallback) requestIdleCallback(initCoin, { timeout: 1500 }); else setTimeout(initCoin, 300);
  window.__granit = true;   // страховка в <head>: скрипт отработал, экран-приложение можно оставить
})();
