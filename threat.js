// The enemies shoot back: hunters (dark red drones) chase my plane, boats and ships shoot from the sea.
// Here are also the health of my plane, the stars of danger, and the choice between a quiet, a normal and a hard flight.
// With friends every browser flies the hunters that chase its own pilot, and tells the others where they are; the news travel
// with the place of the plane (see mates.js). Bullets are never sent: everybody draws them, and checks only his own plane.
window.createThreat = function createThreat(parts) {
  'use strict';
  const { plane, flight, fly, landing, airport, city, drones, reds, missiles, explosion, sound, money, hangar, speed, camera, crash, fleet, room, mates, guard } = parts;   // room, mates, guard: functions, null in the solo page

  // ---------- All settings ----------
  // Lists with five numbers: one for every star of danger.
  const SETTINGS = {
    health: 100, repair: 20,           // health a second, standing at the airport
    first: 40, again: 25,              // quiet seconds after the first take-off, and after a landing
    star: 60, kill: 0.15, small: 0.08, // seconds in the air for one more star; how much of a star a hunter and a simple drone add
    hunters: {
      tired: 26, hungry: 2, drink: 2.5, strong: 8,   // seconds until they go home when their tanker is gone; hits after which a hunter flies to the tanker; seconds there; hits that he can take after that
      many: [1, 2, 3, 4, 6], friends: [1, 1, 2, 2, 2], every: [13, 11, 9, 7, 5], attack: 3, // how many, seconds between them, how many attack together
      from: 2300, circle: 950, range: [120, 640], near: 13,      // metres; degrees between his nose and the place where he shoots
      turn: [0.95, 1.05, 1.15, 1.25, 1.4], miss: [0.017, 0.0135, 0.011, 0.009, 0.0075], // radians a second; metres beside me for every metre away
      bursts: 4, beside: 55,     // bursts before he turns away; he passes me at least so far, metres
      burst: 6, gap: 0.1, pause: 0.9, warn: 0.3,
      ahead: 330, show: [7, 6.5, 6, 5.5, 5],                      // after his bursts he passes me and flies in front of me: metres, and seconds to shoot at him
      bullets: 5, touch: 10, help: 6,                             // easier to hit than the simple drones: hits, metres, degrees (see gun.js)
      prize: [100, 150, 200, 250, 300]
    },
    boat: { range: 700, wait: [2.6, 3.8], warn: 0.4, burst: 5, gap: 0.11, miss: 0.013, together: 3 },
    ship: { range: 1500, wait: [1.8, 2.6], warn: 0.45, miss: 0.018, blast: 34, missile: 15, first: 6, bend: 0.45 },
    speed: { bullet: 430, boat: 500, shell: 470 },       // m/s
    hurts: { bullet: 3.5, boat: 3, boss: 2.4, guns: 2.6, shell: 13, missile: 42 },
    // Camouflage from the shop, at every level: how near hunters see me (metres), seconds after I shot, and how near a ship finds me with a missile (1 = as always).
    camo: { near: [0, 1500, 1200, 900, 650], after: [0, 8, 7, 6, 5], ship: [1, 0.85, 0.7, 0.6, 0.5] },
    knows: 1.5,                        // how quickly they notice that I turn (higher = quicker): this is why turning saves me
    safe: { low: 60, landing: 170, near: 1700 },           // nobody shoots this low at the airport; higher with open wheels, on the way in
    hard: { hurts: 1.5, wait: 0.7, star: 40, first: 12 }, weak: 0.5   // weak: planes without weapons are hit less
  };
  const TEXT = {
    come: tr`צייד בדרך אליך! פונים חזק כדי להתחמק, או מפילים אותו`, hunter: tr`צייד`, missile: tr`טיל בדרך אליך! לפנות חזק`, flares: tr`טיל בדרך אליך! X משחרר נורים`, jam: tr`טיל בדרך אליך! J משבש אותו`, repaired: tr`המטוס תוקן`, seen: tr`הציידים גילו אותך!`, lost: tr`הציידים איבדו אותך`, tower: tr`הצייד התנגש במגדל!`, drinks: tr`צייד פגוע בורח אל מטוס התדלוק שלהם`,
    by: { hunter: tr`צייד הפיל אותך`, boat: tr`הסירות הפילו אותך`, ship: tr`האונייה הפילה אותך`, missile: tr`טיל של האונייה פגע בך`, boss: tr`הבוס הפיל אותך`, guns: tr`תותחי האויב הפילו אותך`, rocket: tr`טיל קרקע פגע בך` },
    mode: { calm: tr`אויבים: טיסה רגועה`, normal: tr`אויבים: רגיל`, hard: tr`אויבים: קשה` }
  };
  const PLACE = 'flight-simulator-danger', MODES = ['normal', 'hard', 'calm'], MOST = 150;
  const { clamp, damp, randFloat: between, degToRad } = THREE.MathUtils, vector = () => new THREE.Vector3();
  let mode = 'normal';
  try { const saved = localStorage.getItem(PLACE); if (MODES.includes(saved)) mode = saved; } catch { /* nothing saved */ }

  const velocity = vector(), felt = vector(), was = vector();      // felt: how fast they think I fly
  const self = { position: plane.position, velocity, get gone() { return flight.crashed; } };
  let health = 0, heat = 0, quiet = 0, wait = 0, next = 0, number = 0, clock = 0, hurtAt = -1e6, healed = true, fresh = true, whizz = 0, smoke = 0, beep = 0, told = false, stood = true, starWas = 0;
  let mine = [], theirs = new Map(), shots = [], shells = [], dying = [], count = 0, helped = false;
  const orders = new Map();                                        // boat -> whom it shoots at, chosen by the host
  const claims = new Map(), dead = new Map(), guns = new Map(), from = [];
  const at = vector(), way = vector(), wish = vector(), spot = vector(), push = vector(), side = vector(), UP = new THREE.Vector3(0, 1, 0);

  const together = () => !!room() && room().flying, team = () => !!guard() && guard().on;
  const on = () => mode !== 'calm' && (!together() || team());
  const hard = (key) => (mode === 'hard' ? SETTINGS.hard[key] : 1);
  const unarmed = () => !hangar.spec.stock;
  const star = () => (quiet > 0 && heat <= 0 ? 0 : team() ? clamp(reds.state.wave, 1, 5) : Math.min(5, 1 + Math.floor(heat)));
  const level = () => Math.max(0, star() - 1);
  function reset() {
    health = SETTINGS.health; heat = mode === 'hard' ? 1 : 0; quiet = mode === 'hard' ? SETTINGS.hard.first : SETTINGS.first; wait = 0; felt.set(0, 0, 0); velocity.set(0, 0, 0); fresh = true; healed = true; hurtAt = -1e6; told = false; stood = true; starWas = 0; exposed = jammed = 0; knew = false; guess.copy(plane.position);
    guarded = 0;
    for (const h of mine) out(h); mine = []; shots = []; shells = []; from.length = 0; guns.clear(); draw(); show();
  }
  // Another match with friends, or leaving one.
  function clear() { for (const h of theirs.values()) out(h); theirs = new Map(); claims.clear(); dead.clear(); orders.clear(); dying = []; reset(); }
  // The stealth fighter: hunters know where it is only when they are near, or after it shot. Otherwise they search around the last place.
  let exposed = 0, knew = false; const guess = vector();
  let camo = 0, jammed = 0;                                         // camo: the level in the shop; jammed: seconds that nobody finds me (see arsenal.js)
  function rule() {
    const own = hangar.spec.quiet, { near, after } = SETTINGS.camo, dark = parts.enemy()?.blind;   // dark: their radar is gone, in the enemy land
    if (dark && !own) return { near: Math.min(dark.near, camo ? near[camo] : 1e9), after: Math.min(dark.after, camo ? after[camo] : 99) };
    return own ? { near: own.near * (1 - 0.1 * camo), after: own.after - camo } : camo ? { near: near[camo], after: after[camo] } : null;
  }
  const blind = (seconds) => { jammed = seconds; exposed = 0; knew = false; from.length = 0; };
  const expose = () => { const q = rule(); if (q && !landing.grounded) exposed = Math.max(exposed, q.after); };
  function sneak(dt) {
    const q = rule(); jammed = Math.max(0, jammed - dt);
    if (!q && jammed <= 0) { exposed = 0; knew = false; guess.copy(plane.position); return; }
    exposed = jammed > 0 ? 0 : exposed - dt;
    if (jammed <= 0 && mine.some((h) => !h.leaving && h.position.distanceTo(plane.position) < q.near)) exposed = Math.max(exposed, 4);
    const now = exposed > 0 && mine.length > 0 && !flight.crashed;
    if (now !== knew) { knew = now; if (!flight.crashed && mine.length && !landing.grounded) landing.say(now ? TEXT.seen : TEXT.lost, 2.5); if (!now) from.length = 0; }
    if (exposed > 0) guess.copy(plane.position);
    else if (guess.distanceTo(plane.position) > 3800) guess.set(plane.position.x + between(-1, 1) * 900, clamp(plane.position.y, 200, 1600), plane.position.z + between(-1, 1) * 900).addScaledVector(velocity, 5);
  }
  const unseen = () => jammed > 0 || (!!rule() && exposed <= 0);
  const armada = () => parts.armada();                             // their destroyer and their tanker (see armada.js)
  function out(h) { h.gone = true; if (drones.list.includes(h)) drones.remove(h); }

  // At the airport they leave me alone.
  function safe() {
    if (landing.grounded || parts.enemy()?.busy) return true;
    const { x, y, z } = plane.position, { low, landing: down, near } = SETTINGS.safe;
    const away = Math.hypot(Math.max(0, Math.abs(x - airport.x) - 250), Math.max(0, airport.north - z, z - airport.south));
    const { ships } = fleet, ship = ships.find((s) => Math.hypot(s.position.x - x, s.position.z - z) < near * 0.8);
    if (ship && (y < low + 20 && Math.hypot(ship.position.x - x, ship.position.z - z) < 420 || (landing.gear > 0.5 && !fly.heli && y < down))) return true;
    if (airport.closed) return false;
    return away < near && (y < low || (landing.gear > 0.5 && !fly.heli && y < down)) ;
  }

  // ---------- Being hit ----------
  function hurt(points, place, who) {
    if (!on() || flight.crashed || points <= 0 || safe()) return;
    health -= (parts.ops?.() ? parts.ops().shield(points * hard('hurts')) : points * hard('hurts')) * hangar.armor * (unarmed() ? SETTINGS.weak : 1); hurtAt = clock; healed = false; seenFrom(place);
    explosion.chip(plane.position, push.copy(velocity), true); speed.jolt(points > 10 ? 0.9 : 0.3); sound.play('hit', { onScreen: true, rate: 0.9 + Math.random() * 0.2, loud: points > 10 ? 1.3 : 1 });
    if (health <= 0) { health = 0; crash(false, TEXT.by[who]); }
  }
  // An arrow shows where it came from.
  function seenFrom(place) {
    const old = from.find((one) => one.place === place);
    if (old) old.until = clock + 1.6; else { from.push({ place, until: clock + 1.6 }); if (from.length > 4) from.shift(); }
  }

  // ---------- Shooting at me, or at a friend ----------
  const me = { me: true, position: plane.position, get velocity() { return felt; } };
  // Where to aim: they think that I go on as before, and miss a little.
  function aim(start, target, fast, miss, result) {
    let time = 0;
    for (let i = 0; i < 3; i++) time = result.copy(target.position).addScaledVector(target.velocity, time).distanceTo(start) / fast;
    const r = miss * result.distanceTo(start) * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2;
    result.sub(start).normalize(); side.crossVectors(result, UP).normalize(); push.crossVectors(side, result);
    const far = time * fast; result.multiplyScalar(far).addScaledVector(side, Math.cos(a) * r).addScaledVector(push, Math.sin(a) * r);
    return time;
  }
  function bullet(start, target, who, fast, miss, source) {
    if (shots.length >= MOST - 30) return;
    aim(start, target, fast, miss, way); way.normalize();
    shots.push({ position: start.clone(), before: start.clone(), way: way.clone(), fast, left: 2.4, me: !!target.me, who, source, passed: false });
    if (target.me) seenFrom(source);
  }
  // A shot of a friendly ship at a hunter (see fleet.js).
  function tracer(start, target, miss, source) { const n = shots.length; bullet(start, target, 'friend', SETTINGS.speed.boat, miss, source); if (shots.length > n) shots.at(-1).friend = true; }
  function moveShots(dt) {
    const reach = 2 + 1.7 * hangar.spec.size;
    whizz -= dt;
    for (const b of shots) {
      b.before.copy(b.position); b.position.addScaledVector(b.way, b.fast * dt);
      if ((b.left -= dt) <= 0 || b.position.y < 0.3) b.gone = true;
      else if (city.hits(b.position, 0)) { b.gone = true; explosion.chip(b.before, push.set(0, 3, 0), false); }
      if (!b.me || flight.crashed) continue;
      // How near did it pass, while both of us moved?
      at.subVectors(b.before, was); spot.subVectors(b.position, plane.position).sub(at);
      const t = clamp(-at.dot(spot) / Math.max(spot.lengthSq(), 1e-9), 0, 1), near = at.addScaledVector(spot, t).length();
      if (near < reach) { b.gone = true; hurt(SETTINGS.hurts[b.who] ?? SETTINGS.hurts.bullet, b.source, b.who); }
      else if (near < 24 && !b.passed) { b.passed = true; if (whizz <= 0) { whizz = 0.09; sound.play('whizz', { onScreen: true, rate: 0.8 + Math.random() * 0.5, loud: 1 - near / 40 }); } }
    }
    shots = shots.filter((b) => !b.gone);
    for (const s of shells) {
      s.position.addScaledVector(s.way, s.fast * dt);
      const wall = city.hits(s.position, 0);
      if ((s.left -= dt) > 0 && !wall) continue;
      s.gone = true;
      for (let i = 0; i < 7; i++) explosion.puff(spot.copy(s.position).add(at.set(between(-7, 7), between(-5, 5), between(-7, 7))), push.set(between(-4, 4), between(-2, 3), between(-4, 4)), 0.035, 0.85, 3.2);
      explosion.chip(s.position, push.set(0, 0, 0), true); sound.play('flak', { place: s.position, rate: 0.85 + Math.random() * 0.3 });
      const near = s.position.distanceTo(plane.position), { blast } = SETTINGS.ship;
      if (s.me && near < blast) hurt(3 + (SETTINGS.hurts.shell - 3) * (1 - near / blast), s.source, 'ship');
    }
    shells = shells.filter((s) => !s.gone);
  }

  // ---------- Hunters ----------
  function hunter(owner, n, place) {
    return { hunter: true, bullets: SETTINGS.hunters.bullets, touch: SETTINGS.hunters.touch, help: SETTINGS.hunters.help, owner, n, position: place.clone(), before: place.clone(), velocity: vector(), way: new THREE.Vector3(0, 0, -1), turn: new THREE.Quaternion(), phase: between(0, 6), shown: 0, state: 'hunt', time: 0, burst: 0, gap: 0, flash: 0, bursts: 0, bank: 0, goal: vector(), left: Math.random() < 0.5 ? -1 : 1, fire: false };
  }
  function come() {
    // From behind or from the side, a little higher.
    const course = Math.atan2(velocity.x, velocity.z) + Math.PI + between(-1.3, 1.3), { from: far } = SETTINGS.hunters;
    spot.set(plane.position.x + Math.sin(course) * far, clamp(plane.position.y + between(40, 160), 120, 2200), plane.position.z + Math.cos(course) * far);
    // The hunters come from their destroyer, when it is there.
    if (armada().shipHere) { armada().ramp(at); const away = at.distanceTo(plane.position); spot.copy(at); if (away > far) { spot.lerp(plane.position, 1 - far / away); spot.y = clamp(spot.y, 120, 2200); } }
    spot.y = Math.max(spot.y, city.high(spot.x, spot.z) + 120);
    const h = hunter('', ++number, spot); h.way.subVectors(plane.position, spot).normalize(); mine.push(h);
    if (!told) { told = true; landing.say(TEXT.come, 5); if (!helped) { helped = true; parts.aim().show(); } }   // the crosshair opens by itself, once
  }
  // Two hunters beside the tanker. They leave it when I come near.
  let guarded = 0;
  function guardTanker() {
    const tank = armada().fuel; if (!armada().fuelHere || tank.n === guarded || (team() && room().host !== room().id)) return;
    guarded = tank.n;
    for (const slot of [-1, 1]) { const h = hunter('', ++number, seat(tank, slot, spot)); h.guard = tank; h.slot = slot; h.shown = 1; mine.push(h); }
  }
  const seat = (tank, slot, result) => result.set(slot * 62, 9, 34).applyAxisAngle(UP, tank.heading).add(tank.position);
  function escort(h, dt, hidden) {
    const tank = h.guard, far = tank.position.distanceTo(plane.position);
    if (!armada().fuelHere || armada().fuel !== tank || h.hurt || (far < 1300 && !hidden && !unseen() && !flight.crashed && on())) { h.guard = null; h.age = 0; return false; }
    h.before.copy(h.position); seat(tank, h.slot, h.position); h.velocity.copy(tank.velocity); h.way.copy(tank.velocity).normalize(); h.quick = 92; look(h, dt, 0); return true;
  }
  // A hunter that was hit flies to the tanker, and comes back stronger.
  function drink(h, dt) {
    const tank = armada().fuelHere ? armada().fuel : null;
    if (!tank || h.strong || !((h.hurt || 0) >= SETTINGS.hunters.hungry) || h.position.distanceTo(tank.position) > 7000) { if (h.state === 'drink') { h.state = 'hunt'; h.time = 0; } return false; }
    if (h.state !== 'drink') { h.state = 'drink'; h.time = SETTINGS.hunters.drink; h.burst = h.flash = 0; h.slot = h.n % 2 ? 1 : -1; if (h.position.distanceTo(plane.position) < 2500) landing.say(TEXT.drinks, 3); }
    const goal = seat(tank, h.slot * 0.42, spot), far = h.position.distanceTo(goal);
    h.before.copy(h.position);
    if (far > 45) { wish.subVectors(goal, h.position).normalize(); const angle = h.way.angleTo(wish); if (angle > 1e-4) h.way.applyAxisAngle(side.crossVectors(h.way, wish).normalize(), Math.min(angle, 1.5 * dt)).normalize(); h.quick = damp(h.quick, clamp(92 + far * 0.3, 92, 230), 2, dt); }
    else { h.position.lerp(goal, 1 - Math.exp(-3 * dt)); h.way.lerp(at.copy(tank.velocity).normalize(), 1 - Math.exp(-4 * dt)).normalize(); h.quick = 92; if ((h.time -= dt) <= 0) { h.hurt = 0; h.bullets = SETTINGS.hunters.strong; h.strong = true; h.state = 'hunt'; } }
    h.velocity.copy(h.way).multiplyScalar(h.quick); h.position.addScaledVector(h.velocity, dt); h.shown = clamp(h.shown + dt / 2, 0, 1); look(h, dt, 0);
    return true;
  }
  // The tanker exploded: hunters beside it fall too.
  function boom(place, reach) {
    for (const h of [...mine]) if (h.position.distanceTo(place) < reach) { explosion.burst(h.position, push.copy(h.velocity).multiplyScalar(0.5), true); if (drones.list.includes(h)) drones.remove(h); shot(h); }
  }
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  function look(h, dt, turned) {
    h.bank = damp(h.bank, clamp(turned * 0.9, -1.1, 1.1), 4, dt);
    h.turn.setFromEuler(euler.set(Math.asin(clamp(h.way.y, -1, 1)), Math.atan2(-h.way.x, -h.way.z), h.bank));
  }
  function steer(h, dt, i, hidden) {
    const S = SETTINGS.hunters, k = level(), far = h.position.distanceTo(plane.position), quick = velocity.length();
    if (h.guard && escort(h, dt, hidden)) return;
    if (!h.leaving && drink(h, dt)) return;
    h.life = (h.life || 0) + dt; if (h.life > S.tired && armada().dry || h.age === 0 && far > 3500) h.leaving = !h.ace || h.leaving;
    let avoid = false;
    h.time -= dt; h.fire = false;
    const blind = unseen() && !hidden, waiting = hidden || blind || i >= S.attack;
    if (blind) { h.state = 'hunt'; h.burst = h.flash = h.bursts = 0; }
    if (h.state === 'hunt' && (far < S.range[0] || h.bursts >= S.bursts)) { // past me, and around for another turn
      h.state = 'away'; h.time = S.show[k]; h.total = 16; h.bursts = h.burst = h.flash = 0; h.left = -h.left;
    }
    let front = false;
    if (h.state === 'away') {
      push.set(0, 0, -1).applyQuaternion(plane.quaternion); front = at.subVectors(h.position, plane.position).normalize().dot(push) > 0.86;
      if (!front) h.time += dt; h.total -= dt;                       // the seconds count only while I can see him
      if (h.time <= 0 || h.total <= 0) h.state = 'hunt';
      side.crossVectors(push, UP).normalize(); push.y *= 0.8;
      wish.copy(plane.position).addScaledVector(push, S.ahead + (front ? 260 : 160)).addScaledVector(side, h.left * (front ? 45 * Math.sin(clock * 0.8 + h.phase) : 90)).sub(h.position); wish.y += 12;
    }
    if (h.state === 'away') { /* the place in front of me, found above */ }
    else if (waiting) { // the others wait for their turn, in a circle around me
      const middle = blind ? guess : plane.position, a = Math.atan2(h.position.x - middle.x, h.position.z - middle.z) + 0.5 * h.left, r = hidden ? S.circle * 1.7 : blind ? S.circle * 0.75 : S.circle;
      wish.set(middle.x + Math.sin(a) * r, middle.y + 90 + i * 25, middle.z + Math.cos(a) * r).sub(h.position);
    } else { aim(h.position, me, pushed(h), 0, wish); }
    wish.normalize();
    // Never into my plane: a little aside when he would come too near.
    at.subVectors(plane.position, h.position); push.subVectors(velocity, h.velocity);
    const soon = clamp(-at.dot(push) / Math.max(push.lengthSq(), 1), 0, 2.2), miss = spot.copy(at).addScaledVector(push, soon).length();
    if (miss < S.beside && far < 420) {
      if (miss < 3) spot.crossVectors(h.way, UP).multiplyScalar(-h.left); 
      spot.normalize(); wish.addScaledVector(spot, -1.5 * (1 - miss / S.beside) - 0.4); avoid = true;
    }
    // Not into the sea, the ground or a building.
    const ground = city.high(h.position.x, h.position.z), floor = h.position.x < 0 ? 28 : 75 + ground;
    if (h.position.y < floor) wish.y = Math.max(wish.y, 0.4);
    if (city.land) for (const d of [200, 420]) { at.copy(h.position).addScaledVector(h.way, d); const over = city.high(at.x, at.z) + 60 - at.y; if (over > 0) wish.y = Math.max(wish.y, 0.5 + over / d * 1.6); }   // over the mountains
    at.copy(h.position).addScaledVector(h.way, 110); spot.copy(h.position).addScaledVector(h.way, 45);
    // A tall tower: around it, to the side where there is room (see towers.js).
    let tall = null; if (h.position.y < 460 && h.position.x > 0) for (const d of h.n % 3 ? [70, 150, 240, 330] : [60]) { /* every third one is careless */ const s = city.solidAt(at.copy(h.position).addScaledVector(h.way, d), 9); if (s?.tall) { tall = s; break; } }
    if (tall) {
      if (!h.around) { side.crossVectors(h.way, UP).normalize(); const free = (s) => { for (const d of [150, 260]) if (city.solidAt(at.copy(h.position).addScaledVector(h.way, d).addScaledVector(side, s * d * 0.7), 6)) return false; return true; }; h.around = free(1) ? 1 : free(-1) ? -1 : Math.random() < 0.5 ? 1 : -1; }
      side.crossVectors(h.way, UP).normalize(); wish.copy(h.way).addScaledVector(side, h.around * 1.4); avoid = true;
    } else { h.around = 0; at.copy(h.position).addScaledVector(h.way, 110); if (city.hits(at, 5) || city.hits(spot, 5)) { wish.y = 1.6; } }
    wish.normalize();
    const angle = h.way.angleTo(wish), most = S.turn[k] * dt * (h.ace ? 1.4 : 1); let turned = 0;
    if (angle > 1e-4) { turned = (h.way.z * wish.x - h.way.x * wish.z) > 0 ? Math.min(angle, 1) : -Math.min(angle, 1); side.crossVectors(h.way, wish).normalize(); h.way.applyAxisAngle(side, Math.min(angle, avoid ? most * 1.6 : most)).normalize(); }
    // As fast as my plane without the turbo, and quicker while he is far away.
    const top = clamp(fly.max * (1.04 + 0.02 * k) + 8, 62, 290), go = blind ? Math.min(top, 170) : far > 700 ? top * (1 + 0.6 * clamp((far - 700) / 500, 0.35, 1)) : far < 700 && h.state === 'hunt' ? clamp(quick + 35, 55, top) : top;
    const passing = h.state === 'away' ? (front ? clamp(quick + (S.ahead - far) * 0.25, 40, quick + 60) : quick + 75) : go;
    h.quick = damp(h.quick || top, passing, h.state === 'away' ? 2.2 : 1.6, dt);
    h.before.copy(h.position); h.velocity.copy(h.way).multiplyScalar(h.quick); h.position.addScaledVector(h.velocity, dt);
    const wall = city.solidAt(h.position, 0);
    if (wall?.tall && h.shown > 0.9) { explosion.burst(h.position, push.copy(h.velocity).multiplyScalar(0.2), true); drones.remove(h); landing.say(TEXT.tower, 3); shot(h); return; }   // he flew into a tower: that counts as mine
    if (wall) h.position.y = wall.land ? Math.max(h.position.y + 70 * dt, ground + 4) : h.position.y + 70 * dt;
    h.shown = clamp(h.shown + dt / 2, 0, 1); look(h, dt, turned);
    // A short glow, and then a burst.
    const good = h.state === 'hunt' && !waiting && !flight.crashed && far > S.range[0] && far < S.range[1];
    h.gap -= dt;
    if (h.burst > 0) {
      if (!good) h.burst = 0; else {
        h.fire = true;
        if (h.gap <= 0) {
          h.gap = S.gap; h.burst--; bullet(nose(h), me, 'hunter', pushed(h), S.miss[k], h);
          if (h.burst % 2) sound.play('shot', { place: h.position, rate: 0.62 + Math.random() * 0.08, loud: 1.2 });
          if (!h.burst) { h.bursts++; h.gap = S.pause * hard('wait'); }
        }
      }
    } else if (h.flash > 0) { if ((h.flash -= dt) <= 0 && good) { h.burst = S.burst; h.gap = 0; } }
    else if (good && h.gap <= 0) { aim(h.position, me, pushed(h), 0, at); if (h.way.angleTo(at) < degToRad(S.near) && !blocked(h.position)) h.flash = S.warn; else h.gap = 0.12; }
  }
  const pushed = (h) => SETTINGS.speed.bullet + 0.8 * h.velocity.length(); // bullets get the speed of the hunter too
  const nose = (h) => spot.copy(h.way).multiplyScalar(6).add(h.position);
  // A building between him and me?
  function blocked(place) {
    const n = Math.ceil(place.distanceTo(plane.position) / 22);
    for (let i = 1; i < n; i++) if (city.hits(at.lerpVectors(place, plane.position, i / n), 0)) return true;
    return false;
  }
  function hunt(dt) {
    const S = SETTINGS.hunters, stars = held ? 0 : star(), k = level(), hidden = safe(); sneak(dt); if (held) for (const h of mine) h.leaving = true;
    if (flight.crashed || (landing.grounded && landing.parked)) { for (const h of mine) if (!h.guard) h.leaving = true; }
    else if (!landing.grounded && stars) {
      const { few } = armada(), { few: part, slow } = armada().SETTINGS.ship, all = (team() ? S.friends : S.many)[k], E = parts.enemy(), cap = !E ? 9 : E.most === 'less' ? Math.max(1, all - 1) : E.most ?? 9, most = Math.min(unarmed() ? 1 : 9, cap, few ? Math.max(1, Math.round(all * part)) : all);   // their ship sank: fewer of them
      if ((wait -= dt) <= 0 && mine.filter((h) => !h.guard && !h.ace).length < most && !hidden) { come(); wait = S.every[k] * hard('wait') * (few ? slow : 1) * (E ? E.slower : 1); }
    }
    guardTanker();
    mine.forEach((h, i) => {
      steer(h, dt, i, hidden || flight.crashed);
      if (h.leaving && (h.shown -= dt * 1.2) <= 0) out(h);
    });
    mine = mine.filter((h) => !h.gone);
    for (const h of mine) if (!drones.list.includes(h)) drones.list.push(h);   // a new plane empties that list
  }
  // My bullet or missile brought one down (the picture is already done). True if it was a hunter.
  function shot(h, paid = true) {
    if (!h.hunter) { heat += SETTINGS.small; return false; }
    if (!h.gone) {
      h.gone = h.killed = true;
      if (h.owner) { const name = `${h.owner}:${h.n}`; claims.set(name, clock + 3); theirs.delete(name); dead.set(name, clock + 4); }
      else { mine = mine.filter((one) => one !== h); dying.push({ h, until: clock + 0.8 }); heat += SETTINGS.kill; }
      if (paid) money.pay(TEXT.hunter, SETTINGS.hunters.prize[level()]);
    }
    return true;
  }

  // ---------- Boats and ships ----------
  // In a room the host chooses the pilot for every boat, so that everybody sees the same.
  function sea(dt) {
    const guest = team() && room().host !== room().id, hidden = safe(), friends = team() ? mates().list.filter((mate) => !mate.crashed && !mate.lost && mate.wanted) : [], { kinds } = reds.SETTINGS;
    let busy = 0;
    for (const g of guns.values()) if (g.target === me && (g.burst > 0 || g.flash > 0)) busy++;
    for (const b of [...reds.targets.filter((one) => !one.base), ...armada().shooters]) {
      const kind = b.fires || b.kind;                                // the guns of the destroyer shoot like a ship or like a boat
      if (kind === 'raft' || b.shown < 0.5) continue;
      const S = kind === 'ship' ? SETTINGS.ship : SETTINGS.boat;
      let g = guns.get(b.id);
      if (!g) guns.set(b.id, g = { wait: between(0.5, 2), flash: 0, burst: 0, gap: 0, turns: b.id, missile: SETTINGS.ship.first, target: null, place: vector() });
      g.seen = clock; g.place.copy(b.position); g.place.y = b.fires ? b.top || 34 : kinds[kind].high * 0.85;
      const start = spot.copy(g.place);
      if (g.burst > 0) {
        if ((g.gap -= dt) > 0) continue;
        g.gap = SETTINGS.boat.gap; g.burst--;
        if (g.target === me ? hidden || flight.crashed : g.target.crashed) { g.burst = 0; continue; }
        bullet(start, g.target, 'boat', SETTINGS.speed.boat, S.miss, b);
        if (g.burst % 2) sound.play('shot', { place: g.place, rate: 0.8 });
        continue;
      }
      if (g.flash > 0) {
        if ((g.flash -= dt) > 0) continue;
        if (g.target === me ? hidden || flight.crashed : g.target.crashed) continue;
        if (kind === 'boat') { g.burst = SETTINGS.boat.burst; g.gap = 0; continue; }
        const time = aim(start, g.target, SETTINGS.speed.shell, S.miss, way);
        shells.push({ position: start.clone(), way: way.clone().normalize(), fast: SETTINGS.speed.shell, left: time, me: g.target === me, source: b });
        sound.play('ground', { place: g.place, rate: 1.5, loud: 0.8 }); if (g.target === me) seenFrom(b);
        continue;
      }
      if (guest) {                                                 // the host chose: the pilot, and maybe a missile
        const order = orders.get(b.id); if (!order || order.done) continue;
        order.done = true; g.target = order.id === room().id ? (on() ? me : null) : friends.find((mate) => mate.id === order.id) || null;
        if (g.target) begin(b, g, S, order.missile);
        continue;
      }
      const sends = kind === 'ship' && (!b.fires || b.launcher);      // who has missiles
      if (sends) g.missile -= dt;
      if ((g.wait -= dt) > 0) continue;
      g.wait = between(...S.wait) * hard('wait') * (b.slow || 1);
      const near = friends.filter((mate) => mate.position.distanceTo(b.position) < S.range);
      if (on() && !flight.crashed && !hidden && plane.position.distanceTo(b.position) < S.range && (kind === 'ship' || busy < SETTINGS.boat.together)) near.push(me);
      if (!near.length) continue;
      g.target = near[++g.turns % near.length]; if (g.target === me) busy++;
      const missile = sends && g.missile <= 0 && (g.target !== me || exposed > 0 || plane.position.distanceTo(b.position) < S.range * SETTINGS.camo.ship[camo]); if (missile) g.missile = SETTINGS.ship.missile * hard('wait');
      begin(b, g, S, missile);
      if (team()) orders.set(b.id, { n: ++count, id: g.target === me ? room().id : g.target.id, missile, until: clock + 0.7 });
    }
    for (const [id, g] of guns) if (g.seen < clock - 1) guns.delete(id);
    for (const [id, order] of orders) if (clock > order.until) orders.delete(id);
  }
  function begin(b, g, S, missile) {
    g.flash = S.warn; if (g.target === me) seenFrom(b);
    if (missile) launch(b, g);
  }
  function launch(b, g) {
    const mineToo = g.target === me, target = mineToo ? self : g.target, start = g.place.clone(); start.y += 4;
    missiles.show(start, new THREE.Vector3().subVectors(target.position, start).normalize().add(UP).normalize(), 40, target, 'ship');
    const m = missiles.flying.at(-1); if (!m || m.from !== 'ship') return;
    Object.assign(m, { enemy: true, top: clamp((mineToo ? fly.max : 250) * 1.25, 130, 320), bend: SETTINGS.ship.bend, last: 12, hit: mineToo ? () => hurt(SETTINGS.hurts.missile, b, 'missile') : null });
    sound.play('missile', { place: g.place, loud: 1.4 });
  }

  // Somebody who is wanted: he flies better, and is painted in his own colour (see missions.js).
  function ace({ color, lives, bullets }) {
    const list = mine.length; come(); const h = mine[list]; Object.assign(h, { ace: true, lives, bullets, color: new THREE.Color(color).multiplyScalar(1.6) }); return h;
  }
  // For the bosses and the targets of the enemy land: bullets and missiles at me, from any place (see bosses.js, enemy.js).
  let held = false;                                                 // a boss is here: no hunters
  const hold = (on) => { held = on; };
  function spray(start, source, miss, fast = 480) { if (on() && !flight.crashed && !safe()) bullet(start, me, source.gun || 'boss', fast, miss, source); }
  function send(start, source, who = 'boss') {
    if (!on() || flight.crashed || safe()) return false; const from = start.clone();
    missiles.show(from, new THREE.Vector3().subVectors(self.position, from).normalize().add(UP).normalize(), 60, self, 'ship'); const m = missiles.flying.at(-1); if (!m || m.from !== 'ship') return false;
    Object.assign(m, { enemy: true, top: clamp(fly.max * 1.2, 130, 300), bend: SETTINGS.ship.bend, last: 10, hit: () => hurt(who === 'boss' ? 20 : 30, source, who) }); sound.play('missile', { place: from, loud: 1.2 }); return true;
  }
  // While I jam, a missile that follows me loses its way.
  function confuse() {
    if (jammed > 0) for (const m of missiles.flying) if (m.enemy && m.target === self) { m.target = null; m.dizzy = new THREE.Vector3(between(-1, 1), between(-0.4, 0.4), between(-1, 1)).normalize(); }
  }

  // ---------- News for the friends ----------
  const short = (n) => Math.round(n * 10) / 10;
  function news() {
    if (!team()) return null;
    const say = {}, row = (h, state) => [h.n, short(h.position.x), short(h.position.y), short(h.position.z), Math.round(h.velocity.x), Math.round(h.velocity.y), Math.round(h.velocity.z), state];
    if (on()) say.z = [...mine.filter((h) => !h.leaving).map((h) => row(h, h.fire ? 1 : 0)), ...dying.map(({ h }) => row(h, 2))].slice(0, 6);
    if (room().host === room().id && orders.size) say.zg = [...orders].slice(0, 12).map(([id, o]) => [id, o.n, o.id, o.missile ? 1 : 0]);
    if (claims.size) say.zk = [...claims.keys()].slice(0, 6);
    return say;
  }
  function heard(d, mate) {
    if (!team()) return;
    mate.wanted = Array.isArray(d.z);
    const there = new Set();
    for (const one of (mate.wanted ? d.z : []).slice(0, 6)) {
      if (!Array.isArray(one) || one.length !== 8 || !one.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)) continue;
      const [n, x, y, z, u, v, w, state] = one, name = `${mate.id}:${n}`; there.add(name);
      let h = theirs.get(name);
      if (state === 2) { if (h) { out(h); theirs.delete(name); explosion.burst(h.position, push.copy(h.velocity).multiplyScalar(0.5), true); } dead.set(name, clock + 3); continue; }
      if (dead.has(name)) continue;
      if (!h) { theirs.set(name, h = hunter(mate.id, n, spot.set(x, y, z))); h.news = vector(); h.mate = mate; }
      h.news.set(x, y, z); h.velocity.set(u, v, w); h.age = 0; h.fire = state === 1;
      if (h.velocity.lengthSq() > 1) h.way.copy(h.velocity).normalize();
    }
    for (const [name, h] of theirs) if (h.owner === mate.id && !there.has(name)) { out(h); theirs.delete(name); }
    if (mate.id === room().host && Array.isArray(d.zg)) for (const one of d.zg.slice(0, 12)) {
      if (!Array.isArray(one) || !Number.isInteger(one[0]) || !Number.isInteger(one[1]) || typeof one[2] !== 'string') continue;
      const [id, n, who, missile] = one, old = orders.get(id);
      if (old && old.n === n) old.until = clock + 3; else orders.set(id, { n, id: who, missile: missile === 1, until: clock + 3, done: false });
    }
    // A friend shot down one of mine.
    if (Array.isArray(d.zk)) for (const name of d.zk.slice(0, 6)) {
      const h = mine.find((one) => name === `${room().id}:${one.n}`);
      if (h) { h.killed = true; out(h); mine = mine.filter((one) => one !== h); dying.push({ h, until: clock + 0.8 }); explosion.burst(h.position, push.copy(h.velocity).multiplyScalar(0.5), true); }
    }
  }
  function follow(dt) {
    for (const [name, h] of theirs) {
      if ((h.age += dt) > 1.5 || !mates() || !mates().list.includes(h.mate)) { out(h); theirs.delete(name); continue; }
      h.news.addScaledVector(h.velocity, dt); h.before.copy(h.position);
      if (h.news.distanceTo(h.position) > 150) { h.position.copy(h.news); h.before.copy(h.news); } else h.position.addScaledVector(h.velocity, dt).lerp(h.news, 1 - Math.exp(-6 * dt));
      h.shown = clamp(h.shown + dt, 0, 1); look(h, dt, 0);
      if (h.fire && !h.mate.crashed && (h.gap -= dt) <= 0) { h.gap = SETTINGS.hunters.gap; bullet(nose(h), h.mate, 'hunter', pushed(h), 0.012, h); if (Math.random() < 0.5) sound.play('shot', { place: h.position, rate: 0.65 }); }
      if (!drones.list.includes(h)) drones.list.push(h);
    }
    for (const list of [claims, dead]) for (const [name, until] of list) if (clock > until) list.delete(name);
    dying = dying.filter((one) => clock < one.until);
  }

  // ---------- Every frame, after my plane and the boats moved, before my own weapons ----------
  function update(dt) {
    clock += dt;
    if (dt > 0 && !fresh) velocity.subVectors(plane.position, was).divideScalar(dt);
    if (fresh || velocity.length() > 900 || flight.crashed) { velocity.set(0, 0, 0); if (fresh) was.copy(plane.position); }
    if (fresh) felt.set(0, 0, 0); fresh = false;
    felt.lerp(velocity, 1 - Math.exp(-SETTINGS.knows * dt));
    if (on()) {
      if (landing.grounded) {
        if (!stood) { stood = true; heat = Math.max(0, heat - 1); quiet = Math.max(quiet, mode === 'hard' ? SETTINGS.hard.first : SETTINGS.again); }
      } else if (!flight.crashed) {
        if (plane.position.y > 90) stood = false;
        if (quiet > 0) quiet -= dt; else heat += dt / (mode === 'hard' ? SETTINGS.hard.star : SETTINGS.star);
      }
      if (landing.parked && health < SETTINGS.health) { health = Math.min(SETTINGS.health, health + SETTINGS.repair * dt); if (health === SETTINGS.health && !healed) { healed = true; landing.say(TEXT.repaired, 2); } }
      if (health < 40 && !flight.crashed && (smoke -= dt) <= 0) { smoke = 0.07; explosion.puff(plane.position, push.copy(velocity).multiplyScalar(0.3), 0.12, 1.1, 0.55); }
      hunt(dt);
    } else if (mine.length) { for (const h of mine) out(h); mine = []; }
    if (on() || team()) sea(dt); else guns.clear();
    confuse(); follow(dt); moveShots(dt); was.copy(plane.position); draw();
    const stars = on() ? star() : 0;
    if (stars > starWas && stars > 1) { sound.play('horn', { onScreen: true, loud: 0.6 }); box.classList.remove('more'); void box.offsetWidth; box.classList.add('more'); }
    starWas = stars;
  }

  // ---------- What they shoot looks like ----------
  const { cards, show: put, time } = missiles.drawing;
  const light = cards(MOST, {
    shape: 'float wide = max(vSeed > 1.0 ? 0.55 : 0.24, vFar * (vSeed > 1.0 ? 0.006 : 0.0048));',
    color: 'float cover = smoothstep(1.0, 0.35, r); vec3 color = mix(vec3(4.5, 0.12, 0.03), vec3(8.0, 3.2, 1.6), smoothstep(0.6, 0.05, r)); if (vSeed > 1.0) color = mix(vec3(3.5, 1.4, 0.15), vec3(8.0, 6.0, 3.0), smoothstep(0.6, 0.05, r));'
  }, THREE.OneMinusSrcAlphaFactor);
  put(light.mesh, 1005);
  const GLOWS = 24, glow = cards(GLOWS, {
    shape: 'float wide = max(1.1, vFar * 0.012) * (0.75 + 0.5 * fract(vSeed * 7.0 + time * 23.0));',
    color: 'float cover = pow(1.0 - r, 1.7); vec3 color = mix(vec3(7.0, 0.5, 0.1), vec3(14.0, 8.0, 5.0), smoothstep(0.6, 0.0, r));'
  }, THREE.OneFactor);
  put(glow.mesh, 1005); let lit = true;
  function draw() {
    const any = shots.length + shells.length > 0 || guns.size > 0 || mine.length > 0 || theirs.size > 0;
    if (!any && !lit) return;
    lit = any; light.mesh.visible = glow.mesh.visible = any;
    const { center, along, info } = light.data, all = shots.concat(shells);
    for (let i = 0; i < MOST; i++) {
      const b = all[i];
      if (b) { b.position.toArray(center.array, i * 3); spot.copy(b.way).multiplyScalar(i < shots.length ? 9 : 1.5).toArray(along.array, i * 3); }
      info.array.set([b ? time.value : -1e6, i < shots.length && !b.friend ? 0.5 : 1.5], i * 2);
    }
    let n = 0; const G = glow.data;
    const one = (place) => { if (n >= GLOWS) return; place.toArray(G.center.array, n * 3); G.along.array.fill(0, n * 3, n * 3 + 3); G.info.array.set([time.value, Math.random()], n++ * 2); };
    for (const h of mine) if (h.flash > 0 || h.burst > 0) one(nose(h));
    for (const h of theirs.values()) if (h.fire) one(nose(h));
    for (const g of guns.values()) if (g.flash > 0 || g.burst > 0) one(g.place);
    for (; n < GLOWS; n++) G.info.array[n * 2] = -1e6;
    light.touch(); glow.touch();
  }

  // ---------- On the screen ----------
  const make = (id, html = '') => { const e = document.createElement('div'); e.id = id; e.dir = language.dir; e.hidden = true; e.innerHTML = html; document.getElementById('turbo').after(e); return e; };
  const box = make('life', `<section><span>${tr`חיים`}</span><b></b></section><div><i></i></div>`), red = make('sting'), warning = make('alarm'), arrows = [0, 1, 2, 3].map(() => { const e = document.createElement('div'); e.className = 'shooter'; e.hidden = true; box.after(e); return e; });
  const bar = box.querySelector('i'), sky = box.querySelector('b'); let written = -1; warning.setAttribute('role', 'alert'); red.hidden = false;
  function show() {
    const active = on(), stars = active ? star() : 0;
    if (box.hidden === active) box.hidden = !active;
    if (stars !== written) { written = stars; sky.innerHTML = '★'.repeat(stars) + `<s>${'★'.repeat(5 - stars)}</s>`; box.title = tr`סכנה ${stars} מתוך 5`; }
    bar.style.transform = `scaleX(${(Math.max(0, health) / SETTINGS.health).toFixed(3)})`; box.dataset.state = health <= 30 ? 'low' : 'ok';
    red.style.opacity = active ? Math.max(0, 0.5 * (1 - (clock - hurtAt) / 0.6)) : 0;
    const chased = active && !flight.crashed && missiles.flying.some((m) => m.enemy && m.target === self && !m.gone);
    if (warning.hidden === chased) warning.hidden = !chased;
    if (chased) { const words = parts.gunship().flaring() && !parts.gunship().cool ? TEXT.flares : !parts.arsenal().cool ? TEXT.jam : parts.gunship().flaring() ? TEXT.flares : TEXT.missile; if (warning.textContent !== words) warning.textContent = words; if (clock > beep) { beep = clock + 0.45; sound.play('warn', { onScreen: true, loud: 0.8 }); } }
  }
  // Red arrows around the middle, towards those who shoot. After the camera was placed.
  function mark() {
    show();
    for (let i = from.length - 1; i >= 0; i--) if (from[i].until < clock || from[i].place.gone) from.splice(i, 1);
    arrows.forEach((arrow, i) => {
      const one = !flight.crashed && on() ? from[i] : null; if (arrow.hidden === !!one) arrow.hidden = !one;
      if (!one) return;
      at.copy(one.place.position).applyMatrix4(camera.matrixWorldInverse);
      const a = at.z > -1 && Math.hypot(at.x, at.y) < 1 ? Math.PI : Math.atan2(at.x, at.y * 0.8 + (at.z > 0 ? -Math.abs(at.z) * 0.6 : 0)), r = Math.min(innerWidth, innerHeight) * 0.3;
      arrow.style.transform = `translate(${(innerWidth / 2 + Math.sin(a) * r).toFixed(1)}px, ${(innerHeight * 0.45 - Math.cos(a) * r).toFixed(1)}px) rotate(${a.toFixed(3)}rad)`; arrow.style.opacity = Math.min(1, (one.until - clock) * 1.4).toFixed(2);
    });
  }
  // The choice in the window of Escape.
  function choose(one = MODES[(MODES.indexOf(mode) + 1) % MODES.length]) {
    if (!MODES.includes(one)) return mode;
    mode = one; try { localStorage.setItem(PLACE, mode); } catch { /* play without saving */ }
    const old = health; reset(); if (old > 0) health = old; mark();
    return mode;
  }

  return {
    SETTINGS, TEXT, self, reset, clear, expose, blind, boom, ace, hold, spray, send, get jammed() { return jammed; }, get camo() { return camo; }, set camo(n) { camo = n; }, get unseen() { return unseen(); }, update, mark, shot, news, heard, choose, hurt, tracer, get words() { return TEXT.mode[mode]; }, get mode() { return mode; }, get on() { return on(); },
    get health() { return health; }, set health(n) { health = n; }, get heat() { return heat; }, set heat(n) { heat = n; }, get quiet() { return quiet; }, set quiet(n) { quiet = n; }, get star() { return star(); }, get safe() { return safe(); },
    get hunters() { return mine; }, get others() { return [...theirs.values()]; }, get shots() { return shots; }, get shells() { return shells; }, get guns() { return guns; }
  };
};
