/* Slowlight — scroll choreography
   One rAF loop drives every scroll-linked move; entrances are CSS, fired once.
   Transforms and opacity only. Measurements are cached so no frame reads layout. */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  var bar = document.getElementById('progress');

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- split a heading into masked words ---------- */
  function split(el) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    var words = label.split(' ');
    var made = [];
    el.setAttribute('aria-label', label);
    el.textContent = '';
    for (var i = 0; i < words.length; i++) {
      var outer = document.createElement('span');
      outer.className = 'w';
      outer.setAttribute('aria-hidden', 'true');
      var inner = document.createElement('span');
      inner.textContent = words[i];
      inner.style.setProperty('--wi', i);
      outer.appendChild(inner);
      el.appendChild(outer);
      el.appendChild(document.createTextNode(' '));
      made.push(outer);
    }
    return made;
  }

  var quoteWords = [];
  var quoteEl = document.querySelector('[data-scrub]');

  if (!reduce) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-split]'), split);
    if (quoteEl) quoteWords = split(quoteEl);
  }

  /* ---------- entrances (once) ---------- */
  var revealables = document.querySelectorAll('.reveal,.fig--wipe,[data-split]');

  if (!('IntersectionObserver' in window) || reduce) {
    Array.prototype.forEach.call(revealables, function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        entries[i].target.classList.add('is-in');
        io.unobserve(entries[i].target);
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    Array.prototype.forEach.call(revealables, function (el) { io.observe(el); });
  }

  /* ---------- active pour step ---------- */
  var steps = document.querySelectorAll('[data-step]');
  if (steps.length) {
    if (!('IntersectionObserver' in window) || reduce) {
      Array.prototype.forEach.call(steps, function (s) { s.classList.add('is-on'); });
    } else {
      var stepIo = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          entries[i].target.classList.toggle('is-on', entries[i].isIntersecting);
        }
      }, { rootMargin: '-40% 0px -40% 0px', threshold: 0 });
      Array.prototype.forEach.call(steps, function (s) { stepIo.observe(s); });
    }
  }

  /* ---------- scroll engine ---------- */
  var vh = window.innerHeight;
  var y = window.pageYOffset || root.scrollTop || 0;
  var tracks = [];
  var raf = 0;

  function addTrack(host, mode, fn) {
    if (!host) return;
    tracks.push({ host: host, mode: mode, fn: fn, top: 0, h: 0 });
  }

  /* vertical drift, image slower or faster than the text beside it */
  Array.prototype.forEach.call(document.querySelectorAll('[data-drift]'), function (el) {
    var amt = parseFloat(el.getAttribute('data-drift')) || 3;
    addTrack(el, 'centre', function (p) {
      el.style.transform = 'translate3d(0,' + (p * amt).toFixed(2) + '%,0)';
    });
  });

  /* deep parallax on full-bleed stages */
  Array.prototype.forEach.call(document.querySelectorAll('[data-parallax]'), function (el) {
    var amt = parseFloat(el.getAttribute('data-parallax')) || 0.14;
    var host = el.closest('section') || el.parentElement;
    addTrack(host, 'centre', function (p) {
      el.style.transform = 'translate3d(0,' + (p * amt * 100).toFixed(2) + 'px,0)';
    });
  });

  /* lateral drift across the table plate */
  var panEl = document.querySelector('[data-pan]');
  if (panEl) {
    var panAmt = parseFloat(panEl.getAttribute('data-pan')) || 2;
    addTrack(panEl.closest('section'), 'centre', function (p) {
      panEl.style.transform = 'translate3d(' + (p * panAmt).toFixed(2) + '%,0,0) scale(1.06)';
    });
  }

  /* the house statement reads itself while pinned */
  var quote = document.querySelector('.quote');
  var quotePin = document.querySelector('.quote__pin');
  var quoteRule = document.querySelector('.quote__rule');
  var qn = quoteWords.length;

  if (quote && qn && !reduce) {
    addTrack(quote, 'pin', function (p) {
      /* words light in sequence, last one lands before the pin releases */
      var step = 0.82 / qn;
      for (var i = 0; i < qn; i++) {
        var local = clamp((p - i * step) / (step * 1.9), 0, 1);
        var w = quoteWords[i];
        w.style.opacity = (0.2 + 0.8 * local).toFixed(3);
        w.style.transform = 'translate3d(0,' + ((1 - local) * 0.16).toFixed(3) + 'em,0)';
      }
      if (quoteRule) quoteRule.style.setProperty('--q', clamp((p - 0.06) / 0.9, 0, 1).toFixed(3));
    });
  }

  /* section rails drift a touch slower than the body */
  Array.prototype.forEach.call(document.querySelectorAll('[data-rail]'), function (el) {
    addTrack(el.closest('section'), 'centre', function (p) {
      el.style.transform = 'translate3d(0,' + (p * -1.4).toFixed(2) + 'rem,0)';
    });
  });

  function measure() {
    vh = window.innerHeight;
    for (var i = 0; i < tracks.length; i++) {
      var r = tracks[i].host.getBoundingClientRect();
      tracks[i].top = r.top + y;
      tracks[i].h = r.height;
    }
  }

  function write() {
    var i, t, p;
    for (i = 0; i < tracks.length; i++) {
      t = tracks[i];
      if (t.top > y + vh * 1.2 || t.top + t.h < y - vh * 0.2) continue;
      if (t.mode === 'pin') {
        p = clamp((y - t.top) / Math.max(1, t.h - vh), 0, 1);
      } else {
        p = clamp((y + vh - t.top) / (t.h + vh), 0, 1) * 2 - 1;
      }
      t.fn(p);
    }
    if (bar) {
      var sh = root.scrollHeight - vh;
      bar.style.transform = 'scaleX(' + (sh > 0 ? clamp(y / sh, 0, 1) : 0).toFixed(4) + ')';
    }
  }

  function tick() {
    raf = 0;
    y = window.pageYOffset || root.scrollTop || 0;
    write();
  }

  function onScroll() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  if (!reduce) {
    measure();
    write();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { onScroll(); measure(); }, { passive: true });
    window.addEventListener('load', function () { measure(); onScroll(); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { measure(); onScroll(); });
    }
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { measure(); onScroll(); });
      ro.observe(document.body);
    }
  }

  /* ---------- anchors clear the masthead ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('a[href^="#"]'), function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (!id || id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + (window.pageYOffset || root.scrollTop) - 70;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
})();
