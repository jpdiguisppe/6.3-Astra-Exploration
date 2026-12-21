// Time in the flight score is measured along the course. A bar ends at
// each gate, even while boost or focus changes the duration of that bar.
const flightAudio = (() => {
  let context,
    room,
    air,
    scene,
    muted = false;
  const frequency = (note) => 440 * 2 ** ((note - 69) / 12);
  // Open voicings share their upper tones with the orbital bells.
  const harmony = {
    E: [40, 47, 55, 62, 64],
    G: [43, 50, 59, 64, 67],
    D: [38, 45, 52, 55, 62],
    A: [45, 52, 59, 62, 64],
    B: [35, 47, 52, 57, 62],
  };
  // A chord every two gates. Each planet has its own metre, bass line,
  // arpeggio contour, brightness and amount of percussion.
  const scores = [
    ["EGDAEGABGEDE", [1, 2, 3, 2, 4, 3, 2, 1], 1550, 0.73],
    ["GDEAGEDAGABE", [1, 3, 2, 1, 4, 2], 2020, 0.48],
    ["DEBGDEBAGADE", [3, 4, 2, 3, 1, 2, 4, 3], 2780, 0.43],
    ["EEGDAGEBEGDE", [1, 1, 3, 1, 2, 1, 3, 2], 1260, 1],
    ["BEAGBDAEGABE", [4, 3, 2, 4, 1, 3, 2, 3], 2360, 0.58],
    ["AEGDAEBGADBE", [1, 2, 4, 2, 1, 3, 4, 3], 1790, 0.89],
  ];

  function prepare() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (!context || context.state === "closed") {
      context = new Audio();
      const rate = context.sampleRate;
      room = context.createBuffer(2, Math.ceil(2.35 * rate), rate);
      air = context.createBuffer(1, Math.ceil(2.12 * rate), rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = room.getChannelData(ch);
        let cloud = 0;
        for (let k = 0; k < data.length; k++) {
          const t = k / rate - 0.023;
          cloud += 0.43 * (Math.random() * 2 - 1 - cloud);
          if (t > 0) data[k] = cloud * Math.min(1, t * 20) * Math.exp(-2.32 * t);
        }
        // Unequal early reflections give the centre bell a stereo halo.
        for (let n = 1; n <= 4; n++) data[Math.round(rate * (0.091 * n + 0.012 * ch))] += 0.98 ** n;
      }
      const dust = air.getChannelData(0);
      for (let k = 0; k < dust.length; k++) dust[k] = Math.random() * 2 - 1;
    }
    if (context.state !== "running") context.resume().catch(() => {});
    return true;
  }

  function createScene(r) {
    const c = context,
      now = c.currentTime,
      sources = new Set();
    const [changes, pattern, color, drive] = scores[r.index];
    const gain = (value) => {
      const g = c.createGain();
      g.gain.value = value;
      return g;
    };
    const filter = (type, hz, q = 0.7) => {
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      return f;
    };
    const pan = (amount) => {
      if (!c.createStereoPanner) return gain(1);
      const p = c.createStereoPanner();
      p.pan.value = amount;
      return p;
    };
    const instrument = gain(1),
      rhythm = gain(1),
      wet = c.createConvolver(),
      level = gain(0);
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -11;
    limiter.knee.value = 7;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.22;
    wet.buffer = room;
    const body = filter("lowpass", color * 1.8);
    instrument.connect(limiter);
    instrument.connect(wet).connect(gain(0.74)).connect(limiter);
    rhythm.connect(body).connect(instrument);
    limiter.connect(level).connect(c.destination);
    level.gain.linearRampToValueAtTime(0.89, now + 0.16);

    // A source is removed on its natural ending, or stopped as part of a
    // short master fade. Retrying a run never leaves an engine connected.
    function play(source, t, length) {
      sources.add(source);
      source.onended = () => {
        sources.delete(source);
        source.disconnect();
      };
      source.start(t);
      if (length) source.stop(t + length);
    }
    function oscillator(wave, hz) {
      const osc = c.createOscillator();
      osc.type = wave;
      osc.frequency.value = hz;
      return osc;
    }
    function pluck(out, hz, t, volume, attack, decay, wave = "sine", bend = 1) {
      const voice = oscillator(wave, hz * bend),
        env = gain(0);
      if (bend !== 1) voice.frequency.setTargetAtTime(hz, t, Math.min(decay * 0.35, 0.051));
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(volume, t + attack);
      env.gain.exponentialRampToValueAtTime(0.00002, t + attack + decay);
      voice.connect(env).connect(out);
      play(voice, t, attack + decay + 0.03);
    }
    function bell(note, t, weight, position = 0) {
      const out = pan(position),
        f = frequency(note);
      out.connect(instrument);
      pluck(out, f, t, 0.112 * weight, 0.009, 2.62, "sine", 1.004);
      pluck(out, f * 1.0027, t, 0.029 * weight, 0.058, 2.04);
      pluck(out, f * 2.001, t, 0.036 * weight, 0.007, 1.17);
      pluck(out, f * 3.004, t, 0.016 * weight, 0.005, 0.65);
      pluck(out, f * 5.04, t, 0.009 * weight, 0.003, 0.29);
    }
    function wind(out, t, volume, hz, duration) {
      const voice = c.createBufferSource(),
        env = gain(0),
        shape = filter("bandpass", hz, 1.6);
      voice.buffer = air;
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(volume, t + duration * 0.12);
      env.gain.exponentialRampToValueAtTime(0.00002, t + duration);
      shape.frequency.setValueAtTime(hz, t);
      shape.frequency.exponentialRampToValueAtTime(hz * 0.42, t + duration);
      voice.connect(shape).connect(env).connect(out);
      play(voice, t, duration);
    }

    const windSource = c.createBufferSource(),
      breeze = filter("bandpass", 410, 1.3),
      speedGain = gain(0);
    const steering = pan(0),
      turbine = gain(0.028),
      low = oscillator("triangle", 55),
      high = oscillator("sine", 110);
    windSource.buffer = air;
    windSource.loop = true;
    windSource.connect(breeze).connect(speedGain).connect(steering);
    low.connect(turbine);
    high.connect(gain(0.48)).connect(turbine);
    turbine.connect(steering).connect(limiter);
    for (const s of [windSource, low, high]) play(s, now);
    const sides = [pan(-0.43), pan(0.43)];
    sides.forEach((p) => p.connect(rhythm));
    let closing = false,
      timer,
      step = -Infinity,
      focused = false;
    function pulse(k, t) {
      const part = pattern.length;
      const bar = Math.floor(k / part),
        beat = k - bar * part;
      const chord = harmony[changes[Math.max(0, Math.floor(bar / 2)) % changes.length]];
      const lift = Math.min(1, r.distance / r.gates.at(-1).at),
        full = r.chain >= 4;
      const root = frequency(chord[0]),
        tone = frequency(chord[pattern[beat]]);
      if (beat === 0) {
        // Slow detuned strings sit underneath the timing cues.
        for (const j of [1, 2, 3]) {
          const f = frequency(chord[j]);
          pluck(sides[j % 2], f, t, 0.017, 0.29, 3.1, "triangle");
          pluck(sides[1 - (j % 2)], f * 1.004, t, 0.013, 0.32, 2.94);
        }
      }
      if (!beat || beat === part / 2) {
        pluck(rhythm, root, t, 0.106, 0.024, 1.48, "triangle", 1.027);
        pluck(rhythm, root * 2, t, 0.037, 0.017, 0.92);
      }
      if (!beat || beat === part / 2 || (lift > 0.64 && beat === part - 1)) {
        pluck(rhythm, 47, t, 0.12 * drive, 0.004, 0.48, "sine", 2.9);
      }
      if (beat % 2) wind(rhythm, t, 0.057 * drive, 5200, 0.147);
      if (beat === part / 2) wind(rhythm, t, 0.079 * drive, 1650, 0.33);
      if (beat % 2 || lift > 0.26 || full) {
        pluck(sides[(beat + bar + 2) & 1], tone, t, 0.027 + lift * 0.012, 0.017, 0.84, "triangle");
        if (full || lift > 0.65) pluck(sides[beat & 1], tone * 2.001, t, 0.018, 0.012, 0.61);
      }
    }
    function update() {
      if (closing || timer) return;
      const t = c.currentTime;
      const turn = Math.min(1, Math.hypot(r.vx / 36, r.vy / 28));
      const ratio = r.speed / r.route.speed;
      const modulate = (param, value) => param.setTargetAtTime(value, t, 0.093);
      if (steering.pan) modulate(steering.pan, r.vx / 82);
      modulate(speedGain.gain, 0.027 + 0.04 * ratio + 0.066 * r.boost + 0.04 * turn);
      modulate(breeze.frequency, 160 + ratio * 360 + turn * 500 + r.boost * 960);
      const pitch = 39 + 18 * ratio + 6 * turn + r.vy * 0.09;
      modulate(low.frequency, pitch);
      modulate(high.frequency, 2.01 * pitch);
      modulate(turbine.gain, 0.018 + 0.012 * ratio + 0.022 * r.boost);
      modulate(body.frequency, r.slowing ? 550 : color * (1.46 + r.boost));
      modulate(rhythm.gain, r.slowing ? 0.38 : 1);
      if (focused !== r.slowing) {
        focused = r.slowing;
        wind(instrument, t, 0.12, focused ? 1800 : 3400, 0.56);
        pluck(instrument, frequency(focused ? 52 : 64), t, 0.053, 0.05, 1.02, "sine", focused ? 2 : 0.5);
      }
      // One short lookahead window, recomputed from distance on every frame.
      // The gate note itself always waits for the player's crossing result.
      const spacing = gateSpacing / pattern.length;
      const position = (r.distance - firstGate) / spacing;
      if (step === -Infinity) {
        step = Math.ceil(position);
        if (r.distance < firstGate) bell(52, t, 0.6);
      }
      const limit = position + (r.speed * 0.043) / spacing;
      while (step <= limit) {
        if (step >= position - 1)
          pulse(step, t + (Math.max(0, step - position) * spacing) / Math.max(1, r.speed));
        step++;
      }
    }
    function gate({ gate, grade, target }) {
      const t = c.currentTime,
        note = gate.note,
        p = target.x / 50;
      if (!grade) {
        wind(limiter, t, 0.19, 280, 0.65);
        pluck(limiter, frequency(40), t, 0.064, 0.011, 0.52, "sine", 1.47);
        return;
      }
      bell(note, t, grade === 2 ? 1.17 : 0.86, p);
      wind(limiter, t, 0.084, 1180, 0.44);
      if (grade === 2) {
        bell(note + 12, t + 0.071, 0.41, -p);
        pluck(instrument, frequency(note - 12), t, 0.057, 0.026, 1.7, "triangle");
      }
      if (r.chain >= 4 && r.chain % 4 === 0) {
        const notes = harmony[changes[Math.floor(gate.k / 2)]];
        bell(notes[3] + 12, t + 0.136, 0.37, -0.3);
        bell(notes[4] + 12, t + 0.233, 0.32, 0.3);
      }
    }
    function stop() {
      if (closing) return;
      closing = true;
      clearTimeout(timer);
      const t = c.currentTime;
      level.gain.cancelScheduledValues(t);
      level.gain.setTargetAtTime(0, t, 0.024);
      for (const s of sources) s.stop(t + 0.16);
      setTimeout(() => {
        level.disconnect();
        wet.disconnect();
      }, 205);
    }
    function finish() {
      if (closing || timer) return;
      const t = c.currentTime;
      for (const node of [speedGain, turbine, rhythm]) node.gain.setTargetAtTime(0, t, 0.23);
      const cadence = r.hits >= passMark ? [40, 47, 55, 59, 64, 76] : [40, 47, 52];
      cadence.forEach((note, k) => bell(note, t + k * 0.119, 0.66, k % 2 ? 0.18 : -0.18));
      timer = setTimeout(stop, 3900);
    }
    return { r, update, gate, finish, stop };
  }

  function stop() {
    scene?.stop();
    scene = null;
  }
  function start(r) {
    stop();
    if (muted) return;
    try {
      if (prepare()) scene = createScene(r);
    } catch {
      stop();
    }
  }
  return {
    start,
    stop,
    mute(value) {
      muted = value;
      if (muted) stop();
    },
    update(r) {
      if (scene?.r === r) scene.update();
    },
    gate(r, event) {
      if (scene?.r === r) scene.gate(event);
    },
    finish(r) {
      if (scene?.r === r) scene.finish();
    },
  };
})();

