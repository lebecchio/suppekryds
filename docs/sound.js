// 8-bit sound effects, synthesised so nothing has to be downloaded.
(function () {
  let ctx, muted = false;

  function reset() {
    ctx?.close();
    ctx = undefined;
  }
  // iPhones can leave audio dead after an app switch, a call or a locked screen,
  // so drop it and let the next tap make a fresh one.
  document.addEventListener("visibilitychange", () => { if (document.hidden) reset(); });

  function audio() {
    if (ctx?.state === "interrupted") reset();
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== "running") ctx.resume();
    return ctx;
  }

  // One note. "trill" wobbles the pitch, like the pea in a referee's whistle.
  function tone(freq, start, length, { type = "square", volume = 0.12, to = freq, trill = 0 } = {}) {
    if (muted) return;
    const ac = audio(), t = ac.currentTime + start;
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.linearRampToValueAtTime(to, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.01);
    gain.gain.setValueAtTime(volume, t + length - 0.03);
    gain.gain.linearRampToValueAtTime(0, t + length);
    if (trill) {
      const lfo = ac.createOscillator(), depth = ac.createGain();
      lfo.type = "square";
      lfo.frequency.value = 38;
      depth.gain.value = trill;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + length);
    }
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + length);
  }

  window.Sound = {
    // Browsers only allow sound after a tap, so call this from one.
    unlock: () => { if (!muted) audio(); },
    mute: value => { muted = value; },
    right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.11)),
    wrong: () => {
      tone(196, 0, 0.18, { type: "sawtooth", volume: 0.18 });
      tone(147, 0.2, 0.4, { type: "sawtooth", volume: 0.18, to: 98 });
    },
    // Full time: two short blasts and a long one.
    fullTime: () => [[0, 0.22], [0.32, 0.22], [0.64, 0.8]].forEach(([at, length]) =>
      tone(2350, at, length, { volume: 0.09, trill: 160 })),
  };
})();
