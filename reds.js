// "The reds": boats and ships that come from the sea, and people who jump out and run into the city.
// Only the rules are here: where everybody is and what happens to them. How it looks and sounds is in redsview.js.
// Every boat and person has its own number and all chance comes from one seed, so that later
// two computers can play the same attack.
window.createReds = function createReds(parts) {
  'use strict';
  const { city, seed = 2207 } = parts;
  const { clamp, damp } = THREE.MathUtils;

  // ---------- All settings ----------
  const SETTINGS = {
    first: 120, quiet: 45,           // seconds before the first wave, and between waves
    again: 45,                       // after R there are at least this many seconds before a new wave
    most: 60,                        // people at the same time, those in the boats included
    // Metres, metres a second, hits (a bullet is 1), people, dollars. far: where it starts, west of the beach.
    kinds: {
      raft: { long: 8, wide: 3.4, high: 2.4, speed: 15, turn: 0.7, health: 7, crew: 4, prize: 50, far: 1700, sinks: 5 },
      boat: { long: 15, wide: 5, high: 4, speed: 11.5, turn: 0.45, health: 28, crew: 8, prize: 120, far: 1500, sinks: 8 },
      ship: { long: 90, wide: 15, high: 17, speed: 9, turn: 0.1, health: 130, crew: 0, prize: 600, far: 1900, sinks: 18 }
    },
    missile: 50, shipBullet: 0.25,   // what a missile takes, and a bullet from a ship
    ship: { stops: 950, first: 15, every: 32 }, // metres from the beach; seconds until it sends a small boat, and between them
    person: { speed: [3.7, 5.2], prize: 15, touch: 1.7, close: 3.6 }, // close: a bullet on the ground this near is enough, metres
    blast: 13,                       // a missile on the ground stops everybody this near
    jump: 0.35,                      // seconds between two people who jump out
    faster: [0.04, 1.35],            // every wave is this much faster, up to
    bonus: [100, 50, 500],           // when nobody got through: always, more for each wave, the most
    streets: 108,                    // further from the sea than this = got into the city
    inside: [5, 11],                 // seconds until they are gone between the buildings
    empty: 40                        // seconds that an empty boat stays on the beach
  };
  const vector = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const { MARINA, breakwaters } = city.coast;

  let random, boats, people, events, number, wave, wait, through, down, waveThrough, waveDown, running, plan;
  const any = (a, b) => a + random() * (b - a);
  // role: alone, or in a room: host (decides everything) or guest (see the end of this file, and guard.js).
  let role = 'alone', extra = 0, quiet = SETTINGS.quiet, by = '';
  const watcher = { heard: null, busy: () => false };              // busy: something else of this wave still flies (see raid.js)
  const tell = (kind, what = {}) => { const event = { kind, by, ...what }; events.push(event); if (watcher.heard) watcher.heard(event); };

  // ---------- Where they can land: the openings between the breakwaters ----------
  const zones = [];
  {
    const walls = breakwaters.filter(([x0, , x1]) => x0 === x1 && x0 === -150).map(([, z0, , z1]) => [Math.min(z0, z1), Math.max(z0, z1)]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < walls.length; i++) {
      const from = walls[i - 1][1], to = walls[i][0], z = (from + to) / 2;
      if (to - from < 110 || to - from > 330 || z < -3800 || z > 3300 || (z > MARINA[0] - 260 && z < MARINA[1] + 260)) continue;
      zones.push({ z, half: (to - from) / 2 - 22, where: z < -1700 ? 'north' : z < 900 ? 'middle' : 'south' });
    }
  }

  // ---------- The way around the buildings ----------
  // A map of small squares from the water to the second road. Every square knows the shortest way in.
  const CELL = 4, WIDE = 61, LONG = 141, GOAL = 236;
  function mapOf(zone) {
    if (zone.map) return zone.map;
    const left = zone.z - CELL * (LONG - 1) / 2, far = new Float32Array(WIDE * LONG).fill(Infinity), way = new Float32Array(WIDE * LONG * 2), spot = { x: 0, y: 1, z: 0 };
    const free = new Uint8Array(WIDE * LONG);
    for (let j = 0; j < LONG; j++) for (let i = 0; i < WIDE; i++) { spot.x = i * CELL; spot.z = left + j * CELL; free[j * WIDE + i] = city.solidAt(spot, 1.6) ? 0 : 1; }
    let edge = [];
    for (let j = 0; j < LONG; j++) for (let i = 0; i < WIDE; i++) if (i * CELL >= GOAL && free[j * WIDE + i]) { far[j * WIDE + i] = 0; edge.push(j * WIDE + i); }
    while (edge.length) {                                          // from the goal back to the sea
      const next = new Set();
      for (const at of edge) {
        const i = at % WIDE, j = (at - i) / WIDE;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const u = i + di, v = j + dj, to = v * WIDE + u;
          if ((!di && !dj) || u < 0 || v < 0 || u >= WIDE || v >= LONG || !free[to]) continue;
          if (di && dj && (!free[j * WIDE + u] || !free[v * WIDE + i])) continue; // not across a corner
          const d = far[at] + Math.hypot(di, dj);
          if (d < far[to] - 1e-4) { far[to] = d; way[to * 2] = -di; way[to * 2 + 1] = -dj; next.add(to); }
        }
      }
      edge = [...next];
    }
    return (zone.map = { left, free, far, way });
  }
  function wayAt(zone, x, z, out) {
    const { left, far, way } = mapOf(zone), i = clamp(Math.round(x / CELL), 0, WIDE - 1), j = clamp(Math.round((z - left) / CELL), 0, LONG - 1), at = j * WIDE + i;
    if (far[at] === Infinity) return out.set(1, 0, 0);
    if (far[at] === 0) return out.set(1, 0, 0);
    // Look a few squares ahead, so they run in a line and not in steps.
    let u = i, v = j;
    for (let k = 0; k < 4; k++) { const n = v * WIDE + u; if (!far[n]) break; u += way[n * 2]; v += way[n * 2 + 1]; }
    out.set(u * CELL - x, 0, left + v * CELL - z);
    return out.lengthSq() > 0.01 ? out.normalize() : out.set(1, 0, 0);
  }

  // ---------- Waves ----------
  const crowd = () => people.filter((p) => p.state !== 'hit').length;
  function planOf(n) {
    const big = Math.min(4, Math.floor(n / 2)), small = Math.min(5, 2 + Math.floor((n - 1) / 2)), list = [];
    for (let i = 0; i < Math.max(big, small); i++) { if (i < small) list.push('raft'); if (i < big) list.push('boat'); }
    return { list, ship: n % (parts.fewer?.() ? 6 : 3) === 0, speed: Math.min(SETTINGS.faster[1], 1 + SETTINGS.faster[0] * (n - 1)), sides: n >= 4 ? 2 : 1 };
  }
  function begin(at) {
    wave++; running = true; waveThrough = waveDown = 0; plan = planOf(wave + extra);
    // The first wave comes to the north, near the airport.
    const from = wave === 1 ? zones.filter((z) => z.where === 'north') : zones;
    const first = at ?? zones.indexOf(from[Math.floor(random() * from.length)]);
    const other = plan.sides > 1 ? (zones[first + 1] && Math.abs(zones[first + 1].z - zones[first].z) < 900 ? first + 1 : Math.max(0, first - 1)) : first;
    plan.zones = [zones[first], zones[other]];
    const count = [0, 0], many = plan.zones.map((_, side) => plan.list.filter((__, i) => i % plan.sides === side).length);
    plan.list.forEach((kind, i) => {
      const side = i % plan.sides, zone = plan.zones[side], row = count[side]++, across = row - (many[side] - 1) / 2;
      launch(kind, zone, -SETTINGS.kinds[kind].far - row * 25 - any(0, 60), zone.z + across * 55, clamp(across * 19, -zone.half, zone.half));
    });
    if (plan.ship) launch('ship', plan.zones[0], -SETTINGS.kinds.ship.far, plan.zones[0].z + 240, 0);
    tell('wave', { wave, where: plan.zones[0].where, ship: plan.ship, place: vector(-1500, 2, plan.zones[0].z) });
  }
  // aside: how far from the middle of the opening it lands.
  function launch(kind, zone, x, z, aside) {
    const K = SETTINGS.kinds[kind], y = K.high * 0.45;
    const boat = {
      id: ++number, kind, zone, state: 'coming', time: 0, shown: 0, health: K.health, speed: K.speed * plan.speed * (kind === 'ship' ? 1 : any(0.94, 1.06)), now: 0,
      position: vector(x, y, z), before: vector(x, y, z), velocity: vector(), heading: -Math.PI / 2, lean: any(-1, 1), crew: [], next: 0, aside,
      path: kind === 'ship' ? [[-SETTINGS.ship.stops, z]] : [[-320, zone.z + aside], [-K.long * 0.32, zone.z + aside]]
    };
    boat.now = boat.speed;
    for (let i = 0; i < K.crew && crowd() < SETTINGS.most; i++) {
      const person = {
        id: ++number, boat, seat: i, zone, state: 'aboard', time: 0, shown: 1, position: vector(x, 0, z), velocity: vector(), from: vector(), heading: 0, chest: { position: vector(), velocity: null },
        speed: any(...SETTINGS.person.speed) * Math.sqrt(plan.speed), pace: any(0, 6.3), drift: any(-0.75, 0.75), look: random(), counted: false, stay: any(...SETTINGS.inside)
      };
      person.chest.velocity = person.velocity;
      boat.crew.push(person); people.push(person);
    }
    boats.push(boat);
    return boat;
  }

  // ---------- Every frame ----------
  const go = vector(), step = vector();
  function moveBoat(b, dt) {
    const K = SETTINGS.kinds[b.kind];
    b.time += dt; b.before.copy(b.position);
    b.shown = Math.min(1, b.shown + dt / 3);
    if (b.state === 'coming') {
      const [x, z] = b.path[0], dx = x - b.position.x, dz = z - b.position.z, far = Math.hypot(dx, dz), last = b.path.length === 1;
      if (far < (last ? Math.max(1, b.now * dt * 1.5) : 40)) {
        if (!last) b.path.shift();
        else if (b.kind === 'ship') { b.state = 'waiting'; b.time = 0; b.next = SETTINGS.ship.first; }
        else { b.state = 'landing'; b.time = b.next = 0; tell('landed', { boat: b }); }
      }
      let turn = Math.atan2(-dx, -dz) - b.heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      b.heading += clamp(turn, -K.turn * dt, K.turn * dt);
      b.now = damp(b.now, last ? Math.min(b.speed, Math.max(2, far * (b.kind === 'ship' ? 0.1 : 0.45))) : b.speed, 2, dt);
    } else b.now = damp(b.now, 0, b.state === 'landing' || b.state === 'empty' ? 6 : 0.5, dt);
    b.velocity.set(-Math.sin(b.heading), 0, -Math.cos(b.heading)).multiplyScalar(b.now);
    b.position.addScaledVector(b.velocity, dt);

    if (b.state === 'waiting' && (b.next -= dt) <= 0) {              // the ship sends small boats until it sinks
      b.next = SETTINGS.ship.every;
      if (crowd() + SETTINGS.kinds.raft.crew <= SETTINGS.most) {
        const sent = launch('raft', b.zone, b.position.x + 26, b.position.z - 8, clamp(any(-1, 1) * b.zone.half, -60, 60));
        tell('sent', { boat: sent, ship: b });
      }
    } else if (b.state === 'landing') {
      b.next -= dt;
      const person = b.crew.find((p) => p.state === 'aboard');
      if (!person) { b.state = 'empty'; b.time = 0; } else if (b.next <= 0) {
        b.next = SETTINGS.jump; person.state = 'jump'; person.time = 0; person.from.copy(seat(person, step));
        person.velocity.set(6, 0, (person.seat % 2 ? 1 : -1) * any(1, 3));
      }
    } else if (b.state === 'empty' && b.time > SETTINGS.empty) b.shown = Math.max(0, 1 - (b.time - SETTINGS.empty) / 2);
    else if (b.state === 'sinking') b.shown = 1;
    if ((b.state === 'empty' && b.shown <= 0) || (b.state === 'sinking' && b.time > K.sinks)) b.gone = true;
  }
  // Where a person sits, on flat water.
  const SEATS = { raft: [[-0.75, 0.5, -0.9], [0.75, 0.5, -0.9], [-0.75, 0.5, 1.1], [0.75, 0.5, 1.1]], boat: Array.from({ length: 8 }, (_, i) => [i % 2 ? 1.2 : -1.2, 1.25, -4.2 + Math.floor(i / 2) * 1.7]) };
  function seat(p, out) {
    const [x, y, z] = SEATS[p.boat.kind][p.seat], { heading: h, position: q } = p.boat, cos = Math.cos(h), sin = Math.sin(h);
    return out.set(q.x + x * cos + z * sin, y, q.z - x * sin + z * cos);
  }
  function movePerson(p, dt) {
    p.time += dt;
    if (p.state === 'aboard') { seat(p, p.position); p.heading = p.boat.heading; p.velocity.copy(p.boat.velocity); }
    else if (p.state === 'jump') {
      const t = Math.min(1, p.time / 0.6);
      p.position.copy(p.from).addScaledVector(p.velocity, t * 0.6); p.position.y = p.from.y * (1 - t) + 2.6 * t * (1 - t);
      p.heading = Math.atan2(-p.velocity.x, -p.velocity.z);
      if (t >= 1) { p.state = 'run'; p.time = 0; p.position.y = 0; }
    } else if (p.state === 'run') {
      wayAt(p.zone, p.position.x, p.position.z, go);
      if (p.position.x < 56) go.z += p.drift * (1 - p.position.x / 60);                      // they spread out on the sand
      for (const q of people) {                                                              // and keep a little apart
        if (q === p || q.state !== 'run') continue;
        const dx = p.position.x - q.position.x, dz = p.position.z - q.position.z, d = Math.hypot(dx, dz);
        if (d < 2.6 && d > 0.01) { go.x += dx / d * (1 - d / 2.6) * 0.7; go.z += dz / d * (1 - d / 2.6) * 0.7; }
      }
      go.normalize().multiplyScalar(p.position.x < 6 ? p.speed * 0.6 : p.speed);               // slower in the water
      p.velocity.x = damp(p.velocity.x, go.x, 5, dt); p.velocity.z = damp(p.velocity.z, go.z, 5, dt); p.velocity.y = 0;
      step.copy(p.position).addScaledVector(p.velocity, dt); step.y = 1;
      if (city.solidAt(step, 0.5)) {                                                         // along the wall, never through it
        step.x = p.position.x;
        if (city.solidAt(step, 0.5)) { step.z = p.position.z; step.x = p.position.x + p.velocity.x * dt; if (city.solidAt(step, 0.5)) step.x = p.position.x; }
      }
      p.position.set(step.x, 0, step.z);
      const speed = Math.hypot(p.velocity.x, p.velocity.z);
      if (speed > 0.3) p.heading = Math.atan2(-p.velocity.x, -p.velocity.z);
      p.pace += speed * dt * 1.75;
      if (!p.counted && p.position.x > SETTINGS.streets) { p.counted = true; p.time = 0; through++; waveThrough++; tell('through', { person: p }); }
      if (p.counted && !p.leaving) {
        step.copy(p.position).setY(1);
        if (p.position.x > GOAL - 6 || p.time > p.stay + 8 || (p.time > p.stay && city.solidAt(step, 3))) p.leaving = true;
      }
      if (p.leaving && (p.shown -= dt * 2) <= 0) p.gone = true;
    } else if (p.state === 'hit' && p.time > 3.2) p.gone = true;
    p.chest.position.copy(p.position).setY(p.position.y + 1.2);
  }
  let held = false;                                                  // a boss is here, or I am in the enemy land: no waves (see bosses.js)
  function hold(on) { held = on; if (on && role !== 'guest') { for (const b of boats) b.gone = true; for (const p of people) p.gone = true; boats = []; people = []; running = false; } }
  // Go on from a wave that I reached before.
  function jump(n) { wave = n; running = false; boats = []; people = []; waveThrough = waveDown = 0; plan = planOf(n + 1); }
  function update(dt) {
    if (dt <= 0) return;
    if (role === 'guest') { follow(dt); return; }
    if (!running && !held && (wait -= dt) <= 0 && zones.length) begin();
    for (const b of [...boats]) moveBoat(b, dt);
    for (const p of people) movePerson(p, dt);
    boats = boats.filter((b) => !b.gone); people = people.filter((p) => !p.gone);
    if (running && !watcher.busy() && !boats.some((b) => b.state !== 'empty' && b.state !== 'sinking') && !people.some((p) => p.state !== 'hit' && !p.counted)) {
      running = false; wait = quiet;
      const [always, more, most] = SETTINGS.bonus;
      tell('end', { wave, through: waveThrough, down: waveDown, bonus: waveThrough ? 0 : Math.min(most, always + more * wave) });
    }
  }

  // ---------- Being hit ----------
  const alive = (b) => b.state !== 'sinking' && b.state !== 'empty';
  function fall(p, way) {
    if (p.state === 'hit') return;
    const sank = p.state === 'aboard';
    p.state = 'hit'; p.time = 0; p.side = way ? Math.atan2(-way.x, -way.z) : p.heading; down++; waveDown++;
    if (role === 'guest' && !sank) claimed.add(p.id);                // tell the host
    if (sank) p.gone = true;                                          // went down with the boat
    tell('down', { person: p, prize: SETTINGS.person.prize });
  }
  function harm(b, amount, place) {
    if (b.base) { b.hit = place; more.harm(b, amount); return; }
    if (!alive(b)) return;
    b.health -= amount;
    tell('damage', { boat: b, place, amount });
    if (role === 'guest') { harmed.set(b.id, (harmed.get(b.id) || 0) + amount); b.health = Math.max(b.health, 0.5); return; } // the host decides when it sinks
    if (b.health > 0) return;
    sink(b);
  }
  function sink(b) {
    b.state = 'sinking'; b.time = 0;
    for (const p of b.crew) if (p.state === 'aboard') fall(p);
    tell('sunk', { boat: b, prize: SETTINGS.kinds[b.kind].prize });
  }
  // Does the way from one place to another go through a boat (made larger by margin)? The part of the way until it, or null.
  const sides = [], owner = (id) => sides[Math.floor(id / 1000000) - 2];  // who looks after the parts with these numbers
  const more = { solids: () => sides.flatMap((one) => one.solids()), get targets() { return sides.flatMap((one) => one.targets); }, harm: (b, amount) => (b.side || sides[0]).harm(b, amount), claims: () => Object.assign({}, ...sides.map((one) => one.claims())) };                                                   // the big enemies (see armada.js): they have a box of their own
  function through3(b, from, to, margin) {
    if (b.through) return b.through(from, to, margin);
    const K = b.box || SETTINGS.kinds[b.kind], cos = Math.cos(b.heading), sin = Math.sin(b.heading), local = (p) => {
      const x = p.x - b.position.x, z = p.z - b.position.z; return [x * cos - z * sin, p.y, x * sin + z * cos];
    };
    const a = local(from), c = local(to), low = [-K.wide / 2 - margin, (K.low ?? -2) - margin, -K.long / 2 - margin], high = [K.wide / 2 + margin, K.high + margin, K.long / 2 + margin];
    let enter = 0, leave = 1;
    for (let i = 0; i < 3; i++) {
      const d = c[i] - a[i];
      if (Math.abs(d) < 1e-9) { if (a[i] < low[i] || a[i] > high[i]) return null; continue; }
      const p = (low[i] - a[i]) / d, q = (high[i] - a[i]) / d;
      enter = Math.max(enter, Math.min(p, q)); leave = Math.min(leave, Math.max(p, q));
      if (enter > leave) return null;
    }
    return enter;
  }
  function boatOn(from, to, margin, all = false) {
    let found = null, best = Infinity;
    for (const b of [...boats, ...more.solids()]) { if (!all && !b.base && !alive(b)) continue; const t = through3(b, from, to, margin); if (t !== null && t < best) { best = t; found = b; } }
    return found && { boat: found, t: best, place: vector().lerpVectors(from, to, best) };
  }
  const standing = (p) => (p.state === 'run' || p.state === 'jump') && !p.leaving;
  // One bullet, on its way in this frame. Returns what it reached, or null.
  // power: how many bullets it counts for.
  function bullet(from, to, power = 1) {
    const boat = boatOn(from, to, 0.6);
    let found = null, best = boat ? boat.t : Infinity;
    step.subVectors(to, from);
    const long = Math.max(step.lengthSq(), 1e-9);
    for (const p of people) {
      if (!standing(p)) continue;
      const t = clamp(go.subVectors(p.chest.position, from).dot(step) / long, 0, 1);
      if (t < best && go.copy(from).addScaledVector(step, t).distanceTo(p.chest.position) < SETTINGS.person.touch) { best = t; found = p; }
    }
    if (found) { fall(found, step); return { place: found.chest.position, person: found }; }
    if (boat) { harm(boat.boat, boat.boat.kind === 'ship' ? SETTINGS.shipBullet * power : power, boat.place); return { place: boat.place, boat: boat.boat }; }
    return null;
  }
  // Something reached the ground here: a bullet, or a missile.
  function ground(place, reach = SETTINGS.person.close) {
    let count = 0;
    for (const p of people) if (standing(p) && Math.hypot(p.position.x - place.x, p.position.z - place.z) < reach && place.y < 6) { fall(p, go.subVectors(p.position, place)); count++; }
    return count;
  }
  function missile(from, to, power = SETTINGS.missile) {
    const found = boatOn(from, to, 2.5);
    if (found) harm(found.boat, power, found.place);
    return found;
  }
  // margin: metres around a boat that still count. ship: how much of it a warship feels.
  function blast(place, power = SETTINGS.missile, reach = SETTINGS.blast, margin = 5, ship = 1) {
    ground(place, reach);
    const found = boatOn(place, place, margin);
    if (found) harm(found.boat, power * (found.boat.kind === 'ship' ? ship : 1), found.place);
  }

  // ---------- Starting ----------
  function clear() {
    random = city.build.randomFrom(seed); boats = []; people = []; events = []; number = wave = through = down = waveThrough = waveDown = 0;
    running = false; wait = SETTINGS.first; plan = planOf(1);
    role = 'alone'; extra = 0; quiet = SETTINGS.quiet; by = ''; claimed.clear(); harmed.clear(); met = false;
  }

  // ---------- The same attack in several browsers ----------
  // The host packs where everybody is, in short numbers. A guest moves them on between the reports and corrects them softly.
  // What a guest hits, he sees at once; he tells the host: hits on every boat, summed up, and the numbers of the people.
  const KINDS = ['raft', 'boat', 'ship'], BOAT = ['coming', 'waiting', 'landing', 'empty', 'sinking'], PERSON = ['jump', 'run', 'hit'];
  const claimed = new Set(), harmed = new Map();
  let met = false;                                                   // did I hear a report already?
  function share(theRole, rules) {
    if (theRole === 'host' && role === 'guest') carryOn();
    if (theRole === 'guest') for (const one of [...boats, ...people]) one.goal = one.position.clone(); // until the first report
    role = theRole; claimed.clear(); harmed.clear();
    if (rules) { extra = rules.extra; quiet = rules.quiet; }
  }
  const r = Math.round;
  function pack() {
    return {
      w: [wave, running ? 1 : 0, r(wait * 10), through, down, waveThrough, waveDown, number, extra],
      b: boats.map((b) => [b.id, KINDS.indexOf(b.kind), zones.indexOf(b.zone), BOAT.indexOf(b.state), r(b.position.x * 10), r(b.position.z * 10), r(b.heading * 1000), r(b.now * 10), r(b.speed * 100), r(b.health * 10), r(b.time * 10), b.path.length, r(b.aside * 10), b.crew.reduce((sum, p) => sum + (p.state === 'aboard' ? 1 << p.seat : 0), 0)]),
      q: people.filter((p) => p.state !== 'aboard' && !p.gone).map((p) => [p.id, zones.indexOf(p.zone), p.seat, PERSON.indexOf(p.state), r(p.position.x * 10), r(p.position.z * 10), r(p.velocity.x * 10), r(p.velocity.z * 10), (p.counted ? 1 : 0) + (p.leaving ? 2 : 0)])
    };
  }
  const sound = (list, long, most) => Array.isArray(list) && list.length <= most && list.every((one) => Array.isArray(one) && one.length === long && one.every((n) => Number.isFinite(n) && Math.abs(n) < 1e7));
  function newPerson(id, boat, i, zone) {
    const person = { id, boat, seat: i, zone, state: 'aboard', time: 0, shown: 1, position: vector(), velocity: vector(), from: vector(), heading: 0, chest: { position: vector(), velocity: null }, goal: vector(), speed: any(...SETTINGS.person.speed), pace: any(0, 6.3), drift: any(-0.75, 0.75), look: (id * 0.618) % 1, counted: false, stay: any(...SETTINGS.inside) };
    person.chest.velocity = person.velocity; people.push(person);
    if (boat) boat.crew.push(person);
    return person;
  }
  // A report of the host. False if it cannot be right.
  function unpack(d) {
    if (role !== 'guest' || !d || !sound([d.w], 9, 1) || !sound(d.b, 14, 60) || !sound(d.q, 9, 120)) return false;
    if (!d.b.every((b) => KINDS[b[1]] && zones[b[2]] && BOAT[b[3]]) || !d.q.every((q) => zones[q[1]] && PERSON[q[3]] && SEATS.boat[q[2]])) return false;
    const silent = !met, [w, run, rest, t, dn, wt, wd, num, more] = d.w, had = { wave, running };
    met = true; const list = events; if (silent) events = [];
    const listed = new Set(), byId = new Map(boats.map((b) => [b.id, b])), who = new Map(people.map((p) => [p.id, p]));
    extra = more; number = Math.max(number, num);
    if (w !== wave) plan = planOf(w + extra);
    for (const [id, kind, zone, state, x, z, heading, speedNow, speed, health, time, legs, aside, mask] of d.b) {
      const K = SETTINGS.kinds[KINDS[kind]], at = vector(x / 10, K.high * 0.45, z / 10);
      let b = byId.get(id);
      if (!b) {
        b = { id, kind: KINDS[kind], zone: zones[zone], state: 'coming', time: time / 10, shown: silent || time > 30 ? 1 : 0, health: K.health, speed: speed / 100, now: speedNow / 10, position: at.clone(), before: at.clone(), velocity: vector(), heading: heading / 1000, lean: (id * 0.37) % 2 - 1, crew: [], next: 0, aside: aside / 10, path: [], goal: vector() };
        boats.push(b); byId.set(id, b);
        if (!silent && w === wave && b.kind === 'raft') { const ship = boats.find((s) => s.kind === 'ship' && s.state === 'waiting'); if (ship) tell('sent', { boat: b, ship }); }
      }
      listed.add(id); b.goal.copy(at); b.turn = heading / 1000; b.now = speedNow / 10; b.speed = speed / 100; b.legs = legs; b.aside = aside / 10;
      if (Math.abs(time / 10 - b.time) > 1) b.time = time / 10;
      if (BOAT[state] === 'sinking') { if (b.state !== 'sinking') sink(b); } else {
        b.health = health / 10;
        if (b.state !== BOAT[state]) { b.state = BOAT[state]; b.time = time / 10; if (b.state === 'landing') tell('landed', { boat: b }); }
        for (let i = 0; i < SEATS.boat.length; i++) if (mask & 1 << i && SEATS[b.kind]?.[i]) { listed.add(id + 1 + i); if (!who.has(id + 1 + i)) who.set(id + 1 + i, newPerson(id + 1 + i, b, i, b.zone)); }
      }
    }
    for (const [id, zone, i, state, x, z, vx, vz, flags] of d.q) {
      listed.add(id);
      let p = who.get(id);
      if (!p) { if (claimed.has(id) || PERSON[state] === 'hit') continue; p = newPerson(id, null, i, zones[zone]); p.state = 'run'; p.position.set(x / 10, 0, z / 10); }
      p.goal.set(x / 10, 0, z / 10);
      if (p.state === 'hit') continue;                                 // I hit him, the host will hear it
      if (PERSON[state] === 'hit') { drop(p); continue; }
      p.velocity.set(vx / 10, 0, vz / 10);
      if (p.state === 'aboard') { p.state = 'jump'; p.time = 0; p.from.copy(p.position); if (PERSON[state] === 'run') { p.state = 'run'; p.position.copy(p.goal); } }
      if (flags & 1 && !p.counted) { p.counted = true; p.time = 0; tell('through', { person: p }); }
      if (flags & 2) p.leaving = true;
    }
    // Gone since the last report I heard: a boat at sea sank, and people fell, as many as the host counted.
    for (const b of boats) if (!listed.has(b.id) && b.state !== 'sinking') { if (b.state === 'coming' || b.state === 'waiting') sink(b); else b.gone = true; }
    for (const p of people) if (!listed.has(p.id) && p.state !== 'hit') { if (p.state !== 'aboard' && !p.counted && down < dn) fall(p); else p.gone = true; }
    for (const id of claimed) if (!listed.has(id)) claimed.delete(id);
    for (const id of harmed.keys()) if (!listed.has(id)) harmed.delete(id);
    wave = w; running = !!run; wait = rest / 10; through = t; down = dn; waveThrough = wt; waveDown = wd;
    if (w > had.wave && run && d.b.length) tell('wave', { wave, where: zones[d.b[0][2]].where, ship: d.b.some((b) => b[1] === 2), place: vector(-1500, 2, zones[d.b[0][2]].z) });
    if (had.running && !run) { const [always, big, most] = SETTINGS.bonus; tell('end', { wave, through: wt, down: wd, bonus: wt ? 0 : Math.min(most, always + big * wave) }); }
    if (silent) events = list;
    return true;
  }
  // Somebody else hit him.
  function drop(p) { const mine = claimed.has(p.id); fall(p); if (!mine) claimed.delete(p.id); }
  function follow(dt) {
    if (!running) wait = Math.max(0, wait - dt);
    const soft = 1 - Math.exp(-4 * dt);
    for (const b of boats) {
      b.time += dt; b.before.copy(b.position); b.shown = Math.min(1, b.shown + dt / 3);
      if (b.state === 'sinking') b.now = damp(b.now, 0, 0.5, dt); else {
        const turn = (b.turn ?? b.heading) - b.heading; b.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * soft;
      }
      b.velocity.set(-Math.sin(b.heading), 0, -Math.cos(b.heading)).multiplyScalar(b.now);
      b.position.addScaledVector(b.velocity, dt);
      if (b.state !== 'sinking') { b.goal.addScaledVector(b.velocity, dt); if (b.goal.distanceTo(b.position) > 60) b.position.copy(b.goal); else b.position.lerp(b.goal, soft); }
      if (b.state === 'empty' && b.time > SETTINGS.empty) b.shown = Math.max(0, 1 - (b.time - SETTINGS.empty) / 2);
      if (b.state === 'sinking' && b.time > SETTINGS.kinds[b.kind].sinks) b.gone = true;
    }
    for (const p of people) {
      if (p.state !== 'run') { movePerson(p, dt); continue; }
      p.time += dt; p.goal.addScaledVector(p.velocity, dt); p.position.addScaledVector(p.velocity, dt); p.position.lerp(p.goal, soft); p.position.y = 0;
      const speed = Math.hypot(p.velocity.x, p.velocity.z);
      if (speed > 0.3) { const turn = Math.atan2(-p.velocity.x, -p.velocity.z) - p.heading; p.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt)); }
      p.pace += speed * dt * 1.75;
      if (p.leaving && (p.shown -= dt * 2) <= 0) p.gone = true;
      p.chest.position.copy(p.position).setY(1.2);
    }
    boats = boats.filter((b) => !b.gone); people = people.filter((p) => !p.gone);
  }
  // The host is gone: from now on I decide.
  function carryOn() {
    plan = planOf(wave + extra);
    for (const b of boats) {
      const wide = SETTINGS.kinds[b.kind], z = b.zone.z + b.aside;
      b.path = b.kind === 'ship' ? [[-SETTINGS.ship.stops, z]] : [[-320, z], [-wide.long * 0.32, z]].slice(b.legs === 1 ? 1 : 0);
      if (b.state === 'coming' && !b.path.length) b.path = [[-wide.long * 0.32, z]];
      b.next = b.state === 'waiting' ? SETTINGS.ship.every / 2 : 0;
    }
    for (const p of people) p.speed = any(...SETTINGS.person.speed) * Math.sqrt(plan.speed);
  }
  const claims = () => ({ b: { ...Object.fromEntries([...harmed].map(([id, sum]) => [id, r(sum * 100) / 100])), ...more.claims() }, p: [...claimed] });
  // What a guest hit, at the host.
  function struck(id, amount, who) { if (id >= 2000000) { owner(id)?.struck(id, amount, who); return; } const b = boats.find((one) => one.id === id); if (b) { by = who; harm(b, amount, b.position.clone()); by = ''; } }
  function stopped(id, who) { const p = people.find((one) => one.id === id); if (p && standing(p)) { by = who; fall(p); by = ''; } }
  clear();

  return {
    hold, jump, get held() { return held; }, SETTINGS, SEATS, zones, mapOf, update, clear, begin, launch, harm, share, pack, unpack, claims, struck, stopped, bullet, ground, missile, blast,
    // A new flight: the attack goes on, but a new wave gives time to take off.
    restart() { if (wave) wait = Math.max(wait, SETTINGS.again); },
    hits: (from, to, margin = 1) => boatOn(from, to, margin, true),
    news() { const list = events; events = []; return list; },
    get boats() { return boats; }, get people() { return people; },
    get targets() { return [...boats.filter(alive), ...more.targets]; },                    // for the crosshair, the missiles and the radar
    get aims() { return [...boats.filter(alive), ...more.targets, ...people.filter(standing).map((p) => p.chest)]; }, // for the gun
    get state() { return { wave, wait, running, through, down, waveThrough, waveDown, left: people.filter((p) => p.state !== 'hit' && !p.counted).length }; },
    get wait() { return wait; }, set wait(seconds) { wait = seconds; },
    set watch(heard) { watcher.heard = heard; }, set busy(ask) { watcher.busy = ask; },
    enter(many) { through += many; waveThrough += many; },            // others who got into the city
    get role() { return role; }, sides
  };
};