// Free exploration shares the bell instrument's audio clock but has a
// separate, quiet engine and wind mix so the orbital music is optional.
let drive = null;
function silenceDrive() {
  if (!drive) return;
  const { out, src, turbine, ctx } = drive;
  const now = ctx.currentTime;
  out.gain.setTargetAtTime(0, now, 0.045);
  src.stop(now + 0.3);
  turbine.stop(now + 0.3);
  src.onended = () => out.disconnect();
  drive = null;
}
function listenToFlight(speed, boost, surface) {
  if (!sfxOn || sheet.open || document.hidden) {
    silenceDrive();
    return;
  }
  const ctx = inst.context();
  if (!ctx || ctx.state !== "running") return;
  if (!drive) {
    const src = ctx.createBufferSource(),
      turbine = ctx.createOscillator(),
      air = ctx.createBiquadFilter(),
      out = ctx.createGain(),
      wind = ctx.createGain(),
      motor = ctx.createGain(),
      stride = ctx.createGain();
    const buffer = ctx.createBuffer(1, Math.floor(2 * ctx.sampleRate), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    src.buffer = buffer;
    src.loop = true;
    air.type = "lowpass";
    air.frequency.value = 450;
    air.Q.value = 0.6;
    wind.gain.value = motor.gain.value = stride.gain.value = 0;
    src.connect(air);
    air.connect(wind).connect(out);
    air.connect(stride).connect(out);
    turbine.connect(motor).connect(out);
    out.connect(ctx.destination);
    src.start();
    turbine.start();
    drive = { ctx, src, turbine, air, wind, motor, stride, out, step: 0 };
  }
  const t = ctx.currentTime,
    { wind, motor, stride, turbine, air } = drive;
  const power = clamp(speed);
  const engine = surface ? 0 : 0.55 + power + (boost ? 0.28 : 0);
  turbine.frequency.setTargetAtTime(41 + power * 45 + (boost ? 22 : 0), t, 0.14);
  motor.gain.setTargetAtTime(0.026 * engine, t, 0.1);
  air.frequency.setTargetAtTime(
    surface ? [740, 1140, 390, 880, 540, 470][ground.i] : 280 + power * 710,
    t,
    0.17,
  );
  wind.gain.setTargetAtTime(
    (ground?.flight?.speed ? 0.04 : 0) + (surface ? 0.03 + 0.013 * sin(t) : 0.008) + 0.084 * power,
    t,
    0.11,
  );
  if (surface) {
    const step = floor(ground.bob / PI);
    if (step !== drive.step && !ground.dy && !ground.lift) {
      stride.gain.cancelScheduledValues(t);
      stride.gain.setValueAtTime(0, t);
      stride.gain.linearRampToValueAtTime(0.24, t + 0.015);
      stride.gain.setTargetAtTime(0, t + 0.02, 0.045);
    }
    drive.step = step;
  }
}
