// Solar Sprint — cars: arcade physics, the AI drivers and lap progress.
// One model drives the player and the rivals; the rivals just steer
// themselves toward the racing line instead of reading the keyboard.

const CAR_LENGTH = 46;
const CAR_WIDTH = 24;

function makeCar(spec, track, gridSlot) {
  const p = track.pointAt(track.total - 60 - gridSlot.row * 62);
  const side = gridSlot.col === 0 ? -1 : 1;
  const nx = Math.cos(p.angle + Math.PI / 2) * side;
  const ny = Math.sin(p.angle + Math.PI / 2) * side;
  const lateral = track.halfWidth * 0.42 * side;
  return {
    spec,
    name: spec.driverName,
    isPlayer: !!spec.isPlayer,
    skill: spec.skill || 1,
    x: p.x + nx * lateral,
    y: p.y + ny * lateral,
    angle: p.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    s: track.total - 60 - gridSlot.row * 62,
    sPrev: track.total - 60 - gridSlot.row * 62,
    progress: 0, // metres travelled along the track since the green light
    maxProgress: 0, // high-water mark: only forward progress counts laps
    lap: 1,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    offTrack: false,
    boosting: false,
    drifting: false,
    wrongWay: false,
    wrongWayTime: 0,
    lineOffset: (gridSlot.row % 2 === 0 ? 1 : -1) * track.halfWidth * 0.28,
    steerSmooth: 0,
    smokeTimer: 0,
  };
}

function carForward(car) {
  return { x: Math.cos(car.angle), y: Math.sin(car.angle) };
}

function stepCar(car, track, input, dt, raceTime) {
  const fwd = carForward(car);
  const left = { x: -fwd.y, y: fwd.x };
  let vf = car.vx * fwd.x + car.vy * fwd.y;
  let vl = car.vx * left.x + car.vy * left.y;

  // Where am I relative to the road?
  const near = track.nearestS(car.x, car.y, car.s);
  const prevS = car.s;
  car.s = near.s;
  const ds = wrapDelta(car.s - prevS, track.total);
  if (Math.abs(ds) < 220) car.progress += ds; // jumps mean a cut: no credit
  car.offTrack = near.dist > track.halfWidth;
  car.wrongWay = ds < -0.5;
  car.wrongWayTime = car.wrongWay ? car.wrongWayTime + dt : 0;

  // Boost pads: a chevron strip on the asphalt.
  car.boosting = false;
  for (const b of track.boosts) {
    if (Math.abs(wrapDelta(car.s - b, track.total)) < 55 && !car.offTrack) {
      car.boosting = true;
      break;
    }
  }

  // Steering: sharper at speed, useless standing still.
  const speedFactor = Math.min(1, Math.abs(vf) / 70);
  const steerRate = car.spec.steer * (car.drifting ? PHYS.driftSteer : 1);
  car.angle += input.steer * steerRate * speedFactor * dt * (vf >= 0 ? 1 : -1);

  // Throttle, brake, reverse.
  const top = car.boosting
    ? PHYS.boostTop
    : car.offTrack
      ? PHYS.offTrackTop
      : car.spec.topSpeed * (car.isPlayer ? 1 : car.skill);
  if (input.throttle > 0) {
    vf += car.spec.accel * dt;
    if (car.boosting) vf += PHYS.boostAccel * dt;
  }
  if (input.brake > 0) {
    vf -= (vf > 0 ? PHYS.brake : car.spec.accel * 0.7) * dt;
    if (vf < -PHYS.reverseTop) vf = -PHYS.reverseTop;
  }
  if (input.throttle <= 0 && input.brake <= 0) {
    vf -= vf * 0.25 * dt; // coast drag
  }
  // Air drag and the off-track bog-down.
  vf -= vf * PHYS.drag * dt;
  if (car.offTrack) vf -= vf * PHYS.offTrackDrag * dt;
  if (vf > top) vf = top;

  // Grip: the lateral velocity bleeds away; drifting keeps the slide alive.
  const gripRate = car.spec.grip * 7.5 * (car.drifting ? PHYS.driftGrip : 1) * (car.offTrack ? 0.55 : 1);
  vl *= Math.exp(-gripRate * dt);
  if (car.drifting) vl += input.steer * 26 * dt;

  const nf = carForward(car);
  const nl = { x: -nf.y, y: nf.x };
  car.vx = nf.x * vf + nl.x * vl;
  car.vy = nf.y * vf + nl.y * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Lap bookkeeping: only the high-water mark counts, so a nudge
  // backwards over the line (or a wobble on the grid) never books a lap.
  car.maxProgress = Math.max(car.maxProgress, car.progress);
  const lapDone = Math.floor(car.maxProgress / track.total);
  if (lapDone + 1 > car.lap && !car.finished) {
    const lapTime = raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = raceTime;
    car.lap = lapDone + 1;
    if (car.progress >= RACE_LAPS * track.total) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }
  return ds;
}

// The AI: chase a point up the road, brake for corners, keep the field close.
function aiInput(car, track, playerProgress) {
  const look = 60 + car.speed * 0.55;
  const target = track.pointAt(car.s + look);
  const tx = target.x + Math.cos(target.angle + Math.PI / 2) * car.lineOffset;
  const ty = target.y + Math.sin(target.angle + Math.PI / 2) * car.lineOffset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let steer = shortestAngle(want - car.angle) * 2.4;
  steer = Math.max(-1, Math.min(1, steer));
  // Corner ahead? Lift early: the cornering speed the bend allows.
  const bend = track.curvatureAt(car.s, 240);
  const cornerSpeed = 235 - Math.min(150, bend * 620);
  // Rubber band: the field stays close for a whole race.
  const gap = playerProgress - car.progress;
  let targetSpeed = cornerSpeed * car.skill;
  if (gap > 350) targetSpeed *= 1.07;
  if (gap < -350) targetSpeed *= 0.95;
  const input = { steer, throttle: 0, brake: 0, drift: false };
  if (car.speed < targetSpeed) input.throttle = 1;
  else if (car.speed > targetSpeed + 12) input.brake = 1;
  car.drifting = false;
  return input;
}

// Keep two cars from occupying the same paint.
function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR_LENGTH * 0.85;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -rel * PHYS.collideRestitution;
          a.vx -= nx * imp;
          a.vy -= ny * imp;
          b.vx += nx * imp;
          b.vy += ny * imp;
        }
      }
    }
  }
}

function raceRank(cars) {
  const order = [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    return b.progress - a.progress;
  });
  const rank = new Map();
  order.forEach((c, i) => rank.set(c, i + 1));
  return rank;
}
