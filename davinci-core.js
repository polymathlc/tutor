/* =====================================================================
   📷 DA VINCI, THE PART WITH NO CAMERA IN IT                  (v1.119.0)
   ---------------------------------------------------------------------
   Da Vinci watches a paper worksheet through a webcam. Everything it has
   to WORK OUT from a still picture is here, as plain functions over plain
   arrays: no DOM, no network, no storage, nothing kept between calls that
   the caller did not hand in. That is what lets tools/davinci-suite.mjs
   turn, tilt, darken and scribble on made-up worksheets and check to the
   pixel where a mark would land.

   davinci.js owns the camera, the screen and the clean-up. index.html owns
   the worksheet, the marking and the mistake book. Pagewise's own edge
   finder (pagewise-scan.js, a byte for byte copy of polymathlc/cer
   pagewise/scan.js) finds the sheet in the picture.

   THE WORDS USED BELOW
   • frame    one still taken from the camera, RGBA, W × H pixels.
   • quad     the four corners of the sheet in the frame, as fractions of
              it, clockwise from the top left AS THE CAMERA SEES IT.
   • turn     quarter turns CLOCKWISE that make the sheet read upright, 0–3.
   • page     the flat, upright picture the student sees and the AI marks.
   • map      a small square picture of where the ink is (N × N), the same
              square whatever the page's shape, so turning the sheet is just
              turning the square.

   A SHEET FILMED AT AN ANGLE
   A camera on a stand looks down the sheet, so the far edge is short and
   the near edge long, or the other way about. Two things have to be put
   right, and they are different things:
     1. the corners go back to the corners (`warp`, a projective mapping);
     2. the page gets its TRUE SHAPE back (`pageShape`). Averaging the
        opposite sides, which is what a plain crop does, makes a tilted A4
        sheet come out squat: every letter is flattened. The perspective
        itself says how far the sheet leans, so the real proportions are
        worked out from it, and a sheet that could be A4 is taken as A4.
   ===================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DaVinciCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.119.0';

  /* ---- Numbers a teacher might want to change ----
     All in one place. davinci.js reads them; nothing else writes them down. */
  var LIMITS = {
    sampleMs: 4000,          // a still is looked at on the device this often
    sendGapMs: 20000,        // …and at most one page picture is sent this often by itself
    settleMs: 45000,         // still writing? the page is sent anyway after this long
    autoPictures: 40,        // pictures sent by itself before it asks to go on
    maxPages: 12,            // sheets held in memory at once (an iPad has little of it)
    pagePx: 1700,            // the longest side of a page kept in memory
    uprightPx: 900,          // the small picture for "which way up is it?"
    idleMs: 10 * 60 * 1000,  // no sheet seen, and nothing new, for this long: the camera goes off
    leastPagePx: 850         // a sheet smaller than this in the picture is hard to read
  };

  /* ================= SMALL GEOMETRY ================= */
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function turnOf(t) { return ((Math.round(Number(t) || 0) % 4) + 4) % 4; }
  /* What a reply calls "clockwise": 0, 90, 180 or 270. Anything else is null,
     never a guess: a page turned on a muddled reply is a page upside down. */
  function turnsFromDegrees(v) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
    var n = Number(v);
    if (!Number.isFinite(n) || n % 90 !== 0) return null;
    return turnOf(n / 90);
  }

  /* The corner that becomes the top left once the sheet is turned `turn`
     quarter turns clockwise is the one that is `turn` places BEFORE it now:
     lay a page on its side, and what was the bottom left is the top left.
     So a turned page is cut out of the frame ONCE, straight into its upright
     place, instead of being cut out and then turned (two resamplings, and the
     second one softens a pencil line). */
  function turnQuad(quad, turn) {
    turn = turnOf(turn);
    var out = [0, 1, 2, 3].map(function (i) { return quad[(i - turn + 4) % 4]; });
    // How each side bows goes round with it (`sharpenQuad`): side i runs from corner i to the next.
    if (quad.bow) out.bow = [0, 1, 2, 3].map(function (i) { return quad.bow[(i - turn + 4) % 4]; });
    return out;
  }
  /* A point on the page (fractions of it), once the page is turned clockwise. */
  function turnPoint(x, y, turn) {
    turn = turnOf(turn);
    if (turn === 1) return [1 - y, x];
    if (turn === 2) return [1 - x, 1 - y];
    if (turn === 3) return [y, 1 - x];
    return [x, y];
  }

  /* The projective mapping that takes the unit square to four points
     (top left, top right, bottom right, bottom left). `null` when the points
     do not make a proper sheet: three in a line, or crossed. */
  function squareToQuad(p) {
    var a = p[0], b = p[1], c = p[2], d = p[3];
    var u = b[0] - c[0], v = d[0] - c[0], s = b[1] - c[1], t = d[1] - c[1];
    var dx = a[0] - b[0] + c[0] - d[0], dy = a[1] - b[1] + c[1] - d[1];
    var det = u * t - v * s;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return null;
    var g = (dx * t - dy * v) / det, k = (dy * u - dx * s) / det;
    if (!(1 + g > 0) || !(1 + k > 0) || !(1 + g + k > 0)) return null;
    return [
      b[0] * (1 + g) - a[0], d[0] * (1 + k) - a[0], a[0],
      b[1] * (1 + g) - a[1], d[1] * (1 + k) - a[1], a[1],
      g, k, 1
    ];
  }
  function mapThrough(h, x, y) {
    var z = h[6] * x + h[7] * y + h[8];
    return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z];
  }
  /* Where a point of the UPRIGHT page (fractions) is in the frame (fractions).
     The live preview uses it to draw the marks over the moving camera
     picture; the tests use it to say where a tick really lands. */
  function pageToFrame(quad, turn, x, y) {
    var h = squareToQuad(turnQuad(quad, turn));
    return h ? mapThrough(h, x, y) : null;
  }
  function invert3(m) {
    var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    var A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-12) return null;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d]
      .map(function (v) { return v / det; });
  }
  function frameToPage(quad, turn, x, y) {
    var h = squareToQuad(turnQuad(quad, turn)), inv = h && invert3(h);
    return inv ? mapThrough(inv, x, y) : null;
  }
  /* The furthest any corner has moved, as a fraction of the frame. */
  function quadMoved(a, b) {
    if (!a || !b) return 1;
    return Math.max.apply(null, a.map(function (p, i) { return dist(p, b[i]); }));
  }

  /* ================= THE EDGES, FOUND AGAIN PROPERLY =================
     Pagewise finds the sheet on a small copy of the picture, and its corners
     are the corners of an outline that was simplified to four points. On a
     tilted sheet they can be a finger's width out, and a mark placed on a page
     cut out at the wrong corners is a mark beside the wrong answer. So each
     side is found again on the full picture: at forty places along it, a short
     walk from outside to inside finds the exact step from desk to paper; a
     straight line is laid through the steps that agree (a hand or a shadow
     over part of the side does not bend it), and the corners are where the
     four lines cross. A side that cannot be found keeps the line it had. */
  function sharpenQuad(rgba, W, H, quad) {
    var p = quad.map(function (q) { return [q[0] * W, q[1] * H]; });
    var mid = [0, 1].map(function (k) { return (p[0][k] + p[1][k] + p[2][k] + p[3][k]) / 4; });
    function grey(x, y) {
      x = clamp(x, 0, W - 1.001); y = clamp(y, 0, H - 1.001);
      var ix = x | 0, iy = y | 0, fx = x - ix, fy = y - iy, i = (iy * W + ix) * 4, n = i + W * 4;
      function g(j) { return (rgba[j] + 2 * rgba[j + 1] + rgba[j + 2]) / 4; }
      return (1 - fy) * ((1 - fx) * g(i) + fx * g(i + 4)) + fy * ((1 - fx) * g(n) + fx * g(n + 4));
    }
    function fit(points) {                                    // the line n·x = d with the least squares across it
      var mx = 0, my = 0, xx = 0, xy = 0, yy = 0;
      points.forEach(function (q) { mx += q[0]; my += q[1]; });
      mx /= points.length; my /= points.length;
      points.forEach(function (q) { var a = q[0] - mx, b = q[1] - my; xx += a * a; xy += a * b; yy += b * b; });
      var t = 0.5 * Math.atan2(2 * xy, xx - yy), n = [-Math.sin(t), Math.cos(t)];
      return [n[0], n[1], n[0] * mx + n[1] * my];
    }
    function bend(list) {                                     // o = c0 + c1·u + c2·u², twice: once with all, once without the strays
      var all = list.length, use = list, c = null;
      for (var go = 0; go < 3; go++) {
        var m = [0, 0, 0, 0, 0], t = [0, 0, 0];
        use.forEach(function (p) { var q = 1; for (var i = 0; i < 5; i++) { m[i] += q; if (i < 3) t[i] += q * p[1]; q *= p[0]; } });
        var inv = invert3([m[0], m[1], m[2], m[1], m[2], m[3], m[2], m[3], m[4]]);
        if (!inv) return null;
        c = [0, 3, 6].map(function (k) { return inv[k] * t[0] + inv[k + 1] * t[1] + inv[k + 2] * t[2]; });
        var far = function (p) { return Math.abs(c[0] + c[1] * p[0] + c[2] * p[0] * p[0] - p[1]); };
        if (go < 2) use = list.filter(function (p) { return far(p) < (go ? 2.5 : 6); });
        if (use.length < all * 0.8 || use.length < 24) return null;
      }
      return use[0][0] < 0.12 && use[use.length - 1][0] > 0.88 ? c : null;      // it has to be seen near both corners
    }
    function off(l, q) { return Math.abs(l[0] * q[0] + l[1] * q[1] - l[2]); }
    var most = Math.max(W, H) * 0.045, found = 0, bows = [null, null, null, null];
    var lines = [0, 1, 2, 3].map(function (s) {
      var a = p[s], b = p[(s + 1) % 4], len = dist(a, b);
      var out = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
      if ((mid[0] - a[0]) * out[0] + (mid[1] - a[1]) * out[1] > 0) out = [-out[0], -out[1]];
      var steps = [], ways = [];
      for (var k = 0; k < 40; k++) {
        var u = 0.04 + 0.92 * k / 39, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, best = 0, at = 0;
        var row = [];
        for (var d = most; d >= -most; d -= 1) row.push(grey(x + out[0] * d, y + out[1] * d));
        var rise = [];
        for (var i = 5; i < row.length - 5; i++) {
          // Five dots outside against five inside: the paper is the brighter side.
          var inside = (row[i + 1] + row[i + 2] + row[i + 3] + row[i + 4] + row[i + 5]) / 5;
          var outside = (row[i - 1] + row[i - 2] + row[i - 3] + row[i - 4] + row[i - 5]) / 5;
          rise.push(inside - outside); best = Math.max(best, inside - outside);
        }
        // The first real step on the way in, and the top of it: a ruled line or a row of print further in is a step up as well.
        for (var j = 0; j < rise.length; j++) if (rise[j] > best * 0.6) {
          while (rise[j + 1] > rise[j]) j++;
          // Between two dots, too: where the middle of the climb is. A whole dot either way would make a page that slides a hair look written on.
          var sum = 0, where = 0;
          for (var t = Math.max(0, j + 1); t < Math.min(row.length - 1, j + 9); t++) { var g = Math.max(0, row[t + 1] - row[t]); sum += g; where += g * (t + 0.5); }
          at = most - (sum ? where / sum : j + 5);
          break;
        }
        if (best > 14) { steps.push([x + out[0] * at, y + out[1] * at]); ways.push([u, at]); }
      }
      var kept = fit([a, b]);
      if (steps.length < 10) return kept;
      /* Paper that curls has a side that bows, and a straight line laid along part of a bow points past the corner. When
         nearly all of the steps lie on one gentle curve, it is followed out to its two ends, and those are the corners' line. */
      var bow = bend(ways);
      if (bow) { found++; bows[s] = { by: bow[2], out: out }; return fit([0, 1].map(function (u) { var o = bow[0] + bow[1] * u + bow[2] * u * u; return [a[0] + (b[0] - a[0]) * u + out[0] * o, a[1] + (b[1] - a[1]) * u + out[1] * o]; })); }
      var top = null;                                        // the line most of them agree on
      for (var i1 = 0; i1 < steps.length; i1 += 2) for (var i2 = i1 + 6; i2 < steps.length; i2 += 3) {
        var l = fit([steps[i1], steps[i2]]), near = steps.filter(function (q) { return off(l, q) < 2.2; });
        if (!top || near.length > top.length) top = near;
      }
      if (!top || top.length < steps.length * 0.4 || top.length < 8) return kept;
      found++;
      return fit(top);
    });
    var corners = [0, 1, 2, 3].map(function (i) {             // side 3 comes in to corner 0, side 0 goes out of it
      var l = lines[(i + 3) % 4], m = lines[i], det = l[0] * m[1] - l[1] * m[0];
      return Math.abs(det) < 1e-6 ? p[i] : [(l[2] * m[1] - l[1] * m[2]) / det, (l[0] * m[2] - l[2] * m[0]) / det];
    });
    // Never further than the search itself could reach: a wild crossing keeps Pagewise's corner.
    var ok = corners.every(function (c, i) { return dist(c, p[i]) < most * 2.4 && c[0] > -2 && c[1] > -2 && c[0] < W + 2 && c[1] < H + 2; });
    var sharp = (ok ? corners : p).map(function (c) { return [clamp(c[0] / W, 0, 1), clamp(c[1] / H, 0, 1)]; });
    // A bow of a dot or two is the measuring; more than that is the paper. (In between its ends a curve stands c2·u·(u − 1) off its chord.)
    if (ok && bows.some(function (b) { return b && Math.abs(b.by) / 4 > 2; })) {
      sharp.bow = bows.map(function (b) { return b && Math.abs(b.by) / 4 > 1 ? { by: b.by, x: b.out[0], y: b.out[1] } : null; });
    }
    return { quad: sharp, sides: ok ? found : 0 };
  }

  /* ================= THE SHEET'S TRUE SHAPE =================
     `quad` is upright already (see `turnQuad`). The answer is the page's
     width over its height as it lies on the desk.

     Two edges that are parallel on the desk meet somewhere in the picture.
     Where they meet, and how strong the lens is, says how far the sheet leans
     and so how much it has been squashed (Zhang and He's whiteboard method).
     With only ONE pair of edges meeting, a camera tipped straight forward as
     on a desk stand, the picture alone cannot give the lens strength. So the
     shape is worked out across the range real webcams and small gimbal
     cameras have, and a sheet that A4 fits anywhere in that range IS A4,
     which is what a worksheet is. Something that is plainly not A4 (a half
     sheet, a long strip) keeps the shape that was measured. */
  var A4 = 210 / 297;
  var LENS_LEAST = 0.5, LENS_MOST = 1.5, LENS_USUAL = 0.8;     // focal length ÷ the picture's longer side
  function shapeAtLens(p, f) {
    // (p: tl, tr, br, bl in pixels from the middle of the picture, over f.)
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var m1 = [p[0][0] / f, p[0][1] / f, 1], m2 = [p[1][0] / f, p[1][1] / f, 1];
    var m4 = [p[2][0] / f, p[2][1] / f, 1], m3 = [p[3][0] / f, p[3][1] / f, 1];
    var c14 = cross(m1, m4), k2 = dot(c14, m3) / dot(cross(m2, m4), m3), k3 = dot(c14, m2) / dot(cross(m3, m4), m2);
    var n2 = [0, 1, 2].map(function (i) { return k2 * m2[i] - m1[i]; });
    var n3 = [0, 1, 2].map(function (i) { return k3 * m3[i] - m1[i]; });
    var r = Math.sqrt(dot(n2, n2) / dot(n3, n3));
    return Number.isFinite(r) && r > 0.05 && r < 20 ? r : 0;
  }
  function pageShape(quad, W, H) {
    var p = quad.map(function (q) { return [(q[0] - 0.5) * W, (q[1] - 0.5) * H]; });
    var side = Math.max(W, H), lo = Infinity, hi = 0, usual = shapeAtLens(p, LENS_USUAL * side);
    for (var f = LENS_LEAST; f <= LENS_MOST + 1e-6; f += 0.1) {
      var r = shapeAtLens(p, f * side);
      if (r) { lo = Math.min(lo, r); hi = Math.max(hi, r); }
    }
    if (!usual) {
      usual = (dist(p[0], p[1]) + dist(p[2], p[3])) / Math.max(1, dist(p[1], p[2]) + dist(p[3], p[0]));
      lo = Math.min(lo, usual); hi = Math.max(hi, usual);
    }
    // 8% of slack: a sheet that curls, and corners that are found to the nearest pixel or two.
    var fits = [A4, 1 / A4].filter(function (a) { return a >= lo / 1.08 && a <= hi * 1.08; });
    if (fits.length) {
      var a = fits.sort(function (x, y) { return Math.abs(Math.log(x / usual)) - Math.abs(Math.log(y / usual)); })[0];
      return { ratio: a, a4: true, measured: usual };
    }
    return { ratio: clamp(usual, 0.2, 5), a4: false, measured: usual };
  }
  /* How big to make the page: its true shape, about as many pixels as the
     camera really saw, never more than `most`. A picture made bigger than what
     was seen costs memory and shows nothing new. */
  function pageSize(quad, W, H, most) {
    var p = quad.map(function (q) { return [q[0] * W, q[1] * H]; });
    var wide = Math.max(dist(p[0], p[1]), dist(p[2], p[3])), tall = Math.max(dist(p[1], p[2]), dist(p[3], p[0]));
    var shape = pageShape(quad, W, H), r = shape.ratio;
    // The longer of the two ways of reading its height: nothing seen is thrown away.
    var h = Math.max(tall, wide / r), w = h * r, s = Math.min(1, (most || LIMITS.pagePx) / Math.max(w, h));
    return { w: Math.max(32, Math.round(w * s)), h: Math.max(32, Math.round(h * s)), ratio: r, a4: shape.a4,
             seen: Math.round(Math.max(wide, tall)) };
  }
  /* The page in PDF points, which is what the worksheet screen draws in: real
     A4 for a sheet that is A4, so a pen is as thick here as on any worksheet. */
  function pagePoints(ratio, a4) {
    if (a4) return ratio < 1 ? { w: 595, h: 842 } : { w: 842, h: 595 };
    return ratio < 1 ? { w: Math.round(842 * ratio), h: 842 } : { w: 842, h: Math.round(842 / ratio) };
  }

  /* ================= CUTTING THE PAGE OUT =================
     Every pixel of the page asks the frame what is there. The far edge of a
     tilted sheet is stretched and the near edge shrunk; where it shrinks by
     more than half, four points are averaged so a thin pencil line is not
     stepped over. Colour is kept: a red cross is still red. */
  /* A page off a stapled booklet does not lie flat, and its sides bow. What each side does is known, so the page between
     them is moved by a share of each: half way down a page, half of what the top does and half of what the foot does.
     Four lists of (x, y) shifts in the picture, one for each dot along the top, right, foot and left of the page. */
  function unbend(m, bow, q, w, h) {
    return [0, 1, 2, 3].map(function (s) {
      var n = s % 2 ? h : w, list = new Float32Array(n * 2), b = bow[s], a = q[s], c = q[(s + 1) % 4], dx = c[0] - a[0], dy = c[1] - a[1], len = dx * dx + dy * dy;
      if (!b) return list;
      for (var k = 0; k < n; k++) {
        var f = k / (n - 1), p = mapThrough(m, s === 1 ? 1 : s === 3 ? 0 : f, s === 0 ? 0 : s === 2 ? 1 : f);
        var u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len, 0, 1), o = b.by * u * (u - 1);      // how far along that side, and how far off its chord
        list[k * 2] = b.x * o; list[k * 2 + 1] = b.y * o;
      }
      return list;
    });
  }
  function warp(frame, W, H, quad, w, h, turn) {
    var m = squareToQuad(turnQuad(quad, turn).map(function (p) { return [p[0] * (W - 1), p[1] * (H - 1)]; }));
    if (!m) throw new Error('Corners must outline one page without crossing.');
    var out = new Uint8ClampedArray(w * h * 4);
    var q = turnQuad(quad, turn).map(function (p) { return [p[0] * W, p[1] * H]; });
    var step = Math.max(dist(q[0], q[1]), dist(q[2], q[3])) / w, drop = Math.max(dist(q[1], q[2]), dist(q[3], q[0])) / h;
    var bent = quad.bow ? unbend(m, turnQuad(quad, turn).bow, q, w, h) : null;
    var many = Math.max(step, drop) > 1.6, off = many ? [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] : [[0, 0]];
    for (var y = 0, j = 0; y < h; y++) {
      for (var x = 0; x < w; x++, j += 4) {
        var r = 0, g = 0, b = 0;
        for (var s = 0; s < off.length; s++) {
          var ux = clamp((x + off[s][0]) / (w - 1), 0, 1), uy = clamp((y + off[s][1]) / (h - 1), 0, 1);
          var z = m[6] * ux + m[7] * uy + 1;
          var X = (m[0] * ux + m[1] * uy + m[2]) / z, Y = (m[3] * ux + m[4] * uy + m[5]) / z;
          if (bent) {
            X += (1 - uy) * bent[0][x * 2] + uy * bent[2][x * 2] + ux * bent[1][y * 2] + (1 - ux) * bent[3][y * 2];
            Y += (1 - uy) * bent[0][x * 2 + 1] + uy * bent[2][x * 2 + 1] + ux * bent[1][y * 2 + 1] + (1 - ux) * bent[3][y * 2 + 1];
          }
          X = clamp(X, 0, W - 1); Y = clamp(Y, 0, H - 1);
          var ix = Math.min(W - 2, X | 0), iy = Math.min(H - 2, Y | 0), fx = X - ix, fy = Y - iy;
          var p = (iy * W + ix) * 4, n = p + 4 * W;
          var a00 = (1 - fx) * (1 - fy), a10 = fx * (1 - fy), a01 = (1 - fx) * fy, a11 = fx * fy;
          r += a00 * frame[p] + a10 * frame[p + 4] + a01 * frame[n] + a11 * frame[n + 4];
          g += a00 * frame[p + 1] + a10 * frame[p + 5] + a01 * frame[n + 1] + a11 * frame[n + 5];
          b += a00 * frame[p + 2] + a10 * frame[p + 6] + a01 * frame[n + 2] + a11 * frame[n + 6];
        }
        out[j] = r / off.length; out[j + 1] = g / off.length; out[j + 2] = b / off.length; out[j + 3] = 255;
      }
    }
    return out;
  }

  /* ================= READING THE LIGHT =================
     `lightOf` answers three small squares for a flat page:
       ink   N × N, 0 to 1: how much darker than the paper AROUND it a cell is.
             A lamp on one side, a shadow across the corner or a yellow bulb
             change the paper and the ink together, so they drop out.
       lum   M × M, 0 to 1: how bright the paper itself is, against the
             brightest of the sheet. A hand is a large dim patch in this one
             and hardly shows in the other.
       tint  M × M: how coloured the paper is there. Paper is grey-white; skin
             is not, even when it is as bright as paper in shadow. */
  var N = 128, M = 24;
  function lightOf(rgba, w, h) {
    var lum = new Float32Array(M * M), tint = new Float32Array(M * M), i, x, y, c;
    // The paper: the 85th centile of each block, so print on it does not count as shade.
    for (var by = 0; by < M; by++) for (var bx = 0; bx < M; bx++) {
      var x0 = Math.floor(bx * w / M), x1 = Math.max(x0 + 1, Math.floor((bx + 1) * w / M));
      var y0 = Math.floor(by * h / M), y1 = Math.max(y0 + 1, Math.floor((by + 1) * h / M));
      var sx = Math.max(1, Math.floor((x1 - x0) / 10)), sy = Math.max(1, Math.floor((y1 - y0) / 10));
      var seen = [];
      for (y = y0; y < y1; y += sy) for (x = x0; x < x1; x += sx) {
        i = (y * w + x) * 4;
        var hi = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]), low = Math.min(rgba[i], rgba[i + 1], rgba[i + 2]);
        seen.push([(rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) / 4, hi ? (hi - low) / hi : 0]);
      }
      seen.sort(function (a, b) { return a[0] - b[0]; });
      var top = seen[Math.min(seen.length - 1, Math.floor(seen.length * 0.85))];
      lum[by * M + bx] = top[0]; tint[by * M + bx] = top[1];
    }
    function paperAt(fx, fy) {
      var gx = clamp(fx * M - 0.5, 0, M - 1.001), gy = clamp(fy * M - 0.5, 0, M - 1.001), ax = gx | 0, ay = gy | 0;
      var ux = gx - ax, uy = gy - ay, k = ay * M + ax;
      return (1 - uy) * ((1 - ux) * lum[k] + ux * lum[k + 1]) + uy * ((1 - ux) * lum[k + M] + ux * lum[k + M + 1]);
    }
    var ink = new Float32Array(N * N);
    for (var cy = 0; cy < N; cy++) for (var cx = 0; cx < N; cx++) {
      var ax0 = Math.floor(cx * w / N), ax1 = Math.max(ax0 + 1, Math.ceil((cx + 1) * w / N));
      var ay0 = Math.floor(cy * h / N), ay1 = Math.max(ay0 + 1, Math.ceil((cy + 1) * h / N));
      var paper = Math.max(24, paperAt((cx + 0.5) / N, (cy + 0.5) / N)), sum = 0, n = 0;
      for (y = ay0; y < ay1 && y < h; y++) for (x = ax0; x < ax1 && x < w; x++) {
        i = (y * w + x) * 4;
        c = 1 - ((rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) / 4) / paper;
        sum += c > 0.12 ? Math.min(1, (c - 0.12) * 1.6) : 0; n++;
      }
      ink[cy * N + cx] = n ? sum / n : 0;
    }
    var sorted = Array.from(lum).sort(function (a, b) { return a - b; }), white = Math.max(24, sorted[Math.floor(sorted.length * 0.9)]);
    for (i = 0; i < lum.length; i++) lum[i] = Math.min(1, lum[i] / white);
    var total = 0;
    for (i = 0; i < ink.length; i++) if (ink[i] > 0.06) total++;
    return { ink: ink, lum: lum, tint: tint, inked: total / ink.length, white: white };
  }
  /* The square, turned clockwise. */
  function turnMap(map, n, turn) {
    turn = turnOf(turn);
    if (!turn) return map;
    var out = new Float32Array(map.length);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var to = turn === 1 ? x * n + (n - 1 - y) : turn === 2 ? (n - 1 - y) * n + (n - 1 - x) : (n - 1 - x) * n + y;
      out[to] = map[y * n + x];
    }
    return out;
  }
  function turnLight(l, turn) {
    return { ink: turnMap(l.ink, N, turn), lum: turnMap(l.lum, M, turn), tint: turnMap(l.tint, M, turn), inked: l.inked, white: l.white };
  }

  /* ================= WHICH SHEET IS THIS, AND WHICH WAY UP? =================
     Two maps of one sheet agree cell by cell; two sheets do not, and one
     sheet upside down does not agree with itself. The maps are softened
     first, so a sheet found one cell to the left is still the same sheet. */
  function soften(map, n) {
    var out = new Float32Array(map.length);
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var s = 0, k = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
        var g = dx && dy ? 1 : dx || dy ? 2 : 4;
        s += g * map[Y * n + X]; k += g;
      }
      out[y * n + x] = s / k;
    }
    return out;
  }
  function likeness(a, b) {
    var n = a.length, ma = 0, mb = 0, i;
    for (i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
    ma /= n; mb /= n;
    var ab = 0, aa = 0, bb = 0;
    for (i = 0; i < n; i++) { var x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
    return aa > 1e-9 && bb > 1e-9 ? ab / Math.sqrt(aa * bb) : 0;
  }
  var SAME_SHEET = 0.52;            // what one sheet scores against itself, half covered in new writing, is over .7. Over this it is LOOKED AT as that sheet; `look` decides
  var ANOTHER_SHEET = 0.11;         // this much of the printing gone is not this sheet
  function matchPage(light, held) {
    var soft = soften(light.ink, N), best = null, next = 0;
    var ways = [0, 1, 2, 3].map(function (t) { return turnMap(soft, N, t); });
    (held || []).forEach(function (p) {
      if (!p || !p.light) return;
      var mine = p.soft || (p.soft = soften(p.light.ink, N));
      ways.forEach(function (m, t) {
        var s = likeness(m, mine);
        if (!best || s > best.score) { next = best ? best.score : 0; best = { num: p.num, turn: t, score: s }; }
        else if (s > next) next = s;
      });
    });
    if (!best) return null;
    best.next = next;
    best.sure = best.score >= SAME_SHEET && best.score - next >= 0.06;
    return best;
  }

  /* ================= WHAT IS NEW ON IT =================
     Compared by how much ink lies in a little window of 3 × 3 cells, not cell
     by cell: a ruled line that falls between two cells one time and inside one
     of them the next is the same line. And against the darkest such window
     around the same place, because a sheet that has slid by a hair is not a
     sheet that was written on. `gone` is the same the other way round, which
     is what something lying on the page does. */
  var MORE_INK = 0.31;
  function windows(map, n) {
    var out = new Float32Array(map.length), row = new Float32Array(map.length), x, y;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) row[y * n + x] = map[y * n + x] + (x ? map[y * n + x - 1] : 0) + (x < n - 1 ? map[y * n + x + 1] : 0);
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) out[y * n + x] = row[y * n + x] + (y ? row[(y - 1) * n + x] : 0) + (y < n - 1 ? row[(y + 1) * n + x] : 0);
    return out;
  }
  function whatChanged(was, now, n) {
    n = n || N;
    var A = windows(was, n), B = windows(now, n);
    function most(map, x, y) {
      var v = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < n && Y < n) v = Math.max(v, map[Y * n + X]);
      }
      return v;
    }
    var added = 0, gone = 0, had = 0, box = null;
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var i = y * n + x, before = most(A, x, y), after = most(B, x, y);
      if (A[i] > MORE_INK) had++;
      // Where there is print already, the light and the sharpness move it about a little: more is asked for there.
      if (B[i] - before > MORE_INK + before * 0.22) {
        added++;
        box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
      } else if (A[i] - after > MORE_INK + after * 0.22) gone++;
    }
    return { added: added, gone: gone, had: had, box: box && [box[0] / n, box[1] / n, (box[2] + 1) / n, (box[3] + 1) / n] };
  }
  var NEW_WRITING = 3;              // windows: a digit 5 mm high is six or more

  /* ================= IS SOMETHING IN THE WAY? =================
     A hand, a sleeve or a pencil case comes in over an EDGE of the sheet, and
     is dimmer or more coloured than paper. A printed photograph can be as
     dark but sits inside its margins. */
  function covered(light, was) {
    var bad = new Uint8Array(M * M), i;
    for (i = 0; i < bad.length; i++) {
      var dim = light.lum[i] < 0.5 || (light.lum[i] < 0.93 && light.tint[i] > 0.2);
      if (was) dim = (was.lum[i] - light.lum[i] > 0.22) || (light.tint[i] - was.tint[i] > 0.14 && was.lum[i] - light.lum[i] > 0.05);
      bad[i] = dim ? 1 : 0;
    }
    var seen = new Uint8Array(M * M), worst = 0;
    for (i = 0; i < bad.length; i++) {
      if (!bad[i] || seen[i]) continue;
      var q = [i], size = 0, edge = false;
      seen[i] = 1;
      while (q.length) {
        var k = q.pop(), x = k % M, y = (k / M) | 0;
        size++;
        if (!x || !y || x === M - 1 || y === M - 1) edge = true;
        [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(function (p) {
          var j = p[1] * M + p[0];
          if (p[0] >= 0 && p[1] >= 0 && p[0] < M && p[1] < M && bad[j] && !seen[j]) { seen[j] = 1; q.push(j); }
        });
      }
      if (edge) worst = Math.max(worst, size);
    }
    return worst / (M * M);
  }
  var IN_THE_WAY = 0.03;

  /* Lines of print run across a page: summed along the rows they make a comb,
     summed down the columns they do not. So whether a sheet is on its SIDE can
     be told without asking anybody. Which of the two upright ways, or the two
     sideways ones, cannot: that is asked once (index.html `scanUpright`).
     +1 lines run across, −1 lines run down, 0 cannot tell. */
  function linesRun(light) {
    function comb(byRow) {
      var sums = [], i, j;
      for (i = 0; i < N; i++) {
        var s = 0;
        for (j = 0; j < N; j++) s += Math.min(0.5, light.ink[byRow ? i * N + j : j * N + i]);
        sums.push(s);
      }
      var d = 0, t = 0;
      for (i = 1; i < N; i++) { d += Math.abs(sums[i] - sums[i - 1]); t += sums[i]; }
      return t ? d / t : 0;
    }
    var across = comb(true), down = comb(false);
    if (!across && !down) return 0;
    var r = across / Math.max(1e-6, down);
    return r > 1.25 ? 1 : r < 0.8 ? -1 : 0;
  }

  /* ================= THE WATCH =================
     One still in, one thing to do out. It holds no pictures: only the small
     maps of the sheets it knows and of the still before this one.

       none    no sheet found, or a blank one              why: edges | blank
       hold    not yet                                     why: moving | covered | full
       same    a sheet we have, with nothing new on it
       update  a sheet we have, with new writing on it     → replace its picture
       new     a sheet we have not seen                    → a page of its own

     A sheet has to look the same in two stills running before anything is
     done with it, so a page being turned or a hand on its way across is never
     taken for work. */
  function Watch() { this.pages = []; this.last = null; this.still = 0; this.lost = {}; }
  Watch.prototype.hold = function (num, light) {
    var p = this.pages.find(function (x) { return x.num === num; });
    if (!p) { p = { num: num }; this.pages.push(p); }
    p.light = light; p.soft = null;
    delete this.lost[num];
    return p;
  };
  Watch.prototype.drop = function (num) { this.pages = this.pages.filter(function (p) { return p.num !== num; }); };
  Watch.prototype.clear = function () { this.pages = []; this.last = null; this.still = 0; this.lost = {}; };
  Watch.prototype.look = function (seen, force) {
    var before = this.last;
    if (!seen || !seen.light) { this.last = null; this.still = 0; return { act: 'none', why: (seen && seen.why) || 'edges' }; }
    this.last = seen;
    if (seen.light.inked < 0.004) return { act: 'none', why: 'blank' };
    var light = seen.light, m = matchPage(light, this.pages), known = m && m.score >= SAME_SHEET ? m : null;
    var page = known && this.pages.find(function (p) { return p.num === known.num; });
    /* Lines ruled for answers look nearly the same both ways up. When the two
       ways score alike, a sheet that has not moved is the way up it was. */
    if (known && !known.sure && before && before.known && before.known.num === known.num && quadMoved(before.quad, seen.quad) < 0.02) {
      known = m = { num: before.known.num, turn: before.known.turn, score: known.score, next: known.next, sure: true };
    }
    seen.known = known;
    var up = turnLight(light, known ? known.turn : 0);
    // Two stills running, alike in every cell and with the sheet in one place.
    var steady = !!before && !!before.light && quadMoved(before.quad, seen.quad) < 0.025;
    if (steady) {
      var d = whatChanged(before.light.ink, light.ink);
      steady = d.added + d.gone < 14;
      seen.quiet = d.added + d.gone < NEW_WRITING;
    }
    this.still = steady ? this.still + 1 : 0;
    var way = covered(up, page && page.light);
    var out = { act: 'hold', why: '', num: known ? known.num : 0, turn: known ? known.turn : 0, score: m ? m.score : 0, light: up, cover: way, quiet: !!seen.quiet };
    if (way > IN_THE_WAY && !force) { out.why = 'covered'; return out; }
    if (!steady && !force) { out.why = 'moving'; return out; }
    if (!known) { out.act = 'new'; return out; }
    var c = whatChanged(page.light.ink, up.ink), missing = c.gone / Math.max(1, c.had), extra = c.added / Math.max(1, c.had);
    out.changed = c;
    /* PRINTING DOES NOT GO AWAY. Two worksheets from one school are laid out alike and can look like one sheet written
       on, and a second sheet taken for the first would lose the first one's marks. What tells them apart is the
       printing that has gone: a pupil adds, and can rub out no more than their own writing.
         gone, and other print in its place   another sheet: a page of its own
         gone, and nothing in its place       something lying on it, a white sleeve or a rubber: wait for it to go
         a little gone                        writing rubbed out: seen three times running, it is believed */
    if (missing > ANOTHER_SHEET && extra > ANOTHER_SHEET / 2 && m.score < 0.78) { out.act = 'new'; out.num = 0; out.turn = 0; out.light = light; seen.known = null; return out; }
    if (missing > ANOTHER_SHEET && extra <= ANOTHER_SHEET / 2 && !force) { out.why = 'covered'; return out; }
    if (c.gone > Math.max(6, c.had * 0.05) && !force) {
      this.lost[page.num] = (this.lost[page.num] || 0) + 1;
      if (this.lost[page.num] < 3) { out.why = 'covered'; return out; }
    } else delete this.lost[page.num];
    out.act = c.added >= NEW_WRITING || c.gone >= NEW_WRITING * 2 || force ? 'update' : 'same';
    return out;
  };

  /* ================= WHEN A PICTURE IS SENT =================
     PURE: `s` in, a decision out. Nothing is sent for being looked at; a page
     goes only when what is on it has changed since it was last read.
       s.auto     the student left "Mark as I work" on
       s.waiting  [{ num, since, quiet }] pages changed and not read yet
       s.sent     pictures sent by itself so far, s.allowed how many it may
       s.lastAt   when the last one went, s.busy one is on its way */
  function nextToSend(s, limits) {
    limits = limits || LIMITS;
    var waiting = (s.waiting || []).slice().sort(function (a, b) { return a.since - b.since; });
    if (!s.auto) return { send: 0, why: 'off' };
    if (!waiting.length) return { send: 0, why: 'nothing' };
    if (s.busy) return { send: 0, why: 'busy' };
    if (s.sent >= s.allowed) return { send: 0, why: 'budget' };
    if (s.lastAt && s.now - s.lastAt < limits.sendGapMs) return { send: 0, why: 'gap', wait: limits.sendGapMs - (s.now - s.lastAt) };
    var ready = waiting.filter(function (w) { return w.quiet || s.now - w.since >= limits.settleMs; })[0];
    return ready ? { send: ready.num, why: 'ready' } : { send: 0, why: 'writing' };
  }

  /* ================= WHERE A MODEL ANSWER IS WRITTEN =================
     Beside the student's own answer, on the emptiest paper near it (a word
     of the next question covered costs more than being further away), never
     over another note. `ink` is the page's own map, so "emptiest" is looked
     up rather than hoped for. Everything in and out is in page points.
       items  [{ x, y, w, h }] the mark's own place and the size the words need
       keep   boxes nothing may cover (the marks themselves) */
  function placeNotes(items, W, H, ink, keep) {
    var put = [], gap = 4;
    function hits(b, list) {
      return list.some(function (o) { return b.x < o.x + o.w + gap && o.x < b.x + b.w + gap && b.y < o.y + o.h + gap && o.y < b.y + b.h + gap; });
    }
    function under(b) {
      if (!ink) return 0;
      var x0 = clamp(Math.floor(b.x / W * N), 0, N - 1), x1 = clamp(Math.ceil((b.x + b.w) / W * N), 1, N);
      var y0 = clamp(Math.floor(b.y / H * N), 0, N - 1), y1 = clamp(Math.ceil((b.y + b.h) / H * N), 1, N), s = 0;
      for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) if (ink[y * N + x] > 0.06) s++;
      return s;
    }
    return (items || []).map(function (it) {
      var w = Math.min(it.w, W - 8), h = Math.min(it.h, H - 8), best = null;
      var xs = [it.x, it.x + 66, it.x - w - 6, W - w - 6, W / 2 - w / 2, 6, W * 0.12, W * 0.25], ys = [it.y - h / 2];
      for (var k = 0; k < 24; k++) { ys.push(it.y + 14 + k * 5); ys.push(it.y - h - 14 - k * 5); }
      // Beside the mark first, then anywhere on its level, then the rest of the page: a note always has a place.
      for (var all = 0; all < 2 && !best; all++) {
        if (all) { ys = []; for (var yy = 4; yy + h < H - 2; yy += Math.max(8, h / 2)) ys.push(yy); }
        ys.forEach(function (y) {
          xs.forEach(function (x) {
            var b = { x: clamp(x, 4, W - w - 4), y: clamp(y, 4, H - h - 4), w: w, h: h };
            if (hits(b, put) || hits(b, keep || [])) return;
            var cost = under(b) * 30 + Math.abs(b.y - it.y) + Math.abs(b.x - it.x) * 0.35;
            if (!best || cost < best.cost) { b.cost = cost; best = b; }
          });
        });
      }
      if (!best) best = { x: clamp(it.x, 4, W - w - 4), y: clamp(it.y + 14, 4, H - h - 4), w: w, h: h, cost: Infinity, over: true };
      put.push(best);
      return best;
    });
  }

  /* ================= THE PICTURES THAT EXIST RIGHT NOW =================
     Every canvas Da Vinci makes is written down when it is made and crossed
     off when it is emptied. Emptying is the two zeroes: a canvas with no size
     gives its pixels back at once, whoever still holds a reference to it. The
     clean-up test is one question of this list: is anything left? */
  function Ledger() { this.open = []; this.made = 0; this.gone = 0; }
  Ledger.prototype.take = function (canvas, what) { this.made++; this.open.push({ canvas: canvas, what: what || '' }); return canvas; };
  Ledger.prototype.drop = function (canvas) {
    var at = this.open.findIndex(function (o) { return o.canvas === canvas; });
    if (canvas) { try { canvas.width = 0; canvas.height = 0; } catch (e) { /* it is not a canvas any more */ } }
    if (at >= 0) { this.open.splice(at, 1); this.gone++; }
    return null;
  };
  Ledger.prototype.dropAll = function () { var me = this; this.open.slice().forEach(function (o) { me.drop(o.canvas); }); };
  Ledger.prototype.left = function (what) { return this.open.filter(function (o) { return !what || o.what === what; }).length; };

  function sizeWords(bytes) {
    if (!(bytes > 0)) return '0 KB';
    return bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + ' KB' : (bytes / 1048576).toFixed(1) + ' MB';
  }

  return {
    VERSION: VERSION, LIMITS: LIMITS, A4: A4, N: N, M: M, SAME_SHEET: SAME_SHEET, ANOTHER_SHEET: ANOTHER_SHEET, NEW_WRITING: NEW_WRITING,
    turnOf: turnOf, turnsFromDegrees: turnsFromDegrees, turnQuad: turnQuad, turnPoint: turnPoint,
    squareToQuad: squareToQuad, pageToFrame: pageToFrame, frameToPage: frameToPage, quadMoved: quadMoved,
    sharpenQuad: sharpenQuad, pageShape: pageShape, pageSize: pageSize, pagePoints: pagePoints, warp: warp,
    lightOf: lightOf, turnMap: turnMap, turnLight: turnLight, soften: soften, likeness: likeness, matchPage: matchPage,
    whatChanged: whatChanged, covered: covered, linesRun: linesRun,
    Watch: Watch, nextToSend: nextToSend, placeNotes: placeNotes, Ledger: Ledger, sizeWords: sizeWords
  };
});
