function makeInstrument() {
  const notes = [76, 71, 67, 62, 57, 40];
  const pan = [0.26, -0.29, 0.15, -0.18, 0.06, 0];
  let ctx,
    space,
    bus,
    active = false;
  const now = () => (ctx ? ctx.currentTime : 0);

  function hall() {
    const sr = ctx.sampleRate;
    const ir = ctx.createBuffer(2, Math.ceil(2.56 * sr), sr);
    for (let ch = 0; ch < 2; ch++) {
      const a = ir.getChannelData(ch);
      let cloud = 0;
      for (let i = Math.floor(0.021 * sr); i < a.length; i++) {
        const t = i / sr - 0.021;
        cloud += 0.46 * (Math.random() * 2 - 1 - cloud);
        a[i] = cloud * (5.3 / Math.sqrt(sr)) * Math.min(1, t * 22) * Math.exp(-2.53 * t);
      }
      // Alternating, progressively darker reflections drift across the stereo field.
      for (let n = 1; n <= 5; n++) {
        const offset = Math.round(((n * 45) / 94 + ch * 0.009) * sr);
        const level = 0.49 ** n * ((n + ch) % 2 ? 0.24 : 0.58);
        const fall = Math.exp(-14500 / (n * sr));
        for (let i = 0; i < 0.004 * sr; i++) a[offset + i] += level * (1 - fall) * fall ** i;
      }
    }
    return ir;
  }

  function open() {
    if (!ctx || ctx.state === "closed") {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      ctx = new Audio();
      space = null;
      bus = null;
    }
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    if (!bus) {
      const dry = ctx.createGain(),
        wet = ctx.createConvolver(),
        out = ctx.createGain();
      if (!space) space = hall();
      wet.normalize = false;
      wet.buffer = space;
      dry.connect(wet).connect(out);
      dry.connect(out).connect(ctx.destination);
      bus = { dry, wet, out };
    }
    return true;
  }

  function strike(i, when, strength, midi = notes[i]) {
    const t = Math.max(when, now());
    const base = 440 * 2 ** ((midi - 69) / 12);
    const level = [0.084, 0.098, 0.11, 0.122, 0.137, 0.18][i] * Math.min(1.24, Math.max(0, strength));
    const decay = [0.42, 0.54, 0.66, 0.75, 0.87, 1.1][i];
    const voice = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (voice.pan) voice.pan.value = pan[i];
    voice.connect(bus.dry);
    function partial(ratio, amp, attack, tail, bend = 0) {
      const osc = ctx.createOscillator(),
        env = ctx.createGain();
      const freq = base * ratio;
      osc.frequency.setValueAtTime(freq * (1 + bend), t);
      if (bend) osc.frequency.setTargetAtTime(freq, t, 0.023);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(level * amp, t + attack);
      env.gain.setTargetAtTime(0, t + attack, tail);
      osc.connect(env).connect(voice);
      osc.start(t);
      osc.stop(t + attack + tail * 8);
    }
    partial(1, 0.81, 0.009, decay, i === 5 ? 0.035 : 0.004);
    partial(1.0027, 0.26, 0.056, decay * 0.88);
    partial(2.001, i === 5 ? 0.5 : 0.3, 0.007, decay * 0.43);
    partial(3.004, 0.18, 0.005, decay * 0.22);
    partial(5.04, 0.086, 0.003, 0.062, 0.012);
    if (i === 5) partial(0.5, 0.44, 0.04, 0.87);
  }

  return {
    now,
    context: () => ctx,
    start() {
      active = open();
      return active;
    },
    hit(i, when = now(), strength = 1) {
      if (active) strike(i, when, strength);
    },
    tone(midi, when, strength) {
      // Match the dynamics and decay of the closest orbital bell.
      const voice = notes.reduce(
        (best, value, i) => (Math.abs(value - midi) < Math.abs(notes[best] - midi) ? i : best),
        0,
      );
      if (active) strike(voice, when, strength, midi);
    },
    audition(i) {
      if (open()) strike(i, now(), 0.95);
    },
    stop() {
      active = false;
      if (!bus) return;
      const old = bus;
      bus = null;
      old.out.gain.setTargetAtTime(0, now(), 0.012);
      setTimeout(() => {
        old.out.disconnect();
        old.dry.disconnect();
        old.wet.disconnect();
      }, 110);
    },
  };
}
