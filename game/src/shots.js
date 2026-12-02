// Solar Sprint — screenshot scenes: fixed, seeded states of the real game,
// so every screenshot is a render of the game's own code and reproduces
// byte for byte. ?shot=start|race|finish&seed=1

function setupShot(state, shot, seed) {
  const rng = makeRng(seed || 1);
  const track = state.track;
  const cars = state.cars;
  const player = state.player;

  if (shot === 'start') {
    // The grid at the green light: countdown lamps lit, field bunched.
    state.phase = 'countdown';
    state.countdownLeft = 3;
    state.raceTime = 0;
    state.camera.scale = 0.55;
    const start = track.pointAt(0);
    state.camera.x = start.x + 420;
    state.camera.y = start.y - 120;
    state.message = { text: '', color: '#ffffff', until: 0 };
    return;
  }

  if (shot === 'race') {
    // Lap 2, the hairpin: the player drifting, smoke and skid marks behind,
    // one rival ahead, two closing in, boost pads nowhere in frame.
    state.phase = 'race';
    state.raceTime = 47.318;
    const hairpinS = track.total * 0.7;
    // cars[0..2] are rivals, cars[3] is the player.
    const spots = [
      { s: hairpinS + 190, off: 0.1, speed: 165, lap: 2, progress: track.total * 1.7 + 190 },
      { s: hairpinS - 150, off: 0.3, speed: 150, lap: 2, progress: track.total * 1.7 - 150 },
      { s: hairpinS - 320, off: -0.35, speed: 158, lap: 2, progress: track.total * 1.7 - 320 },
      { s: hairpinS, off: -0.2, speed: 132, lap: 2, progress: track.total * 1.7 },
    ];
    cars.forEach((car, i) => {
      const spot = spots[i];
      const p = track.pointAt(spot.s);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      car.x = p.x + nx * track.halfWidth * spot.off;
      car.y = p.y + ny * track.halfWidth * spot.off;
      car.angle = p.angle + (i === 3 ? 0.5 : 0.05);
      car.s = spot.s;
      car.sPrev = spot.s;
      car.progress = spot.progress;
      car.lap = spot.lap;
      car.lapStart = 31.4;
      car.bestLap = 31.402;
      car.speed = spot.speed;
      car.vx = Math.cos(car.angle) * spot.speed;
      car.vy = Math.sin(car.angle) * spot.speed;
      car.drifting = i === 3;
    });
    // Pre-laid skid marks and smoke through the corner.
    for (let k = 0; k < 26; k++) {
      const p = track.pointAt(hairpinS - 190 + k * 8);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const q = track.pointAt(hairpinS - 190 + (k + 1) * 8);
      addSkid(
        state.particles,
        p.x + nx * -14, p.y + ny * -14,
        q.x + nx * -14, q.y + ny * -14,
      );
      if (k % 3 === 0) spawnSmoke(state.particles, p.x + nx * -10, p.y + ny * -10, 1);
    }
    player.boosting = false;
    state.camera.scale = 0.78;
    state.camera.x = player.x + Math.cos(player.angle) * 130;
    state.camera.y = player.y + Math.sin(player.angle) * 130;
    state.message = { text: 'LAP 2/3', color: '#ffd32a', until: 9999 };
    return;
  }

  if (shot === 'finish') {
    // The flag: the player takes the win on lap 3, confetti in the air,
    // the full field home behind. cars[3] is the player.
    state.phase = 'finished';
    state.raceTime = 96.204;
    const spots = [
      { s: track.total * 0.985, speed: 214, progress: track.total * 3 - 120, finish: 97.318 },
      { s: track.total * 0.972, speed: 208, progress: track.total * 3 - 210, finish: 98.052 },
      { s: track.total * 0.96, speed: 201, progress: track.total * 3 - 300, finish: 98.914 },
      { s: track.total * 0.995, speed: 226, progress: track.total * 3 - 30, finish: 96.204 },
    ];
    cars.forEach((car, i) => {
      const spot = spots[i];
      const p = track.pointAt(spot.s);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const off = (i % 2 === 0 ? -0.25 : 0.3) * track.halfWidth;
      car.x = p.x + nx * off;
      car.y = p.y + ny * off;
      car.angle = p.angle;
      car.s = spot.s;
      car.sPrev = spot.s;
      car.progress = spot.progress;
      car.lap = 3;
      car.lapStart = 64.8;
      car.bestLap = 30.912;
      car.speed = spot.speed;
      car.vx = Math.cos(car.angle) * spot.speed;
      car.vy = Math.sin(car.angle) * spot.speed;
      car.finished = true;
      car.finishTime = spot.finish;
      car.lapTimes = [31.402, 30.912, 33.89];
    });
    player.lapTimes = [31.402, 30.912, 33.89];
    spawnConfetti(state.particles, player.x, player.y - 120, 130);
    const start = track.pointAt(0);
    state.camera.scale = 0.55;
    state.camera.x = start.x - 110;
    state.camera.y = start.y - 530;
    state.message = { text: '', color: '#ffd32a', until: 0 };
    return;
  }
}
