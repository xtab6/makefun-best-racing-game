// Solar Sprint — track geometry: a closed Catmull-Rom loop sampled into a
// dense polyline, with distance-along-track queries the cars, the lap
// counter and the minimap all share.

const TRACK_SAMPLES_PER_SEGMENT = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = []; // {x, y, angle}
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < TRACK_SAMPLES_PER_SEGMENT; k++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, k / TRACK_SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0 });
    }
  }
  const count = samples.length;
  // Cumulative length and heading per sample.
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    cum[i + 1] = cum[i] + Math.hypot(dx, dy);
    a.angle = Math.atan2(dy, dx);
  }
  const total = cum[count];

  function pointAt(s) {
    let d = ((s % total) + total) % total;
    // Binary search the segment holding d.
    let lo = 0;
    let hi = count;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid; else hi = mid;
    }
    const segLen = cum[lo + 1] - cum[lo] || 1;
    const t = (d - cum[lo]) / segLen;
    const a = samples[lo];
    const b = samples[(lo + 1) % count];
    let ang = a.angle + shortestAngle(b.angle - a.angle) * t;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: ang };
  }

  function nearestS(x, y, hintS) {
    // Coarse scan every 6th sample, then refine around the winner.
    const hint = hintS === undefined ? 0 : hintS;
    const hintIdx = Math.floor((hint / total) * count) % count;
    let best = -1;
    let bestD = Infinity;
    const step = 6;
    for (let k = 0; k < count; k += step) {
      const i = (hintIdx + k) % count;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let k = -step; k <= step; k++) {
      const i = (best + k + count) % count;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    const s = (cum[best] / total) * total;
    return { s, dist: Math.sqrt(bestD), index: best };
  }

  // Curvature ahead of a distance: the heading change over a lookahead.
  function curvatureAt(s, look) {
    const a = pointAt(s + 40).angle;
    const b = pointAt(s + 40 + look).angle;
    return Math.abs(shortestAngle(b - a));
  }

  // Deterministic scenery: trees and tyre stacks placed outside the road.
  const rng = makeRng(def.seed);
  const decor = { trees: [], tires: [], stands: [] };
  const tries = def.decor.trees + def.decor.tires;
  for (let i = 0; i < tries; i++) {
    const s = rng.range(0, total);
    const side = rng.chance(0.5) ? 1 : -1;
    const off = def.width / 2 + rng.range(55, 260);
    const p = pointAt(s);
    const nx = Math.cos(p.angle + Math.PI / 2) * side;
    const ny = Math.sin(p.angle + Math.PI / 2) * side;
    const item = {
      x: p.x + nx * off,
      y: p.y + ny * off,
      r: rng.range(14, 30),
      shade: rng.range(0.75, 1.1),
    };
    if (i < def.decor.trees) decor.trees.push(item);
    else decor.tires.push(item);
  }
  for (let i = 0; i < def.decor.stands; i++) {
    const s = total * (0.06 + i * 0.05);
    const p = pointAt(s);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    decor.stands.push({
      x: p.x - nx * (def.width / 2 + 150),
      y: p.y - ny * (def.width / 2 + 150),
      angle: p.angle,
      w: 260,
      h: 90,
    });
  }

  return {
    def,
    samples,
    count,
    total,
    width: def.width,
    halfWidth: def.width / 2,
    pointAt,
    nearestS,
    curvatureAt,
    decor,
    boosts: def.boosts.map((f) => f * total),
  };
}

function wrapDelta(d, total) {
  let v = ((d % total) + total) % total;
  if (v > total / 2) v -= total;
  return v;
}

function shortestAngle(a) {
  let v = ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return v;
}
