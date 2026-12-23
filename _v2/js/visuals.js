/* AYUL — canvas visuals.
   1. The digital avatar: a lime dot-matrix bust with pose keypoints.
   2. The body scan: a wireframe back mesh with a moving scan band.
   (The halftone stand-in pictures are made by tools/standins.html.) */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  function prep(cv, boost) {
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    var k = Math.min(4, (window.devicePixelRatio || 1) * (boost || 2));
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    var g = cv.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    return { g: g, w: w, h: h, k: k };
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
  /* ---------- avatar: lime dot-matrix bust with pose keypoints ---------- */
  function Avatar(cv) {
    this.cv = cv; this.ok = false; this.build();
  }
  Avatar.prototype.build = function () {
    var P = prep(this.cv, 2);
    if (!P) return;
    this.P = P;
    var cell = 4.2;
    var cols = Math.floor(P.w / cell), rows = Math.floor(P.h / cell), S = 4;
    var src = document.createElement('canvas');
    src.width = cols * S; src.height = rows * S;
    var g = src.getContext('2d', { willReadFrequently: true });
    var W = src.width, H = src.height;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // shoulders and chest
    g.fillStyle = rad(g, W * 0.38, H * 0.7, 4, W * 0.7, [0, '#d8d8d8', 0.55, '#6c6c6c', 1, '#111']);
    g.beginPath();
    g.moveTo(W * 0.02, H); g.bezierCurveTo(W * 0.04, H * 0.78, W * 0.2, H * 0.7, W * 0.36, H * 0.67);
    g.lineTo(W * 0.64, H * 0.67); g.bezierCurveTo(W * 0.8, H * 0.7, W * 0.96, H * 0.78, W * 0.98, H); g.fill();
    // neck
    g.fillStyle = lin(g, W * 0.4, 0, W * 0.6, 0, [0, '#9a9a9a', 1, '#3a3a3a']);
    g.fillRect(W * 0.41, H * 0.5, W * 0.18, H * 0.2);
    // head, turned three-quarters
    g.fillStyle = rad(g, W * 0.43, H * 0.3, 4, W * 0.36, [0, '#ffffff', 0.45, '#a8a8a8', 1, '#1a1a1a']);
    g.beginPath(); g.ellipse(W * 0.5, H * 0.33, W * 0.2, H * 0.19, 0.08, 0, TAU); g.fill();
    // sculpted hair sweep
    g.fillStyle = rad(g, W * 0.45, H * 0.14, 2, W * 0.3, [0, '#f2f2f2', 1, '#444']);
    g.beginPath(); g.ellipse(W * 0.52, H * 0.18, W * 0.22, H * 0.1, -0.25, 0, TAU); g.fill();
    // cheekbone shadow
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.beginPath(); g.ellipse(W * 0.63, H * 0.38, W * 0.07, H * 0.09, 0.2, 0, TAU); g.fill();
    var data = g.getImageData(0, 0, W, H).data;
    var dots = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var sum = 0;
      for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
        var q = ((j * S + y) * W + (i * S + x)) * 4; sum += data[q];
      }
      var L = sum / (S * S * 255);
      if (L < 0.04) continue;
      dots.push([(i + 0.5) * (P.w / cols), (j + 0.5) * (P.h / rows), L]);
    }
    this.dots = dots; this.cell = P.w / cols;
    // keypoints in css px, matching the drawing above
    var w = P.w, h = P.h;
    this.kp = {
      nose: [0.47 * w, 0.37 * h], eyeL: [0.41 * w, 0.31 * h], eyeR: [0.55 * w, 0.31 * h],
      earL: [0.31 * w, 0.34 * h], earR: [0.68 * w, 0.35 * h], neck: [0.5 * w, 0.6 * h],
      shL: [0.22 * w, 0.74 * h], shR: [0.78 * w, 0.74 * h]
    };
    this.ok = true;
  };
  Avatar.prototype.draw = function (t, p) {
    if (!this.ok) return;
    var P = this.P, g = P.g, w = P.w, h = P.h;
    g.clearRect(0, 0, w, h);
    var scan = ((t * 0.32) % 1.3 - 0.15) * h;
    var c = this.cell, dots = this.dots;
    for (var n = 0; n < dots.length; n++) {
      var d = dots[n];
      var wave = 0.82 + 0.18 * Math.sin(t * 2.1 + d[0] * 0.09 + d[1] * 0.05);
      var near = Math.max(0, 1 - Math.abs(d[1] - scan) / 9);
      var L = Math.min(1, d[2] * wave + near * 0.5);
      var r = c * 0.5 * Math.pow(L, 0.7) * Math.min(1, p * 1.4);
      if (r < 0.25) continue;
      g.fillStyle = near > 0.2 ? '#f3ffc4' : (L > 0.55 ? '#d6ff2e' : 'rgba(214,255,46,' + (0.35 + L).toFixed(2) + ')');
      g.beginPath(); g.arc(d[0], d[1], r, 0, TAU); g.fill();
    }
    // scan line
    g.fillStyle = 'rgba(214,255,46,.5)';
    g.fillRect(0, scan, w, 1);
    // pose skeleton (fades in late)
    var a = Math.max(0, Math.min(1, (p - 0.55) / 0.35));
    if (a <= 0) return;
    var k = this.kp, jit = function (v, s) { return v + Math.sin(t * 7 + s) * 0.5; };
    var bones = [['eyeL', 'eyeR'], ['eyeL', 'nose'], ['eyeR', 'nose'], ['eyeL', 'earL'], ['eyeR', 'earR'], ['nose', 'neck'], ['neck', 'shL'], ['neck', 'shR']];
    g.strokeStyle = 'rgba(255,255,255,' + (0.7 * a).toFixed(2) + ')';
    g.lineWidth = 0.8;
    bones.forEach(function (b, i) {
      g.beginPath();
      g.moveTo(jit(k[b[0]][0], i), jit(k[b[0]][1], i + 2));
      g.lineTo(jit(k[b[1]][0], i + 4), jit(k[b[1]][1], i + 6));
      g.stroke();
    });
    Object.keys(k).forEach(function (key, i) {
      g.fillStyle = 'rgba(255,43,28,' + a.toFixed(2) + ')';
      g.beginPath(); g.arc(jit(k[key][0], i), jit(k[key][1], i + 2), 2.2, 0, TAU); g.fill();
    });
  };

  /* ---------- body scan: wireframe back mesh ---------- */
  function Scan(cv) { this.cv = cv; this.P = prep(cv, 2); }
  Scan.prototype.draw = function (t, p) {
    var P = this.P; if (!P) return;
    var g = P.g, w = P.w, h = P.h;
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, w, h);
    var cx = w * 0.5, top = h * 0.02, span = h * 1.25;
    function half(v) {
      var s = Math.min(1, Math.max(0, (v - 0.08) / 0.3));
      s = s * s * (3 - 2 * s);
      return w * (0.06 + 0.31 * s - 0.04 * Math.max(0, v - 0.5));
    }
    function z(u, v) {
      var base = Math.sqrt(Math.max(0, 1 - u * u));
      var trap = 0.35 * Math.exp(-Math.pow((Math.abs(u) - 0.3) / 0.16, 2) - Math.pow((v - 0.28) / 0.12, 2));
      var blade = 0.3 * Math.exp(-Math.pow((Math.abs(u) - 0.5) / 0.14, 2) - Math.pow((v - 0.62) / 0.16, 2));
      var lat = 0.2 * Math.exp(-Math.pow((Math.abs(u) - 0.75) / 0.12, 2) - Math.pow((v - 0.75) / 0.2, 2));
      var spine = -0.3 * Math.exp(-Math.pow(u / 0.07, 2)) * Math.min(1, v * 3);
      return base + trap + blade + lat + spine;
    }
    function pt(u, v) {
      var zz = z(u, v);
      return [cx + u * half(v), top + v * span - zz * h * 0.08, zz];
    }
    var scanX = ((t * 0.22) % 1.2 - 0.1) * w;
    var reveal = p;
    var RW = 18, CL = 30, i, j, a, b;
    g.lineWidth = 0.7;
    for (i = 0; i <= RW; i++) {
      var v = i / RW;
      if (v > reveal * 1.1) break;
      for (j = 0; j < CL; j++) {
        var u0 = -1 + 2 * j / CL, u1 = -1 + 2 * (j + 1) / CL;
        a = pt(u0, v); b = pt(u1, v);
        var shade = 0.25 + 0.5 * Math.max(0, Math.min(1, (z(u0 + 0.02, v) - z(u0 - 0.02, v)) * -4 + 0.5));
        var near = Math.max(0, 1 - Math.abs(a[0] - scanX) / 16);
        g.strokeStyle = near > 0.05 ? 'rgba(214,255,46,' + (0.35 + near * 0.6).toFixed(2) + ')' : 'rgba(255,255,255,' + shade.toFixed(2) + ')';
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
    }
    for (j = 0; j <= CL; j++) {
      var u = -1 + 2 * j / CL;
      g.strokeStyle = 'rgba(255,255,255,.22)';
      g.beginPath();
      for (i = 0; i <= RW; i++) {
        var vv = i / RW; if (vv > reveal * 1.1) break;
        a = pt(u, vv);
        if (i === 0) g.moveTo(a[0], a[1]); else g.lineTo(a[0], a[1]);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(214,255,46,.12)';
    g.fillRect(scanX - 10, 0, 20, h);
    g.fillStyle = 'rgba(214,255,46,.9)';
    g.fillRect(scanX, 0, 1, h);
  };

  window.AYULVis = { Avatar: Avatar, Scan: Scan };
})();
