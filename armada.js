// The big enemies at sea: a red destroyer, from which the hunters take off, and a tanker plane high above the sea that repairs hunters.
// Here is everything about them except the shooting itself (threat.js shoots for the guns and flies the hunters).
// The boats, the bullets and the missiles find them through reds.js, so every weapon works on them.
// Their way depends only on their number and age, so with friends a few numbers of the host are enough (see guard.js).
window.createArmada = function createArmada(parts) {
  'use strict';
  const { scene, materials, city, reds, threat, explosion, sound, money, landing, plane } = parts;   // threat: a function
  const { clamp, damp, smoothstep, degToRad, randFloat: between } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at);

  // ---------- All settings ----------
  const SETTINGS = {
    wave: 3, stars: 3,                   // they come from this wave of boats, or with so many stars of danger
    first: { ship: 4, fuel: 30 },        // seconds until the first one, after that
    rest: { ship: 180, fuel: 150 },      // seconds until the next one, after I destroyed one
    ship: {
      spots: [[-5200, 4300, 1], [-5300, 200, 1], [-5200, -5700, -1]],   // x, z, and 1 = it comes from the south, -1 = from the north
      far: 1300, sails: 70, sinks: 26,   // metres and seconds until it stops; seconds until it is under the water
      gun: 45, tower: 100, bullet: 0.5,  // health; how much of a bullet they feel (a missile takes 50)
      prize: 1200, few: 0.35, slow: 2.2  // after it sank: this part of the hunters, and this many times slower
    },
    fuel: { middle: [-6600, 1250, 1400], radius: 1700, speed: 92, health: 90, bullet: 0.6, falls: 7, prize: 800, blast: 330 },   // blast: hunters this near fall with it
    sign: 7500
  };
  const TEXT = {
    ship: tr`משחתת אויב`, fuel: tr`מטוס תדלוק של האויב`, tower: tr`המגדל`,
    comeShip: tr`משחתת אויב בים! ממנה ממריאים הציידים. קודם התותחים, ואז המגדל`, comeFuel: tr`מטוס תדלוק של האויב באוויר! הוא מתקן ציידים פגועים`,
    gun: (n) => tr`תותח הושמד! נשארו ${n}`, last: tr`כל התותחים הושמדו! עכשיו המגדל`, sunk: tr`המשחתת טובעת! ל־3 דקות יהיו פחות ציידים`, down: tr`מטוס התדלוק של האויב נפל! הציידים יתעייפו מהר`
  };
  const FIRST = 2000000, GUNS = [[0, 15.5, -86], [0, 20.5, -58], [-11, 14, 48], [11, 14, 48]], TOWER = [0, 31, 0];

  // ---------- Who is here now ----------
  let ship = null, fuel = null, number = 0, began = false, wait = { ship: 0, fuel: 0 }, harmed = new Map(), later = [], beat = 0;
  const spot = vector(), push = vector(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), turn = new THREE.Quaternion();
  const part = (id, more) => ({ id, base: true, shown: 1, position: vector(), before: vector(), velocity: vector(), heading: 0, health: 1, ...more });
  function addShip(n, at, age = 0) {
    const [x, z, side] = SETTINGS.ship.spots[at], id = FIRST + n * 10; began = true;
    ship = { n, at, x, z, side, heading: side > 0 ? 0 : Math.PI, age, state: 'here', time: 0, position: vector(), velocity: vector(), lean: n % 2 ? 1 : -1 };
    ship.guns = GUNS.map((_, i) => part(id + i, { kind: 'part', gun: i, health: SETTINGS.ship.gun, box: { wide: 11, long: 15 }, fires: 'ship', slow: 5.5, turn: 0, up: 0.1 }));
    ship.tower = part(id + 4, { kind: 'part', health: SETTINGS.ship.tower, box: { wide: 20, long: 58 }, fires: 'ship', slow: 5.5, launcher: true });
    ship.near = { id: id + 5, kind: 'part', fires: 'boat', slow: 2.2, shown: 1, position: ship.tower.position, velocity: ship.velocity };    // the small gun against planes that come close
    ship.hull = part(id + 6, { kind: 'part', hull: true, box: { wide: 33, long: 262 } });
    placeShip();
  }
  function placeShip() {
    const S = SETTINGS.ship, left = 1 - clamp(ship.age / S.sails, 0, 1);
    ship.position.set(ship.x, 0, ship.z + ship.side * S.far * left * left);
    ship.velocity.set(0, 0, -ship.side * 2 * S.far * left / S.sails);
    const put = (p, [x, y, z], low, high) => { p.before.copy(p.position); p.position.set(ship.position.x + x * ship.side, y, ship.position.z + z * ship.side); p.velocity.copy(ship.velocity); p.heading = ship.heading; p.box.low = low; p.box.high = high; p.top = y + 3; };
    ship.guns.forEach((g, i) => put(g, GUNS[i], GUNS[i][1] - 3, GUNS[i][1] + 7)); put(ship.tower, TOWER, 12, 50); put(ship.hull, [0, 6, 0], -3, 13);
  }
  function addFuel(n, age = 0) {
    began = true;
    fuel = part(FIRST + n * 10 + 7, { n, kind: 'fuel', age, state: 'here', time: 0, health: SETTINGS.fuel.health, box: { wide: 66, long: 58 } });
    placeFuel(); fuel.before.copy(fuel.position);
  }
  function placeFuel() {
    const { middle: [x, y, z], radius, speed } = SETTINGS.fuel, a = 3.4 + fuel.age * speed / radius;
    fuel.before.copy(fuel.position); fuel.heading = a; fuel.position.set(x + Math.cos(a) * radius, y, z - Math.sin(a) * radius); fuel.velocity.set(-Math.sin(a), 0, -Math.cos(a)).multiplyScalar(speed);
    fuel.box.low = y - 6; fuel.box.high = y + 9; fuel.shown = clamp(fuel.age / 3, 0, 1);
  }
  const shipHere = () => !!ship && ship.state === 'here', fuelHere = () => !!fuel && fuel.state === 'here', living = () => ship.guns.filter((g) => g.health > 0);

  // ---------- For the weapons (see reds.js) ----------
  // What can be locked: the guns, and the tower only when no gun is left.
  function targets() {
    const list = [];
    if (shipHere()) { const guns = living(); if (guns.length) list.push(...guns); else list.push(ship.tower); }
    if (fuelHere()) list.push(fuel);
    return list;
  }
  // What stops a bullet: also the hull and the tower.
  const solids = () => [...(shipHere() ? [...living(), ship.tower, ship.hull] : []), ...(fuelHere() ? [fuel] : [])];
  // A hit anywhere on the ship counts for the nearest gun that still works, and then for the tower.
  function harm(b, amount) {
    if (b === fuel) { if (!fuelHere()) return; } else {
      if (!shipHere()) return;
      const guns = living();
      if (!guns.length) b = ship.tower; else if (!guns.includes(b)) b = guns.reduce((x, y) => (x.position.distanceTo(b.hit || b.position) < y.position.distanceTo(b.hit || b.position) ? x : y));
    }
    amount *= amount < 20 ? (b === fuel ? SETTINGS.fuel : SETTINGS.ship).bullet : 1;      // bullets and rockets
    hurt(b, amount);
  }
  function hurt(b, amount) {
    b.health -= amount;
    if (reds.role === 'guest') { harmed.set(b.id, (harmed.get(b.id) || 0) + amount); b.health = Math.max(b.health, 0.5); return; }   // the host decides
    if (b.health <= 0) lost(b);
  }
  // A friend hit it (the host hears this).
  function struck(id, amount) { const b = targets().find((one) => one.id === id); if (b) hurt(b, amount); }

  // ---------- The end of a part, of the ship and of the plane ----------
  const boom = (wait, place, size = false) => later.push({ wait, place: place.clone(), size });
  const around = (place, r, h = r) => spot.copy(place).add(push.set(between(-r, r), between(0, h), between(-r, r)));
  function lost(b) {
    b.health = 0;
    if (b === fuel) { fall(); return; }
    explosion.burst(around(b.position, 1), push.set(0, 12, 0), true); boom(0.25, around(b.position, 5)); boom(0.6, around(b.position, 6), 'rocket');
    if (b === ship.tower) { sink(); return; }
    const n = living().length; landing.say(n ? TEXT.gun(n) : TEXT.last, 3);
  }
  function sink() {
    ship.state = 'sinking'; ship.time = 0; wait.ship = SETTINGS.rest.ship;
    for (let i = 0; i < 9; i++) boom(0.3 + i * 0.55, spot.set(ship.position.x + between(-10, 10), between(12, 32), ship.position.z + between(-105, 105)), i % 3 === 0);
    landing.say(TEXT.sunk, 5); money.pay(TEXT.ship, SETTINGS.ship.prize); sound.play('horn', { place: ship.position, loud: 2.5, rate: 0.5 });
  }
  function fall() {
    fuel.state = 'falling'; fuel.time = 0; wait.fuel = SETTINGS.rest.fuel; fuel.velocity.y = 4;
    for (let i = 0; i < 10; i++) boom(i * 0.07, around(fuel.position, 24, 10), true);
    landing.say(TEXT.down, 4); money.pay(TEXT.fuel, SETTINGS.fuel.prize); threat().boom(fuel.position, SETTINGS.fuel.blast);
  }

  // ---------- Every frame ----------
  const boss = () => reds.role !== 'guest';
  function update(dt) {
    if (boss()) {
      if (!began && (reds.state.wave >= SETTINGS.wave || (threat().on && threat().star >= SETTINGS.stars))) { began = true; wait = { ...SETTINGS.first }; }
      if (began) {
        if (!ship && (wait.ship -= dt) <= 0) { addShip(++number, Math.floor(Math.random() * SETTINGS.ship.spots.length)); greet(ship, TEXT.comeShip); }
        if (!fuel && (wait.fuel -= dt * (parts.thirsty?.() ? 0.5 : 1)) <= 0) { addFuel(++number); greet(fuel, TEXT.comeFuel); }
      }
    } else { if (!ship) wait.ship = Math.max(0, wait.ship - dt); if (!fuel) wait.fuel = Math.max(0, wait.fuel - dt); }
    if (ship) {
      ship.age += dt; if (ship.state === 'here') placeShip(); else if (wait.ship > 0) wait.ship -= dt;
      if (ship.state === 'sinking' && (ship.time += dt) > SETTINGS.ship.sinks) ship = null;
    }
    if (fuel) {
      fuel.age += dt;
      if (fuel.state === 'here') placeFuel(); else {
        wait.fuel -= dt; fuel.time += dt; fuel.velocity.y -= 24 * dt; fuel.velocity.x *= Math.exp(-0.15 * dt); fuel.velocity.z *= Math.exp(-0.15 * dt); fuel.position.addScaledVector(fuel.velocity, dt);
        if (fuel.position.y < 2) { fuel.position.y = 1; for (let i = 0; i < 4; i++) explosion.burst(around(fuel.position, 16, 3), push.set(0, 22, 0), i % 2 === 0); fuel = null; }
      }
    }
    for (const one of later) if ((one.wait -= dt) <= 0) explosion.burst(one.place, push.set(0, 8, 0), one.size);
    later = later.filter((one) => one.wait > 0);
  }
  function greet(who, words) { landing.say(words, 6); sound.play('horn', { onScreen: true, rate: who === ship ? 0.7 : 1.1 }); }
  function clear() { ship = fuel = null; began = false; number = 0; wait = { ship: 0, fuel: 0 }; harmed.clear(); later = []; }

  // ---------- For the friends ----------
  const r = (n) => Math.round(n * 10) / 10;
  const pack = () => [ship ? [ship.n, ship.at, r(ship.age), ship.state === 'here' ? 0 : 1, ...ship.guns.map((g) => r(Math.max(0, g.health))), r(Math.max(0, ship.tower.health))] : 0, fuel ? [fuel.n, r(fuel.age), fuel.state === 'here' ? 0 : 1, r(Math.max(0, fuel.health))] : 0, Math.round(Math.max(0, wait.ship)), Math.round(Math.max(0, wait.fuel)), number, began ? 1 : 0];
  const numbers = (list, long) => Array.isArray(list) && list.length === long && list.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) && Number.isInteger(list[0]) && list[0] >= 0;
  function unpack(d) {
    if (boss() || !Array.isArray(d) || d.length !== 6 || !(d[0] === 0 || numbers(d[0], 9)) || !(d[1] === 0 || numbers(d[1], 4)) || !numbers(d.slice(2), 4)) return;
    const [s, f] = d; number = Math.max(number, d[4]); began = !!d[5];
    if (s && SETTINGS.ship.spots[s[1]] && !(s[3] && (!ship || ship.n !== s[0]))) {
      if (!ship || ship.n !== s[0]) { addShip(s[0], s[1], s[2]); if (s[2] < 5) greet(ship, TEXT.comeShip); }
      if (Math.abs(ship.age - s[2]) > 1.5) ship.age = s[2];
      ship.guns.forEach((g, i) => { if (s[4 + i] <= 0) { if (g.health > 0) lost(g); } else if (g.health > 0) g.health = Math.min(g.health, s[4 + i]); });
      if (s[3] && ship.state === 'here') lost(ship.tower); else ship.tower.health = Math.min(ship.tower.health, Math.max(0.5, s[8]));
    } else if (!s && shipHere()) lost(ship.tower);
    if (f && !(f[2] && (!fuel || fuel.n !== f[0]))) {
      if (!fuel || fuel.n !== f[0]) { addFuel(f[0], f[1]); if (f[1] < 5) greet(fuel, TEXT.comeFuel); }
      if (Math.abs(fuel.age - f[1]) > 1) fuel.age = f[1]; else fuel.age += (f[1] - fuel.age) * 0.2;
      if (f[2] && fuel.state === 'here') lost(fuel); else fuel.health = Math.min(fuel.health, Math.max(0.5, f[3]));
    } else if (!f && fuelHere()) lost(fuel);
    [wait.ship, wait.fuel] = [d[2], d[3]];
    for (const id of harmed.keys()) if (!targets().some((b) => b.id === id)) harmed.delete(id);
  }
  const claims = () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100]));

  // ---------- The shapes ----------
  const { combine } = city.build, GREY = 0x565b66, DARK = 0x2e3139, LIGHT = 0x757b88, RED = 0xb01c14, BLACK = 0x1c1a1c, HOT = 0xff5a30, WHITE = 0xd9cfcb;
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), pipe = (top, low, h, x, y, z, n = 14) => new THREE.CylinderGeometry(top, low, h, n).translate(x, y + h / 2, z);
  const slant = (w, h, d, x, y, z, narrow = 0.8) => new THREE.CylinderGeometry(0.5 * Math.SQRT2 * narrow, 0.5 * Math.SQRT2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(x, y + h / 2, z).toNonIndexed();
  const flat = (list) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); return g; };
  // The outline of the hull, from the front to the back: x, z, height of the deck. The front is high and sharp.
  const EDGE = [[0.6, -133, 18], [8, -112, 16.4], [14, -84, 14], [16.5, -52, 12], [16.5, 112, 12], [13.5, 130, 12]], WATER = [[0.4, -117], [5, -98], [10.5, -76], [14, -48], [14.5, 112], [12, 126]];
  const ring = (t) => { const half = EDGE.map(([x, z, y], i) => [x + (WATER[i][0] - x) * t, y + (-4 - y) * t, z + (WATER[i][1] - z) * t]); return [...half, ...half.map(([x, y, z]) => [-x, y, z]).reverse()]; };
  function walls(from, to) {
    const a = ring(from), b = ring(to), list = [];
    a.forEach((p, i) => { const k = (i + 1) % a.length; list.push(...p, ...b[i], ...a[k], ...a[k], ...b[i], ...b[k]); });
    return flat(list);
  }
  function deck() { const a = ring(0), n = a.length, list = []; for (let i = 0; i < n / 2 - 1; i++) list.push(...a[i], ...a[n - 1 - i], ...a[i + 1], ...a[i + 1], ...a[n - 1 - i], ...a[n - 2 - i]); return flat(list); }
  const hullShape = () => {
    const list = [[walls(0, 0.3), RED, 0.6], [walls(0.3, 0.7), GREY, 0.55], [walls(0.7, 1), 0x5a1512, 0.7], [deck(), DARK, 0.85], [box(13, 6, 17, 0, 12, -58), GREY, 0.55], [box(12.4, 0.8, 16.4, 0, 18, -58), RED, 0.6]];
    // The ramp at the back, from which the hunters take off.
    list.push([new THREE.BoxGeometry(23, 1.2, 62).rotateX(-0.13).translate(0, 16.6, 96), DARK, 0.8], [box(21, 9, 14, 0, 12, 119), GREY, 0.6]);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) list.push([new THREE.BoxGeometry(8.6, 0.3, 1.7).rotateY(s * 0.6).translate(s * 3.4, 0.75, -20 + i * 14).rotateX(-0.13).translate(0, 16.6, 96), RED, 0.6]);
    for (const s of [-1, 1]) for (let z = -48; z < 60; z += 12) list.push([box(0.25, 1.4, 0.25, s * 16.2, 12, z), WHITE, 0.6]);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) list.push([box(0.5, 6.6, 7, s * 15.9, 3.6, 70 + i * 13), RED, 0.6]);
    return combine(list);
  };
  const towerShape = () => {
    const list = [[slant(19, 13, 56, 0, 12, 0), GREY, 0.5], [slant(15, 11, 34, 0, 25, -5), LIGHT, 0.5], [slant(12, 9, 17, 0, 36, -9), GREY, 0.5], [box(14.2, 1.7, 26, 0, 31.5, -7), BLACK, 0.12, 0.6], [box(11.6, 2, 15.4, 0, 40, -9), HOT, 0.3], [box(17.4, 1.5, 47, 0, 18, 0), RED, 0.6]];
    for (const z of [13, 23]) list.push([slant(8, 14, 8, 0, 24, z, 0.75), DARK, 0.6], [box(5.4, 1.2, 5.4, 0, 37.6, z), BLACK, 0.9]);
    list.push([pipe(0.5, 1.3, 26, 0, 45, -9, 8), LIGHT, 0.4, 0.4], [box(12, 0.5, 0.5, 0, 57, -9), LIGHT, 0.4, 0.4], [box(8, 0.5, 0.5, 0, 63, -9), LIGHT, 0.4, 0.4], [box(9, 3.6, 0.7, 0, 50, -11), RED, 0.5]);
    for (const s of [-1, 1]) list.push([new THREE.SphereGeometry(2.3, 14, 10).translate(s * 7, 27.5, 14), WHITE, 0.4], [box(3, 3, 9, s * 8.4, 24.6, 3), DARK, 0.5]);
    return combine(list);
  };
  const gunShape = () => combine([[pipe(4, 4.6, 2.2, 0, -3, 0, 18), DARK, 0.6], [slant(8.6, 4.6, 11, 0, -0.8, 1, 0.72), LIGHT, 0.5], [box(6.4, 0.7, 7.6, 0, 3.7, 1), RED, 0.6]]);
  const barrelShape = () => combine([-1.5, 1.5].flatMap((x) => [[new THREE.CylinderGeometry(0.42, 0.62, 14, 10).rotateX(-Math.PI / 2).translate(x, 0, -9), BLACK, 0.4, 0.5], [new THREE.CylinderGeometry(0.7, 0.7, 1.6, 10).rotateX(-Math.PI / 2).translate(x, 0, -15.5), RED, 0.5]]));
  const fuelShape = () => {
    const list = [[new THREE.CapsuleGeometry(3.1, 42, 8, 22).rotateX(Math.PI / 2), GREY, 0.45], [new THREE.CapsuleGeometry(2.5, 20, 6, 16).rotateX(Math.PI / 2).translate(0, -1.9, 2), RED, 0.5], [box(3.6, 1, 2.2, 0, 1.4, -21.6), BLACK, 0.1, 0.6]];
    const wing = (s, points, y, thick, hex) => { const g = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(s * x, z))); list.push([new THREE.ExtrudeGeometry(g, { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y, 0), hex, 0.5]); };
    for (const s of [-1, 1]) {
      wing(s, [[2, -8], [22, 6], [22, 11], [2, 6]], 0.5, 0.9, DARK); wing(s, [[22, 6], [27, 9.5], [27, 13], [22, 11]], 0.5, 0.8, RED); wing(s, [[0, 19], [9.5, 25], [9.5, 28], [0, 26]], 10.8, 0.5, RED);
      for (const [x, z] of [[9, -2], [16, 3]]) list.push([new THREE.CylinderGeometry(1.5, 1.2, 6, 16).rotateX(-Math.PI / 2).translate(s * x, -1.9, z), LIGHT, 0.4], [new THREE.CylinderGeometry(1.25, 1.25, 0.4, 16).rotateX(-Math.PI / 2).translate(s * x, -1.9, z - 3), BLACK, 0.8]);
      list.push([new THREE.CylinderGeometry(0.3, 0.3, 24, 6).rotateX(Math.PI / 2 - 0.2).translate(s * 19, -3.4, 20), BLACK, 0.8], [new THREE.ConeGeometry(1.3, 2, 12, 1, true).rotateX(-Math.PI / 2).translate(s * 19, -5.9, 32), HOT, 0.6]);
    }
    list.push([new THREE.ExtrudeGeometry(new THREE.Shape([[16, 2], [22.5, 11], [27, 11], [25, 2]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.8, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.4, 0, 0), RED, 0.5]);
    return combine(list);
  };
  const steel = materials.solid('armada', { vertexColors: true, side: THREE.DoubleSide }), burnt = materials.solid('armada-burnt', { vertexColors: true, color: 0x353030, side: THREE.DoubleSide });
  const make = (shape, to) => { const mesh = new THREE.Mesh(shape, steel); mesh.receiveShadow = true; mesh.userData.shadow = 0; to.add(mesh); return mesh; };
  const vessel = new THREE.Group(), body = make(hullShape(), vessel), tower = make(towerShape(), vessel), gunOne = gunShape(), barrelOne = barrelShape();
  const turrets = GUNS.map(([x, y, z]) => { const group = new THREE.Group(), base = make(gunOne, group), barrel = make(barrelOne, group); barrel.position.set(0, 1.4, -2); group.position.set(x, y, z); vessel.add(group); return { group, base, barrel }; });
  const bird = new THREE.Group(); const plane3d = make(fuelShape(), bird); bird.scale.setScalar(1.2);
  vessel.visible = bird.visible = false; scene.add(vessel, bird);
  // White water around the ship.
  const time = { value: 0 }, moving = { value: 1 };
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(240, 560, 2, 8).rotateX(-Math.PI / 2).translate(0, 0, 140), materials.extend(new THREE.MeshStandardMaterial({ color: 0xf2f7f8, roughness: 0.9, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'armada-foam', {
    uniforms: { foamTime: time, foamMoves: moving }, vertexHead: 'varying vec2 vFoam;', vertex: 'vFoam = position.xz;', head: 'varying vec2 vFoam; uniform float foamTime, foamMoves;',
    color: `
      float back = vFoam.y + 124.0, aside = abs(vFoam.x), t = back / 540.0; vec2 on = vec2(vFoam.x, vFoam.y - foamTime * 7.0);
      float n = texture2D(noiseMap, on / 41.0).g * 0.5 + texture2D(noiseMap, on / 12.0).b * 0.25 + texture2D(noiseMap, on / 21.0 + 0.4).g * 0.25;
      float body = 15.0 * smoothstep(0.0, 70.0, back), beside = exp(-pow(max(0.0, aside - body) / (2.5 + back * 0.01), 2.0)) * step(back, 252.0) * 0.7;
      float arms = exp(-pow((aside - back * 0.22 - 3.0) / (2.0 + back * 0.02), 2.0)) * (1.0 - smoothstep(0.3, 0.95, t)) * 0.75 * foamMoves;
      float middle = smoothstep(18.0 + back * 0.02, 4.0, aside) * smoothstep(246.0, 256.0, back) * (1.0 - smoothstep(0.55, 1.0, t)) * foamMoves;
      diffuseColor.a = clamp(smoothstep(0.3, 0.8, (beside + arms + middle) * (0.4 + n)) * smoothstep(0.0, 8.0, back), 0.0, 0.88);`, rough: ''
  }));
  foam.renderOrder = 1; foam.position.y = 0.75; foam.visible = false; scene.add(foam);

  // ---------- Drawing ----------
  function draw(dt, clock) {
    time.value = clock % 3600; vessel.visible = !!ship; bird.visible = !!fuel; foam.visible = shipHere();
    const smoke = (beat -= dt) <= 0; if (smoke) beat = 0.16;
    if (ship) {
      const t = ship.state === 'sinking' ? clamp(ship.time / SETTINGS.ship.sinks, 0, 1) : 0, deep = smoothstep(t, 0.1, 1);
      vessel.position.copy(ship.position); vessel.position.y = Math.sin(clock * 0.5) * 0.35 - deep * deep * 82;
      vessel.rotation.set(0.3 * smoothstep(t, 0.05, 0.85), ship.heading, ship.lean * 0.42 * smoothstep(t, 0, 0.7) + Math.sin(clock * 0.37) * 0.006, 'YXZ'); vessel.updateMatrixWorld();
      foam.position.x = ship.position.x; foam.position.z = ship.position.z; foam.rotation.y = ship.heading; moving.value = clamp(ship.velocity.length() / 14, 0.12, 1);
      const black = ship.tower.health <= 0 ? burnt : steel; if (tower.material !== black) tower.material = black;
      ship.guns.forEach((g, i) => {
        const { group, base, barrel } = turrets[i], works = g.health > 0, material = works ? steel : burnt; if (base.material !== material) base.material = barrel.material = material;
        // The guns that work turn towards the plane that they shoot at.
        let to = i < 2 ? 0 : Math.PI, up = 0.1; const aimed = threat().guns.get(g.id)?.target;
        if (!works) { to = g.turn; up = -0.22; } else if (aimed) { push.subVectors(aimed.position, g.position); if (push.length() < 2600) { to = Math.atan2(-push.x, -push.z) - ship.heading; up = clamp(Math.atan2(push.y, Math.hypot(push.x, push.z)), 0, 1.2); } }
        g.turn += Math.atan2(Math.sin(to - g.turn), Math.cos(to - g.turn)) * (1 - Math.exp(-2.5 * dt)); g.up = damp(g.up, up, 3, dt); group.rotation.y = g.turn; barrel.rotation.x = g.up;
        if (smoke && !works && t < 0.75) explosion.blaze(group.getWorldPosition(spot).add(push.set(between(-2, 2), 2, between(-2, 2))), t ? 2.4 : 1.7);
      });
      if (smoke && ship.tower.health < SETTINGS.ship.tower * 0.6 && t < 0.7) explosion.blaze(tower.localToWorld(spot.set(between(-5, 5), between(20, 38), between(-14, 18))), t ? 3.4 : 2.4);
    }
    if (fuel) {
      const falling = fuel.state !== 'here'; bird.position.copy(fuel.position);
      plane3d.renderOrder = fuel.position.y > 1110 ? 1002 : 0;           // above the clouds: drawn after them, so they do not cover it (see clouds.js)
      bird.rotation.set(falling ? Math.max(-1.1, Math.atan2(fuel.velocity.y, 90)) : 0, fuel.heading, falling ? 0.42 + fuel.time * 0.75 : 0.42, 'YXZ');
      if (smoke && (falling || fuel.health < SETTINGS.fuel.health * 0.6)) { bird.updateMatrixWorld(); for (const x of falling ? [-14, 0, 12] : [9]) explosion.blaze(bird.localToWorld(spot.set(x, 0, 4)), falling ? 3 : 1.5); }
    }
  }

  // ---------- Signs on the screen: red, never cyan like ours ----------
  const holder = document.getElementById('marks'), seen = vector(), sign = () => { const e = document.createElement('div'); e.className = 'armada'; e.hidden = true; e.innerHTML = `<i></i><span dir="${language.dir}"></span>`; holder.append(e); return { e, text: e.lastChild, words: '' }; };
  const signs = { ship: sign(), fuel: sign(), parts: [0, 1, 2, 3].map(sign) }; for (const one of signs.parts) one.text.hidden = true;
  function show(one, x, y, z, words, camera, most) {
    let on = words !== null;
    if (on) {
      seen.set(x, y, z); const far = seen.distanceTo(camera.position); seen.applyMatrix4(camera.matrixWorldInverse); on = far < most && seen.z < -1; seen.applyMatrix4(camera.projectionMatrix); on = on && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92;
      if (on) {
        if (words) { words += ` · ${far < 1000 ? tr`${Math.round(far / 10) * 10} מ'` : tr`${(far / 1000).toFixed(1)} ק"מ`}`; if (one.words !== words) one.text.textContent = one.words = words; }
        one.e.style.transform = `translate(${((seen.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - seen.y) / 2 * innerHeight).toFixed(1)}px)`; one.e.firstChild.style.transform = 'rotate(3.14rad)';
      }
    }
    if (one.e.hidden === on) one.e.hidden = !on;
  }
  function mark(camera, hidden) {
    const here = shipHere() && !hidden, guns = here ? living() : [], p = here ? ship.position : seen;
    show(signs.ship, p.x, 78, p.z, !here ? null : `${TEXT.ship} · ${guns.length ? tr`תותחים ${guns.length} מתוך ${GUNS.length}` : `${TEXT.tower} ${Math.ceil(ship.tower.health / SETTINGS.ship.tower * 100)}%`}`, camera, SETTINGS.sign);
    signs.parts.forEach((one, i) => { const g = here && ship.guns[i].health > 0 ? ship.guns[i].position : null; show(one, g ? g.x : 0, g ? g.y + 9 : 0, g ? g.z : 0, g ? '' : null, camera, 1900); });
    const f = fuelHere() && !hidden ? fuel.position : null; show(signs.fuel, f ? f.x : 0, f ? f.y + 16 : 0, f ? f.z : 0, f ? `${TEXT.fuel} ${Math.ceil(fuel.health / SETTINGS.fuel.health * 100)}%` : null, camera, SETTINGS.sign);
  }

  return {
    SETTINGS, TEXT, update, draw, mark, clear, harm, struck, claims, pack, unpack, addShip, addFuel, solids,
    get targets() { return targets(); },
    // Who shoots now (see threat.js).
    get shooters() { return shipHere() ? [...living(), ship.tower, ship.near] : []; },
    get dots() { return [shipHere() && { kind: 'ship', position: ship.position, heading: ship.heading }, fuelHere() && { kind: 'fuel', position: fuel.position, heading: -fuel.heading }].filter(Boolean); },
    get ship() { return ship; }, get fuel() { return fuel; }, get shipHere() { return shipHere(); }, get fuelHere() { return fuelHere(); }, get wait() { return wait; },
    get few() { return began && !shipHere() && wait.ship > 0 && number > 0 && (!!ship || wait.ship > SETTINGS.first.ship); },     // the ship sank: fewer hunters
    get dry() { return began && !fuelHere() && (!!fuel || wait.fuel > SETTINGS.first.fuel); },                             // no fuel for the hunters
    ramp: (out) => out.set(ship.position.x, 24, ship.position.z + 128 * ship.side)
  };
};
