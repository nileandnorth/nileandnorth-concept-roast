/* Slowlight — scroll behaviour
   Word masks, page-turn reveals, sticky parallax. No dependencies. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bar = document.getElementById('progress');

  /* ---------- split text into masked words ---------- */
  function split(el) {
    var label = el.textContent.replace(/\s+/g, ' ').trim();
    var words = label.split(' ');
    el.setAttribute('aria-label', label);
    el.textContent = '';
    words.forEach(function (word, i) {
      var outer = document.createElement('span');
      outer.className = 'w';
      outer.setAttribute('aria-hidden', 'true');
      var inner = document.createElement('span');
      inner.textContent = word;
      inner.style.setProperty('--wi', i);
      outer.appendChild(inner);
      el.appendChild(outer);
      el.appendChild(document.createTextNode(' '));
    });
  }

  var splittables = document.querySelectorAll('[data-split],[data-split-words]');
  if (!reduce) {
    Array.prototype.forEach.call(splittables, split);
  }

  /* ---------- reveal on enter ---------- */
  var revealables = document.querySelectorAll('.reveal,.fig--wipe,[data-split],[data-split-words]');

  if (!('IntersectionObserver' in window) || reduce) {
    Array.prototype.forEach.call(revealables, function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
    Array.prototype.forEach.call(revealables, function (el) { io.observe(el); });
  }

  /* ---------- active pour step ---------- */
  var steps = document.querySelectorAll('[data-step]');
  if (steps.length) {
    if (!('IntersectionObserver' in window) || reduce) {
      Array.prototype.forEach.call(steps, function (s) { s.classList.add('is-on'); });
    } else {
      var stepIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          entry.target.classList.toggle('is-on', entry.isIntersecting);
        });
      }, { rootMargin: '-42% 0px -42% 0px', threshold: 0 });
      Array.prototype.forEach.call(steps, function (s) { stepIo.observe(s); });
    }
  }

  /* ---------- parallax + progress ---------- */
  var px = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  var ticking = false;

  function frame() {
    ticking = false;
    var vh = window.innerHeight;
    var narrow = window.innerWidth < 700;

    px.forEach(function (el) {
      var host = el.closest('section') || el.parentElement;
      var r = host.getBoundingClientRect();
      if (r.bottom < -240 || r.top > vh + 240) return;
      var mid = r.top + r.height / 2;
      var progress = (mid - vh / 2) / vh;          /* roughly -1 .. 1 */
      var factor = parseFloat(el.dataset.parallax) || 0.12;
      if (narrow) factor *= 0.55;
      var shift = progress * factor * 100;
      el.style.transform = 'translate3d(0,' + shift.toFixed(2) + 'px,0)';
    });

    if (bar) {
      var scrollable = root.scrollHeight - vh;
      var p = scrollable > 0 ? window.scrollY / scrollable : 0;
      bar.style.width = (Math.min(1, Math.max(0, p)) * 100).toFixed(2) + '%';
    }
  }

  function request() {
    if (!ticking) { ticking = true; window.requestAnimationFrame(frame); }
  }

  if (!reduce) {
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request, { passive: true });
  }
  frame();

  /* ---------- smooth anchor jumps keep the header clear ---------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      var top = target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
})();
