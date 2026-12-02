// Synthesised sound only: a two-stroke engine putt, a horn, drift screech and
// crash thud, all built with WebAudio. No audio files, no network.
export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    noiseGain: null,
    muted: false,
    ready: false,
  };

  function ensure() {
    if (audio.ready) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 55;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      const lowpass = audio.ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 620;
      audio.engineOsc.connect(lowpass).connect(audio.engineGain).connect(audio.ctx.destination);
      audio.engineOsc.start();
      // Two-stroke putt: a slow square LFO chopping the engine gain.
      const lfo = audio.ctx.createOscillator();
      lfo.type = 'square';
      lfo.frequency.value = 13;
      const lfoGain = audio.ctx.createGain();
      lfoGain.gain.value = 0.018;
      lfo.connect(lfoGain).connect(audio.engineGain.gain);
      lfo.start();
      audio.ready = true;
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (!audio.ready || audio.muted) return;
    try {
      const osc = audio.ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.ctx.currentTime + dur);
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(vol, audio.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
      osc.connect(gain).connect(audio.ctx.destination);
      osc.start();
      osc.stop(audio.ctx.currentTime + dur);
    } catch { /* sound is decoration; never break the game */ }
  }

  return {
    get muted() { return audio.muted; },
    unlock() { ensure(); if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume(); },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.engineGain) audio.engineGain.gain.value = 0;
      return audio.muted;
    },
    /** Engine hum follows the speed; a drift adds a higher whine. */
    engine(speedRatio, drifting, racing) {
      if (!audio.ready || audio.muted || !audio.ctx) return;
      const target = racing ? 0.028 + speedRatio * 0.05 : 0;
      audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
      audio.engineOsc.frequency.setTargetAtTime(52 + speedRatio * 165 + (drifting ? 40 : 0), audio.ctx.currentTime, 0.06);
    },
    horn() {
      blip(370, 0.28, 'square', 0.11);
      blip(466, 0.28, 'square', 0.09);
    },
    crash() {
      blip(90, 0.3, 'sine', 0.22, 40);
      blip(220, 0.12, 'square', 0.08, 90);
    },
    bump() {
      blip(140, 0.18, 'triangle', 0.14, 70);
    },
    countBeep(final) {
      blip(final ? 880 : 440, final ? 0.4 : 0.16, 'sine', 0.14);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => blip(f, 0.35, 'triangle', 0.13), i * 130);
      });
    },
  };
}
