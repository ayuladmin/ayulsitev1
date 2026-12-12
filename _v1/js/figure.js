/* AYUL — dot-matrix figure.
   Draws a stylised person (oversized translucent puffer, wide trousers,
   chunky sneakers) in greyscale, then renders it as a halftone of dots.
   Used for the hero (until a real photograph is dropped into
   assets/photos/hero.png) and for the in-app "twin" avatar. */
(function () {
  'use strict';

  var TAU = Math.PI * 2;

  function drawPerson(g) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 300, 800);

    // floor shadow
    g.save();
    g.translate(150, 778);
    g.scale(1, 0.1);
    var sh = g.createRadialGradient(0, 0, 0, 0, 0, 125);
    sh.addColorStop(0, 'rgba(0,0,0,.5)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh;
    g.beginPath(); g.arc(0, 0, 125, 0, TAU); g.fill();
    g.restore();

    // trousers: wide leg, dark
    g.fillStyle = '#2c2c2c';
    g.beginPath(); g.moveTo(97, 400); g.lineTo(149, 400); g.lineTo(148, 742); g.lineTo(99, 742);
    g.bezierCurveTo(95, 640, 93, 520, 97, 400); g.fill();
    g.beginPath(); g.moveTo(151, 400); g.lineTo(203, 400); g.bezierCurveTo(207, 520, 205, 640, 201, 742);
    g.lineTo(152, 742); g.fill();
    var lg = g.createLinearGradient(94, 0, 206, 0);
    lg.addColorStop(0, 'rgba(0,0,0,.25)');
    lg.addColorStop(.22, 'rgba(255,255,255,.16)');
    lg.addColorStop(.49, 'rgba(0,0,0,.3)');
    lg.addColorStop(.51, 'rgba(0,0,0,.3)');
    lg.addColorStop(.78, 'rgba(255,255,255,.16)');
    lg.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = lg;
    g.fillRect(92, 400, 116, 342);
    // knee folds
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3;
    [[104, 560, 140, 572], [160, 572, 196, 560], [106, 650, 140, 640], [162, 640, 194, 652]].forEach(function (l) {
      g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke();
    });

    // sneakers
    function shoe(mirror) {
      g.save();
      if (mirror) { g.translate(300, 0); g.scale(-1, 1); }
      g.fillStyle = '#efefef';
      g.beginPath(); g.moveTo(100, 734);
      g.bezierCurveTo(100, 724, 150, 722, 152, 732);
      g.lineTo(154, 760);
      g.bezierCurveTo(152, 770, 96, 772, 78, 766);
      g.bezierCurveTo(72, 758, 80, 746, 100, 734);
      g.fill();
      g.strokeStyle = '#7a7a7a'; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = '#b9b9b9';
      g.beginPath(); g.ellipse(116, 744, 14, 6, -.2, 0, TAU); g.fill();
      g.fillStyle = '#303030';
      g.beginPath(); g.moveTo(76, 763); g.lineTo(155, 760); g.lineTo(155, 773); g.lineTo(79, 776); g.closePath(); g.fill();
      g.restore();
    }
    shoe(false); shoe(true);

    // hands
    g.fillStyle = '#a07e67';
    g.beginPath(); g.ellipse(62, 448, 11, 18, .15, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(238, 448, 11, 18, -.15, 0, TAU); g.fill();

    // sleeves (behind the body)
    function sleeve(mirror) {
      g.save();
      if (mirror) { g.translate(300, 0); g.scale(-1, 1); }
      var sg = g.createLinearGradient(26, 0, 108, 0);
      sg.addColorStop(0, '#83878c');
      sg.addColorStop(.28, '#d8dbde');
      sg.addColorStop(.52, '#f6f7f8');
      sg.addColorStop(.82, '#aeb2b6');
      sg.addColorStop(1, '#868a8f');
      g.strokeStyle = sg; g.lineCap = 'round'; g.lineWidth = 66;
      g.beginPath(); g.moveTo(90, 164); g.bezierCurveTo(58, 240, 54, 330, 64, 408); g.stroke();
      g.strokeStyle = 'rgba(64,68,74,.55)'; g.lineWidth = 3.2;
      [232, 300, 366].forEach(function (y) {
        g.beginPath(); g.moveTo(34, y); g.quadraticCurveTo(64, y + 12, 98, y - 4); g.stroke();
      });
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5;
      [210, 278, 344].forEach(function (y) {
        g.beginPath(); g.moveTo(48, y); g.quadraticCurveTo(64, y + 6, 84, y); g.stroke();
      });
      g.fillStyle = '#a3a7ac';
      g.beginPath(); g.ellipse(64, 424, 27, 10, 0, 0, TAU); g.fill();
      g.restore();
    }
    sleeve(false); sleeve(true);

    // body of the inflated jacket
    var bg = g.createRadialGradient(126, 214, 10, 150, 270, 196);
    bg.addColorStop(0, '#fbfbfc');
    bg.addColorStop(.42, '#e2e5e8');
    bg.addColorStop(.78, '#a9adb2');
    bg.addColorStop(1, '#7e8288');
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(84, 124);
    g.bezierCurveTo(118, 102, 182, 102, 216, 124);
    g.bezierCurveTo(254, 150, 256, 262, 250, 330);
    g.bezierCurveTo(248, 386, 250, 416, 233, 430);
    g.bezierCurveTo(190, 444, 110, 444, 67, 430);
    g.bezierCurveTo(50, 416, 52, 386, 50, 330);
    g.bezierCurveTo(44, 262, 46, 150, 84, 124);
    g.fill();
    [206, 284, 360].forEach(function (y) {
      g.strokeStyle = 'rgba(58,62,68,.6)'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(56, y); g.bezierCurveTo(100, y + 17, 200, y + 17, 244, y); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 8;
      g.beginPath(); g.moveTo(84, y - 28); g.bezierCurveTo(112, y - 15, 188, y - 15, 216, y - 28); g.stroke();
    });
    g.strokeStyle = 'rgba(30,30,30,.75)'; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(150, 132); g.lineTo(150, 438); g.stroke();
    g.fillStyle = '#9a9ea3';
    g.beginPath(); g.ellipse(150, 432, 88, 11, 0, 0, TAU); g.fill();

    // funnel collar
    var cg = g.createRadialGradient(150, 112, 6, 150, 120, 72);
    cg.addColorStop(0, '#4f5358');
    cg.addColorStop(.33, '#c5c9cd');
    cg.addColorStop(.7, '#f1f2f3');
    cg.addColorStop(1, '#989ca1');
    g.fillStyle = cg;
    g.beginPath(); g.ellipse(150, 120, 60, 32, 0, 0, TAU); g.fill();

    // neck and face
    g.fillStyle = '#6f5444';
    g.fillRect(138, 86, 24, 26);
    g.fillStyle = '#b39079';
    g.beginPath(); g.ellipse(150, 66, 23, 29, 0, 0, TAU); g.fill();
    var fg = g.createLinearGradient(126, 0, 174, 0);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = fg;
    g.beginPath(); g.ellipse(150, 66, 23, 29, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.fillRect(136, 64, 10, 3); g.fillRect(155, 64, 10, 3);

    // hair: shoulder length, a little unruly
    g.fillStyle = '#151515';
    g.beginPath();
    g.moveTo(123, 106);
    g.bezierCurveTo(108, 84, 110, 40, 133, 29);
    g.bezierCurveTo(154, 18, 183, 26, 187, 52);
    g.bezierCurveTo(192, 76, 188, 96, 179, 108);
    g.bezierCurveTo(176, 94, 174, 74, 170, 63);
    g.bezierCurveTo(163, 50, 142, 44, 131, 57);
    g.bezierCurveTo(127, 66, 128, 90, 123, 106);
    g.fill();
  }

  // Build a list of dots [x, y, r] for a canvas of css size W x H.
  function buildDots(W, H, cell) {
    var cols = Math.max(8, Math.floor(W / cell));
    var rows = Math.max(8, Math.floor(H / cell));
    var S = 3;
    var src = document.createElement('canvas');
    src.width = cols * S; src.height = rows * S;
    var sg = src.getContext('2d', { willReadFrequently: true });
    sg.scale(src.width / 300, src.height / 800);
    drawPerson(sg);
    var data = sg.getImageData(0, 0, src.width, src.height).data;
    var ox = (W - cols * cell) / 2, oy = (H - rows * cell) / 2;
    var dots = [];
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var sum = 0;
        for (var y = 0; y < S; y++) {
          for (var x = 0; x < S; x++) {
            var k = ((j * S + y) * src.width + (i * S + x)) * 4;
            sum += 0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2];
          }
        }
        var L = sum / (S * S * 255);
        var d = 1 - L;
        if (d < 0.07) continue;
        var r = cell * 0.5 * Math.min(1, Math.pow(d, 0.8) * 1.12);
        if (r < 0.35) continue;
        dots.push([ox + (i + 0.5) * cell, oy + (j + 0.5) * cell, r]);
      }
    }
    return dots;
  }

  function paint(ctx, dots, color, limitY) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var n = 0; n < dots.length; n++) {
      var d = dots[n];
      if (limitY != null && d[1] > limitY) break;
      ctx.moveTo(d[0] + d[2], d[1]);
      ctx.arc(d[0], d[1], d[2], 0, TAU);
    }
    ctx.fill();
  }

  var MODES = {
    hero: { color: '#000', cellDiv: 74, minCell: 3 },
    avatar: { color: '#d4ff00', cellDiv: 34, minCell: 3 },
    'avatar-sm': { color: '#d4ff00', cellDiv: 18, minCell: 2.2 }
  };

  function render(canvas, opts) {
    opts = opts || {};
    var mode = MODES[canvas.dataset.figure] || MODES.hero;
    var W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    // keep the figure's own aspect ratio inside whatever box it sits in
    var fw = W, fh = H;
    if (W / H > 300 / 800) { fw = H * 300 / 800; } else { fh = W * 800 / 300; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate((W - fw) / 2, (H - fh) / 2);
    var cell = Math.max(mode.minCell, fw / mode.cellDiv);
    var dots = buildDots(fw, fh, cell);

    if (!opts.animate) {
      ctx.clearRect(-W, -H, W * 3, H * 3);
      paint(ctx, dots, mode.color);
      return;
    }
    var dur = opts.duration || 1500;
    var start = null, done = false;
    // if animation frames are throttled (background tab), still end on the finished figure
    setTimeout(function () {
      if (done) return;
      done = true;
      ctx.clearRect(-W, -H, W * 3, H * 3);
      paint(ctx, dots, mode.color);
    }, (opts.delay || 0) + dur + 1200);
    function frame(now) {
      if (done) return;
      if (start === null) start = now;
      var p = Math.min(1, (now - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      var y = e * (fh + 8);
      ctx.clearRect(-W, -H, W * 3, H * 3);
      paint(ctx, dots, mode.color, y);
      if (p < 1) {
        ctx.fillStyle = '#d4ff00';
        ctx.fillRect(-fw * 0.08, y - 1, fw * 1.16, 2.5);
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.fillRect(-fw * 0.08, y + 1.5, fw * 1.16, 0.6);
        requestAnimationFrame(frame);
      } else {
        done = true;
        if (opts.onDone) opts.onDone();
      }
    }
    setTimeout(function () { requestAnimationFrame(frame); }, opts.delay || 0);
  }

  window.AYULFigure = { render: render, drawPerson: drawPerson };
})();
