/* AYUL — coming soon.
   Threads are data: every element with data-node is a node, and
   data-from="parent[#knot][>side][:style]" declares a connection.
   Styles: main, red (default), spine, ink, flow, grey, heal. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Configuration: fill these in before launch.
     ------------------------------------------------------------------ */
  var CONFIG = {
    // POST endpoint for the early-access form. It receives JSON {email}.
    // Leave empty and the form explains that sign-ups aren't connected yet.
    formEndpoint: '',
    links: {
      email: 'mailto:hello@ayul.example',
      instagram: '#',
      youtube: '#',
      linkedin: '#',
      x: '#'
    }
  };

  var doc = document;
  var root = doc.documentElement;
  var board = doc.getElementById('board');
  var svg = doc.getElementById('threads');
  var NS = 'http://www.w3.org/2000/svg';
  var params = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STILL = reduce || params.has('still');
  var desktopMQ = matchMedia('(min-width: 1180px)');
  var mapZone = doc.getElementById('map');

  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------------- unit ---------------- */
  function setUnit() { root.style.setProperty('--u', (root.clientWidth / 1440) + 'px'); }
  setUnit();

  /* ---------------- config links ---------------- */
  $$('[data-config]').forEach(function (a) {
    var v = CONFIG.links[a.dataset.config];
    if (v) a.setAttribute('href', v);
  });

  /* ---------------- nodes + links ---------------- */
  var nodes = new Map();
  $$('[data-node]').forEach(function (el) { nodes.set(el.dataset.node, el); });

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

  var links = [];
  $$('[data-from]').forEach(function (el) {
    el.dataset.from.trim().split(/\s+/).forEach(function (spec) {
      var m = spec.match(/^([\w-]+)(?:#([\w-]+))?(?:>([tblr]))?(?::([\w-]+))?$/);
      if (!m) return;
      if (!nodes.has(m[1])) { console.warn('[ayul] unknown node', m[1]); return; }
      links.push({
        from: m[1], knot: m[2] || null, side: m[3] || null, style: m[4] || 'red',
        to: el.dataset.node, toEl: el, zone: el.closest('.zone'),
        bend: (hash(m[1] + '>' + el.dataset.node) - 0.5) * 0.7
      });
    });
  });

  // depth inside a zone (for staggered drawing)
  links.forEach(function (L) {
    var d = 0, cur = L.from, guard = 0;
    while (guard++ < 12) {
      var up = links.filter(function (k) { return k.to === cur && k.zone === L.zone && k.style !== 'spine'; })[0];
      if (!up) break;
      d++; cur = up.from;
    }
    L.depth = L.style === 'spine' ? 0 : d + (L.zone === mapZone ? 0 : 1);
  });

  /* ---------------- svg setup ---------------- */
  var defs = doc.createElementNS(NS, 'defs');
  defs.innerHTML = '<marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M1 1.5L9 5L1 8.5" fill="none" stroke="#000" stroke-width="1.3"/></marker>';
  svg.appendChild(defs);

  function mk(tag, cls) { var e = doc.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); svg.appendChild(e); return e; }

  links.forEach(function (L, i) {
    var cls = L.style;
    if (L.style === 'heal') {
      L.base = mk('path', 'heal-base fade');
      L.path = mk('path', 'heal draw');
    } else if (L.style === 'grey') {
      L.path = mk('path', 'grey fade');
    } else {
      L.path = mk('path', cls + ' draw');
    }
    if (L.style === 'flow') L.path.setAttribute('marker-end', 'url(#arw)');
    if (L.style === 'ink') L.dotEl = mk('circle', 'end-dot fade');
    L.index = i;
  });

  /* ---------------- geometry ---------------- */
  var B;
  function box(el) { var r = el.getBoundingClientRect(); return { x: r.left - B.left, y: r.top - B.top, w: r.width, h: r.height }; }
  function centre(b) { return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
  function visible(el) { return el.getClientRects().length > 0; }
  function defaultKnot(el) { return el.querySelector(':scope > .knot.bead, :scope > [data-a="knot"]'); }

  function autoSide(b, p, mobile) {
    var c = centre(b), dx = p.x - c.x, dy = p.y - c.y;
    if (mobile) {
      if (dy > b.h / 2 + 4) return 'b';
      if (dy < -b.h / 2 - 4) return 't';
      return dx < 0 ? 'l' : 'r';
    }
    if (Math.abs(dy) / (b.h / 2 + 1) > Math.abs(dx) / (b.w / 2 + 1)) return dy < 0 ? 't' : 'b';
    return dx < 0 ? 'l' : 'r';
  }
  function sidePoint(b, s, p) {
    var ins = 0.2;
    if (s === 't') return { x: clamp(p.x, b.x + b.w * ins, b.x + b.w * (1 - ins)), y: b.y, nx: 0, ny: -1 };
    if (s === 'b') return { x: clamp(p.x, b.x + b.w * ins, b.x + b.w * (1 - ins)), y: b.y + b.h, nx: 0, ny: 1 };
    if (s === 'l') return { x: b.x, y: clamp(p.y, b.y + b.h * ins, b.y + b.h * (1 - ins)), nx: -1, ny: 0 };
    return { x: b.x + b.w, y: clamp(p.y, b.y + b.h * ins, b.y + b.h * (1 - ins)), nx: 1, ny: 0 };
  }
  function endpoint(el, knotName, side, other, mobile) {
    if (mobile) side = null;
    var k = knotName ? el.querySelector('[data-a="' + knotName + '"]') : (side ? null : defaultKnot(el));
    if (k && mobile && k.dataset.dir === 'up') k = null;
    if (k && visible(k)) {
      var kb = box(k);
      return { x: kb.x + kb.w / 2, y: kb.y + kb.h / 2, knot: true, dir: k.dataset.dir || null };
    }
    var b = box(el);
    return sidePoint(b, side || autoSide(b, other, mobile), other);
  }
  function knotDir(p, q, bend) {
    var vx = q.x - p.x, vy = q.y - p.y, l = Math.hypot(vx, vy) || 1;
    vx /= l; vy /= l;
    if (p.dir === 'up') { vx *= 0.45; vy = vy * 0.45 - 0.6; l = Math.hypot(vx, vy); vx /= l; vy /= l; }
    var c = Math.cos(bend), s = Math.sin(bend);
    return { x: vx * c - vy * s, y: vx * s + vy * c };
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function curve(a, b, bend, tight) {
    var dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    var k = clamp(dist * (tight ? 0.3 : 0.44), 14, 560);
    var ua = a.knot ? knotDir(a, b, bend) : { x: a.nx, y: a.ny };
    var ub = b.knot ? knotDir(b, a, -bend) : { x: b.nx, y: b.ny };
    return 'M' + f(a.x) + ' ' + f(a.y) +
      'C' + f(a.x + ua.x * k) + ' ' + f(a.y + ua.y * k) + ' ' +
      f(b.x + ub.x * k) + ' ' + f(b.y + ub.y * k) + ' ' + f(b.x) + ' ' + f(b.y);
  }
  // mobile: long connections run down a spine in the left gutter, then branch in
  function gutter(a, tb) {
    var gx = 9, ex = tb.x, ey = tb.y + Math.min(18, tb.h / 2);
    return 'M' + f(a.x) + ' ' + f(a.y) +
      'C' + f(a.x) + ' ' + f(a.y + 40) + ' ' + gx + ' ' + f(a.y + 24) + ' ' + gx + ' ' + f(a.y + 74) +
      'L' + gx + ' ' + f(ey - 30) +
      'C' + gx + ' ' + f(ey - 8) + ' ' + f(gx + 4) + ' ' + f(ey) + ' ' + f(ex) + ' ' + f(ey);
  }

  // mobile: the problem fragments hang off a rail on the right that runs down into AYUL
  function gutterR(a, tb, W) {
    var gx = W - 8, ex = tb.x + tb.w, ey = tb.y + Math.min(18, tb.h / 2);
    return 'M' + f(a.x) + ' ' + f(a.y) +
      'C' + f(a.x) + ' ' + f(a.y - 40) + ' ' + f(gx) + ' ' + f(a.y - 20) + ' ' + f(gx) + ' ' + f(a.y - 70) +
      'L' + f(gx) + ' ' + f(ey + 30) +
      'C' + f(gx) + ' ' + f(ey + 8) + ' ' + f(gx - 4) + ' ' + f(ey) + ' ' + f(Math.min(ex + 6, gx - 6)) + ' ' + f(ey);
  }

  function layout() {
    B = board.getBoundingClientRect();
    var W = B.width, H = B.height;
    svg.setAttribute('viewBox', '0 0 ' + f(W) + ' ' + f(H));
    var mobile = !desktopMQ.matches;
    var vh = window.innerHeight;
    links.forEach(function (L) {
      var fromEl = nodes.get(L.from), toEl = L.toEl;
      var show = visible(fromEl) && visible(toEl);
      var d = '';
      if (show) {
        var tc = centre(box(toEl));
        var a = endpoint(fromEl, L.knot, null, tc, mobile);
        var b = endpoint(toEl, null, L.side, a, mobile);
        if (!a.knot) a = endpoint(fromEl, L.knot, null, b, mobile);
        var dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (mobile && L.style === 'heal') {
          d = gutterR(a, box(toEl), W);
        } else if (mobile && b.y - a.y > 160 && (L.style === 'spine' || L.style === 'main' || b.y - a.y > 520)) {
          d = gutter(a, box(toEl));
        } else if (mobile && (Math.abs(b.y - a.y) > vh * 1.4 || (L.style === 'ink' && dist > 320))) {
          d = '';
        } else {
          d = curve(a, b, L.bend, L.style === 'flow' || L.style === 'ink');
        }
        if (L.dotEl && d) { L.dotEl.setAttribute('cx', f(a.x)); L.dotEl.setAttribute('cy', f(a.y)); L.dotEl.setAttribute('r', 2.6); }
      }
      [L.path, L.base].forEach(function (p) {
        if (!p) return;
        if (!d) { p.setAttribute('d', ''); p.style.display = 'none'; return; }
        p.style.display = '';
        p.setAttribute('d', d);
      });
      if (L.dotEl) L.dotEl.style.display = d ? '' : 'none';
      if (d && L.path.classList.contains('draw')) {
        var len = Math.ceil(L.path.getTotalLength()) + 2;
        L.path.style.setProperty('--len', len);
      }
    });
  }

  var raf = 0;
  function relayout() { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); }

  /* ---------------- drawing / reveal ---------------- */
  function drawLink(L, delay, dur) {
    [L.path, L.base, L.dotEl].forEach(function (p) {
      if (!p) return;
      var dd = delay;
      if (p === L.path && L.style === 'heal') dd = delay + 0.9;
      if (p === L.dotEl) dd = delay + 0.6;
      p.style.setProperty('--d', (STILL ? 0 : dd) + 's');
      if (dur) p.style.setProperty('--dur', dur + 's');
      if (STILL) p.style.transition = 'none';
      p.classList.add('drawn');
    });
    L.drawn = true;
  }

  function revealZone(z) {
    var zl = links.filter(function (L) { return L.zone === z && !L.drawn; });
    zl.sort(function (a, b) { return a.depth - b.depth || a.index - b.index; });
    var perDepth = {};
    zl.forEach(function (L) {
      var i = perDepth[L.depth] = (perDepth[L.depth] || 0) + 1;
      var delay = L.style === 'spine' ? 0 : 0.25 + L.depth * 0.45 + (i - 1) * 0.06;
      drawLink(L, delay, L.style === 'spine' ? 1.6 : null);
    });
    $$('.strike', z).forEach(function (s) { s.classList.add('go'); });
  }

  /* ---------------- figures ---------------- */
  var fig = window.AYULFigure;
  var heroFigure = doc.querySelector('.figure');
  var heroImg = heroFigure && heroFigure.querySelector('.hero-photo');
  var heroCanvas = heroFigure && heroFigure.querySelector('canvas');

  function renderAvatars() {
    $$('canvas[data-figure^="avatar"]').forEach(function (c) { fig.render(c); });
  }
  function renderHero(animate, delay) {
    if (!heroCanvas || heroFigure.classList.contains('has-photo')) return;
    fig.render(heroCanvas, { animate: animate, delay: delay || 0, duration: 1500 });
  }
  function heroPhotoReady(cb) {
    if (!heroImg) return cb(false);
    if (heroImg.complete) return cb(heroImg.naturalWidth > 0);
    heroImg.addEventListener('load', function () { cb(true); }, { once: true });
    heroImg.addEventListener('error', function () { cb(false); }, { once: true });
  }

  /* ---------------- intro ---------------- */
  function intro() {
    var mapLinks = links.filter(function (L) { return L.zone === mapZone; });
    if (STILL) {
      renderHero(false);
      mapLinks.forEach(function (L) { drawLink(L, 0); });
      return;
    }
    root.classList.add('js-intro');
    var pre = $$('.z-map > .n').filter(function (n) { return !n.matches('.hdr, .status, .figure'); });
    pre.forEach(function (n) { n.classList.add('pre'); });

    heroPhotoReady(function (hasPhoto) {
      if (hasPhoto) heroFigure.classList.add('has-photo');
      else renderHero(true, 150);

      var base = hasPhoto ? 0.3 : 0.9;
      var perDepth = {};
      mapLinks.sort(function (a, b) { return a.depth - b.depth || a.index - b.index; });
      var arrive = {};
      mapLinks.forEach(function (L) {
        var i = perDepth[L.depth] = (perDepth[L.depth] || 0) + 1;
        var delay = base + L.depth * 0.85 + (i - 1) * 0.1;
        drawLink(L, delay, 1.05);
        arrive[L.to] = Math.min(arrive[L.to] || 99, delay + 0.7);
      });
      setTimeout(function () {
        pre.forEach(function (n) {
          var id = n.dataset.node;
          var d = (id && arrive[id] != null) ? arrive[id] : base + 2.2;
          n.style.setProperty('--d', d + 's');
          n.classList.add('in');
        });
      }, 30);
    });
  }

  /* ---------------- hover: trace a node's thread ---------------- */
  var hotLinks = [], hotNodes = [];
  function related(id) {
    var set = new Set(), frontier = [id], seen = new Set([id]), guard = 0;
    while (frontier.length && guard++ < 20) {
      var next = [];
      frontier.forEach(function (n) {
        links.forEach(function (L) {
          if (L.to === n && !set.has(L)) {
            set.add(L);
            if (L.style !== 'spine' && !seen.has(L.from)) { seen.add(L.from); next.push(L.from); }
          }
        });
      });
      frontier = next;
    }
    links.forEach(function (L) { if (L.from === id) set.add(L); });
    return set;
  }
  function clearHot() {
    hotLinks.forEach(function (L) { [L.path, L.base, L.dotEl].forEach(function (p) { if (p) p.classList.remove('hot'); }); });
    hotNodes.forEach(function (n) { n.classList.remove('is-linked'); });
    doc.querySelectorAll('.is-hot').forEach(function (n) { n.classList.remove('is-hot'); });
    svg.classList.remove('hovering');
    hotLinks = []; hotNodes = [];
  }
  function setHot(el) {
    clearHot();
    if (!el) return;
    var id = el.dataset.node;
    var set = related(id);
    if (!set.size) return;
    el.classList.add('is-hot');
    set.forEach(function (L) {
      hotLinks.push(L);
      [L.path, L.base, L.dotEl].forEach(function (p) { if (p) p.classList.add('hot'); });
      [nodes.get(L.from), L.toEl].forEach(function (n) {
        if (n && n !== el && hotNodes.indexOf(n) < 0) { n.classList.add('is-linked'); hotNodes.push(n); }
      });
    });
    svg.classList.add('hovering');
  }
  var current = null;
  function onOver(e) {
    var el = e.target.closest && e.target.closest('[data-node]');
    if (el === current) return;
    current = el;
    setHot(el);
  }
  board.addEventListener('pointerover', function (e) { if (e.pointerType !== 'touch') onOver(e); });
  board.addEventListener('pointerleave', function () { current = null; clearHot(); });
  board.addEventListener('focusin', onOver);
  board.addEventListener('focusout', function (e) { if (!board.contains(e.relatedTarget)) { current = null; clearHot(); } });

  /* ---------------- detail panel ---------------- */
  var panel = doc.getElementById('panel');
  var panelBody = doc.getElementById('panel-body');
  var scrim = doc.getElementById('scrim');
  var closeBtn = doc.getElementById('panel-x');
  var lastFocus = null;

  function openPanel(id) {
    var tpl = doc.getElementById('tpl-' + id);
    if (!tpl) return;
    panelBody.replaceChildren(tpl.content.cloneNode(true));
    lastFocus = doc.activeElement;
    panel.hidden = false; scrim.hidden = false;
    board.inert = true;
    doc.body.style.overflow = 'hidden';
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      panel.classList.add('open'); scrim.classList.add('open');
    }); });
    closeBtn.focus({ preventScroll: true });
  }
  function closePanel(then) {
    panel.classList.remove('open'); scrim.classList.remove('open');
    board.inert = false;
    doc.body.style.overflow = '';
    setTimeout(function () {
      panel.hidden = true; scrim.hidden = true;
      if (then) then(); else if (lastFocus) lastFocus.focus({ preventScroll: true });
    }, STILL ? 0 : 420);
  }
  $$('[data-open]').forEach(function (b) {
    b.addEventListener('click', function (e) { e.stopPropagation(); openPanel(b.dataset.open); });
  });
  $$('.q[data-panel]').forEach(function (q) {
    q.addEventListener('click', function () { openPanel(q.dataset.panel); });
  });
  closeBtn.addEventListener('click', function () { closePanel(); });
  scrim.addEventListener('click', function () { closePanel(); });
  doc.addEventListener('keydown', function (e) {
    if (panel.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closePanel(); }
    if (e.key === 'Tab') {
      var f = $$('a[href], button, input, [tabindex]:not([tabindex="-1"])', panel);
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  panel.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    var target = doc.querySelector(a.getAttribute('href'));
    closePanel(function () {
      if (!target) return;
      target.scrollIntoView({ behavior: STILL ? 'auto' : 'smooth', block: 'start' });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    });
  });

  /* ---------------- cursor crosshair with board coordinates ---------------- */
  if (matchMedia('(pointer: fine)').matches && !reduce) {
    var cur = doc.createElement('div');
    cur.className = 'cursor';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<span></span>';
    doc.body.appendChild(cur);
    var label = cur.firstChild;
    var tx = 0, ty = 0, cx = 0, cy = 0, moving = false;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY;
      cur.classList.add('on');
      if (!moving) { moving = true; requestAnimationFrame(step); }
      var u = root.clientWidth / 1440;
      var bx = Math.round((e.pageX) / u), by = Math.round((e.pageY - board.offsetTop) / u);
      label.textContent = 'x ' + String(bx).padStart(4, '0') + '  y ' + String(Math.max(0, by)).padStart(5, '0');
    });
    doc.addEventListener('pointerleave', function () { cur.classList.remove('on'); });
    function step() {
      cx += (tx - cx) * 0.35; cy += (ty - cy) * 0.35;
      cur.style.transform = 'translate(' + cx + 'px,' + cy + 'px)';
      if (Math.abs(tx - cx) > 0.2 || Math.abs(ty - cy) > 0.2) requestAnimationFrame(step); else moving = false;
    }
  }

  /* ---------------- IST clock ---------------- */
  var ist = doc.getElementById('ist');
  if (ist) {
    var fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    var tick = function () { ist.textContent = fmt.format(new Date()); };
    tick(); setInterval(tick, 1000);
  }

  /* ---------------- early access form ---------------- */
  var form = doc.getElementById('early');
  if (form) {
    var input = form.querySelector('input');
    var msg = form.querySelector('.early-msg');
    var say = function (t, cls) { msg.textContent = t; msg.className = 'early-msg mono' + (cls ? ' ' + cls : ''); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        input.setAttribute('aria-invalid', 'true');
        say('Enter an email address, like name@example.com.', 'err');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      if (!CONFIG.formEndpoint) {
        say('Sign-ups open closer to launch. This preview isn’t connected to a list yet.');
        return;
      }
      var btn = form.querySelector('button');
      btn.disabled = true;
      fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ email: v })
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        say('You’re on the list. We’ll write when AYUL is ready.', 'ok');
        form.reset();
      }).catch(function () {
        say('That didn’t go through. Check your connection and try again.', 'err');
      }).then(function () { btn.disabled = false; });
    });
  }

  /* ---------------- strike-through threads ---------------- */
  $$('.strike').forEach(function (s) {
    if (STILL) return;
    s.classList.add('armed');
    $$('li', s).forEach(function (li, i) { li.style.setProperty('--d', (0.4 + i * 0.18) + 's'); });
  });

  /* ---------------- boot ---------------- */
  function boot() {
    setUnit();
    renderAvatars();
    layout();
    intro();
    var zones = $$('.zone').filter(function (z) { return z !== mapZone; });
    if (STILL || !('IntersectionObserver' in window)) {
      zones.forEach(revealZone);
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { revealZone(e.target); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -22% 0px', threshold: 0 });
      zones.forEach(function (z) { io.observe(z); });
    }
  }

  var resizeT = 0, lastW = root.clientWidth;
  window.addEventListener('resize', function () {
    clearTimeout(resizeT);
    resizeT = setTimeout(function () {
      setUnit();
      if (root.clientWidth !== lastW) {
        lastW = root.clientWidth;
        renderAvatars();
        renderHero(false);
      }
      layout();
    }, 120);
  });
  if ('ResizeObserver' in window) new ResizeObserver(relayout).observe(board);
  desktopMQ.addEventListener && desktopMQ.addEventListener('change', function () { setUnit(); renderAvatars(); renderHero(false); layout(); });
  window.addEventListener('load', relayout);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(relayout);

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
