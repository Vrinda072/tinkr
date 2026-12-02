// Short, soft sounds only: a pop for a "!" and a chime when everything is true. Off until the person turns it on. No music.

export function createSound() {
  let ctx = null, on = false;
  const context = () => (ctx ??= new AudioContext());

  function tone(freq, start, length, volume, glideTo) {
    const c = context(), o = c.createOscillator(), g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq, c.currentTime + start);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, c.currentTime + start + length * 0.6);
    g.gain.setValueAtTime(0.0001, c.currentTime + start);
    g.gain.exponentialRampToValueAtTime(volume, c.currentTime + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + length);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + start);
    o.stop(c.currentTime + start + length + 0.05);
  }

  return {
    setOn(value) { on = value === true; if (on) context().resume().catch(() => undefined); },
    play(kind) {
      if (!on) return;
      try {
        if (kind === "pop") tone(520, 0, 0.14, 0.07, 780);
        else if (kind === "chime") [784, 988, 1175].forEach((f, i) => tone(f, i * 0.13, 0.7, 0.05));
      } catch { /* no audio device: stay silent */ }
    },
  };
}
