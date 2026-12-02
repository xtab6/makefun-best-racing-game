// Solar Sprint — sound: everything is synthesised with WebAudio, no audio
// files. Engine hum follows the player's speed; the countdown, lap and
// finish cues are short beeps. Silent until the first key or click.

function makeAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    muted: false,
    started: false,
  };

  audio.ensure = function ensure() {
    if (audio.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio.ctx = new Ctx();
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 55;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engineOsc.start();
      audio.started = true;
    } catch (e) {
      audio.started = false;
    }
  };

  audio.setEngine = function setEngine(speed, topSpeed, racing) {
    if (!audio.started || audio.muted) {
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      return;
    }
    const f = 55 + (speed / Math.max(1, topSpeed)) * 165;
    audio.engineOsc.frequency.setTargetAtTime(f, audio.ctx.currentTime, 0.06);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.045 : 0.015, audio.ctx.currentTime, 0.1);
  };

  audio.beep = function beep(freq, dur, when) {
    if (!audio.started || audio.muted) return;
    const t = audio.ctx.currentTime + (when || 0);
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  audio.countdown = function countdown() {
    audio.beep(440, 0.16, 0);
    audio.beep(440, 0.16, 0.5);
    audio.beep(440, 0.16, 1.0);
    audio.beep(880, 0.4, 1.5);
  };

  audio.lap = function lap() {
    audio.beep(660, 0.12, 0);
    audio.beep(880, 0.2, 0.12);
  };

  audio.finish = function finish() {
    audio.beep(523, 0.15, 0);
    audio.beep(659, 0.15, 0.15);
    audio.beep(784, 0.15, 0.3);
    audio.beep(1047, 0.45, 0.45);
  };

  return audio;
}
