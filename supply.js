// Gifts from the sky: every minute or so a cargo plane passes high above and drops a crate with a colored parachute.
// Whoever flies through it gets what is inside. Bullets on the parachute tear it: the crate falls, and blows up on the ground.
// Where a crate is depends only on its numbers and its age, so every browser draws it in the same place.
// With friends the host of the room starts the crates and decides who was first; the others tell him what they touched.
window.createSupply = function createSupply(parts) {
  'use strict';
  const { scene, materials, city, water, fleet, airport, plane, flight, fly, hangar, landing, missiles, gun, gunship, tanker, turbo, threat, reds, drones, explosion, sound, money, crash, shotDown } = parts;
  const { clamp, randFloat: between } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at);

  // ---------- All settings ----------
  const SETTINGS = {
    first: 25, every: [60, 90],         // seconds until the first plane, and between two crates
    most: 2,                            // crates in the air at the same time
    height: [1200, 1800],               // where the crate leaves the plane, metres
    near: [1500, 2900],                 // how far from one of the players, metres
    area: [-5200, 3000, -4200, 4200],   // west, east, north, south
    speed: 115, before: 22, after: 24,  // the cargo plane: m/s, and how many seconds it is seen before and after
    sink: 12, open: 2.2,                // m/s with the parachute; seconds until it is open
    fall: 75,                           // m/s, the most without a parachute
    sway: 5, wind: 1.3,                 // metres, m/s
    stay: 20,                           // seconds on the ground or on the water
    chance: { ammo: 4, repair: 3, fuel: 3, prize: 1 },   // the purple one is rare
    dollars: 300, small: 100,           // small: for a plane that cannot use what is inside
    catch: 8, bullets: 3,               // metres around the crate; bullets that tear the parachute, or blow up the crate
    blast: 45, sky: 80, power: 100,     // metres: boats and people, and what flies; power: a missile has 50
    sign: 9000
  };
  const KINDS = ['ammo', 'repair', 'fuel', 'heavy', 'dollars'], PAINT = [0xffc800, 0x1fae4b, 0xff7a14, 0x8a3ce0, 0x8a3ce0], RADAR = ['#ffd21a', '#3be36f', '#ff8f2e', '#c08cff', '#c08cff'];
  const CAUGHT = 1, SKY = 2, GROUND = 3, LATE = 4, TEAR = 2, BURST = 3;      // how a crate ends; and what a friend did to it
  const INSIDE = [tr`טילים וכדורים`, tr`תיקון מלא`, tr`דלק וטורבו`, tr`הפתעה`, tr`הפתעה`];
  const TEXT = {
    come: (what) => tr`ארגז במצנח: ${what}! טסים דרכו כדי לתפוס`, hit: tr`התנגשת במטוס המטען`,
    ammo: tr`תפסת ארגז! כל הטילים והכדורים מלאים`, water: tr`תפסת ארגז! מכל המים מלא`, repair: tr`תפסת ארגז! המטוס תוקן`, fuel: tr`תפסת ארגז! חצי מכל דלק וטורבו מלא`,
    heavy: tr`תפסת טיל כבד! F יורה אותו, והפיצוץ שלו ענק`, dollars: tr`ארגז`, whole: tr`תפסת ארגז! המטוס כבר תקין`,
    torn: tr`המצנח נקרע! הארגז נופל`, sky: tr`הארגז התפוצץ`, friend: (name) => tr`${name}: תפס את הארגז`
  };

  // ---------- Where a crate is ----------
  // d: { id, kind, x, z, high, heading, phase, age, torn (its age when the parachute was torn, or -1), landed }
  const CHUTE = 18, spot = vector(), other = vector(), step = vector(), push = vector();
  function glide(d, age, out) {
    const a = Math.max(0, age), out_ = 82 * (1 - Math.exp(-a * 1.4)), swing = SETTINGS.sway * Math.min(1, a / 6), w = a * 0.55 + d.phase;
    const y = a < SETTINGS.open ? 0.5 * (SETTINGS.sink / SETTINGS.open) * a * a : SETTINGS.sink * (SETTINGS.open / 2 + a - SETTINGS.open);
    return out.set(d.x - Math.sin(d.heading) * out_ + SETTINGS.wind * a + swing * Math.sin(w), d.high - y, d.z - Math.cos(d.heading) * out_ + swing * Math.cos(w * 0.8));
  }
  function at(d, age, out) {
    if (d.torn < 0 || age <= d.torn) return glide(d, age, out);
    const t = age - d.torn, quick = (SETTINGS.fall - SETTINGS.sink) / 9.8, a = Math.min(t, quick);
    glide(d, d.torn, out); out.x += SETTINGS.wind * t; out.y -= SETTINGS.sink * a + 4.9 * a * a + SETTINGS.fall * (t - a);
    return out;
  }
  function floor(x, z) {
    if (x < 0) return water.height(x, z);
    const solid = city.solidAt(spot.set(x, 0.5, z), 0); return solid ? solid.h : 0;
  }
  // The cargo plane flies on a straight line; at age 0 it is above the place of the crate.
  const carrier = (d, out) => out.set(d.x - Math.sin(d.heading) * SETTINGS.speed * d.age, d.high + 7 + Math.max(0, d.age - 4) ** 2 * 0.12, d.z - Math.cos(d.heading) * SETTINGS.speed * d.age);

  // ---------- The list ----------
  let all = [], ended = [], number = 0, wait = SETTINGS.first, ticked = performance.now();
  const claims = new Map();                                           // what I did, until the host answers: id -> { what, until }
  const now = () => performance.now() / 1000;
  const team = () => { const room = parts.room(); return room && room.flying ? room : null; };
  const boss = () => { const room = team(); return !room || room.host === room.id; };
  const fight = () => { const duel = parts.duel(); return duel && duel.on ? duel : null; };
  const live = (d) => !d.over && d.age > 0, find = (id) => all.find((d) => d.id === id);
  function add(id, kind, x, z, high, heading, phase, age, torn) {
    const d = { id, kind, x, z, high, heading, phase, age, torn, landed: -1, over: false, cut: 0, hurt: 0, smoke: 0, told: age > 6, position: vector(), before: vector(), velocity: vector(), box: take(kind) };
    at(d, age, d.position); d.before.copy(d.position); all.push(d); number = Math.max(number, id); return d;
  }
  // The host: one more crate, not far from one of the players.
  function launch(kind = null, place = null) {
    const mates = team() ? parts.mates().list.filter((mate) => !mate.crashed && !mate.lost) : [], who = [plane, ...mates][Math.floor(Math.random() * (mates.length + 1))].position;
    const [west, east, north, south] = SETTINGS.area; let x = 0, z = 0;
    for (let i = 0; i < 20; i++) {
      const a = between(0, 6.283), far = between(...SETTINGS.near); x = clamp(who.x + Math.cos(a) * far, west, east); z = clamp(who.z + Math.sin(a) * far, north, south);
      if (Math.hypot(x - who.x, z - who.z) > SETTINGS.near[0] * 0.7 && !fleet.ships.some((s) => Math.hypot(s.position.x - x, s.position.z - z) < 500) && Math.hypot(x - airport.x, z - airport.z) > 1300) break;
    }
    if (place) [x, z] = place;
    if (kind === null) {
      const list = Object.entries(SETTINGS.chance).filter(([name]) => name !== 'repair' || team() || threat.on);
      let r = Math.random() * list.reduce((sum, [, n]) => sum + n, 0); const [name] = list.find(([, n]) => (r -= n) < 0) || list[0];
      kind = name === 'prize' ? (Math.random() < 0.5 ? 3 : 4) : KINDS.indexOf(name);
    }
    return add(number + 1, kind, Math.round(x), Math.round(z), Math.round(between(...SETTINGS.height)), Math.round(between(0, 628)) / 100, Math.round(between(0, 628)) / 100, -SETTINGS.before, -1);
  }

  // ---------- The end of a crate ----------
  // how: see above. who: the player that caught it.
  function end(d, how, who = '') {
    if (d.over) return;
    const room = team(), me = !room || who === room.id;
    d.over = true; claims.delete(d.id);
    if (room && boss()) ended.push({ id: d.id, how, who, until: now() + 3 });
    d.caught = how === CAUGHT;
    if (how === CAUGHT) { if (me) gift(d.kind); else landing.say(TEXT.friend(room.nameOf(who)), 2.5); }
    else if (how !== LATE) { if (how === GROUND) d.position.y = Math.max(1, d.position.y); blow(d.position, boss()); if (how === SKY && d.position.distanceTo(plane.position) < 2500) landing.say(TEXT.sky, 2); }
  }
  // Only the host calls end() for what somebody did. A friend tells him, and he answers.
  function did(d, what) {
    if (!boss()) { const old = claims.get(d.id); if (!old || old.what < what || what === CAUGHT) claims.set(d.id, { what: old && old.what === CAUGHT ? CAUGHT : what, until: now() + 3 }); if (what === TEAR) rip(d); return; }
    if (what === CAUGHT) end(d, CAUGHT, team() ? team().id : ''); else if (what === BURST) end(d, SKY); else rip(d);
  }
  function rip(d) { if (d.torn >= 0 || d.landed >= 0) return; d.torn = d.age; sound.play('whizz', { place: d.position, rate: 0.6 }); if (d.position.distanceTo(plane.position) < 2500) landing.say(TEXT.torn, 2); }

  function gift(kind) {
    const spec = hangar.spec, name = KINDS[kind], bonus = (sum) => { money.pay(TEXT.dollars, sum); };
    sound.play('prize', { onScreen: true }); sound.play('clunk', { onScreen: true });
    if (name === 'ammo') {
      if (spec.stock) { missiles.add(99, 99); gun.ammo = Math.max(gun.ammo, gun.SETTINGS.ammo); gunship.refill(); parts.arsenal().refill(); landing.say(TEXT.ammo, 3); }
      else if (fly.tank) { tanker.amount = 1; landing.say(TEXT.water, 3); } else bonus(SETTINGS.small);
    } else if (name === 'repair') {
      const duel = fight(), hurt = duel ? duel.health < duel.SETTINGS.health : threat.on && threat.health < threat.SETTINGS.health;
      if (duel) duel.heal(); else threat.health = threat.SETTINGS.health;
      landing.say(hurt ? TEXT.repair : TEXT.whole, 3);
    } else if (name === 'fuel') { landing.fuel = Math.min(1, landing.fuel + 0.5); turbo.charge = 1; landing.say(TEXT.fuel, 3); }
    else if (name === 'heavy' && spec.stock) { missiles.heavy++; landing.say(TEXT.heavy, 5); }
    else bonus(SETTINGS.dollars);
  }
  // A big explosion: boats, people and everything of the enemy that flies near it. sea: do I also decide about the boats?
  // The hunters belong to the browser that flies them, so everybody looks after his own.
  function blow(place, sea) {
    push.set(0, 5, 0); explosion.burst(place, push, false);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; explosion.burst(other.set(place.x + Math.cos(a) * 11, place.y + 3 + i * 2, place.z + Math.sin(a) * 11), push, i % 2 ? 'rocket' : false); }
    for (const drone of [...drones.list]) {
      if (drone.position.distanceTo(place) > SETTINGS.sky || (drone.hunter ? !threat.hunters.includes(drone) : !sea)) continue;
      drones.remove(drone); explosion.burst(drone.position, push.copy(drone.velocity).multiplyScalar(0.5), true); shotDown(drone);
    }
    if (!sea || place.y > SETTINGS.blast || fight()) return;
    reds.blast(other.copy(place).setY(0.5), SETTINGS.power, SETTINGS.blast);
    for (const boat of [...reds.targets]) if (boat.position.distanceTo(place) < SETTINGS.blast + 12 && boat.position.distanceTo(place) > 5) reds.blast(other.copy(boat.position), SETTINGS.power, 1);
  }

  // ---------- The weapons ask (see gun.js and missiles.js) ----------
  // How near did the way from a to b come to this place?
  const TOP = vector(0, CHUTE, 0);
  function gap(a, b, place, lift = 0) {
    step.subVectors(b, a); spot.copy(place); spot.y += lift; const t = clamp(spot.sub(a).dot(step) / Math.max(step.lengthSq(), 1e-9), 0, 1);
    spot.copy(a).addScaledVector(step, t); return Math.hypot(spot.x - place.x, spot.y - place.y - lift, spot.z - place.z);
  }
  function bullet(from, to, power = 1) {
    for (const d of all) {
      if (!live(d) || d.position.distanceToSquared(to) > 3600) continue;
      const crate = gap(from, to, d.position) < 3.6, cloth = !crate && d.torn < 0 && d.landed < 0 && gap(from, to, d.position, CHUTE) < 9.5;
      if (!crate && !cloth) continue;
      explosion.chip(other.copy(to), push.copy(d.velocity), crate);
      if (crate && (d.hurt += power) >= SETTINGS.bullets) did(d, BURST); else if (cloth && (d.cut += power) >= SETTINGS.bullets) did(d, TEAR);
      return true;
    }
    return false;
  }
  function missile(from, to) {
    for (const d of all) if (live(d) && (gap(from, to, d.position) < 8 || (d.torn < 0 && d.landed < 0 && gap(from, to, d.position, CHUTE) < 10))) { did(d, BURST); return true; }
    return false;
  }
  // The gun helps a little to aim at the parachute or at the crate, like at the drones: whichever is nearer to the crosshair.
  const aims = () => all.filter((d) => live(d) && d.age > SETTINGS.open).flatMap((d) => [{ position: d.position, velocity: d.velocity, help: 1.2 }, ...(d.torn < 0 && d.landed < 0 ? [{ position: vector().copy(d.position).add(TOP), velocity: d.velocity, help: 1.2 }] : [])]);

  // ---------- Every frame ----------
  // Time goes on also while the game of the host stands still: the others are still flying.
  function advance(dt) {
    for (const d of all) {
      d.age += dt; d.before.copy(d.position);
      if (d.age <= 0) { carrier(d, d.position); d.position.y -= 7; d.before.copy(d.position); d.velocity.set(0, 0, 0); continue; }
      if (d.landed >= 0) { if (d.position.x < 0) d.position.y = water.height(d.position.x, d.position.z) + 0.6; d.velocity.set(0, 0, 0); if (boss() && d.age - d.landed > SETTINGS.stay) end(d, LATE); continue; }
      at(d, d.age, d.position);
      if (d.age < 0.4) d.before.copy(d.position);
      if (dt > 0) d.velocity.subVectors(d.position, d.before).divideScalar(dt);
      if (d.over || d.position.y > 330) continue;
      const ground = floor(d.position.x, d.position.z);
      if (d.position.y > ground + 2) continue;
      d.position.y = ground + 2;
      if (d.torn >= 0) { if (boss()) end(d, GROUND); else d.position.y = ground + 2; } else d.landed = d.age;
    }
    for (const d of all.filter((d) => d.over && d.age > SETTINGS.after)) drop(d);
    ended = ended.filter((one) => one.until > now());
    for (const [id, claim] of claims) if (claim.until < now() || !find(id)) claims.delete(id);
    if (!boss() || (wait -= dt) > 0) return;
    if (all.filter((d) => !d.over).length < SETTINGS.most) { launch(); wait = between(...SETTINGS.every); } else wait = 3;
  }
  function tick(most) { const time = performance.now(), dt = Math.min((time - ticked) / 1000, most); ticked = time; return dt; }
  const was = vector(), low = vector(), high = vector(); let fresh = true;
  // After my plane moved, before the weapons.
  function update(dt) {
    const real = tick(600); advance(team() ? real : dt);
    const jump = fresh || was.distanceTo(plane.position) > 120; fresh = false; if (jump) was.copy(plane.position);
    for (const d of all) {
      if (d.age > 0 && !d.told) { d.told = true; if (!d.over && !landing.grounded) landing.say(TEXT.come(INSIDE[d.kind]), 4); }
      if (flight.crashed) continue;
      if (live(d) && claims.get(d.id)?.what !== CAUGHT) {
        // Both move: look at my way as it is seen from the crate.
        low.copy(was).add(d.position).sub(d.before); const reach = SETTINGS.catch + fly.wide;
        if (gap(low, plane.position, d.position) < reach || (d.torn < 0 && d.landed < 0 && (gap(low, plane.position, d.position, CHUTE) < reach + 3 || gap(low, plane.position, d.position, CHUTE / 2) < reach - 2))) did(d, CAUGHT);
      }
      if (Math.abs(d.age) < SETTINGS.after && d.age > -SETTINGS.before) {
        carrier(d, high); step.set(-Math.sin(d.heading), 0, -Math.cos(d.heading));
        for (const [z, r] of [[-12, 3.5], [0, 4.5], [11, 3.5]]) if (!flight.crashed && plane.position.distanceTo(other.copy(high).addScaledVector(step, -z)) < r + fly.wide) crash(false, TEXT.hit);
        const aside = other.subVectors(plane.position, high), across = aside.x * -step.z + aside.z * step.x, ahead = aside.dot(step);
        if (!flight.crashed && Math.abs(across) < 20 && Math.abs(ahead) < 3 && Math.abs(aside.y - 2.4) < 1 + fly.wide * 0.6) crash(false, TEXT.hit);
      }
    }
    was.copy(plane.position); show(dt);
  }

  // ---------- For the friends ----------
  const tenth = (n) => Math.round(n * 10) / 10, WAYS = [CAUGHT, SKY, GROUND, LATE];
  function news() {
    const room = team(); if (!room) return null;
    if (room.host !== room.id) return claims.size ? { sq: [...claims].slice(0, 4).map(([id, { what }]) => [id, what]) } : null;
    if (performance.now() - ticked > 400) advance(tick(600));         // my game stands still
    const say = { sc: all.filter((d) => !d.over).map((d) => [d.id, d.kind, d.x, d.z, d.high, d.heading, d.phase, tenth(d.age), d.torn < 0 ? -1 : tenth(d.torn)]) };
    if (ended.length) say.se = ended.slice(-4).map(({ id, how, who }) => [id, how, who]);
    return say;
  }
  function heard(d, mate) {
    const room = team(); if (!room) return;
    if (room.host === room.id) {                                       // the first message that arrives wins
      if (Array.isArray(d.sq)) for (const one of d.sq.slice(0, 4)) {
        const box = Array.isArray(one) && find(one[0]); if (!box || !live(box)) continue;
        if (one[1] === CAUGHT) end(box, CAUGHT, mate.id); else if (one[1] === TEAR) rip(box); else if (one[1] === BURST) end(box, SKY);
      }
      return;
    }
    if (mate.id !== room.host || !Array.isArray(d.sc)) return;
    if (Array.isArray(d.se)) for (const one of d.se.slice(0, 4)) if (Array.isArray(one) && WAYS.includes(one[1])) { const box = find(one[0]); if (box) end(box, one[1], String(one[2])); }
    const there = new Set();
    for (const one of d.sc.slice(0, 6)) {
      if (!Array.isArray(one) || one.length !== 9 || !one.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) || !Number.isInteger(one[0]) || !KINDS[one[1]]) continue;
      const [id, , , , , , , age, torn] = one, box = find(id); there.add(id);
      if (!box) { add(...one); continue; }
      if (box.over) continue;
      box.age += Math.abs(age - box.age) > 1 ? age - box.age : (age - box.age) * 0.3;
      if (torn >= 0) { if (box.torn < 0) rip(box); box.torn = torn; } else if (box.torn >= 0 && !claims.has(id)) box.torn = -1;
    }
    for (const box of all) if (!box.over && !there.has(box.id)) box.over = true;
  }

  // ---------- How it looks ----------
  const { combine } = city.build, WHITE = 0xf4f3ee, WOOD = 0xb98a52, DARK = 0x33383d, paint = materials.solid('supply', { vertexColors: true, side: THREE.DoubleSide });
  const cube = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  function crateShape(color, kind) {
    const list = [[cube(3.7, 3.7, 3.7), WOOD, 0.8]];
    for (const a of [-1, 1]) for (const b of [-1, 1]) list.push([cube(0.5, 4, 0.5, a * 1.8, 0, b * 1.8), color, 0.5], [cube(4, 0.5, 0.5, 0, a * 1.8, b * 1.8), color, 0.5], [cube(0.5, 0.5, 4, a * 1.8, b * 1.8, 0), color, 0.5]);
    for (let i = 0; i < 4; i++) {                                     // a picture on every side: a bullet, a cross, a drop, a star
      const put = (shape, hex) => list.push([shape.translate(0, 0, 1.9).rotateY(i * Math.PI / 2), hex, 0.5]);
      put(cube(2.7, 2.7, 0.12), color);
      if (kind === 0) for (const x of [-0.75, 0, 0.75]) { put(cube(0.42, 1.2, 0.2, x, -0.2, 0.06), WHITE); put(new THREE.ConeGeometry(0.21, 0.55, 10).translate(x, 0.67, 0.1), WHITE); }
      else if (kind === 1) { put(cube(0.62, 1.9, 0.2, 0, 0, 0.06), WHITE); put(cube(1.9, 0.62, 0.2, 0, 0, 0.07), WHITE); }
      else if (kind === 2) { put(new THREE.CylinderGeometry(0.68, 0.68, 0.2, 20).rotateX(Math.PI / 2).translate(0, -0.3, 0.06), WHITE); put(new THREE.CylinderGeometry(0, 0.64, 1.25, 3).scale(1, 1, 0.15).translate(0, 0.55, 0.08), WHITE); }
      else for (let k = 0; k < 5; k++) put(new THREE.ConeGeometry(0.3, 1.15, 4).translate(0, 0.55, 0).scale(1, 1, 0.3).rotateZ(k * Math.PI * 0.4).translate(0, 0, 0.1), WHITE);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) list.push([cube(0.12, 1.6, 0.12).rotateZ(a * 0.75).rotateX(-b * 0.75).translate(a * 1.1, 2.4, b * 1.1), DARK, 0.8]);
    return combine(list);
  }
  const GORES = 16, ROUND = 1.3, WIDE = 9;
  function chuteShape(color) {
    const list = [], thin = (from, to) => { const way = to.clone().sub(from); return new THREE.CylinderGeometry(0.05, 0.05, way.length(), 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vector(0, 1, 0), way.clone().normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2); };
    for (let i = 0; i < GORES; i++) {
      const part = 2 * Math.PI / GORES, shape = new THREE.SphereGeometry(WIDE, 5, 9, i * part, part, 0.09, ROUND - 0.09), p = shape.attributes.position, n = shape.attributes.normal;
      for (let k = 0; k < p.count; k++) {                             // every strip is blown up a little, and its edge below is round
        const a = Math.atan2(p.getZ(k), -p.getX(k)), t = ((a / part) % 1 + 1) % 1, puffed = Math.sin(t * Math.PI), down = 1 - p.getY(k) / WIDE, r = 0.93 + 0.09 * puffed;
        p.setXYZ(k, p.getX(k) * r, p.getY(k) * 0.82 + 0.5 * puffed * down * down, p.getZ(k) * r);
        const lean = (t - 0.5) * -0.9; n.setXYZ(k, n.getX(k) * Math.cos(lean) - n.getZ(k) * Math.sin(lean), n.getY(k), n.getX(k) * Math.sin(lean) + n.getZ(k) * Math.cos(lean));
      }
      list.push([shape.translate(0, CHUTE - 3, 0), i % 2 ? WHITE : color, 0.75]);
      const a = i * part, r = WIDE * Math.sin(ROUND) * 0.93; list.push([thin(vector(0, 3.6, 0), vector(-Math.cos(a) * r, CHUTE - 3 + WIDE * Math.cos(ROUND) * 0.82, Math.sin(a) * r)), WHITE, 0.8]);
    }
    return combine(list);
  }
  // The cargo plane: a high wing, four propellers, and a ramp that is open at the back. The nose points to -Z.
  function planeShape() {
    const grey = 0xb9c2c8, belly = 0x8f9aa2, orange = 0xff7a14, dark = 0x3a4248, glass = 0x15222c, list = [];
    const tube = (points, hex, sx = 1, sy = 1) => list.push([new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), 24).rotateX(Math.PI / 2).scale(sx, sy, 1), hex, 0.45, 0.1]);
    const slab = (root, tip, long, thick, sweep, place) => {          // half a wing, to the right
      const shape = new THREE.BoxGeometry(long, thick, 1, 6, 1, 1).translate(long / 2, 0, 0), p = shape.attributes.position;
      for (let k = 0; k < p.count; k++) { const t = p.getX(k) / long, wide = root + (tip - root) * t; p.setXYZ(k, p.getX(k), p.getY(k) * (1 - 0.6 * t), p.getZ(k) * wide + sweep * t); }
      const flat = shape.toNonIndexed(); flat.computeVertexNormals(); return place(flat);
    };
    tube([[0.01, -14.6], [0.7, -14.2], [1.4, -13.2], [1.95, -11.6], [2.2, -9.5], [2.2, 5], [2.0, 8], [1.35, 12], [0.6, 15.5], [0.01, 16]], grey);
    list.push([cube(3, 1, 13, 0, -1.75, -1), belly, 0.6], [cube(2.9, 0.18, 5.5).rotateX(0.32).translate(0, -2.5, 8.2), dark, 0.8], [cube(2.5, 1.3, 5.4).rotateX(-0.22).translate(0, -1.15, 8.4), BLACK_, 0.95]);
    list.push([cube(2.5, 0.62, 1.1).rotateX(0.5).translate(0, 1.18, -12.05), glass, 0.1, 0.5], [cube(3.3, 0.5, 1.0, 0, 1.0, -11.1), glass, 0.1, 0.5]);
    for (const side of [1, -1]) {
      const turn = (g) => (side > 0 ? g : g.rotateZ(Math.PI));
      list.push([slab(4.6, 2.3, 19.5, 0.62, 0.5, (g) => turn(g).translate(0, 2.35, -2)), grey, 0.45, 0.1], [slab(3.1, 1.6, 7.4, 0.36, 1.1, (g) => turn(g).translate(0, 1.6, 14)), grey, 0.45, 0.1]);
      list.push([cube(2.2, 0.3, 2.5, side * 18.6, 2.36, -1.5), orange, 0.5], [cube(1.6, 1.5, 8, side * 2.1, -1.55, 0), grey, 0.5]);
      for (const x of [6.2, 12]) { const at = side * x; list.push([new THREE.CapsuleGeometry(0.72, 3.6, 6, 14).rotateX(Math.PI / 2).translate(at, 2.05, -4.3), dark, 0.5, 0.2], [new THREE.ConeGeometry(0.42, 1, 12).rotateX(-Math.PI / 2).translate(at, 2.05, -7.2), orange, 0.4]); }
    }
    list.push([slab(5.2, 2.4, 7, 0.42, 2.6, (g) => g.rotateZ(Math.PI / 2).translate(0, 1.4, 13)), orange, 0.5], [slab(1.6, 1.4, 1.4, 0.5, 0.4, (g) => g.rotateZ(Math.PI / 2).translate(0, 4.4, 14)), WHITE, 0.5]);
    list.push([new THREE.CylinderGeometry(2.24, 2.24, 1.3, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 3.6), orange, 0.5]);
    return combine(list);
  }
  const BLACK_ = 0x101417, props = combine([0, 1, 2, 3].map((k) => [cube(0.34, 2.1, 0.09, 0, 1.15, 0).rotateY(0.3).rotateZ(k * Math.PI / 2), DARK, 0.5]));
  const mesh = (shape, parent) => { const one = new THREE.Mesh(shape, paint); one.receiveShadow = true; parent.add(one); return one; };
  const shapes = PAINT.slice(0, 4).map((color, kind) => ({ crate: crateShape(color, kind), chute: chuteShape(color) })), free = [], tops = planeShape();
  // One set: a crate with its parachute, and the plane that brings it. There are never more than a few.
  function take(kind) {
    const set = free.pop() || (() => {
      const box = new THREE.Group(), carry = new THREE.Group(), set = { box, carry, crate: mesh(shapes[0].crate, box), chute: mesh(shapes[0].chute, box), blades: [] };
      mesh(tops, carry); for (const x of [-12, -6.2, 6.2, 12]) { const one = mesh(props, carry); one.position.set(x, 2.05, -7); set.blades.push(one); }
      scene.add(box, carry); return set;
    })();
    set.crate.geometry = shapes[Math.min(kind, 3)].crate; set.chute.geometry = shapes[Math.min(kind, 3)].chute; set.box.visible = set.carry.visible = false; return set;
  }
  function drop(d) { d.box.box.visible = d.box.carry.visible = false; free.push(d.box); all = all.filter((one) => one !== d); }
  for (let i = 0; i < 2; i++) free.push(take(0));                    // built now, so that nothing stops in the middle of a flight

  // Colored smoke behind every crate: seen from far away.
  const LIFE = 13, PUFFS = 200, { cards, show: put, time } = missiles.drawing;
  const smoke = cards(PUFFS, {
    shape: 'float wide = max(1.6 + 7.0 * (1.0 - exp(-age * 0.25)), vFar * 0.0042);',
    color: `
      vec2 at = vAt * vec2(0.3, 0.3) + fract(vSeed) * vec2(7.3, 3.1); float n = texture2D(noise, at).r * 0.65 + texture2D(noise, at * 2.6).r * 0.35, k = floor(vSeed);
      float cover = smoothstep(1.0, 0.25, r + (0.5 - n) * 0.9) * 0.62 * smoothstep(0.0, 0.04, vAge) * (1.0 - smoothstep(0.2, 1.0, vAge)) * smoothstep(6.0, 40.0, vFar);
      vec3 color = k < 0.5 ? vec3(1.75, 1.5, 0.04) : k < 1.5 ? vec3(0.1, 1.25, 0.3) : k < 2.5 ? vec3(2.1, 0.36, 0.02) : vec3(0.85, 0.22, 1.9);
      color *= 0.55 + 0.75 * smoothstep(0.25, 0.8, n);`
  }, THREE.OneMinusSrcAlphaFactor, LIFE);
  put(smoke.mesh, 1003); let next = 0;
  function trail(d, dt) {
    if ((d.smoke -= dt) > 0) return;
    d.smoke = 0.14; other.copy(d.position).toArray(smoke.data.center.array, next * 3); push.set(0, 1.5, 0).toArray(smoke.data.along.array, next * 3);
    smoke.data.info.array.set([time.value, Math.min(d.kind, 3) + Math.random() * 0.98], next * 2); next = (next + 1) % PUFFS; smoke.touch();
  }
  let clock = 0;
  function show(dt) {
    clock += dt;
    for (const d of all) {
      const { box, carry, crate, chute, blades } = d.box, hidden = !live(d) || (claims.get(d.id)?.what === CAUGHT);
      box.visible = !hidden; carry.visible = d.age < SETTINGS.after;
      if (carry.visible) { carrier(d, carry.position); carry.rotation.set(d.age > 4 ? 0.05 : 0, d.heading, 0, 'YXZ'); carry.scale.setScalar(Math.min(1, (d.age + SETTINGS.before) / 2, (SETTINGS.after - d.age) / 2)); for (const one of blades) one.rotation.z = clock * 31; }
      if (hidden) continue;
      box.position.copy(d.position);
      const swing = 0.16 * Math.min(1, d.age / 6), w = d.age * 0.55 + d.phase, open = clamp((d.age - 0.4) / (SETTINGS.open - 0.4), 0, 1);
      chute.visible = d.age > 0.3; chute.position.set(0, 0, 0); chute.rotation.set(0, 0, 0);
      if (d.landed >= 0) { box.rotation.set(0, d.phase, 0); crate.rotation.set(0, 0, 0); const t = Math.min(1, (d.age - d.landed) / 2.5); chute.rotation.z = -t * 1.5; chute.scale.set(1 + 0.1 * t, 1, 1 - 0.1 * t).multiplyScalar(1 - 0.25 * t); chute.position.y = -t * 0.6; }
      else if (d.torn >= 0) { box.rotation.set(0, d.phase, 0); crate.rotation.set((d.age - d.torn) * 1.7, 0, (d.age - d.torn) * 1.1); chute.scale.set(0.24 + 0.08 * Math.sin(clock * 23), 1.25, 0.2 + 0.08 * Math.cos(clock * 19)); chute.rotation.z = 0.12 * Math.sin(clock * 9); }
      else { box.rotation.set(-swing * Math.sin(w * 0.8), d.phase, -swing * Math.cos(w)); crate.rotation.set(0, 0, 0); chute.scale.set(0.12 + 0.88 * open, 1, 0.12 + 0.88 * open).multiplyScalar(1 + 0.015 * Math.sin(clock * 3 + d.phase)); }
      trail(d, dt);
    }
  }

  // ---------- Signs on the screen ----------
  const holder = document.getElementById('marks'), signs = [0, 1].map(() => { const e = document.createElement('div'); e.className = 'crate'; e.hidden = true; e.innerHTML = `<i></i><span dir="${language.dir}"></span>`; holder.append(e); return { e, words: '' }; }), seen = vector();
  function mark(camera, hidden) {
    const list = hidden ? [] : all.filter((d) => live(d) && claims.get(d.id)?.what !== CAUGHT);
    signs.forEach((sign, i) => {
      const d = list[i], { e } = sign; let on = false;
      if (d) {
        const far = d.position.distanceTo(plane.position); seen.copy(d.position); seen.y += d.torn < 0 && d.landed < 0 ? CHUTE + 9 : 5; seen.applyMatrix4(camera.matrixWorldInverse); const front = seen.z < -1; seen.applyMatrix4(camera.projectionMatrix);
        on = front && far < SETTINGS.sign && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92;
        if (on) {
          const words = tr`${INSIDE[d.kind]} · ${far < 1000 ? tr`${Math.round(far / 10) * 10} מ'` : tr`${(far / 1000).toFixed(1)} ק"מ`} · גובה ${Math.round(Math.max(0, d.position.y) / 10) * 10}`;
          if (sign.words !== words) e.lastChild.textContent = sign.words = words;
          const kind = String(Math.min(d.kind, 3)); if (e.dataset.kind !== kind) e.dataset.kind = kind;
          e.style.transform = `translate(${((seen.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - seen.y) / 2 * innerHeight).toFixed(1)}px)`; e.firstChild.style.transform = 'rotate(3.14rad)';
        }
      }
      if (e.hidden === on) e.hidden = !on;
    });
  }
  function clear() { for (const d of [...all]) drop(d); ended = []; claims.clear(); number = 0; wait = SETTINGS.first; ticked = performance.now(); fresh = true; smoke.data.info.array.fill(-1e6); smoke.touch(); }

  return { SETTINGS, TEXT, KINDS, rip, launch, update, mark, clear, bullet, missile, blow, news, heard, aims, did, get list() { return all; }, get claims() { return claims; }, get wait() { return wait; }, set wait(n) { wait = n; }, get dots() { return all.filter(live).map((d) => ({ position: d.position, color: RADAR[d.kind] })); } };
};
