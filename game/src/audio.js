// TumbleWorks audio — tiny WebAudio synth, no sound files.
// Thuds on hard impacts, clicks on placement, a pop on goals, a boom.
// Everything is generated; the game ships no audio assets.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let lastThud = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    place() { blip(520, 0.07, 'triangle', 0.12, 760); },
    erase() { blip(300, 0.09, 'square', 0.08, 140); },
    goal() { blip(660, 0.12, 'sine', 0.16, 990); setTimeout(() => blip(990, 0.18, 'sine', 0.16, 1320), 110); },
    boom() { noise(0.5, 0.5, 900); blip(90, 0.4, 'sine', 0.4, 40); },
    thud(strength) {
      const now = performance.now();
      if (now - lastThud < 70) return;
      lastThud = now;
      const s = Math.min(1, strength / 24);
      blip(140, 0.08, 'sine', 0.05 + s * 0.2, 70);
    },
  };
}
