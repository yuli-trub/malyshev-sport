// Малышев Спорт — меню, появление блоков при скролле, счётчики, форма.

(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- мобильное меню ---------- */
  var burger = document.getElementById('burger');
  var nav = document.getElementById('nav');
  if (burger && nav) {
    burger.addEventListener('click', function () {
      var open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        nav.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- шапка и плавающая кнопка ---------- */
  var header = document.getElementById('header');
  var sticky = document.getElementById('sticky-cta');
  var hero = document.querySelector('.hero');

  function onScroll() {
    var y = window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 10);
    if (sticky && hero) {
      // показываем, когда первый экран уже пролистан
      sticky.classList.toggle('is-shown', y > hero.offsetHeight * 0.6);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- появление блоков ---------- */
  /* Раньше здесь был IntersectionObserver плюс страховка, которая через 2 секунды
     показывала всё подряд. Из-за неё блоки ниже экрана успевали проявиться до того,
     как до них долистают. Прямая проверка положения проще и ведёт себя предсказуемо. */
  window.__revealReady = true;   // предохранитель в index.html проверяет этот флаг
  var revealables = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (reduced) {
    revealables.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var ticking = false;
    var showInView = function () {
      ticking = false;
      var line = window.innerHeight * 0.88;   // появляется, войдя в экран на 12%
      revealables = revealables.filter(function (el) {
        if (el.getBoundingClientRect().top < line) {
          el.classList.add('is-visible');
          return false;
        }
        return true;
      });
      if (!revealables.length) {
        window.removeEventListener('scroll', onReveal);
        window.removeEventListener('resize', onReveal);
      }
    };
    var onReveal = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(showInView);
    };
    window.addEventListener('scroll', onReveal, { passive: true });
    window.addEventListener('resize', onReveal);
    showInView();
  }

  /* ---------- счётчики в фактах ---------- */
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length && !reduced && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countUp(entry.target);
        co.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(counters, function (el) { co.observe(el); });
  }

  function countUp(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    var suffix = el.getAttribute('data-suffix') || '';
    if (isNaN(target)) return;
    var start = null;
    var duration = 900;
    function frame(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- лента кадров слегка едет при прокрутке ---------- */
  var strip = document.getElementById('strip');
  if (strip && !reduced && window.innerWidth > 620) {
    var drift = function () {
      var y = window.pageYOffset;
      var limit = strip.offsetTop + strip.offsetHeight;
      if (y < limit) strip.style.transform = 'translateX(' + (-y * 0.08).toFixed(1) + 'px)';
    };
    window.addEventListener('scroll', drift, { passive: true });
    drift();
  }

  /* ---------- манифест: слова загораются по мере прокрутки ---------- */
  var manifest = document.getElementById('manifest');
  if (manifest) {
    var words = manifest.textContent.trim().split(/\s+/);
    manifest.innerHTML = words.map(function (w) { return '<w>' + w + '</w>'; }).join(' ');
    var items = manifest.querySelectorAll('w');
    if (reduced) {
      Array.prototype.forEach.call(items, function (el) { el.classList.add('on'); });
    } else {
      var light = function () {
        var r = manifest.getBoundingClientRect();
        var vh = window.innerHeight;
        // 0 — блок только показался снизу, 1 — дошёл до верхней трети экрана
        var p = (vh - r.top - vh * 0.22) / (r.height + vh * 0.36);
        p = Math.max(0, Math.min(1, p));
        var n = Math.round(p * items.length);
        for (var i = 0; i < items.length; i++) items[i].classList.toggle('on', i < n);
      };
      window.addEventListener('scroll', light, { passive: true });
      window.addEventListener('resize', light);
      light();
    }
  }

  /* ---------- реплики всплывают, когда блок появился ---------- */
  var asks = document.querySelector('.asks');
  if (asks) {
    if (reduced || !('IntersectionObserver' in window)) {
      asks.classList.add('is-seen');
    } else {
      var ao = new IntersectionObserver(function (e) {
        if (e[0].isIntersecting) { asks.classList.add('is-seen'); ao.disconnect(); }
      }, { threshold: 0.25 });
      ao.observe(asks);
    }
  }

  var cookieEl = document.getElementById('cookie');
  var metrikaGoal = Number(cookieEl && cookieEl.getAttribute('data-metrika')) || 0;

  /* ---------- плашка о cookie и Метрика ---------- */
  /* Счётчик не загружается, пока человек не согласился. Номер счётчика лежит
     в data-metrika у плашки: пусто — ни плашки, ни аналитики. */
  var cookieBox = document.getElementById('cookie');
  if (cookieBox) {
    var metrikaId = (cookieBox.getAttribute('data-metrika') || '').trim();
    var KEY = 'ms-cookie';

    var remembered = null;
    try { remembered = localStorage.getItem(KEY); } catch (e) { /* приватный режим */ }

    var loadMetrika = function () {
      if (!metrikaId || window.ym) return;
      (function (m, e, t, r, i, k, a) {
        m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
        m[i].l = 1 * new Date();
        k = e.createElement(t); a = e.getElementsByTagName(t)[0];
        k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
      })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + metrikaId, 'ym');
      /* вебвизор выключен намеренно: в форме родители пишут о ребёнке,
         записывать это нельзя. Включать только вместе с маскированием полей. */
      window.ym(Number(metrikaId), 'init', {
        clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false
      });
    };

    var decide = function (yes) {
      try { localStorage.setItem(KEY, yes ? 'yes' : 'no'); } catch (e) {}
      cookieBox.hidden = true;
      if (yes) loadMetrika();
    };

    if (!metrikaId) {
      cookieBox.hidden = true;            // аналитики нет — спрашивать не о чем
    } else if (remembered === 'yes') {
      loadMetrika();
    } else if (remembered !== 'no') {
      cookieBox.hidden = false;
    }

    cookieBox.addEventListener('click', function (e) {
      var choice = e.target.getAttribute && e.target.getAttribute('data-cookie');
      if (choice) decide(choice === 'yes');
    });
  }

  /* ---------- форма ---------- */
  var tsField = document.getElementById('form-ts');
  if (tsField) tsField.value = Date.now();   // когда форму увидели: бот отправляет мгновенно

  var form = document.getElementById('lead-form');
  var status = document.getElementById('form-status');
  if (!form) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.name.value.trim() || !form.phone.value.trim()) {
      say('Заполните, пожалуйста, имя и телефон.', true);
      return;
    }
    if (!form.agree.checked) {
      say('Без согласия на обработку данных я не могу принять заявку.', true);
      return;
    }
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    say('Отправляю…', false);

    fetch(form.action, { method: 'POST', body: new FormData(form) })
      .then(function (r) { return r.json().catch(function () { return { ok: r.ok }; }); })
      .then(function (data) {
        if (data && data.ok) {
          /* цель «lead» в Метрике: сработает, только если человек согласился на счётчик */
          if (window.ym && metrikaGoal) window.ym(metrikaGoal, 'reachGoal', 'lead');
          form.reset();
          say('Спасибо! Я получил заявку и отвечу в течение дня.', false);
        } else {
          say('Не получилось отправить. Позвоните или напишите в Telegram — так точно дойдёт.', true);
        }
      })
      .catch(function () {
        say('Не получилось отправить. Позвоните или напишите в Telegram — так точно дойдёт.', true);
      })
      .finally(function () { btn.disabled = false; });
  });

  function say(text, isError) {
    status.textContent = text;
    status.style.color = isError ? '#ffd3d3' : '#c9f0ea';
  }
})();
