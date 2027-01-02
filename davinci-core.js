/* =====================================================================
   📷 DA VINCI, THE PART WITH NO CAMERA IN IT                  (v1.124.0)
   ---------------------------------------------------------------------
   Da Vinci watches a paper worksheet through a webcam. Everything it has
   to WORK OUT from a still picture is here, as plain functions over plain
   arrays: no DOM, no network, no storage, nothing kept between calls that
   the caller did not hand in. That is what lets tools/davinci-suite.mjs
   turn, tilt, darken and scribble on made-up worksheets and check to the
   pixel where a mark would land.

   davinci.js owns the camera, the screen and the clean-up. index.html owns
   the worksheet, the marking and the mistake book. davinci-page.js finds the
   sheet in the picture and says how sure it is.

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
  var node = typeof module === 'object' && module.exports, api = factory(node ? require('./davinci-page.js') : root.DaVinciPage);
  if (node) module.exports = api;
  else root.DaVinciCore = api;
})(typeof self !== 'undefined' ? self : this, function (Page) {
  'use strict';

  var VERSION = '1.129.0';

  /* ---- Numbers a teacher might want to change ----
     All in one place. davinci.js reads them; nothing else writes them down. */
  var LIMITS = {
    sampleMs: 1000,          // a still is looked at on the device this often
    sendGapMs: 5000,         // …and at most one page picture is sent this often by itself
    settleMs: 6000,          // still writing? the page is sent anyway after this long
    autoPictures: 80,        // pictures sent by itself before it asks to go on
    movingLooks: 3,          // looks at a sheet that will not lie still before it is read as it is
    coveredLooks: 4,         // looks at a sheet with a hand on it before the rest of it is read
    newSure: 0.6,            // how sure the finder has to be of an outline before it may become a NEW page (0 to 1)
    swaySure: 0.75,          // …and of one that will not lie still
    keepSure: 0.5,           // …before it may change a page there is already, or be drawn on the screen at all
    levelLeast: 0.5,         // how level the print has to lie in a new page, when that could be told
    poorLooks: 6,            // looks at a picture much less sharp than the page we have, before it is used after all
    leastCrisp: 0.12,        // under this a picture is a blur, and no new page is made of it straight away
    lostMs: 6000,            // no sheet to be sure of for this long: “Set the page edges myself” is offered in the panel
    refusedMs: 30000,        // an outline the AI said is no whole, flat page is not tried again for this long
    refusedLongMs: 60000,    // …and for this long once three of them running were refused
    checkGapMs: 3000,        // after such an answer no other outline is asked about for this long; longer each time running, up to 20 seconds
    wholeLooks: 3,           // looks with no edges to be found before the whole picture is taken as the page
    retryMs: 60000,          // marking failed three times running: tried once more after this long, and again
    maxPages: 12,            // sheets held in memory at once (an iPad has little of it)
    pagePx: 2000,            // the longest side of a page kept in memory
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
  function sharpenQuad(rgba, W, H, quad, reach) {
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
    var most = Math.max(W, H) * (reach || 0.045), found = 0, bows = [null, null, null, null];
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
    var o = { ink: turnMap(l.ink, N, turn), lum: turnMap(l.lum, M, turn), tint: turnMap(l.tint, M, turn), inked: l.inked, white: l.white };
    if (l.under) o.under = turnMap(l.under, M, turn);
    return o;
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

  /* ================= WHERE THE SHEET IS (v1.124.0) =================
     davinci-page.js finds it by its edges and says how sure it is. Two things are kept here for when it is not:
       follow       a sheet we KNOW is found by its print, from where it was (a hand on it, a corner out of the picture)
       wholePage    a picture that is nothing but a page of print IS the page
     Neither may make a new page out of a guess. v1.122.0 let the print lead wherever it liked: one bad outline became a
     page, the next look followed the print of THAT, and a single worksheet ended up as nine pages of slivers. */
  function small(rgba, W, H, most) {
    var k = Math.max(1, Math.ceil(Math.max(W, H) / most)), w = Math.floor(W / k), h = Math.floor(H / k), lum = new Float32Array(w * h), white = new Float32Array(w * h);
    var step = Math.max(1, Math.floor(k / 2));
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var R = 0, G = 0, B = 0, n = 0;
      for (var b = 0; b < k; b += step) for (var a = 0; a < k; a += step) { var i = ((y * k + b) * W + x * k + a) * 4; R += rgba[i]; G += rgba[i + 1]; B += rgba[i + 2]; n++; }
      R /= n; G /= n; B /= n;
      lum[y * w + x] = (R + 2 * G + B) / 4;
      white[y * w + x] = lum[y * w + x] - 0.9 * (Math.max(R, G, B) - Math.min(R, G, B));
    }
    return { w: w, h: h, lum: lum, white: white };
  }
  function turnOut(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
  /* Is this place inside those four corners, give or take a little? */
  function holds(quad, p, slack) {
    var c = [0, 1].map(function (i) { return quad.reduce(function (s, q) { return s + q[i] / 4; }, 0); }), way = 0;
    var big = quad.map(function (q) { return [q[0] + (q[0] > c[0] ? slack : -slack), q[1] + (q[1] > c[1] ? slack : -slack)]; });
    big.forEach(function (a, i) { way += turnOut(a, big[(i + 1) % 4], p) >= 0 ? 1 : -1; });
    return Math.abs(way) === 4;
  }
  function areaOf(p) { var s = 0; p.forEach(function (a, i) { var b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; }); return Math.abs(s / 2); }
  /* The picture's ink, small and soft: what a sheet's print is looked for in. */
  function inkOfFrame(rgba, W, H) {
    var g = small(rgba, W, H, 480), w = g.w, h = g.h, B = 20, bw = Math.ceil(w / B), bh = Math.ceil(h / B), paper = new Float32Array(bw * bh), out = new Float32Array(w * h), x, y;
    for (y = 0; y < bh; y++) for (x = 0; x < bw; x++) {
      var v = [];
      for (var b = y * B; b < Math.min(h, (y + 1) * B); b += 2) for (var a = x * B; a < Math.min(w, (x + 1) * B); a += 2) v.push(g.lum[b * w + a]);
      v.sort(function (p, q) { return p - q; }); paper[y * bw + x] = Math.max(24, v[Math.floor(v.length * 0.85)]);
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var gx = clamp(x / B - 0.5, 0, bw - 1), gy = clamp(y / B - 0.5, 0, bh - 1), ax = Math.min(bw - 2, gx | 0), ay = Math.min(bh - 2, gy | 0), ux = gx - ax, uy = gy - ay, k = Math.max(0, ay) * bw + Math.max(0, ax);
      var there = bw > 1 && bh > 1 ? (1 - uy) * ((1 - ux) * paper[k] + ux * paper[k + 1]) + uy * ((1 - ux) * paper[k + bw] + ux * paper[k + bw + 1]) : paper[0];
      var c = 1 - g.lum[y * w + x] / there;
      out[y * w + x] = c > 0.08 ? Math.min(1, (c - 0.08) * 1.6) : 0;
    }
    return { w: w, h: h, ink: out, lum: g.lum, white: g.white };
  }
  /* A sheet we know, followed by its print. The four corners are walked, a little at a time and less each time, to where
     what lies between them is most like the page we have. */
  var G = 72;
  function follow(frame, quad, turn, soft) {
    var want = new Float32Array(G * G), got = new Float32Array(G * G), x, y;
    for (y = 0; y < G; y++) for (x = 0; x < G; x++) want[y * G + x] = soft[Math.floor((y + 0.5) * N / G) * N + Math.floor((x + 0.5) * N / G)];
    function score(q) {
      var up = turnQuad(q, turn), m = squareToQuad(up);
      if (!m) return -1;
      for (var y = 0; y < G; y++) for (var x = 0; x < G; x++) {
        var u = (x + 0.5) / G, v = (y + 0.5) / G, z = m[6] * u + m[7] * v + 1, X = ((m[0] * u + m[1] * v + m[2]) / z) * frame.w, Y = ((m[3] * u + m[4] * v + m[5]) / z) * frame.h, s = 0;
        var ix = X | 0, iy = Y | 0;
        if (X >= 1 && Y >= 1 && ix < frame.w - 1 && iy < frame.h - 1) { var j = iy * frame.w + ix; s = (2 * frame.ink[j] + frame.ink[j - 1] + frame.ink[j + 1] + frame.ink[j - frame.w] + frame.ink[j + frame.w]) / 6; }
        got[y * G + x] = s;
      }
      return likeness(got, want);
    }
    var at = quad.map(function (p) { return p.slice(); }), best = score(at);
    function attempt(q) { var s = score(q); if (s > best + 1e-5) { best = s; at = q; return true; } return false; }
    [0.04, 0.02, 0.01, 0.005, 0.0025].forEach(function (d) {
      for (var go = 0; go < 6; go++) {
        var moved = false;
        [[d, 0], [-d, 0], [0, d], [0, -d]].forEach(function (v) { moved = attempt(at.map(function (p) { return [p[0] + v[0], p[1] + v[1]]; })) || moved; });      // the whole sheet slid
        [1 + d, 1 - d].forEach(function (k) { var c = [0, 1].map(function (i) { return at.reduce(function (s, p) { return s + p[i] / 4; }, 0); }); moved = attempt(at.map(function (p) { return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]; })) || moved; });
        if (d < 0.04) for (var i = 0; i < 4; i++) [[d, 0], [-d, 0], [0, d], [0, -d]].forEach(function (v) { moved = attempt(at.map(function (p, j) { return j === i ? [p[0] + v[0], p[1] + v[1]] : p; })) || moved; });
        if (!moved) break;
      }
    });
    return { quad: at, score: best };
  }
  /* Is this picture mostly a page of print? A room, a face or a bare desk is not, and is never taken for one: a page is
     mostly pale and uncoloured, and what is dark on it is thin strokes, in many places. */
  function wholePage(frame) {
    var w = frame.w, h = frame.h, pale = 0, thin = 0, dark = 0, tiles = new Uint16Array(64), sorted = Float32Array.from(frame.white).sort(), top = sorted[Math.floor(sorted.length * 0.9)];
    // A stroke of print is thin one way or the other; a hand, a laptop or a head of hair is thick both ways.
    var across = new Uint8Array(w * h), x, y, run;
    for (y = 0; y < h; y++) for (x = 0, run = 0; x <= w; x++) {
      if (x < w && frame.white[y * w + x] > top * 0.6) pale++;
      if (x < w && frame.ink[y * w + x] > 0.12) run++; else { if (run && run <= 7) for (var k = 1; k <= run; k++) across[y * w + x - k] = 1; run = 0; }
    }
    for (x = 0; x < w; x++) for (y = 0, run = 0; y <= h; y++) {
      if (y < h && frame.ink[y * w + x] > 0.12) { run++; dark++; if (across[y * w + x]) thinAt(x, y); }
      else { if (run && run <= 7) for (var j = 1; j <= run; j++) if (!across[(y - j) * w + x]) thinAt(x, y - j); run = 0; }
    }
    function thinAt(x, y) { thin++; tiles[Math.floor(y * 8 / h) * 8 + Math.floor(x * 8 / w)]++; }
    var spread = 0, enough = w * h / 64 * 0.012;
    tiles.forEach(function (n) { if (n > enough) spread++; });
    return top > 70 && pale / (w * h) > 0.55 && dark > w * h * 0.006 && dark < w * h * 0.35 && thin / dark > 0.35 && spread >= 14;
  }
  var ALL = [[0, 0], [1, 0], [1, 1], [0, 1]];
  /* THE SHEET IN THIS STILL, or null. `how` says which way it was found: edges | print | whole. `sure` is 0 to 1, and
     `straight` how level its print lies once it is flat (null: too little print to tell). What may be done with it at
     which `sure` is `Watch`'s business (LIMITS.keepSure, newSure, swaySure).
       o.manual  corners set by hand      o.pages  the sheets held      o.last  where one was last seen, { quad, num, turn }
       o.before  the look before this one
       o.misses  looks running with nothing to be sure of: a whole picture is the last thing tried, not the first */
  var PRINT_LEAST = 0.62, PRINT_MOST = 0.58;
  function findSheet(rgba, W, H, o) {
    var pages = o.pages || [], frame = null, best = null;
    function lit(quad, how, sure, straight) {
      var e = { quad: quad, how: how, sure: sure, straight: straight === undefined ? null : straight, light: lightOf(warp(rgba, W, H, quad, 512, 512, 0), 512, 512) };
      e.match = matchPage(e.light, pages);
      return e;
    }
    function frameInk() { return frame || (frame = inkOfFrame(rgba, W, H)); }
    if (o.manual) { var hand = lit(o.manual, 'edges', 1); hand.byHand = true; return hand; }
    // (A side that is out of the picture is worked out, not seen: given back as a hint, it would creep a little further out at every look.)
    var b = o.before, near = b && b.quad && !(b.sure < LIMITS.keepSure) && b.quad.every(function (q) { return q[0] >= 0 && q[1] >= 0 && q[0] <= 1 && q[1] <= 1; }) ? b.quad : null, p = Page.findPage(rgba, W, H, { near: near }), e = null;
    if (p) {
      var quad = p.full;
      /* Paper that curls has sides that bow, and straight sides laid along a bow miss its corners. When all four sides
         are seen, and one bends, they are followed out to where they really end (`sharpenQuad`). */
      if (!p.open && p.sure >= LIMITS.keepSure) { var s = sharpenQuad(rgba, W, H, quad, 0.016); if (s.quad.bow && s.sides === 4 && quadMoved(s.quad, quad) < 0.03 && Page.sane(s.quad, W, H).ok) quad = s.quad; }
      e = lit(quad, 'edges', p.sure, p.rows ? p.rows.score : null);
      e.open = p.open;
      if (e.sure >= LIMITS.keepSure) return e;
    }
    /* Not sure, and there is a page it could be: its print is looked for from where it was, and may only be found near
       there, in a shape a sheet can have, with its lines level. Even then it is never sure enough to be a NEW page. */
    var tries = o.last && o.last.num ? [o.last] : [];
    if (e && e.match && e.match.score > 0.45) tries.push({ quad: e.quad, num: e.match.num, turn: e.match.turn });
    tries.forEach(function (t) {
      var held = pages.find(function (x) { return x.num === t.num; });
      if (!held) return;
      var at = follow(frameInk(), t.quad, t.turn, held.soft || (held.soft = soften(held.light.ink, N)));
      if (at.score < PRINT_LEAST || !Page.sane(at.quad, W, H).ok || Page.shared(at.quad, t.quad) < 0.6) return;
      var rows = Page.straight(rgba, W, H, at.quad);
      if (rows && rows.score < 0.45) return;
      var c = lit(at.quad, 'print', Math.min(PRINT_MOST, 0.5 + (at.score - PRINT_LEAST) * 0.5), rows ? rows.score : null);
      if (c.match && c.match.num === t.num && c.match.score >= SAME_SHEET && (!best || c.match.score > best.match.score)) best = c;
    });
    if (best) return best;
    // No edge anywhere, look after look, and the picture is print from side to side: the camera is so close that the page is all there is.
    if ((o.misses || 0) >= LIMITS.wholeLooks - 1 && Math.min(W, H) >= 320 && wholePage(frameInk())) {
      var all = Page.straight(rgba, W, H, ALL);
      if (all && all.score > 0.6) return lit(ALL, 'whole', 0.7, all.score);
    }
    return e;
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
  function whatChanged(was, now, n, skip) {        // `skip` M × M: places that cannot be compared, for something lies on them
    n = n || N;
    var A = windows(was, n), B = windows(now, n);
    /* A camera sets its own brightness, and the same print is then fainter or blacker all over. That is not writing:
       the middle one of all the print's own changes is taken out first. */
    var ratios = [];
    for (var k = 0; k < A.length; k++) if (A[k] > 0.8 && !(skip && skip[Math.floor(((k / n) | 0) * M / n) * M + Math.floor((k % n) * M / n)])) ratios.push(B[k] / A[k]);
    if (ratios.length > 60) {
      ratios.sort(function (a, b) { return a - b; });
      var gain = clamp(ratios[ratios.length >> 1], 0.55, 1.8);
      if (Math.abs(gain - 1) > 0.03) B = B.map(function (v) { return v / gain; });
    }
    function most(map, x, y) {
      var v = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var X = x + dx, Y = y + dy;
        if (X >= 0 && Y >= 0 && X < n && Y < n) v = Math.max(v, map[Y * n + X]);
      }
      return v;
    }
    var added = 0, gone = 0, had = 0, box = null, off = null, cells = new Uint8Array(n * n);
    // Not the outermost 5 mm: a hair of desk is in it one time and not the next, and nobody writes there.
    var rim = Math.round(n * 0.024);
    for (var y = rim; y < n - rim; y++) for (var x = rim; x < n - rim; x++) {
      if (skip && skip[Math.floor(y * M / n) * M + Math.floor(x * M / n)]) continue;
      var i = y * n + x, before = most(A, x, y), after = most(B, x, y);
      if (A[i] > MORE_INK) had++;
      // Where there is print already, the light and the sharpness move it about a little: more is asked for there.
      if (B[i] - before > MORE_INK + before * 0.22) {
        added++; cells[i] = 1;
        box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y];
      } else if (A[i] - after > MORE_INK + after * 0.22) {
        gone++;
        off = off ? [Math.min(off[0], x), Math.min(off[1], y), Math.max(off[2], x), Math.max(off[3], y)] : [x, y, x, y];
      }
    }
    return { added: added, gone: gone, had: had, cells: cells, goneBox: off && [off[0] / n, off[1] / n, (off[2] + 1) / n, (off[3] + 1) / n], box: box && [box[0] / n, box[1] / n, (box[2] + 1) / n, (box[3] + 1) / n] };
  }
  var NEW_WRITING = 3;              // windows: a digit 5 mm high is six or more

  /* ================= IS SOMETHING IN THE WAY? =================
     A hand, a sleeve or a pencil case comes in over an EDGE of the sheet, and
     is dimmer or more coloured than paper. A printed photograph can be as
     dark but sits inside its margins. */
  function covered(light, was) { return coverOf(light, was).share; }
  /* …and where: `mask` M × M, with two cells to spare all round it: skin has a rim, and a shadow. */
  function coverOf(light, was) {
    var bad = new Uint8Array(M * M), mask = new Uint8Array(M * M), under = was && was.under, i;
    for (i = 0; i < bad.length; i++) {
      var dim = light.lum[i] < 0.5 || (light.lum[i] < 0.93 && light.tint[i] > 0.2), dark = dim;
      if (was) dim = (was.lum[i] - light.lum[i] > 0.22) || (light.tint[i] - was.tint[i] > 0.14 && was.lum[i] - light.lum[i] > 0.05);
      // Never seen without a hand on it: still under it while it looks as it did, and not like paper.
      if (under && under[i]) dim = dark && Math.abs(light.lum[i] - was.lum[i]) < 0.1 && Math.abs(light.tint[i] - was.tint[i]) < 0.09;
      bad[i] = dim ? 1 : 0;
    }
    var seen = new Uint8Array(M * M), worst = 0;
    for (i = 0; i < bad.length; i++) {
      if (!bad[i] || seen[i]) continue;
      var q = [i], size = 0, edge = false;
      seen[i] = 1;
      for (var head = 0; head < q.length; head++) {       // (the list is wanted again below)
        var k = q[head], x = k % M, y = (k / M) | 0;
        size++;
        if (!x || !y || x === M - 1 || y === M - 1) edge = true;
        [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(function (p) {
          var j = p[1] * M + p[0];
          if (p[0] >= 0 && p[1] >= 0 && p[0] < M && p[1] < M && bad[j] && !seen[j]) { seen[j] = 1; q.push(j); }
        });
      }
      if (edge) worst = Math.max(worst, size);
      if (edge && size > 2) q.forEach(function (k) {
        var x = k % M, y = (k / M) | 0;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4 && x + dx >= 0 && y + dy >= 0 && x + dx < M && y + dy < M) mask[(y + dy) * M + x + dx] = 1;
      });
    }
    return { share: worst / (M * M), mask: mask };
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

  /* ================= IS THIS AN OUTLINE A SHEET COULD HAVE? (v1.124.0) =================
     A sheet seen by a camera is four corners going round one way, none of them sharp as a needle, and no side many times
     the one across from it. Whatever found the outline, one that is not that is nobody's page. */
  function soundQuad(quad, W, H) {
    if (!quad || quad.length !== 4 || !quad.every(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); }) || !squareToQuad(quad)) return false;
    var p = quad.map(function (q) { return [q[0] * (W || 16), q[1] * (H || 9)]; }), side = Math.max(W || 16, H || 9), way = 0;
    for (var i = 0; i < 4; i++) {
      var a = p[(i + 3) % 4], b = p[i], c = p[(i + 1) % 4], ab = dist(a, b), bc = dist(b, c), cd = dist(c, p[(i + 2) % 4]);
      if (bc < side * 0.08 || ab / Math.max(1e-6, cd) > 4) return false;
      var turn = turnOut(a, b, c) / (ab * bc);              // the sine of the corner: 1 is square
      if (Math.abs(turn) < 0.42) return false;              // sharper than 25°, or nearly straight on
      way += turn > 0 ? 1 : -1;
    }
    return Math.abs(way) === 4;
  }
  /* How sharp a flat page is, whatever its size: the steepest steps from ink to paper on it, as steep as they would be on
     a page a thousand dots wide. A picture taken while something moved has none of them. */
  function crispness(rgba, w, h) {
    var counts = new Uint32Array(512), n = 0, sx = Math.max(1, Math.round(w / 420)), sy = Math.max(1, Math.round(h / 420)), white = 0, seen = 0;
    var mx = Math.ceil(w * 0.05), my = Math.ceil(h * 0.05);
    function g(i) { return (rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) / 4; }
    for (var y = my; y < h - my; y += sy) for (var x = mx; x < w - mx; x += sx) {
      var i = (y * w + x) * 4, d = Math.abs(g(i + 4) - g(i - 4)) + Math.abs(g(i + 4 * w) - g(i - 4 * w));
      counts[Math.min(511, d | 0)]++; n++; white += g(i); seen++;
    }
    if (!n) return 0;
    var left = n * 0.01, v = 511;
    while (v > 0 && (left -= counts[v]) > 0) v--;
    return v / Math.max(40, white / seen) * w / 1000;
  }

  /* ================= THE SAME SHEET, CUT OUT DIFFERENTLY (v1.124.0) =================
     `matchPage` compares two sheets cell by cell, which is right when both were cut out at the same corners. Half of the
     sheet, or the sheet with a strip of desk round it, then looks like a sheet never seen before, and that is how one
     worksheet became page 8 and page 9. So before anything is called new it is LAID ON the pages there are: where on a
     page could this be a part, or of what could that page be a part? Tried coarsely at every size and place, and the best
     few walked to where the print of the two falls on itself.
       at    the page's own four corners (0–1), as they lie in the picture that has just been cut out (turned by `turn`)
       score how alike the two are where they overlap, share how much of the smaller of them that is */
  var LAY = 32, FINE = 56;
  function shrink(map, n, to) {
    var out = new Float32Array(to * to), k = n / to;
    for (var y = 0; y < to; y++) for (var x = 0; x < to; x++) {
      var s = 0, c = 0;
      for (var b = Math.floor(y * k); b < Math.max(Math.floor(y * k) + 1, Math.floor((y + 1) * k)); b++) for (var a = Math.floor(x * k); a < Math.max(Math.floor(x * k) + 1, Math.floor((x + 1) * k)); a++) { s += map[b * n + a]; c++; }
      out[y * to + x] = s / c;
    }
    return out;
  }
  var SIZES = (function () { var o = []; for (var v = 0.45; v < 2.3; v *= 1.105) o.push(v); o.push(1); return o; })();
  function layOn(light, pages) {
    if (!pages || !pages.length) return null;
    var soft = soften(light.ink, N), rough = shrink(soften(soft, N), N, LAY), fine = shrink(soft, N, FINE), tries = [];
    var ways = [0, 1, 2, 3].map(function (t) { return { rough: turnMap(rough, LAY, t), fine: turnMap(fine, FINE, t) }; });
    /* One way of lying along one side, worked out once: which cell of the new picture each cell of the page falls in. */
    var along = [];
    SIZES.forEach(function (a) {
      [0, 0.17, 0.34, 0.5, 0.66, 0.83, 1].forEach(function (f, n) {
        if (n % 2 && a > 0.85 && a < 1.18) return;             // (hardly any room to move: the ends will do)
        if (a === 1 && f) return;
        var x0 = (1 - a) * f, list = new Int8Array(LAY), from = -1, to = -1;
        for (var i = 0; i < LAY; i++) { var u = ((i + 0.5) / LAY - x0) / a; list[i] = u >= 0 && u < 1 ? Math.min(LAY - 1, (u * LAY) | 0) : -1; if (list[i] >= 0) { if (from < 0) from = i; to = i; } }
        along.push({ a: a, x0: x0, list: list, from: from, to: to });
      });
    });
    // The page seen last first; and with a dozen pages on a slow device, not all of them in one look.
    var from = Date.now();
    pages.slice().sort(function (a, b) { return (b.seenAt || 0) - (a.seenAt || 0); }).forEach(function (p, i) {
      if (!p || !p.light || i && Date.now() - from > 220) return;
      var mine = p.soft || (p.soft = soften(p.light.ink, N)), want = p.rough || (p.rough = shrink(soften(mine, N), N, LAY)), here = [];
      if (!p.fine) p.fine = shrink(mine, N, FINE);
      // Lines of print run one way: a page upright or upside down is not looked for on its side.
      var level = linesRun(light), own = linesRun(p.light);
      ways.forEach(function (w, t) {
        if (level && own && (level === own) !== (t % 2 === 0)) return;
        along.forEach(function (Y) { along.forEach(function (X) {
          if (Y.a / X.a > 2.6 || X.a / Y.a > 2.6) return;
          var n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
          for (var y = Y.from; y <= Y.to; y++) { var row = Y.list[y] * LAY, at = y * LAY; for (var x = X.from; x <= X.to; x++) { var v = w.rough[row + X.list[x]], u = want[at + x]; sa += v; sb += u; aa += v * v; bb += u * u; ab += u * v; n++; } }
          if (n < LAY * LAY * 0.16) return;
          var va = aa - sa * sa / n, vb = bb - sb * sb / n;
          if (va < 1e-7 || vb < 1e-7) return;
          var s = (ab - sa * sb / n) / Math.sqrt(va * vb) * Math.min(1, 0.72 + 0.28 * n / (LAY * LAY));
          if (here.length < 10 || s > here[here.length - 1].s) {
            // The best of each neighbourhood, or all ten would be one place found ten times.
            var near = here.findIndex(function (c) { return c.t === t && Math.abs(c.X.a - X.a) + Math.abs(c.Y.a - Y.a) + Math.abs(c.X.x0 - X.x0) + Math.abs(c.Y.x0 - Y.x0) < 0.3; });
            if (near >= 0) { if (here[near].s >= s) return; here.splice(near, 1); }
            here.push({ s: s, p: p, t: t, X: X, Y: Y }); here.sort(function (a, b) { return b.s - a.s; }); if (here.length > 10) here.pop();
          }
        }); });
      });
      tries = tries.concat(here);
    });
    tries.sort(function (a, b) { return b.s - a.s; });
    var best = null;
    tries.slice(0, 14).forEach(function (c) {
      var x0 = -c.X.x0 / c.X.a, x1 = (1 - c.X.x0) / c.X.a, y0 = -c.Y.x0 / c.Y.a, y1 = (1 - c.Y.x0) / c.Y.a;
      var r = walk(ways[c.t].fine, c.p.fine, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], best ? best.score : 0);
      if (r && (!best || r.score > best.score)) best = { num: c.p.num, turn: c.t, at: r.at, score: r.score, share: r.share, page: c.p };
    });
    return best;
  }
  /* It is always the corners of the SMALLER of the two that are walked, over the other: corners far outside what can be
     seen would have to move a long way to move the print a little. */
  function walk(now, want, at, beat, near) {
    if (areaOf(at) <= 1.05) return pace(now, want, at, beat, near);
    var other = turnedOut(at), r = other && pace(want, now, other, beat, near), back = r && turnedOut(r.at);
    return back ? { at: back, score: r.score, share: r.share } : null;
  }
  function turnedOut(at) {
    var q = ALL.map(function (c) { return frameToPage(at, 0, c[0], c[1]); });
    return q.every(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); }) && squareToQuad(q) ? q : null;
  }
  function pace(now, want, at, beat, near) {
    var FINE = Math.round(Math.sqrt(now.length));
    var share = 0;
    function score(q) {
      var m = squareToQuad(q), n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
      if (!m) return -1;
      for (var y = 0; y < FINE; y++) for (var x = 0; x < FINE; x++) {
        var u = (x + 0.5) / FINE, v = (y + 0.5) / FINE, z = m[6] * u + m[7] * v + 1, X = ((m[0] * u + m[1] * v + m[2]) / z) * FINE - 0.5, Y = ((m[3] * u + m[4] * v + m[5]) / z) * FINE - 0.5;
        if (X < 0 || Y < 0 || X >= FINE - 1 || Y >= FINE - 1) continue;
        var ix = X | 0, iy = Y | 0, fx = X - ix, fy = Y - iy, j = iy * FINE + ix;
        var a = (1 - fy) * ((1 - fx) * now[j] + fx * now[j + 1]) + fy * ((1 - fx) * now[j + FINE] + fx * now[j + FINE + 1]), b = want[y * FINE + x];
        sa += a; sb += b; aa += a * a; bb += b * b; ab += a * b; n++;
      }
      var all = FINE * FINE, size = areaOf(q), low = Math.min(1, size) * all, va = aa - sa * sa / n, vb = bb - sb * sb / n;
      share = n / all / Math.min(1, 1 / Math.max(1e-6, size));                // of the smaller of the two
      if (n < all * 0.16 || va < 1e-7 || vb < 1e-7 || !low) return -1;
      return (ab - sa * sb / n) / Math.sqrt(va * vb);
    }
    var best = score(at), have = share;
    function attempt(q) { var s = score(q); if (s > best + 1e-4 && share > 0.5) { best = s; at = q; have = share; return true; } return false; }
    if (!near) [0.05, 0.025].forEach(function (d, step) {
      for (var go = 0; go < 5; go++) {
        var moved = false;
        [[d, 0], [-d, 0], [0, d], [0, -d]].forEach(function (v) { moved = attempt(at.map(function (p) { return [p[0] + v[0], p[1] + v[1]]; })) || moved; });
        [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(function (s) { [d, -d].forEach(function (v) { var k = s[0] % 2; moved = attempt(at.map(function (p, i) { return i === s[0] || i === s[1] ? (k ? [p[0] + v, p[1]] : [p[0], p[1] + v]) : p; })) || moved; }); });      // one side of it
        if (step) for (var i = 0; i < 4; i++) [[d, 0], [-d, 0], [0, d], [0, -d]].forEach(function (v) { moved = attempt(at.map(function (p, j) { return j === i ? [p[0] + v[0], p[1] + v[1]] : p; })) || moved; });
        if (!moved) break;
      }
    });
    if (best < Math.max(0.45, beat - 0.2)) return { at: at, score: best, share: have };
    // Near enough to slide the rest of the way: down the slope of the print itself, all four corners at once.
    for (var damp = 0.01, go = 0; go < 9 && damp < 100; go++) {
      var next = slide(now, want, at, FINE, damp);
      if (!next) break;
      var was = best;
      if (attempt(next)) { damp *= 0.3; if (best - was < 2e-4) break; } else damp *= 6;
    }
    return { at: at, score: best, share: have };
  }
  /* One step of least squares: how the four corners have to move for what lies under them to look more like the page. */
  function slide(now, want, at, n, damp) {
    var m = squareToQuad(at), d = 1e-3, ms = [], i, j, k;
    for (k = 0; k < 8; k++) { var q = at.map(function (p) { return p.slice(); }); q[k >> 1][k & 1] += d; ms.push(squareToQuad(q)); }
    if (!m || ms.some(function (x) { return !x; })) return null;
    var cells = [], sa = 0, sb = 0, aa = 0, bb = 0, c = 0;
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var u = (x + 0.5) / n, v = (y + 0.5) / n, z = m[6] * u + m[7] * v + 1, X = ((m[0] * u + m[1] * v + m[2]) / z) * n - 0.5, Y = ((m[3] * u + m[4] * v + m[5]) / z) * n - 0.5;
      if (X < 1 || Y < 1 || X >= n - 2 || Y >= n - 2) continue;
      var ix = X | 0, iy = Y | 0, fx = X - ix, fy = Y - iy, o = iy * n + ix, p00 = now[o], p10 = now[o + 1], p01 = now[o + n], p11 = now[o + n + 1];
      var a = (1 - fy) * ((1 - fx) * p00 + fx * p10) + fy * ((1 - fx) * p01 + fx * p11), b = want[y * n + x];
      cells.push(u, v, X, Y, a, b, (1 - fy) * (p10 - p00) + fy * (p11 - p01), (1 - fx) * (p01 - p00) + fx * (p11 - p10));
      sa += a; sb += b; aa += a * a; bb += b * b; c++;
    }
    if (c < n * n * 0.16) return null;
    sa /= c; sb /= c;
    var gain = Math.sqrt(Math.max(1e-9, bb / c - sb * sb) / Math.max(1e-9, aa / c - sa * sa)), A = new Float64Array(64), B = new Float64Array(8), J = new Float64Array(8);
    for (i = 0; i < cells.length; i += 8) {
      var U = cells[i], V = cells[i + 1], gx = cells[i + 6] * gain, gy = cells[i + 7] * gain, r = (cells[i + 4] - sa) * gain - (cells[i + 5] - sb);
      if (Math.abs(gx) + Math.abs(gy) < 1e-4) continue;
      for (k = 0; k < 8; k++) { var h = ms[k], w = h[6] * U + h[7] * V + 1; J[k] = (gx * (((h[0] * U + h[1] * V + h[2]) / w) * n - 0.5 - cells[i + 2]) + gy * (((h[3] * U + h[4] * V + h[5]) / w) * n - 0.5 - cells[i + 3])) / d; }
      for (j = 0; j < 8; j++) { B[j] -= J[j] * r; for (k = j; k < 8; k++) A[j * 8 + k] += J[j] * J[k]; }
    }
    for (j = 0; j < 8; j++) { for (k = 0; k < j; k++) A[j * 8 + k] = A[k * 8 + j]; }
    for (j = 0; j < 8; j++) A[j * 9] *= 1 + damp;
    for (j = 0; j < 8; j++) {                                 // solved by elimination
      var top = j; for (k = j + 1; k < 8; k++) if (Math.abs(A[k * 8 + j]) > Math.abs(A[top * 8 + j])) top = k;
      if (Math.abs(A[top * 8 + j]) < 1e-9) return null;
      if (top !== j) { for (k = 0; k < 8; k++) { var t = A[j * 8 + k]; A[j * 8 + k] = A[top * 8 + k]; A[top * 8 + k] = t; } var tb = B[j]; B[j] = B[top]; B[top] = tb; }
      for (i = j + 1; i < 8; i++) { var f = A[i * 8 + j] / A[j * 9]; for (k = j; k < 8; k++) A[i * 8 + k] -= f * A[j * 8 + k]; B[i] -= f * B[j]; }
    }
    for (j = 7; j >= 0; j--) { for (k = j + 1; k < 8; k++) B[j] -= A[j * 8 + k] * B[k]; B[j] /= A[j * 9]; }
    for (j = 0; j < 8; j++) if (!isFinite(B[j])) return null;
    return at.map(function (p, i) { return [p[0] + clamp(B[i * 2], -0.12, 0.12), p[1] + clamp(B[i * 2 + 1], -0.12, 0.12)]; });
  }
  /* The find of this look, put right by what is known of the pages there are. A part of a page we have, or that page with
     more round it, comes back with the PAGE's own corners, and `out`: which parts of it cannot be seen (M × M, as it was
     cut out). `raw` is the find as it was. `grown`: the page we have is only a part of what lies there. */
  var LIES_ON = 0.68, SAME_PRINT = 0.7;
  function alikeWhereSeen(a, b, out, under) {
    var A = soften(a, N), B = soften(b, N), x = [], y = [];
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var k = Math.floor(j * M / N) * M + Math.floor(i * M / N); if ((out && out[k]) || (under && under[k])) continue; x.push(A[j * N + i]); y.push(B[j * N + i]); }
    return x.length > N * N * 0.15 ? likeness(x, y) : 0;
  }
  function fitTo(rgba, W, H, e, pages, memo) {
    if (!e || !e.light || !pages || !pages.length || e.light.inked < 0.004) return e;
    var m = matchPage(e.light, pages);
    if (m && m.score >= 0.8) { if (memo) memo.quad = null; return e; }
    if (memo && memo.quad && memo.n === pages.length && memo.looks > 0 && quadMoved(memo.quad, e.quad) < 0.02 && likeness(memo.ink, soften(e.light.ink, N)) > 0.9) { memo.looks--; return e; }
    var l = layOn(e.light, pages), had = m ? m.score : 0;
    if (!l || l.score < LIES_ON || l.score < had + 0.04 || l.share < 0.55) { if (memo) { memo.quad = e.quad; memo.ink = soften(e.light.ink, N); memo.n = pages.length; memo.looks = 5; } return e; }
    if (memo) memo.quad = null;
    // The place is right to a few millimetres. Once more at the maps' full size, or a hair's shift would look like new writing.
    var fine = walk(turnMap(soften(e.light.ink, N), N, l.turn), l.page.soft, l.at, 0, true);
    if (fine && fine.score > 0) l.at = fine.at;
    var up = l.at.map(function (p) { return pageToFrame(e.quad, l.turn, p[0], p[1]); });
    var quad = turnQuad(up, turnOf(4 - l.turn)), map = squareToQuad(quad);
    if (!map || !soundQuad(quad, W, H)) return e;
    var light = lightOf(warp(rgba, W, H, quad, 512, 512, 0), 512, 512), out = null;
    for (var y = 0; y < M; y++) for (var x = 0; x < M; x++) {
      var a = mapThrough(map, x / M, y / M), b = mapThrough(map, (x + 1) / M, (y + 1) / M);
      if (Math.min(a[0], b[0]) < -0.004 || Math.min(a[1], b[1]) < -0.004 || Math.max(a[0], b[0]) > 1.004 || Math.max(a[1], b[1]) > 1.004) { out = out || new Uint8Array(M * M); out[y * M + x] = 1; }
    }
    /* Laid out alike is not the same: two worksheets of one school lie on each other well enough in the rough. Cell by
       cell, over what can be seen of both, only the sheet itself does. */
    var same = alikeWhereSeen(turnMap(light.ink, N, l.turn), l.page.light.ink, out && turnMap(out, M, l.turn), l.page.light.under);
    if (same < SAME_PRINT) { if (memo) { memo.quad = e.quad; memo.ink = soften(e.light.ink, N); memo.n = pages.length; memo.looks = 5; } return e; }
    var fit = { quad: quad, how: e.how, light: light, sure: Math.max(e.sure === undefined ? 1 : e.sure, same), straight: e.straight, raw: e, out: out, fitted: same, byHand: !!e.byHand };
    // The page there is was cut short: what lies there now is as much page again, and as pale as the rest of it.
    if (areaOf(l.at) < 0.8 && (e.sure === undefined ? 1 : e.sure) >= LIMITS.newSure) {
      var pale = 0, more = 0, ink = 0, box = turnQuad(l.at, turnOf(4 - l.turn));
      for (y = 0; y < M; y++) for (x = 0; x < M; x++) if (!holds(box, [(x + 0.5) / M, (y + 0.5) / M], 0)) { more++; if (e.light.lum[y * M + x] > 0.6) pale++; }
      for (y = 0; y < N; y += 2) for (x = 0; x < N; x += 2) if (e.light.ink[y * N + x] > 0.06 && !holds(box, [(x + 0.5) / N, (y + 0.5) / N], 0.02)) ink++;
      fit.grown = more > M * M * 0.15 && pale > more * 0.85 && ink > 12;
    }
    return fit;
  }

  /* ================= EDGES SET BY HAND: ARE THE CAMERA AND THE PAPER WHERE THEY WERE? =================
     The picture is kept as a few hundred greys, those outside the four corners and those inside. A page turned inside
     them changes nothing outside; a camera that was pushed changes most of it. On a plain desk there is little to see
     change, but paper that was pushed leaves desk inside the corners and lies, as white as it was, outside them. */
  function surround(rgba, W, H, quad) {
    var w = 32, h = 18, far = new Float32Array(w * h).fill(-1), own = new Float32Array(w * h).fill(-1), k = 0;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var at = [(x + 0.5) / w, (y + 0.5) / h], s = 0, n = 0, out = !holds(quad, at, 0.04);
      if (!out && !holds(quad, at, -0.03)) continue;         // on the edge itself
      for (var b = Math.floor(y * H / h); b < Math.floor((y + 1) * H / h); b += 6) for (var a = Math.floor(x * W / w); a < Math.floor((x + 1) * W / w); a += 6) { var i = (b * W + a) * 4; s += (rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) / 4; n++; }
      (out ? far : own)[y * w + x] = n ? s / n : 0;
      if (out) k++;
    }
    return { out: far, own: own, some: k >= 24 };            // none: the corners are the picture's own, and there is nothing to go by
  }
  function surroundMoved(a, b) {
    if (!a || !b || !a.some || !b.some) return false;
    function middle(list) { list = list.filter(function (v) { return v >= 0; }).sort(function (p, q) { return p - q; }); return list.length ? list[list.length >> 1] : 0; }
    var ratios = [], n = 0, far = 0, white = 0, bare = 0, inside = 0, i, paper = middle(Array.from(a.own));
    for (i = 0; i < a.out.length; i++) if (a.out[i] > 8 && b.out[i] > 8) ratios.push(b.out[i] / a.out[i]);
    ratios.sort(function (p, q) { return p - q; });
    var gain = ratios.length > 10 ? clamp(ratios[ratios.length >> 1], 0.5, 2) : 1;
    for (i = 0; i < a.out.length; i++) {
      if (a.out[i] >= 0) { n++; if (Math.abs(b.out[i] / gain - a.out[i]) > 22) far++; if (a.out[i] < paper * 0.75 && b.out[i] > paper * 0.82) white++; }
      if (a.own[i] >= 0) { inside++; if (b.own[i] / gain < a.own[i] * 0.75) bare++; }
    }
    return n > 0 && (far / n > 0.35 || white / n > 0.025 && bare / Math.max(1, inside) > 0.1);
  }

  /* ================= THE WATCH =================
     One still in, one thing to do out. It holds no pictures: only the small
     maps of the sheets it knows and of the still before this one.

       none    no sheet found, or a blank one              why: edges | blank
       hold    not yet                                     why: moving | covered | full
       same    a sheet we have, with nothing new on it
       update  a sheet we have, with new writing on it     → replace its picture
       better  a sheet we have only a part of, whole now   → replace its picture, and its shape
       new     a sheet we have not seen                    → a page of its own

     A sheet has to look the same in two stills running before anything is
     done with it, so a page being turned or a hand on its way across is not
     taken for work. BUT NOTHING IS WAITED FOR FOR EVER (v1.120.0): a sheet
     that will not lie still is read as it is after `movingLooks`, and one
     with a hand on it after `coveredLooks`, all but the part under the hand
     (`under`, M × M), which is read when the hand has gone.

     A WRONG OUTLINE IS WORSE THAN NONE (v1.124.0). One wrong page is kept,
     sent, marked, and then looked for again. So a NEW page asks more than a
     change to one there is: the finder has to be sure of it (`sure`, 0 to 1),
     its print has to lie level (`straight`), and it has to look the same twice
     running. What was refused, by the AI or by the student, is remembered
     (`refuse`) and not brought back a second later. */
  function Watch(limits) { this.limits = limits || LIMITS; this.clear(); }
  Watch.prototype.hold = function (num, light) {
    var p = this.pages.find(function (x) { return x.num === num; });
    if (!p) { p = { num: num }; this.pages.push(p); }
    p.light = light; p.soft = p.rough = p.fine = null; p.seenAt = this.looks;
    delete this.lost[num];
    return p;
  };
  Watch.prototype.drop = function (num) { this.pages = this.pages.filter(function (p) { return p.num !== num; }); };
  Watch.prototype.clear = function () { this.pages = []; this.last = null; this.still = 0; this.lost = {}; this.moving = 0; this.hands = 0; this.fresh = null; this.wasGone = false; this.odd = 0; this.other = 0; this.told = null; this.better = 0; this.refused = []; this.looks = 0; this.handSet = false; };
  Watch.prototype.now = function () { return Date.now(); };
  /* Not this one again. `forGood`: the student threw it away, so its print is not wanted, wherever it lies. Otherwise it is
     this outline that was wrong, and it is the outline that is not tried again for a while. */
  Watch.prototype.refuse = function (light, quad, forGood, ms) {
    this.refused.push({ num: 1, light: light, quad: quad || null, forGood: !!forGood, until: this.now() + (ms || this.limits.refusedMs) });
    if (this.refused.length > 12) this.refused.splice(this.refused.findIndex(function (r) { return !r.forGood; }) < 0 ? 0 : this.refused.findIndex(function (r) { return !r.forGood; }), 1);
  };
  Watch.prototype.wasRefused = function (light, quad) {
    var at = this.now();
    this.refused = this.refused.filter(function (r) { return r.forGood || r.until > at; });
    return this.refused.find(function (r) { return (r.forGood || !r.quad || quadMoved(r.quad, quad) < 0.05) && matchPage(light, [r]).score > 0.7; }) || null;
  };
  Watch.prototype.look = function (seen, force) {
    var before = this.last, me = this;
    this.looks++;
    if (!seen || !seen.light) { this.last = null; this.still = this.moving = this.hands = 0; return { act: 'none', why: (seen && seen.why) || 'edges' }; }
    this.last = seen;
    if (seen.light.inked < 0.004) return { act: 'none', why: 'blank' };
    var sure = seen.sure === undefined ? 1 : seen.sure, level = typeof seen.straight !== 'number' || seen.straight >= this.limits.levelLeast;
    var light = seen.light, m = matchPage(light, this.pages), known = m && m.score >= SAME_SHEET ? m : null;
    var page = known && this.pages.find(function (p) { return p.num === known.num; });
    /* Lines ruled for answers look nearly the same both ways up. When the two
       ways score alike, a sheet that has not moved is the way up it was. */
    if (known && !known.sure && before && before.known && before.known.num === known.num && quadMoved(before.quad, seen.quad) < 0.06) {
      known = m = { num: before.known.num, turn: before.known.turn, score: known.score, next: known.next, sure: true };
    }
    seen.known = known;
    if (page) page.seenAt = this.looks;
    var up = turnLight(light, known ? known.turn : 0), over = coverOf(up, page && page.light), skip = null;
    var away = seen.out && known ? turnMap(seen.out, M, known.turn) : null;                      // parts of the page the camera cannot see
    if (away) over.share = Math.max(0, over.share - away.reduce(function (n, v) { return n + (v ? 1 : 0); }, 0) / (M * M));
    // Two stills running, alike in every cell and with the sheet in nearly one place.
    var steady = !!before && !!before.light && quadMoved(before.quad, seen.quad) < 0.08;
    if (steady) {
      var d = whatChanged(before.light.ink, light.ink);
      steady = d.added + d.gone < Math.max(14, d.had * 0.06);
      seen.quiet = d.added + d.gone < NEW_WRITING;
    }
    this.still = steady ? this.still + 1 : 0;
    // The same print, though it sways: that can be read. Pages being leafed through are not alike, and are waited for.
    var alike = !!before && !!before.light && likeness(soften(before.light.ink, N), soften(light.ink, N)) > 0.6;
    this.moving = steady ? 0 : alike || (known && before && before.known && before.known.num === known.num) ? this.moving + 1 : 0;
    var out = { act: 'hold', why: '', num: known ? known.num : 0, turn: known ? known.turn : 0, score: m ? m.score : 0, light: up, cover: over.share, quiet: !!seen.quiet, under: null, sure: sure };
    // An outline it is not sure of changes nothing: no page comes of it, and none is painted over with it.
    if (sure < this.limits.keepSure && !force) { this.better = 0; out.why = 'unsure'; return out; }
    function mayBeNew() {                                     // '' it may, or why not yet
      // (How sure the FINDER was: lying on a page we have makes it surer that it is that page, and says nothing for a new one.)
      var raw = seen.raw || seen, found = raw.sure === undefined ? 1 : raw.sure;
      if (found < me.limits.newSure || !level) return 'unsure';
      if (!steady && !force && (found < me.limits.swaySure || (typeof seen.straight === 'number' && seen.straight < 0.6))) return 'moving';
      var was = force || seen.byHand ? null : me.wasRefused(raw.light, raw.quad);      // corners set by hand are the student's own word
      return was ? (was.forGood ? 'removed' : 'refused') : '';
    }
    if (!steady && !force && this.moving < this.limits.movingLooks) { out.why = over.share > IN_THE_WAY ? 'covered' : 'moving'; if (over.share > IN_THE_WAY) this.hands++; return out; }
    if (over.share > IN_THE_WAY) {
      this.hands++;
      if (!force && (this.hands < this.limits.coveredLooks || over.share > 0.6)) { out.why = 'covered'; return out; }
      skip = out.under = over.mask;
    } else this.hands = 0;
    if (away) { skip = skip ? skip.map(function (v, i) { return v || away[i] ? 1 : 0; }) : Uint8Array.from(away); out.under = skip; }
    // (A hand that stays has been waited for once: what is written beside it is seen as it is written.)
    function done(act) { me.moving = 0; if (act !== 'same') me.hands = skip && act === 'update' ? me.limits.coveredLooks - 2 : 0; out.act = act; return out; }
    if (!known) { this.better = 0; var not = mayBeNew(); if (not) { out.why = not; return out; } if (skip) up.under = skip; return done('new'); }
    /* Half of it was all there was to see, and now the rest is there too: two looks of that, and the page is the whole of it. */
    // …and so it is with corners just set by hand on a page that had been cut out wrongly: the student's are the right ones.
    var set = this.handSet && seen.byHand && seen.raw && quadMoved(seen.quad, seen.raw.quad) > 0.02;
    if ((seen.grown || set) && steady && over.share <= IN_THE_WAY) {
      if (++this.better >= 2) { this.better = 0; this.handSet = false; out.light = turnLight(seen.raw.light, known.turn); out.quad = seen.raw.quad; out.under = null; return done('better'); }
    } else this.better = 0;
    var hidden = page.light.under, blind = skip || hidden ? new Uint8Array(M * M) : null, shown = 0;
    if (blind) for (var i = 0; i < blind.length; i++) { blind[i] = (skip && skip[i]) || (hidden && hidden[i]) ? 1 : 0; if (hidden && hidden[i] && !(skip && skip[i])) shown++; }
    var c = whatChanged(page.light.ink, up.ink, N, blind), missing = c.gone / Math.max(1, c.had), extra = c.added / Math.max(1, c.had);
    out.changed = c;
    /* PRINTING DOES NOT GO AWAY. Two worksheets from one school are laid out alike and can look like one sheet written
       on, and a second sheet taken for the first would lose the first one's marks. What tells them apart is the
       printing that has gone: a pupil adds, and can rub out no more than their own writing.
         gone, and other print in its place   another sheet: a page of its own
         gone, and nothing in its place       something lying on it, a white sleeve or a rubber: wait for it to go
         a little gone                        writing rubbed out: seen three times running, it is believed */
    if (missing > ANOTHER_SHEET && extra > ANOTHER_SHEET / 2 && m.score < 0.78) {
      // With a hand on it the corners can be put wrong, and a page would then come in a second time: it is looked at again first.
      if (++this.other < (skip ? this.limits.coveredLooks : 2) && !force) { out.why = skip ? 'covered' : 'moving'; return out; }
      var no = mayBeNew(); if (no) { out.why = no; return out; }
      this.other = 0; out.num = 0; out.turn = 0; out.light = light; out.under = null; seen.known = null; return done('new'); }
    this.other = 0;
    if (c.gone > Math.max(6, c.had * 0.05) && !force) {
      this.lost[page.num] = (this.lost[page.num] || 0) + 1;
      if (this.lost[page.num] < (missing > ANOTHER_SHEET ? this.limits.coveredLooks : 3)) { out.why = 'covered'; return out; }
    } else delete this.lost[page.num];
    /* A camera that sways, or a page found by its print, differs a hair here and a hair there, somewhere else each time.
       Writing stays where it was written: it is new when two looks running find it in the same place. */
    var stays = 0, was = this.fresh && this.fresh.num === page.num ? this.fresh.cells : null;
    if (was) for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      if (!c.cells[y * N + x]) continue;
      near: for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < N && y + dy < N && was[(y + dy) * N + x + dx]) { stays++; break near; }
    }
    // All over the page and nowhere in particular: the page lies a hair differently. Four looks of it, and it is read again after all.
    var tiles = {}, wide = 0;
    if (stays >= NEW_WRITING) { for (var t = 0; t < c.cells.length; t++) if (c.cells[t]) tiles[((t / N / 16) | 0) * 8 + (((t % N) / 16) | 0)] = 1; wide = Object.keys(tiles).length; }
    if (wide > 12 && c.gone > c.added * 0.15) { this.odd++; if (this.odd < 4) stays = 0; } else this.odd = 0;
    this.fresh = { num: page.num, cells: c.cells };
    var rubbed = c.gone >= NEW_WRITING * 2 && c.goneBox && (c.goneBox[2] - c.goneBox[0]) * (c.goneBox[3] - c.goneBox[1]) < 0.08;      // one place, not a hair off all over
    if (!(stays >= NEW_WRITING || rubbed && this.wasGone || shown > 2 || force)) { this.wasGone = !!rubbed; out.fresh = c.added >= NEW_WRITING; return done('same'); }
    // What shows round a hand that rests there would be news again and again. Told once is enough, until it goes.
    if (skip && !force) {
      var told = this.told && this.told.num === page.num ? this.told.cells : null, old = 0;
      if (told) for (var o = 0; o < N * N; o++) if (c.cells[o] && told[o]) old++;
      if (told && old > c.added * 0.7) return done('same');
      this.told = { num: page.num, cells: c.cells };
    } else this.told = null;
    this.fresh = null; this.wasGone = false; this.odd = 0;
    // Under a hand, the page keeps what it had there.
    if (skip) out.light = up = patchLight(up, page.light, skip);
    return done('update');
  };
  function patchLight(now, was, mask) {
    var ink = now.ink.slice(), lum = now.lum.slice(), tint = now.tint.slice(), still = null;
    for (var i = 0; i < mask.length; i++) if (mask[i]) { lum[i] = was.lum[i]; tint[i] = was.tint[i]; if (was.under && was.under[i]) { still = still || new Uint8Array(M * M); still[i] = 1; } }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (mask[Math.floor(y * M / N) * M + Math.floor(x * M / N)]) ink[y * N + x] = was.ink[y * N + x];
    return { ink: ink, lum: lum, tint: tint, inked: now.inked, white: now.white, under: still };
  }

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

  /* ================= WHICH PART OF THE PAGE A QUESTION IS =================
     A mistake is kept with its own question and nothing else of the page (v1.122.0), and a photograph has no text to find
     it by. What is known is where every ANSWER on the page stands (`at`, out of 1000 across and down) and in what order. A
     question starts somewhere after the answer to the one before it, and is over before the answer to the one after it: so
     that is what is cut, from one answer to the next, and the reader finds the question inside it and cuts it down to size.
     It is always too much and never too little: a question with its diagram cut off cannot be done again.
       items   every row the marking read, in the order of the paper
       i       which of them
     Gives [{ page, top, bot }], in fractions of the page: two when the question runs over onto the next page. */
  var LEAST_PART = 0.18, PART_ROOM = 0.012, SIDE_BY_SIDE = 0.12;
  function mainNumber(n) { var m = /\d+/.exec(String(n == null ? '' : n)); return m ? m[0] : ''; }
  function questionParts(items, i) {
    var it = (items || [])[i];
    if (!it) return [];
    var from = Number(it.page) || Number(it.atPage) || 0;
    if (!(from >= 1)) return [];
    var to = Math.max(from, Math.min(from + 1, Math.max(Number(it.endPage) || 0, Number(it.atPage) || 0))), me = mainNumber(it.number);
    function high(x, page) {
      var y = x && x.at ? Number(x.at.y) : NaN;
      return isFinite(y) && (Number(x.atPage) || Number(x.page)) === page ? clamp(y / 1000, 0, 1) : null;
    }
    // (b) needs the words over (a), so the parts of one question are one question.
    function other(x) { return !!x && (!me || mainNumber(x.number) !== me); }
    /* Two questions side by side: a later one stands clearly higher than an earlier one. From one answer to the next is then
       no part of the page at all, so all of it is handed over. */
    function columns(page) {
      var low = -1;
      return items.some(function (x) { var y = high(x, page); if (y == null) return false; if (y < low - SIDE_BY_SIDE) return true; low = Math.max(low, y); return false; });
    }
    var out = [], k, y, own;
    for (var page = from; page <= to; page++) {
      var top = 0, bot = 1;
      own = high(it, page);
      if (!columns(page)) {
        if (page === from) for (k = i - 1; k >= 0; k--) {
          if (!other(items[k])) continue;
          y = high(items[k], page);
          if (y == null) { if ((Number(items[k].endPage) || Number(items[k].page)) < page) break; continue; }
          if (own == null || y < own - 0.02) top = Math.max(0, y - PART_ROOM);
          break;
        }
        if (page === to) for (k = i + 1; k < items.length; k++) {
          if (!other(items[k])) continue;
          y = high(items[k], page);
          if (y == null) { if (Number(items[k].page) > page) break; continue; }
          if (y > (own == null ? top : own) + 0.02) bot = Math.min(1, y + PART_ROOM);
          break;
        }
      }
      if (bot - top < LEAST_PART) {                          // a line or two: more likely a misplaced answer than a question that small
        var mid = own == null ? (top + bot) / 2 : own;
        top = clamp(Math.min(top, mid - LEAST_PART * 0.7), 0, 1 - LEAST_PART);
        bot = Math.min(1, Math.max(bot, top + LEAST_PART));
      }
      out.push({ page: page, top: top, bot: bot });
    }
    return out;
  }

  /* ================= WHERE THE CAMERA'S WINDOW GOES =================
     It is moved by its bar and resized by its corners, and it can never be put where it cannot be got back. `r` is
     where somebody would have it, { x, y, w, h }, on a screen of vw × vh. Held by whichever of top and bottom it is
     nearer to, so that when its words get longer it grows into the screen and not off it. */
  var WINDOW_LEAST = 240, WINDOW_GAP = 8;
  function windowFit(r, vw, vh) {
    var room = Math.max(WINDOW_LEAST, vw - 2 * WINDOW_GAP), w = clamp(Number(r.w) || 0, Math.min(WINDOW_LEAST, room), room);
    var h = Math.min(Number(r.h) || 0, vh - 2 * WINDOW_GAP), x = clamp(Number(r.x) || 0, WINDOW_GAP, Math.max(WINDOW_GAP, vw - w - WINDOW_GAP));
    var y = clamp(Number(r.y) || 0, WINDOW_GAP, Math.max(WINDOW_GAP, vh - h - WINDOW_GAP)), low = y + h / 2 > vh / 2;
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), low: low, off: Math.round(low ? vh - y - h : y), most: Math.round(low ? y + h - WINDOW_GAP : vh - y - WINDOW_GAP) };
  }
  /* A corner pulled by dx, dy: how wide the window is then. It keeps its shape, so either way of pulling makes it bigger. */
  function windowPull(corner, dx, dy, w) {
    var out = corner.indexOf('w') >= 0 ? -dx : dx, down = (corner.indexOf('n') >= 0 ? -dy : dy) * 1.3;
    return w + (Math.abs(down) > Math.abs(out) ? down : out);
  }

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
    whatChanged: whatChanged, covered: covered, coverOf: coverOf, linesRun: linesRun,
    inkOfFrame: inkOfFrame, follow: follow, wholePage: wholePage, findSheet: findSheet,
    soundQuad: soundQuad, crispness: crispness, layOn: layOn, fitTo: fitTo, alikeWhereSeen: alikeWhereSeen, surround: surround, surroundMoved: surroundMoved, Watch: Watch, nextToSend: nextToSend, placeNotes: placeNotes, Ledger: Ledger, windowFit: windowFit, windowPull: windowPull, questionParts: questionParts, WINDOW_LEAST: WINDOW_LEAST, sizeWords: sizeWords
  };
});
