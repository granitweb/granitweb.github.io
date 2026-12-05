/* GRANIT — поведение страницы. Данные берутся из data/content.js (window.GRANIT), разметка карточек — из <template> в index.html.
   Здесь ничего менять не нужно, чтобы поменять услуги, цены или работы. */
(function () {
  'use strict';

  var data = window.GRANIT || {};
  var contacts = data.contacts || {};
  var root = document.documentElement;
  var motion = root.classList.contains('motion');

  /* ---------- помощники ---------- */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // предлоги и союзы не остаются в конце строки
  function glue(s) { return String(s || '').replace(/(^|\s)(в|и|с|к|о|у|а|на|по|под|от|до|для|без|из|за|не)\s/gi, '$1$2 '); }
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
  function money(n) { return fmt.format(n).replace(/\s/g, ' ') + ' ₽'; }
  // скидка на пакеты: действует по последний день включительно, день считаем по Москве
  var discount = (function () {
    var d = Number(pricing.discount) || 0;
    if (d <= 0 || d >= 100) return 0;
    if (!pricing.discountUntil) return d;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pricing.discountUntil)) return 0;   // дата не в виде 'ГГГГ-ММ-ДД' — скидку не показываем, чтобы не висела вечно
    var today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    return today <= pricing.discountUntil ? d : 0;
  })();
  function priceText(n) { return Number(n) > 0 ? 'от ' + money(Number(n)) : 'по запросу'; }
  var until = discount && pricing.discountUntil
    ? new Date(pricing.discountUntil + 'T00:00:00Z').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(' ', ' ')
    : '';
  function findItem(name) {
    var found = null;
    (pricing.list || []).forEach(function (g) { (g.items || []).forEach(function (it) { if (!found && it.name === name) found = it; }); });
    return found;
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

  /* ---------- услуги ---------- */
  function renderServices() {
    var list = $('#services-list');
    var services = data.services || [];
    if (!services.length) {   // услуг нет — раздела, бегущей строки и пунктов меню тоже нет
      $('#services').hidden = true;
      $('.ticker').hidden = true;
      $$('a[href="#services"]').forEach(function (a) { a.hidden = true; });
      return;
    }
    services.forEach(function (s, i) {
      var el = fromTemplate('tpl-service');
      $('.service__n', el).textContent = pad(i + 1);
      setText($('.service__title', el), s.title);
      setText($('.service__text', el), s.text);
      var inc = s.includes || [];
      if (inc.length) {
        inc.forEach(function (item) {
          var li = document.createElement('li');
          li.textContent = glue(item);
          $('ul', el).appendChild(li);
        });
      } else $('.service__inc', el).hidden = true;
      var item = s.priceFrom && findItem(s.priceFrom);   // цена «от» берётся из прайса — одно число в одном месте
      setText($('.service__price', el), item ? priceText(item.price) : s.price || 'Стоимость обсуждается');
      $('.service__toggle .sr', el).textContent = 'Подробнее' + (s.title ? ': ' + s.title : '');
      setText($('.service__note', el), s.priceNote);
      var btn = $('.service__btn', el);
      btn.textContent = s.button || 'Обсудить';
      btn.setAttribute('aria-label', (s.button || 'Обсудить') + (s.title ? ': ' + s.title : ''));
      link(btn, s.link || contacts.telegram || '#contact');
      list.appendChild(el);
    });
    // бегущая строка — те же названия; дважды подряд, чтобы лента замыкалась без шва
    var words = services.map(function (s) { return '<span>' + escapeHtml(s.title) + '</span><i></i>'; }).join('');
    $('#ticker').innerHTML = '<div>' + words + words + '</div><div>' + words + words + '</div>';
  }

  /* ---------- цены: пакеты и прайс ---------- */
  function renderPricing() {
    var plans = pricing.plans || [];
    var groups = pricing.list || [];
    if (!plans.length && !groups.length) {   // цен нет — раздела и пунктов меню тоже нет
      $('#pricing').hidden = true;
      $$('a[href="#pricing"]').forEach(function (a) { a.hidden = true; });
      return;
    }
    setText($('#pricing-note'), pricing.note);
    var box = $('#plans');
    plans.forEach(function (p) {
      var el = fromTemplate('tpl-plan');
      if (p.popular) { el.classList.add('is-main'); $('.plan__badge', el).hidden = false; }
      setText($('.plan__name', el), p.name);
      setText($('.plan__for', el), p.for);
      var full = Number(p.price) || 0;
      var price = discount ? Math.round(full * (100 - discount) / 100) : full;
      if (full) $('.plan__price b', el).textContent = money(price);
      else $('.plan__price', el).textContent = 'Цена по запросу';
      // скидка — спокойной строкой, без зачёркнутой цены
      setText($('.plan__deal', el), discount && full ? '−' + discount + '%' + (until ? ' до ' + until : '') + ' · без скидки от ' + money(full) : '');
      setText($('.plan__days', el), p.days);
      var list = $('.plan__list', el);
      (p.features || []).forEach(function (f) {
        var li = document.createElement('li');
        li.textContent = glue(f);
        list.appendChild(li);
      });
      var more = $('.plan__more', el);
      more.dataset.name = p.name || '';
      more.setAttribute('aria-label', 'Показать всё: ' + (p.name || ''));
      if ((p.features || []).length <= 3) more.hidden = true;
      var btn = $('.plan__btn', el);
      btn.textContent = p.button || 'Обсудить';
      btn.classList.add(p.popular ? 'btn--red' : 'btn--ink');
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

  /* ---------- раскрывашки (только телефон: на ПК кнопки скрыты стилями и всё видно сразу) ---------- */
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

  /* ---------- портфолио ---------- */
  function renderWorks() {
    var list = $('#work-list');
    var works = data.portfolio || [];
    setText($('#work-note'), data.portfolioNote);
    if (!works.length) {   // работ нет — раздела и пунктов меню тоже нет
      $('#work').hidden = true;
      $$('a[href="#work"]').forEach(function (a) { a.hidden = true; });
      return;
    }
    works.forEach(function (w, i) {
      var el = fromTemplate('tpl-work');
      el.style.setProperty('--i', i);
      var img = $('img', el);
      if (w.image) { img.src = w.image; img.alt = w.title || ''; } else $('.work__media', el).hidden = true;
      setText($('.work__type', el), w.type);
      setText($('.work__title', el), w.title);
      setText($('.work__text', el), w.text);
      var tags = w.tags || [];
      tags.forEach(function (t) {
        var li = document.createElement('li');
        li.textContent = t;
        $('.work__tags', el).appendChild(li);
      });
      if (!tags.length) $('.work__tags', el).hidden = true;
      var a = $('.work__link', el);
      if (w.link) { a.textContent = (w.linkLabel || 'Открыть') + ' ↗'; link(a, w.link); } else a.hidden = true;
      list.appendChild(el);
    });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  /* ---------- шапка: меню на телефоне, тень после прокрутки ---------- */
  function initBar() {
    var bar = $('#bar');
    var burger = $('#burger');
    function close() { root.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); }
    burger.addEventListener('click', function () {
      var open = !root.classList.contains('menu-open');
      root.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', String(open));
    });
    $$('#nav a').forEach(function (a) { a.addEventListener('click', close); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    // окно расширили до ПК при открытом меню — снимаем блокировку прокрутки
    var wide = matchMedia('(min-width: 900px)');
    var onWide = function () { if (wide.matches) close(); };
    if (wide.addEventListener) wide.addEventListener('change', onWide); else wide.addListener(onWide);
    var on = false;
    function onScroll() {
      var now = scrollY > 8;
      if (now !== on) { on = now; bar.classList.toggle('is-scrolled', on); }
    }
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- появление при прокрутке ---------- */
  function initReveal() {
    var items = $$('[data-reveal]');
    // телефон: работы — горизонтальная лента, карточки за краем экрана наблюдатель не «увидит» до свайпа — показываем сразу
    if (matchMedia('(max-width: 899px)').matches) {
      items = items.filter(function (el) {
        if (!el.classList.contains('work')) return true;
        el.classList.add('is-in');
        return false;
      });
    }
    if (!motion || !('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () { items.forEach(function (el) { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('is-in'); }); }, 2500);   // страховка
  }

  /* ---------- манифест: слова «проявляются» по мере прокрутки ---------- */
  function initManifest() {
    var p = $('#manifest');
    if (!p) return;
    // каждое слово — в span; <em> остаются красными
    (function wrap(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 1) { wrap(n); return; }
        if (n.nodeType !== 3 || !n.textContent.trim()) return;
        var frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var s = document.createElement('span');
          s.className = 'w';
          s.textContent = part;
          frag.appendChild(s);
        });
        n.parentNode.replaceChild(frag, n);
      });
    })(p);
    var words = $$('.w', p);
    if (!motion) { p.classList.add('is-done'); return; }
    var last = -1;
    function paint() {
      if (!p.offsetParent) return;   // на телефоне манифест скрыт
      var r = p.getBoundingClientRect();
      // 0, когда верх абзаца у низа экрана; 1, когда низ абзаца на середине экрана
      var k = (innerHeight - r.top) / (innerHeight * .5 + r.height);
      var n = Math.max(0, Math.min(words.length, Math.round(k * words.length)));
      if (n === last) return;
      last = n;
      words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
    }
    var frame = 0;
    addEventListener('scroll', function () { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); }, { passive: true });
    addEventListener('resize', paint);
    paint();
  }

  /* ---------- первый экран: буквы GRANIT поднимаются, когда загрузился широкий шрифт ---------- */
  function initHero() {
    var giant = $('.giant');
    var done = false;
    function go() { if (done) return; done = true; giant.classList.add('is-ready'); }
    if (document.fonts && document.fonts.load) document.fonts.load('900 1em Unbounded').then(go, go);
    else go();
    setTimeout(go, 900);   // шрифт долго грузится — показываем слово без ожидания
  }

  renderContacts();
  renderServices();
  renderPricing();
  renderWorks();
  initToggles();
  initBar();
  initHero();
  initManifest();
  initReveal();
})();
