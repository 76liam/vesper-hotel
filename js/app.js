/* ==========================================================================
   VESPER — application: language · menu · detail pages · lightbox · boot
   ========================================================================== */
(function () {
  'use strict';
  var V = window.VESPER, M = window.Motion;
  var copy = V.copy, details = V.details;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var CROSS = '<svg class="cross" aria-hidden="true"><use href="#i-cross"/></svg>';
  var ARROW = '<svg><use href="#i-arrow"/></svg>';
  var IG = 'https://www.instagram.com/vgomad/';
  var ORDER = ['deluxe', 'suite', 'restaurant', 'lounge', 'indoorpool', 'publicspa', 'suitespa', 'dining', 'outdoorpool', 'viprestaurant'];
  var DUP = { 'vesper-deluxe-room-01': 'vesper-deluxe-cover', 'midnight-suite-01': 'midnight-suite-cover' }; // byte-identical to cover images
  var img = function (n) { return 'images/web/' + n + '.webp'; };

  /* Exhibition mode: inactivity -> waiting -> wake on mouse movement.
     Keep this controller independent from SPA detail routing and boot timing. */
  var IDLE_TIMEOUT_MS = 30000;
  var idleTimer = null;
  var idleReady = false;
  var idleWakeInProgress = false;

  function clearIdleTimer() {
    if (idleTimer !== null) {
      window.clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function startIdleTimer() {
    clearIdleTimer();
    if (idleReady || idleWakeInProgress || document.visibilityState === 'hidden') return;
    idleTimer = window.setTimeout(function () {
      idleTimer = null;
      idleReady = true;
    }, IDLE_TIMEOUT_MS);
  }

  function registerActivity() {
    // Once waiting, non-mouse activity must not dismiss the exhibition standby state.
    if (idleReady || idleWakeInProgress) return;
    startIdleTimer();
  }

  function wakeExhibition() {
    if (!idleReady || idleWakeInProgress) return;
    idleWakeInProgress = true;
    clearIdleTimer();

    // The boot routine skips the intro when this session flag exists.
    // Remove only that flag; language preference and all site content remain intact.
    try { window.sessionStorage.removeItem('vesper-seen'); } catch (e) {}

    // Full reload deliberately re-runs the original intro, SPA setup and animations.
    // pathname + search excludes the detail hash and preserves any legitimate query.
    window.location.replace(window.location.pathname + window.location.search);
  }

  function handleMouseMovement() {
    if (idleReady) wakeExhibition();
    else registerActivity();
  }

  // Capture phase keeps activity detection reliable even when nested UI handlers
  // stop propagation. Mouse movement is the sole wake gesture after standby.
  window.addEventListener('mousemove', handleMouseMovement, { passive: true, capture: true });
  window.addEventListener('pointermove', function (event) {
    if (event.pointerType === 'mouse') handleMouseMovement();
  }, { passive: true, capture: true });

  ['pointerdown', 'keydown', 'scroll', 'wheel', 'click'].forEach(function (eventName) {
    window.addEventListener(eventName, registerActivity, { passive: true, capture: true });
  });
  // Touch activity resets the timer on touch devices without treating touch
  // contact/movement as a mouse-based wake gesture.
  ['touchstart', 'touchend'].forEach(function (eventName) {
    window.addEventListener(eventName, registerActivity, { passive: true, capture: true });
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') clearIdleTimer();
    else if (!idleReady) startIdleTimer();
  });

  startIdleTimer();

  var lang = 'kr';
  try { lang = localStorage.getItem('vesper-lang') || 'kr'; } catch (e) {}
  if (!copy[lang]) lang = 'kr';
  var t = function (k) { return copy[lang][k] != null ? copy[lang][k] : (copy.en[k] || ''); };

  /* ---------------- language ---------------- */
  function applyLang(next) {
    lang = next;
    document.documentElement.lang = lang === 'kr' ? 'ko' : 'en';
    $$('[data-i18n]').forEach(function (el) {
      var v = copy[lang][el.dataset.i18n]; if (v == null) return;
      el.innerHTML = v.split('✠').join(CROSS);
      if (el.hasAttribute('data-split')) M.splitEl(el);
    });
    M.collectScrub();
    $$('.lang button').forEach(function (b) { b.classList.toggle('active', b.dataset.lang === lang); });
    try { localStorage.setItem('vesper-lang', lang); } catch (e) {}
    if (current) renderDetail(current, true);
    M.measure();
  }

  /* ---------------- menu ---------------- */
  var menu = $('#menu'), menuBtn = $('#menuBtn'), menuOpen = false;
  var inertTargets = function () { return $$('main,.header,.footer'); };
  function setMenu(open) {
    menuOpen = open;
    menu.classList.toggle('open', open);
    menu.setAttribute('aria-hidden', String(!open));
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('lock', open || !!current);
    inertTargets().forEach(function (el) { open ? el.setAttribute('inert', '') : el.removeAttribute('inert'); });
    if (open) setTimeout(function () { $('#menuClose').focus(); }, 300); else if (menuBtn) menuBtn.focus({ preventScroll: true });
  }
  menuBtn.addEventListener('click', function () { setMenu(true); });
  $('#menuClose').addEventListener('click', function () { setMenu(false); });
  $$('#menuNav a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var target = $(a.getAttribute('href')); if (!target) return;
      e.preventDefault(); setMenu(false);
      setTimeout(function () { target.scrollIntoView({ behavior: M.reduce ? 'auto' : 'smooth' }); history.replaceState(null, '', a.getAttribute('href')); }, 520);
    });
    var show = function () {
      $$('#menuPreview img').forEach(function (i) { i.classList.toggle('on', i.dataset.for === a.dataset.preview); });
    };
    a.addEventListener('mouseenter', show); a.addEventListener('focus', show);
  });
  var first = $('#menuPreview img'); if (first) first.classList.add('on');

  /* ---------------- language buttons, faq, facility preview ---------------- */
  $$('.lang button').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.lang !== lang) applyLang(b.dataset.lang); }); });

  $$('.faq-q').forEach(function (q) {
    q.addEventListener('click', function () {
      var item = q.parentNode, open = !item.classList.contains('open');
      $$('.faq-item').forEach(function (i) { i.classList.remove('open'); $('.faq-q', i).setAttribute('aria-expanded', 'false'); });
      if (open) { item.classList.add('open'); q.setAttribute('aria-expanded', 'true'); }
    });
  });

  function facPreview(key) { $$('#facPreview img').forEach(function (i) { i.classList.toggle('on', i.dataset.for === key); }); }
  facPreview('restaurant');
  $$('.fac-row').forEach(function (r) {
    r.addEventListener('mouseenter', function () { facPreview(r.dataset.detail); });
    r.addEventListener('focus', function () { facPreview(r.dataset.detail); });
  });

  /* ---------------- page transition (curtain) ---------------- */
  var curtain = $('#curtain'), detailEl = $('#detail'), content = $('#detailContent'), bar = $('#detailBar');
  var current = null, busy = false, opener = null;

  function transition(mid) {
    if (M.reduce) { mid(); return Promise.resolve(); }
    curtain.className = 'curtain in';
    return wait(880).then(function () { mid(); return wait(120); })
      .then(function () { curtain.className = 'curtain out'; return wait(980); })
      .then(function () { curtain.className = 'curtain'; });
  }

  /* ---------------- detail rendering ---------------- */
  function galleryOf(key) {
    var d = details[key];
    return d.gallery.filter(function (n) { return (DUP[n] || n) !== d.hero; });
  }
  function renderDetail(key, keepScroll) {
    var d = details[key], g = galleryOf(key), st = detailEl.scrollTop;
    var i = ORDER.indexOf(key), nk = ORDER[(i + 1) % ORDER.length], nd = details[nk];
    var gal = g.map(function (n, idx) {
      var cls;
      if (idx === 0) cls = g.length === 1 ? 'g-solo' : 'g-0';
      else { var j = idx - 1, pair = Math.floor(j / 2), second = j % 2 === 1; cls = pair % 2 === 0 ? (second ? 'g-b' : 'g-a') : (second ? 'g-d' : 'g-c'); }
      if (idx === g.length - 1 && idx > 0 && (idx - 1) % 2 === 0) cls = 'g-solo';
      return '<div class="media g-item ' + cls + ' media--static" data-reveal data-g="' + idx + '"><img src="' + img(n) + '" alt="' + d.title + '" loading="lazy" decoding="async"></div>';
    }).join('');
    content.innerHTML =
      '<section class="d-hero grain" id="dHero"><div class="hero-bg" id="dHeroBg"><img src="' + img(d.hero) + '" alt="' + d.title + '"></div>' +
      '<div class="d-title"><div class="eyebrow">' + d.type + '</div><h1 class="display-xl" data-split="rise" data-hero>' + d.title + '</h1></div></section>' +
      '<div class="d-body"><div class="d-intro"><div class="l"><div class="eyebrow" data-reveal>' + d.type.split(' / ')[0] + '</div></div>' +
      '<div class="r"><p data-reveal>' + d[lang] + '</p></div></div>' +
      '<div class="d-meta" data-reveal>' + d.meta.map(function (m) { return '<div><span>' + m[0] + '</span><strong>' + m[1] + '</strong></div>'; }).join('') + '</div>' +
      (g.length ? '<div class="d-gallery">' + gal + '</div>' : '') +
      '<div class="d-cta"><h2 class="display-s" data-reveal>' + t('reserveTitle') + '</h2><a class="cta cta--solid" data-magnetic href="' + IG + '" target="_blank" rel="noopener" data-reveal>' + t('dCta') + ARROW + '</a></div></div>' +
      '<a class="d-next" href="#detail-' + nk + '" data-detail="' + nk + '" data-cursor><div class="media media--static"><div class="media-inner" data-parallax=".08"><img src="' + img(nd.hero) + '" alt="" loading="lazy"></div></div>' +
      '<div class="d-next-in"><span class="eyebrow">' + t('dNext') + '</span><h2 class="display-l">' + nd.title + '</h2></div></a>';
    M.split(content); M.observe(content); M.parallax(content); M.magnetic(content);
    $('.detail-bar .brand').setAttribute('data-close', '');
    // portrait guard: a lone portrait image shouldn't span the full grid
    $$('.g-item img', content).forEach(function (im) {
      var fix = function () { var p = im.parentNode; if (im.naturalHeight > im.naturalWidth && p.classList.contains('g-0')) { p.classList.remove('g-0'); p.classList.add('g-solo'); } };
      im.complete ? fix() : im.addEventListener('load', fix);
    });
    if (keepScroll) detailEl.scrollTop = st; else detailEl.scrollTop = 0;
    var hero = $('#dHero'); if (hero) { setTimeout(function () { hero.classList.add('ready'); var h = $('h1', hero); if (h) h.classList.add('in'); }, keepScroll ? 0 : 60); }
    M.requestTick();
  }

  function showDetail(key, instant) {
    if (!details[key] || busy) return Promise.resolve();
    busy = true;
    var run = function () {
      current = key; renderDetail(key);
      detailEl.classList.add('active'); detailEl.setAttribute('aria-hidden', 'false');
      document.body.classList.add('lock');
      inertTargets().forEach(function (el) { el.setAttribute('inert', ''); });
      if (menuOpen) { menu.classList.remove('open'); menuOpen = false; menuBtn.setAttribute('aria-expanded', 'false'); }
      document.title = details[key].title + ' — VESPER HOTEL & RESORT';
    };
    var p = instant ? (run(), Promise.resolve()) : transition(run);
    return p.then(function () { busy = false; $('#detailClose').focus({ preventScroll: true }); });
  }
  function swapDetail(key) {
    if (!details[key] || busy) return;
    busy = true;
    transition(function () { current = key; renderDetail(key); document.title = details[key].title + ' — VESPER HOTEL & RESORT'; })
      .then(function () { busy = false; });
  }
  function hideDetail(instant) {
    if (!current || busy) return Promise.resolve();
    busy = true;
    var run = function () {
      detailEl.classList.remove('active'); detailEl.setAttribute('aria-hidden', 'true');
      content.innerHTML = ''; current = null;
      document.body.classList.remove('lock');
      inertTargets().forEach(function (el) { el.removeAttribute('inert'); });
      document.title = 'VESPER HOTEL & RESORT — A Hotel for Life After Dark';
    };
    var p = instant ? (run(), Promise.resolve()) : transition(run);
    return p.then(function () { busy = false; if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); opener = null; M.requestTick(); });
  }

  function closeDetail() {
    if (history.state && history.state.d) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); hideDetail(); }
  }
  function route() {
    var m = /^#detail-([a-z]+)$/.exec(location.hash);
    if (m && details[m[1]]) { if (current && current !== m[1]) swapDetail(m[1]); else if (!current) showDetail(m[1]); }
    else if (current) hideDetail();
  }
  window.addEventListener('popstate', route);

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-detail]');
    if (a) {
      e.preventDefault();
      var key = a.dataset.detail;
      if (current) { history.replaceState({ d: key }, '', '#detail-' + key); swapDetail(key);  }
      else { opener = a; history.pushState({ d: key }, '', '#detail-' + key); showDetail(key); }
      return;
    }
    if (e.target.closest('[data-close]')) { e.preventDefault(); closeDetail(); }
  });
  $('#detailClose').addEventListener('click', closeDetail);
  detailEl.addEventListener('scroll', function () { bar.classList.toggle('scrolled', detailEl.scrollTop > 40); M.requestTick(); }, { passive: true });
  M.addTicker(function () {
    if (!current) return;
    var y = detailEl.scrollTop, bg = $('#dHeroBg'), vh = window.innerHeight;
    if (bg && y < vh * 1.1 && !M.reduce) bg.style.transform = 'translate3d(0,' + (y * 0.28).toFixed(1) + 'px,0)';
  });

  /* ---------------- lightbox ---------------- */
  var lb = $('#lightbox'), lbImg = $('img', lb), lbIdx = 0, lbList = [];
  function lbShow(i) {
    lbIdx = (i + lbList.length) % lbList.length;
    lbImg.classList.add('swap');
    setTimeout(function () { lbImg.src = img(lbList[lbIdx]); lbImg.alt = details[current] ? details[current].title : ''; lbImg.onload = function () { lbImg.classList.remove('swap'); }; }, 180);
    $('#lbCount').textContent = String(lbIdx + 1).padStart(2, '0') + ' / ' + String(lbList.length).padStart(2, '0');
  }
  function lbOpen(i) {
    lbList = galleryOf(current); lb.classList.add('active'); lb.setAttribute('aria-hidden', 'false');
    lbImg.src = img(lbList[i]); lbIdx = i; lbImg.classList.remove('swap');
    $('#lbCount').textContent = String(i + 1).padStart(2, '0') + ' / ' + String(lbList.length).padStart(2, '0');
    $('#lbClose').focus();
  }
  function lbClose() { lb.classList.remove('active'); lb.setAttribute('aria-hidden', 'true'); }
  content.addEventListener('click', function (e) { var g = e.target.closest('.g-item'); if (g) lbOpen(+g.dataset.g); });
  $('#lbClose').addEventListener('click', lbClose);
  $('#lbPrev').addEventListener('click', function () { lbShow(lbIdx - 1); });
  $('#lbNext').addEventListener('click', function () { lbShow(lbIdx + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) lbClose(); });
  document.addEventListener('keydown', function (e) {
    var open = lb.classList.contains('active');
    if (e.key === 'Escape') { if (open) lbClose(); else if (current) closeDetail(); else if (menuOpen) setMenu(false); }
    else if (open && e.key === 'ArrowLeft') lbShow(lbIdx - 1);
    else if (open && e.key === 'ArrowRight') lbShow(lbIdx + 1);
  });

  /* ---------------- boot ---------------- */
  function boot() {
    applyLang(lang);
    M.init();
    var pre = $('#preloader'), seen = false;
    try { seen = sessionStorage.getItem('vesper-seen') === '1'; } catch (e) {}
    var skipIntro = seen || M.reduce;
    var heroImg = $('#heroMedia img');
    var imgReady = new Promise(function (res) { if (!heroImg || heroImg.complete) res(); else { heroImg.addEventListener('load', res); heroImg.addEventListener('error', res); } });
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var started = false;
    function start() {
      if (started) return; started = true;
      try { sessionStorage.setItem('vesper-seen', '1'); } catch (e) {}
      pre.classList.add('done');
      setTimeout(function () {
        document.body.classList.add('ready');
        var h = $('.hero h1'); if (h) h.classList.add('in');
      }, skipIntro ? 100 : 650);
      setTimeout(function () { pre.classList.add('gone'); }, 1500);
      if (/^#detail-/.test(location.hash)) route();
    }
    if (skipIntro) { pre.classList.add('gone'); started = true; document.body.classList.add('ready'); setTimeout(function () { var h = $('.hero h1'); if (h) h.classList.add('in'); }, 60); if (/^#detail-/.test(location.hash)) route(); }
    else {
      Promise.all([imgReady, fontsReady, wait(2000)]).then(start);
      setTimeout(start, 6000); // failsafe
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
