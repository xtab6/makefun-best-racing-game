// Solar Sprint — particles: tyre smoke, wall sparks, dust and confetti,
// plus the skid marks a drift leaves on the asphalt.

function makeParticles() {
  return { smoke: [], sparks: [], dust: [], confetti: [], skids: [] };
}

function spawnSmoke(p, x, y, strength) {
  for (let i = 0; i < strength; i++) {
    p.smoke.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 22,
      vy: (Math.random() - 0.5) * 22 - 8,
      r: 7 + Math.random() * 9,
      life: 0.9,
      max: 0.9,
    });
  }
}

function spawnSparks(p, x, y, nx, ny) {
  for (let i = 0; i < 5; i++) {
    p.sparks.push({
      x, y,
      vx: nx * (40 + Math.random() * 90) + (Math.random() - 0.5) * 60,
      vy: ny * (40 + Math.random() * 90) + (Math.random() - 0.5) * 60,
      life: 0.35,
      max: 0.35,
    });
  }
}

function spawnDust(p, x, y) {
  p.dust.push({
    x: x + (Math.random() - 0.5) * 20,
    y: y + (Math.random() - 0.5) * 20,
    vx: (Math.random() - 0.5) * 30,
    vy: (Math.random() - 0.5) * 30,
    r: 6 + Math.random() * 8,
    life: 0.7,
    max: 0.7,
  });
}

function spawnConfetti(p, x, y, count) {
  const colors = ['#ffd32a', '#ff4757', '#1e90ff', '#2ed573', '#a55eea', '#ffffff'];
  for (let i = 0; i < count; i++) {
    p.confetti.push({
      x: x + (Math.random() - 0.5) * 420,
      y: y - Math.random() * 260,
      vx: (Math.random() - 0.5) * 46,
      vy: 40 + Math.random() * 70,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      color: colors[i % colors.length],
      life: 2.6,
      max: 2.6,
    });
  }
}

function addSkid(p, x1, y1, x2, y2) {
  p.skids.push({ x1, y1, x2, y2, life: 5 });
  if (p.skids.length > 420) p.skids.splice(0, p.skids.length - 420);
}

function updateParticles(p, dt) {
  for (const list of [p.smoke, p.sparks, p.dust, p.confetti]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.life -= dt;
      if (q.life <= 0) { list.splice(i, 1); continue; }
      q.x += (q.vx || 0) * dt;
      q.y += (q.vy || 0) * dt;
      if (q.r !== undefined) q.r += 14 * dt;
      if (q.vr !== undefined) q.rot += q.vr * dt;
    }
  }
  for (let i = p.skids.length - 1; i >= 0; i--) {
    p.skids[i].life -= dt;
    if (p.skids[i].life <= 0) p.skids.splice(i, 1);
  }
}
