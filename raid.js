// Drones in the defence of the city (see guard.js): in every wave a few of them come from the sea and fly into the city.
// The way of a drone depends only on its numbers and its age, so every browser draws it in the same place.
// The browser of the host starts them and decides which one reached the city. Whoever shoots one down tells the host.
window.createRaid = function createRaid(parts) {
  'use strict';
  const { drones, city, reds, explosion, landing, money } = parts;

  // ---------- All settings ----------
  const SETTINGS = {
    count: [1, 1, 1, 10],             // how many: this, and more for each wave, and for each friend, the most
    from: -3900, apart: [250, 520],   // where the first one starts, and how far behind the next ones are, metres
    aside: 750,                       // to the north and south of the place where the boats land
    height: [170, 360], speed: [54, 68], // metres, m/s: the helicopter is faster too
    end: 700, down: 1100, low: 45,    // the last metres go down into the city
    worth: 3,                         // one that gets there counts like so many people
    prize: 100                        // dollars, for everybody
  };
  const TEXT = {
    come: tr`כטב"מים בדרך לעיר! להפיל אותם לפני שהם מגיעים`, through: tr`כטב"ם פגע בעיר! זה נחשב כמו ${SETTINGS.worth} אדומים`, down: tr`כטב"ם`, sign: tr`כטב"ם`
  };
  const FIRST = 1000000;                                             // their numbers are never those of a boat
  const { clamp, randFloat: between } = THREE.MathUtils, vector = () => new THREE.Vector3();
  let all = new Map(), claimed = new Set(), number = 0, soon = 0, met = false;

  // ---------- The way ----------
  const { metres, pace, bank, bob } = drones.SETTINGS.sway, euler = new THREE.Euler(0, 0, 0, 'YXZ'), was = vector();
  const wave = (d, age) => age * pace * d.pace + d.phase;
  function at(d, age, out) {
    const x = d.x + d.speed * age, u = clamp((x - SETTINGS.end + SETTINGS.down) / SETTINGS.down, 0, 1);
    return out.set(x, d.high + (SETTINGS.low - d.high) * u * u * (3 - 2 * u) + bob * Math.sin(wave(d, age) * 0.73 + 1), d.z + metres * Math.sin(wave(d, age)));
  }
  function place(d) {
    d.before.copy(d.position); at(d, d.age, d.position);
    if (d.fresh) { d.before.copy(d.position); d.fresh = false; }
    d.velocity.subVectors(d.position, at(d, d.age - 0.05, was)).divideScalar(0.05);
    const v = d.velocity;
    d.turn.setFromEuler(euler.set(Math.atan2(v.y, v.x), Math.atan2(-v.x, -v.z), -bank * Math.sin(wave(d, d.age))));
    d.shown = clamp(d.age / 3, 0, 1);
  }
  function add(id, x, z, high, speed, phase, pace_, age) {
    const d = { id, kind: 'drone', x, z, high, speed, phase, pace: pace_, age, fresh: true, shown: 0, position: vector(), before: vector(), velocity: vector(), turn: new THREE.Quaternion() };
    all.set(id, d); place(d);
  }

  // The host starts them, together with the boats.
  function launch(waveNumber, z, friends) {
    const [least, more, each, most] = SETTINGS.count, many = Math.min(most - all.size, least + more * waveNumber + each * friends);
    let x = SETTINGS.from;
    for (let i = 0; i < many; i++) {
      add(FIRST + ++number, Math.round(x), Math.round(clamp(z + between(-SETTINGS.aside, SETTINGS.aside), -4200, 3600)), Math.round(between(...SETTINGS.height)), Math.round(between(...SETTINGS.speed)), Math.round(between(0, 630)) / 100, Math.round(between(85, 115)) / 100, 0);
      x -= between(...SETTINGS.apart);
    }
    if (many > 0) soon = 7.2;                                        // after the words about the boats
  }

  // ---------- The end of a drone ----------
  function drop(d) { d.gone = true; all.delete(d.id); if (drones.list.includes(d)) drones.remove(d); }
  const pay = () => money.pay(TEXT.down, SETTINGS.prize);
  function burst(d) { explosion.burst(d.position, was.copy(d.velocity).multiplyScalar(0.6), true); }
  function reached(d) { drop(d); burst(d); landing.say(TEXT.through, 3); }
  // I shot it down (the picture is already done, see gun.js and missiles.js), or flew into it.
  function shot(d, host) { if (!all.has(d.id)) return false; drop(d); pay(); if (!host) claimed.add(d.id); return true; }
  // A friend says so. True if it was still flying.
  function stopped(id) { const d = all.get(id); if (!d) return false; drop(d); burst(d); pay(); return true; }

  // ---------- Every frame ----------
  function update(dt, host) {
    if (soon > 0 && (soon -= dt) <= 0) landing.say(TEXT.come, 5);
    for (const d of [...all.values()]) {
      d.age += dt; place(d);
      if (host && (d.position.x >= SETTINGS.end || (d.position.x > 0 && city.solidAt(d.position, 1)))) { reached(d); reds.enter(SETTINGS.worth); continue; }
      if (!drones.list.includes(d)) drones.list.push(d);              // a new plane empties that list
    }
  }

  // ---------- For the others ----------
  const tenth = (n) => Math.round(n * 10) / 10;
  const pack = () => [...all.values()].map((d) => [d.id, d.x, d.z, d.high, d.speed, d.phase, d.pace, tenth(d.age)]);
  function unpack(list) {
    if (!Array.isArray(list) || list.length > SETTINGS.count[3] || !list.every((one) => Array.isArray(one) && one.length === 8 && one.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7) && one[0] > FIRST && one[4] > 1 && one[4] < 200)) return;
    const there = new Set(), before = all.size;
    for (const one of list) {
      const [id, , , , , , , age] = one, d = all.get(id);
      there.add(id); number = Math.max(number, id - FIRST);
      if (d) d.age += Math.abs(age - d.age) > 1 ? age - d.age : (age - d.age) * 0.3; else if (!claimed.has(id)) add(...one);
    }
    if (met && !before && all.size) soon = 7.2;
    met = true;
    for (const d of [...all.values()]) if (!there.has(d.id)) { if (d.position.x > 0 && SETTINGS.end - d.position.x < 700) reached(d); else { drop(d); burst(d); pay(); } }
    for (const id of claimed) if (!there.has(id)) claimed.delete(id);
  }
  function clear() { for (const d of [...all.values()]) drop(d); claimed = new Set(); number = soon = 0; met = false; }

  return { SETTINGS, TEXT, launch, shot, stopped, update, pack, unpack, clear, claims: () => [...claimed], get: (id) => all.get(id) || null, get list() { return [...all.values()]; }, get busy() { return all.size > 0; } };
};
