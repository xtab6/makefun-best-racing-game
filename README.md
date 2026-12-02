# makefun-best-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/xtab6/makefun-best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/xtab6/makefun-best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Solar Sprint — a top-down arcade racer. Three laps, four cars, two tracks, one checkered flag. Pick a car (Comet, Vortex or Titan — each with its own top speed, acceleration and grip), pick a track (Ember Loop or Comet Hairpin), and race three AI rivals who rubber-band to keep the field close. Drift with the handbrake, hit the boost pads, brake late into the hairpin.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Or open `game/index.html` directly — the game is static files and needs no server or network.

## Controls

- Arrows / WASD — steer and throttle
- Space — handbrake drift (tyre smoke and skid marks included)
- P — pause · R — restart · M — mute

## How it is built

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
- `game/index.html` — the playable game, static files only
- `game/src/config.js` — tracks, cars and tuning constants
- `game/src/track.js` — the closed Catmull-Rom loop, distance queries, scenery
- `game/src/car.js` — arcade physics, the AI drivers, lap counting
- `game/src/render.js` — canvas drawing: track layer, cars, particles, HUD, menu
- `game/src/particles.js` — smoke, sparks, dust, confetti, skid marks
- `game/src/audio.js` — synthesised engine hum and cues (WebAudio, no files)
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=start|race|finish`)
- `game/src/main.js` — states, the fixed-step loop, the camera
- `screenshots/` — three real renders of the game's own code

---

<sub>Entered on [make.fun](https://make.fun/?ref=1mhjsanj&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
