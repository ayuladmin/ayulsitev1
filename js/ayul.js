/* AYUL — System blueprint (v2) controller.
   Everything visible is a pure function of a timeline T (in "beats"), so
   going back up rewinds it exactly:
     0 → 0.7      the chrome logo alone
     0.7 → 2.0    the camera pulls back, orbits and the label appear
     2.2 + i      branch i: camera moves, thread draws, pieces reveal
     14.2 → 14.95 pull back to the whole ecosystem
   One scroll gesture (wheel, swipe or key) plays exactly one step: logo →
   each branch in turn → the whole map. See "stepping".
   Phones and portrait screens play the same timeline as a deck, one branch
   per screen, with a dial instead of the camera. See "deck".
   Pointer, hover, pulses and sheens run on real time on top of that. */
(function () {
  'use strict';

  var CONFIG = {
    // Early-access sign-ups are emailed to you by Web3Forms (web3forms.com).
    // Paste the access key they email you between the quotes. Until then the
    // form says sign-ups aren't open. See "Early-access form" in README.md.
    formKey: '92602678-0815-4a79-b38d-28ce9456f21b',
    formEndpoint: 'https://api.web3forms.com/submit'
  };

  /* ---------------- timeline ---------------- */
  var INTRO = 0.7, SHRINK_END = 2.0, STEP0 = 2.2, STEPS = 12;
  var FINAL = STEP0 + STEPS, END = FINAL + 0.75;
  var BEAT_VH = 60;               // scroll length of one beat, in vh
  var W = 1600, H = 860;
  var CORE = { x: 584, y: 374, w: 432, h: 107 };
  var CORE_C = [800, 428];

  function stepStart(s) {
    if (s === -2) return 0;
    if (s === -1) return INTRO;
    if (s >= STEPS) return FINAL;
    return STEP0 + s;
  }

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var ease = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  var root = document.documentElement;
  var body = document.body;
  var scrollEl = $('#scroll');
  var card = $('#card');
  var viewport = $('#viewport');
  var world = $('#world');
  var wiresSvg = $('#wires');
  var core = $('#core');
  var spec = $('#spec');
  var coords = $('#coords');
  var groups = $$('.grp');
  var progN = $('#progN'), progL = $('#progL');

  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  var FLOWQ = window.matchMedia('(max-width: 860px), (max-aspect-ratio: 4/5)');
  var still = RM.matches || /[?&]still=1/.test(location.search);
  // Three layouts: the map (desktop), the deck (phones and portrait screens:
  // one branch per screen, one swipe per step), and the flow (the same small
  // screens with reduced motion: one still column).
  var phone = FLOWQ.matches;
  var deck = phone && !still;
  var flow = phone && still;
  // set the layout now, so the page never paints in the wrong one while fonts load
  body.classList.toggle('deck-mode', deck);
  body.classList.toggle('flow-mode', flow);

  /* ---------------- text: split serif lines into words ---------------- */
  // "|" in the source marks a deliberate line break
  $$('[data-fx="words"]').forEach(function (el) {
    var lines = el.textContent.trim().split('|');
    var i = 0;
    el.textContent = '';
    lines.forEach(function (line, li) {
      var words = line.trim().split(/\s+/);
      words.forEach(function (w, wi) {
        var s = document.createElement('span');
        s.className = 'w';
        s.style.setProperty('--i', i++);
        s.textContent = w;
        el.appendChild(s);
        if (wi < words.length - 1) el.appendChild(document.createTextNode(' '));
      });
      if (li < lines.length - 1) el.appendChild(document.createElement('br'));
      else el.appendChild(document.createTextNode(''));
    });
    el.style.setProperty('--n', i);
  });

  // detection labels, brackets and pins are decoration for screen readers
  $$('.yolo, .brk, .pin, .tag, .ann, .play, .rec').forEach(function (e) { e.setAttribute('aria-hidden', 'true'); });

  /* ---------------- barcodes ---------------- */
  $$('svg.barcode').forEach(function (svg) {
    var code = svg.getAttribute('data-code') || 'ayul';
    var h = 0, x = 0, out = '';
    for (var i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) >>> 0;
    while (x < 120) {
      h = (h * 1103515245 + 12345) >>> 0;
      var w = 0.6 + (h % 4) * 0.55, gap = 0.7 + ((h >> 5) % 3) * 0.6;
      out += '<rect x="' + x.toFixed(2) + '" y="0" width="' + w.toFixed(2) + '" height="14"/>';
      x += w + gap;
    }
    svg.innerHTML = out;
  });

  /* ---------------- position helpers (world units, transforms ignored) ---------------- */
  function wpos(el) {
    if (!('offsetLeft' in el)) {
      // inline svg: measure against the nearest html ancestor
      var par = el.parentNode;
      while (par && !('offsetLeft' in par)) par = par.parentNode;
      var pr = wpos(par), a = par.getBoundingClientRect(), b = el.getBoundingClientRect();
      var k = (a.width / (par.offsetWidth || 1)) || 1;
      return { x: pr.x + (b.left - a.left) / k, y: pr.y + (b.top - a.top) / k, w: b.width / k, h: b.height / k };
    }
    var x = 0, y = 0, n = el;
    while (n && n !== world) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
  }
  function logoPt(x, y) { return [CORE.x + (x - 24) * CORE.w / 914, CORE.y + (y - 28) * CORE.h / 226]; }

  /* ---------------- the reveal registry ---------------- */
  var FX = [];
  function register() {
    FX.length = 0;
    // furniture of the pull-back beat
    var shrinkEls = $$('[data-s="-1"]');
    shrinkEls.forEach(function (el, k) {
      var a = el.hasAttribute('data-a') ? +el.getAttribute('data-a') : 0.3 + (k / shrinkEls.length) * 0.6;
      add(el, INTRO + a, +(el.getAttribute('data-d') || 0.25), -1);
    });
    groups.forEach(function (g) {
      var s = +g.getAttribute('data-step');
      var els = $$('[data-fx]', g);
      var n = els.length;
      els.forEach(function (el, k) {
        // staggered so the last piece lands before the branch's stop (+0.97)
        var a = el.hasAttribute('data-a') ? +el.getAttribute('data-a') : 0.3 + (k / n) * 0.45;
        add(el, stepStart(s) + a, +(el.getAttribute('data-d') || 0.22), s);
      });
    });
  }
  function add(el, start, dur, step) {
    var fx = el.getAttribute('data-fx');
    var item = { el: el, start: start, dur: dur, step: step, fx: fx, last: -1 };
    if (fx === 'type') item.n = Math.max(1, el.textContent.length);
    if (fx === 'box') item.conf = el.querySelector('[data-conf]');
    if (el.classList.contains('laptop')) { item.count = el.querySelector('[data-count]'); item.bars = el.querySelector('.lp-bars'); }
    FX.push(item);
  }

  function applyFx(item, p) {
    if (item.fx === 'type') p = Math.floor(p * item.n + 0.001) / item.n;
    if (Math.abs(p - item.last) < 0.0015 && !(p === 1 && item.last !== 1) && !(p === 0 && item.last !== 0)) return;
    item.last = p;
    item.el.style.setProperty('--p', p.toFixed(4));
    if (item.conf) item.conf.textContent = (parseFloat(item.conf.getAttribute('data-conf')) * easeOut(p)).toFixed(2);
    if (item.count) {
      var c = clamp((p - 0.35) / 0.65);
      item.count.textContent = Math.round(+item.count.getAttribute('data-count') * easeOut(c)).toLocaleString('en-IN');
      item.bars.style.setProperty('--bp', ease(c).toFixed(3));
    }
  }

  /* ---------------- threads ---------------- */
  var NS = 'http://www.w3.org/2000/svg';
  var WIRES = [
    // g: group number (for hover), s: step, a: start (on the logo), b: end selector, c1/c2: control offsets
    { g: 1, s: 0, a: logoPt(150, 64), b: '#g1 [data-pin]', c1: [-70, -110], c2: [90, 70] },
    { g: 2, s: -1, a: [800, 400], b: '#eco .eco-box@b', c1: [0, -20], c2: [0, 20], at: 0.75 },
    { g: 2, s: 1, a: '#eco .eco-box@t', b: '#g2 [data-pin]', c1: [0, -20], c2: [0, 20] },
    { g: 3, s: 2, a: logoPt(92, 128), b: '#g3 [data-pin]', c1: [-110, -10], c2: [110, 60] },
    { g: 4, s: 3, a: logoPt(916, 31), b: '#g4 [data-pin]', c1: [4, -46], c2: [-44, 4] },
    { g: 5, s: 4, a: '#g4 .arr@r', b: '#g5 [data-pin]', c1: [10, 0], c2: [-12, 0] },
    { g: 6, s: 5, a: logoPt(860, 38), b: '#g6 [data-pin]', c1: [10, -140], c2: [-80, 30] },
    { g: 7, s: 6, a: logoPt(874, 150), b: '#g7 [data-pin]', c1: [110, 10], c2: [-90, -40] },
    { g: 8, s: 7, a: logoPt(60, 222), b: '#g8 [data-pin]', c1: [-50, 50], c2: [110, -10] },
    { g: 9, s: 8, a: logoPt(330, 226), b: '#g9 [data-pin]', c1: [-40, 120], c2: [150, -30] },
    { g: 10, s: 9, a: logoPt(512, 206), b: '#g10 [data-pin]', c1: [0, 110], c2: [70, -40] },
    { g: 11, s: 10, a: logoPt(764, 206), b: '#g11 [data-pin]', c1: [10, 120], c2: [-40, -60] },
    { g: 12, s: 11, a: logoPt(872, 200), b: '#g12 [data-pin]', c1: [30, 170], c2: [-120, 0] }
  ];

  function resolvePt(spec) {
    if (Array.isArray(spec)) return spec.slice();
    var m = spec.split('@'), el = $(m[0]);
    if (!el) return [0, 0];
    var r = wpos(el);
    switch (m[1]) {
      case 'r': return [r.x + r.w + 4, r.y + r.h / 2];
      case 'l': return [r.x - 4, r.y + r.h / 2];
      case 't': return [r.x + r.w / 2, r.y - 1];
      case 'b': return [r.x + r.w / 2, r.y + r.h + 1];
      default: return [r.x + r.w / 2, r.y + r.h / 2];
    }
  }

  function buildWires() {
    wiresSvg.innerHTML = '';
    WIRES.forEach(function (w) {
      var A = resolvePt(w.a), B = resolvePt(w.b);
      var d = 'M' + A[0].toFixed(1) + ' ' + A[1].toFixed(1) +
        'C' + (A[0] + w.c1[0]).toFixed(1) + ' ' + (A[1] + w.c1[1]).toFixed(1) + ' ' +
        (B[0] + w.c2[0]).toFixed(1) + ' ' + (B[1] + w.c2[1]).toFixed(1) + ' ' +
        B[0].toFixed(1) + ' ' + B[1].toFixed(1);
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('pathLength', '1');
      path.setAttribute('class', 'wire' + (w.cls ? ' ' + w.cls : ''));
      wiresSvg.appendChild(path);
      w.path = path;
      w.len = path.getTotalLength();
      w.start = stepStart(w.s) + (w.at != null ? w.at : 0.06);
      w.dur = w.d || 0.3;
      w.last = -1;
      if (!w.cls) {
        var dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('class', 'wd');
        dot.setAttribute('cx', A[0]); dot.setAttribute('cy', A[1]); dot.setAttribute('r', 3.4);
        wiresSvg.appendChild(dot);
        w.dot = dot;
        var pulse = document.createElementNS(NS, 'circle');
        pulse.setAttribute('class', 'pulse');
        pulse.setAttribute('r', 2.6);
        wiresSvg.appendChild(pulse);
        w.pulse = pulse;
        w.phase = Math.random();
      } else if (w.cls === 'lk') {
        var p2 = document.createElementNS(NS, 'circle');
        p2.setAttribute('class', 'pulse r');
        p2.setAttribute('r', 3);
        wiresSvg.appendChild(p2);
        w.pulse = p2; w.phase = 0.2;
      }
      var pinSel = typeof w.b === 'string' && w.b.indexOf('[data-pin]') > -1 ? w.b : null;
      w.pin = pinSel ? $(pinSel) : null;
    });
  }

  function applyWires(T, now) {
    for (var i = 0; i < WIRES.length; i++) {
      var w = WIRES[i];
      var p = ease(clamp((T - w.start) / w.dur));
      if (Math.abs(p - w.last) > 0.001 || (p === 1 && w.last !== 1) || (p === 0 && w.last !== 0)) {
        w.last = p;
        w.path.style.setProperty('--p', p.toFixed(4));
        if (w.dot) w.dot.style.setProperty('--s', clamp(p * 8).toFixed(3));
        if (w.pin) w.pin.style.setProperty('--pp', clamp((p - 0.9) * 10).toFixed(3));
      }
      // signal pulse: travels branch → core once the thread is whole
      if (w.pulse) {
        if (p < 1 || still) { w.pulse.style.opacity = 0; continue; }
        var speed = w.hot ? 0.75 : 0.34;
        var u = (now / 1000 * speed + w.phase) % 1;
        var along = w.cls ? u : 1 - u;
        var pt = w.path.getPointAtLength(along * w.len);
        w.pulse.setAttribute('cx', pt.x.toFixed(1));
        w.pulse.setAttribute('cy', pt.y.toFixed(1));
        w.pulse.style.opacity = (Math.sin(u * Math.PI) * 1.4).toFixed(2);
      }
    }
  }

  /* ---------------- camera ---------------- */
  var AREA = { x: 0, y: 0, w: 1, h: 1 };
  var FULL = { cx: W / 2, cy: H / 2, w: W, h: H };
  var INTRO_R = { cx: CORE_C[0], cy: CORE_C[1] - 4, w: 640, h: 300 };
  var RECTS = [], SEGS = [];
  var CAM_MOVE = 0.45;   // beats the camera takes to fly to the next branch
  var DRIFT = 0.05;      // how far the camera pushes in while a branch holds

  function stepRect(g) {
    var r = wpos(g);
    var pad = 44;
    // centred a little toward the logo, but always holding the whole branch,
    // even at the end of the hold's slow push-in
    var cx = lerp(r.x + r.w / 2, CORE_C[0], 0.12), cy = lerp(r.y + r.h / 2, CORE_C[1], 0.12);
    var w = Math.max(700, 2 * (Math.max(cx - r.x, r.x + r.w - cx) + pad));
    var h = 2 * (Math.max(cy - r.y, r.y + r.h - cy) + pad);
    return { cx: cx, cy: cy, w: w / (1 - DRIFT), h: h / (1 - DRIFT) };
  }
  function buildCamera() {
    RECTS = groups.map(stepRect);
    SEGS = [{ a: INTRO, b: SHRINK_END, A: INTRO_R, B: FULL, dip: 0 }];
    // each move starts exactly where the hold's slow push-in left off, so
    // there's no jump in scale when the next step begins
    var prev = FULL, prevB = SHRINK_END;
    RECTS.forEach(function (R, i) {
      var a = STEP0 + i;
      SEGS.push({ a: a, b: a + CAM_MOVE, A: drift(prev, a - prevB), B: R, dip: 0.1 });
      prev = R; prevB = a + CAM_MOVE;
    });
    SEGS.push({ a: FINAL, b: FINAL + 0.6, A: drift(prev, FINAL - prevB), B: FULL, dip: 0 });
  }
  function camAt(T) {
    if (T <= SEGS[0].a) return INTRO_R;
    var last = SEGS[0].A;
    for (var i = 0; i < SEGS.length; i++) {
      var S = SEGS[i];
      if (T < S.a) return drift(last, T - SEGS[i - 1].b);
      if (T <= S.b) {
        var e = ease((T - S.a) / (S.b - S.a));
        var k = 1 + S.dip * Math.sin(Math.PI * e);
        return { cx: lerp(S.A.cx, S.B.cx, e), cy: lerp(S.A.cy, S.B.cy, e), w: lerp(S.A.w, S.B.w, e) * k, h: lerp(S.A.h, S.B.h, e) * k };
      }
      last = S.B;
    }
    return last;
  }
  // a slow push-in while a branch holds the frame
  function drift(R, dt) {
    if (R === FULL || R === INTRO_R) return R;
    var k = 1 - DRIFT * clamp(dt / 0.6);
    return { cx: R.cx, cy: R.cy, w: R.w * k, h: R.h * k };
  }

  var cam = { s: 1, tx: 0, ty: 0 };
  function fitScale() { return Math.min(AREA.w / W, AREA.h / H); }
  function applyCamera(R, ox, oy) {
    var s0 = fitScale();
    var cap = Math.max(s0 * 1.3, 1.9);
    var s = Math.min(AREA.w / R.w, AREA.h / R.h);
    if (R !== INTRO_R && s > cap && R.w < W) s = cap;
    cam.s = s;
    cam.tx = AREA.w / 2 - R.cx * s + ox;
    cam.ty = AREA.h / 2 - R.cy * s + oy;
    world.style.transform = 'translate3d(' + cam.tx.toFixed(2) + 'px,' + cam.ty.toFixed(2) + 'px,0) scale(' + s.toFixed(4) + ')';
  }

  /* ---------------- layout ---------------- */
  function measure() {
    var r = viewport.getBoundingClientRect();
    AREA = { x: r.left, y: r.top, w: r.width, h: r.height };
    // intro framing: logo spans ~62% of the card's width (or half its height)
    var s = Math.min(AREA.w * 0.62 / CORE.w, AREA.h * 0.5 / CORE.h);
    INTRO_R = { cx: CORE_C[0], cy: CORE_C[1] - 2, w: AREA.w / s, h: AREA.h / s };
  }
  function setScrollLength() {
    scrollEl.style.height = (flow || still) ? '' : (END * BEAT_VH + 100) + 'vh';
  }

  /* ---------------- state ---------------- */
  var T = 0, Tt = 0, lastNow = 0;
  var pointer = { x: 0, y: 0, sx: 0, sy: 0, inside: false, cx: 0, cy: 0 };
  var override = null; // final-state click-to-zoom

  function targetT() {
    if (still) return END;
    var top = scrollEl.offsetTop;
    var range = scrollEl.offsetHeight - window.innerHeight;
    return clamp((window.scrollY - top) / Math.max(1, range)) * END;
  }
  // the page scroll position that shows timeline time T
  function yForT(t) {
    var range = scrollEl.offsetHeight - window.innerHeight;
    return scrollEl.offsetTop + Math.max(0, range) * clamp(t / END);
  }

  /* ---------------- stepping: one gesture = one step ---------------- */
  // Stops: the logo alone, each branch fully revealed, then the whole map.
  var STOPS = [0];
  for (var si = 0; si < STEPS; si++) STOPS.push(STEP0 + si + 0.97);
  STOPS.push(END);
  // Seconds per beat for each stretch of the timeline, so the pull-back
  // plays briskly and each branch has time for its reveal.
  var PACE_MAP = [[0, 0.45], [STEP0, 1.35], [FINAL, 0.9]];
  var PACE_DECK = [[0, 0.5], [STEP0, 1.35], [FINAL, 2.0]];   // the phone's finale builds a ring, so it gets longer
  var PACE = PACE_MAP;
  var QUIET = 280;      // ms without wheel input that ends a gesture
  var tween = null;     // { i, c0, c1, t0, dur }: a step in progress
  var glide = null;     // { y0, y1, t0, dur }: the page moving down to the sign-up section
  var locked = false;   // on the map the page never scrolls by itself, only step by step
  var edgeAt = -1e9;    // when a scroll up from the sign-up section reached the map

  function stepMode() { return !flow && !still; }
  function secAt(t) {
    var s = 0;
    for (var i = 0; i < PACE.length; i++) {
      var a = PACE[i][0], b = i + 1 < PACE.length ? PACE[i + 1][0] : Infinity;
      if (t <= a) break;
      s += (Math.min(t, b) - a) * PACE[i][1];
    }
    return s;
  }
  function tAtSec(c) {
    var s = 0;
    for (var i = 0; i < PACE.length; i++) {
      var a = PACE[i][0], b = i + 1 < PACE.length ? PACE[i + 1][0] : Infinity;
      var span = (b - a) * PACE[i][1];
      if (c <= s + span) return a + (c - s) / PACE[i][1];
      s += span;
    }
    return END;
  }
  function nearestStop(t) {
    var best = 0;
    for (var i = 1; i < STOPS.length; i++) if (Math.abs(STOPS[i] - t) < Math.abs(STOPS[best] - t)) best = i;
    return best;
  }
  // Locking the page (overflow: hidden on <html>) is what keeps one gesture
  // to one step: a browser can't scroll natively past several branches, even
  // when it delivers a wheel event that can't be cancelled.
  function lock(on) {
    on = !!on && stepMode();
    if (on !== locked) { locked = on; root.classList.toggle('locked', on); }
  }
  function syncLock() { lock(!glide && window.scrollY <= endY() + 2); }

  function goStop(i, instant) {
    i = clamp(i, 0, STOPS.length - 1);
    glide = null;
    if (deck && !instant && Math.abs(i - (tween ? tween.i : nearestStop(T))) > 1) {
      // A long jump on the phone would flick through every page on the way.
      // Cut to the moment the target page starts building instead.
      tween = null;
      T = Tt = i === 0 ? 0 : i === STOPS.length - 1 ? FINAL + 0.3 : STEP0 + i - 1 + 0.33;
      window.scrollTo({ top: yForT(T), behavior: 'instant' });
      if (viewport.animate) viewport.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
      if (i === 0) { syncLock(); return; }
    }
    if (instant) {
      tween = null;
      T = Tt = STOPS[i];
      window.scrollTo({ top: yForT(T), behavior: 'instant' });
      syncLock();
      return;
    }
    if (tween && tween.i === i) return;
    if (!tween && Math.abs(T - STOPS[i]) < 0.002) return;
    var c0 = secAt(T), c1 = secAt(STOPS[i]);
    var ms = Math.abs(c1 - c0) * 1000 * (c1 < c0 ? 0.8 : 1);   // rewinding is a little quicker
    tween = { i: i, c0: c0, c1: c1, t0: performance.now(), dur: clamp(ms, 320, 2600) };
    lock(true);
  }
  function step(dir) {
    goStop((tween ? tween.i : nearestStop(T)) + dir);
  }
  // advance the running step; keeps the page scroll in sync with it
  function tweenT(now) {
    var u = clamp((now - tween.t0) / tween.dur);
    var g = 0.5 * u + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * u));   // soft start and landing
    var t = tAtSec(tween.c0 + (tween.c1 - tween.c0) * g);
    if (u >= 1) { t = STOPS[tween.i]; tween = null; }
    Tt = t;
    var y = yForT(t);
    if (Math.abs(window.scrollY - y) > 0.5) window.scrollTo({ top: y, behavior: 'instant' });
    return t;
  }
  // from the whole map down to the sign-up section, in one move
  function afterY() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var a = $('#after');
    return a ? Math.min(max, a.getBoundingClientRect().top + window.scrollY) : max;
  }
  function glideDown() {
    glide = { y0: window.scrollY, y1: afterY(), t0: performance.now(), dur: 950 };
  }
  function glideY(now) {
    var u = clamp((now - glide.t0) / glide.dur);
    window.scrollTo({ top: lerp(glide.y0, glide.y1, ease(u)), behavior: 'instant' });
    if (u >= 1) { glide = null; syncLock(); }
  }
  function endY() { return yForT(END); }
  function atEnd() { return !tween && !glide && window.scrollY >= endY() - 3; }
  function busy() { return !!(tween || glide); }
  function releaseZoom() {
    if (override && !override.out) { override = { R: override.R, t0: performance.now(), out: true, g: override.g }; return true; }
    return false;
  }
  // the sign-up section scrolls normally; scrolling up out of it stops on the map
  function toEdge() {
    edgeAt = performance.now();
    window.scrollTo({ top: endY(), behavior: 'instant' });
    lock(true);
  }

  function bindStepping() {
    // Wheel and trackpad. A gesture is a run of wheel events; only a pause of
    // QUIET ms, or a change of direction, starts the next one. Each gesture
    // moves one step and the rest of it (a trackpad's momentum, a fast mouse
    // wheel) is spent. A new gesture during a step is ignored, unless it
    // reverses: then the step turns back.
    var wh = { last: -1e9, dir: 0, armed: true };
    window.addEventListener('wheel', function (e) {
      if (!stepMode() || e.ctrlKey) return;                 // ctrl+wheel is pinch-zoom
      var d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
      if (Math.abs(e.deltaX) > Math.abs(d)) return;         // sideways: the browser's back and forward swipes
      var now = e.timeStamp || performance.now();
      var dir = d > 0 ? 1 : d < 0 ? -1 : 0;
      if (dir) {
        if (now - wh.last > QUIET || dir !== wh.dir) wh.armed = true;
        wh.last = now; wh.dir = dir;
      }
      var y = window.scrollY, ey = endY();
      if (!busy() && y > ey + 2) {
        wh.armed = false;
        if (dir < 0 && y + d <= ey) { if (e.cancelable) e.preventDefault(); toEdge(); }
        return;
      }
      if (e.cancelable) e.preventDefault();
      if (!dir || !wh.armed) return;
      wh.armed = false;                                      // the rest of this gesture is spent
      if (glide) return;
      if (tween) {
        if (dir !== (tween.c1 > tween.c0 ? 1 : -1)) step(dir);
        return;
      }
      if (releaseZoom()) return;
      if (dir > 0 && atEnd()) { glideDown(); return; }
      step(dir);
    }, { passive: false });

    // Keys: ↓ PageDown Space forward, ↑ PageUp Shift+Space back, Home and End.
    // Each press is one step; holding a key doesn't run on.
    document.addEventListener('keydown', function (e) {
      if (!stepMode() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
      if (window.scrollY > endY() + 2 && !busy()) return;   // the sign-up section: the browser's own keys
      var k = e.key, dir = 0;
      if (k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) dir = 1;
      else if (k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) dir = -1;
      else if (k === 'Home') { e.preventDefault(); goStop(0); return; }
      else if (k === 'End') { e.preventDefault(); goStop(STOPS.length - 1); return; }
      if (!dir) return;
      e.preventDefault();
      if (e.repeat && busy()) return;
      if (glide) return;
      if (releaseZoom()) return;
      if (dir > 0 && atEnd()) { glideDown(); return; }
      step(dir);
    });

    // Touch screens wide enough for the map: one swipe, one step
    var tc = null;
    window.addEventListener('touchstart', function (e) {
      tc = stepMode() && e.touches.length === 1 ? { y: e.touches[0].clientY, done: false } : null;
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!tc || !stepMode()) return;
      var dy = tc.y - e.touches[0].clientY;                  // > 0: moving down the page
      if (window.scrollY > endY() + 2 && !busy()) return;
      if (e.cancelable) e.preventDefault();
      if (tc.done || Math.abs(dy) < 36) return;
      tc.done = true;
      if (glide || releaseZoom()) return;
      if (dy > 0 && atEnd()) { glideDown(); return; }
      step(dy > 0 ? 1 : -1);
    }, { passive: false });
    window.addEventListener('touchend', function () { tc = null; }, { passive: true });

    // The logo link goes back to the start, one move
    var brand = $('.brand');
    if (brand) brand.addEventListener('click', function (e) {
      if (!stepMode()) return;
      e.preventDefault();
      goStop(0);
    });

    // Anything else that moves the page: in the sign-up section it scrolls
    // freely; reaching the map from there stops on the whole map; on the map
    // (find-in-page, a link) it glides to the nearest step.
    var settle;
    window.addEventListener('scroll', function () {
      if (!stepMode() || busy()) return;
      var y = window.scrollY, ey = endY();
      if (y > ey + 2) { lock(false); return; }
      if (!locked || performance.now() - edgeAt < 700) {
        if (y < ey - 2) toEdge(); else lock(true);
        return;
      }
      clearTimeout(settle);
      settle = setTimeout(function () {
        if (busy() || !stepMode()) return;
        var y = window.scrollY;
        if (y > endY() + 2) return;
        var i = nearestStop(targetT());
        if (Math.abs(yForT(STOPS[i]) - y) > 2) goStop(i);
      }, 160);
    }, { passive: true });
  }

  // On a step only its branch is lit: the one before fades back to a ghost
  // while the camera moves on, and all of them light up again when the
  // whole map comes in.
  var SPOT_DIM = 0.14;
  var metas = $$('.meta');
  function spotlight(T) {
    var c = T < STEP0 ? -1 : Math.min(STEPS - 1, Math.floor(T - STEP0));
    var u = T - STEP0 - c;
    var back = ease(clamp((T - FINAL) / 0.6));
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i], s = +g.getAttribute('data-step'), v = 1;
      if (c >= 0) {
        if (s === c - 1) v = lerp(1, SPOT_DIM, easeOut(clamp(u / 0.35)));
        else if (s !== c) v = SPOT_DIM;
        v = lerp(v, 1, back);
      }
      if (Math.abs(v - g.__spot) > 0.003 || (v === 1 && g.__spot !== 1)) {
        g.__spot = v;
        g.style.setProperty('--spot', v.toFixed(3));
      }
    }
    // the intro's corner labels step back too
    var m = c < 0 ? 1 : lerp(c === 0 ? lerp(1, SPOT_DIM, easeOut(clamp(u / 0.35))) : SPOT_DIM, 1, back);
    for (var j = 0; j < metas.length; j++) metas[j].style.opacity = m.toFixed(3);
  }

  function hud(T) {
    var i = Math.floor(T - STEP0);
    var n, label;
    if (T < STEP0) { n = 0; label = 'Core'; }
    else if (T >= FINAL) { n = 12; label = 'All systems linked'; }
    else {
      n = i + 1;
      var tt = groups[i].querySelector('.tt');
      label = tt ? tt.textContent : '';
    }
    var nn = (n < 10 ? '0' : '') + n;
    if (progN.textContent !== nn) progN.textContent = nn;
    if (progL.textContent !== label) progL.textContent = label;
    root.style.setProperty('--prog', clamp((T - STEP0) / STEPS).toFixed(4));
  }

  /* ---------------- animated canvases ---------------- */
  var avatarCv = $('canvas[data-vis="avatar"]'), scanCv = $('canvas[data-vis="scan"]');
  var avatar = null, scan = null;
  function buildCanvases() {
    if (window.AYULVis) {
      avatar = avatarCv ? new window.AYULVis.Avatar(avatarCv) : null;
      scan = scanCv ? new window.AYULVis.Scan(scanCv) : null;
    }
    buildPictures();
  }
  // The photo frames: a live halftone scene on a canvas over each saved
  // picture (which stays visible underneath until the first frame lands).
  // Reduced motion keeps the saved pictures only.
  var pictures = [];
  function buildPictures() {
    pictures = [];
    if (still || !window.AYULScenes) return;
    $$('.ph img.stand').forEach(function (img) {
      var item = window.AYULScenes.byFile(img.getAttribute('src').replace(/^.*\/|\.png$/g, ''));
      if (!item) return;
      var cv = img.parentNode.querySelector('canvas.live');
      if (!cv) {
        cv = document.createElement('canvas');
        cv.className = 'live';
        cv.setAttribute('aria-hidden', 'true');
        img.insertAdjacentElement('afterend', cv);
      }
      cv.__w = null;
      pictures.push(new window.AYULScenes.Live(cv, item, 'assets/img/kiosk.png'));
    });
  }
  function figP(cv) {
    var f = cv.closest('[data-fx]');
    if (!f) return 1;
    return +(f.style.getPropertyValue('--p') || 0);
  }
  // only redraw a canvas while it is on camera (or on screen, in flow mode)
  function onCamera(cv) {
    if (deck) {
      var pg = cv.closest('.grp');
      return !pg || (pg.__vis || 0) > 0.01;
    }
    if (flow) {
      var b = cv.getBoundingClientRect();
      return b.bottom > 0 && b.top < window.innerHeight;
    }
    var r = cv.__w || (cv.__w = wpos(cv));
    var vx = -cam.tx / cam.s, vy = -cam.ty / cam.s, vw = AREA.w / cam.s, vh = AREA.h / cam.s;
    return r.x < vx + vw && r.x + r.w > vx && r.y < vy + vh && r.y + r.h > vy;
  }
  var lastCanvas = 0;
  function drawCanvases(now) {
    if (now - lastCanvas < 33) return;
    lastCanvas = now;
    var t = still ? 2.2 : now / 1000;
    if (avatar) { var pa = figP(avatarCv); if (pa > 0 && onCamera(avatarCv)) avatar.draw(t, pa); }
    if (scan) { var ps = figP(scanCv); if (ps > 0 && onCamera(scanCv)) scan.draw(t, ps); }
    for (var i = 0; i < pictures.length; i++) {
      var pc = pictures[i].cv;
      if (figP(pc) > 0 && onCamera(pc)) pictures[i].draw(t);
    }
  }

  /* ---------------- globe ---------------- */
  var gms = $$('.globe .gm');
  function globe(now) {
    var t = still ? 0.6 : now / 2400;
    gms.forEach(function (e, i) {
      e.setAttribute('rx', Math.abs(Math.cos(t + i * Math.PI / 3) * 10.5).toFixed(2));
    });
  }

  /* ---------------- frame ---------------- */
  function frame(now) {
    update(now, false);
    requestAnimationFrame(frame);
  }
  function update(now, snap) {
    var dt = Math.min(0.1, (now - (lastNow || now)) / 1000);
    lastNow = now;

    if (flow) { flowFrame(now); return; }

    if (glide) glideY(now);
    if (tween && !still) {
      T = tweenT(now);
    } else {
      Tt = targetT();
      T = (still || snap) ? Tt : T + (Tt - T) * (1 - Math.exp(-dt * 7));
      if (Math.abs(Tt - T) < 0.0005) T = Tt;
    }

    var intro = 1 - easeOut(clamp((T - INTRO) / (SHRINK_END - INTRO - 0.2)));
    root.style.setProperty('--intro', intro.toFixed(4));

    for (var i = 0; i < FX.length; i++) {
      var it = FX[i];
      applyFx(it, clamp((T - it.start) / it.dur));
    }
    if (deck) {
      deckFrame(T);
      hud(T);
      drawCanvases(now);
      globe(now);
      return;
    }
    applyWires(T, now);
    spotlight(T);
    hud(T);

    // camera + pointer drift
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 4));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 4));
    var R = camAt(T);
    if (override) {
      var k = ease(clamp((now - override.t0) / 700));
      if (override.out) k = 1 - k;
      if (override.out && k <= 0) override = null;
      else R = { cx: lerp(R.cx, override.R.cx, k), cy: lerp(R.cy, override.R.cy, k), w: lerp(R.w, override.R.w, k), h: lerp(R.h, override.R.h, k) };
    }
    applyCamera(R, still ? 0 : -pointer.sx * 7, still ? 0 : -pointer.sy * 5);
    world.style.setProperty('--mx', pointer.sx.toFixed(3));
    world.style.setProperty('--my', pointer.sy.toFixed(3));
    world.style.setProperty('--sway', still ? 0 : Math.sin(now / 3000) * 2.2);
    world.style.setProperty('--orbdot', clamp((T - INTRO - 0.8) * 3));
    orbitDot(now, T);

    // the chrome highlight follows the pointer
    if (spec) {
      spec.setAttribute('cx', (480 + pointer.sx * 380).toFixed(1));
      spec.setAttribute('cy', (80 + pointer.sy * 60).toFixed(1));
    }
    drawCanvases(now);
    globe(now);
  }
  // render the current scroll position immediately (used for still captures)
  window.AYUL = {
    render: function () { lastCanvas = 0; update(performance.now(), true); },
    go: function (i, instant) { goStop(i, instant); },
    state: function () { return { T: +T.toFixed(3), stop: tween ? tween.i : nearestStop(T), moving: busy(), locked: locked, y: Math.round(window.scrollY), stops: STOPS.length }; }
  };

  var orbDot = $('.orb-dot');
  var orbPath = orbDot ? orbDot.parentNode.querySelector('path') : null;
  function orbitDot(now, T) {
    if (!orbDot || !orbPath) return;
    var u = still ? 0.3 : (now / 7000) % 1;
    var L = orbPath.getTotalLength();
    var pt = orbPath.getPointAtLength(u * L);
    orbDot.setAttribute('cx', pt.x.toFixed(1));
    orbDot.setAttribute('cy', pt.y.toFixed(1));
  }

  /* ---------------- deck (phones and portrait screens) ---------------- */
  // One branch per screen, one swipe per step, on the same timeline T as the
  // map. The card stays put and pages change inside it. After the opening
  // the logo flies into a 12-point dial in the bottom bar, whose red hand
  // follows the story; at the end it flies out again into the middle of a
  // ring that links all twelve branches.
  var dial = null, dialNodes = [], dialArc = null, dialHand = null;
  var sys = null, sysRingO = null, sysWires = [], sysNodes = [], sysLabels = [];
  var DL = null, deckT = NaN;

  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function two(n) { return (n < 10 ? '0' : '') + n; }

  function setupDeck() {
    // the hover notes become each page's last line, revealed like the rest
    $$('.grp .more').forEach(function (m) {
      if (deck) m.setAttribute('data-fx', 'fade');
      else { m.removeAttribute('data-fx'); m.style.removeProperty('--p'); }
    });
    if (!deck) {
      // leaving the deck: hand everything back to the map's own styles
      groups.concat(sys ? [sys] : []).forEach(function (p) {
        ['--vis', '--dy', '--fit', '--top'].forEach(function (v) { p.style.removeProperty(v); });
        p.removeAttribute('data-off'); p.classList.remove('here'); p.__vis = null;
      });
      core.style.transform = ''; core.style.opacity = '';
      DL = null;
      return;
    }
    // on a touch screen the opening says swipe, not scroll
    var hint = $('.hint');
    if (hint && window.matchMedia('(pointer: coarse)').matches) hint.lastChild.textContent = 'Swipe up to unfold the system';
    if (dial) return;

    // the dial
    dial = svgEl('svg', { 'class': 'dial', viewBox: '-30 -30 60 60', 'aria-hidden': 'true' });
    dial.appendChild(svgEl('circle', { 'class': 'dial-ring', r: 22, pathLength: 1 }));
    dialArc = svgEl('circle', { 'class': 'dial-arc', r: 22, pathLength: 12, transform: 'rotate(-90)', 'stroke-dasharray': '0 12' });
    dial.appendChild(dialArc);
    for (var k = 0; k < STEPS; k++) {
      var a = (-90 + k * 30) * Math.PI / 180;
      var n = svgEl('circle', { 'class': 'dial-n', cx: (Math.cos(a) * 22).toFixed(2), cy: (Math.sin(a) * 22).toFixed(2), r: 0 });
      n.__st = ''; n.__r = -1;
      dial.appendChild(n);
      dialNodes.push(n);
    }
    dialHand = svgEl('line', { 'class': 'dial-hand', x1: 0, y1: -9.5, x2: 0, y2: -17 });
    dial.appendChild(dialHand);
    dial.appendChild(svgEl('use', { 'class': 'dial-core', href: '#lgw', x: -6.5, y: -2.9, width: 13, height: 5.8 }));
    var bar = $('.bar');
    bar.insertBefore(dial, bar.querySelector('.prog'));

    // the finale: every branch on one ring, each one a way back in
    sys = document.createElement('section');
    sys.className = 'sys';
    sys.setAttribute('aria-labelledby', 'tsys');
    var h = document.createElement('h2');
    h.className = 't'; h.id = 'tsys'; h.textContent = 'The whole system';
    sys.appendChild(h);
    var ringBox = document.createElement('div');
    ringBox.className = 'sys-ring';
    var ring = svgEl('svg', { viewBox: '-160 -160 320 320', 'aria-hidden': 'true' });
    sysRingO = svgEl('circle', { 'class': 'sys-o', r: 118, pathLength: 1 });
    ring.appendChild(sysRingO);
    var ix = document.createElement('ol');
    ix.className = 'sys-ix';
    groups.forEach(function (g, k) {
      var a = (-90 + k * 30) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      var w = svgEl('path', { 'class': 'sys-w', pathLength: 1, d: 'M' + (c * 64).toFixed(1) + ' ' + (s * 64).toFixed(1) + 'L' + (c * 111).toFixed(1) + ' ' + (s * 111).toFixed(1) });
      var n = svgEl('circle', { 'class': 'sys-n', cx: (c * 118).toFixed(1), cy: (s * 118).toFixed(1), r: 6.5 });
      var l = svgEl('text', { 'class': 'sys-l', x: (c * 141).toFixed(1), y: (s * 141).toFixed(1) });
      l.textContent = two(k + 1);
      ring.appendChild(w); ring.appendChild(n); ring.appendChild(l);
      sysWires.push(w); sysNodes.push(n); sysLabels.push(l);
      var li = document.createElement('li'), b = document.createElement('button'), no = document.createElement('span');
      b.type = 'button';
      b.setAttribute('data-go', k + 1);
      no.textContent = two(k + 1);
      b.appendChild(no);
      b.appendChild(document.createTextNode(g.querySelector('.tt').textContent));
      li.appendChild(b);
      ix.appendChild(li);
    });
    ringBox.appendChild(ring);
    sys.appendChild(ringBox);
    var eco = $('#eco .eco-box').cloneNode(true);
    ['data-fx', 'data-s', 'data-a', 'data-d', 'style'].forEach(function (a) { eco.removeAttribute(a); });
    sys.appendChild(eco);
    sys.appendChild(ix);
    var next = document.createElement('p');
    next.className = 'sys-next';
    next.textContent = 'Next: early access';
    sys.appendChild(next);
    world.appendChild(sys);
    sys.addEventListener('click', function (e) {
      var b = e.target.closest('[data-go]');
      if (b) goStop(+b.getAttribute('data-go'));
    });
  }

  // Fit each page to the screen, and measure where the logo flies.
  function deckLayout() {
    if (!deck || !sys) return;
    var vw = viewport.clientWidth, vh = viewport.clientHeight;
    groups.concat([sys]).forEach(function (p) {
      p.style.setProperty('--fit', '1');
      var h = Math.max(1, p.offsetHeight);
      // shrink to fit a short phone; on a tablet, grow a little into the room
      var k = Math.min(1.3, (vh - 10) / h, vw / Math.max(1, p.offsetWidth));
      var top = Math.max(0, (vh - h * k) * 0.42);
      p.style.setProperty('--fit', k.toFixed(4));
      p.style.setProperty('--top', top.toFixed(1) + 'px');
      p.__k = k; p.__top = top;
    });
    var vr = viewport.getBoundingClientRect(), dr = dial.getBoundingClientRect();
    var ring = sys.querySelector('.sys-ring');
    var cw = core.offsetWidth || 1;
    DL = {
      cw: cw, ch: core.offsetHeight,
      hero: [vw / 2, vh * 0.45],
      dial: [dr.left + dr.width / 2 - vr.left, dr.top + dr.height / 2 - vr.top],
      ring: [vw / 2, sys.__top + (ring.offsetTop + ring.offsetHeight / 2) * sys.__k],
      kDial: (dr.width * 0.44) / cw,
      kRing: (ring.offsetWidth * sys.__k * 0.36) / cw
    };
    deckT = NaN;
  }

  function setPage(p, v, dy) {
    if (p.__vis != null && Math.abs(v - p.__vis) < 0.002 && Math.abs(dy - p.__dy) < 0.1) return;
    p.__vis = v; p.__dy = dy;
    p.style.setProperty('--vis', v.toFixed(3));
    p.style.setProperty('--dy', dy.toFixed(1) + 'px');
    p.classList.toggle('here', v > 0.6);
    if (v < 0.002) p.setAttribute('data-off', ''); else p.removeAttribute('data-off');
  }
  function setP(el, v) {
    v = +v.toFixed(3);
    if (el.__p !== v) { el.__p = v; el.style.setProperty('--p', v); }
  }

  function deckFrame(T) {
    if (!DL) deckLayout();
    if (!DL || T === deckT) return;
    deckT = T;

    // pages: the one before slides up and away as the next comes in
    for (var i = 0; i < groups.length; i++) {
      var a = STEP0 + i;
      var inn = ease(clamp((T - a) / 0.32)), out = ease(clamp((T - a - 1) / 0.3));
      setPage(groups[i], inn * (1 - out), (1 - inn) * 34 - out * 34);
    }
    var sv = ease(clamp((T - FINAL - 0.08) / 0.3));
    setPage(sys, sv, (1 - sv) * 34);

    // the logo: hero → into the dial → out into the ring
    var f = ease(clamp((T - INTRO) / (STEP0 - INTRO)));
    var g = ease(clamp((T - FINAL - 0.05) / 0.5));
    var P, k, o;
    if (T < FINAL) {
      P = [lerp(DL.hero[0], DL.dial[0], f), lerp(DL.hero[1], DL.dial[1], f)];
      k = Math.exp(lerp(0, Math.log(DL.kDial), f));
      o = 1 - clamp((f - 0.82) / 0.18);
    } else {
      P = [lerp(DL.dial[0], DL.ring[0], g), lerp(DL.dial[1], DL.ring[1], g)];
      k = Math.exp(lerp(Math.log(DL.kDial), Math.log(DL.kRing), g));
      o = clamp(g / 0.25);
    }
    core.style.transform = 'translate(' + (P[0] - DL.cw / 2).toFixed(1) + 'px,' + (P[1] - DL.ch / 2).toFixed(1) + 'px) scale(' + k.toFixed(4) + ')';
    core.style.opacity = o.toFixed(3);

    // the dial: draws in as the logo lands, then its hand follows the pages
    var din = clamp((T - 1.3) / 0.9);
    var p;
    if (T < STEP0) p = 0;
    else if (T >= FINAL) p = STEPS - 1;
    else {
      var c = Math.floor(T - STEP0), u = T - STEP0 - c;
      p = c === 0 ? 0 : c - 1 + ease(clamp(u / 0.35));
    }
    var cur = T < STEP0 ? -1 : T >= FINAL ? STEPS : Math.round(p);
    dial.style.setProperty('--din', din.toFixed(3));
    dialArc.setAttribute('stroke-dasharray', (T < STEP0 ? 0 : T >= FINAL ? lerp(STEPS - 1, STEPS, g) : p).toFixed(3) + ' 12');
    dialHand.setAttribute('transform', 'rotate(' + (p * 30).toFixed(2) + ')');
    dialHand.style.opacity = (clamp((T - STEP0 + 0.4) / 0.4) * (1 - g)).toFixed(3);
    for (var j = 0; j < dialNodes.length; j++) {
      var nd = dialNodes[j];
      var st = j < cur ? 'done' : j === cur ? 'on' : '';
      var r = clamp(din * 14 - j) * (st === 'on' ? 3.6 : 2.3);
      if (st !== nd.__st) { nd.__st = st; nd.setAttribute('class', 'dial-n' + (st ? ' ' + st : '')); }
      if (Math.abs(r - nd.__r) > 0.01) { nd.__r = r; nd.setAttribute('r', r.toFixed(2)); }
    }

    // the finale ring: outline, then each thread, then its node
    setP(sysRingO, clamp((T - FINAL - 0.1) / 0.35));
    for (var w = 0; w < sysWires.length; w++) {
      var t0 = FINAL + 0.22 + w * 0.022;
      setP(sysWires[w], clamp((T - t0) / 0.18));
      setP(sysNodes[w], easeOut(clamp((T - t0 - 0.1) / 0.12)));
      setP(sysLabels[w], clamp((T - t0 - 0.1) / 0.12));
    }
    sys.style.setProperty('--ix', ease(clamp((T - FINAL - 0.38) / 0.3)).toFixed(3));
  }
  window.addEventListener('load', function () { if (deck) deckLayout(); });

  /* ---------------- flow mode (phones and portrait screens, reduced motion) ---------------- */
  var spine = null;
  function setupFlow() {
    if (!spine) {
      spine = document.createElement('div');
      spine.className = 'spine';
      spine.innerHTML = '<i></i>';
      viewport.insertBefore(spine, viewport.firstChild);
    }
  }
  function flowFrame(now) {
    var vh = window.innerHeight;
    var y = window.scrollY;
    var hero = clamp(y / (vh * 0.85));
    root.style.setProperty('--intro', (1 - easeOut(hero)).toFixed(4));
    root.style.setProperty('--hero', (1 - 0.32 * easeOut(hero)).toFixed(4));
    var shrinkT = still ? SHRINK_END : INTRO + hero * (SHRINK_END - INTRO);

    var gT = {};
    groups.forEach(function (g) {
      var s = +g.getAttribute('data-step');
      var r = g.getBoundingClientRect();
      var local = still ? 1 : clamp((vh * 0.92 - r.top) / (vh * 0.55));
      gT[s] = stepStart(s) + 0.3 + local * 0.75;
      g.style.setProperty('--gp', clamp(local * 2.5).toFixed(3));
    });
    for (var i = 0; i < FX.length; i++) {
      var it = FX[i];
      var t = it.step === -1 ? shrinkT : (gT[it.step] != null ? gT[it.step] : END);
      applyFx(it, clamp((t - it.start) / it.dur));
    }
    var vr = viewport.getBoundingClientRect();
    if (spine) spine.style.setProperty('--spine', clamp((vh * 0.7 - vr.top) / vr.height).toFixed(4));
    drawCanvases(now);
    globe(now);
  }

  /* ---------------- hover, focus, click-to-zoom ---------------- */
  function revealedEnough(g) {
    if (flow) return true;
    var s = +g.getAttribute('data-step');
    return T >= stepStart(s) + 0.7;
  }
  function focusGroup(g, on) {
    if (deck) return;
    var n = +g.id.slice(1);
    if (on && !revealedEnough(g)) return;
    g.classList.toggle('on', on);
    world.classList.toggle('focus', on);
    WIRES.forEach(function (w) {
      if (!w.path) return;
      var hit = on && w.g === n;
      w.path.classList.toggle('on', hit);
      w.hot = hit;
    });
  }
  function coreHot(on) {
    if (deck || flow) return;
    WIRES.forEach(function (w) { if (w.g && w.path) { w.path.classList.toggle('on', on && w.last === 1); w.hot = on; } });
  }

  function bindInteractions() {
    groups.forEach(function (g) {
      g.setAttribute('tabindex', '0');
      g.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') focusGroup(g, true); });
      g.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') focusGroup(g, false); });
      g.addEventListener('focus', function () {
        if (!flow && !still && !revealedEnough(g)) {
          // keyboard: step the story to this branch so the camera takes you there
          goStop(+g.getAttribute('data-step') + 1);
        }
        focusGroup(g, true);
      });
      g.addEventListener('blur', function () { focusGroup(g, false); });
      g.addEventListener('click', function () {
        if (flow) { g.classList.toggle('on'); return; }
        if (deck) return;
        if (T < FINAL + 0.5) return;
        if (override && override.g === g && !override.out) { override = { R: override.R, t0: performance.now(), out: true, g: g }; return; }
        override = { R: stepRect(g), t0: performance.now(), out: false, g: g, y: window.scrollY };
      });
    });
    core.addEventListener('pointerenter', function () { coreHot(true); });
    core.addEventListener('pointerleave', function () { coreHot(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && override && !override.out) override = { R: override.R, t0: performance.now(), out: true, g: override.g };
    });
    window.addEventListener('scroll', function () {
      if (override && !override.out && Math.abs(window.scrollY - override.y) > 40) override = { R: override.R, t0: performance.now(), out: true, g: override.g };
    }, { passive: true });

    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (flow || deck || e.pointerType === 'touch') return;
      var vx = e.clientX - AREA.x, vy = e.clientY - AREA.y;
      var inside = vx >= 0 && vy >= 0 && vx <= AREA.w && vy <= AREA.h;
      coords.classList.toggle('on', inside && T > INTRO + 0.6);
      if (inside) {
        var wx = (vx - cam.tx) / cam.s, wy = (vy - cam.ty) / cam.s;
        coords.textContent = 'X ' + pad4(wx) + '  Y ' + pad4(wy);
        coords.style.transform = 'translate(' + (e.clientX - r.left + 14) + 'px,' + (e.clientY - r.top + 14) + 'px)';
      }
    });
    card.addEventListener('pointerleave', function () { pointer.x = 0; pointer.y = 0; coords.classList.remove('on'); });
  }
  function pad4(v) { v = Math.max(0, Math.round(v)); return ('0000' + v).slice(-4); }

  /* ---------------- early-access form ---------------- */
  // Each sign-up goes to Web3Forms, which emails it to the address the
  // access key was made for. The key is meant to be public; the inbox
  // address itself never appears in the page.
  (function form() {
    var f = $('#early');
    if (!f) return;
    var input = $('#em'), msg = $('#earlyMsg'), btn = f.querySelector('button[type="submit"]');
    var trap = f.querySelector('.hp input');
    var label = btn.textContent;
    var DONE = 'ayul-early-access';
    function say(t, bad) { msg.textContent = t; msg.classList.toggle('bad', !!bad); }
    function busy(on) {
      btn.disabled = on;
      btn.textContent = on ? 'Joining…' : label;
      f.setAttribute('aria-busy', on ? 'true' : 'false');
    }
    function done(v) {
      say('You’re on the list. We’ll write when AYUL is ready.');
      f.reset();
      try { localStorage.setItem(DONE, v.toLowerCase()); } catch (e) { }
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return;
      var v = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        input.setAttribute('aria-invalid', 'true');
        say('Enter an email address, like name@example.com.', true);
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      // a field people never see: if it's filled in, a bot sent this
      if (trap && trap.value) { done(v); return; }
      var had = null;
      try { had = localStorage.getItem(DONE); } catch (e) { }
      if (had && had === v.toLowerCase()) { say('You’re already on the list. We’ll write when AYUL is ready.'); return; }
      if (!CONFIG.formKey) { say('Sign-ups open closer to launch. This preview isn’t connected to a list yet.'); return; }
      busy(true);
      say('');
      fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          access_key: CONFIG.formKey,
          subject: 'New AYUL early-access sign-up: ' + v,
          from_name: 'AYUL website',
          email: v,
          replyto: v,
          page: location.href.split('#')[0]
        })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok && j.success) { done(v); return; }
          if (r.status === 429) { say('Too many sign-ups at once. Wait a minute and try again.', true); return; }
          // the service turned it down (a wrong access key, for one): say so for whoever runs the site
          if (window.console) console.warn('AYUL sign-up rejected (' + r.status + '):', j.message || (j.body && j.body.message) || j.error || j);
          say('That didn’t go through. Try again in a moment.', true);
        });
      }).catch(function () {
        say('That didn’t go through. Check your connection and try again.', true);
      }).then(function () { busy(false); });
    });
  })();

  /* ---------------- boot ---------------- */
  function layoutName() { return deck ? 'deck' : flow ? 'flow' : 'map'; }
  function rebuild() {
    phone = FLOWQ.matches;
    deck = phone && !still;
    flow = phone && still;
    PACE = deck ? PACE_DECK : PACE_MAP;
    if (avatarCv) avatarCv.__w = null;
    if (scanCv) scanCv.__w = null;
    body.classList.toggle('flow-mode', flow);
    body.classList.toggle('deck-mode', deck);
    body.classList.toggle('still', still);
    setScrollLength();
    if (flow) setupFlow();
    setupDeck();
    measure();
    register();
    if (!flow && !deck) { buildWires(); buildCamera(); }
    FX.forEach(function (it) { it.last = -1; });
    groups.forEach(function (g) { g.__spot = -1; g.style.removeProperty('--spot'); });
    buildCanvases();
    if (deck) deckLayout();
  }

  var resizeT;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      var was = layoutName();
      rebuild();
      if (was !== layoutName()) { window.scrollTo(0, 0); T = Tt = 0; tween = null; glide = null; syncLock(); }
      // keep the current step framed when the window changes size
      else if (stepMode() && !tween && window.scrollY <= endY() + 40) goStop(nearestStop(T), true);
      syncLock();
    }, 120);
  });

  function start() {
    rebuild();
    bindInteractions();
    bindStepping();
    T = targetT();
    syncLock();
    // a reload can land between steps: settle on the nearest one
    if (stepMode() && window.scrollY < endY() - 3) goStop(nearestStop(T), true);
    requestAnimationFrame(frame);
    setTimeout(function () { body.classList.add('ready'); }, 60);
  }
  if (document.fonts && document.fonts.ready) {
    var go = false;
    var once = function () { if (!go) { go = true; start(); } };
    document.fonts.ready.then(once);
    setTimeout(once, 1500);
  } else {
    start();
  }
})();
