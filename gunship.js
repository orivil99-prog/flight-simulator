// The weapons of the attack helicopter: a heavy gun under the nose that turns to the target by itself (Q),
// salvos of rockets (C) and flares that lead missiles away (X without a direction). Friends see all of it:
// how the gun points, and how many flares and salvos there were, travel with the place of the plane (see mates.js).
window.createGunship = function createGunship(parts) {
  'use strict';
  const { plane, flight, landing, missiles, gun, aim, drones, reds, foes, explosion, sound, duel, mates, camera, hangar } = parts;   // duel, mates: functions, null in the solo game

  // ---------- All settings ----------
  const SETTINGS = {
    // The gun: how fast it turns (radians a second), how far it looks for targets, and how exact it must point (degrees).
    turret: { speed: 3.6, range: 1250, exact: 2.5, spread: 0.22 },
    // Rockets: seconds between two rockets, how wide they spread, and how near the nose a target must be to aim at it (degrees).
    rockets: { gap: 0.08, spread: 0.75, help: 16, range: 1200, speed: 400, drone: 5 },
    // Flares: how many, how long they burn, how long they fool a missile that is on its way, seconds.
    flares: { count: 12, burn: 3.4, fool: 2.2, near: 1600, bought: [0, 30, 24, 18, 12] }   // bought: seconds between two, for the other planes at every level of the shop
  };
  const TEXT = {
    only: tr`הרקטות הן רק במסוק התקיפה`, empty: tr`הרקטות נגמרו. נוחתים בשדה התעופה כדי למלא`, wait: tr`הרקטות נטענות`,
    flares: tr`נורים!`, cooling: (s) => tr`הנורים מוכנים בעוד ${s} שניות`
  };
  const { degToRad, radToDeg, clamp } = THREE.MathUtils, MOST = 72;
  const vector = () => new THREE.Vector3(), quaternion = () => new THREE.Quaternion();
  const nose = vector(), spot = vector(), way = vector(), at = vector(), push = vector(), muzzle = vector(), turned = quaternion();

  const mine = { yaw: 0, pitch: 0, target: null, exact: false, lead: vector(), look: 0 };
  let id = '', stock = 0, reload = 0, ready = 1, filling = 0, cool = 0, flares = 0, salvos = 0, side = 1, told = '';
  const going = [];                                                // salvos on their way out: mine and those of friends
  const lights = [];                                               // burning flares
  const fooling = new Map();                                       // whose missiles are led away now: the target -> until when
  let clock = 0;
  let level = 0;                                                   // of the flares in the shop; the attack helicopter has them from the start
  const flaring = () => (spec().flares ? spec().flares - level : SETTINGS.flares.bought[level]);   // seconds between two, 0 = no flares
  const spec = () => hangar.spec, armed = () => !!spec().rockets;

  function fill() { const { rockets } = spec(); stock = rockets ? rockets.salvos : 0; reload = cool = filling = 0; mine.yaw = mine.pitch = 0; mine.target = null; }
  function reset() { fill(); going.length = lights.length = 0; fooling.clear(); draw(); }

  // ---------- Where a target will be when a shot gets there ----------
  function lead(from, target, speed, out) {
    let wait = 0;
    for (let i = 0; i < 3; i++) { out.copy(target.position).addScaledVector(target.velocity, wait); if (target.bend) out.addScaledVector(target.bend, wait * wait / 2); wait = out.distanceTo(from) / speed; }
    return out;
  }
  const targets = () => [...drones.list, ...reds.aims, ...foes.list];

  // ---------- The gun ----------
  // yaw, pitch: how the gun points, seen from the helicopter. The model turns the same way (see models.js).
  const along = (yaw, pitch, out) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  function mouth(cannon, { yaw, pitch }, position, rotation, out) {
    return along(yaw, pitch, out).multiplyScalar(cannon.barrel).add(spot.set(...cannon.at)).applyQuaternion(rotation).add(position);
  }
  // The angles towards a place, or null when the gun cannot turn so far.
  const angles = { yaw: 0, pitch: 0 };
  function towards(cannon, place) {
    turned.copy(plane.quaternion).invert();
    at.set(...cannon.at).applyQuaternion(plane.quaternion).add(plane.position);
    way.subVectors(place, at).applyQuaternion(turned).normalize();
    angles.yaw = Math.atan2(-way.x, -way.z); angles.pitch = Math.asin(clamp(way.y, -1, 1));
    const a = radToDeg(angles.yaw), b = radToDeg(angles.pitch);
    return Math.abs(a) <= cannon.wide && b <= cannon.up && b >= -cannon.down ? angles : null;
  }
  function choose(cannon) {
    const found = [];
    for (const one of targets()) {
      const far = one.position.distanceTo(plane.position);
      if (far > SETTINGS.turret.range || !towards(cannon, one.position)) continue;
      // Near the nose comes first, then what is close. It stays with its target, and prefers the locked one.
      found.push([radToDeg(way.angleTo(spot.set(0, 0, -1))) + far / 45 - (one === mine.target ? 9 : 0) - (one === aim.locked ? 60 : 0), one]);
    }
    found.sort((a, b) => a[0] - b[0]);
    for (const [, one] of found.slice(0, 5)) if (aim.free(one.position)) return one;
    return null;
  }
  function turn(dt, cannon) {
    const working = !flight.crashed && !landing.grounded;
    if (!working) mine.target = null;
    else if ((mine.look -= dt) <= 0) { mine.look = 0.15; mine.target = choose(cannon); }
    let wish = null;
    if (mine.target) { at.set(...cannon.at).applyQuaternion(plane.quaternion).add(plane.position); wish = towards(cannon, lead(muzzle.copy(at), mine.target, gun.SETTINGS.speed + flight.speed, mine.lead)); }
    const yaw = wish ? wish.yaw : 0, pitch = wish ? wish.pitch : 0, most = SETTINGS.turret.speed * dt;
    mine.yaw += clamp(yaw - mine.yaw, -most, most); mine.pitch += clamp(pitch - mine.pitch, -most, most);
    mine.exact = !!wish && Math.hypot(yaw - mine.yaw, pitch - mine.pitch) < degToRad(SETTINGS.turret.exact);
  }
  // What the machine gun asks (see gun.js): where the bullet leaves, and which way it goes.
  const turret = {
    mouth: (out) => mouth(spec().cannon, mine, plane.position, plane.quaternion, out),
    way(from, out) {
      if (mine.exact) out.subVectors(mine.lead, from).normalize(); else along(mine.yaw, mine.pitch, out).applyQuaternion(plane.quaternion);
      const s = degToRad(SETTINGS.turret.spread);
      return out.set(out.x + (Math.random() - 0.5) * 2 * s, out.y + (Math.random() - 0.5) * 2 * s, out.z + (Math.random() - 0.5) * 2 * s).normalize();
    }
  };
  // The same for a friend: his angles came with his news.
  function friend(mate, from, out) {
    const { cannon } = PLANES[mate.look.type], extra = mate.extra || [0, 0];
    mouth(cannon, { yaw: extra[0], pitch: extra[1] }, mate.position, mate.quaternion, from);
    return along(extra[0], extra[1], out).applyQuaternion(mate.quaternion);
  }

  // ---------- Rockets ----------
  function press() {
    if (flight.crashed) return;
    const { rockets } = spec();
    if (!rockets) { landing.say(TEXT.only, 2); return; }
    if (landing.grounded) { landing.say(landing.TEXT.noFire); return; }
    if (!stock || reload > 0) { sound.play('click'); landing.say(stock ? TEXT.wait : TEXT.empty, stock ? 1.2 : 4); return; }
    stock--; reload = rockets.reload; salvos++;
    going.push({ left: rockets.count, wait: 0, me: true });
    if (mates()) mates().say(false);
  }
  // One rocket out of the pods of a helicopter.
  function rocket(owner, quick, type, me) {
    const { rockets } = PLANES[type], { help, range, speed, spread } = SETTINGS.rockets;
    side = -side;
    const from = new THREE.Vector3(side * rockets.at[0], rockets.at[1] + (Math.random() - 0.5) * 0.3, rockets.at[2]).applyQuaternion(owner.quaternion).add(owner.position);
    nose.set(0, 0, -1).applyQuaternion(owner.quaternion);
    const go = nose.clone(); let best = help, found = null;
    for (const one of targets()) {
      if (one === owner || one.position.distanceTo(from) > range) continue;
      const off = radToDeg(way.subVectors(one.position, from).angleTo(nose));
      if (off < best) { best = off; found = one; }
    }
    // People on the beach: every rocket goes to another one of the group.
    const group = reds.people.filter((p) => p.chest === found || (p.state === 'run' && !p.leaving)).map((p) => p.chest);
    if (group.includes(found)) { const near = group.filter((one) => one.position.distanceTo(found.position) < 45); found = near[Math.floor(Math.random() * near.length)]; }
    if (found) go.subVectors(lead(from, found, speed, at), from).normalize();
    const s = degToRad(spread), any = () => (Math.random() + Math.random() - 1) * s;
    go.set(go.x + any(), go.y + any() * 0.6, go.z + any()).normalize();
    missiles.rocket(from, go, quick, { show: !me, power: rockets.power, reach: rockets.reach });
    sound.play('rocket', { place: me ? null : owner.position, rate: 0.9 + Math.random() * 0.25, loud: me ? 1 : 1.2 });
  }
  function launch(dt) {
    for (const one of going) {
      const lost = one.me ? flight.crashed || !armed() : one.mate.crashed || one.mate.lost || !one.mate.look || !PLANES[one.mate.look.type].rockets;
      if (lost) { one.left = 0; continue; }
      one.wait -= dt;
      while (one.left > 0 && one.wait <= 0) {
        one.wait += SETTINGS.rockets.gap; one.left--;
        if (one.me) rocket(plane, flight.speed, hangar.id, true); else rocket(one.mate, one.mate.velocity.length(), one.mate.look.type, false);
      }
    }
    for (let i = going.length - 1; i >= 0; i--) if (going[i].left <= 0) going.splice(i, 1);
  }

  // ---------- Flares ----------
  const glow = missiles.drawing.cards(MOST, {
    shape: 'float wide = max(0.55, vFar * 0.0062) * (0.8 + 0.35 * sin(time * 70.0 + vSeed * 40.0));',
    color: 'float cover = pow(1.0 - r, 1.7); vec3 color = mix(vec3(7.0, 2.2, 0.5), vec3(16.0, 13.0, 9.0), smoothstep(0.65, 0.05, r));'
  }, THREE.OneFactor);
  missiles.drawing.show(glow.mesh, 1005); glow.mesh.visible = false;
  // Returns false when they are not ready. The helicopter asks (see heli.js).
  function flare() {
    const own = flaring();
    if (!own || flight.crashed || landing.grounded) return false;
    if (cool > 0) { sound.play('click'); landing.say(TEXT.cooling(Math.ceil(cool)), 1.5); return false; }
    cool = own; flares++;
    drop(plane, push.set(0, 0, -flight.speed).applyQuaternion(plane.quaternion), duel() && duel().on ? duel().self : parts.threat().self);
    sound.play('flare'); landing.say(TEXT.flares, 1.2);
    if (mates()) mates().say(false);
    return true;
  }
  function drop(owner, velocity, target) {
    const { count, fool } = SETTINGS.flares;
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 2), out = new THREE.Vector3((i % 2 * 2 - 1) * (10 + row * 3.5), 5 - row * 1.2, 4 + row * 2).applyQuaternion(owner.quaternion);
      if (lights.length < MOST) lights.push({ position: owner.position.clone().addScaledVector(out, 0.12), velocity: out.addScaledVector(velocity, 0.72), decoy: true, age: -row * 0.09, seed: Math.random(), puff: 0, gone: false, owner: target });
    }
    fooling.set(target, clock + fool);
  }
  function burn(dt) {
    for (const [target, until] of fooling) {
      if (clock > until) { fooling.delete(target); continue; }
      const own = lights.filter((one) => one.owner === target && !one.gone && one.age >= 0);
      if (own.length) for (const m of missiles.flying) if (m.target === target && m.position.distanceTo(target.position) < SETTINGS.flares.near) { m.target = own[Math.floor(Math.random() * own.length)]; m.fooled = true; }
    }
    for (const one of lights) {
      if ((one.age += dt) < 0) { one.position.addScaledVector(one.velocity, dt); continue; }
      one.velocity.multiplyScalar(Math.exp(-0.9 * dt)); one.velocity.y -= 7 * dt;
      one.position.addScaledVector(one.velocity, dt);
      if (one.age > SETTINGS.flares.burn || one.position.y < 0.5) { one.gone = true; continue; }
      if ((one.puff -= dt) <= 0) { one.puff = 0.13; explosion.puff(one.position, push.copy(one.velocity).multiplyScalar(0.15), 0.85, 0.42, 0.75); }
    }
    for (let i = lights.length - 1; i >= 0; i--) if (lights[i].gone) lights.splice(i, 1);
    if (!lights.length && !glow.mesh.visible) return;
    glow.mesh.visible = lights.length > 0;
    const { time } = missiles.drawing, { center, along: line, info } = glow.data;
    for (let i = 0; i < MOST; i++) {
      const one = lights[i], on = one && one.age >= 0;
      if (on) { one.position.toArray(center.array, i * 3); way.copy(one.velocity).multiplyScalar(0.02).toArray(line.array, i * 3); }
      info.array.set([on ? time.value : -1e6, one ? one.seed : 0], i * 2);
    }
    glow.touch();
  }

  // ---------- Friends ----------
  const news = () => (spec().cannon || flaring() ? { j: [Math.round(mine.yaw * 100) / 100, Math.round(mine.pitch * 100) / 100, flares, salvos] } : null);
  function friends(dt) {
    if (!mates()) return;
    for (const mate of mates().list) {
      if (!mate.look || !mate.extra) continue;
      const [yaw, pitch, lit, shot] = mate.extra, { model, type } = mate.look, old = mate.counted;
      if (PLANES[type].cannon) {
      const pose = mate.barrel ||= { yaw: 0, pitch: 0 }, soft = 1 - Math.exp(-12 * dt);
      pose.yaw += (yaw - pose.yaw) * soft; pose.pitch += (pitch - pose.pitch) * soft;
      if (model.turret) model.turret(pose.yaw, pose.pitch);
      }
      mate.counted = [lit, shot];                                   // the first news is only the start of the count
      if (!old || mate.crashed || mate.lost) continue;
      if (lit > old[0]) { drop(mate, mate.velocity, mate); sound.play('flare', { place: mate.position }); }
      if (shot > old[1] && PLANES[type].rockets) going.push({ left: PLANES[type].rockets.count, wait: 0, mate });
    }
  }

  // ---------- Every frame, before the gun ----------
  function update(dt) {
    clock += dt;
    if (id !== hangar.id) { id = hangar.id; fill(); }
    const { cannon, rockets } = spec(); cool = Math.max(0, cool - dt);
    if (cannon) {
      turn(dt, cannon);
      const { turret: pose } = hangar.current; if (pose) pose(mine.yaw, mine.pitch);
      reload = Math.max(0, reload - dt);
      if (landing.parked && stock < rockets.salvos && (filling += dt / rockets.fill) >= 1) { filling = 0; stock++; }
    }
    friends(dt); launch(dt); burn(dt); draw();
  }

  function refill() { const { rockets } = spec(); if (rockets) { stock = rockets.salvos; cool = 0; } }   // from a crate (see supply.js)

  // ---------- On the screen ----------
  const box = document.createElement('div'); box.id = 'pods'; box.dir = language.dir; box.hidden = true;
  box.innerHTML = `<section><span>${tr`רקטות`} <b>C</b></span><b></b></section><div><i></i></div><section><span>${tr`נורים`} <b>X</b></span><b></b></section><div><i></i></div>`;
  const sight = document.createElement('div'); sight.id = 'sight'; sight.hidden = true;
  document.getElementById('missiles').after(box, sight);
  const [count, state] = box.querySelectorAll('section > b'), [bar, bar2] = box.querySelectorAll('i');
  function draw() {
    const on = armed(); if (box.hidden === on) box.hidden = !on;
    if (!on) return;
    const { rockets } = spec(), own = flaring(), words = `${stock * rockets.count}|${cool > 0 ? Math.ceil(cool) : tr`מוכנים`}`;
    if (words !== told) { told = words; [count.textContent, state.textContent] = words.split('|'); box.dataset.state = stock ? 'ok' : 'none'; }
    bar.style.transform = `scaleX(${(stock ? 1 - reload / rockets.reload : 0).toFixed(3)})`; bar2.style.transform = `scaleX(${(1 - cool / own).toFixed(3)})`;
  }
  // The small sign on what the gun aims at. After the camera was placed.
  function mark() {
    const { target } = mine, on = !!target && !!spec().cannon && !flight.crashed && gun.ammo > 0;
    let seen = false;
    if (on) {
      at.copy(target.position).applyMatrix4(camera.matrixWorldInverse); seen = at.z < -1; at.applyMatrix4(camera.projectionMatrix);
      seen = seen && Math.abs(at.x) < 1 && Math.abs(at.y) < 1;
      if (seen) sight.style.transform = `translate(${((at.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - at.y) / 2 * innerHeight).toFixed(1)}px)`;
    }
    if (sight.hidden === seen) sight.hidden = !seen;
    if (seen) sight.classList.toggle('exact', mine.exact);
  }

  return { SETTINGS, TEXT, flaring, get level() { return level; }, set level(n) { level = n; }, turret, friend, reset, refill, press, flare, update, mark, news, mine, lights, get stock() { return stock; }, get cool() { return cool; }, get reload() { return reload; }, get counts() { return [flares, salvos]; } };
};
