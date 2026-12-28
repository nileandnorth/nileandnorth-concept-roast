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


  /* warm the pin image before its section arrives, so entry does not hitch */
  (function () {
    var imgs = document.querySelectorAll('.pour-pin img, .rooms-pin img, .unit-pin img');
    Array.prototype.forEach.call(imgs, function (img) {
      if (!img.decode) return;
      var warm = function () { img.decode().catch(function () {}); };
      if ('IntersectionObserver' in window) {
        var wio = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { warm(); wio.disconnect(); } });
        }, { rootMargin: '150% 400%' });
        wio.observe(img);
      } else { warm(); }
    });
  })();

  /* ---------- scroll engine ---------- */
  var vh = window.innerHeight;
  var y = window.pageYOffset || root.scrollTop || 0;
  var tracks = [];
  var raf = 0;

  function addTrack(host, mode, fn) {
    if (!host) return;
    tracks.push({ host: host, mode: mode, fn: fn, top: 0, h: 0 });
  }

  /* figures shear against the type: y then x, as a share of their own size */
  Array.prototype.forEach.call(document.querySelectorAll('[data-drift]'), function (el) {
    var v = (el.getAttribute('data-drift') || '4,0').split(',');
    var dy = parseFloat(v[0]) || 0;
    var dx = parseFloat(v[1]) || 0;
    addTrack(el, 'centre', function (p) {
      el.style.transform = 'translate3d(' + (p * dx).toFixed(2) + '%,' + (p * dy).toFixed(2) + '%,0)';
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

  /* the full-bleed plates travel sideways under their type */
  Array.prototype.forEach.call(document.querySelectorAll('[data-pan]'), function (el) {
    var v = (el.getAttribute('data-pan') || '6,0').split(',');
    var px = parseFloat(v[0]) || 0;
    var py = parseFloat(v[1]) || 0;
    var need = 1 + (2 * Math.max(Math.abs(px), Math.abs(py)) + 3) / 100;
    addTrack(el.closest('section'), 'centre', function (p) {
      el.style.transform = 'translate3d(' + (p * px).toFixed(2) + '%,' + (p * py).toFixed(2) + '%,0) scale(' + need.toFixed(3) + ')';
    });
  });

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

  /* ---------- pinned horizontal chapter ---------- */
  var pins = [];

  function setupPins() {
    pins = [];
    if (reduce) return;
    Array.prototype.forEach.call(document.querySelectorAll('.pour-pin'), function (sec) {
      var track = sec.querySelector('[data-track]');
      var stage = sec.querySelector('.pour-pin__stage');
      if (!track || !stage) return;
      track.style.transform = 'translate3d(0,0,0)';
      var travel = Math.max(0, track.scrollWidth - track.clientWidth);
      sec.style.height = travel > 0 ? (stage.offsetHeight + travel) + 'px' : '';
      var steps = Array.prototype.slice.call(track.querySelectorAll('[data-step]'));
      pins.push({
        sec: sec,
        track: track,
        travel: travel,
        steps: steps,
        centres: steps.map(function (el) { return el.offsetLeft + el.offsetWidth / 2; }),
        top: 0,
        active: -1
      });
    });
  }

  function drawPins() {
    for (var i = 0; i < pins.length; i++) {
      var pin = pins[i];
      if (!pin.travel) continue;
      if (pin.top > y + vh || pin.top + pin.travel + vh < y) continue;
      var p = clamp((y - pin.top) / pin.travel, 0, 1);
      pin.track.style.transform = 'translate3d(' + (-p * pin.travel).toFixed(2) + 'px,0,0)';
      var mid = p * pin.travel + pin.track.clientWidth / 2;
      var best = 0, bestD = Infinity;
      for (var k = 0; k < pin.centres.length; k++) {
        var d = Math.abs(pin.centres[k] - mid);
        if (d < bestD) { bestD = d; best = k; }
      }
      if (best !== pin.active) {
        pin.active = best;
        for (var j = 0; j < pin.steps.length; j++) {
          pin.steps[j].classList.toggle('is-on', j === best);
        }
      }
    }
  }

  function measure() {
    vh = window.innerHeight;
    for (var i = 0; i < tracks.length; i++) {
      var r = tracks[i].host.getBoundingClientRect();
      tracks[i].top = r.top + y;
      tracks[i].h = r.height;
    }
    setupPins();
    for (var k = 0; k < pins.length; k++) {
      var box = pins[k].sec.getBoundingClientRect();
      pins[k].top = box.top + y;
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
    drawPins();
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

    /* one late re-measure: fonts, images and the first layout settle after load,
       and a pin measured too early can come out with no travel at all */
    setTimeout(function () { measure(); write(); }, 400);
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
