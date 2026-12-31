// The special weapon of some planes (Z chooses it, F fires it), jamming (J), and the paint of the camouflage.
// The upgrades that belong to them are in shop.js. Friends see all of it: a missile travels with the news of the other missiles
// (see duel.js, guard.js), bombs and jamming with a short message of their own.
window.createArsenal = function createArsenal(parts) {
  'use strict';
  const { scene, city, plane, flight, landing, hangar, missiles, gunship, aim, drones, reds, threat, explosion, speed: motion, sound, camera, radar, money, net, room, mates, duel, guard, tell } = parts;   // room, mates, duel, guard, net: null in the solo page
  const { clamp, degToRad } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at), between = THREE.MathUtils.randFloat;

  // ---------- All settings ----------
  // count: how many on the plane. wait: seconds between two. The fleet missile is bought one by one, and kept until it is fired.
  const SETTINGS = {
    fill: 2,                                                         // seconds for each one, standing at the airport
    fleet: { wait: 2, price: 1500, range: 9000, speed: 300, low: 26, over: 250, split: 520, heads: 8, power: 200, near: 1800 }, // low, over: height above the sea and above the city; split, near: metres
    cluster: { count: 4, wait: 0.8, bombs: 24, open: 95, wide: 38, power: 16, reach: 8, margin: 11, ship: 0.4, help: 60 },   // open: height where it opens; wide, reach, margin: metres; ship: how much a warship feels; help: metres that the small bombs lean towards a boat
    salvo: { count: 2, wait: 3, missiles: 4, angle: 35, range: 3000 },
    long: { count: 3, wait: 1.2, speed: 1400, turn: 2.6, life: 9, range: 7000 },
    jam: { lasts: 8, wait: 40, friends: 3, wave: 1.1, wide: 420 }
  };
  const WEAPONS = {
    fleet: { name: tr`טיל נגד צי`, about: tr`טס נמוך מעל הים, ומתפצל ל־8 ראשים. כל ראש מטביע ספינה` },
    cluster: { name: tr`פצצות מצרר`, about: tr`נפתחות באוויר ל־24 פצצות קטנות. נגד סירות וקבוצות. עיגול מראה איפה הן ייפלו` },
    salvo: { name: tr`מטח ארבעה`, about: tr`ארבעה טילים בלחיצה אחת, למטרות שונות או לאותה מטרה` },
    long: { name: tr`טיל ארוך טווח`, about: tr`מהיר מאוד, ונועל מטרות עד 7 ק"מ` }
  };
  const TEXT = {
    none: tr`למטוס הזה אין נשק מיוחד`, chosen: (name) => tr`${name} מוכן. F יורה, Z חוזר לטילים`, back: tr`חזרת לטילים הרגילים`, duel: tr`בקרב מול חברים אין טיל נגד צי`,
    buy: tr`אין טיל נגד צי. קונים אותו בחנות (E), בעמידה בשדה התעופה`, empty: (name) => tr`${name}: נגמר. ממלאים בשדה התעופה`, noShips: tr`אין עכשיו ספינות אויב. הטיל נשאר אצלך`,
    away: tr`הטיל נגד צי בדרך!`, jam: tr`שיבוש! הציידים איבדו אותך`, jamFriends: tr`שיבוש! הנעילות עליך נותקו`, wait: (s) => tr`השיבוש נטען: עוד ${s} שניות`, by: (who) => tr`${who} שיבש את הנעילה שלך`
  };

  // ---------- What is on the plane ----------
  const PLACE = 'flight-simulator-special';
  let bought = 0; try { bought = Number(localStorage.getItem(PLACE)) === 1 ? 1 : 0; } catch { /* nothing saved */ }
  const save = () => { try { localStorage.setItem(PLACE, bought); } catch { /* play without saving */ } };
  let on = false, id = '', count = 0, wait = 0, filling = 0, clock = 0, cool = 0, active = 0, jammed = 40;
  const kind = () => hangar.spec.special || '', battle = () => !!duel && duel.on, together = () => !!room && room.flying;
  const left = () => (kind() === 'fleet' ? bought : count), most = () => (kind() === 'fleet' ? 1 : kind() ? SETTINGS[kind()].count : 0);
  const fill = () => { count = kind() && kind() !== 'fleet' ? SETTINGS[kind()].count : 0; filling = wait = 0; };
  function use(it) { on = it; aim.far = it && kind() === 'long' ? SETTINGS.long.range : 0; }
  function reset() { id = hangar.id; use(false); fill(); cool = active = 0; bombs = []; waves = []; drawBombs(); drawWave(); radar.noise = 0; }

  function choose() {
    if (flight.crashed) return;
    if (!kind()) { landing.say(TEXT.none, 2); return; }
    if (on) { use(false); landing.say(TEXT.back, 1.5); return; }
    if (kind() === 'fleet' && battle()) { landing.say(TEXT.duel, 3); return; }
    if (!left()) { sound.play('click'); landing.say(kind() === 'fleet' ? TEXT.buy : TEXT.empty(WEAPONS[kind()].name), 4); return; }
    use(true); if (kind() !== 'cluster') aim.show(); sound.play('clunk', { onScreen: true }); landing.say(TEXT.chosen(WEAPONS[kind()].name), 3);
  }
  // F, while the special weapon is chosen. Returns the target that was locked, for the crosshair, or null.
  function fire() {
    const name = kind();
    if (!left() || wait > 0) { sound.play('click'); return null; }
    const target = aim.locked, shot = { fleet: fireFleet, cluster: dropBomb, salvo: fireFour, long: fireFar }[name](target);
    if (!shot) return null;
    wait = SETTINGS[name].wait; if (name === 'fleet') { bought = 0; save(); } else count--;
    hangar.fired(); threat.expose();
    if (!left()) use(false);
    return target;
  }

  // ---------- Missiles ----------
  const turned = new THREE.Quaternion(), way = vector(), spot = vector(), push = vector(), nose = vector(), AXIS = vector();
  const ahead = () => nose.set(0, 0, -1).applyQuaternion(plane.quaternion);
  const LOOK = { long: { mark: 'long', top: SETTINGS.long.speed, turns: SETTINGS.long.turn, last: SETTINGS.long.life, power: 80 }, fleet: { mark: 'fleet', cruise: true, top: SETTINGS.fleet.speed, last: 60, guide: cruise } };
  const look = (mark) => (Object.hasOwn(LOOK, mark) ? LOOK[mark] : undefined);        // what a friend fired
  function fireFar(target) { if (!missiles.fire(target, flight.speed, 0, LOOK.long)) return false; sound.play('missile', { rate: 1.25, loud: 1.2 }); tell(target); return true; }
  function fireFour(target) {
    const { missiles: many, angle, range } = SETTINGS.salvo, list = target ? [target, ...aim.more] : []; ahead();
    if (list.length < many) {
      const more = [...drones.list, ...reds.targets, ...(duel ? duel.foes.list : [])].filter((one) => !list.includes(one) && one.position.distanceTo(plane.position) < range)
        .map((one) => [way.subVectors(one.position, plane.position).angleTo(nose), one]).filter(([a, one]) => a < degToRad(angle) && aim.free(one.position)).sort((a, b) => a[0] - b[0]);
      for (const [, one] of more) if (list.length < many) list.push(one);
    }
    let sent = 0;
    for (let i = 0; i < many; i++) { const one = list.length ? list[i % list.length] : null; if (missiles.fire(one, flight.speed, i, {})) { tell(one); sent++; } }
    if (sent) { sound.play('missile'); sound.play('missile', { rate: 0.8 }); }
    return sent > 0;
  }

  // The fleet missile: down to the sea, low above the water, a little up, and then eight heads.
  const ships = () => reds.targets.filter((b) => b.kind !== 'fuel');   // not the enemy plane that carries fuel (see armada.js)
  function fireFleet(target) {
    const boats = ships(); let best = target && boats.includes(target) ? target : null, least = Infinity; ahead();
    if (!best) for (const b of boats) {
      const far = way.subVectors(b.position, plane.position).length(); if (far > SETTINGS.fleet.range) continue;
      const order = far * (0.6 + way.setY(0).angleTo(nose)); if (order < least) { least = order; best = b; }
    }
    if (!best) { sound.play('click'); landing.say(TEXT.noShips, 3); return false; }
    if (!missiles.fire(best, flight.speed, 0, LOOK.fleet)) return false;
    sound.play('missile', { rate: 0.6, loud: 1.3 }); landing.say(TEXT.away, 3); tell(best); return true;
  }
  function cruise(m, dt) {
    const F = SETTINGS.fleet, boats = ships(), p = m.position;
    if (!boats.includes(m.target)) { m.target = null; let least = Infinity; for (const b of boats) { const far = b.position.distanceTo(p); if (far < least) { least = far; m.target = b; } } }
    let far = Infinity;
    if (m.target) { way.subVectors(m.target.position, p).setY(0); far = way.length(); } else way.copy(m.way).setY(0);
    if (m.target && far < F.split && m.age > 0.7) { split(m); return; }
    way.normalize();
    let high = p.x > -120 ? F.over : far < 1000 ? F.low + 45 : F.low, quick = 1.5;
    for (const step of [90, 190, 300]) { spot.copy(p).addScaledVector(m.way, step); if (spot.y < 0 || city.solidAt(spot, 8)) { if (spot.y >= 0) high = p.y + 120; quick = 2.6; } }
    way.y = clamp((high - p.y) / 170, -0.45, 0.7); way.normalize();
    const angle = m.way.angleTo(way); if (angle > 1e-5) m.way.applyAxisAngle(AXIS.crossVectors(m.way, way).normalize(), Math.min(angle, quick * dt)).normalize();
  }
  const RANK = { part: 0, ship: 0, boat: 1, raft: 2 };
  function split(m) {
    const F = SETTINGS.fleet, boats = ships().filter((b) => b.position.distanceTo(m.position) < F.near).sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.position.distanceTo(m.position) - b.position.distanceTo(m.position));
    m.gone = true; explosion.burst(m.position, push.copy(m.way).multiplyScalar(m.speed * 0.5), 'rocket');
    for (let i = 0; i < 6; i++) explosion.puff(spot.copy(m.position).add(push.set(between(-3, 3), between(-2, 2), between(-3, 3))), push.copy(m.way).multiplyScalar(60), 0.75, 0.6, 1.8);
    spot.crossVectors(m.way, push.set(0, 1, 0)).normalize();
    for (let i = 0; i < F.heads; i++) {
      const a = i / F.heads * Math.PI * 2, out = vector().copy(spot).multiplyScalar(Math.cos(a)).setY(Math.sin(a) * 0.6 + 0.35);
      missiles.add_flying({ position: m.position.clone().addScaledVector(out, 2), way: m.way.clone().addScaledVector(out, 0.4).normalize(), speed: m.speed, target: boats.length ? boats[i % boats.length] : null, show: m.show, head: true, top: 330, turns: 3.4, bend: 3.4, power: F.power, last: 9 });
    }
    sound.play('rocket', { place: m.position, loud: 2, rate: 0.8 });
  }
  // A head whose boat is gone takes another one that no head follows.
  function heads() {
    for (const m of missiles.flying) {
      if (!m.head || m.gone || (m.target && ships().includes(m.target))) continue;
      const taken = new Set(missiles.flying.map((one) => one.target)); let least = 1100; m.target = null;
      for (const b of ships()) { const far = b.position.distanceTo(m.position); if (!taken.has(b) && far < least) { least = far; m.target = b; } }
    }
  }

  // ---------- Bombs that open in the air ----------
  const DROP = 9.8, MANY = 160; let bombs = [];
  function dropBomb() {
    ahead(); const from = plane.position.clone().addScaledVector(push.set(0, -1, 0).applyQuaternion(plane.quaternion), 1.8), velocity = nose.clone().multiplyScalar(flight.speed).setY(nose.y * flight.speed - 2);
    release(from, velocity, false); sound.play('clunk'); sound.play('whizz', { rate: 0.5 });
    if (together()) net.send('w', { k: 'cluster', a: from.toArray().map(Math.round), v: velocity.toArray().map(Math.round) });
    return true;
  }
  const release = (position, velocity, show) => bombs.push({ position, velocity, age: 0, show, whole: true });
  const later = (boat, time) => way.copy(boat.position).addScaledVector(boat.velocity, time);   // where a boat will be
  function open(b) {
    const { bombs: many, wide } = SETTINGS.cluster, v = b.velocity.y, time = Math.max(0.5, (v + Math.sqrt(v * v + 2 * DROP * Math.max(1, b.position.y))) / DROP);
    // They lean a little towards the boats that will be there.
    const lean = vector(); let least = SETTINGS.cluster.help * 1.5; spot.copy(b.position).addScaledVector(b.velocity, time);
    if (!b.show) for (const boat of ships()) { later(boat, time); const far = Math.hypot(way.x - spot.x, way.z - spot.z); if (far < least) { least = far; lean.set(way.x - spot.x, 0, way.z - spot.z); } }
    lean.clampLength(0, SETTINGS.cluster.help).divideScalar(time);
    b.gone = true; explosion.chip(b.position, push.copy(b.velocity), true); sound.play('flare', { place: b.position, rate: 1.4 });
    for (let i = 0; i < many && bombs.length < MANY; i++) {
      const a = i * 2.4, r = wide * Math.sqrt((i + 0.5) / many);
      bombs.push({ position: b.position.clone(), velocity: b.velocity.clone().add(lean).add(push.set(Math.cos(a) * r / time, between(-2, 3), Math.sin(a) * r / time)), age: 0, show: b.show, whole: false, n: i });
    }
  }
  function fall(dt) {
    for (const b of bombs) {
      b.age += dt; b.velocity.y -= DROP * dt; spot.copy(b.position); b.position.addScaledVector(b.velocity, dt);
      if (b.whole) { if (b.age > 0.6 && b.position.y < SETTINGS.cluster.open) { open(b); continue; } }
      const pieces = Math.ceil(b.velocity.length() * dt / 4); let hit = false;
      for (let i = 1; i <= pieces && !hit; i++) { way.lerpVectors(spot, b.position, i / pieces); if (way.y < 0.4 || city.hits(way, 0)) { hit = true; b.position.copy(way); } }
      if (!hit && b.age < 25) continue;
      b.gone = true; if (!hit) continue;
      b.position.y = Math.max(0.5, b.position.y);
      if (!b.show) reds.blast(b.position, SETTINGS.cluster.power * (b.whole ? 4 : 1), SETTINGS.cluster.reach, SETTINGS.cluster.margin, SETTINGS.cluster.ship);
      if (b.whole || b.n % 4 === 0) explosion.burst(b.position, push.set(0, 6, 0), 'rocket');
      else { explosion.chip(b.position, push.set(0, 7, 0), true); explosion.puff(b.position, push.set(between(-3, 3), between(6, 12), between(-3, 3)), 0.3, 0.8, 1.7); }
    }
    if (bombs.length) { bombs = bombs.filter((b) => !b.gone); drawBombs(); }
  }
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a5136, roughness: 0.5, metalness: 0.3 }); motion.hideBehindWorld(steel);
  const shapes = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 10).rotateX(Math.PI / 2), steel, MANY), matrix = new THREE.Matrix4(), size = vector(), FRONT = vector(0, 0, -1);
  missiles.drawing.show(shapes, 1002); shapes.visible = false; shapes.count = 0;
  function drawBombs() {
    shapes.count = Math.min(MANY, bombs.length); shapes.visible = shapes.count > 0;
    for (let i = 0; i < shapes.count; i++) { const b = bombs[i]; way.copy(b.velocity).normalize(); shapes.setMatrixAt(i, matrix.compose(b.position, turned.setFromUnitVectors(FRONT, way), size.setScalar(b.whole ? 2.6 : 1))); }
    if (shapes.count) shapes.instanceMatrix.needsUpdate = true;
  }
  // The ring on the sea or on the ground, where they would fall now. After the camera was placed.
  const ring = document.createElement('div'); ring.id = 'bomb'; ring.hidden = true; ring.innerHTML = '<i></i>'; document.getElementById('missiles').after(ring);
  const fallen = vector(), falls = vector();
  function mark() {
    let seen = on && kind() === 'cluster' && !flight.crashed && !landing.grounded;
    if (seen) {
      ahead(); fallen.copy(plane.position); falls.copy(nose).multiplyScalar(flight.speed); falls.y -= 2;
      let t = 0; for (; t < 20 && fallen.y > 0.4 && !city.hits(fallen, 0); t += 0.1) { falls.y -= DROP * 0.1; fallen.addScaledVector(falls, 0.1); }
      const wide = SETTINGS.cluster.wide + 6, good = ships().some((b) => { later(b, t); return Math.hypot(way.x - fallen.x, way.z - fallen.z) < wide + 25; }) || reds.aims.some(({ position: p }) => Math.hypot(p.x - fallen.x, p.z - fallen.z) < wide), metres = fallen.distanceTo(camera.position), steep = clamp((camera.position.y - fallen.y) / metres, 0.16, 1);
      spot.copy(fallen).applyMatrix4(camera.matrixWorldInverse); seen = spot.z < -1; spot.applyMatrix4(camera.projectionMatrix); spot.y = Math.max(spot.y, -0.62); seen = seen && Math.abs(spot.x) < 1.1 && spot.y < 1.1;   // from high up it stays at the bottom of the screen
      if (seen) {
        const r = clamp(wide / metres / Math.tan(degToRad(camera.fov / 2)) * innerHeight / 2, 12, 400);
        ring.style.transform = `translate(${((spot.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - spot.y) / 2 * innerHeight).toFixed(1)}px)`;
        ring.firstChild.style.cssText = `width:${(r * 2).toFixed(0)}px;height:${(r * 2 * steep).toFixed(0)}px;margin:${(-r * steep).toFixed(0)}px 0 0 ${(-r).toFixed(0)}px`; ring.classList.toggle('good', good);
      }
    }
    if (ring.hidden === seen) ring.hidden = !seen;
  }

  // ---------- Jamming ----------
  function jam() {
    if (flight.crashed) return;
    if (landing.grounded) { sound.play('click'); return; }
    if (cool > 0) { sound.play('click'); landing.say(TEXT.wait(Math.ceil(cool)), 1.5); return; }
    const J = SETTINGS.jam; cool = jammed; active = battle() ? J.friends : J.lasts;
    if (!battle()) threat.blind(J.lasts);
    waves.push({ who: plane, age: 0 }); sound.play('jam', { onScreen: true }); landing.say(battle() ? TEXT.jamFriends : TEXT.jam, 2.5);
    if (together()) net.send('w', { k: 'jam' });
  }
  // A blue bubble that grows out of the plane.
  let waves = [], early = 14;
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { strong: { value: 1 }, worldDepth: motion.uniforms.depth, worldSize: motion.uniforms.screen, near: motion.uniforms.near, far: motion.uniforms.far },
    vertexShader: 'varying vec3 vNormal2, vPlace; varying float vFar; varying vec3 vBall; void main() { vBall = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = -p.z; vPlace = normalize(p.xyz); vNormal2 = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform sampler2D worldDepth; uniform vec2 worldSize; uniform float near, far, strong; varying vec3 vNormal2, vPlace; varying float vFar; varying vec3 vBall;
      float line(float x) { return smoothstep(0.06, 0.0, abs(fract(x) - 0.5)); }
      void main() { float d = texture2D(worldDepth, gl_FragCoord.xy / worldSize).r, wall = near * far / (far - (far - near) * d); if (wall < vFar) discard;
        float edge = pow(1.0 - abs(dot(normalize(vNormal2), normalize(vPlace))), 2.5); // Lines like on a globe, so that it is seen from inside too, and a bright line where it passes over the ground.
        float lines = max(line(vBall.y * 9.0), line(atan(vBall.x, vBall.z) * 5.0) * smoothstep(1.0, 0.8, abs(vBall.y))), touch = exp(-(wall - vFar) / 14.0);
        gl_FragColor = vec4(vec3(0.12, 0.5, 1.0) * (0.13 + edge * 0.9 + lines * 0.4 + touch * 0.9) * strong, 1.0); }`
  }));
  missiles.drawing.show(bubble, 1004); bubble.visible = false;
  function drawWave() {
    const one = waves.at(-1); bubble.visible = !!one; if (!one) return;
    const t = one.age / SETTINGS.jam.wave; bubble.position.copy(one.who.position); bubble.scale.setScalar(3 + SETTINGS.jam.wide * t ** 1.4); bubble.material.uniforms.strong.value = (1 - t) ** 1.2;
  }

  // ---------- Friends ----------
  const good = (list, big) => Array.isArray(list) && list.length === 3 && list.every((n) => Number.isFinite(n) && Math.abs(n) < big);
  if (net) net.on('w', (d, from) => {
    const mate = room.flying && mates.get(from); if (!mate || mate.crashed || !mate.look) return;
    if (d.k === 'jam' && clock > (mate.jam || -1e6) + SETTINGS.jam.lasts) {
      mate.jam = clock; mate.hidden = clock + SETTINGS.jam.friends; waves.push({ who: mate, age: 0 }); sound.play('jam', { place: mate.position });
      if (battle() && aim.target === mate) landing.say(TEXT.by(room.nameOf(from)), 2.5);
    } else if (d.k === 'cluster' && good(d.a, 1e5) && good(d.v, 1e3) && bombs.length < MANY - 30) release(vector(...d.a), vector(...d.v), true);
  });
  const locks = (mate) => !(mate.hidden > clock);                    // can the crosshair hold him?

  // ---------- Every frame, before the missiles ----------
  function update(dt) {
    clock += dt;
    if (id !== hangar.id) { id = hangar.id; use(false); fill(); }
    wait = Math.max(0, wait - dt); cool = Math.max(0, cool - dt); active = Math.max(0, active - dt); radar.noise = active > 0 ? 1 : 0;
    if (kind() && kind() !== 'fleet' && landing.parked && count < most() && (filling += dt / SETTINGS.fill) >= 1) { filling = 0; count++; }
    heads(); fall(dt);
    if (waves.length) { for (const one of waves) one.age += dt; waves = waves.filter((one) => one.age < SETTINGS.jam.wave); drawWave(); }
    // At the start both are drawn for some frames without being seen, so that the first use does not stop the game while the computer prepares them.
    if (early > 0 && --early < 10) {
      const now = early > 0; bubble.visible = shapes.visible = now; bubble.material.uniforms.strong.value = 0; bubble.position.copy(plane.position);
      shapes.count = now ? 1 : 0; shapes.setMatrixAt(0, matrix.makeScale(0, 0, 0)); shapes.instanceMatrix.needsUpdate = true;
    }
    // The camouflage is measured from the plane, so that it turns with it.
    if (paint.amount.value > 0) { plane.updateMatrixWorld(); paint.inside.value.copy(plane.matrixWorld).invert(); }
    draw();
  }
  function refill() { if (kind() !== 'fleet') fill(); }              // from a crate (see supply.js)
  // The shop asks. A new fleet missile is loaded only at the airport.
  function buy() { if (kind() !== 'fleet' || bought || !landing.parked || money.amount < SETTINGS.fleet.price) return false; money.change(-SETTINGS.fleet.price); bought = 1; save(); return true; }
  function clear() { bought = 0; save(); use(false); }

  // ---------- Camouflage: a pattern over the paint of my plane ----------
  const paint = { amount: { value: 0 }, one: { value: new THREE.Color() }, two: { value: new THREE.Color() }, three: { value: new THREE.Color() }, inside: { value: new THREE.Matrix4() } }, worn = new WeakSet();
  const COLORS = [null, [0x4d7488, 0x86a9b5, 0x27475f], [0x272f42, 0x3d4a61, 0x141a28], [0x17181a, 0x1d1e21, 0x121315], [0x17181a, 0x1d1e21, 0x121315]];
  function wear(group = hangar.model) {
    if (!paint.amount.value || !group) return;
    group.traverse((part) => {
      const m = part.material; if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent || worn.has(m)) return;
      worn.add(m); const before = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (shader, r) => {
        before.call(m, shader, r); Object.assign(shader.uniforms, { camoAmount: paint.amount, camoOne: paint.one, camoTwo: paint.two, camoThree: paint.three, camoInside: paint.inside });
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 camoInside; varying vec3 vCamo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCamo = (camoInside * modelMatrix * vec4(position, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
          uniform float camoAmount; uniform vec3 camoOne, camoTwo, camoThree; varying vec3 vCamo; float camoOn = 0.0;
          float camoHash(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
          float camoNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(camoHash(i), camoHash(i + vec3(1, 0, 0)), f.x), mix(camoHash(i + vec3(0, 1, 0)), camoHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(camoHash(i + vec3(0, 0, 1)), camoHash(i + vec3(1, 0, 1)), f.x), mix(camoHash(i + vec3(0, 1, 1)), camoHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
          .replace('#include <color_fragment>', `#include <color_fragment>
          { float light = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); camoOn = camoAmount * smoothstep(0.012, 0.05, light);   // what is black stays black
            vec3 q = vCamo * vec3(0.75, 0.75, 0.5) + 40.0; float a = camoNoise(q) * 0.7 + camoNoise(q * 2.7) * 0.3, b = camoNoise(q * 0.9 + 17.0) * 0.7 + camoNoise(q * 3.1) * 0.3;
            vec3 pattern = mix(mix(camoOne, camoTwo, smoothstep(0.53, 0.555, a)), camoThree, smoothstep(0.55, 0.575, b));
            diffuseColor.rgb = mix(diffuseColor.rgb, pattern * (0.7 + 0.45 * smoothstep(0.02, 0.7, light)), camoOn); }`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.82, camoOn);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.05, camoOn);');
      };
      m.customProgramCacheKey = () => key + ':camo'; m.needsUpdate = true;
    });
  }
  function colors(level) {
    const set = COLORS[level]; paint.amount.value = set ? 1 : 0;
    if (set) [paint.one, paint.two, paint.three].forEach((one, i) => one.value.set(set[i]));
    wear();
  }

  // ---------- On the screen ----------
  const box = document.createElement('div'); box.id = 'kit'; box.dir = language.dir;
  box.innerHTML = `<section data-row="special" hidden><span><b>Z</b> <u></u></span><em></em><i></i></section><section data-row="jam"><span><b>J</b> <u>${tr`שיבוש`}</u></span><em></em><i></i></section><section data-row="flares" hidden><span><b>X</b> <u>${tr`נורים`}</u></span><em></em><i></i></section>`;
  document.getElementById('missiles').after(box);
  const rows = Object.fromEntries([...box.children].map((e) => [e.dataset.row, { e, name: e.querySelector('u'), words: e.querySelector('em'), bar: e.querySelector('i'), old: '' }]));
  function line(row, words, state, full) {
    const key = words + state; if (row.old !== key) { row.old = key; row.words.textContent = words; row.e.dataset.state = state; }
    row.bar.style.transform = `scaleX(${clamp(full, 0, 1).toFixed(3)})`;
  }
  let shown = '';
  function draw() {
    const name = kind(), flares = gunship.flaring(), look = `${name}|${flares > 0}|${!!hangar.spec.rockets}|${on}`;
    if (look !== shown) {
      shown = look; rows.special.e.hidden = !name; if (name) rows.special.name.textContent = WEAPONS[name].name;
      rows.flares.e.hidden = !flares || !!hangar.spec.rockets;       // the attack helicopter has its own meter
      document.body.classList.toggle('special', on); document.body.classList.toggle('flares', flares > 0); document.body.classList.toggle('has-special', !!name);
    }
    const ready = tr`מוכן`;
    if (name) line(rows.special, `${left()}/${most()}`, on ? 'on' : left() ? 'ok' : 'none', wait > 0 ? 1 - wait / SETTINGS[name].wait : left() / most());
    line(rows.jam, active > 0 ? tr`פועל ${Math.ceil(active)}` : cool > 0 ? String(Math.ceil(cool)) : ready, active > 0 ? 'on' : cool > 0 ? 'wait' : 'ok', active > 0 ? active / (battle() ? SETTINGS.jam.friends : SETTINGS.jam.lasts) : 1 - cool / jammed);
    if (flares && !hangar.spec.rockets) line(rows.flares, gunship.cool > 0 ? String(Math.ceil(gunship.cool)) : ready, gunship.cool > 0 ? 'wait' : 'ok', 1 - gunship.cool / flares);
  }

  return {
    SETTINGS, WEAPONS, TEXT, reset, choose, fire, jam, update, mark, refill, buy, clear, look, locks, wear, colors, release, get on() { return on; }, get kind() { return kind(); }, get left() { return left(); }, get most() { return most(); }, get bought() { return bought; },
    get cool() { return cool; }, get active() { return active; }, get bombs() { return bombs; }, get jammed() { return jammed; }, set jammed(n) { jammed = n; cool = Math.min(cool, n); }
  };
};
