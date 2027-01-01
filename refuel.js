// Fuel in the air. A big friendly plane circles above the sea, with a hose under each wing. Whoever comes from behind
// to the end of a hose is connected and filled. The game helps to hold the place; a hard turn lets go.
// In the enemy land it comes only when somebody calls it, stays above the sea for two minutes and flies away again.
// With friends the host of the room moves the big plane and tells where it is (a few numbers in the usual news, see mates.js).
window.createRefuel = function createRefuel(parts) {
  'use strict';
  const { scene, materials, clouds, speed: motion, hangar, plane, flight, fly, before, landing, copter, views, camera, sound, turbo, crash } = parts;
  const { damp, clamp, smoothstep } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at);

  // ---------- All settings ----------
  const SETTINGS = {
    middle: [-7800, 800, -900], radius: 2600,   // the circle above the open sea, metres: never closer than 5 km to the beach
    cruise: 92,                    // m/s when nobody is near
    pace: 0.58, slowest: 40, change: 5,  // it flies at this part of the best speed of whoever comes; m/s; m/s2
    care: 3000,                    // metres: it slows down for planes that are this close
    fill: 12,                      // seconds for an empty tank
    remind: 0.3,                   // a message when the fuel is lower than this
    enough: 0.95,                  // with more than this there is nothing to fill
    ring: 1500, help: 420,         // metres: from here the circle is shown, from here the game helps
    near: 60,                      // metres: yellow
    touch: 7, quick: 14,           // metres and m/s: green, the hose connects
    letGo: 0.7,                    // seconds of steering that disconnect
    rest: 3,                       // seconds without help after that
    // In the enemy land. seconds: until it is here, how long it stays, how long before the end it warns, from the end until the next call, and how much longer it waits for whoever drinks.
    call: { middle: [-4600, 700, -600], radius: 2200, come: 40, stay: 120, warn: 20, again: 120, wait: 30, gone: 90, turn: 0.06, climb: 5 },
    sharp: 450                     // metres: closer than this it is drawn sharp like my plane
  };
  const TEXT = {
    name: tr`מטוס תדלוק`,
    low: (far, where) => tr`הדלק יורד. מטוס התדלוק במרחק ${far} ק"מ, ${where}`,
    where: { front: tr`ישר לפנים`, right: tr`מימין`, left: tr`משמאל`, back: tr`מאחור` },
    first: tr`מתקרבים אל העיגול. כשעוזבים את המקשים, המשחק עוזר`, joined: tr`הצינור התחבר!`,
    filling: (part) => tr`מתדלק באוויר ${part}. פנייה חזקה מנתקת`, full: tr`המכל מלא! ממשיכים לטוס`, off: (part) => tr`הצינור התנתק. יש לך ${part} דלק`,
    call: { coming: (n) => tr`מטוס התדלוק בדרך! יגיע מעל הים בעוד ${n} שניות`, here: tr`מטוס התדלוק הגיע! הוא מעל הים לשתי דקות`, warn: tr`מטוס התדלוק עוזב בעוד 20 שניות`, left: tr`מטוס התדלוק עזב. אפשר לקרוא לו שוב בעוד 2 דקות`,
      again: (time) => tr`אפשר לקרוא למטוס התדלוק שוב בעוד ${time}`, need: tr`הדלק יורד. H קורא למטוס תדלוק`, asked: tr`קוראים למטוס התדלוק...`,
      row: tr`תדלוק (H)`, free: tr`לקרוא`, comes: (time) => tr`מגיע ${time}`, stays: (time) => tr`כאן ${time}`, waits: (time) => tr`שוב ${time}` },
    taken: tr`שני הצינורות תפוסים. מחכים רגע`, hit: tr`התנגשת במטוס התדלוק`
  };
  // Where the hose meets each plane: at the end of a short pipe, away from propellers and rotors. [x, y, z], and where the pipe starts.
  const PIPE = {
    jet: [[0.55, 0.75, -5.6], [0.5, 0.35, -3.2]], biplane: [[1.75, 1.15, -4.6], [1.75, 1.15, -1.5]], stunt: [[1.5, 0.35, -4.2], [1.5, 0.05, -0.9]],
    airliner: [[0, 2.5, -15.4], [0, 1.5, -12.2]], fighter: [[0.75, 0.85, -8.2], [0.7, 0.4, -5]], stealth: [[0, 1.3, -6.4], [0, 0.8, -3.6]],
    heli: [[0.75, -0.75, -7.3], [0.7, -0.7, -2.4]], gunship: [[0.75, -0.6, -7.8], [0.4, -0.5, -2.8]], owl: [[0.75, -0.6, -7.8], [0.4, -0.5, -2.8]], storm: [[0.42, -0.72, -8], [0.42, -0.72, -6.3]], tanker: [[0, 1.5, -8.6], [0, 0.7, -5.6]], unicorn: [[0, 2.35, -5.25], [0, 2.3, -5]],
    dart: [[0.6, 0.75, -6.4], [0.36, 0.34, -3.5]], tusk: [[0.75, 1, -7.9], [0.45, 0.6, -5]], swing: [[0.75, 0.95, -9.4], [0.46, 0.56, -6]], ghost: [[0.7, 0.95, -8.3], [0.6, 0.45, -5.5]], phoenix: [[0.7, 0.9, -8.3], [0.42, 0.5, -5.3]], falcon: [[0.7, 0.9, -8.7], [0.42, 0.5, -5.7]]
  };
  const pipe = (type) => PIPE[type] || PIPE.jet;

  // ---------- The big plane ----------
  const POD = [vector(-18, -0.75, 9.6), vector(18, -0.75, 9.6)], REST = [vector(-18, -7.2, 42), vector(18, -7.2, 42)];   // where a hose starts, and where its end waits
  const group = new THREE.Group(), model = hangar.model3d('station'); hangar.melt(model); group.add(model.group); scene.add(group);
  const swaps = [], outside = new Map(), solid = (color, roughness = 0.6, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05, ...more });
  // The hoses and the baskets.
  const ROUND = 7, STEPS = 26, rubber = solid(0x20262b, 0.7), cloth = solid(0xff8a1f, 0.7, { side: THREE.DoubleSide }), white = solid(0xf4f6f7, 0.5, { side: THREE.DoubleSide }), iron = solid(0x9aa4ab, 0.3);
  const lines = POD.map(() => {
    const shape = new THREE.BufferGeometry(), index = [];
    for (let i = 0; i < STEPS; i++) for (let k = 0; k < ROUND; k++) { const a = i * ROUND + k, b = i * ROUND + (k + 1) % ROUND; index.push(a, a + ROUND, b, b, a + ROUND, b + ROUND); }
    for (const name of ['position', 'normal']) shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array((STEPS + 1) * ROUND * 3), 3).setUsage(THREE.DynamicDrawUsage));
    shape.setIndex(index);
    const hose = new THREE.Mesh(shape, rubber), basket = new THREE.Group(); hose.frustumCulled = false;
    const put = (geometry, material, z = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.z = z; basket.add(mesh); };
    const cone = (points) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), 24).rotateX(Math.PI / 2);
    put(cone([[0.16, -1.5], [0.24, -1.2], [0.26, -0.6], [0.2, -0.5]]), iron);              // the open side looks back, at whoever comes (+z)
    put(cone([[0.24, -0.7], [0.55, -0.15], [0.86, 0.35]]), cloth); put(cone([[0.84, 0.32], [0.98, 0.5], [0.95, 0.75], [0.85, 0.72], [0.84, 0.32]]), white);
    group.add(hose, basket);
    return { hose, basket, at: vector(), sway: Math.random() * 9 };
  });
  // The same plane twice: far away it is a part of the view (haze, motion blur), close it is drawn like my own plane.
  group.traverse((part) => {
    if (!part.isMesh) return;
    if (!outside.has(part.material)) outside.set(part.material, materials.extend(part.material.clone(), 'mate', { vertex: '', color: '', rough: '' }));
    swaps.push({ part, near: part.material, far: outside.get(part.material) });
  });
  clouds.wrapPlane(group); motion.wrap(group);
  // Lights: red ones that blink, white flashes at the ends of the wings.
  const lamp = (color, x, y, z, on, every, shift = 0) => {
    const make = () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }), near = make(), far = make(); motion.hideBehindWorld(near);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), far); mesh.position.set(x, y, z); group.add(mesh); swaps.push({ part: mesh, near, far, lamp: true });
    return { mesh, on, every, shift };
  };
  const lamps = [lamp(0xff2418, 0, 2.75, -3, 0.16, 1.1), lamp(0xff2418, 0, -2.75, 1, 0.16, 1.1, 0.55), lamp(0xffffff, -22.9, 0.45, 9.8, 0.07, 1.4), lamp(0xffffff, 22.9, 0.45, 9.8, 0.07, 1.4), lamp(0xffffff, 0, 9.8, 20.4, 0.07, 1.4, 0.2),
    lamp(0xff3020, -22.6, 0.4, 9, 9, 1), lamp(0x20ff60, 22.6, 0.4, 9, 9, 1)];
  let sharp = null;
  function look(near) {
    if (sharp === near) return;
    sharp = near;
    for (const one of swaps) { one.part.material = near ? one.near : one.far; one.part.layers.set(near ? 2 : 0); one.part.renderOrder = near ? (one.lamp ? 1003 : 1002) : 0; }
  }
  // The short pipes on the planes that drink: mine, and one for a friend at each hose. They come out when the plane gets close.
  const pipes = [0, 1, 2].map(() => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1, 10).translate(0, 0.5, 0), iron), tip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.35, 12), white);
    for (const one of [rod, tip]) { one.layers.set(2); one.renderOrder = 1002; one.visible = false; scene.add(one); }
    return { rod, tip, out: 0 };
  });
  function stretch(one, who, type, wanted, dt) {
    const { rod, tip } = one;
    one.out = damp(one.out, wanted ? 1 : 0, 4, dt); rod.visible = tip.visible = one.out > 0.03 && !!who;
    if (!rod.visible) return;
    const [to, from] = pipe(type); root.set(...from); end.set(...to).sub(root).multiplyScalar(one.out);
    rod.quaternion.setFromUnitVectors(UP, along.copy(end).normalize()).premultiply(who.quaternion); rod.scale.set(1, end.length(), 1);
    rod.position.copy(root).applyQuaternion(who.quaternion).add(who.position); tip.quaternion.copy(rod.quaternion); tip.position.copy(root.add(end)).applyQuaternion(who.quaternion).add(who.position);
  }

  // ---------- Where it flies ----------
  let angle = 2.2, pace = SETTINGS.cruise, ticked = performance.now(), told = null;       // angle: the place on the circle. told: the last news of the host
  const station = { position: group.position, heading: 0, get speed() { return pace; } };
  const team = () => { const room = parts.room(); return room && room.flying ? room : null; };
  const boss = () => { const room = team(); return !room || room.host === room.id; };
  const best = (type) => { const { max, stall } = PLANES[type]; return clamp(max / 3.6 * SETTINGS.pace, Math.max(SETTINGS.slowest, stall / 3.6 * 1.4), SETTINGS.cruise); };
  const friends = () => (team() ? parts.mates().list.filter((mate) => !mate.crashed && !mate.lost && mate.news && !mate.news.ground && !mate.news.waiting) : []);
  function wanted() {
    let slow = SETTINGS.cruise; if (away && phase !== 2) return slow;
    if (!flight.crashed && !landing.grounded && plane.position.distanceTo(group.position) < SETTINGS.care) slow = Math.min(slow, best(hangar.id));
    for (const mate of friends()) if (mate.look && mate.position.distanceTo(group.position) < SETTINGS.care) slow = Math.min(slow, best(mate.look.type));
    return slow;
  }
  function pose() {
    const { middle: [x, y, z], radius } = ring();
    if (away && (phase === 1 || phase === 3)) { between(x, y, z, radius); return; }
    group.position.set(x + Math.cos(angle) * radius, y, z - Math.sin(angle) * radius);
    const lean = Math.min(0.3, pace * pace / (9.8 * radius)); if (!away) tilt = lean; wish = lean;
    group.rotation.set(0, angle, tilt, 'YXZ'); group.updateMatrixWorld();
    station.heading = -angle;
  }
  // ---------- Called in the enemy land ----------
  // phase: 0 = nobody called, 1 = on its way, 2 = here, 3 = it left. age: seconds in this phase. from: where on the circle it left.
  let away = false, phase = 0, age = 0, from = 0, warned = false, spoken = 0, asked = -1e6, tilt = 0, wish = 0;                // tilt: how much it leans now; wish: how much it should
  const ring = () => (away ? SETTINGS.call : SETTINGS), EAST = -Math.PI / 2, WEST = Math.PI / 2;
  const here = () => !away || phase === 1 || phase === 2 || (phase === 3 && age < SETTINGS.call.gone), opened = () => !away || (phase === 2 && (on || age < SETTINGS.call.stay));
  const clock = (n) => `${Math.floor(Math.max(0, n) / 60)}:${String(Math.ceil(Math.max(0, n)) % 60).padStart(2, '0')}`, left = () => Math.ceil(SETTINGS.call[['', 'come', 'stay', 'again'][phase]] - age);
  function turnTo(n, since = 0) { phase = n; age = since; warned = false; if (n === 1) angle = EAST; if (n === 3) from = angle; }
  // On its way it comes straight from the open sea to the south of the circle. Leaving, it turns west and climbs. Worked out from the age, so everybody sees the same.
  function between(x, y, z, radius) {
    const C = SETTINGS.call, v = SETTINGS.cruise; let roll = 0;
    if (phase === 1) { const rest = Math.max(0, C.come - age); group.position.set(x - v * rest, y + C.climb * rest, z + radius); angle = EAST; }
    else {
      const all = Math.atan2(Math.sin(WEST - from), Math.cos(WEST - from)), s = Math.sign(all) || 1, bend = Math.min(age, Math.abs(all) / C.turn), h = from + s * C.turn * bend, k = v / (s * C.turn), on = v * (age - bend);
      group.position.set(x + Math.cos(from) * radius + k * (Math.cos(h) - Math.cos(from)) - Math.sin(h) * on, y + C.climb * age, z - Math.sin(from) * radius - k * (Math.sin(h) - Math.sin(from)) - Math.cos(h) * on);
      angle = h; if (bend === age) roll = 0.3 * s;
    }
    wish = roll; group.rotation.set(0, angle, tilt, 'YXZ'); group.updateMatrixWorld(); station.heading = -angle;
  }
  function visit(dt) {
    if (!away || !phase) return; const C = SETTINGS.call; age += dt;
    if (phase === 1 && age >= C.come) turnTo(2, age - C.come);
    else if (phase === 2 && boss() && age >= C.stay && (age >= C.stay + C.wait || !(on || friends().some((mate) => mate.hose >= 0)))) turnTo(3);
    else if (phase === 3 && age >= C.again) turnTo(0);
  }
  function tell() {                                                  // what changed, for everybody
    if (phase !== spoken) { spoken = phase; if (phase === 1) { asked = -1e6; landing.say(TEXT.call.coming(left()), 5); } else if (phase === 2 && age < 5) { landing.say(TEXT.call.here, 5); sound.play('lock', { onScreen: true, rate: 0.7 }); } else if (phase === 3 && age < 5) landing.say(TEXT.call.left, 5); }
    if (phase === 2 && !warned && age > SETTINGS.call.stay - SETTINGS.call.warn) { warned = true; if (!on && age < SETTINGS.call.stay) landing.say(TEXT.call.warn, 4); }
  }
  // The key H.
  function call() {
    if (!away || flight.crashed) return false;
    if (phase === 0) { if (boss()) turnTo(1); else { asked = performance.now(); landing.say(TEXT.call.asked, 2); } } else landing.say(phase === 1 ? TEXT.call.coming(left()) : phase === 2 ? TEXT.low((plane.position.distanceTo(group.position) / 1000).toFixed(1), TEXT.where[direction()]).split('. ').at(-1) : TEXT.call.again(clock(left())), 3);
    return true;
  }
  function travel() { const now = !!parts.away(); if (now === away) return; away = now; phase = age = spoken = 0; asked = -1e6; told = null; angle = 2.2; pace = SETTINGS.cruise; drop(); state = ''; side = -1; for (const line of lines) line.ready = false; }
  function move(dt) {
    tilt = damp(tilt, wish, 1, dt); const flying = phase; visit(dt); if (away && (phase !== 2 || flying !== 2)) { pace = SETTINGS.cruise; return; }
    pace += clamp(wanted() - pace, -SETTINGS.change * dt, SETTINGS.change * dt);
    const { radius } = ring(); angle += pace / radius * dt;
    if (told && !boss()) {
      const age = Math.min((performance.now() - told.at) / 1000, 3), gap = Math.atan2(Math.sin(told.angle + told.pace / radius * age - angle), Math.cos(told.angle + told.pace / radius * age - angle));
      if (age < 3) { if (Math.abs(gap) > 0.08) angle += gap; else angle += gap * (1 - Math.exp(-1.6 * dt)); pace = damp(pace, told.pace, 3, dt); }
    }
    angle %= Math.PI * 2;
  }
  // Alone the time of the game counts. With friends it is the real time: nobody can stop the big plane for the others.
  function advance(dt) {
    const now = performance.now(), real = (now - ticked) / 1000; ticked = now;
    if (!team()) { told = null; move(dt); return; }
    for (let rest = Math.min(real, 5); rest > 1e-5; rest -= 0.1) move(Math.min(rest, 0.1));
  }

  // ---------- My place behind the hose ----------
  let side = -1, on = false, held = 0, since = 0, rest = 0, state = '', hinted = false, reminded = false, leaving = 0, far = Infinity, warnedTaken = 0, full = false;
  const goal = vector(), goalWas = vector(), way = vector(), now = vector(), want = vector(), gap = vector(), nose = vector(), turned = new THREE.Quaternion(), flat = new THREE.Euler(0, 0, 0, 'YXZ'), local = vector(), was = vector(), spot = vector();
  const taken = (k) => friends().some((mate) => mate.hose === k);
  const drinks = (k) => friends().some((mate) => mate.hose === k && String(mate.id) < String(parts.room().id));
  // Where the middle of a plane has to be, so that the end of its pipe is in the basket. In the world.
  const seatOf = (k, type, out) => { const [x, y, z] = pipe(type)[0]; return out.copy(REST[k]).sub(spot.set(x, y, z)).applyMatrix4(group.matrixWorld); };
  function reset() { drop(); rest = 0; leaving = 0; side = -1; reminded = hinted = full = false; far = Infinity; state = ''; }
  function drop() { on = false; held = since = 0; }
  function part() { return `${Math.floor(landing.fuel * 100)}%`; }
  function release(text) { drop(); rest = SETTINGS.rest; sound.play('clunk'); landing.say(text, 4); }

  // keys: { steer, brake }: what the pilot presses now.
  function update(dt, keys) {
    travel(); advance(dt); pose(); tell();
    rest = Math.max(0, rest - dt); warnedTaken -= dt;
    const gone = plane.position.distanceTo(group.position);
    if (flight.crashed || landing.grounded) { drop(); state = ''; far = Infinity; leaving = 0; return; }
    remind();
    if (!here()) { drop(); state = ''; side = -1; far = Infinity; leaving = 0; return; }
    if (dt > 0 && gone < 60 && touches(dt)) { drop(); state = ''; crash(false, TEXT.hit); return; }
    if (full && landing.fuel < SETTINGS.enough - 0.1) full = false;
    if (on && !opened()) { release(TEXT.off(part())); }
    if (gone > SETTINGS.ring || (!opened() && !leaving) || (!on && !leaving && (full || landing.fuel > SETTINGS.enough))) { drop(); state = ''; side = -1; far = Infinity; return; }
    choose();
    if (side < 0) { state = ''; if (gone < 300 && warnedTaken <= 0) { warnedTaken = 8; landing.say(TEXT.taken, 3); } return; }
    seatOf(side, hangar.id, goal);
    nose.set(0, 0, -1).applyQuaternion(group.quaternion); way.copy(nose).multiplyScalar(pace);
    if (dt <= 0) return;
    now.subVectors(plane.position, before).divideScalar(dt); if (now.length() > 900) now.copy(way);
    gap.subVectors(goal, plane.position); far = gap.length();
    const quick = now.distanceTo(way);
    if (on) hold(dt, keys); else if (leaving > 0) leave(dt, keys); else approach(dt, keys, quick);
  }
  function choose() {
    if (on || (leaving > 0 && side >= 0)) return;
    let nearest = Infinity; const old = side; side = -1;
    for (const k of [0, 1]) {
      if (taken(k)) continue;
      const d = seatOf(k, hangar.id, spot2).distanceTo(plane.position) - (k === old ? 10 : 0);
      if (d < nearest) { nearest = d; side = k; }
    }
  }
  const spot2 = vector();
  // The game moves my plane with the speed "want". strong: 0 = the pilot flies alone, 1 = the game flies.
  function carry(dt, strong, face) {
    plane.position.addScaledVector(want.clone().sub(now), strong * dt);
    const fast = want.length();
    if (fly.heli) {
      const { state: s } = copter, k = 1 - Math.exp(-6 * strong * dt);
      s.front += (fast - s.front) * k; s.side -= s.side * k; s.up -= s.up * k; s.heading += Math.atan2(Math.sin(angle - s.heading), Math.cos(angle - s.heading)) * (1 - Math.exp(-3 * face * dt));
    } else {
      const k = 1 - Math.exp(-4 * face * dt);
      plane.quaternion.slerp(turned.copy(group.quaternion), k); flight.pitch -= flight.pitch * k; flight.roll -= flight.roll * k; flight.yaw -= flight.yaw * k;
      flight.speed += (fast - flight.speed) * (1 - Math.exp(-5 * strong * dt));
    }
  }
  function approach(dt, keys, quick) {
    local.copy(plane.position).applyMatrix4(inverse.copy(group.matrixWorld).invert());
    const back = local.z - (REST[side].z - pipe(hangar.id)[0][2]), aside = Math.hypot(local.x - REST[side].x, local.y - REST[side].y);
    const ahead = nose.dot(now) / Math.max(now.length(), 1), behind = back > -14 && aside < 45 + Math.max(0, back) * 0.7 && ahead > 0.55;
    state = far < SETTINGS.touch * 1.6 && quick < SETTINGS.quick * 1.5 && behind ? 'green' : far < SETTINGS.near || (behind && far < SETTINGS.help && quick < 45) ? 'yellow' : 'red';
    if (rest > 0) return;
    if (behind && far < SETTINGS.touch && quick < SETTINGS.quick) { join(); return; }
    if (behind && far < SETTINGS.help && !turbo.active) {
      if (!hinted) { hinted = true; landing.say(TEXT.first, 5); }
      const strong = (1 - smoothstep(far, SETTINGS.help * 0.35, SETTINGS.help)) * (keys.steer ? 0.25 : 1);
      want.copy(gap).multiplyScalar(0.8).clampLength(0, 42).add(way);
      carry(dt, strong * 0.9, keys.steer ? 0 : strong * 0.6);
    }
  }
  const inverse = new THREE.Matrix4();
  function join() {
    if (landing.fuel > SETTINGS.enough) return;
    on = true; held = since = 0; state = 'green'; sound.play('clunk'); landing.say(TEXT.joined, 1.2);
  }
  function hold(dt, keys) {
    state = 'green'; since += dt;
    // A key that was still pressed from the way here does not count at first.
    held = (keys.steer || keys.brake) && since > 1.2 ? held + dt : Math.max(0, held - dt * 2);
    if (far > 220) { drop(); return; }                             // my game stood still, and the big plane flew on
    if (drinks(side)) { release(TEXT.taken); return; }              // a friend came to the same hose in the same moment
    if (held > SETTINGS.letGo || (turbo.active && since > 0.6)) { release(TEXT.off(part())); return; }
    want.copy(gap).multiplyScalar(5).clampLength(0, 40).add(way); carry(dt, 1, 1);
    if (!fly.heli) flight.throttle = damp(flight.throttle, clamp(pace / fly.max, 0.15, 1), 1.5, dt);   // so nothing jumps when the hose lets go
    landing.pour(dt / SETTINGS.fill);
    if (since > 1.2) landing.say(TEXT.filling(part()), 0.4);
    if (landing.fuel >= 1) { drop(); full = true; leaving = 2.6; sound.play('clunk'); landing.say(TEXT.full, 4); }
  }
  // Full: a little back and down, away from the big plane, and then the pilot flies alone.
  function leave(dt, keys) {
    state = ''; leaving = Math.max(0, leaving - dt); if (keys.steer || turbo.active) leaving = 0;
    want.copy(way).addScaledVector(nose, -7); want.y -= 7; want.addScaledVector(spot.set(side ? 1 : -1, 0, 0).applyQuaternion(group.quaternion), 5);
    carry(dt, 1, 1);
  }

  // Did I hit the body, the wings or the tail? The hoses do no harm.
  function touches(dt) {
    inverse.copy(group.matrixWorld).invert(); local.copy(plane.position).applyMatrix4(inverse); was.copy(before).addScaledVector(way.set(0, 0, -1).applyQuaternion(group.quaternion), pace * dt).applyMatrix4(inverse);
    const wide = fly.wide * 0.6, steps = Math.min(20, Math.max(1, Math.ceil(local.distanceTo(was) / 1.5)));
    for (let i = 0; i <= steps; i++) {
      const { x, y, z } = spot.lerpVectors(was, local, i / steps), u = Math.abs(x);
      if (Math.hypot(x, y) < 2.3 + wide && z > -20.5 - wide && z < 20 + wide) return true;
      const front = u < 6 ? -6.2 + u * 0.67 : -2.2 + (u - 6) * 0.65, long = u < 6 ? 10 - u * 0.63 : 6.2 - (u - 6) * 0.27;
      if (u < 23 + wide && z > front - wide && z < front + long + wide && Math.abs(y + 1.35 - u * 0.075) < 0.5 + wide) return true;
      if ([8, 14].some((e) => Math.hypot(u - e, y + 3.1 - e * 0.075) < 1.2 + wide) && z > -4.5 - wide && z < 5.5 + wide) return true;
      if (u < 0.4 + wide && y > 0 && y < 9.8 + wide && z > 11 + y * 0.75 - wide && z < 21 + wide) return true;
      if (u < 7 + wide && Math.abs(y - 1.5 - u * 0.08) < 0.4 + wide && z > 15 + u * 0.55 - wide && z < 21 + wide) return true;
    }
    return false;
  }

  // Less than 30%: where is the big plane?
  function direction() {
    nose.set(0, 0, -1).applyQuaternion(plane.quaternion);
    const x = group.position.x - plane.position.x, z = group.position.z - plane.position.z, a = Math.atan2(nose.x * z - nose.z * x, nose.x * x + nose.z * z);
    return Math.abs(a) < 0.45 ? 'front' : Math.abs(a) > 2.4 ? 'back' : a > 0 ? 'right' : 'left';
  }
  function remind() {
    if (landing.fuel > (away ? 0.55 : SETTINGS.remind + 0.05)) reminded = false;
    if (away && phase === 0 && !reminded && landing.fuel < 0.5 && landing.fuel > 0) { reminded = true; landing.say(TEXT.call.need, 6); return; }
    if (landing.fuel > SETTINGS.remind + 0.05) return;
    if (reminded || on || landing.fuel >= SETTINGS.remind || landing.fuel <= 0) return;
    reminded = true; if (away && phase !== 2) return;
    landing.say(TEXT.low((plane.position.distanceTo(group.position) / 1000).toFixed(1), TEXT.where[direction()]), 6);
  }

  // ---------- Friends ----------
  // k: my hose (1 or 2). The host adds the place and the speed of the big plane.
  function news() {
    if (!team()) return {};
    if (!boss()) return { ...(on ? { y: [side + 1] } : null), ...(away && phase === 0 && performance.now() - asked < 2500 ? { fq: 1 } : null) };
    if (performance.now() - ticked > 150) { advance(0); pose(); }   // my game stands still, the big plane does not
    return { y: [on ? side + 1 : 0, Math.round(angle * 1e5) / 1e5, Math.round(pace * 10) / 10], ...(away ? { fq: [phase, Math.round(age * 10) / 10, Math.round(from * 1e4) / 1e4] } : null) };
  }
  function heard(d, mate, at) {
    const list = Array.isArray(d.y) && d.y.length <= 3 && d.y.every(Number.isFinite) ? d.y : [];
    mate.hose = list[0] === 1 || list[0] === 2 ? list[0] - 1 : -1;
    const room = parts.room();
    if (away && boss() && d.fq === 1 && phase === 0) turnTo(1);
    if (away && room && !boss() && mate.id === room.host && Array.isArray(d.fq) && d.fq.length === 3 && d.fq.every(Number.isFinite) && [0, 1, 2, 3].includes(d.fq[0]) && d.fq[1] >= 0 && d.fq[1] < 1e4 && Math.abs(d.fq[2]) < 100) {
      const [n, t, a] = d.fq, before = phase === 2 && n === 1 && t > SETTINGS.call.come - 2;          // I am a moment before the host
      if (!before && n !== phase) { turnTo(n, t); if (n === 3) from = a; } else if (n === phase) { if (Math.abs(age - t) > 1) age = t; if (n === 3) from = a; }
    }
    if (room && mate.id === room.host && list.length === 3) told = { angle: list[1], pace: clamp(list[2], 20, 120), at: d.T + mate.skew };
  }
  // A friend who drinks sits exactly at the end of his hose, also when his news is a little late.
  function seat(mate) {
    mate.seated = damp(mate.seated || 0, mate.hose >= 0 && !mate.crashed && !mate.lost && mate.position.distanceTo(group.position) < 150 ? 1 : 0, 5, 1 / 60);
    if (mate.seated < 0.01 || mate.hose < 0) return;
    mate.position.lerp(seatOf(mate.hose, mate.look.type, spot2), mate.seated); mate.quaternion.slerp(group.quaternion, mate.seated);
  }

  // ---------- The picture ----------
  const p0 = vector(), p1 = vector(), p2 = vector(), at = vector(), along = vector(), sideways = vector(), upwards = vector(), UP = vector(0, 1, 0), BACK = vector(0, 0, 1);
  function bend(line, k) {
    // From the wing back and down, and at the end along the flight.
    p0.copy(POD[k]); p2.copy(line.at); p2.z -= 1.4; p1.set(p0.x + (p2.x - p0.x) * 0.45, p2.y + 0.6, p0.z + (p2.z - p0.z) * 0.5);
    const { position, normal } = line.hose.geometry.attributes; let n = 0;
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS, u = 1 - t;
      at.set(0, 0, 0).addScaledVector(p0, u * u).addScaledVector(p1, 2 * u * t).addScaledVector(p2, t * t);
      along.set(0, 0, 0).addScaledVector(p0, -u).addScaledVector(p1, u - t).addScaledVector(p2, t).normalize();
      sideways.crossVectors(along, UP).normalize(); upwards.crossVectors(sideways, along);
      for (let q = 0; q < ROUND; q++, n++) {
        const a = q / ROUND * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = sideways.x * c + upwards.x * s, y = sideways.y * c + upwards.y * s, z = sideways.z * c + upwards.z * s;
        normal.setXYZ(n, x, y, z); position.setXYZ(n, at.x + x * 0.13, at.y + y * 0.13, at.z + z * 0.13);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
    line.basket.position.copy(line.at); line.basket.quaternion.setFromUnitVectors(BACK, along);
  }
  const end = vector(), root = vector();
  function draw(dt, clock) {
    const shown = here(); if (group.visible !== shown) group.visible = shown;
    if (!shown) { box.hidden = true; for (const one of pipes) { one.out = 0; one.rod.visible = one.tip.visible = false; } return; }
    const distance = camera.position.distanceTo(group.position), near = distance < SETTINGS.sharp * (sharp ? 1.1 : 1);
    look(near);
    for (const { mesh, on: lit, every, shift } of lamps) { mesh.visible = (clock + shift) % every < lit; mesh.scale.setScalar(Math.max(0.28, distance * 0.0016)); }
    if (distance < 2500) for (const k of [0, 1]) {
      const line = lines[k], mate = friends().find((one) => one.hose === k && one.seated > 0.5);
      line.sway += dt; const s = line.sway;
      at.copy(REST[k]).add(spot.set(Math.sin(s * 0.9) * 0.5, Math.sin(s * 1.3 + 1) * 0.35, 0));
      const type = mate ? mate.look.type : on && side === k ? hangar.id : '';
      if (type) { // the end of the hose follows the plane that drinks
        const who = mate || plane; end.set(...pipe(type)[0]).applyQuaternion(who.quaternion).add(who.position); group.worldToLocal(end); if (end.distanceTo(REST[k]) < 14) at.copy(end);
      }
      if (line.ready) line.at.lerp(at, 1 - Math.exp((type ? -14 : -3) * dt)); else { line.at.copy(at); line.ready = true; }
      bend(line, k);
    }
    stretch(pipes[2], plane.visible ? plane : null, hangar.id, !flight.crashed && (on || (state && far < 90)), dt);
    for (const k of [0, 1]) { const mate = sharp && friends().find((one) => one.hose === k); stretch(pipes[k], mate, mate ? mate.look.type : '', !!mate, dt); }
    mark(distance);
  }

  // ---------- On the screen ----------
  const box = document.createElement('div'), seen = vector();
  box.innerHTML = `<i></i><span dir="${language.dir}"></span>`; box.hidden = true; document.getElementById('marks').append(box);
  let words = '';
  function place(from) { // to the screen; false when it is not in the picture
    seen.copy(from).applyMatrix4(camera.matrixWorldInverse);
    const result = { behind: seen.z > -1, side: seen.x, up: seen.y, deep: -seen.z };
    seen.applyMatrix4(camera.projectionMatrix);
    result.inside = !result.behind && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92; result.x = (seen.x + 1) / 2 * innerWidth; result.y = (1 - seen.y) / 2 * innerHeight;
    return result;
  }
  // The place of the big target (see guide.js): where my plane has to be; from the cockpit it is the basket itself. Returns { wide, on }.
  function aimed(out) {
    if (views.inside) out.copy(lines[side].at).applyMatrix4(group.matrixWorld); else seatOf(side, hangar.id, out);
    return { wide: views.inside ? 2.2 : clamp(hangar.SHAPES[hangar.id].span * 0.62, 5.5, 13), on };
  }
  function mark(distance) {
    // The sign with the name. At the edge, with an arrow, only when fuel is needed.
    let sign = false;
    if (!flight.crashed && !landing.grounded && !parts.guide().air) {
      const s = place(spot2.copy(group.position).setY(group.position.y + 13)), edge = !s.inside;
      if (!edge || landing.fuel < 0.5) {
        let { x, y } = s, turn = Math.PI;
        if (edge) { const a = s.behind ? Math.sign(s.side || 1) * Math.PI / 2 : Math.atan2(s.side, s.up); x = innerWidth * (0.5 + 0.38 * Math.sin(a)); y = innerHeight * (0.36 - 0.2 * Math.cos(a)); turn = a; }
        const text = `${TEXT.name} · ${distance < 1000 ? tr`${Math.round(distance / 10) * 10} מ'` : tr`${(distance / 1000).toFixed(1)} ק"מ`}`;
        if (text !== words) box.lastChild.textContent = words = text;
        box.className = edge ? 'friend edge' : 'friend'; box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; box.firstChild.style.transform = `rotate(${turn.toFixed(2)}rad)`;
        sign = true;
      }
    }
    if (box.hidden === sign) box.hidden = !sign;
  }

  pose(); look(false);
  return {
    SETTINGS, TEXT, get station() { return here() ? station : null; }, call, get phase() { return phase; }, get age() { return age; }, set age(n) { age = n; }, get drinking() { return on; },
    // One line for the list of targets (see enemy.js), and what to do when the fuel is low.
    get row() { const T = TEXT.call; return [T.row, phase === 0 ? T.free : [T.comes, T.stays, T.waits][phase - 1](clock(left())), phase === 0 ? 'free' : phase === 3 ? 'shut' : phase === 2 && age > SETTINGS.call.stay - SETTINGS.call.warn ? 'late' : 'open']; },
    get hint() { return away ? TEXT.call.need : ''; },
    update, draw, reset, news, heard, seat, seatOf, pose, aimed, part,
    get on() { return on; }, get state() { return state; }, get side() { return side; }, get far() { return far; }, get angle() { return angle; }, set angle(n) { angle = n; pose(); }, get pace() { return pace; }, set pace(n) { pace = n; }, group, lines
  };
};
