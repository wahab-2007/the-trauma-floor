const tau = 2 * Math.PI;

function synthesize(context) {
  let seed = 243711;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  const buffer = (seconds, sample) => {
    const rate = context.sampleRate;
    const frames = Math.ceil(rate * seconds);
    const result = context.createBuffer(1, frames, rate);
    const samples = result.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = sample(i / rate);
    return result;
  };
  const ring = (t, decay, frequency) => Math.sin(tau * t * frequency) * Math.exp(-t * decay);
  const metal = (t, decay) => t < 0 ? 0 : (
    ring(t, decay, 700) * 0.25 + ring(t, decay * 1.3, 1919) * 0.18
    + ring(t, decay * 1.5, 3517) * 0.13 + noise() * Math.exp(-t * decay * 2) * 0.34
  ) * Math.min(1, t * 1700);
  let low = 0;
  function burst(t) {
    const grit = noise();
    low += (grit - low) * 0.12;
    const body = Math.sin(tau * (42 * t + 3.6 * (1 - Math.exp(-t * 27)))) * Math.exp(-t * 19);
    const pressure = low * Math.exp(-t * 27);
    const snap = grit * Math.exp(-t * 155);
    const air = low * Math.exp(-t * 7) * (0.15 + 0.07 * Math.sin(t * 90));
    return Math.tanh(1.75 * (body * 0.61 + pressure * 0.93 + snap * 0.39 + air)) * Math.min(1, t * 3000);
  }

  const raw = buffer(0.85, burst);
  const rawSamples = raw.getChannelData(0);
  const echoes = [[0, 0.76], [0.095, 0.22], [0.171, 0.14], [0.288, 0.09], [0.414, 0.045]];
  const shot = buffer(1.3, (t) => echoes.reduce((sum, [delay, gain]) => {
    const sample = Math.floor((t - delay) * context.sampleRate + 0.001);
    return sum + (rawSamples[sample] ?? 0) * gain;
  }, 0));
  const reloadParts = [[0, 0.48], [0.105, 0.49], [0.34, 0.34], [0.49, 0.33], [0.645, 0.34],
    [0.80, 0.35], [0.955, 0.32], [1.10, 0.34], [1.36, 0.64], [1.40, 0.42]];
  const reload = buffer(1.5, (t) => reloadParts.reduce((sum, [offset, gain]) => (
    sum + metal(t - offset, offset < 0.2 ? 43 : 67) * gain
  ), 0) * Math.min(1, (1.5 - t) * 150));
  let windPressure = 0;
  const wind = buffer(8, (t) => {
    windPressure += (noise() - windPressure) * 0.004;
    const swell = 0.62 + 0.22 * Math.cos(tau * t / 8) + 0.16 * Math.sin(tau * t / 4);
    const seam = Math.min(1, t * 4, (8 - t) * 4);
    return (windPressure * 2.4 * seam + 0.09 * Math.sin(tau * 33 * t) + 0.04 * Math.sin(tau * 49.5 * t)) * swell;
  });

  return {
    shot, wind, reload,
    dry: buffer(0.1, (t) => metal(t, 130) * 0.45 + metal(t - 0.019, 188) * 0.24),
    impact: buffer(0.45, (t) => metal(t, 33) * 0.4 + ring(t, 17, 246) * 0.31 + ring(t, 13, 78) * 0.24),
    start: buffer(0.72, (t) => (ring(t, 5, 71) + ring(t, 7, 192) * 0.22) * Math.min(1, t * 18) * 0.25),
    over: buffer(2.3, (t) => (ring(t, 1.7, 43) + ring(t, 2.6, 47) * 0.67 + ring(t, 2, 119) * 0.18) * Math.min(1, t * 23) * 0.33),
  };
}

export function createAudio() {
  let context;
  let master;
  let atmosphere;
  let sounds;
  let reloadSource;
  let volume = 0.65;
  let muted = false;

  function play(name, offset = 0, destination = master, loop = false) {
    if (!sounds || offset >= sounds[name].duration) return undefined;
    const source = context.createBufferSource();
    source.buffer = sounds[name];
    source.loop = loop;
    source.connect(destination);
    source.start(0, offset);
    return source;
  }

  function stopReload() {
    reloadSource?.stop();
    reloadSource = undefined;
  }

  return {
    unlock() {
      try {
        if (!context) {
          context = new AudioContext();
          master = context.createGain();
          master.gain.value = muted ? 0 : volume;
          master.connect(context.destination);
          atmosphere = context.createGain();
          atmosphere.gain.value = 0;
          atmosphere.connect(master);
          sounds = synthesize(context);
          play('wind', 0, atmosphere, true);
        }
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch {
        // Audio is optional when the browser does not provide an audio device.
      }
    },
    settings(value, mute) {
      volume = value;
      muted = mute;
      if (master) master.gain.setTargetAtTime(mute ? 0 : value, context.currentTime, 0.025);
    },
    ambience(on) {
      if (atmosphere) atmosphere.gain.setTargetAtTime(on ? 0.23 : 0, context.currentTime, 0.07);
    },
    play,
    stopReload,
    reload(offset = 0) {
      stopReload();
      reloadSource = play('reload', offset);
    },
  };
}
