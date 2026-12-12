/* AYUL — saves frame 0 of each live picture (js/scenes.js) as a PNG.
   The page shows these in the photo frames before the live drawing starts,
   and instead of it when motion is reduced.

   To regenerate: serve the site folder (python3 -m http.server 8000), open
   http://localhost:8000/tools/standins.html, press "Download all" and put
   the files in assets/img/scenes/. */
(function () {
  'use strict';

  var SCALE = 4;            // output pixels per CSS pixel of the frame

  function render(item, kioskImg) {
    var out = document.createElement('canvas');
    out.width = Math.round(item.w * SCALE); out.height = Math.round(item.h * SCALE);
    var g = out.getContext('2d');
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    new window.AYULScenes.Screen(item).frame(g, item.w, item.h, 0, { samples: 4, kiosk: kioskImg });
    return out;
  }

  window.AYULStandins = { LIST: window.AYULScenes.LIST, render: render, SCALE: SCALE };
})();
