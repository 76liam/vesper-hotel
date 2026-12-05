/* ==========================================================================
   VESPER — motion engine (vanilla, dependency-free)
   split-text · reveal · scroll parallax · scrubbed text · counters ·
   magnetic buttons · cursor · header behaviour.
   One rAF loop, only runs while the page is scrolling or being measured.
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  var vh = window.innerHeight;

  /* ---------- split text into masked words ---------- */
  function splitEl(el) {
    var frag = document.createDocumentFragment(), i = 0;
    (function walk(node, parent) {
      Array.prototype.forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) {
          n.nodeValue.split(/(\s+)/).forEach(function (t) {
            if (!t) return;
            if (/^\s+$/.test(t)) { parent.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var wi = document.createElement('span'); wi.className = 'wi';
            wi.style.setProperty('--i', i++); wi.textContent = t;
            w.appendChild(wi); parent.appendChild(w);
          });
        } else { parent.appendChild(n.cloneNode(true)); }
      });
    })(el, frag);
    el.textContent = ''; el.appendChild(frag);
  }
  function split(root) { $$('[data-split]', root).forEach(function (el) { if (!el.querySelector('.w')) splitEl(el); }); collectScrub(); }

  /* ---------- reveal on view ---------- */
  var revealIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }) : null;
  function observe(root) {
    $$('[data-reveal],[data-split="rise"]', root).forEach(function (el) {
      if (el.hasAttribute('data-hero') || el.classList.contains('in')) return;
      if (revealIO && !reduce) revealIO.observe(el); else el.classList.add('in');
    });
  }

  /* ---------- parallax ---------- */
  var par = [], parMap = new WeakMap();
  var parIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { var p = parMap.get(e.target); if (p) { p.vis = e.isIntersecting; if (p.vis) requestTick(); } });
  }, { rootMargin: '15% 0px' }) : null;
  function parallax(root) {
    if (reduce) return;
    $$('[data-parallax]', root).forEach(function (el) {
      if (parMap.has(el.parentElement)) return;
      var item = { el: el, box: el.parentElement, speed: parseFloat(el.dataset.parallax) || 0.08, vis: !parIO, max: 0 };
      parMap.set(item.box, item); par.push(item);
      if (parIO) parIO.observe(item.box);
    });
    measure();
  }
  function measure() {
    vh = window.innerHeight;
    par.forEach(function (p) { p.max = Math.max(0, (p.el.offsetHeight - p.box.offsetHeight) / 2); });
    requestTick();
  }

  /* ---------- scrubbed words (scroll-linked highlight) ---------- */
  var scrubs = [];
  function collectScrub() {
    scrubs = $$('[data-split="scrub"]').map(function (el) { return { el: el, words: $$('.wi', el) }; });
  }
  function updateScrub() {
    scrubs.forEach(function (s) {
      if (reduce) return;
      var r = s.el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var p = clamp((vh * 0.78 - r.top) / (r.height + vh * 0.2), 0, 1);
      var n = s.words.length;
      s.words.forEach(function (w, i) { w.classList.toggle('on', i / n < p * 1.08); });
    });
  }

  /* ---------- counters ---------- */
  function counters(root) {
    var els = $$('[data-count]', root);
    if (!els.length) return;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    if (reduce || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var el = e.target, to = +el.dataset.count, t0 = performance.now(), dur = 1700;
        (function step(t) {
          var k = clamp((t - t0) / dur, 0, 1), v = 1 - Math.pow(1 - k, 4);
          el.textContent = pad(Math.round(to * v));
          if (k < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) { el.textContent = '00'; io.observe(el); });
  }

  /* ---------- magnetic buttons ---------- */
  function magnetic(root) {
    if (!fine || reduce) return;
    $$('[data-magnetic]', root).forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) * 0.22, y = (e.clientY - (r.top + r.height / 2)) * 0.32;
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- custom cursor ---------- */
  function cursor() {
    var c = $('#cursor'); if (!c || !fine) return;
    var tx = 0, ty = 0, x = 0, y = 0, raf = 0, first = true;
    function loop() {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      raf = (Math.abs(tx - x) + Math.abs(ty - y) > 0.3) ? requestAnimationFrame(loop) : 0;
    }
    window.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (first) { x = tx; y = ty; first = false; }
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerover', function (e) {
      var t = e.target.closest && e.target.closest('[data-cursor]');
      c.classList.toggle('on', !!t);
    });
    document.addEventListener('pointerleave', function () { c.classList.remove('on'); });
  }

  /* ---------- main tick ---------- */
  var tickers = [], scheduled = false, lastY = window.scrollY, header, progress, hero, heroMedia, heroContent;
  function addTicker(fn) { tickers.push(fn); }
  function requestTick() { if (!scheduled) { scheduled = true; requestAnimationFrame(tick); } }
  function tick() {
    scheduled = false;
    var y = window.scrollY, docH = document.documentElement.scrollHeight - vh;
    if (header) {
      header.classList.toggle('scrolled', y > 30);
      var dy = y - lastY;
      if (!document.body.classList.contains('lock')) {
        if (dy > 8 && y > vh * 0.6) header.classList.add('hide');
        else if (dy < -8 || y < 80) header.classList.remove('hide');
      }
      lastY = y;
    }
    if (progress) progress.style.transform = 'scaleX(' + (docH > 0 ? clamp(y / docH, 0, 1) : 0).toFixed(4) + ')';
    if (heroMedia && y < vh * 1.1 && !reduce) {
      heroMedia.style.transform = 'translate3d(0,' + (y * 0.26).toFixed(1) + 'px,0)';
      heroContent.style.transform = 'translate3d(0,' + (y * -0.12).toFixed(1) + 'px,0)';
      heroContent.style.opacity = String(clamp(1 - y / (vh * 0.75), 0, 1));
    }
    for (var i = par.length - 1; i >= 0; i--) {
      var p = par[i];
      if (!p.el.isConnected) { par.splice(i, 1); continue; }
      if (!p.vis) continue;
      var r = p.box.getBoundingClientRect();
      var d = r.top + r.height / 2 - vh / 2;
      var k = (window.innerWidth < 760 ? 0.6 : 1);
      p.el.style.transform = 'translate3d(0,' + clamp(-d * p.speed * k, -p.max, p.max).toFixed(1) + 'px,0)';
    }
    updateScrub();
    tickers.forEach(function (fn) { fn(); });
  }

  function init() {
    header = $('#header'); progress = $('#progress');
    hero = $('#hero'); heroMedia = $('#heroMedia'); heroContent = $('.hero-content');
    window.addEventListener('scroll', requestTick, { passive: true });
    window.addEventListener('resize', function () { clearTimeout(init.t); init.t = setTimeout(measure, 120); });
    window.addEventListener('load', measure);
    split(document); observe(document); parallax(document); counters(document);
    magnetic(document); cursor(); collectScrub(); requestTick();
  }

  window.Motion = { init: init, split: split, splitEl: splitEl, observe: observe, parallax: parallax, counters: counters, magnetic: magnetic,
    measure: measure, requestTick: requestTick, addTicker: addTicker, reduce: reduce, fine: fine, collectScrub: collectScrub };
})();
