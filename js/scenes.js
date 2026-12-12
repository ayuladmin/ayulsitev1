/* AYUL — the pictures in the photo frames, drawn live.
   Each picture is a small greyscale scene, redrawn every frame and screened
   into halftone dots, with a lime scan band passing over it (the same idea
   as the body scan in "What do we do?"). Every motion is periodic, or wraps
   from one edge to the other off-frame, so the loops never jump.
   The five "Where do we exist?" places also have the kiosk render standing
   in them. Frame 0 of each scene is saved as a PNG in assets/img/scenes/ by
   tools/standins.html: the page shows those until the live drawing starts,
   and instead of it when motion is reduced. */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  /* ---------- drawing helpers ---------- */
  function ell(g, x, y, rx, ry, rot, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU);
    g.fill();
  }
  function poly(g, pts, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath();
    g.fill();
  }
  function rect(g, x, y, w, h, fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
  function line(g, pts, width, stroke) {
    g.strokeStyle = stroke; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke();
  }
  function lin(g, x0, y0, x1, y1, stops) {
    var gr = g.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]);
    return gr;
  }
  function rad(g, x, y, r0, r1, stops) {
    var gr = g.createRadialGradient(x, y, r0, x, y, r1);
    for (var i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]);
    return gr;
  }
  function rng(seed) {
    var s = seed || 1;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  function wave(t, period, phase) { return Math.sin(TAU * (t / period + (phase || 0))); }
  // position that slides across [a, b) and wraps; a and b sit off-frame
  function slide(x0, speed, t, a, b) { var span = b - a; return a + ((((x0 - a) + speed * t) % span) + span) % span; }

  // a standing figure: x = centre, foot = ground line, hgt = height
  // o.armUp: 'l' | 'r' | 'both'; o.wave: -1..1 sways raised arms;
  // o.stride: leg swing; o.noArms: the caller draws the arms
  function person(g, x, foot, hgt, tone, o) {
    o = o || {};
    var top = foot - hgt, sh = hgt * 0.25, hip = foot - hgt * 0.47;
    var lw = hgt * 0.085, st = (o.stride || 0) * hgt;
    line(g, [x - sh * 0.2, hip, x - sh * 0.26 - st, foot - lw / 2], lw, o.legs || tone);
    line(g, [x + sh * 0.2, hip, x + sh * 0.26 + st, foot - lw / 2], lw, o.legs || tone);
    poly(g, [x - sh / 2, top + hgt * 0.2, x + sh / 2, top + hgt * 0.2, x + sh * 0.38, hip + hgt * 0.03, x - sh * 0.38, hip + hgt * 0.03], o.top || tone);
    if (!o.noArms) {
      var aw = hgt * 0.065, ay = top + hgt * 0.23, wv = (o.wave || 0) * sh * 0.35;
      if (o.armUp === 'l' || o.armUp === 'both') line(g, [x - sh * 0.45, ay, x - sh * 0.95 + wv * 0.4, top + hgt * 0.12, x - sh * 1.05 + wv, top - hgt * 0.03], aw, o.top || tone);
      else line(g, [x - sh * 0.45, ay, x - sh * 0.62 - st * 0.4, top + hgt * 0.44], aw, o.top || tone);
      if (o.armUp === 'r' || o.armUp === 'both') line(g, [x + sh * 0.45, ay, x + sh * 0.95 + wv * 0.4, top + hgt * 0.12, x + sh * 1.05 + wv, top - hgt * 0.03], aw, o.top || tone);
      else line(g, [x + sh * 0.45, ay, x + sh * 0.62 + st * 0.4, top + hgt * 0.44], aw, o.top || tone);
    }
    ell(g, x, top + hgt * 0.1, hgt * 0.075, hgt * 0.095, 0, o.face || tone);
    if (o.hair) ell(g, x, top + hgt * 0.05, hgt * 0.08, hgt * 0.055, 0, o.hair);
    if (o.bag) poly(g, [x - sh * 0.62, top + hgt * 0.24, x - sh * 0.3, top + hgt * 0.22, x - sh * 0.3, top + hgt * 0.5, x - sh * 0.66, top + hgt * 0.48], o.bag);
  }
  function walker(g, x, foot, hgt, tone, t, phase, o) {
    o = o || {};
    o.stride = 0.06 * wave(t, 0.9, phase);
    person(g, x, foot - Math.abs(wave(t, 0.9, phase)) * hgt * 0.02, hgt, tone, o);
  }
  // the kiosk stands on the floor here; scenes leave this spot clear
  function floorShadow(g, w, h, K, tone) {
    if (K) ell(g, K.x * w, K.floor * h, K.h * h * 0.3, K.h * h * 0.045, 0, tone || 'rgba(0,0,0,.45)');
  }

  /* ---------- scenes: greyscale drawings, white = paper; t in seconds ---------- */
  var SCENES = {
    // a young person looking up at the sky; the head tilts, light drifts across
    portrait: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, w, h, [0, '#fafafa', 1, '#cfcfcf']); g.fillRect(0, 0, w, h);
      poly(g, [-0.05 * w, h, 0.05 * w, 0.84 * h, 0.3 * w, 0.72 * h, 0.78 * w, 0.7 * h, 1.02 * w, 0.82 * h, 1.05 * w, h], '#2a2a2a');
      poly(g, [0.32 * w, 0.73 * h, 0.5 * w, 0.95 * h, 0.66 * w, 0.72 * h], '#6a6a6a');
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = w * 0.012;
      g.beginPath(); g.moveTo(0.12 * w, 0.86 * h); g.quadraticCurveTo(0.3 * w, 0.8 * h, 0.36 * w, h); g.stroke();
      g.save();
      g.translate(0.56 * w, 0.74 * h); g.rotate(0.04 * wave(t, 6)); g.translate(-0.56 * w, -0.74 * h);
      poly(g, [0.44 * w, 0.52 * h, 0.66 * w, 0.48 * h, 0.66 * w, 0.76 * h, 0.46 * w, 0.78 * h], lin(g, 0.44 * w, 0, 0.66 * w, 0, [0, '#9b9b9b', 1, '#555']));
      ell(g, 0.56 * w, 0.4 * h, 0.2 * w, 0.21 * h, -0.5, rad(g, 0.62 * w, 0.36 * h, 2, 0.26 * w, [0, '#d6d6d6', 0.6, '#9a9a9a', 1, '#555']));
      ell(g, 0.43 * w, 0.43 * h, 0.035 * w, 0.06 * h, -0.3, '#4a4a4a');
      g.strokeStyle = '#3a3a3a'; g.lineWidth = w * 0.014;
      g.beginPath(); g.moveTo(0.62 * w, 0.32 * h); g.lineTo(0.7 * w, 0.3 * h); g.stroke();
      g.beginPath(); g.moveTo(0.72 * w, 0.42 * h); g.quadraticCurveTo(0.76 * w, 0.46 * h, 0.71 * w, 0.48 * h); g.stroke();
      var r = rng(7);
      for (var i = 0; i < 46; i++) {
        var a = -2.6 + r() * 2.4, d = 0.12 + r() * 0.1, sway = 0.008 * w * wave(t, 3, i * 0.07);
        ell(g, 0.5 * w + Math.cos(a) * d * w * 1.05 + sway, 0.33 * h + Math.sin(a) * d * h * 0.95, 0.045 * w, 0.04 * w, 0, i % 3 ? '#151515' : '#2e2e2e');
      }
      g.restore();
      // sunlight moving over the face
      var lx = (0.35 + 0.3 * wave(t, 6, 0.25)) * w;
      g.fillStyle = rad(g, lx, 0.32 * h, 1, 0.34 * w, [0, 'rgba(255,255,255,.55)', 1, 'rgba(255,255,255,0)']);
      g.fillRect(0, 0, w, h);
    },

    // friends after a workout, waving and bouncing; the two in front sit
    // under the page's detection boxes (at 23% and 68% from the left)
    group: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, 0, h, [0, '#f6f6f6', 0.7, '#d2d2d2', 1, '#a9a9a9']); g.fillRect(0, 0, w, h);
      for (var i = 0; i < 6; i++) rect(g, (0.02 + i * 0.17) * w, 0.04 * h, 0.14 * w, 0.5 * h, 'rgba(255,255,255,.85)');
      rect(g, 0, 0.56 * h, w, 0.02 * h, '#9a9a9a');
      var b = function (ph) { return -Math.abs(wave(t, 1.6, ph)) * 0.035 * h; };
      person(g, 0.1 * w, 1.06 * h + b(0.1), 0.82 * h, '#7a7a7a', { face: '#a8a8a8', hair: '#3a3a3a' });
      person(g, 0.5 * w, 1.04 * h + b(0.4), 0.86 * h, '#6c6c6c', { face: '#b0b0b0', hair: '#2b2b2b', armUp: 'r', wave: wave(t, 0.8, 0.3) });
      person(g, 0.93 * w, 1.06 * h + b(0.7), 0.8 * h, '#808080', { face: '#a5a5a5', hair: '#353535' });
      person(g, 0.345 * w, 1.14 * h + b(0), 1.02 * h, '#1f1f1f', { face: '#9d9d9d', hair: '#0f0f0f', top: '#2a2a2a', armUp: 'r', wave: wave(t, 0.8) });
      person(g, 0.795 * w, 1.13 * h + b(0.5), 1.0 * h, '#262626', { face: '#a3a3a3', hair: '#121212', top: '#4a4a4a', armUp: 'l', wave: wave(t, 0.8, 0.5) });
      var r = rng(5);
      for (var k = 0; k < 6; k++) ell(g, (0.05 + r() * 0.9) * w, (0.9 + r() * 0.08) * h, 0.012 * w, 0.05 * h, 0, 'rgba(255,255,255,.7)');
    },

    // a skater landing an ollie, on loop
    skater: function (g, w, h, K, t) {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      var P = 2.4, ph = ((t % P) + P) % P / P;
      var air = Math.pow(Math.sin(Math.PI * ph), 1.4);
      var u = Math.min(w, h);
      ell(g, 0.5 * w, 0.95 * h, 0.3 * w * (1 - air * 0.35), 0.03 * h, 0, 'rgba(0,0,0,' + (0.25 - air * 0.12).toFixed(3) + ')');
      g.save(); g.translate(0.5 * w, 0.52 * h - air * 0.12 * u); g.rotate(-0.28 + 0.16 * Math.sin(TAU * ph));
      g.lineCap = 'round';
      g.fillStyle = '#1b1b1b';
      g.beginPath(); g.ellipse(0, 0.33 * u, 0.42 * u, 0.05 * u, 0.12 * Math.sin(TAU * ph), 0, TAU); g.fill();
      ell(g, -0.26 * u, 0.39 * u, 0.05 * u, 0.04 * u, 0, '#777');
      ell(g, 0.26 * u, 0.39 * u, 0.05 * u, 0.04 * u, 0, '#777');
      var tuck = air * 0.06 * u;
      g.strokeStyle = '#444'; g.lineWidth = 0.12 * u;
      g.beginPath(); g.moveTo(-0.06 * u, -0.02 * u); g.lineTo(-0.24 * u, 0.12 * u - tuck); g.lineTo(-0.2 * u, 0.28 * u); g.stroke();
      g.beginPath(); g.moveTo(0.06 * u, -0.02 * u); g.lineTo(0.2 * u, 0.1 * u - tuck); g.lineTo(0.2 * u, 0.28 * u); g.stroke();
      g.strokeStyle = '#c4c4c4'; g.lineWidth = 0.2 * u;
      g.beginPath(); g.moveTo(0, -0.05 * u); g.lineTo(0.02 * u, -0.27 * u); g.stroke();
      var arm = 0.06 * u * Math.sin(TAU * ph);
      g.strokeStyle = '#8c8c8c'; g.lineWidth = 0.06 * u;
      g.beginPath(); g.moveTo(-0.06 * u, -0.3 * u); g.lineTo(-0.3 * u, -0.22 * u - arm); g.lineTo(-0.44 * u, -0.3 * u - arm * 1.5); g.stroke();
      g.beginPath(); g.moveTo(0.08 * u, -0.3 * u); g.lineTo(0.3 * u, -0.38 * u + arm); g.lineTo(0.45 * u, -0.32 * u + arm * 1.5); g.stroke();
      ell(g, 0.03 * u, -0.45 * u, 0.085 * u, 0.1 * u, 0, '#8f8f8f');
      ell(g, 0.03 * u, -0.52 * u, 0.1 * u, 0.055 * u, 0, '#1e1e1e');
      g.restore();
    },

    // a creator grinning in sunglasses, nodding to the beat
    video: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, w, h, [0, '#7a7a7a', 1, '#2b2b2b']); g.fillRect(0, 0, w, h);
      ell(g, (0.2 + 0.05 * wave(t, 4)) * w, 0.2 * h, 0.3 * w, 0.3 * h, 0, 'rgba(255,255,255,.35)');
      poly(g, [0.1 * w, h, 0.25 * w, 0.82 * h, 0.75 * w, 0.82 * h, 0.9 * w, h], '#1b1b1b');
      g.save();
      g.translate(0.012 * w * wave(t, 2.4), 0.03 * h * Math.abs(wave(t, 1.2)));
      ell(g, 0.5 * w, 0.5 * h, 0.22 * w, 0.42 * h, 0, rad(g, 0.42 * w, 0.4 * h, 2, 0.4 * h, [0, '#dcdcdc', 1, '#7a7a7a']));
      ell(g, 0.5 * w, 0.16 * h, 0.25 * w, 0.18 * h, 0, '#161616');
      ell(g, 0.41 * w, 0.46 * h, 0.09 * w, 0.09 * h, 0, '#0d0d0d');
      ell(g, 0.59 * w, 0.46 * h, 0.09 * w, 0.09 * h, 0, '#0d0d0d');
      g.fillStyle = '#0d0d0d'; g.fillRect(0.45 * w, 0.43 * h, 0.1 * w, 0.025 * h);
      ell(g, 0.39 * w, 0.43 * h, 0.025 * w, 0.02 * h, -0.4, 'rgba(255,255,255,.8)');
      g.strokeStyle = '#2a2a2a'; g.lineWidth = 0.035 * h;
      g.beginPath(); g.arc(0.5 * w, 0.62 * h, (0.08 + 0.01 * wave(t, 1.2)) * w, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      g.restore();
      // a soft roll bar, like a phone screen being filmed
      var ry = (((t / 3) % 1) * 1.3 - 0.15) * h;
      g.fillStyle = lin(g, 0, ry - 0.1 * h, 0, ry + 0.1 * h, [0, 'rgba(255,255,255,0)', 0.5, 'rgba(255,255,255,.22)', 1, 'rgba(255,255,255,0)']);
      g.fillRect(0, ry - 0.1 * h, w, 0.2 * h);
    },

    // a mall atrium: skylight, two shopping levels, shoppers walking through
    mall: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, 0, h, [0, '#ffffff', 0.55, '#cfcfcf', 1, '#e9e9e9']); g.fillRect(0, 0, w, h);
      ell(g, 0.45 * w, 0.02 * h, 0.5 * w, 0.14 * h, 0, '#fff');
      for (var lv = 0; lv < 2; lv++) {
        var y = (0.2 + lv * 0.27) * h;
        rect(g, 0, y, w, 0.15 * h, '#8d8d8d');
        for (var s = 0; s < 6; s++) {
          rect(g, (0.02 + s * 0.17) * w, y + 0.02 * h, 0.13 * w, 0.11 * h, s % 2 ? '#3c3c3c' : '#5a5a5a');
          rect(g, (0.04 + s * 0.17) * w, y + 0.025 * h, 0.08 * w, 0.025 * h, '#e8e8e8');
        }
        rect(g, 0, y + 0.15 * h, w, 0.025 * h, '#2b2b2b');
        for (var k = 0; k < 24; k++) rect(g, k / 24 * w, y + 0.11 * h, w * 0.004, 0.04 * h, '#555');
      }
      g.fillStyle = lin(g, 0, 0.76 * h, 0, h, [0, '#bdbdbd', 1, '#f2f2f2']); g.fillRect(0, 0.76 * h, w, 0.24 * h);
      floorShadow(g, w, h, K);
      var r = rng(3);
      for (var p = 0; p < 9; p++) {
        var x0 = r() * w, dir = r() > 0.5 ? 1 : -1, v = (0.035 + r() * 0.03) * w * dir, ht = (0.2 + r() * 0.08) * h, foot = (0.92 + r() * 0.06) * h;
        walker(g, slide(x0, v, t, -0.1 * w, 1.1 * w), foot, ht, p % 3 ? '#3a3a3a' : '#5e5e5e', t, p * 0.17, { bag: p % 4 === 0 ? '#222' : null });
      }
    },

    // a gym floor: mirror wall, dumbbell rack, someone pressing a barbell
    gym: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, 0, h, [0, '#d9d9d9', 1, '#8a8a8a']); g.fillRect(0, 0, w, h);
      for (var i = 0; i < 4; i++) rect(g, (0.03 + i * 0.16) * w, 0.06 * h, 0.13 * w, 0.18 * h, '#fafafa');
      rect(g, 0, 0.3 * h, 0.64 * w, 0.42 * h, lin(g, 0, 0.3 * h, 0.6 * w, 0.72 * h, [0, '#f2f2f2', 1, '#b4b4b4']));
      rect(g, 0.02 * w, 0.66 * h, 0.58 * w, 0.03 * h, '#2b2b2b');
      for (var d = 0; d < 7; d++) {
        var x = (0.05 + d * 0.08) * w;
        ell(g, x, 0.63 * h, 0.022 * w, 0.045 * h, 0, '#121212');
        ell(g, x + 0.045 * w, 0.63 * h, 0.022 * w, 0.045 * h, 0, '#121212');
        rect(g, x, 0.625 * h, 0.045 * w, 0.012 * h, '#888');
      }
      g.fillStyle = lin(g, 0, 0.72 * h, 0, h, [0, '#3d3d3d', 1, '#1c1c1c']); g.fillRect(0, 0.72 * h, w, 0.28 * h);
      floorShadow(g, w, h, K, 'rgba(0,0,0,.6)');
      // the press: bar from shoulders to overhead and back
      var lift = 0.5 - 0.5 * Math.cos(TAU * t / 2.2);
      var px = 0.3 * w, foot = 0.95 * h, hgt = 0.5 * h, top = foot - hgt, sh = hgt * 0.25;
      var barY = top + hgt * 0.18 - lift * hgt * 0.36;
      person(g, px, foot, hgt, '#0f0f0f', { noArms: true, face: '#7a7a7a', top: '#2a2a2a' });
      var aw = hgt * 0.065, ay = top + hgt * 0.23;
      line(g, [px - sh * 0.45, ay, px - sh * 0.9, (ay + barY) / 2 + hgt * 0.04, px - sh * 0.75, barY], aw, '#0f0f0f');
      line(g, [px + sh * 0.45, ay, px + sh * 0.9, (ay + barY) / 2 + hgt * 0.04, px + sh * 0.75, barY], aw, '#0f0f0f');
      rect(g, px - 0.14 * w, barY - 0.007 * h, 0.28 * w, 0.014 * h, '#0a0a0a');
      ell(g, px - 0.14 * w, barY, 0.014 * w, 0.06 * h, 0, '#0a0a0a');
      ell(g, px + 0.14 * w, barY, 0.014 * w, 0.06 * h, 0, '#0a0a0a');
      rect(g, 0.46 * w, 0.84 * h, 0.12 * w, 0.03 * h, '#0d0d0d');
      rect(g, 0.47 * w, 0.87 * h, 0.012 * w, 0.06 * h, '#0d0d0d');
      rect(g, 0.56 * w, 0.87 * h, 0.012 * w, 0.06 * h, '#0d0d0d');
    },

    // a campus: columned hall, trees in the breeze, students walking
    college: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, 0, h, [0, '#ffffff', 1, '#e6e6e6']); g.fillRect(0, 0, w, h);
      rect(g, 0.06 * w, 0.3 * h, 0.62 * w, 0.4 * h, '#6f6f6f');
      poly(g, [0.03 * w, 0.32 * h, 0.37 * w, 0.1 * h, 0.71 * w, 0.32 * h], '#4a4a4a');
      ell(g, 0.37 * w, 0.24 * h, 0.03 * w, 0.045 * h, 0, '#d0d0d0');
      for (var i = 0; i < 7; i++) rect(g, (0.1 + i * 0.08) * w, 0.35 * h, 0.03 * w, 0.32 * h, '#dadada');
      rect(g, 0.04 * w, 0.66 * h, 0.66 * w, 0.04 * h, '#9a9a9a');
      g.fillStyle = '#a5a5a5'; g.fillRect(0, 0.72 * h, w, 0.28 * h);
      poly(g, [0.3 * w, 0.72 * h, 0.44 * w, 0.72 * h, 0.62 * w, h, 0.12 * w, h], '#ececec');
      floorShadow(g, w, h, K);
      ell(g, (0.0 + 0.008 * wave(t, 3.2)) * w, 0.42 * h, 0.09 * w, 0.26 * h, 0.04 * wave(t, 3.2), '#262626');
      rect(g, 0.0 * w, 0.6 * h, 0.012 * w, 0.14 * h, '#262626');
      ell(g, (0.97 + 0.008 * wave(t, 3.6, 0.3)) * w, 0.4 * h, 0.07 * w, 0.24 * h, 0.04 * wave(t, 3.6, 0.3), '#333');
      var r = rng(9);
      for (var p = 0; p < 6; p++) {
        var x0 = r() * w, dir = r() > 0.5 ? 1 : -1, v = (0.03 + r() * 0.025) * w * dir, ht = (0.24 + r() * 0.08) * h, foot = (0.92 + r() * 0.06) * h;
        walker(g, slide(x0, v, t, -0.1 * w, 1.1 * w), foot, ht, p % 2 ? '#2c2c2c' : '#555', t, p * 0.23, { bag: '#111' });
      }
    },

    // an office floor: window wall, people at screens that flicker
    office: function (g, w, h, K, t) {
      g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 6; i++) {
        rect(g, (0.02 + i * 0.165) * w, 0.05 * h, 0.15 * w, 0.46 * h, '#fdfdfd');
        rect(g, (0.02 + i * 0.165) * w, 0.27 * h, 0.15 * w, 0.012 * h, '#c8c8c8');
      }
      var r = rng(4);
      for (var b = 0; b < 10; b++) rect(g, r() * w, (0.32 + r() * 0.12) * h, (0.04 + r() * 0.05) * w, 0.2 * h, 'rgba(120,120,120,.35)');
      // a cloud shadow drifting over the glass
      g.fillStyle = rad(g, slide(0.2 * w, 0.06 * w, t, -0.3 * w, 1.3 * w), 0.26 * h, 1, 0.3 * w, [0, 'rgba(0,0,0,.14)', 1, 'rgba(0,0,0,0)']);
      g.fillRect(0, 0, w, 0.52 * h);
      g.fillStyle = lin(g, 0, 0.5 * h, 0, h, [0, '#8f8f8f', 1, '#cfcfcf']); g.fillRect(0, 0.5 * h, w, 0.5 * h);
      floorShadow(g, w, h, K);
      for (var row = 0; row < 2; row++) {
        var y = (0.66 + row * 0.18) * h, s = 0.8 + row * 0.3;
        for (var c = 0; c < 3; c++) {
          var x = (0.06 + c * 0.19) * w, n = row * 3 + c;
          var type = 0.006 * h * Math.abs(wave(t, 0.5, n * 0.13));
          person(g, x + 0.06 * w, y + 0.04 * h + type, 0.22 * h * s, '#1e1e1e', { face: '#6a6a6a' });
          poly(g, [x, y, x + 0.16 * w, y, x + 0.17 * w, y + 0.035 * h * s, x - 0.01 * w, y + 0.035 * h * s], '#0e0e0e');
          rect(g, x + 0.02 * w, y - 0.1 * h * s, 0.07 * w, 0.085 * h * s, '#080808');
          var glow = Math.round(150 + 60 * wave(t, 2 + n * 0.37, n * 0.21));
          rect(g, x + 0.026 * w, y - 0.094 * h * s, 0.058 * w, 0.07 * h * s, 'rgb(' + glow + ',' + glow + ',' + glow + ')');
        }
      }
      ell(g, 0.62 * w, 0.62 * h, 0.04 * w, 0.12 * h, 0.05 * wave(t, 4), '#2d2d2d');
      rect(g, 0.605 * w, 0.7 * h, 0.03 * w, 0.08 * h, '#555');
    },

    // a gig: stage lights sweeping, the crowd's hands pumping
    events: function (g, w, h, K, t) {
      g.fillStyle = '#151515'; g.fillRect(0, 0, w, h);
      [[0.15, -0.12], [0.38, 0.02], [0.6, 0.14]].forEach(function (b, i) {
        var sk = b[1] + 0.2 * wave(t, 3.2, i * 0.3);
        g.fillStyle = lin(g, b[0] * w, 0, b[0] * w, h, [0, 'rgba(255,255,255,.95)', 1, 'rgba(255,255,255,0)']);
        g.beginPath(); g.moveTo(b[0] * w - 3, 0); g.lineTo(b[0] * w + 3, 0);
        g.lineTo((b[0] + sk + 0.14) * w, h); g.lineTo((b[0] + sk - 0.14) * w, h); g.closePath(); g.fill();
      });
      ell(g, 0.38 * w, 0.42 * h, 0.3 * w, 0.12 * h, 0, 'rgba(255,255,255,' + (0.24 + 0.12 * wave(t, 0.8)).toFixed(3) + ')');
      rect(g, 0.08 * w, 0.18 * h, 0.5 * w, 0.24 * h, 'rgba(255,255,255,.18)');
      floorShadow(g, w, h, K, 'rgba(255,255,255,.18)');
      var r = rng(11);
      for (var i = 0; i < 22; i++) {
        var x = r() * 0.66 * w, y = (0.74 + r() * 0.12) * h, up = r() > 0.45, lean = (r() - 0.5) * 0.05 * w, ph = r();
        ell(g, x, y, 0.028 * w, 0.06 * h, 0, '#050505');
        if (up) {
          var pump = 0.5 + 0.5 * wave(t, 0.8, ph);
          line(g, [x, y, x + lean, y - (0.12 + 0.12 * pump) * h], 0.018 * w, '#050505');
        }
      }
      rect(g, 0, 0.84 * h, w, 0.16 * h, '#050505');
    },

    // traditional out-of-home: a billboard by the road, traffic going past
    billboard: function (g, w, h, K, t) {
      g.fillStyle = lin(g, 0, 0, 0, h, [0, '#ffffff', 1, '#d0d0d0']); g.fillRect(0, 0, w, h);
      g.fillStyle = '#5b5b5b'; g.fillRect(0.62 * w, 0.18 * h, 0.4 * w, 0.82 * h);
      for (var i = 0; i < 4; i++) for (var j = 0; j < 6; j++) { g.fillStyle = '#9a9a9a'; g.fillRect((0.66 + i * 0.085) * w, (0.24 + j * 0.12) * h, 0.04 * w, 0.06 * h); }
      g.fillStyle = '#2b2b2b'; g.fillRect(0.3 * w, 0.5 * h, 0.03 * w, 0.5 * h);
      g.fillStyle = '#1d1d1d'; g.fillRect(0.06 * w, 0.14 * h, 0.52 * w, 0.38 * h);
      g.fillStyle = '#c9c9c9'; g.fillRect(0.08 * w, 0.17 * h, 0.48 * w, 0.32 * h);
      ell(g, 0.2 * w, 0.33 * h, 0.07 * w, 0.1 * h, 0, '#777');
      g.fillStyle = '#5a5a5a'; g.fillRect(0.32 * w, 0.25 * h, 0.2 * w, 0.03 * h); g.fillRect(0.32 * w, 0.31 * h, 0.14 * w, 0.03 * h);
      g.fillStyle = '#7d7d7d'; g.fillRect(0, 0.88 * h, w, 0.12 * h);
      [[0.16, 0.16, '#262626'], [0.5, 0.11, '#3a3a3a'], [0.82, 0.13, '#1f1f1f']].forEach(function (c) {
        var x = slide(c[0] * w, c[1] * w, t, -0.15 * w, 1.15 * w);
        ell(g, x, 0.88 * h, 0.065 * w, 0.06 * h, 0, c[2]);
        rect(g, x - 0.07 * w, 0.86 * h, 0.14 * w, 0.06 * h, c[2]);
      });
    }
  };

  /* ---------- the pictures: frame size in CSS px, as on the page ---------- */
  var KIOSK = { x: 0.8, floor: 0.95, h: 0.84 };
  var LIST = [
    { file: 'who', scene: 'portrait', w: 132, h: 142, scan: 5.5 },
    { file: 'community', scene: 'group', w: 226, h: 104, scan: 6.5 },
    { file: 'culture-skate', scene: 'skater', w: 116, h: 132, paper: '#ffffff', scan: 5 },
    { file: 'culture-video', scene: 'video', w: 122, h: 74, scan: 4.5 },
    { file: 'where-malls', scene: 'mall', w: 92, h: 58, cell: 1.9, kiosk: KIOSK, scan: 4.2 },
    { file: 'where-gyms', scene: 'gym', w: 92, h: 58, cell: 1.9, kiosk: KIOSK, scan: 4.6 },
    { file: 'where-colleges', scene: 'college', w: 92, h: 58, cell: 1.9, kiosk: KIOSK, scan: 4.4 },
    { file: 'where-workplaces', scene: 'office', w: 92, h: 58, cell: 1.9, kiosk: KIOSK, scan: 4.8 },
    { file: 'where-events', scene: 'events', w: 92, h: 58, cell: 1.9, kiosk: KIOSK, glow: 0.5, scan: 4 },
    { file: 'ooh-billboard', scene: 'billboard', w: 168, h: 52, scan: 6 }
  ];
  function byFile(f) { for (var i = 0; i < LIST.length; i++) if (LIST[i].file === f) return LIST[i]; return null; }

  var kioskImg = null;
  function kiosk(url) {
    if (!kioskImg) { kioskImg = new Image(); kioskImg.src = url; }
    return kioskImg;
  }

  /* ---------- the halftone screen ---------- */
  // Screens one frame of a scene into dots on a context already scaled to
  // CSS px. The cell grows with the frame so bigger frames cost the same.
  function Screen(item) { this.item = item; this.src = document.createElement('canvas'); this.sg = null; this.key = ''; }
  Screen.prototype.frame = function (g, w, h, t, opt) {
    opt = opt || {};
    var it = this.item, S = opt.samples || 2;
    var cell = (it.cell || 2.6) * Math.max(1, Math.sqrt((w * h) / (it.w * it.h)));
    var cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    var key = cols + 'x' + rows + 'x' + S;
    if (key !== this.key) {
      this.key = key;
      this.src.width = cols * S; this.src.height = rows * S;
      this.sg = this.src.getContext('2d', { willReadFrequently: true });
    }
    var sg = this.sg, K = it.kiosk || null;
    sg.setTransform(S / cell, 0, 0, S / cell, 0, 0);
    SCENES[it.scene](sg, cols * cell, rows * cell, K, t);
    var data = sg.getImageData(0, 0, this.src.width, this.src.height).data;
    var sw = this.src.width;

    var paper = it.paper || '#eceeee';
    g.fillStyle = paper; g.fillRect(0, 0, w, h);

    // the scan band: dots under it swell, the ones nearest the line turn lime
    var scan = opt.scan && it.scan;
    var bx = scan ? (((t / it.scan + (it.scan * 0.37) % 1) % 1) * 1.4 - 0.2) * w : -1e9;
    var bw = Math.max(10, w * 0.1);
    var ink = new Path2D(), lime = new Path2D();
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var sum = 0;
        for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
          var q = ((j * S + y) * sw + (i * S + x)) * 4;
          sum += 0.299 * data[q] + 0.587 * data[q + 1] + 0.114 * data[q + 2];
        }
        var d = 1 - sum / (S * S * 255);
        if (d < 0.05) continue;
        var r = cell * 0.5 * Math.min(1.08, Math.pow(d, 0.72) * 1.12);
        var cx = (i + 0.5) * cell, cy = (j + 0.5) * cell;
        var m = 1 - Math.abs(cx - bx) / bw;
        var P = ink;
        if (m > 0) { r *= 1 + 0.3 * m; if (m > 0.55) P = lime; }
        P.moveTo(cx + r, cy); P.arc(cx, cy, r, 0, TAU);
      }
    }
    g.fillStyle = '#121212'; g.fill(ink);
    g.fillStyle = paper === '#0b0b0b' ? '#d6ff2e' : '#a9d400'; g.fill(lime);

    // the kiosk render, in colour, standing in the scene; its light breathes
    if (K && opt.kiosk && opt.kiosk.naturalWidth) {
      var kh = K.h * h, kw = kh * opt.kiosk.naturalWidth / opt.kiosk.naturalHeight;
      var kx = K.x * w - kw / 2, ky = K.floor * h - kh;
      var a = (it.glow || 0.32) * (scan ? 0.8 + 0.2 * Math.sin(TAU * t / 2.4) : 1);
      g.fillStyle = rad(g, K.x * w, ky + kh * 0.5, 1, kh * 0.62, [0, 'rgba(214,255,46,' + a.toFixed(3) + ')', 1, 'rgba(214,255,46,0)']);
      g.fillRect(0, 0, w, h);
      g.imageSmoothingQuality = 'high';
      g.drawImage(opt.kiosk, kx, ky, kw, kh);
    }
    if (scan) {
      g.fillStyle = 'rgba(214,255,46,.14)'; g.fillRect(bx - bw * 0.6, 0, bw * 1.2, h);
      g.fillStyle = 'rgba(214,255,46,.95)'; g.fillRect(bx, 0, 1, h);
    }
  };

  /* ---------- a live picture on a page canvas ---------- */
  function Live(cv, item, kioskUrl) {
    this.cv = cv; this.item = item; this.screen = new Screen(item);
    this.kiosk = item.kiosk ? kiosk(kioskUrl) : null;
    this.w = 0; this.h = 0; this.g = null;
  }
  Live.prototype.draw = function (t) {
    var cv = this.cv, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return false;
    if (w !== this.w || h !== this.h || !this.g) {
      var k = Math.min(3, (window.devicePixelRatio || 1) * 1.5);
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      this.g = cv.getContext('2d');
      this.g.setTransform(k, 0, 0, k, 0, 0);
      this.w = w; this.h = h;
    }
    this.screen.frame(this.g, w, h, t, { scan: true, kiosk: this.kiosk });
    cv.classList.add('on');
    return true;
  };

  window.AYULScenes = { LIST: LIST, byFile: byFile, kiosk: kiosk, Screen: Screen, Live: Live };
})();
