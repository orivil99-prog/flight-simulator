// All the sound of the game. Nothing is loaded: every sound is calculated here.
window.createSound = function createSound(camera) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    volume: 0.7,                                             // at the first visit, 0 to 1
    loud: {                                                  // how loud each sound is
      shot: 0.42, missile: 0.75, drone: 1, ground: 1, crash: 1.15, splash: 0.9, ping: 0.4, thud: 0.3, tires: 0.5, clunk: 0.45, ignite: 0.5,
      hit: 0.6, whizz: 0.42, flak: 0.8, cannon: 0.62, rocket: 0.42, flare: 0.5, tick: 0.1, zap: 0.26, jam: 0.34, star: 0.5, neigh: 0.42, hoof: 0.4, lock: 0.16, prize: 0.2, warn: 0.2, click: 0.3, horn: 0.3
    },
    music: 0.42, boats: 0.3, engine: 0.34, whine: 0.07, wind: 0.3, turbo: 0.55, wheels: 0.5, motor: 0.05, rotor: 0.6, magic: 0.16,
    full: { shot: 2.5, missile: 2.5, drone: 4, ground: 2.2, crash: 5, splash: 1.8, ignite: 1.5 }, // higher = the quiet part of the sound is stronger
    spool: 0.9,                                              // how quickly the engine follows the throttle
    far: { half: 480, dull: 420, late: 1500, latest: 1 },    // metres until half as loud, metres until duller, m/s, seconds
    cabin: { dull: 2400, loud: 0.8 }                         // how the outside sounds in the cockpit: highest pitch (Hz), loudness
  };
  const PLACE = 'flight-simulator-sound', RATE = 44100, { clamp, damp } = THREE.MathUtils;

  let volume = SETTINGS.volume, muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE));
    if (saved) { muted = saved.muted === true; if (saved.volume >= 0 && saved.volume <= 1) volume = saved.volume; }
  } catch { /* nothing saved */ }
  const save = () => { try { localStorage.setItem(PLACE, JSON.stringify({ volume, muted })); } catch { /* play without saving */ } };

  // ---------- Making the sounds ----------
  const { sin, exp, random, PI, min } = Math, hiss = () => random() * 2 - 1;
  // One-pole filter: lets through what is lower than f (Hz).
  const low = () => { let y = 0; return (x, f) => (y += (1 - exp(-2 * PI * f / RATE)) * (x - y)); };
  const tone = () => { let phase = 0; return (f) => sin(phase += 2 * PI * f / RATE); };
  // Rare clicks, for crackling fire and falling pieces.
  const crackle = () => { let level = 0; return (often, fade) => { if (random() < often / RATE) level = random(); level *= 1 - fade / RATE; return level * hiss(); }; };
  const RECIPES = {
    // A short, dry crack with a little body.
    shot: [0.2, () => { const a = low(), b = tone(); return (t) => hiss() * exp(-t * 70) + a(hiss(), 900) * 2.2 * exp(-t * 26) + b(70 + 130 * exp(-t * 40)) * 0.8 * exp(-t * 28); }],
    // A bang, then a long rush of air that gets lower as the missile flies away.
    cannon: [0.42, () => { const a = low(), b = low(), c = tone(); return (t) => hiss() * exp(-t * 55) + a(hiss(), 520) * 3.4 * exp(-t * 15) + b(hiss(), 160) * 5 * exp(-t * 9) + c(44 + 90 * exp(-t * 30)) * 1.1 * exp(-t * 14); }],
    rocket: [0.9, () => { const a = low(), b = low(); return (t) => (a(hiss(), 700 + 2600 * exp(-t * 5)) * 1.5 + b(hiss(), 220) * 1.6) * min(1, t * 90) * exp(-t * 5.5); }],
    flare: [1.1, () => { const a = low(), b = low(); return (t) => { let s = b(hiss(), 1500) * 0.7 * min(1, t * 20) * exp(-t * 3.2); for (let i = 0; i < 6; i++) { const u = t - i * 0.09; if (u > 0) s += a(hiss(), 300) * 0.8 * exp(-u * 28); } return s; }; }],
    missile: [2, () => { const a = low(), b = low(), c = low(); return (t) => {
      const f = 500 + 5200 * exp(-t * 2.2), rush = a(hiss(), f) - b(hiss(), f * 0.18);
      return rush * min(1, t * 22) * exp(-t * 1.9) * 2 + c(hiss(), 160) * 5 * exp(-t * 7); }; }],
    // In the air: sharp crack, short boom, ringing metal.
    drone: [2.4, () => { const a = low(), b = tone(), c = crackle(), rings = [870, 1310, 1970, 2730, 3480].map((f) => [f, tone()]); return (t) =>
      hiss() * 0.9 * exp(-t * 28) + a(hiss(), 260 + 2200 * exp(-t * 9)) * 2.6 * exp(-t * 3) + b(42 + 60 * exp(-t * 9)) * 0.9 * exp(-t * 4.5)
      + rings.reduce((sum, [f, ring], i) => sum + ring(f * (1 + 0.01 * sin(t * 30 + i))), 0) * 0.07 * exp(-t * 6) + c(45, 300) * 0.5 * exp(-t * 1.6); }],
    // On a building or the ground: deep and dull, then pieces falling.
    ground: [2.6, () => { const a = low(), a2 = low(), b = tone(), c = crackle(), d = low(); return (t) =>
      a2(a(hiss(), 170 + 500 * exp(-t * 12)), 400) * 5 * exp(-t * 2.6) + b(32 + 38 * exp(-t * 8)) * 1.3 * exp(-t * 4) + d(c(60, 180), 1500) * 0.9 * min(1, t * 3) * exp(-t * 1.9); }],
    // My own plane: three blows, breaking metal, a long rumble and fire.
    crash: [6.5, () => { const a = low(), a2 = low(), b = tone(), m = tone(), m2 = tone(), c = crackle(), n = crackle(); return (t) => {
      const blow = exp(-t * 3) + (t > 0.32 ? 0.75 * exp(-(t - 0.32) * 4) : 0) + (t > 0.8 ? 0.5 * exp(-(t - 0.8) * 4) : 0);
      return a(hiss(), 200 + 2600 * exp(-t * 7)) * 2.4 * blow + a2(hiss(), 90) * 7 * exp(-t * 0.8) + b(28 + 45 * exp(-t * 5)) * 1.2 * exp(-t * 2.2)
        + (m(410 - 60 * t) * m2(173) * 0.25 + n(70, 90) * 0.5) * min(1, t * 8) * exp(-t * 2.4) + c(28, 420) * 0.45 * min(1, t) * exp(-t * 0.45); }; }],
    splash: [2.6, () => { const a = low(), b = low(), c = crackle(); return (t) => (a(hiss(), 3800) - b(hiss(), 500)) * 1.4 * min(1, t * 14) * exp(-t * 2.1) + c(120, 700) * 0.3 * min(1, t * 2) * exp(-t * 1.8); }],
    hit: [0.32, () => { const a = low(), b = tone(); return (t) => a(hiss(), 420) * 4.5 * exp(-t * 20) + b(170 + 260 * exp(-t * 40)) * 0.9 * exp(-t * 22) + hiss() * 0.5 * exp(-t * 90); }],
    whizz: [0.3, () => { const a = low(), b = low(); return (t) => { const s = hiss(); return (a(s, 4200 - 9500 * t) - b(s, 1300 - 2600 * t)) * 2.2 * min(1, t * 35) * exp(-((t - 0.09) ** 2) * 190); }; }],
    flak: [1.1, () => { const a = low(), b = low(); return (t) => a(hiss(), 900) * 2.2 * exp(-t * 18) + b(hiss(), 170) * 6 * exp(-t * 5); }],
    ping: [0.16, () => { const a = tone(), b = tone(); return (t) => (a(2350) + b(3720) * 0.6) * 0.5 * exp(-t * 38) + hiss() * 0.7 * exp(-t * 130); }],
    thud: [0.14, () => { const a = low(); return (t) => a(hiss(), 700) * 3 * exp(-t * 45); }],
    tires: [0.75, () => { const a = tone(), b = tone(), c = low(); return (t) => (a(1050 - 260 * t + 60 * c(hiss(), 60) * 8) + b(1610 - 380 * t)) * 0.4 * (0.75 + 0.5 * random()) * min(1, t * 60) * exp(-t * 5) + hiss() * 0.25 * exp(-t * 7); }],
    clunk: [0.3, () => { const a = low(), b = tone(); return (t) => a(hiss(), 600) * 2.5 * exp(-t * 30) + b(95) * exp(-t * 22); }],
    ignite: [0.9, () => { const a = low(), b = tone(); return (t) => a(hiss(), 350 + 900 * t) * 3 * min(1, t * 30) * exp(-t * 4.5) + b(48) * 0.7 * exp(-t * 6); }],
    // The unicorn: a small sparkle, a star that flies away, a horse, and its hoofs.
    zap: [0.22, () => { const a = tone(), b = tone(); return (t) => (a(2600 - 5200 * t) + b(3900 - 7000 * t) * 0.5) * min(1, t * 500) * exp(-t * 24) + hiss() * 0.12 * exp(-t * 60); }],
    star: [1.7, () => { const a = low(), b = low(), bells = [1047, 1319, 1568, 2093, 2637, 3136].map((f, i) => [f, i * 0.07, tone()]); return (t) =>
      (a(hiss(), 5200) - b(hiss(), 1400)) * 0.7 * min(1, t * 25) * exp(-t * 3) + bells.reduce((sum, [f, at, bell]) => sum + (t > at ? bell(f) * exp(-(t - at) * 5) : 0), 0) * 0.32; }],
    neigh: [1.25, () => { const a = tone(), a2 = tone(), c = low(), d = low(); return (t) => {
      const f = (620 + 620 * sin(min(1, t / 0.5) * PI * 0.6)) * (1 - 0.42 * t) * (1 + 0.1 * sin(2 * PI * 12.5 * t) * min(1, t * 5));
      return (d(Math.tanh((a(f) + 0.5 * a2(f * 2.01)) * 2.5), 3200) * (0.72 + 0.28 * sin(2 * PI * 12.5 * t + 1)) + c(hiss(), 2600) * 0.5) * min(1, t * 16) * min(1, (1.25 - t) * 2.6); }; }],
    hoof: [0.13, () => { const a = low(), b = tone(); return (t) => a(hiss(), 1500) * 1.6 * exp(-t * 95) + b(330 - 900 * t) * 0.9 * exp(-t * 48); }],
    // Jamming: an electric sweep downwards that trembles.
    jam: [1.5, () => { const a = tone(), b = tone(), c = low(); return (t) => (Math.tanh(a(1500 * exp(-t * 2.6) + 90 + 160 * sin(t * 90)) * 2) * 0.5 + b(2400 * exp(-t * 3.4) + 180) * 0.4 + c(hiss(), 2200) * 0.5 * (sin(t * 160) > 0 ? 1 : 0.2)) * min(1, t * 60) * exp(-t * 2.6); }],
    tick: [0.05, () => { const a = tone(); return (t) => a(1250) * min(1, t * 400) * exp(-t * 70); }],
    lock: [0.24, () => { const a = tone(); return (t) => a(1850) * ((t < 0.08 || t > 0.13) ? min(1, (t < 0.1 ? t : t - 0.13) * 400) : 0) * (t > 0.21 ? 0 : 1); }],
    prize: [0.7, () => { const a = tone(), b = tone(); return (t) => a(1175) * exp(-t * 9) + (t > 0.09 ? b(1760) * exp(-(t - 0.09) * 7) : 0); }],
    warn: [0.6, () => { const a = tone(); return (t) => a(t % 0.3 < 0.15 ? 760 : 570) * min(1, t * 200) * min(1, (0.6 - t) * 50); }],
    horn: [2.2, () => { const a = tone(), b = tone(), c = tone(), d = low(); return (t) => d(Math.tanh((a(147) + b(185) * 0.8 + c(73.5)) * 1.6), 900) * min(1, t * 9) * min(1, (2.2 - t) * 2.5); }],
    click: [0.07, () => { const a = low(); return (t) => a(hiss(), 2600) * exp(-t * 90) * 2; }]
  };
  // Calculated in small portions while the game already runs, so nothing stutters.
  const buffers = {};
  function* record(name, seconds, make) {
    const buffer = new AudioBuffer({ length: Math.round(seconds * RATE), sampleRate: RATE, numberOfChannels: 1 }), data = buffer.getChannelData(0), at = make();
    const drive = SETTINGS.full[name] || 0, fade = Math.round(RATE * 0.02);
    let most = 0;
    for (let i = 0; i < data.length; i++) { data[i] = at(i / RATE); most = Math.max(most, Math.abs(data[i])); if (i % 10000 === 9999) yield; }
    for (let i = 0; i < data.length; i++) {
      const x = data[i] / most;
      data[i] = (drive ? Math.tanh(x * drive) / Math.tanh(drive) : x) * 0.95 * min(1, (data.length - i) / fade);
      if (i % 40000 === 39999) yield;
    }
    buffers[name] = buffer;
  }
  function* recordAll() { for (const name in RECIPES) yield* record(name, ...RECIPES[name]); }
  const work = window.AudioBuffer ? recordAll() : null;
  (function portion() { if (work && !work.next().done) setTimeout(portion, 8); })();
  // Endless noise: the end is mixed into the beginning, so there is no click.
  function endless() {
    const N = RATE * 3, M = RATE / 2, buffer = new AudioBuffer({ length: N, sampleRate: RATE, numberOfChannels: 1 }), data = buffer.getChannelData(0), raw = Float32Array.from({ length: N + M }, hiss);
    for (let i = 0; i < N; i++) data[i] = i < M ? raw[i] * Math.sqrt(i / M) + raw[N + i] * Math.sqrt(1 - i / M) : raw[i];
    return buffer;
  }

  // ---------- The machine ----------
  let context = null, final, out, world, cabin, screen, parts = null, held = false, live = new Set();
  const running = () => context && context.state === 'running' && !held;
  function start() {
    if (context || !window.AudioContext) return;
    try { context = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }          // no sound card: play in silence
    const gain = (value, to) => { const g = context.createGain(); g.gain.value = value; g.connect(to); return g; };
    const filter = (type, f, q, to) => { const b = context.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
    const limit = context.createDynamicsCompressor();                                              // never distorted
    Object.assign(limit.threshold, { value: -10 }); limit.knee.value = 8; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.18;
    const last = gain(0.8, context.destination); limit.connect(last); final = last;
    out = gain(muted ? 0 : volume, limit);
    cabin = filter('lowpass', 20000, 0.3, out); world = gain(1, cabin); screen = gain(1, out);

    const noise = context.createBufferSource(); noise.buffer = endless(); noise.loop = true;
    const from = (type, f, q) => { const g = gain(0, world), b = filter(type, f, q, g); noise.connect(b); return { g: g.gain, f: b.frequency }; };
    const hum = (type, f, cut) => { const g = gain(0, world), b = filter('lowpass', cut, 0.5, g), o = context.createOscillator(); o.type = type; o.frequency.value = f; o.connect(b); o.start(); return { g: g.gain, f: o.frequency }; };
    // The blades of a helicopter: one second of air with twelve soft beats, again and again. Faster = higher.
    const chop = () => {
      const beats = context.createBuffer(1, RATE, RATE), data = beats.getChannelData(0), soft = low(), deep = low(), g = gain(0, world), source = context.createBufferSource();
      for (let i = 0; i < RATE; i++) {
        const t = i / RATE * 12 % 1, beat = exp(-t * 7) * min(1, t * 30);
        data[i] = (soft(hiss(), 700) * 1.5 + deep(hiss(), 130) * 5 + sin(2 * PI * 5 * t * exp(-t)) * 0.55) * (0.1 + 0.9 * beat) * 0.6;
      }
      source.buffer = beats; source.loop = true; source.playbackRate.value = 0.3; source.connect(g); source.start();
      return { g: g.gain, f: source.playbackRate };
    };
    // The unicorn has no engine: a soft chord with small bells, four seconds again and again.
    const dream = () => {
      const N = 4 * 22050, wave = context.createBuffer(1, N, 22050), data = wave.getChannelData(0), g = gain(0, world), source = context.createBufferSource();
      [261.5, 329.5, 392, 493.75, 587.25].forEach((f, k) => { for (let i = 0; i < N; i++) data[i] += sin(2 * PI * f * i / 22050) * 0.1 * (0.6 + 0.4 * sin(2 * PI * ((k % 3 + 1) * i / N + k * 0.2))); });
      for (let k = 0; k < 14; k++) { const f = [1047, 1175, 1319, 1568, 1760, 2093][k * 5 % 6], from = Math.floor((k + 0.4 * random()) / 14 * N); for (let i = 0; i < 15000; i++) data[(from + i) % N] += sin(2 * PI * f * i / 22050) * 0.11 * exp(-i / 3600); }
      source.buffer = wave; source.loop = true; source.connect(g); source.start();
      return { g: g.gain, f: source.playbackRate };
    };
    parts = {
      roar: from('lowpass', 300, 0.4), whine: from('bandpass', 1500, 9), turbine: hum('sawtooth', 110, 700), wind: from('bandpass', 900, 0.5),
      turbo: from('lowpass', 420, 0.8), deep: hum('triangle', 47, 200), wheels: from('lowpass', 140, 0.8), motor: hum('sawtooth', 310, 1500), rotor: chop(), magic: dream(), boats: hum('sawtooth', 62, 520)
    };
    noise.start();
  }
  // The browser allows sound only after a real key or click.
  const wake = (event) => { if (!event.isTrusted) return; start(); if (context && context.state === 'suspended' && !held) context.resume(); };
  addEventListener('keydown', wake); addEventListener('pointerdown', wake);
  // Stopped game or another tab: silence, and later everything goes on from the same place.
  function hold(on) {
    if (on === held) return;
    held = on;
    if (context) { if (on) context.suspend(); else context.resume(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) hold(true); });      // the game loop lets it go on
  const loudness = () => { if (context) out.gain.setTargetAtTime(muted ? 0 : volume * quiet, context.currentTime, quiet < 1 ? 0.08 : 0.02); };
  let quiet = 1;                                                     // quieter while a friend is talking (see voice.js)

  // ---------- One sound ----------
  const way = new THREE.Vector3(), side = new THREE.Vector3();
  // place: somewhere in the world, or nothing for a sound of my own plane. onScreen: a sound of the instruments.
  function play(name, { place = null, onScreen = false, rate = 1, loud = 1 } = {}) {
    if (!running() || !buffers[name]) return;
    const source = context.createBufferSource(), g = context.createGain();
    let time = context.currentTime, level = SETTINGS.loud[name] * loud, end = g;
    source.buffer = buffers[name]; source.playbackRate.value = rate;
    if (place) {
      const { half, dull, late, latest } = SETTINGS.far, far = way.subVectors(place, camera.position).length();
      level /= 1 + far / half; time += min(latest, far / late);
      const soft = context.createBiquadFilter(), pan = context.createStereoPanner();
      soft.type = 'lowpass'; soft.frequency.value = Math.max(350, 18000 / (1 + far / dull)); soft.Q.value = 0.3;
      pan.pan.value = clamp(way.dot(side.setFromMatrixColumn(camera.matrixWorld, 0)) / Math.max(far, 1), -1, 1) * 0.8 * min(1, far / 40);
      g.connect(soft); soft.connect(pan); end = pan;
    }
    g.gain.value = level; source.connect(g); end.connect(onScreen ? screen : world);
    source.start(time);
    live.add(source); source.onended = () => { live.delete(source); end.disconnect(); };
  }
  // ---------- Tense music for the bosses: eight seconds again and again, made here ----------
  let tune = null, tuneGain = null, tuneLevel = 0;
  function compose() {
    const R = 22050, N = R * 8, buffer = context.createBuffer(1, N, R), data = buffer.getChannelData(0), beat = R / 2, D = 73.42, bass = [0, 0, 3, 0, 6, 0, 5, 3, 0, 0, 3, 0, 8, 7, 6, 3], chords = [[0, 7, 15], [0, 6, 15], [-2, 5, 13], [1, 8, 13]];
    const put = (at, long, make) => { const from = Math.round(at); for (let i = 0; i < long * R; i++) data[(from + i) % N] += make(i / R); };
    for (let k = 0; k < 16; k++) { put(k * beat, 0.28, (t) => sin(2 * PI * (46 * t + 9 * (1 - exp(-t * 26)))) * exp(-t * 13) * 0.75); if (k % 4 === 3) for (const e of [0.5, 0.75]) put((k + e) * beat, 0.2, (t) => sin(2 * PI * (60 * t + 7 * (1 - exp(-t * 30)))) * exp(-t * 17) * 0.55); if (k % 2) { let y = 0; put(k * beat, 0.18, (t) => { y += 0.5 * (hiss() - y); return y * exp(-t * 24) * 0.5; }); } }
    for (let k = 0; k < 32; k++) { const f = D * 2 ** (bass[k % 16] / 12); put(k * beat / 2, 0.24, (t) => Math.tanh((sin(2 * PI * f * t) + 0.5 * sin(4 * PI * f * t) + 0.35 * sin(6 * PI * f * t)) * 1.6) * exp(-t * 7) * min(1, t * 200) * 0.36); put((k + 0.5) * beat / 2, 0.05, (t) => hiss() * exp(-t * 90) * 0.14); }
    chords.forEach((chord, c) => { for (const n of chord) { const f = D * 4 * 2 ** (n / 12); put(c * beat * 4, 2, (t) => (sin(2 * PI * f * t) + sin(2 * PI * f * 1.006 * t) + 0.4 * sin(4 * PI * f * t)) * 0.045 * min(1, t * 3) * min(1, (2 - t) * 4) * (0.75 + 0.25 * sin(2 * PI * 8 * t))); } });
    return buffer;
  }
  // level: 0 = no music, 1 to 3 = the stage of the fight (faster and louder).
  function music(level) {
    if (level === tuneLevel) return; if (!running()) return; tuneLevel = level; const t = context.currentTime;
    if (!level) { if (tune) { tuneGain.gain.setTargetAtTime(0, t, 0.6); tune.stop(t + 3); tune = null; } return; }
    if (!tune) { music.buffer ||= compose(); tune = context.createBufferSource(); tune.buffer = music.buffer; tune.loop = true; tuneGain = context.createGain(); tuneGain.gain.value = 0; tune.connect(tuneGain); tuneGain.connect(screen); tune.start(); }
    tuneGain.gain.setTargetAtTime(SETTINGS.music * (0.8 + 0.12 * level), t, 0.8); tune.playbackRate.setTargetAtTime(0.94 + 0.06 * level, t, 0.5);
  }
  music.ready = () => { if (context) music.buffer ||= compose(); };
  // What the explosions tell (see explosion.js): drone, ground, crash, ping, thud. sea: also water.
  function heard(kind, place, sea) {
    const vary = 0.9 + random() * 0.2;
    play(kind, { place, rate: kind === 'crash' ? 1 : vary });
    if (sea && kind !== 'thud') play('splash', { place, rate: kind === 'crash' ? 0.8 : vary });
  }

  // ---------- Every frame ----------
  let calm = 1;                                                      // engines and rotors while somebody talks in the intercom: lower than everything else
  let voices = { roar: 1, whine: 1, hum: 1, pitch: 1, turbo: 1, rotor: 0, magic: 0 };
  const voice = (v) => { voices = { roar: 1, whine: 1, hum: 1, pitch: 1, turbo: 1, rotor: 0, magic: 0, ...v }; }; // every plane has its own (see hangar.js)
  let was = null, spool = 0, clock = 0, next = 0, stride = 0;
  function reset() { was = null; spool = 0; for (const source of live) { try { source.stop(); } catch { /* it is over */ } } }
  function update(dt, now) {
    const before = was || now, { flight, fuel, grounded, gear, boosting } = now, v = now.speed;
    clock += dt;
    spool = damp(spool, flight.crashed || fuel <= 0 ? 0 : 0.25 + 0.75 * flight.throttle, SETTINGS.spool, dt);
    if (running()) {
      // Things that happened since the last frame.
      for (let i = min(3, now.shots - before.shots); i > 0; i--) play(voices.magic ? 'zap' : voices.cannon ? 'cannon' : 'shot', { rate: (0.94 + random() * 0.12) * (voices.shot || 1), loud: 0.9 + random() * 0.2 });
      if (grounded && !before.grounded) play(voices.magic ? 'hoof' : 'tires', { rate: 0.95 + random() * 0.15 });
      if (gear !== 'moving' && before.gear === 'moving') play('clunk');
      if (now.held && !before.held) play(voices.magic ? 'neigh' : 'ignite', { rate: voices.magic ? 0.95 + random() * 0.12 : 1 });
      if (voices.magic && grounded && v > 0.7 && !flight.crashed) { // three beats and a rest: a gallop
        const old = stride; stride += dt * min(3.3, 0.9 + v * 0.16);
        for (const beat of [0, 0.17, 0.34]) if (Math.floor(stride - beat) > Math.floor(old - beat)) play('hoof', { rate: 0.85 + beat + random() * 0.12, loud: 0.7 + beat });
      }
      if (now.money > before.money) play('prize', { onScreen: true });
      if (now.aim === 'locked' && before.aim !== 'locked') play('lock', { onScreen: true });
      if (now.aim === 'closing' && clock > next) { play('tick', { onScreen: true }); next = clock + 0.2; }
      if (!flight.crashed && fuel <= 0.25 && fuel > 0 && (before.fuel > 0.25 || (fuel <= 0.1 && !grounded && clock > next))) { play('warn', { onScreen: true }); next = clock + 2.5; }

      // The sounds that never stop, only change.
      const t = context.currentTime, set = (param, value) => param.setTargetAtTime(value, t, 0.05), alive = flight.crashed ? 0 : 1, fast = min(v / 250, 1.6);
      const { roar, whine, turbine, wind, turbo, deep, wheels, motor, rotor, magic, boats } = parts, idle = min(1, spool / 0.25);
      set(roar.g, calm * SETTINGS.engine * voices.roar * idle * (0.35 + 0.65 * spool) * alive); set(roar.f, 160 + 900 * spool ** 1.5);
      set(whine.g, calm * SETTINGS.whine * voices.whine * idle * (5 - 2.5 * spool) * alive); set(whine.f, 500 + 2900 * spool);
      set(turbine.g, calm * SETTINGS.whine * 0.45 * voices.hum * idle * alive); set(turbine.f, (45 + 130 * spool) * voices.pitch);
      set(wind.g, calm * SETTINGS.wind * fast ** 1.7 * alive); set(wind.f, 350 + 1100 * fast);
      set(turbo.g, SETTINGS.turbo * voices.turbo * boosting * alive); set(turbo.f, 300 + 350 * boosting);
      set(deep.g, SETTINGS.turbo * 0.5 * voices.turbo * boosting * alive);
      set(wheels.g, SETTINGS.wheels * (grounded && !voices.magic ? min(1, v / 45) : 0) * alive);
      set(magic.g, SETTINGS.magic * voices.magic * idle * (0.5 + 0.3 * spool + 0.6 * boosting) * alive); set(magic.f, 1 + 0.12 * boosting);
      set(motor.g, gear === 'moving' ? SETTINGS.motor * alive : 0);
      set(rotor.g, calm * SETTINGS.rotor * voices.rotor * idle * (0.45 + 0.55 * spool) * alive); set(rotor.f, 0.35 + 0.65 * min(1, spool / 0.5) + 0.12 * spool);
      set(boats.g, calm * SETTINGS.boats * now.boats.loud); set(boats.f, 62 * now.boats.pitch * (1 + 0.05 * sin(clock * 9)));
      set(cabin.frequency, now.inside ? SETTINGS.cabin.dull : 20000); set(world.gain, now.inside ? SETTINGS.cabin.loud : 1);
    }
    was = now;
  }

  return {
    SETTINGS, start, voice, hold, play, music, heard, reset, update,
    toggle() { muted = !muted; loudness(); save(); return muted; },
    duck(much, engines = 1) { quiet = much; calm = engines; loudness(); }, get muted() { return muted; }, get volume() { return volume; }, set volume(v) { volume = clamp(v, 0, 1); muted = false; loudness(); save(); },
    get debug() { return { context, out, world, buffers, final, live: live.size, spool, held }; }
  };
};
