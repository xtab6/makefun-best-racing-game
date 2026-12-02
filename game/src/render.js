// Solar Sprint — rendering: the track layer is painted once to an
// offscreen canvas per track; each frame draws that layer, the skid
// marks, the particles, the cars and the HUD on top of it.

function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const layerCache = new Map();

  function worldBounds(track) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const s of track.samples) {
      if (s.x < minX) minX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.x > maxX) maxX = s.x;
      if (s.y > maxY) maxY = s.y;
    }
    const m = 320;
    return { x: minX - m, y: minY - m, w: maxX - minX + m * 2, h: maxY - minY + m * 2 };
  }

  // The static layer: grass, mow stripes, road, curbs, start line, pads,
  // trees, tyre stacks and grandstands — everything that never moves.
  function buildLayer(track) {
    const key = track.def.id;
    if (layerCache.has(key)) return layerCache.get(key);
    const b = worldBounds(track);
    const layer = document.createElement('canvas');
    layer.width = Math.ceil(b.w);
    layer.height = Math.ceil(b.h);
    const g = layer.getContext('2d');
    g.translate(-b.x, -b.y);

    // Grass with mow stripes.
    g.fillStyle = track.def.grass[0];
    g.fillRect(b.x, b.y, b.w, b.h);
    g.save();
    g.beginPath();
    g.rect(b.x, b.y, b.w, b.h);
    g.clip();
    g.fillStyle = track.def.grass[1];
    for (let x = b.x - b.h; x < b.x + b.w; x += 160) {
      g.beginPath();
      g.moveTo(x, b.y);
      g.lineTo(x + 80, b.y);
      g.lineTo(x + 80 - b.h, b.y + b.h);
      g.lineTo(x - b.h, b.y + b.h);
      g.closePath();
      g.fill();
    }
    // Speckles.
    const rng = makeRng(track.def.seed + 7);
    g.fillStyle = 'rgba(0,0,0,0.05)';
    for (let i = 0; i < 900; i++) {
      g.fillRect(b.x + rng.range(0, b.w), b.y + rng.range(0, b.h), 3, 3);
    }
    g.restore();

    // Grandstands first (they sit under the road edge).
    for (const st of track.decor.stands) {
      g.save();
      g.translate(st.x, st.y);
      g.rotate(st.angle);
      g.fillStyle = '#5d4037';
      g.fillRect(-st.w / 2, -st.h / 2, st.w, st.h);
      g.fillStyle = '#8d6e63';
      for (let r = 0; r < 4; r++) {
        g.fillRect(-st.w / 2 + 10, -st.h / 2 + 8 + r * 20, st.w - 20, 10);
      }
      g.fillStyle = '#ffd32a';
      g.font = 'bold 26px sans-serif';
      g.textAlign = 'center';
      g.fillText('SOLAR SPRINT', 0, -st.h / 2 - 12);
      g.restore();
    }

    // Road: dark border, asphalt, edge lines, centre dashes.
    const path = new Path2D();
    track.samples.forEach((s, i) => {
      if (i === 0) path.moveTo(s.x, s.y);
      else path.lineTo(s.x, s.y);
    });
    path.closePath();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = '#1d2126';
    g.lineWidth = track.width + 26;
    g.stroke(path);
    g.strokeStyle = '#3a3f4a';
    g.lineWidth = track.width;
    g.stroke(path);
    g.strokeStyle = '#4a5060';
    g.lineWidth = track.width - 34;
    g.stroke(path);
    // Edge lines.
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 4;
    g.setLineDash([]);
    g.stroke(path);
    // Centre dashes.
    g.strokeStyle = 'rgba(255,213,74,0.75)';
    g.lineWidth = 5;
    g.setLineDash([34, 44]);
    g.stroke(path);
    g.setLineDash([]);

    // Curbs on the sharp corners: red/white blocks along both edges.
    for (let i = 0; i < track.count; i += 2) {
      const s = track.samples[i];
      const bend = track.curvatureAt((i / track.count) * track.total, 130);
      if (bend < 0.055) continue;
      const a = s.angle;
      const nx = Math.cos(a + Math.PI / 2);
      const ny = Math.sin(a + Math.PI / 2);
      const block = Math.floor(i / 14) % 2 === 0 ? '#e84118' : '#f5f6fa';
      g.fillStyle = block;
      for (const side of [-1, 1]) {
        g.fillRect(
          s.x + nx * side * (track.halfWidth + 2) - 7,
          s.y + ny * side * (track.halfWidth + 2) - 7,
          14, 14,
        );
      }
    }

    // Boost pads: cyan chevrons on the asphalt.
    for (const bs of track.boosts) {
      const p = track.pointAt(bs);
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.angle);
      g.fillStyle = 'rgba(0,210,211,0.9)';
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.moveTo(k * 34 - 12, -34);
        g.lineTo(k * 34 + 12, 0);
        g.lineTo(k * 34 - 12, 34);
        g.lineTo(k * 34 - 26, 0);
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    // Start / finish line: a checkered band across the road.
    const start = track.pointAt(0);
    g.save();
    g.translate(start.x, start.y);
    g.rotate(start.angle);
    const cell = 11;
    for (let r = -4; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f6fa';
        g.fillRect(c * cell * 2 - cell, r * (track.width / 8), cell * 2, track.width / 8);
      }
    }
    g.restore();

    // Trees and tyre stacks.
    for (const t of track.decor.trees) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath();
      g.arc(t.x + 6, t.y + 8, t.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = `rgb(${Math.floor(24 * t.shade)},${Math.floor(110 * t.shade)},${Math.floor(40 * t.shade)})`;
      g.beginPath();
      g.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath();
      g.arc(t.x - t.r * 0.3, t.y - t.r * 0.35, t.r * 0.45, 0, Math.PI * 2);
      g.fill();
    }
    for (const t of track.decor.tires) {
      g.fillStyle = '#141414';
      g.beginPath();
      g.arc(t.x, t.y, t.r * 0.55, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d3436';
      g.beginPath();
      g.arc(t.x, t.y, t.r * 0.3, 0, Math.PI * 2);
      g.fill();
    }

    const built = { layer, bounds: b };
    layerCache.set(key, built);
    return built;
  }

  function drawCarShape(g, car, t) {
    const spec = car.spec;
    const bob = car.drifting ? Math.sin(t * 40) * 1.2 : 0;
    g.save();
    g.translate(car.x, car.y + bob);
    g.rotate(car.angle);
    // Shadow.
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(3, 5, 26, 15, 0, 0, Math.PI * 2);
    g.fill();
    // Body by silhouette.
    g.fillStyle = spec.color;
    g.strokeStyle = spec.dark;
    g.lineWidth = 2;
    g.beginPath();
    if (spec.shape === 'dart') {
      g.moveTo(26, 0);
      g.lineTo(12, -12);
      g.lineTo(-16, -12);
      g.lineTo(-24, -7);
      g.lineTo(-24, 7);
      g.lineTo(-16, 12);
      g.lineTo(12, 12);
    } else if (spec.shape === 'wedge') {
      g.moveTo(27, 0);
      g.lineTo(16, -11);
      g.lineTo(-10, -13);
      g.lineTo(-25, -9);
      g.lineTo(-25, 9);
      g.lineTo(-10, 13);
      g.lineTo(16, 11);
    } else {
      g.moveTo(24, -6);
      g.lineTo(20, -13);
      g.lineTo(-14, -13);
      g.lineTo(-25, -8);
      g.lineTo(-25, 8);
      g.lineTo(-14, 13);
      g.lineTo(20, 13);
      g.lineTo(24, 6);
    }
    g.closePath();
    g.fill();
    g.stroke();
    // Nose stripe and cockpit.
    g.fillStyle = spec.accent;
    g.fillRect(6, -2.5, 18, 5);
    g.fillStyle = '#1e272e';
    g.beginPath();
    g.ellipse(-2, 0, 10, 7.5, 0, 0, Math.PI * 2);
    g.fill();
    // Spoiler.
    g.fillStyle = spec.dark;
    g.fillRect(-26, -13, 5, 26);
    // Wheels.
    g.fillStyle = '#111111';
    g.fillRect(12, -14, 9, 5);
    g.fillRect(12, 9, 9, 5);
    g.fillRect(-16, -14, 9, 5);
    g.fillRect(-16, 9, 9, 5);
    // Headlights.
    g.fillStyle = '#fff9c4';
    g.fillRect(24, -8, 3, 4);
    g.fillRect(24, 4, 3, 4);
    // Number roundel.
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(-16, 0, 6.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111111';
    g.font = 'bold 9px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(car.number || 1), -16, 0.5);
    g.restore();
  }

  function drawWorld(state) {
    const { track, cars, particles, camera, time } = state;
    const built = buildLayer(track);
    const b = built.bounds;
    ctx.save();
    ctx.fillStyle = track.def.grass[0];
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.translate(VIEW_W / 2, VIEW_H / 2);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
    ctx.drawImage(built.layer, b.x, b.y);
    // Skid marks.
    ctx.strokeStyle = 'rgba(20,20,20,0.55)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const s of particles.skids) {
      ctx.globalAlpha = Math.min(1, s.life / 2.5);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Dust, smoke, sparks, confetti.
    for (const d of particles.dust) {
      ctx.globalAlpha = (d.life / d.max) * 0.4;
      ctx.fillStyle = '#c8a165';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of particles.smoke) {
      ctx.globalAlpha = (s.life / s.max) * 0.5;
      ctx.fillStyle = '#dfe6e9';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of particles.sparks) {
      ctx.globalAlpha = s.life / s.max;
      ctx.fillStyle = '#ffd32a';
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    for (const c of particles.confetti) {
      ctx.globalAlpha = Math.min(1, c.life / c.max);
      ctx.fillStyle = c.color;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Cars, furthest first so the leader draws on top.
    const sorted = [...cars].sort((a, b) => a.y - b.y);
    for (const car of sorted) drawCarShape(ctx, car, time);
    ctx.restore();
  }

  function panel(x, y, w, h, alpha) {
    ctx.fillStyle = `rgba(10,14,20,${alpha === undefined ? 0.72 : alpha})`;
    roundRect(x, y, w, h, 12);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawHud(state) {
    const { player, rank, track, raceTime, phase, message } = state;
    const lap = Math.min(RACE_LAPS, player.lap);
    // Top-left: lap and race time.
    panel(16, 14, 250, 64, 0.72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`LAP ${lap}/${RACE_LAPS}`, 32, 42);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#dfe6e9';
    ctx.fillText(formatTime(raceTime), 32, 68);
    // Top-centre: position.
    const pos = rank.get(player) || 1;
    const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
    panel(VIEW_W / 2 - 70, 14, 140, 64, 0.72);
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? '#ffd32a' : '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`${pos}${suffix}`, VIEW_W / 2, 60);
    // Top-right: speed and best lap.
    const kmh = Math.round(player.speed * 1.25);
    panel(VIEW_W - 266, 14, 250, 64, 0.72);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${kmh} km/h`, VIEW_W - 32, 46);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#dfe6e9';
    ctx.fillText(
      player.bestLap ? `BEST ${formatTime(player.bestLap)}` : 'BEST --:--.---',
      VIEW_W - 32, 68,
    );
    // Minimap, bottom-right.
    drawMinimap(state);
    // Speed bar, bottom-left.
    panel(16, VIEW_H - 56, 230, 40, 0.6);
    ctx.fillStyle = '#2d3436';
    roundRect(28, VIEW_H - 40, 150, 10, 5);
    ctx.fill();
    ctx.fillStyle = player.boosting ? '#00d2d3' : '#ffd32a';
    roundRect(28, VIEW_H - 40, 150 * Math.min(1, player.speed / 300), 10, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(player.boosting ? 'BOOST' : 'SPEED', 186, VIEW_H - 28);
    // Toasts.
    if (message && message.until > state.time) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(message.text, VIEW_W / 2 + 2, 152);
      ctx.fillStyle = message.color || '#ffd32a';
      ctx.fillText(message.text, VIEW_W / 2, 150);
    }
    if (player.wrongWayTime > 0.6 && phase === 'race') {
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillStyle = '#ff4757';
      ctx.fillText('WRONG WAY — TURN AROUND', VIEW_W / 2, 200);
    }
    if (phase === 'countdown') {
      const left = state.countdownLeft;
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const lit = left <= 3 - i;
        ctx.fillStyle = lit ? '#ff4757' : '#3a3f4a';
        ctx.beginPath();
        ctx.arc(VIEW_W / 2 - 70 + i * 70, 185, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (left <= 0) {
        ctx.fillStyle = '#2ed573';
        ctx.font = 'bold 64px sans-serif';
        ctx.fillText('GO!', VIEW_W / 2, 280);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 44px sans-serif';
        ctx.fillText('GET READY', VIEW_W / 2, 275);
      }
    }
    if (phase === 'paused') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText('PAUSED', VIEW_W / 2, 330);
      ctx.font = '22px sans-serif';
      ctx.fillText('P to resume · R to restart · M to mute', VIEW_W / 2, 380);
    }
  }

  function drawMinimap(state) {
    const { track, cars } = state;
    const w = 210;
    const h = 130;
    const x0 = VIEW_W - w - 16;
    const y0 = VIEW_H - h - 16;
    panel(x0, y0, w, h, 0.66);
    const b = worldBounds(track);
    const sx = (w - 24) / b.w;
    const sy = (h - 24) / b.h;
    const sc = Math.min(sx, sy);
    const ox = x0 + 12 + ((w - 24) - b.w * sc) / 2;
    const oy = y0 + 12 + ((h - 24) - b.h * sc) / 2;
    ctx.strokeStyle = '#dfe6e9';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach((s, i) => {
      const px = ox + (s.x - b.x) * sc;
      const py = oy + (s.y - b.y) * sc;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of cars) {
      ctx.fillStyle = car.isPlayer ? '#ffffff' : car.spec.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - b.x) * sc, oy + (car.y - b.y) * sc, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function drawMenu(state) {
    const { menuCar, menuTrack, mouse } = state;
    ctx.fillStyle = 'rgba(8,12,18,0.82)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd32a';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('SOLAR SPRINT', VIEW_W / 2, 110);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px sans-serif';
    ctx.fillText('A top-down arcade racer — three laps, four cars, one checkered flag.', VIEW_W / 2, 148);
    // Car cards.
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#dfe6e9';
    ctx.textAlign = 'left';
    ctx.fillText('PICK YOUR CAR', 90, 200);
    CARS.forEach((car, i) => {
      const x = 90 + i * 380;
      const y = 214;
      const w = 360;
      const h = 150;
      const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
      panel(x, y, w, h, menuCar === i ? 0.92 : hover ? 0.8 : 0.6);
      if (menuCar === i) {
        ctx.strokeStyle = '#ffd32a';
        ctx.lineWidth = 4;
        roundRect(x, y, w, h, 12);
        ctx.stroke();
      }
      // Car preview, drawn at an angle.
      ctx.save();
      ctx.translate(x + 70, y + 62);
      ctx.rotate(-0.5);
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.moveTo(34, 0);
      ctx.lineTo(16, -15);
      ctx.lineTo(-20, -15);
      ctx.lineTo(-30, -8);
      ctx.lineTo(-30, 8);
      ctx.lineTo(-20, 15);
      ctx.lineTo(16, 15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1e272e';
      ctx.beginPath();
      ctx.ellipse(-2, 0, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(car.name, x + 130, y + 48);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#dfe6e9';
      ctx.fillText(car.blurb, x + 130, y + 74);
      statBar(x + 130, y + 92, 'TOP', car.topSpeed / 264);
      statBar(x + 130, y + 112, 'ACC', car.accel / 172);
      statBar(x + 130, y + 132, 'GRIP', car.grip);
    });
    // Track cards.
    ctx.fillStyle = '#dfe6e9';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('PICK YOUR TRACK', 90, 410);
    TRACKS.forEach((tr, i) => {
      const x = 90 + i * 570;
      const y = 424;
      const w = 550;
      const h = 86;
      const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
      panel(x, y, w, h, menuTrack === i ? 0.92 : hover ? 0.8 : 0.6);
      if (menuTrack === i) {
        ctx.strokeStyle = '#ffd32a';
        ctx.lineWidth = 4;
        roundRect(x, y, w, h, 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(tr.name, x + 24, y + 38);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#dfe6e9';
      ctx.fillText(tr.blurb, x + 24, y + 64);
      ctx.fillStyle = '#ffd32a';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${tr.boosts.length} BOOST PADS`, x + w - 24, y + 38);
    });
    // Start button.
    const bx = VIEW_W / 2 - 160;
    const by = 556;
    const hover = mouse.x >= bx && mouse.x <= bx + 320 && mouse.y >= by && mouse.y <= by + 64;
    ctx.fillStyle = hover ? '#ffb700' : '#ffd32a';
    roundRect(bx, by, 320, 64, 14);
    ctx.fill();
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('START RACE', VIEW_W / 2, by + 42);
    ctx.fillStyle = '#b2bec3';
    ctx.font = '17px sans-serif';
    ctx.fillText('Arrows / WASD to drive · Space to drift · P pause · R restart · M mute', VIEW_W / 2, 664);
  }

  function statBar(x, y, label, frac) {
    ctx.fillStyle = '#b2bec3';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#2d3436';
    roundRect(x + 44, y - 10, 130, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd32a';
    roundRect(x + 44, y - 10, 130 * Math.max(0.08, Math.min(1, frac)), 9, 4);
    ctx.fill();
  }

  function drawResults(state) {
    const { player, cars, raceTime } = state;
    const rank = raceRank(cars);
    const pos = rank.get(player);
    panel(VIEW_W / 2 - 300, 130, 600, 430, 0.9);
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? '#ffd32a' : '#ffffff';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `FINISHED ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}`, VIEW_W / 2, 210);
    ctx.fillStyle = '#dfe6e9';
    ctx.font = '24px sans-serif';
    ctx.fillText(`Total time ${formatTime(player.finishTime || raceTime)}`, VIEW_W / 2, 258);
    ctx.fillText(
      player.bestLap ? `Best lap ${formatTime(player.bestLap)}` : 'No lap recorded',
      VIEW_W / 2, 292,
    );
    const order = [...cars].sort((a, b) => raceRank(cars).get(a) - raceRank(cars).get(b));
    ctx.font = 'bold 22px sans-serif';
    order.forEach((car, i) => {
      const y = 336 + i * 36;
      ctx.fillStyle = car.spec.color;
      ctx.fillRect(VIEW_W / 2 - 220, y - 16, 16, 16);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}. ${car.name}`, VIEW_W / 2 - 196, y);
      ctx.textAlign = 'right';
      ctx.fillText(car.finished ? formatTime(car.finishTime) : 'DNF', VIEW_W / 2 + 220, y);
    });
    ctx.fillStyle = '#b2bec3';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('R — race again · Enter — back to menu', VIEW_W / 2, 520);
  }

  return {
    drawWorld,
    drawHud,
    drawMenu,
    drawResults,
    buildLayer,
    worldBounds,
  };
}

function formatTime(t) {
  if (!t || t <= 0) return '0:00.000';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
