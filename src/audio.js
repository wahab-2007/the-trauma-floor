const tau = 2 * Math.PI;
const clipUrls = import.meta.glob('./sounds/*.mp3', { eager: true, query: '?url', import: 'default' });

const reports = {
  pistol: { body: 0.56, crack: 0.77, lowpass: 0.16, decay: 43, reflection: 0.19, action: [[0.035, 0.12]] },
  ak: { body: 0.74, crack: 1.03, lowpass: 0.12, decay: 34, reflection: 0.32, action: [[0.027, 0.10], [0.071, 0.06]] },
  shotgun: { body: 1.26, crack: 0.63, lowpass: 0.074, decay: 23, reflection: 0.46, action: [[0.26, 0.16], [0.37, 0.23]] },
  revolver: { body: 0.95, crack: 0.87, lowpass: 0.093, decay: 28, reflection: 0.39, action: [] },
};

function synthesize(context) {
  let seed = 243711;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
  const buffer = (seconds, sample) => {
    const rate = context.sampleRate;
    const result = context.createBuffer(1, Math.ceil(rate * seconds), rate);
    const samples = result.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) samples[i] = sample(i / rate);
    return result;
  };
  const ring = (t, decay, frequency) => Math.sin(tau * t * frequency) * Math.exp(-t * decay);
  const metal = (t) => t < 0 || t > 0.075 ? 0 : (
    ring(t, 66, 811) * 0.17 + ring(t, 95, 1963) * 0.20
    + ring(t, 132, 3389) * 0.13 + noise() * Math.exp(-t * 155) * 0.48
  ) * Math.min(1, t * 1600);

  function gunshot(profile) {
    let slow = 0;
    let mid = 0;
    let previous = 0;
    const take = 0.96 + (noise() + 1) * 0.04;
    const rate = context.sampleRate;
    const direct = buffer(0.57, (t) => {
      const grit = noise();
      slow += (grit - slow) * profile.lowpass * 0.21;
      mid += (grit - mid) * 0.39;
      const shock = (grit - previous * 0.42) * Math.exp(-t * 232) * profile.crack;
      previous = grit;
      const air = slow * Math.exp(-t * profile.decay * 0.49) * 2.5;
      const pressure = mid * Math.exp(-t * profile.decay * take) * 0.86;
      const initial = (1 - t * 560) * Math.exp(-t * 575) * 0.84;
      const mechanism = profile.action.reduce((sum, [offset, weight]) => sum + metal(t - offset) * weight, 0);
      return Math.tanh((air + pressure + initial) * profile.body + shock) * Math.min(1, t * 5600) * 0.83 + mechanism;
    }).getChannelData(0);
    const stereo = context.createBuffer(2, Math.ceil(rate * 1.08), rate);
    for (let channel = 0; channel < stereo.numberOfChannels; channel += 1) {
      const output = stereo.getChannelData(channel);
      const offsets = [0.043, 0.077, 0.119, 0.169, 0.247, 0.336, 0.429, 0.493]
        .map((time) => Math.round(rate * (time + noise() * 0.013)));
      let diffuse = 0;
      for (let i = 0; i < output.length; i += 1) {
        let wash = 0;
        for (const [index, offset] of offsets.entries()) {
          wash += (direct[i - offset] ?? 0) * (index % 2 === channel ? 1 : -0.7) / (1 + index * 0.54);
        }
        diffuse += (wash - diffuse) * 0.22;
        output[i] = Math.tanh((direct[i] ?? 0) * 0.87 + diffuse * profile.reflection);
      }
    }
    return stereo;
  }

  let drift = 0;
  let air = 0;
  const wind = buffer(8, (t) => {
    const grain = noise();
    drift += (grain - drift) * 0.005;
    air += (grain - air) * 0.045;
    const swell = 0.56 + 0.24 * Math.cos(tau * t / 8) + 0.20 * Math.sin(tau * t / 4);
    const hum = 0.018 * Math.sin(tau * 50 * t) + 0.012 * Math.sin(tau * 62 * t);
    return (drift * 1.2 + air * 0.12 + hum) * swell * Math.min(1, t * 2.5, (8 - t) * 2.5);
  });

  return {
    reports: Object.fromEntries(Object.entries(reports).map(([name, profile]) =>
      [name, [gunshot(profile), gunshot(profile)]])),
    wind,
    impact: buffer(0.45, (t) => metal(t) * 0.36 + ring(t, 17, 376) * 0.21 + ring(t, 13, 123) * 0.13),
    start: buffer(0.72, (t) => (ring(t, 5, 392) + ring(t, 7, 588) * 0.32) * Math.min(1, t * 27) * 0.16),
    over: buffer(2.3, (t) => (ring(t, 1.7, 148) + ring(t, 2.6, 197) * 0.66) * Math.min(1, t * 23) * 0.21),
  };
}

export function createAudio() {
  let context;
  let master;
  let atmosphere;
  let shots;
  let sounds;
  let volume = 0.65;
  let muted = false;
  let variation = 0;
  const decoded = new Map();
  const downloads = Object.entries(clipUrls).map(async ([name, url]) => {
    try {
      const response = await fetch(url);
      if (response.ok) return [name, await response.arrayBuffer()];
    } catch {
      // A synthesized report covers unavailable recordings.
    }
    return undefined;
  });

  function playBuffer(buffer, destination = master, loop = false) {
    if (!buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(destination);
    source.start();
  }

  return {
    unlock() {
      try {
        if (!context) {
          context = new AudioContext();
          master = context.createGain();
          master.gain.value = muted ? 0 : volume;
          const limiter = context.createDynamicsCompressor();
          limiter.threshold.value = -7;
          limiter.ratio.value = 6;
          limiter.attack.value = 0.003;
          master.connect(limiter).connect(context.destination);
          shots = context.createGain();
          shots.gain.value = 2.4;
          shots.connect(master);
          atmosphere = context.createGain();
          atmosphere.gain.value = 0;
          atmosphere.connect(master);
          sounds = synthesize(context);
          playBuffer(sounds.wind, atmosphere, true);
          for (const download of downloads) {
            download.then(async (clip) => {
              if (!clip) return;
              const [name, bytes] = clip;
              decoded.set(name, await context.decodeAudioData(bytes));
            }).catch(() => {});
          }
        }
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch {
        // The game can still run when a browser does not provide an audio device.
      }
    },
    settings(value, mute) {
      volume = value;
      muted = mute;
      if (master) master.gain.setTargetAtTime(mute ? 0 : value, context.currentTime, 0.025);
    },
    ambience(on) {
      if (atmosphere) atmosphere.gain.setTargetAtTime(on ? 0.38 : 0, context.currentTime, 0.09);
    },
    play(name) { playBuffer(sounds?.[name]); },
    shot(weapon) {
      const recording = decoded.get(`./sounds/${weapon}-${variation + 1}.mp3`);
      playBuffer(recording ?? sounds?.reports[weapon]?.[variation], shots);
      variation = 1 - variation;
    },
  };
}
