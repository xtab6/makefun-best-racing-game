// Solar Sprint — the game itself: states, the fixed-step loop, the camera
// and the wiring between input, physics, sound and rendering.

(function main() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const renderer = makeRenderer(canvas);
  const input = makeInput();
  const audio = makeAudio();
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seed = parseInt(params.get('seed') || '1', 10) || 1;

  const state = {
    phase: 'menu', // menu | countdown | race | paused | finished
    time: 0,
    raceTime: 0,
    countdownT: 0,
    countdownLeft: 3,
    menuCar: 0,
    menuTrack: 0,
    track: null,
    cars: [],
    player: null,
    rank: new Map(),
    particles: makeParticles(),
    camera: { x: 0, y: 0, scale: 0.32 },
    message: null,
    lastLapShown: 1,
    audio,
    input,
  };
  window.__game = state;

  function buildRace(trackIdx, carIdx) {
    const def = TRACKS[trackIdx];
    state.track = buildTrack(def);
    state.particles = makeParticles();
    state.raceTime = 0;
    state.countdownT = 0;
    state.countdownLeft = 3;
    state.lastLapShown = 1;
    state.message = null;
    const grid = [
      { row: 0, col: 0 }, { row: 0, col: 1 },
      { row: 1, col: 0 }, { row: 1, col: 1 },
    ];
    const drivers = [];
    // Player starts at the back of the grid; the rivals take the front rows.
    const order = [1, 2, 3, 0];
    for (let i = 0; i < 4; i++) {
      const slot = grid[order[i]];
      if (i === 3) {
        const spec = Object.assign({}, CARS[carIdx], {
          driverName: 'YOU',
          isPlayer: true,
        });
        drivers.push(makeCar(spec, state.track, slot));
      } else {
        const rival = RIVALS[i];
        const paint = AI_PAINTS[rival.paint];
        const spec = Object.assign({}, CARS[i % CARS.length], {
          driverName: rival.name,
          skill: rival.skill,
          color: paint.color,
          dark: paint.dark,
          accent: paint.accent,
          shape: paint.shape,
        });
        drivers.push(makeCar(spec, state.track, slot));
      }
    }
    drivers.forEach((c, i) => { c.number = i + 1; });
    state.cars = drivers;
    state.player = drivers[3];
    state.rank = raceRank(drivers);
    const start = state.track.pointAt(0);
    state.camera.x = start.x;
    state.camera.y = start.y;
    state.camera.scale = 0.5;
    state.phase = 'countdown';
    audio.ensure();
    audio.countdown();
  }

  function toast(text, color, seconds) {
    state.message = { text, color: color || '#ffd32a', until: state.time + (seconds || 2.2) };
  }

  function updateMenu() {
    const click = input.consumeClick();
    if (click) {
      audio.ensure();
      CARS.forEach((car, i) => {
        const x = 90 + i * 380;
        const y = 214;
        if (click.x >= x && click.x <= x + 360 && click.y >= y && click.y <= y + 150) {
          state.menuCar = i;
        }
      });
      TRACKS.forEach((tr, i) => {
        const x = 90 + i * 570;
        const y = 424;
        if (click.x >= x && click.x <= x + 550 && click.y >= y && click.y <= y + 86) {
          state.menuTrack = i;
        }
      });
      const bx = VIEW_W / 2 - 160;
      if (click.x >= bx && click.x <= bx + 320 && click.y >= 556 && click.y <= 620) {
        buildRace(state.menuTrack, state.menuCar);
        return;
      }
    }
    if (input.pressed('1')) state.menuCar = 0;
    if (input.pressed('2')) state.menuCar = 1;
    if (input.pressed('3')) state.menuCar = 2;
    if (input.pressed('q')) state.menuTrack = (state.menuTrack + TRACKS.length - 1) % TRACKS.length;
    if (input.pressed('e')) state.menuTrack = (state.menuTrack + 1) % TRACKS.length;
    if (input.pressed('enter')) buildRace(state.menuTrack, state.menuCar);
    // Slow orbit over the track behind the menu.
    if (!state.track) state.track = buildTrack(TRACKS[state.menuTrack]);
    if (state.track.def.id !== TRACKS[state.menuTrack].id) {
      state.track = buildTrack(TRACKS[state.menuTrack]);
    }
    const b = renderer.worldBounds(state.track);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    state.camera.x = cx + Math.cos(state.time * 0.07) * 260;
    state.camera.y = cy + Math.sin(state.time * 0.07) * 180;
    state.camera.scale = 0.3;
  }

  function updateCountdown(dt) {
    state.countdownT += dt;
    state.countdownLeft = Math.max(0, 3 - Math.floor(state.countdownT));
    if (state.countdownT >= 3) {
      state.phase = 'race';
      toast('GO!', '#2ed573', 0.9);
    }
    if (input.pressed('p') || input.pressed('escape')) state.phase = 'paused';
  }

  function updateRace(dt) {
    state.raceTime += dt;
    const player = state.player;
    const drive = input.drive();
    player.drifting = drive.drift && player.speed > 60;
    if (player.drifting) {
      const back = {
        x: player.x - Math.cos(player.angle) * 22,
        y: player.y - Math.sin(player.angle) * 22,
      };
      if (player.smokeTimer <= 0) {
        spawnSmoke(state.particles, back.x, back.y, 2);
        player.smokeTimer = 0.05;
      }
      player.smokeTimer -= dt;
    }
    const prevLap = player.lap;
    const prevX = player.x;
    const prevY = player.y;
    stepCar(player, state.track, drive, dt, state.raceTime);
    if (player.drifting) {
      addSkid(state.particles, prevX, prevY, player.x, player.y);
    }
    if (player.offTrack && player.speed > 40) spawnDust(state.particles, player.x, player.y);
    // Wall scrape: too far off the road throws sparks.
    const near = state.track.nearestS(player.x, player.y, player.s);
    if (near.dist > state.track.halfWidth + 26 && player.speed > 80) {
      const p = state.track.pointAt(player.s);
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const side = (player.x - p.x) * nx + (player.y - p.y) * ny > 0 ? 1 : -1;
      spawnSparks(state.particles, player.x, player.y, -nx * side, -ny * side);
    }
    for (const car of state.cars) {
      if (car.isPlayer || car.finished) continue;
      stepCar(car, state.track, aiInput(car, state.track, player.progress), dt, state.raceTime);
    }
    separateCars(state.cars);
    state.rank = raceRank(state.cars);
    updateParticles(state.particles, dt);
    // Lap toasts and sounds.
    if (player.lap !== prevLap) {
      if (player.lap === RACE_LAPS) {
        toast('FINAL LAP', '#ff4757', 2.4);
      } else if (player.lap <= RACE_LAPS) {
        toast(`LAP ${player.lap}/${RACE_LAPS}`, '#ffd32a', 2.0);
      }
      audio.lap();
    }
    audio.setEngine(player.speed, player.spec.topSpeed, true);
    // Camera follows the player with a lookahead.
    const look = 150;
    const tx = player.x + Math.cos(player.angle) * look;
    const ty = player.y + Math.sin(player.angle) * look;
    state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 4);
    state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 4);
    state.camera.scale += (0.72 - state.camera.scale) * Math.min(1, dt * 2);
    if (input.pressed('p') || input.pressed('escape')) state.phase = 'paused';
    if (input.pressed('r')) buildRace(state.menuTrack, state.menuCar);
    if (player.finished) {
      audio.finish();
      spawnConfetti(state.particles, player.x, player.y - 100, 90);
      state.phase = 'finished';
    }
  }

  function updateFinished(dt) {
    updateParticles(state.particles, dt);
    if (input.pressed('r')) buildRace(state.menuTrack, state.menuCar);
    if (input.pressed('enter')) {
      state.phase = 'menu';
      state.track = buildTrack(TRACKS[state.menuTrack]);
    }
  }

  function updatePaused() {
    if (input.pressed('p') || input.pressed('escape')) state.phase = 'race';
    if (input.pressed('r')) buildRace(state.menuTrack, state.menuCar);
  }

  function update(dt) {
    state.time += dt;
    if (input.pressed('m')) {
      audio.muted = !audio.muted;
      audio.ensure();
    }
    if (state.phase === 'menu') updateMenu();
    else if (state.phase === 'countdown') updateCountdown(dt);
    else if (state.phase === 'race') updateRace(dt);
    else if (state.phase === 'paused') updatePaused();
    else if (state.phase === 'finished') updateFinished(dt);
  }

  function render() {
    if (!state.track) state.track = buildTrack(TRACKS[state.menuTrack]);
    if (state.phase === 'menu') {
      renderer.drawWorld({
        track: state.track,
        cars: [],
        particles: state.particles,
        camera: state.camera,
        time: state.time,
      });
      renderer.drawMenu({
        menuCar: state.menuCar,
        menuTrack: state.menuTrack,
        mouse: input.mouse,
      });
      return;
    }
    renderer.drawWorld(state);
    if (state.phase === 'finished') {
      renderer.drawHud(state);
      renderer.drawResults(state);
    } else {
      renderer.drawHud(state);
    }
  }

  // Screenshot mode: a fixed scene, rendered once, never advanced.
  if (shotName) {
    buildRace(state.menuTrack, state.menuCar);
    setupShot(state, shotName, seed);
    state.rank = raceRank(state.cars);
    render();
    window.addEventListener('load', render);
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= TICK) {
      update(TICK);
      acc -= TICK;
    }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
