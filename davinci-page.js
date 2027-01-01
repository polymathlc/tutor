/* =====================================================================
   📷 DA VINCI: WHERE IS THE PAGE?                             (v1.124.0)
   ---------------------------------------------------------------------
   One still in, four corners out, and HOW SURE it is of them. Plain
   functions over plain arrays: no DOM, no network, nothing kept.

   WHY THERE IS A FILE FOR THIS. v1.122.0 looked for the largest pale shape,
   and after that followed the print of the pages it already had. On a real
   table (a tablet on its dark case, a stack of paper, an arm) one wrong
   outline was taken in as a page, and every look after it went on chasing
   that page. Two things were missing, and they are what this file is:

     1. IT READS EDGES, not only brightness. The print is wiped off a small
        copy of the picture first (`closed`), so what is left are the edges of
        things. Straight edges become lines, lines become four-sided shapes,
        and each shape is asked: is there an edge all along your sides, is it
        pale and evenly lit inside, and something else outside?
     2. IT SAYS WHEN IT DOES NOT KNOW. `sure` is 0 to 1. A wrong outline that
        is called sure becomes a page of nonsense in a child's worksheet; a
        look that finds nothing costs one second. So every doubt counts down.

   THE THREE THINGS IT ANSWERS
     findPage(rgba, W, H, opts)   the page in this still, or null
     sane(quad, W, H)             could these four corners be a sheet at all?
     straight(rgba, W, H, quad)   flattened with them, does the print run
                                  straight and level?

   Quads are fractions of the picture, clockwise from the top left AS THE
   CAMERA SEES IT, as everywhere in Da Vinci.
   ===================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DaVinciPage = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = '1.128.1';

  /* ================= SMALL GEOMETRY ================= */
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function turnOut(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
  function areaOf(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return Math.abs(s / 2); }
  function middle(p) { var x = 0, y = 0; for (var i = 0; i < p.length; i++) { x += p[i][0]; y += p[i][1]; } return [x / p.length, y / p.length]; }
  /* The projective mapping that takes the unit square to four points, or null. (As in davinci-core.js.) */
  function squareToQuad(p) {
    var a = p[0], b = p[1], c = p[2], d = p[3];
    var u = b[0] - c[0], v = d[0] - c[0], s = b[1] - c[1], t = d[1] - c[1];
    var dx = a[0] - b[0] + c[0] - d[0], dy = a[1] - b[1] + c[1] - d[1], det = u * t - v * s;
    if (!isFinite(det) || Math.abs(det) < 1e-9) return null;
    var g = (dx * t - dy * v) / det, k = (dy * u - dx * s) / det;
    if (!(1 + g > 0) || !(1 + k > 0) || !(1 + g + k > 0)) return null;
    return [b[0] * (1 + g) - a[0], d[0] * (1 + k) - a[0], a[0], b[1] * (1 + g) - a[1], d[1] * (1 + k) - a[1], a[1], g, k, 1];
  }
  /* Clockwise, beginning with the corner nearest the picture's top left. */
  function ordered(p) {
    var q = p.slice(), from = 0;
    if (turnOut(q[0], q[1], q[2]) < 0) q.reverse();
    q.forEach(function (c, i) { if (c[0] + c[1] < q[from][0] + q[from][1]) from = i; });
    return [0, 1, 2, 3].map(function (i) { return q[(from + i) % 4]; });
  }

  /* ================= COULD THIS BE A SHEET? =================
     The gate for ANY four corners, whoever proposes them. A flat sheet under
     a real camera is a convex shape with no needle corners, and its far side
     is shorter than its near side by no more than a camera on a desk makes
     it. Gives { ok, why, worst }: `why` names the first thing wrong. */
  var LEAST_ANGLE = 38, MOST_ANGLE = 142, LEAST_AREA = 0.05, LEAST_SIDE = 0.14, MOST_LEAN = 2.6;
  function sane(quad, W, H) {
    function no(why) { return { ok: false, why: why }; }
    if (!quad || quad.length !== 4) return no('corners');
    var p = [], i;
    for (i = 0; i < 4; i++) {
      if (!quad[i] || !isFinite(quad[i][0]) || !isFinite(quad[i][1])) return no('corners');
      if (quad[i][0] < -0.35 || quad[i][0] > 1.35 || quad[i][1] < -0.35 || quad[i][1] > 1.35) return no('outside');
      p.push([quad[i][0] * W, quad[i][1] * H]);
    }
    var way = turnOut(p[0], p[1], p[2]) > 0 ? 1 : -1;
    for (i = 0; i < 4; i++) if (turnOut(p[i], p[(i + 1) % 4], p[(i + 2) % 4]) * way <= 1e-6) return no('crossed');
    if (areaOf(p) < W * H * LEAST_AREA) return no('small');
    var worst = 0, s = [];
    for (i = 0; i < 4; i++) {
      var a = p[(i + 3) % 4], b = p[i], c = p[(i + 1) % 4], ang = Math.acos(clamp(((a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) / (dist(a, b) * dist(b, c)), -1, 1)) * 180 / Math.PI;
      if (ang < LEAST_ANGLE || ang > MOST_ANGLE) return no('angle');
      worst = Math.max(worst, Math.abs(ang - 90));
      s.push(dist(b, c));
    }
    if (Math.min.apply(null, s) < Math.min(W, H) * LEAST_SIDE) return no('thin');
    var one = Math.max(s[0], s[2]) / Math.min(s[0], s[2]), two = Math.max(s[1], s[3]) / Math.min(s[1], s[3]);
    if (one > MOST_LEAN || two > MOST_LEAN || one * two > 3.6) return no('lean');
    var shape = shapeOf(p, W, H);
    if (!shape) return no('pose');
    return { ok: true, why: '', worst: worst, shape: shape.ratio, lens: shape.lens, bad: shape.bad };
  }
  /* The sheet's own shape for a usual lens, and how strong the lens would have to be for its corners to be square
     (0 when the sides are too near parallel to say). `bad` 0 to 1: how far that is from any camera there is. */
  function shapeOf(p, W, H) {
    var m = squareToQuad(p.map(function (q) { return [q[0] - W / 2, q[1] - H / 2]; })), side = Math.max(W, H);
    if (!m) return null;
    var g = m[6], k = m[7], lens = 0, bad = 0;
    // Columns of the mapping are the page's two directions seen by the lens: square to one another when f² = −(x·x′ + y·y′)/(g·k).
    var dot = m[0] * m[1] + m[3] * m[4];
    if (Math.abs(g * k) > 0.012) {
      var ff = -dot / (g * k);
      lens = ff > 0 ? Math.sqrt(ff) / side : 0;
      var off = lens ? Math.max(0, Math.log(0.42 / lens), Math.log(lens / 2.4)) : 1.2;
      bad = clamp(off, 0, 1) * clamp((Math.abs(g * k) - 0.012) / 0.05, 0, 1);
    }
    var f = 0.8 * side, x = Math.sqrt(m[0] * m[0] + m[3] * m[3] + g * g * f * f), y = Math.sqrt(m[1] * m[1] + m[4] * m[4] + k * k * f * f), cos = Math.abs((dot + g * k * f * f) / (x * y));
    // With a usual lens, how far from square would the sheet's corner be?
    if (!lens) bad = Math.max(bad, clamp((cos - 0.35) * 2, 0, 1));
    return x > 0 && y > 0 ? { ratio: x / y, lens: lens, bad: bad, cos: cos } : null;
  }

  /* ================= THE PICTURE, SMALL AND WITH THE PRINT WIPED OFF =================
       lum    how bright, by its root, so a dim corner counts like a bright one
       pap    how much like paper: bright, and with little colour in it
     and both again `closed`: every dark stroke thinner than some 6 mm is
     filled with the paper round it. What is left has the edges of THINGS. */
  var SMALL = 460;
  function shrink(rgba, W, H) {
    var k = Math.max(1, Math.round(Math.max(W, H) / SMALL)), w = Math.floor(W / k), h = Math.floor(H / k), n = w * h;
    var lum = new Float32Array(n), pap = new Float32Array(n), tint = new Float32Array(n), step = k > 3 ? 2 : 1;
    for (var y = 0, o = 0; y < h; y++) for (var x = 0; x < w; x++, o++) {
      var R = 0, G = 0, B = 0, c = 0;
      for (var b = 0; b < k; b += step) for (var a = 0, i = ((y * k + b) * W + x * k) * 4; a < k; a += step, i += 4 * step) { R += rgba[i]; G += rgba[i + 1]; B += rgba[i + 2]; c++; }
      R /= c; G /= c; B /= c;
      var hi = R > G ? (R > B ? R : B) : G > B ? G : B, lo = R < G ? (R < B ? R : B) : G < B ? G : B, l = (R + 2 * G + B) / 4;
      lum[o] = 16 * Math.sqrt(l);
      tint[o] = hi > 0 ? (hi - lo) / (hi + 12) : 0;
      pap[o] = 16 * Math.sqrt(Math.max(0, l - 0.9 * (hi - lo)));
    }
    return { w: w, h: h, k: k, lum: lum, pap: pap, tint: tint };
  }
  /* The largest (or smallest) in a window of 2r + 1, along the rows and then the columns. */
  function reach(src, w, h, r, most) {
    var mid = new Float32Array(src.length), out = new Float32Array(src.length), x, y, d, v, t, i;
    for (y = 0; y < h; y++) for (x = 0, i = y * w; x < w; x++, i++) {
      v = src[i];
      var a = x < r ? -x : -r, b = x + r >= w ? w - 1 - x : r;
      for (d = a; d <= b; d++) { t = src[i + d]; if (most ? t > v : t < v) v = t; }
      mid[i] = v;
    }
    for (y = 0; y < h; y++) {
      var c = y < r ? -y : -r, e = y + r >= h ? h - 1 - y : r;
      for (x = 0, i = y * w; x < w; x++, i++) {
        v = mid[i];
        for (d = c; d <= e; d++) { t = mid[i + d * w]; if (most ? t > v : t < v) v = t; }
        out[i] = v;
      }
    }
    return out;
  }
  function closed(src, w, h, r) { return reach(reach(src, w, h, r, true), w, h, r, false); }
  function smooth(src, w, h) {
    var mid = new Float32Array(src.length), out = new Float32Array(src.length), x, y, i;
    for (y = 0; y < h; y++) for (x = 0, i = y * w; x < w; x++, i++) mid[i] = (src[x ? i - 1 : i] + 2 * src[i] + src[x < w - 1 ? i + 1 : i]) / 4;
    for (y = 0; y < h; y++) for (x = 0, i = y * w; x < w; x++, i++) out[i] = (mid[y ? i - w : i] + 2 * mid[i] + mid[y < h - 1 ? i + w : i]) / 4;
    return out;
  }
  /* Which way it gets brighter, and how fast, at every dot; and the dots that are the ridge of an edge. */
  function slopes(list, w, h, keep) {
    var gx = new Float32Array(w * h), gy = new Float32Array(w * h), mag = new Float32Array(w * h), i, x, y;
    list.forEach(function (one) {
      var f = one[0], by = one[1];
      for (y = 1; y < h - 1; y++) for (x = 1, i = y * w + 1; x < w - 1; x++, i++) {
        var a = f[i - w - 1], b = f[i - w], c = f[i - w + 1], d = f[i - 1], e = f[i + 1], g = f[i + w - 1], j = f[i + w], k = f[i + w + 1];
        var X = (c + 2 * e + k - a - 2 * d - g) * by / 4, Y = (g + 2 * j + k - a - 2 * b - c) * by / 4, m = X * X + Y * Y;
        if (m > mag[i]) { mag[i] = m; gx[i] = X; gy[i] = Y; }
      }
    });
    for (i = 0; i < mag.length; i++) mag[i] = Math.sqrt(mag[i]);
    var ridge = [];
    for (y = 2; y < h - 2; y++) for (x = 2, i = y * w + 2; x < w - 2; x++, i++) {
      if (mag[i] < keep) continue;
      var ax = Math.abs(gx[i]), ay = Math.abs(gy[i]), sx = gx[i] > 0 ? 1 : -1, sy = gy[i] > 0 ? 1 : -1, t, one1, two;
      if (ax > ay) { t = ay / ax; one1 = (1 - t) * mag[i + sx] + t * mag[i + sx + sy * w]; two = (1 - t) * mag[i - sx] + t * mag[i - sx - sy * w]; }
      else { t = ax / (ay || 1); one1 = (1 - t) * mag[i + sy * w] + t * mag[i + sy * w + sx]; two = (1 - t) * mag[i - sy * w] + t * mag[i - sy * w - sx]; }
      if (mag[i] >= one1 && mag[i] > two) ridge.push(i);
    }
    return { gx: gx, gy: gy, mag: mag, ridge: ridge };
  }

  /* ================= STRAIGHT EDGES =================
     Every dot on a ridge votes for the lines that could run through it, and
     only for those that face the way it does: the side it is BRIGHTER on is
     part of the vote (n points to the bright side), so the left edge of a
     sheet and the right edge of a dark phone are never one line. The line with
     the most votes is taken, laid exactly, and its dots leave; then the next. */
  var MOST_LINES = 42, WAYS = 180;
  function edgeLines(s, w, h, most) {
    var half = Math.ceil(Math.hypot(w, h) / 2) + 2, deep = half * 2, votes = new Float32Array(WAYS * deep), n = s.ridge.length, i, k;
    var cos = [], sin = [], way = new Int16Array(n), X = new Float32Array(n), Y = new Float32Array(n), heavy = new Float32Array(n), gone = new Uint8Array(n);
    for (i = 0; i < WAYS; i++) { cos.push(Math.cos(i * 2 * Math.PI / WAYS)); sin.push(Math.sin(i * 2 * Math.PI / WAYS)); }
    function vote(i, by) {
      for (var d = -2; d <= 2; d++) {
        var a = (way[i] + d + WAYS) % WAYS, r = Math.round(X[i] * cos[a] + Y[i] * sin[a]) + half;
        votes[a * deep + r] += by * heavy[i] * (d === 0 ? 1 : d === 1 || d === -1 ? 0.9 : 0.6);
        if (by < 0) stale[a] = 1;
      }
    }
    for (k = 0; k < n; k++) {
      i = s.ridge[k]; X[k] = i % w - w / 2; Y[k] = ((i / w) | 0) - h / 2;
      way[k] = Math.round(Math.atan2(s.gy[i], s.gx[i]) * WAYS / (2 * Math.PI) + WAYS) % WAYS;
      heavy[k] = 0.4 + Math.min(1, s.mag[i] / 22); vote(k, 1);
    }
    var lines = [], least = Math.min(w, h) * 0.09, tops = new Float32Array(WAYS), where = new Int32Array(WAYS), stale = new Uint8Array(WAYS).fill(1);
    most = most || MOST_LINES;
    for (var go = 0; go < most * 4 && lines.length < most; go++) {
      var top = 0, at = -1;
      // (Only the directions that lost votes are gone through again.)
      for (var r = 0; r < WAYS; r++) {
        if (stale[r]) { stale[r] = 0; tops[r] = 0; for (i = r * deep; i < (r + 1) * deep; i++) if (votes[i] > tops[r]) { tops[r] = votes[i]; where[r] = i; } }
        if (tops[r] > top) { top = tops[r]; at = where[r]; }
      }
      if (top < least * 0.42) break;
      var a = (at / deep) | 0, l = { x: cos[a], y: sin[a], d: at % deep - half };
      var got = null;
      for (var pass = 0; pass < 3; pass++) {
        got = near(l, pass === 0 ? 2.2 : 1.5);
        if (got.length < 8) break;
        var mx = 0, my = 0, xx = 0, xy = 0, yy = 0, sum = 0;
        got.forEach(function (j) { mx += X[j] * heavy[j]; my += Y[j] * heavy[j]; sum += heavy[j]; });
        mx /= sum; my /= sum;
        got.forEach(function (j) { var p = X[j] - mx, q = Y[j] - my; xx += heavy[j] * p * p; xy += heavy[j] * p * q; yy += heavy[j] * q * q; });
        var t = 0.5 * Math.atan2(2 * xy, xx - yy), nx = -Math.sin(t), ny = Math.cos(t);
        if (nx * l.x + ny * l.y < 0) { nx = -nx; ny = -ny; }
        if (nx * l.x + ny * l.y < 0.97) break;
        l = { x: nx, y: ny, d: nx * mx + ny * my };
      }
      got = near(l, 2);
      got.forEach(function (j) { if (!gone[j]) { gone[j] = 1; vote(j, -1); } });
      if (got.length < least) {                               // not a line after all: nothing right beside it is one either
        for (var da = -2; da <= 2; da++) { var ra = (a + da + WAYS) % WAYS; stale[ra] = 1; for (var dr = -3; dr <= 3; dr++) { var vi = at % deep + dr; if (vi >= 0 && vi < deep) votes[ra * deep + vi] = 0; } }
        continue;
      }
      votes[at] = 0; stale[a] = 1;
      lines.push(l);
    }
    function near(l, slack) {
      var out = [];
      for (var j = 0; j < n; j++) {
        if (gone[j]) continue;
        if (Math.abs(l.x * X[j] + l.y * Y[j] - l.d) > slack) continue;
        if (cos[way[j]] * l.x + sin[way[j]] * l.y > 0.93) out.push(j);
      }
      return out;
    }
    // Where along each line there is an edge: counted once, so that any stretch of it can be asked for at no cost.
    lines.forEach(function (l) {
      var seen = new Uint8Array(deep + 2), run = new Uint16Array(deep + 3), lo = deep, hi = 0;
      for (var j = 0; j < n; j++) {
        if (Math.abs(l.x * X[j] + l.y * Y[j] - l.d) > 2.4 || cos[way[j]] * l.x + sin[way[j]] * l.y < 0.88) continue;
        var t = Math.round(-l.y * X[j] + l.x * Y[j]) + half;
        if (t < 1 || t > deep) continue;
        seen[t] = seen[t - 1] = seen[t + 1] = 1; lo = Math.min(lo, t); hi = Math.max(hi, t);
      }
      for (var k = 0; k < seen.length; k++) run[k + 1] = run[k] + seen[k];
      l.run = run; l.half = half; l.lo = lo - half; l.hi = hi - half; l.many = run[seen.length];
    });
    return lines;
  }
  function along(l, t0, t1) {
    var a = Math.min(t0, t1), b = Math.max(t0, t1), n = l.run.length - 1;
    return l.run[clamp(Math.round(b) + l.half, 0, n)] - l.run[clamp(Math.round(a) + l.half, 0, n)];
  }

  /* ================= FOUR LINES THAT COULD BE A SHEET =================
     Two pairs of lines that face each other. The picture's own four edges may
     stand in for a side the camera cut off, two of them at the most. */
  function foursOf(lines, w, h, most, many) {
    var all = lines.slice(), W = w / 2, H = h / 2;
    [[1, 0, -W], [-1, 0, -W], [0, 1, -H], [0, -1, -H]].forEach(function (e) { all.push({ x: e[0], y: e[1], d: e[2], rim: true, many: 0 }); });
    var pairs = [], i, j, least = Math.min(w, h) * 0.16;
    for (i = 0; i < all.length; i++) for (j = i + 1; j < all.length; j++) {
      var a = all[i], b = all[j];
      if (a.rim && b.rim) { if (a.x * b.x + a.y * b.y > -0.9) continue; }
      if (a.x * b.x + a.y * b.y > -0.34) continue;
      // They face each other: the middle of either is on the bright side of the other.
      var am = a.rim ? [a.x * a.d, a.y * a.d] : place(a, (a.lo + a.hi) / 2), bm = b.rim ? [b.x * b.d, b.y * b.d] : place(b, (b.lo + b.hi) / 2);
      if (a.x * bm[0] + a.y * bm[1] - a.d < least || b.x * am[0] + b.y * am[1] - b.d < least) continue;
      pairs.push({ a: a, b: b, many: a.many + b.many + (a.rim || b.rim ? 20 : 0) });
    }
    pairs.sort(function (p, q) { return q.many - p.many; });
    pairs.length = Math.min(pairs.length, many || 220);
    var out = [], big = w * h;
    for (i = 0; i < pairs.length; i++) for (j = i + 1; j < pairs.length; j++) {
      var p = pairs[i], q = pairs[j];
      if (Math.abs(p.a.x * q.a.x + p.a.y * q.a.y) > 0.8 || Math.abs(p.b.x * q.b.x + p.b.y * q.b.y) > 0.8) continue;
      var rims = (p.a.rim ? 1 : 0) + (p.b.rim ? 1 : 0) + (q.a.rim ? 1 : 0) + (q.b.rim ? 1 : 0);
      if (rims > 2) continue;
      var side = [p.a, q.a, p.b, q.b], c = [], ok = true;
      for (var s = 0; s < 4 && ok; s++) {
        var l = side[(s + 3) % 4], m = side[s], det = l.x * m.y - l.y * m.x;
        if (Math.abs(det) < 0.3) { ok = false; break; }
        var x = (l.d * m.y - l.y * m.d) / det, y = (l.x * m.d - l.d * m.x) / det;
        if (x < -W * 1.5 || x > W * 1.5 || y < -H * 1.6 || y > H * 1.6) ok = false;
        c.push([x, y]);
      }
      if (!ok) continue;
      var area = areaOf(c);
      if (area < big * 0.05 || area > big * 1.15) continue;
      var got = 0, len = 0, worst = 1;
      for (s = 0; s < 4; s++) {
        var A = c[s], B = c[(s + 1) % 4], e = side[s], long, hit;
        var ends = inFrame(A, B, W, H);
        if (!ends) { long = 0; hit = 0; if (!e.rim) { ok = false; break; } }
        else if (e.rim) { long = dist(ends[0], ends[1]); hit = long * 0.4; }
        else { var t0 = -e.y * ends[0][0] + e.x * ends[0][1], t1 = -e.y * ends[1][0] + e.x * ends[1][1]; long = Math.abs(t1 - t0); hit = along(e, t0, t1); }
        if (long > 4) worst = Math.min(worst, hit / long);
        got += hit; len += long;
      }
      if (!ok || !len || got / len < 0.34) continue;
      out.push({ p: c, score: Math.pow(got / len, 1.3) * Math.pow(0.12 + worst, 0.5) * Math.pow(Math.min(1, area / big), 0.4) });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return thinned(out, w * 0.018, most).map(function (o) { return { p: o.p.map(function (v) { return [v[0] + W, v[1] + H]; }), from: 'lines', first: o.score }; });
  }
  function place(l, t) { return [l.x * l.d - l.y * t, l.y * l.d + l.x * t]; }
  /* The part of a side that is in the picture (its middle is 0, 0), or null. */
  function inFrame(a, b, W, H) {
    var t0 = 0, t1 = 1, dx = b[0] - a[0], dy = b[1] - a[1], p = [-dx, dx, -dy, dy], q = [a[0] + W, W - a[0], a[1] + H, H - a[1]];
    for (var i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-9) { if (q[i] < -0.5) return null; continue; }
      var r = q[i] / p[i];
      if (p[i] < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return [[a[0] + dx * t0, a[1] + dy * t0], [a[0] + dx * t1, a[1] + dy * t1]];
  }
  /* The best of them, each a different shape from the ones before it. */
  function apart(a, b) {
    var best = Infinity;
    for (var r = 0; r < 4; r++) { var m = 0; for (var i = 0; i < 4; i++) m = Math.max(m, dist(a[i], b[(i + r) % 4])); best = Math.min(best, m); }
    return best;
  }
  /* How much of the two of them together they share, 0 to 1. */
  function shared(a, b) {
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, both = 0, any = 0;
    a.concat(b).forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    var sides = new Float64Array(24);                       // each side as a·x + b·y + c, the inside positive
    [a, b].forEach(function (p, n) {
      var way = turnOut(p[0], p[1], p[2]) > 0 ? 1 : -1;
      for (var i = 0; i < 4; i++) { var c = p[i], d = p[(i + 1) % 4], k = n * 12 + i * 3; sides[k] = -(d[1] - c[1]) * way; sides[k + 1] = (d[0] - c[0]) * way; sides[k + 2] = -(sides[k] * c[0] + sides[k + 1] * c[1]); }
    });
    for (var j = 0; j < 20; j++) for (var i = 0; i < 20; i++) {
      var x = x0 + (x1 - x0) * (i + 0.5) / 20, y = y0 + (y1 - y0) * (j + 0.5) / 20, one = 1, two = 1, k;
      for (k = 0; k < 12 && one; k += 3) if (sides[k] * x + sides[k + 1] * y + sides[k + 2] < 0) one = 0;
      for (k = 12; k < 24 && two; k += 3) if (sides[k] * x + sides[k + 1] * y + sides[k + 2] < 0) two = 0;
      both += one & two; any += one | two;
    }
    return any ? both / any : 0;
  }
  function thinned(list, slack, most) {
    var out = [];
    for (var i = 0; i < list.length && out.length < most; i++) if (!out.some(function (o) { return apart(o.p, list[i].p) < slack; })) out.push(list[i]);
    return out;
  }

  /* ================= PALE SHAPES =================
     The other way in: at a dozen brightnesses, every pale patch of a good
     size, and four sides drawn round it from the outside. It finds what no
     straight edge gives: a page with a corner under a laptop, a bowed book. */
  function patches(f, w, h, out) {
    var W = w >> 1, H = h >> 1, g = new Float32Array(W * H), x, y, i;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = 2 * y * w + 2 * x; g[y * W + x] = (f[i] + f[i + 1] + f[i + w] + f[i + w + 1]) / 4; }
    var sorted = Float32Array.from(g).sort(), n = sorted.length, low = sorted[Math.floor(n * 0.05)], high = sorted[Math.floor(n * 0.97)], queue = new Int32Array(n), done = [];
    for (var step = 0; step < 12; step++) {
      var cut = step % 2 ? sorted[Math.floor(n * (0.16 + step * 0.065))] : low + (high - low) * (0.22 + step * 0.065);
      if (done.some(function (d) { return Math.abs(d - cut) < 3; })) continue;
      done.push(cut);
      var seen = new Uint8Array(n);
      for (i = 0; i < n; i++) {
        if (seen[i] || g[i] <= cut) continue;
        var end = 1, left = {}, right = {}; queue[0] = i; seen[i] = 1;
        for (var k = 0; k < end; k++) {
          var j = queue[k]; x = j % W; y = (j / W) | 0;
          if (x && !seen[j - 1] && g[j - 1] > cut) { seen[j - 1] = 1; queue[end++] = j - 1; }
          if (x < W - 1 && !seen[j + 1] && g[j + 1] > cut) { seen[j + 1] = 1; queue[end++] = j + 1; }
          if (y && !seen[j - W] && g[j - W] > cut) { seen[j - W] = 1; queue[end++] = j - W; }
          if (y < H - 1 && !seen[j + W] && g[j + W] > cut) { seen[j + W] = 1; queue[end++] = j + W; }
        }
        if (end < n * 0.045) continue;
        for (k = 0; k < end; k++) { j = queue[k]; x = j % W; y = (j / W) | 0; if (left[y] === undefined || x < left[y]) left[y] = x; if (right[y] === undefined || x > right[y]) right[y] = x; }
        var pts = [];
        Object.keys(left).forEach(function (r) { pts.push([left[r], +r], [right[r] + 1, +r], [left[r], +r + 1], [right[r] + 1, +r + 1]); });
        var four = fourSides(hullOf(pts));
        if (!four) continue;
        var area = areaOf(four);
        if (area < n * 0.05 || area > n * 1.1 || end / area < 0.5) continue;
        out.push({ p: four.map(function (q) { return [q[0] * 2, q[1] * 2]; }), from: 'patch', first: end / area * Math.pow(area / n, 0.4) });
      }
    }
  }
  function hullOf(points) {
    points.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function chain(list) { var o = []; list.forEach(function (p) { while (o.length > 1 && turnOut(o[o.length - 2], o[o.length - 1], p) <= 0) o.pop(); o.push(p); }); o.pop(); return o; }
    return chain(points).concat(chain(points.slice().reverse()));
  }
  /* Down to four sides, always from the outside. (As davinci-core.js `fourSides`: a side goes, its neighbours meet.) */
  function fourSides(hull) {
    hull = hull.slice();
    while (hull.length > 4) {
      var n = hull.length, least = Infinity, at = -1, where = null;
      for (var i = 0; i < n; i++) {
        var a = hull[(i + n - 1) % n], b = hull[i], c = hull[(i + 1) % n], d = hull[(i + 2) % n];
        var ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - d[0], vy = c[1] - d[1], k = ux * vy - uy * vx;
        if (Math.abs(k) < 1e-6) continue;
        var t = ((d[0] - b[0]) * vy - (d[1] - b[1]) * vx) / k, u = ((d[0] - b[0]) * uy - (d[1] - b[1]) * ux) / k;
        if (t < 0 || u < 1 - 1e-6) continue;
        var x = [b[0] + ux * t, b[1] + uy * t], cost = Math.abs(turnOut(b, x, c)) / 2;
        if (cost < least) { least = cost; at = i; where = x; }
      }
      if (at < 0) return null;
      hull[at] = where; hull.splice((at + 1) % n, 1);
    }
    return hull.length === 4 ? hull : null;
  }

  /* ================= HOW GOOD IS IT? =================
     Each side is walked at thirty places. `edge` is how much of it has an edge
     that gets brighter inwards, right there; `out` how much of it has something
     that is not this paper a little way outside. Then the inside: how much of
     it is one evenly lit pale sheet, and is there print on it. */
  var WALK = 26, GRID = 16;
  function rate(pic, p) {
    var w = pic.w, h = pic.h, cp = pic.cpap, cl = pic.clum, gx = pic.edges.gx, gy = pic.edges.gy, mid = middle(p), i, s, x, y;
    var m = squareToQuad(p);
    if (!m) return null;
    // --- inside
    var cells = [], colours = [], thin = 0, tiles = {}, all = 0, beyond = [], stain = [];
    for (y = 0; y < GRID; y++) for (x = 0; x < GRID; x++) {
      var u = (x + 0.5) / GRID, v = (y + 0.5) / GRID, z = m[6] * u + m[7] * v + 1, a = (m[0] * u + m[1] * v + m[2]) / z, b = (m[3] * u + m[4] * v + m[5]) / z;
      if (a < 1 || b < 1 || a >= w - 1 || b >= h - 1) continue;
      i = (b | 0) * w + (a | 0); cells.push([u - 0.5, v - 0.5, cl[i], cp[i], pic.ctint[i]]); all++;
    }
    if (all < GRID * GRID * 0.45) return null;
    var lums = cells.map(function (c) { return c[2]; }).sort(num), high = lums[Math.floor(lums.length * 0.75)];
    // One lamp makes a slope and not a step: a plane is laid through the pale cells, and what is far below it is not paper.
    var plane = null, use = cells.filter(function (c) { return c[2] > high * 0.72; });
    for (var go = 0; go < 3; go++) {
      plane = planeOf(use); if (!plane) return null;
      use = cells.filter(function (c) { return Math.abs(c[2] - plane[0] - plane[1] * c[0] - plane[2] * c[1]) < (go ? 16 : 26); });
      if (use.length < 12) return null;
    }
    var flat = 0, hue = use.map(function (c) { return c[4]; }).sort(num)[use.length >> 1], white = use.map(function (c) { return c[3]; }).sort(num)[use.length >> 1];
    cells.forEach(function (c) { var d = c[2] - plane[0] - plane[1] * c[0] - plane[2] * c[1]; if (d > -17 && d < 60 && Math.abs(c[4] - hue) < 0.13) flat++; });
    flat /= all;
    var slope = Math.hypot(plane[1], plane[2]) / Math.max(40, plane[0]);
    // --- the print: what the wiping took off
    var dots = 0, on = 0, big = 30, deep = [];
    for (y = 0; y < big; y++) for (x = 0; x < big; x++) {
      u = (x + 0.5) / big; v = (y + 0.5) / big; z = m[6] * u + m[7] * v + 1; a = ((m[0] * u + m[1] * v + m[2]) / z) | 0; b = ((m[3] * u + m[4] * v + m[5]) / z) | 0;
      if (a < 1 || b < 1 || a >= w - 1 || b >= h - 1) continue;
      dots++; i = b * w + a;
      if (pic.raw[i] < cl[i] - 9 || pic.raw[i + 1] < cl[i + 1] - 9 || pic.raw[i + w] < cl[i + w] - 9) { on++; deep.push(Math.max(cl[i] - pic.raw[i], cl[i + 1] - pic.raw[i + 1], cl[i + w] - pic.raw[i + w])); tiles[((y / 6) | 0) * 5 + ((x / 6) | 0)] = 1; }
    }
    // --- its sides
    var sides = [], open = 0, rim = 2.6, fine = pic.fine || 1;
    for (s = 0; s < 4; s++) {
      var A = p[s], B = p[(s + 1) % 4], len = dist(A, B), nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len;
      if ((mid[0] - A[0]) * nx + (mid[1] - A[1]) * ny < 0) { nx = -nx; ny = -ny; }
      var tried = 0, edge = 0, out = 0, lost = 0, step = 0, thru = 0, print = 0, bend = [];
      for (i = 0; i < WALK; i++) {
        var t = 0.03 + 0.94 * i / (WALK - 1); x = A[0] + (B[0] - A[0]) * t; y = A[1] + (B[1] - A[1]) * t;
        if (x < rim || y < rim || x > w - rim || y > h - rim) { lost++; continue; }
        tried++;
        var best = 0, back = 0, where = 0;
        for (var d = -5; d <= 5; d++) {
          var X = Math.round(x + nx * d), Y = Math.round(y + ny * d);
          if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) continue;
          var j = Y * w + X, up = gx[j] * nx + gy[j] * ny;
          if (up < pic.edges.mag[j] * 0.8) { if (-up > back) back = -up; continue; }
          if (up * (1.1 - 0.1 * Math.abs(d)) > best * (1.1 - 0.1 * Math.abs(where))) { best = up; where = d; }
        }
        if (best > 4 * fine) { edge += Math.min(1, best / (9 * fine)) * (1.08 - 0.13 * Math.max(0.6, Math.abs(where))); bend.push(where); }
        else if (back > 5 * fine) edge += 0.25;
        var ia = at(x + nx * 5, y + ny * 5), oa = at(x - nx * 5, y - ny * 5), ob = at(x - nx * 9, y - ny * 9);
        if (ob >= 0) { beyond.push(cl[ob]); stain.push(pic.ctint[ob]); }
        if (ia >= 0 && oa >= 0) {
          var df = Math.max(cl[ia] - cl[oa], 0.9 * (cp[ia] - cp[oa]), Math.abs(pic.ctint[ia] - pic.ctint[oa]) * 90);
          var dg = ob < 0 ? df : Math.max(cl[ia] - cl[ob], 0.9 * (cp[ia] - cp[ob]), Math.abs(pic.ctint[ia] - pic.ctint[ob]) * 90);
          df = Math.min(df, dg + 6); step += Math.max(0, df); if (df > 7 * fine) out += 1; else if (df > 3.5 * fine) out += 0.5; else if (best < 4 * fine) thru++;
          if (pic.raw[oa] < cl[oa] - 9 && df < 7) print++;
        } else out += 0.6;
      }
      if (lost > WALK * 0.6) { open++; sides.push({ open: true, edge: 0.6, out: 0.6, good: 0.6, len: len }); continue; }
      var good = 0.6 * edge / tried + 0.4 * out / tried;
      sides.push({ open: false, edge: edge / tried, out: out / tried, good: good, len: len, step: step / tried, thru: thru / tried, print: print / tried, bow: bend.length > 8 ? spreadOf(bend) : 0 });
    }
    function at(x, y) { x = Math.round(x); y = Math.round(y); return x < 1 || y < 1 || x >= w - 1 || y >= h - 1 ? -1 : y * w + x; }
    if (open > 2) return null;
    /* A sheet's sides end where it ends. When the two sides beside this one BOTH run straight on past it, it is not the end
       of the sheet: it is the edge of a shadow, of a sleeve, or a line printed across the page. */
    var runs = 0;
    for (s = 0; s < 4; s++) {
      if (sides[s].open || sides[(s + 1) % 4].open || sides[(s + 3) % 4].open) continue;
      if (goesOn(p[(s + 3) % 4], p[s]) && goesOn(p[(s + 2) % 4], p[(s + 1) % 4])) runs++;
    }
    function goesOn(a, b) {
      var l = dist(a, b), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, on = 0, n = 0;
      if ((mid[0] - a[0]) * nx + (mid[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
      for (var t = 1; t <= 8; t++) {
        var far = 3 + l * 0.018 * t, x = b[0] + (b[0] - a[0]) / l * far, y = b[1] + (b[1] - a[1]) / l * far, hit = 0;
        for (var d = -1; d <= 1; d++) {
          var X = Math.round(x + nx * d), Y = Math.round(y + ny * d);
          if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) return false;
          var j = Y * w + X, up = gx[j] * nx + gy[j] * ny;
          if (up > 4 * fine && up > pic.edges.mag[j] * 0.85) hit = 1;
        }
        n++; on += hit;
      }
      return on >= n - 1;
    }
    var seen = sides.filter(function (q) { return !q.open; }), sum = 0, len2 = 0, least = 1, cut = 0;
    sides.forEach(function (q) { sum += q.good * q.len; len2 += q.len; least = Math.min(least, q.good); cut += (q.thru || 0) * q.len; });
    var area = areaOf(p) / (w * h), gate = sane(p.map(function (q) { return [q[0] / w, q[1] / h]; }), w, h);
    var o = { p: p, sides: sides, open: open, runs: runs, side: sum / len2, least: least, flat: flat, slope: slope, hue: hue, white: white, bright: plane[0], plane: plane, stain: stain.length > 10 ? stain.sort(num)[stain.length >> 1] : 0, beyond: beyond.length > 10 ? beyond.sort(num)[beyond.length >> 1] : -1, print: dots ? on / dots : 0, spread: Object.keys(tiles).length / 25, deep: deep.length > 8 ? deep.sort(num)[Math.floor(deep.length * 0.8)] : 0, area: area, gate: gate };
    o.cut = cut / len2;
    var pale = clamp((white - 60) / 60, 0, 1) * clamp(1.5 - hue * 2.2, 0.15, 1);
    o.pale = pale;
    o.score = (0.35 + 0.65 * o.side) * o.side * Math.pow(0.1 + least, 0.45) * Math.pow(flat, 1.2) * (0.35 + 0.65 * pale) * Math.pow(clamp(area, 0.05, 0.7), 0.45) *
      (gate.ok ? 1 - 0.55 * (open ? 0.15 : 1) * gate.bad : 0.12) * Math.pow(0.9, open) * Math.pow(1 - o.cut, 1.6) * (runs ? 0.55 : 1) * (o.print < 0.012 ? 0.6 : o.print > 0.62 ? 0.6 : 1) * (0.75 + 0.25 * Math.min(1, o.spread * 1.6));
    return o;
  }
  /* Two sheets lying side by side make one fine pale shape between them. What gives them away is the strip of desk that
     runs right through it: as dark as what lies round about, from one side to the other. (The fold of an open book is a
     soft shadow, lighter than that.) */
  function divided(pic, o) {
    var m = squareToQuad(o.p), n = 72, dark = new Uint8Array(n * n), hued = o.stain > o.hue + 0.12, w = pic.w, h = pic.h, x, y;
    if (!m || o.beyond < 0 || o.beyond > o.bright - 24) return false;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var u = (x + 0.5) / n, v = (y + 0.5) / n, z = m[6] * u + m[7] * v + 1, a = ((m[0] * u + m[1] * v + m[2]) / z) | 0, b = ((m[3] * u + m[4] * v + m[5]) / z) | 0;
      if (a < 1 || b < 1 || a >= w - 1 || b >= h - 1) { dark[y * n + x] = 2; continue; }
      var i = b * w + a, paper = o.plane[0] + o.plane[1] * (u - 0.5) + o.plane[2] * (v - 0.5);
      if (Math.min(pic.raw[i], pic.raw[i + 1], pic.raw[i + w]) < paper - (paper - o.beyond) * 0.6 && (!hued || pic.ctint[i] > o.hue + (o.stain - o.hue) * 0.35)) dark[y * n + x] = pic.clum[i] > o.beyond + 26 && pic.clum[i] < paper - 20 && pic.clum[i] < pic.raw[i] + 20 ? 3 : 1;      // 3: too wide for the wiping, and not the desk: a hand, a pencil case
    }
    for (var way = 0; way < 2; way++) for (var from = 9; from < n - 9; from++) for (var to = Math.max(7, from - 14); to <= Math.min(n - 8, from + 14); to++) {
      // From one side of the sheet to the other, or as a wedge that is open at one side: print keeps to its margins, a strip of desk does not.
      var on = 0, seen = 0, first = 0, last = 0, beside = 0;
      for (var k = 1; k < n - 1; k += 2) {
        var at = Math.round(from + (to - from) * k / (n - 1)), j = way ? at * n + k : k * n + at, step = way ? n : 1;
        if (dark[j] === 2) continue;
        seen++;
        if (dark[j] === 1 || dark[j - step] === 1 || dark[j + step] === 1) {
          on++; if (k < 9) first++; if (k > n - 10) last++;
          if (dark[j - 6 * step] !== 1 && dark[j + 6 * step] !== 1) beside++;      // paper on both sides of it: a strip, and not a shadow
        }
        else if (seen - on > 9) break;
      }
      if (seen > 22 && beside > on * 0.6 && (first > 3 || last > 3) && on / seen > (first > 2 && last > 2 ? 0.86 : 0.74)) return true;
    }
    return false;
  }
  function num(a, b) { return a - b; }
  function spreadOf(v) { var m = 0, s = 0; v.forEach(function (x) { m += x; }); m /= v.length; v.forEach(function (x) { s += (x - m) * (x - m); }); return Math.sqrt(s / v.length); }
  function planeOf(c) {
    var n = c.length, a = 0, b = 0, z = 0, aa = 0, ab = 0, bb = 0, az = 0, bz = 0;
    if (n < 6) return null;
    c.forEach(function (q) { a += q[0]; b += q[1]; z += q[2]; });
    a /= n; b /= n; z /= n;
    c.forEach(function (q) { var x = q[0] - a, y = q[1] - b, v = q[2] - z; aa += x * x; ab += x * y; bb += y * y; az += x * v; bz += y * v; });
    var det = aa * bb - ab * ab;
    if (det < 1e-6) return null;
    var gx = (az * bb - bz * ab) / det, gy = (bz * aa - az * ab) / det;
    return [z - gx * a - gy * b, gx, gy];
  }

  /* ================= LAID EXACTLY =================
     The four lines were laid through the strongest stretch of each side. A
     page that bows, or whose foot is two pages of a book, has more side than
     that: every side is walked again, a short way out and in, the last edge
     with paper inside it is noted, and the line that suits ALL of them is laid. */
  function settle(pic, p, far) {
    var w = pic.w, h = pic.h, mid = middle(p), e = pic.edges, lines = [];
    for (var s = 0; s < 4; s++) {
      var A = p[s], B = p[(s + 1) % 4], len = dist(A, B), nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len, pts = [], tried = 0;
      if ((mid[0] - A[0]) * nx + (mid[1] - A[1]) * ny < 0) { nx = -nx; ny = -ny; }
      for (var i = 0; i < 40; i++) {
        var t = 0.03 + 0.94 * i / 39, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t, best = 3.2, at = null;
        if (x < 2 || y < 2 || x > w - 3 || y > h - 3) continue;
        tried++;
        for (var d = -far; d <= far; d++) {
          var X = Math.round(x + nx * d), Y = Math.round(y + ny * d);
          if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) continue;
          var j = Y * w + X, up = e.gx[j] * nx + e.gy[j] * ny;
          if (up < e.mag[j] * 0.85) continue;
          up = Math.min(up, 14) * (1 - 0.35 * Math.abs(d) / far);
          if (up > best) { best = up; at = [X + e.gx[j] * 0, Y, d]; }
        }
        if (at) pts.push([at[0], at[1]]);
      }
      var own = { x: nx, y: ny, d: nx * A[0] + ny * A[1] };
      if (tried < 14 || pts.length < tried * 0.4) { lines.push(own); continue; }
      var use = pts, l = own;
      for (var go = 0; go < 4; go++) {
        l = through(use, nx, ny); if (!l) break;
        // (How far from it the middle one of them lies says how straight this side is.)
        var offs = pts.map(function (q) { return Math.abs(l.x * q[0] + l.y * q[1] - l.d); }), mean = offs.slice().sort(num)[offs.length >> 1], near = go < 1 ? far * 0.8 : clamp(mean * 2.6, 2.4, far * 0.6);
        use = pts.filter(function (q, i) { return offs[i] < near; });
        if (use.length < pts.length * 0.5) { l = null; break; }
      }
      lines.push(l && l.x * nx + l.y * ny > 0.97 ? l : own);
    }
    return corners(lines) || p;
  }
  function through(pts, nx, ny) {
    var n = pts.length, mx = 0, my = 0, xx = 0, xy = 0, yy = 0;
    if (n < 6) return null;
    pts.forEach(function (q) { mx += q[0]; my += q[1]; });
    mx /= n; my /= n;
    pts.forEach(function (q) { var a = q[0] - mx, b = q[1] - my; xx += a * a; xy += a * b; yy += b * b; });
    var t = 0.5 * Math.atan2(2 * xy, xx - yy), x = -Math.sin(t), y = Math.cos(t);
    if (x * nx + y * ny < 0) { x = -x; y = -y; }
    return { x: x, y: y, d: x * mx + y * my };
  }
  function corners(lines) {
    var out = [];
    for (var s = 0; s < 4; s++) {
      var l = lines[(s + 3) % 4], m = lines[s], det = l.x * m.y - l.y * m.x;
      if (Math.abs(det) < 0.25) return null;
      out.push([(l.d * m.y - l.y * m.d) / det, (l.x * m.d - l.d * m.x) / det]);
    }
    return out;
  }
  /* And on the full picture, to a dot or so: across each side, where the climb from outside to paper is steepest. */
  function exact(rgba, W, H, quad, slack) {
    var p = quad.map(function (q) { return [q[0] * W, q[1] * H]; }), mid = middle(p), far = Math.max(4, Math.round(slack)), wide = Math.max(2, Math.round(W / 640)), lines = [], found = 0;
    function grey(x, y) {
      x = Math.round(x); y = Math.round(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return -1;
      var i = (y * W + x) * 4, R = rgba[i], G = rgba[i + 1], B = rgba[i + 2];
      return (R + 2 * G + B) / 4 - 0.4 * (Math.max(R, G, B) - Math.min(R, G, B));
    }
    for (var s = 0; s < 4; s++) {
      var A = p[s], B = p[(s + 1) % 4], len = dist(A, B), nx = -(B[1] - A[1]) / len, ny = (B[0] - A[0]) / len, pts = [], tried = 0;
      if ((mid[0] - A[0]) * nx + (mid[1] - A[1]) * ny < 0) { nx = -nx; ny = -ny; }
      for (var i = 0; i < 60; i++) {
        var t = 0.02 + 0.96 * i / 59, x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t, row = [], ok = true;
        for (var d = -far - wide; d <= far + wide && ok; d++) {
          var g1 = grey(x + nx * d - ny, y + ny * d + nx), g2 = grey(x + nx * d + ny, y + ny * d - nx);
          if (g1 < 0 || g2 < 0) ok = false; else row.push((g1 + g2) / 2);
        }
        if (!ok) continue;
        tried++;
        var best = 7, at = null;
        for (var k = wide; k < row.length - wide; k++) {
          var a = 0, b = 0;
          for (var q = 0; q < wide; q++) { b += row[k + q]; a += row[k - 1 - q]; }
          var up = (b - a) / wide * (1 - 0.3 * Math.abs(k - far - wide) / far);
          if (up > best) { best = up; at = k - 0.5 - far - wide; }
        }
        if (at !== null) pts.push([x + nx * at, y + ny * at]);
      }
      var own = { x: nx, y: ny, d: nx * A[0] + ny * A[1] }, l = null, top = null, slackTo = 1.2 + W / 900;
      if (tried > 20 && pts.length > tried * 0.45) {
        for (var i1 = 0; i1 < pts.length; i1 += 2) for (var i2 = i1 + Math.ceil(pts.length / 4); i2 < pts.length; i2 += 3) {
          var c = through2(pts[i1], pts[i2], nx, ny), near = pts.filter(function (z) { return Math.abs(c.x * z[0] + c.y * z[1] - c.d) < slackTo; });
          if (!top || near.length > top.length) top = near;
        }
        if (top && top.length > pts.length * 0.45) l = through(top, nx, ny);
      }
      if (l && l.x * nx + l.y * ny > 0.985) { lines.push(l); found++; } else lines.push(own);
    }
    var c2 = corners(lines);
    if (!c2 || c2.some(function (q, i) { return dist(q, p[i]) > far * 2.2 + 3; })) return quad;
    return c2.map(function (q) { return [q[0] / W, q[1] / H]; });
  }
  function through2(a, b, nx, ny) { var L = dist(a, b) || 1, x = -(b[1] - a[1]) / L, y = (b[0] - a[0]) / L; if (x * nx + y * ny < 0) { x = -x; y = -y; } return { x: x, y: y, d: x * a[0] + y * a[1] }; }

  /* ================= DOES THE PRINT RUN STRAIGHT? =================
     The one witness that has nothing to do with edges. Flattened with the
     right four corners, every row of print runs level, all over the page;
     with wrong ones the rows slant, or fan out. The flat page is cut into
     tiles, and in each the slope is found at which the rows stand apart best.
       score   0 to 1: 1 is level everywhere
       lean    how far all of it slants, in degrees
       fan     how much more it slants at the foot than at the head
       way     'across', or 'down' for a page lying on its side
     null: too little print to say. */
  function straight(rgba, W, H, quad) {
    var p = quad.map(function (q) { return [q[0] * W, q[1] * H]; }), m = squareToQuad(p);
    if (!m) return null;
    var wide = Math.max(dist(p[0], p[1]), dist(p[2], p[3])), tall = Math.max(dist(p[1], p[2]), dist(p[3], p[0])), s = 460 / Math.max(wide, tall), w = Math.max(80, Math.round(wide * s)), h = Math.max(80, Math.round(tall * s));
    var flat = new Float32Array(w * h), x, y, i, more = 1 / s > 1.7, off = more ? [[-0.25, -0.25], [0.25, 0.25], [0.25, -0.25], [-0.25, 0.25]] : [[0, 0]];
    for (y = 0, i = 0; y < h; y++) for (x = 0; x < w; x++, i++) {
      var sum = 0;
      for (var o = 0; o < off.length; o++) {
        var u = (x + 0.5 + off[o][0]) / w, v = (y + 0.5 + off[o][1]) / h, z = m[6] * u + m[7] * v + 1, X = ((m[0] * u + m[1] * v + m[2]) / z) | 0, Y = ((m[3] * u + m[4] * v + m[5]) / z) | 0;
        if (X < 0 || Y < 0 || X >= W || Y >= H) { sum = -1; break; }
        var j = (Y * W + X) * 4; sum += (rgba[j] + 2 * rgba[j + 1] + rgba[j + 2]) / 4;
      }
      flat[i] = sum < 0 ? -1 : sum / off.length;
    }
    // The paper, block by block; and what is darker than it, in thin strokes only.
    var B = 14, bw = Math.ceil(w / B), bh = Math.ceil(h / B), paper = new Float32Array(bw * bh);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var k = ((y / B) | 0) * bw + ((x / B) | 0), f = flat[y * w + x]; if (f > paper[k]) paper[k] = f; }
    var ink = [], tx = 4, ty = Math.max(3, Math.min(7, Math.round(4 * h / w))), all = 0, tiles = [];
    for (i = 0; i < tx * ty; i++) tiles.push([]);
    var run;
    var on = new Uint8Array(w * h);
    for (y = 0, i = 0; y < h; y++) for (x = 0; x < w; x++, i++) if (flat[i] >= 0) { var c = 1 - flat[i] / Math.max(30, paper[((y / B) | 0) * bw + ((x / B) | 0)]); if (c > 0.16) on[i] = Math.min(9, 1 + c * 12); }
    // A dark patch is not print: strokes are thin one way or the other.
    for (y = 1; y < h - 1; y++) for (x = 1, i = y * w + 1; x < w - 1; x++, i++) {
      if (!on[i]) continue;
      for (run = 1; run < 9 && x + run < w && on[i + run]; run++);
      for (var bk = 1; bk < 9 && x - bk >= 0 && on[i - bk]; bk++) run++;
      if (run > 8) { var dn = 1; for (var r1 = 1; r1 < 7 && y + r1 < h && on[i + r1 * w]; r1++) dn++; for (r1 = 1; r1 < 7 && y - r1 >= 0 && on[i - r1 * w]; r1++) dn++; if (dn > 6) continue; }
      if (x < w * 0.03 || x > w * 0.97 || y < h * 0.03 || y > h * 0.97) continue;
      all++;
      // Each tile takes in half of its neighbours, so that a row on the line between two is in both.
      var fx = x / w * tx, fy = y / h * ty, ix = fx | 0, iy = fy | 0;
      tiles[iy * tx + ix].push(x, y, on[i]);
      var ox = fx - ix < 0.3 ? ix - 1 : fx - ix > 0.7 ? ix + 1 : ix;
      if (ox !== ix && ox >= 0 && ox < tx) tiles[iy * tx + ox].push(x, y, on[i]);
    }
    if (all < 350) return null;
    var ways = ['across', 'down'].map(function (way) {
      var got = [], total = 0;
      tiles.forEach(function (t, n) {
        var many = t.length / 3;
        if (many < 45) return;
        var skip = Math.max(1, Math.floor(many / 420)), cx = ((n % tx) + 0.5) / tx * w, cy = (((n / tx) | 0) + 0.5) / ty * h, span = 260, bins = new Float32Array(span * 2), scores = new Float32Array(51), across = way === 'across';
        // How far the rows stand apart at this slope. Every third slope first, then the ones beside the best.
        var apartAt = function (a) {
          if (a < -24 || a > 24) return 0;
          if (scores[a + 25]) return scores[a + 25];
          var slope = a * 0.0175, s = 0, lo = span * 2, hi = 0; bins.fill(0);
          for (var i = 0; i < t.length; i += 3 * skip) {
            var g = (across ? t[i + 1] - cy - slope * (t[i] - cx) : t[i] - cx + slope * (t[i + 1] - cy)) + span, b = g | 0, e = g - b;
            if (b < 1 || b > span * 2 - 3) continue;
            bins[b] += t[i + 2] * (1 - e); bins[b + 1] += t[i + 2] * e; if (b < lo) lo = b; if (b > hi) hi = b;
          }
          for (var q = lo; q <= hi + 3; q++) { var d = bins[q] - bins[q - 2 < 0 ? 0 : q - 2]; s += d * d; }
          return (scores[a + 25] = s);
        };
        var best = -1, at = 0, rough = [], a;
        for (a = -24; a <= 24; a += 3) { var got1 = apartAt(a); rough.push(got1); if (got1 > best) { best = got1; at = a; } }
        for (var by = 2; by >= 1; by--) [at - by, at + by].forEach(function (z) { var v = apartAt(z); if (v > best) { best = v; at = z; } });
        var sorted = rough.sort(num), plain = sorted[sorted.length >> 1], clear = best / Math.max(1e-6, plain) - 1;
        var A = apartAt(at - 1), C = apartAt(at + 1), part = at > -24 && at < 24 && A + C - 2 * best < 0 ? (A - C) / (2 * (A + C - 2 * best)) : 0;
        if (clear < 0.25) return;
        var heavy = Math.min(2.5, clear) * Math.min(1, many / 160);
        total += heavy; got.push({ a: at + part, w: heavy, u: cx / w - 0.5, v: cy / h - 0.5 });
      });
      return { way: way, got: got, total: total };
    });
    var top = ways[0].total >= ways[1].total ? ways[0] : ways[1];
    if (top.got.length < 3 || top.total < 1.6) return null;
    // A drawing or a pencil lying on the page has a slope of its own: the worst fifth is not asked.
    var list = top.got.slice().sort(function (a, b) { return Math.abs(a.a) - Math.abs(b.a); }), keep = 0, sum2 = 0, sumw = 0, lean = 0;
    list.forEach(function (g) { if (keep > top.total * 0.8) return; keep += g.w; sum2 += g.w * g.a * g.a; sumw += g.w; lean += g.w * g.a; });
    lean /= sumw;
    var vv = 0, va = 0;
    list.forEach(function (g) { var at = top.way === 'across' ? g.v : g.u; vv += g.w * at * at; va += g.w * at * (g.a - lean); });
    var off2 = Math.sqrt(sum2 / sumw), level = 0;
    list.forEach(function (g) { if (Math.abs(g.a) < 4) level += g.w; });
    return { score: Math.exp(-off2 * off2 / 32), lean: lean, fan: vv > 1e-6 ? va / vv : 0, off: off2, level: level / top.total, way: top.way, tiles: top.got.length, sure: Math.min(1, top.total / 8) };
  }

  /* ================= THE PAGE IN THIS STILL ================= */
  function up(v, lo, hi) { return clamp((v - lo) / (hi - lo), 0, 1); }
  function look(rgba, W, H) {
    var s = shrink(rgba, W, H);
    s.raw = s.lum;
    s.clum = smooth(closed(s.lum, s.w, s.h, 3), s.w, s.h);
    s.cpap = smooth(closed(s.pap, s.w, s.h, 3), s.w, s.h);
    s.ctint = smooth(s.tint, s.w, s.h);
    s.edges = slopes([[s.clum, 1], [s.cpap, 0.8]], s.w, s.h, 3);
    return s;
  }
  /* A PAGE THAT RUNS OUT OF THE PICTURE. The picture's own edge is no side of the sheet: flattened with it, the rows would
     fan out. But the other three sides say where the fourth must point. Two sides that are parallel on the desk meet at
     one far point; the side between them and the one we cannot see meet at another; and seen through a lens those two are
     square to one another. So the missing side is laid through its far point, just outside what can be seen. */
  function carriedOn(pic, o) {
    var w = pic.w, h = pic.h, f = 0.8 * Math.max(w, h), k = -1, i;
    if (o.open !== 1) return null;
    for (i = 0; i < 4; i++) if (o.sides[i].open) k = i;
    var p = o.p.map(function (q) { return [(q[0] - w / 2) / f, (q[1] - h / 2) / f, 1]; });
    function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    var A = p[k], B = p[(k + 1) % 4], C = p[(k + 2) % 4], D = p[(k + 3) % 4], left = cross3(D, A), right = cross3(B, C), top = cross3(C, D);
    var away = cross3(top, cross3(left, right)), best = null;
    [A, B].forEach(function (at) {
      var foot = cross3(away, at), a = cross3(foot, left), b = cross3(foot, right);
      if (Math.abs(a[2]) < 1e-9 || Math.abs(b[2]) < 1e-9) return;
      a = [a[0] / a[2], a[1] / a[2]]; b = [b[0] / b[2], b[1] / b[2]];
      var q = o.p.slice(); q[k] = [a[0] * f + w / 2, a[1] * f + h / 2]; q[(k + 1) % 4] = [b[0] * f + w / 2, b[1] * f + h / 2];
      if (!best || areaOf(q) > areaOf(best)) best = q;
    });
    return best && sane(best.map(function (q) { return [q[0] / w, q[1] / h]; }), w, h).ok ? best : null;
  }
  function candidates(pic, opts) {
    var w = pic.w, h = pic.h, fine = pic.fine < 1, list = foursOf(edgeLines(pic.edges, w, h, fine ? 72 : 0), w, h, fine ? 70 : 34, fine ? 420 : 220), pale = [];
    if (!fine) { patches(pic.clum, w, h, pale); patches(pic.cpap, w, h, pale); }
    pale.sort(function (a, b) { return b.first - a.first; });
    list = list.concat(thinned(pale, w * 0.018, 14));
    if (opts && opts.near && sane(opts.near, W1(pic), H1(pic)).ok) list.push({ p: opts.near.map(function (q) { return [q[0] * w, q[1] * h]; }), from: 'near' });
    function W1(p) { return p.w; } function H1(p) { return p.h; }
    var out = [];
    list.forEach(function (c) { var o = rate(pic, c.p); if (o) { o.from = c.from; out.push(o); } });
    out.sort(function (a, b) { return b.score - a.score; });
    out = thinned(out, w * 0.02, fine ? 16 : 12);
    // The best few are laid exactly, and rated again.
    var more = [];
    out.slice(0, 6).forEach(function (o) { var q = carriedOn(pic, o); if (q) { var r = rate(pic, q); if (r) { r.from = o.from + '>'; more.push(r); } } });
    out.slice(0, 7).forEach(function (o) {
      [Math.round(w * 0.028), Math.round(w * 0.012)].forEach(function (far) {
        var q = settle(pic, o.p, far);
        if (far > 8) q = settle(pic, q, far);
        if (apart(q, o.p) < 0.4) return;
        var r = rate(pic, q); if (r) { r.from = o.from + '+'; more.push(r); }
      });
    });
    out = out.concat(more).sort(function (a, b) { return b.score - a.score; });
    return thinned(out, w * 0.012, 10);
  }
  /* The best of one way of looking, with everything there is to say about it. */
  function choose(rgba, W, H, pic, opts, many) {
    var list = candidates(pic, opts), w = pic.w, h = pic.h;
    if (!list.length || !(list[0].score > 0)) return null;
    // The print has the last word between the first few that are nearly as good.
    var top = list[0].score, first = list.filter(function (o) { return o.score > top * (many > 3 ? 0.68 : 0.84); }).slice(0, many);
    first.forEach(function (o) {
      o.quad = ordered(o.p).map(function (q) { return [(q[0] + 0.5) / w, (q[1] + 0.5) / h]; });
      o.rows = straight(rgba, W, H, o.quad);
      o.sum = o.score * (o.rows ? 0.55 + 0.45 * o.rows.score : 0.8);
      o.two = divided(pic, o);
      if (o.two) o.sum *= 0.5;
      if (opts.near && apart(o.quad, opts.near) < 0.04) o.sum *= 1.06;
    });
    first.sort(function (a, b) { return b.sum - a.sum; });
    var best = first[0], rows = best.rows, rival = 0;
    list.forEach(function (o) { if (o !== best && (o.sum || o.score * 0.85) > rival * best.sum && apart(o.p, best.p) > w * 0.05 && shared(o.p, best.p) < 0.8) rival = (o.sum || o.score * 0.85) / best.sum; });
    best.rival = rival;
    // Little print, or print in one place only, is a doubt: a box lid has none. Four perfect sides and level lines of print make up for most of it: an exit ticket.
    var little = !best.open && best.side > 0.95 && best.least > 0.9 && best.flat > 0.95 && rows && rows.score > 0.8 && rows.tiles >= 2 ? 0.88 : 0.3;
    best.sure = up(best.side, 0.56, 0.86) * (0.25 + 0.75 * up(best.least, 0.2, 0.55)) * up(best.flat, 0.55, 0.88) * up(best.pale, 0.1, 0.35) *
      (rows ? 0.2 + 0.8 * up(rows.score, 0.12, 0.5) : 0.7) * (best.gate.ok ? 1 - 0.7 * (best.open ? 0.5 : 1) * best.gate.bad : 0) * (1 - 0.6 * up(rival, 0.88, 1)) *
      (little + (1 - little) * up(best.print, 0.035, 0.08)) * (little + (1 - little) * up(best.spread, 0.35, 0.68)) * (0.6 + 0.4 * up(best.area, 0.06, 0.08)) * (0.2 + 0.8 * up(best.deep, 16, 29)) * (!rows && best.spread < 0.45 ? 0.6 : 1) * (best.open > 1 ? (rows && rows.score > 0.6 ? 0.85 : 0.6) : best.open ? 0.9 : 1) * (best.two ? 0.3 : 1) * (best.runs ? 0.4 : 1);
    best.second = first.some(function (o) { return o.two; });
    return best;
  }
  /* A heading in white on blue, right up to the edge of the paper, is not pale: the outline stops short of it. But the two
     sides beside it run on, both of them, as far as a last edge across. Then the sheet does too. */
  function runsOn(pic, o) {
    var w = pic.w, h = pic.h, e = pic.edges, fine = pic.fine || 1, best = null;
    function edgy(x, y, nx, ny) {
      for (var d = -2; d <= 2; d++) {
        var X = Math.round(x + nx * d), Y = Math.round(y + ny * d);
        if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) return -1;
        var j = Y * w + X, g = Math.abs(e.gx[j] * nx + e.gy[j] * ny);
        if (g > 4 * fine && g > e.mag[j] * 0.85) return 1;
      }
      return 0;
    }
    /* The strip between is one colour from end to end, and not the desk's: a shadow beside the paper is the desk's colour,
       only darker, and has two sides and an end as well. */
    function heading(P, Q, m, wide) {
      var inT = [], outT = [], inL = 0, outL = 0, mid = middle(o.p), sign = (mid[0] - P[0]) * m[0] + (mid[1] - P[1]) * m[1] > 0 ? 1 : -1;
      for (var i = 1; i < 20; i++) {
        var x = P[0] + (Q[0] - P[0]) * i / 20, y = P[1] + (Q[1] - P[1]) * i / 20;
        [[wide * 0.5, inT], [-5, outT]].forEach(function (z) {
          var X = Math.round(x + m[0] * sign * z[0]), Y = Math.round(y + m[1] * sign * z[0]);
          if (X < 0 || Y < 0 || X >= w || Y >= h) return;
          var j = Y * w + X; z[1].push(pic.ctint[j]); if (z[1] === inT) inL += pic.clum[j]; else outL += pic.clum[j];
        });
      }
      if (inT.length < 15 || outT.length < 12) return false;
      var a = inT.slice().sort(num), b = outT.sort(num), t = a[a.length >> 1], u = b[b.length >> 1];
      return spreadOf(inT) < 0.09 && (t > o.hue + 0.15 || inL / inT.length < o.bright - 60) && (Math.abs(t - u) > 0.2 || inL / inT.length > outL / outT.length + 14);
    }
    function normal(a, b) { var l = dist(a, b) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }
    for (var s = 0; s < 4; s++) {
      if (o.sides[s].open || o.sides[(s + 1) % 4].open || o.sides[(s + 3) % 4].open) continue;
      var A = o.p[s], B = o.p[(s + 1) % 4], C = o.p[(s + 2) % 4], D = o.p[(s + 3) % 4], n1 = normal(D, A), n2 = normal(C, B), ok1 = 0, ok2 = 0, tried = 0, far = 0;
      for (var t = 2; t < 34; t++) {
        var f = t / 100, P = [A[0] + (A[0] - D[0]) * f, A[1] + (A[1] - D[1]) * f], Q = [B[0] + (B[0] - C[0]) * f, B[1] + (B[1] - C[1]) * f], a = edgy(P[0], P[1], n1[0], n1[1]), b = edgy(Q[0], Q[1], n2[0], n2[1]);
        if (a < 0 || b < 0) break;
        tried++; ok1 += a; ok2 += b;
        if (Math.min(ok1, ok2) < tried * 0.75 - 1) break;
        if (t < 4 || f * dist(A, D) < 9 || Math.min(ok1, ok2) < tried * 0.85) continue;
        var m = normal(P, Q), on = 0;
        for (var i = 1; i < 20; i++) if (edgy(P[0] + (Q[0] - P[0]) * i / 20, P[1] + (Q[1] - P[1]) * i / 20, m[0], m[1]) > 0) on++;
        if (on >= 15 && heading(P, Q, m, f * dist(A, D))) far = f;
      }
      if (far && (!best || far > best.far)) best = { far: far, s: s };
    }
    if (!best) return null;
    var q = o.p.slice(), k = best.s, z = best.far;
    q[k] = [o.p[k][0] + (o.p[k][0] - o.p[(k + 3) % 4][0]) * z, o.p[k][1] + (o.p[k][1] - o.p[(k + 3) % 4][1]) * z];
    q[(k + 1) % 4] = [o.p[(k + 1) % 4][0] + (o.p[(k + 1) % 4][0] - o.p[(k + 2) % 4][0]) * z, o.p[(k + 1) % 4][1] + (o.p[(k + 1) % 4][1] - o.p[(k + 2) % 4][1]) * z];
    return sane(q.map(function (v) { return [v[0] / w, v[1] / h]; }), w, h).ok ? q : null;
  }
  /* Gives null, or
       quad   four corners, never outside the picture
       full   the same four as they really lie: a sheet that runs out of the picture has corners outside it, and only with
              THESE does it come out flat. (`Core.warp` paints what was not seen with the picture's last dots.)
       sure   0 to 1. Under 0.5: do nothing with it, say you are still looking
       open   how many of its sides the camera cut off
       rows   what `straight` said of its print, or null
       why    which way it was found; parts: every score, for the bench and for a puzzled reader
     opts.near    the outline of the look before: it settles a tie and no more, so a wrong one cannot keep itself going
     opts.quick   do not look a second time for faint edges */
  function findPage(rgba, W, H, opts) {
    opts = { near: opts && (opts.near || opts.last && (opts.last.quad || opts.last)) || null, quick: !!(opts && opts.quick) };
    if (!(W >= 64 && H >= 64)) return null;
    var pic = look(rgba, W, H), best = choose(rgba, W, H, pic, opts, 3), how = '';
    /* Not sure of it? Then the edges may be faint: white paper on a white table, or on other paper. It is looked at once
       more for steps a third as high. Far more lines come of that, so the print chooses among more of them. */
    if (!opts.quick && (!best || best.sure < 0.9 || best.second || best.rows && best.rows.score < 0.6)) {
      pic.fine = 0.35;
      if (best && best.second) {                              // (a strip of desk as thin as this one is wiped off with the print: less is wiped)
        pic.fine = 0.6; pic.clum = smooth(closed(pic.lum, pic.w, pic.h, 1), pic.w, pic.h); pic.cpap = smooth(closed(pic.pap, pic.w, pic.h, 1), pic.w, pic.h);
      }
      pic.edges = slopes([[pic.clum, 1], [pic.cpap, 0.8]], pic.w, pic.h, 3 * pic.fine);
      var again = choose(rgba, W, H, pic, opts, 6);
      if (again) { again.sure *= 0.95; if (!best || again.sum * 0.9 > best.sum) { best = again; how = ' faint'; } }
    }
    if (!best) return null;
    var more = runsOn(pic, best), quad;
    if (more) { best.quad = ordered(more).map(function (q) { return [(q[0] + 0.5) / pic.w, (q[1] + 0.5) / pic.h]; }); how += ' heading'; if (best.runs) best.sure = Math.min(1, best.sure / 0.4); }
    quad = more ? best.quad : exact(rgba, W, H, best.quad, pic.k * 2.5);
    if (!sane(quad, W, H).ok) quad = best.quad;
    var cut = quad.map(function (q) { return [clamp(q[0], 0, 1), clamp(q[1], 0, 1)]; });
    return {
      quad: cut, full: quad, sure: best.sure, open: best.open, why: best.from + how, rows: best.rows,
      parts: { score: best.score, side: best.side, least: best.least, flat: best.flat, pale: best.pale, print: best.print, spread: best.spread, deep: best.deep, step: best.bright - best.beyond, area: best.area, gate: best.gate.ok ? 1 - best.gate.bad : 0, rows: best.rows ? best.rows.score : -1, rival: best.rival }
    };
  }

  return { VERSION: VERSION, findPage: findPage, sane: sane, straight: straight, shared: shared,
    inner: { look: look, candidates: candidates, rate: rate, closed: closed, smooth: smooth, slopes: slopes, edgeLines: edgeLines } };      // for the tests and the bench
});
