(function () {
  var canvas = document.getElementById('node-network');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var N = 24;
  var W = 0, H = 0, cx = 0, cy = 0, R = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    var hero = canvas.parentElement;
    W = hero.clientWidth;
    H = hero.clientHeight;
    cx = W / 2;
    cy = H / 2;
    R = Math.min(W, H) * 0.32;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function ring(r) {
    return function () {
      var pts = [];
      for (var i = 0; i < N; i++) {
        var a = (i / N) * Math.PI * 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      return pts;
    };
  }
  function concentric() {
    var pts = [];
    for (var i = 0; i < N; i++) {
      var inner = i % 2 === 0;
      var idx = Math.floor(i / 2);
      var count = N / 2;
      var a = (idx / count) * Math.PI * 2 + (inner ? 0 : 0.18);
      var r = inner ? 0.52 : 1.1;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }
  function spiral() {
    var pts = [];
    for (var i = 0; i < N; i++) {
      var t = i / (N - 1);
      var a = t * Math.PI * 4.2;
      var r = 0.2 + t * 1.0;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }
  function crescent() {
    var pts = [];
    var span = Math.PI * 1.5;
    var start = -span / 2;
    for (var i = 0; i < N; i++) {
      var a = start + (i / (N - 1)) * span;
      pts.push([Math.cos(a) * 0.95, Math.sin(a) * 0.95]);
    }
    return pts;
  }
  function softCluster() {
    var pts = [];
    for (var i = 0; i < N; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = Math.sqrt(Math.random()) * 0.95;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }
  function waveRing() {
    var pts = [];
    for (var i = 0; i < N; i++) {
      var a = (i / N) * Math.PI * 2;
      var r = 0.8 + Math.sin(a * 5) * 0.21;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }
  function lemniscate() {
    var pts = [];
    for (var i = 0; i < N; i++) {
      var t = (i / N) * Math.PI * 2;
      var denom = 1 + Math.sin(t) * Math.sin(t);
      var x = 1.25 * Math.cos(t) / denom;
      var y = 1.25 * Math.sin(t) * Math.cos(t) / denom;
      pts.push([x, y]);
    }
    return pts;
  }
  function vesica() {
    var pts = [];
    var r = 0.72, offset = 0.53;
    for (var i = 0; i < N; i++) {
      var left = i % 2 === 0;
      var idx = Math.floor(i / 2);
      var count = N / 2;
      var a = (idx / count) * Math.PI * 2;
      var ox = left ? -offset : offset;
      pts.push([ox + Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }

  function reorderTarget(fromPts, toPts) {
    var used = new Array(toPts.length).fill(false);
    var result = new Array(fromPts.length);
    for (var i = 0; i < fromPts.length; i++) {
      var best = -1, bestD = Infinity;
      for (var j = 0; j < toPts.length; j++) {
        if (used[j]) continue;
        var dx = fromPts[i][0] - toPts[j][0], dy = fromPts[i][1] - toPts[j][1];
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = j; }
      }
      used[best] = true;
      result[i] = toPts[best];
    }
    return result;
  }

  var shapes = [ring(1.0), concentric, spiral, crescent, softCluster, waveRing, lemniscate, vesica];
  var current = ring(1.0)();
  var from = current, to = current, shapeIndex = 0;
  var basePts = current;
  var phase = 'dwell';
  var phaseStart = performance.now();
  var DWELL = 4600, TRANSITION = 1500;
  var jitterSeed = [];
  for (var i = 0; i < N; i++) jitterSeed.push({ f: 0.22 + Math.random() * 0.3, p: Math.random() * Math.PI * 2, amp: 0.02 + Math.random() * 0.02 });

  function jitterOf(i, now) {
    var j = jitterSeed[i];
    return [Math.sin(now / 1000 * j.f + j.p) * j.amp, Math.cos(now / 1000 * j.f * 0.85 + j.p) * j.amp];
  }

  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function pickNext() {
    var idx;
    do { idx = Math.floor(Math.random() * shapes.length); } while (idx === shapeIndex);
    shapeIndex = idx;
    return shapes[idx]();
  }

  var ROT_SPEED = 0.00012;

  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    var elapsed = now - phaseStart;
    var base = [];

    if (phase === 'dwell') {
      base = current;
      if (elapsed > DWELL) {
        from = basePts;
        to = reorderTarget(from, pickNext());
        phase = 'transition';
        phaseStart = now;
      }
    } else {
      var t = Math.min(elapsed / TRANSITION, 1);
      var e = easeInOutCubic(t);
      for (var i = 0; i < N; i++) {
        base.push([from[i][0] + (to[i][0] - from[i][0]) * e, from[i][1] + (to[i][1] - from[i][1]) * e]);
      }
      if (t >= 1) {
        current = to;
        phase = 'dwell';
        phaseStart = now;
      }
    }

    var rot = reduceMotion ? 0 : now * ROT_SPEED;
    var cosR = Math.cos(rot), sinR = Math.sin(rot);
    var pts = [];
    for (var i = 0; i < N; i++) {
      var jit = reduceMotion ? [0, 0] : jitterOf(i, now);
      var nx = base[i][0] + jit[0], ny = base[i][1] + jit[1];
      var rx = nx * cosR - ny * sinR, ry = nx * sinR + ny * cosR;
      pts.push([cx + rx * R, cy + ry * R]);
    }
    basePts = base;

    var connectDist = R * 0.85;
    for (var i = 0; i < N; i++) {
      for (var k = i + 1; k < N; k++) {
        var dx = pts[i][0] - pts[k][0], dy = pts[i][1] - pts[k][1];
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < connectDist) {
          ctx.strokeStyle = 'rgba(243,241,237,' + (0.12 * (1 - d / connectDist)) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[k][0], pts[k][1]);
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = 'rgba(243,241,237,0.45)';
    for (var i = 0; i < N; i++) {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
