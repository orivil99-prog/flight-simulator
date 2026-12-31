// Targets that come and go in the enemy land: a convoy on a real road, a launcher that prepares a rocket, supply boats on their way to the port.
// One at a time. Nobody has to do it: whoever misses it loses nothing. Whoever makes it gets money, and the enemy shoots less for a while.
// With friends the host makes them (see guard.js). Where everything is follows from the age only, so everybody sees the same.
window.createChances = function createChances(parts) {
  'use strict';
  const { land, kit, scene, explosion, sound, money, landing, plane, flight, threat, enemy, bosses, room, guard } = parts;
  const { clamp, smoothstep } = THREE.MathUtils, { vector, between, box, tube, pole } = kit;

  // ---------- All settings ----------
  const SETTINGS = {
    first: 60, every: [90, 150],                       // seconds in the air until the first one, and from the end of one to the next
    show: 5, stay: 25,                                 // seconds that a finished card stays, and the wrecks
    far: [1800, 9000],                                 // metres from me, where they begin
    hard: 0.8,                                         // so much of the time in the hard game
    ease: 90,                                          // seconds that the guns and the batteries shoot half as often
    // many: how many, and one more for every friend up to the last number. speed: m/s. gap: metres between them. time: seconds. one, all: dollars.
    kinds: {
      convoy: { many: [5, 8], speed: 15, gap: 30, time: 150, one: 150, all: 1200 },
      launcher: { many: [1, 1], speed: 15, gap: 0, time: 105, one: 300, all: 1500, drive: 30 },
      boats: { many: [3, 5], speed: 13, gap: 75, time: 170, one: 250, all: 1200 }
    },
    health: { lead: 40, truck: 30, launcher: 45, boat: 45 },
    slope: 0.3, lane: 3                                // the steepest road they use; metres from the middle of the road
  };
  const TEXT = {
    names: { convoy: tr`שיירת אספקה`, launcher: tr`משגר טילים נייד`, boats: tr`סירות אספקה` },
    what: { convoy: tr`משמידים את כל הרכבים לפני שהשיירה מגיעה`, launcher: tr`עוצרים אותו לפני שהטיל משוגר`, boats: tr`מטביעים את כולן לפני שהן מגיעות לנמל` },
    lost: { convoy: tr`השיירה הגיעה ליעד`, launcher: tr`המשגר ירה וברח`, boats: tr`הסירות הגיעו לנמל` },
    one: { lead: tr`רכב מוביל`, truck: tr`משאית צבאית`, launcher: tr`משגר טילים`, boat: tr`סירת אספקה` },
    fresh: (name) => tr`מטרה מזדמנת: ${name}`, left: (n) => tr`נשארו ${n}`, won: tr`הושמדו כולם! האויב יורה פחות לזמן מה`
  };
  const TYPES = Object.keys(SETTINGS.kinds), FIRST = 6000000, SEA = [[[-900, 6500], [-900, 4000], [-1000, 1500], [-900, -500], [0, -1900], [1800, -2900], [3200, -3100]], [[9500, -9500], [8800, -8000], [7600, -6000], [7000, -4500], [6200, -3400]]];
  let all = [], number = 0, wait = SETTINGS.first, last = '', eased = 0; const harmed = new Map(), done = new Set();
  const spot = vector(), other = vector(), push = vector();
  const team = () => { const one = room(); return one && one.flying ? one : null; }, boss = () => !team() || !!(guard() && guard().host);

  // ---------- The shapes (front = -z, the ground is y = 0) ----------
  const OLIVE = 0x565c3c, SAND = 0x9a8a62, DARK = 0x24262a, CLOTH = 0x6d6a4a, RED = 0xb3271c, GREY = 0x5b6068, WHITE = 0xdedbd0;
  const wheels = (list, places, wide, r = 0.62) => { for (const z of places) for (const s of [-1, 1]) list.push([new THREE.CylinderGeometry(r, r, 0.5, 12).rotateZ(Math.PI / 2).translate(s * wide, r, z), DARK, 0.9]); return list; };
  const SHAPES = {
    truck: (g) => { const ribs = []; for (const z of [-0.6, 1, 2.6, 4.1]) ribs.push([box(2.86, 2.05, 0.14, 0, 2.6, z), OLIVE, 0.8]); kit.mesh(wheels([[box(2.5, 0.5, 8.6, 0, 1.1, 0), DARK], [box(2.5, 1.9, 2.1, 0, 2.1, -3.1), OLIVE, 0.7], [box(2.3, 0.8, 0.1, 0, 2.55, -4.18), 0x111a20, 0.1, 0.5], [box(2.5, 0.9, 0.7, 0, 1.55, -4.3), OLIVE, 0.7], [box(2.7, 0.5, 5.4, 0, 1.5, 1.7), OLIVE, 0.8], [box(2.75, 1.9, 5.2, 0, 2.6, 1.75), CLOTH, 0.95], ...ribs], [-3.3, 1.6, 3.2], 1.2), g); },
    lead: (g) => { kit.mesh(wheels([[box(2.5, 1.2, 6, 0, 1.5, 0), SAND, 0.75], [box(2.2, 0.8, 3.6, 0, 2.45, 0.5), SAND, 0.75], [box(2, 0.5, 0.1, 0, 2.5, -1.35), 0x111a20, 0.1, 0.5], [pole(0.8, 0.95, 0.7, 0, 2.85, 0.6), SAND, 0.7], [tube(0.09, 0.12, 3, 0, 3.25, -1.2), DARK, 0.4, 0.6], [box(2.55, 0.35, 0.8, 0, 1.6, 2.5), RED, 0.7], [pole(0.03, 0.04, 3, -0.9, 2.8, 2), DARK]], [-2, 0, 2], 1.25), g); },
    launcher: (g) => {
      kit.mesh(wheels([[box(2.9, 0.8, 13, 0, 1.4, 0), OLIVE, 0.75], [box(2.9, 1.8, 2.4, 0, 2.6, -5.2), OLIVE, 0.7], [box(2.6, 0.8, 0.1, 0, 2.9, -6.42), 0x111a20, 0.1, 0.5], [box(2.6, 1, 1.6, 0, 2.2, -3), SAND, 0.7]], [-5, -3.4, 0, 1.6, 3.4, 5], 1.35, 0.72), g);
      const up = new THREE.Group(); up.position.set(0, 2.1, 5.6); g.add(up); kit.mesh([[box(1.2, 0.4, 9.4, 0, 0, -4.7), GREY, 0.6]], up);
      const rocket = new THREE.Group(); rocket.position.set(0, 0.95, -4.9); up.add(rocket); kit.mesh([[tube(0.72, 0.72, 8, 0, 0, 0), WHITE, 0.4], [tube(0.04, 0.72, 2.6, 0, 0, -5.3), RED, 0.4], [box(2.6, 0.12, 1.3, 0, 0, 3.4), DARK, 0.5], [box(0.12, 2.6, 1.3, 0, 0, 3.4), DARK, 0.5], [tube(0.74, 0.74, 0.6, 0, 0, -2.4), RED, 0.4]], rocket);
      return { up, rocket };
    },
    boat: (g) => { const list = [[box(8, 3, 22, 0, 1, 2), GREY, 0.6], [tube(0.4, 5.6, 9, 0, 1, -13.4, 4).scale(1, 0.38, 1), GREY, 0.6], [box(8.2, 0.5, 22.2, 0, 2.5, 2), RED, 0.6], [box(5.5, 4, 5, 0, 4.6, 9), WHITE, 0.5], [box(5.7, 0.9, 5.1, 0, 5.4, 9), 0x111a20, 0.1, 0.5], [pole(0.12, 0.16, 5, 0, 6.6, 10), DARK]]; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) list.push([box(2.7, 2, 2.9, s * 1.9, 3.7, -7 + i * 3.6), i % 2 ? 0x8a6a35 : OLIVE, 0.85]); kit.mesh(list, g); }
  };
  // A little bigger than real, so that they can be seen from the air.
  const GROW = { truck: 1.7, lead: 1.7, launcher: 1.6, boat: 1.5 }, SIZE = { truck: { wide: 7, long: 17, down: 4, up: 5 }, lead: { wide: 7, long: 13, down: 4, up: 5 }, launcher: { wide: 9, long: 24, down: 5, up: 9 }, boat: { wide: 15, long: 42, down: 6, up: 9 } };
  const store = {};
  function take(shape) {
    const list = store[shape] ||= []; let one = list.find((m) => !m.busy);
    if (!one) { const group = new THREE.Group(); one = { group, extra: SHAPES[shape](group) || {} }; group.scale.setScalar(GROW[shape]); group.traverse((m) => { if (m.isMesh) m.castShadow = true; }); scene.add(group); list.push(one); }
    one.busy = true; one.group.visible = true; paint(one, kit.steel); if (one.extra.rocket) { one.extra.rocket.visible = true; one.extra.rocket.position.set(0, 0.95, -4.9); } return one;
  }
  const paint = (one, material) => one.group.traverse((m) => { if (m.isMesh) m.material = material; });
  const free = (t) => { if (t.look) { t.look.busy = false; t.look.group.visible = false; t.look = null; } };

  // ---------- The ways ----------
  // way: { points, sums } with a point every few metres. starts: from where a convoy can drive without steep places.
  const measure = (points) => { const sums = [0]; for (let i = 1; i < points.length; i++) sums.push(sums[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])); return { points, sums, long: sums.at(-1) }; };
  const soft = (points) => new THREE.CatmullRomCurve3(points.map(([x, z]) => vector(x, 0, z)), false, 'centripetal').getPoints(points.length * 14).map((p) => [p.x, p.z]);
  function on(way, s, out) {                             // the place at s metres
    const at = clamp(s, 0, way.long); let a = 0, b = way.sums.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (way.sums[m] <= at) a = m; else b = m; }
    const k = (at - way.sums[a]) / Math.max(way.sums[b] - way.sums[a], 0.001), [p, q] = [way.points[a], way.points[b]]; return out.set(p[0] + (q[0] - p[0]) * k, 0, p[1] + (q[1] - p[1]) * k);
  }
  const need = (type) => { const K = SETTINGS.kinds[type]; return K.speed * (K.drive || K.time) + 100 + K.gap * K.many[1]; };       // metres of road
  let ways = null;
  function roads() {
    if (ways) return ways; ways = [...land.lines.map(([, points]) => measure(points)), ...SEA.map((points) => measure(soft(points)))];
    const needs = ['convoy', 'launcher'].map((type) => [type, need(type)]);
    ways.forEach((way, n) => {
      way.starts = { convoy: [], launcher: [] }; if (n >= land.lines.length) return; let good = 0;
      for (let s = 0; s + 40 < way.long; s += 40) {
        const a = on(way, s, spot), h = land.high(a.x, a.z), near = land.town(a.x, a.z), wet = h < 2 || a.x > 17000; const b = on(way, s + 40, other), rise = Math.abs(land.high(b.x, b.z) - h) / 40;
        good = rise < SETTINGS.slope && !wet && near < 0.75 ? good + 40 : 0; for (const [type, long] of needs) if (good >= long) way.starts[type].push(s + 40 - long);
      }
    });
    return ways;
  }

  // ---------- A new one ----------
  function add(id, type, way, start, dir, many, limit, age = 0) {
    const m = { id, type, way, start, dir, many, limit, age, over: 0, shown: 0, targets: [], spot: vector() }; number = Math.max(number, id);
    for (let i = 0; i < many; i++) { const shape = type === 'boats' ? 'boat' : type === 'launcher' ? 'launcher' : i ? 'truck' : 'lead'; m.targets.push(kit.part(FIRST + id * 10 + i, api, { chance: m, n: i, shape, health: SETTINGS.health[shape], box: { ...SIZE[shape] }, look: take(shape) })); }
    m.card = card(m); all.push(m); place(m, 0);
    if (age < 4) { landing.say(TEXT.fresh(TEXT.names[type]), 4); sound.play('lock', { onScreen: true, rate: 0.7 }); }
    return m;
  }
  function make(type) {
    const K = SETTINGS.kinds[type], list = roads(), n = land.lines.length, limit = Math.round(K.time * (threat.mode === 'hard' ? SETTINGS.hard : 1)), many = Math.min(K.many[1], K.many[0] + (team() ? team().ids().length - 1 : 0)), me = plane.position;
    if (type === 'boats') {                              // they arrive at the port at the end
      const way = n + Math.floor(Math.random() * SEA.length); return add(number + 1, type, way, Math.round(list[way].long - K.speed * limit), 1, many, limit);
    }
    const places = [], long = need(type), room4 = 50 + K.gap * K.many[1];
    list.forEach((way, k) => { for (const s of way.starts[type] || []) { on(way, s + long / 2, spot); const far = Math.hypot(spot.x - me.x, spot.z - me.z); if (far > SETTINGS.far[0]) places.push({ k, s, much: far < SETTINGS.far[1] ? 1 : 1 / (1 + (far - SETTINGS.far[1]) / 400) ** 2 }); } });
    if (!places.length) return null; let pick = Math.random() * places.reduce((sum, p) => sum + p.much, 0); const p = places.find((one) => (pick -= one.much) <= 0) || places[0], dir = Math.random() < 0.5 ? 1 : -1;
    return add(number + 1, type, p.k, Math.round(dir > 0 ? p.s + room4 : p.s + long - room4), dir, many, limit);
  }
  // Where part i is at this age.
  function where(m, i, age, out) {
    const K = SETTINGS.kinds[m.type], way = roads()[m.way], t = K.drive ? Math.min(age, K.drive) - Math.max(0, 3 - Math.max(0, K.drive - age)) ** 2 / 6 * (age < K.drive ? 1 : 0) - (age >= K.drive ? 1.5 : 0) : age, s = m.start + m.dir * (t * K.speed - i * K.gap);
    on(way, s, out); if (m.type === 'boats') { out.y = 0; return out; }
    on(way, s + m.dir * 4, ahead); const dx = ahead.x - out.x, dz = ahead.z - out.z, d = Math.hypot(dx, dz) || 1; out.x += -dz / d * SETTINGS.lane; out.z += dx / d * SETTINGS.lane; out.y = Math.max(0, land.high(out.x, out.z)); return out;
  }
  const ahead = vector(), back = vector();
  function place(m, dt) {
    const K = SETTINGS.kinds[m.type]; m.spot.set(0, 0, 0); let n = 0;
    for (const t of m.targets) {
      if (!t.look) continue; const g = t.look.group, p = t.position;
      if (t.dead) { m.spot.add(p); if (t.shape === 'boat') { g.position.y -= dt * 0.9; g.rotation.z += dt * 0.05; } continue; }
      where(m, t.n, m.age, spot); const half = SIZE[t.shape].long * 0.32, speed = K.speed; where(m, t.n, m.age + half / speed, other); where(m, t.n, m.age - half / speed, back);
      const dx = other.x - back.x, dz = other.z - back.z, flat = Math.hypot(dx, dz); if (flat > 1) { t.turn = Math.atan2(-dx, -dz); if (m.type !== 'boats') t.tilt = Math.atan2(other.y - back.y, flat); }
      const y = m.type === 'boats' ? 0.4 * Math.sin(m.age * 0.9 + t.n * 2) : flat > 1 ? Math.max(spot.y, (other.y + back.y) / 2) : spot.y;
      kit.move(t, spot.x, y + SIZE[t.shape].down, spot.z, t.turn || 0, dt); g.position.set(spot.x, y, spot.z); g.rotation.set(m.type === 'boats' ? 0.03 * Math.sin(m.age * 1.1 + t.n) : t.tilt || 0, t.turn || 0, 0, 'YXZ'); kit.above(g, y); g.visible = true;
      const { up, rocket } = t.look.extra; if (up) { up.rotation.x = 1.45 * smoothstep(m.age, K.drive + 4, m.limit - 12); if (m.over < 0 && rocket.visible) { const f = m.shown; rocket.position.z = -4.9 - 14 * f * f; if (f > 7) rocket.visible = false; else if ((t.puff = (t.puff || 0) - dt) <= 0) { t.puff = 0.05; explosion.blaze(rocket.localToWorld(spot.set(0, 0, 5)), 2.2); } } }
      n++;
    }
    return n;
  }

  // ---------- Being hit ----------
  const alive = (t) => !t.dead && !t.chance.over, left = (m) => m.targets.filter((t) => !t.dead).length;
  function harm(t, amount, who = '') {
    if (!alive(t)) return; t.health -= amount;
    if (!boss()) { harmed.set(t.id, (harmed.get(t.id) || 0) + amount); t.health = Math.max(t.health, 0.5); return; }
    if (t.health > 0) return; if (team()) guard().scored(who); broke(t); if (!left(t.chance)) finish(t.chance, true);
  }
  function broke(t) {
    t.dead = true; t.health = 0; t.smoke = 0; const p = t.position, big = t.shape === 'launcher' ? 5 : t.shape === 'boat' ? 4 : 2; explosion.burst(p, push.set(0, 10, 0), true); for (let i = 1; i < big; i++) kit.boom(i * 0.14, kit.around(p, 7, 3), i % 2 === 0); sound.play('crash', { place: p });
    paint(t.look, kit.burnt); if (t.look.extra.rocket) t.look.extra.rocket.visible = false; money.pay(TEXT.one[t.shape], SETTINGS.kinds[t.chance.type].one);
  }
  function finish(m, won) {
    if (m.over) return; m.over = won ? 1 : -1; m.shown = 0; m.card.box.dataset.state = won ? 'won' : 'lost'; m.card.what.textContent = won ? TEXT.won : TEXT.lost[m.type]; wait = between(...SETTINGS.every);
    if (won) { eased = SETTINGS.ease; money.pay(TEXT.names[m.type], SETTINGS.kinds[m.type].all); landing.say(TEXT.won, 4); sound.play('prize', { onScreen: true }); } else landing.say(TEXT.lost[m.type], 3);
  }

  // ---------- Every frame ----------
  const quiet = () => !enemy.on || enemy.state !== 'here' || bosses.on || enemy.ending;
  function update(dt) {
    eased = Math.max(0, eased - dt); if (quiet()) { if (all.length) clear(); return; }
    if (boss() && !all.some((m) => !m.over) && (team() || (!flight.crashed && !landing.grounded)) && (wait -= dt) <= 0) {
      const list = TYPES.filter((type) => type !== last); last = list[Math.floor(Math.random() * list.length)]; if (!make(last)) wait = 20;
    }
    for (const m of all) {
      m.age += dt; if (m.over) m.shown += dt; place(m, dt);
      for (const t of m.targets) if (t.look && (t.dead || t.health < t.full * 0.6) && (t.smoke = (t.smoke || 0) - dt) <= 0) { t.smoke = t.dead ? 0.3 : 0.2; if (t.position.distanceTo(plane.position) < 4000) explosion.blaze(spot.copy(t.position), t.dead ? 1.8 : 0.8); }
      if (!m.over && boss() && m.age >= m.limit) finish(m, false);
      if (m.over && m.shown > SETTINGS.show && m.card.box.isConnected) m.card.box.remove();
    }
    all = all.filter((m) => { if (!m.over || m.shown < SETTINGS.stay) return true; m.targets.forEach(free); return false; }); draw();
  }
  function clear() { for (const m of all) { m.targets.forEach(free); m.card.box.remove(); } all = []; harmed.clear(); for (const one of [sign, ...small]) one.hide(); }
  function reset() { clear(); wait = SETTINGS.first; eased = 0; last = ''; number = 0; done.clear(); }

  // ---------- The card and the signs ----------
  const holder = document.createElement('div'); holder.id = 'chances'; holder.className = 'cards'; holder.dir = language.dir; document.body.append(holder);
  const PICTURES = { convoy: '<path d="M2 7h12v9H2zm13 2h4l3 4v3h-7zM4 17a2 2 0 104 0zm11 0a2 2 0 104 0z"/>', launcher: '<path d="M2 15h20v3H2zM5 13L16 3l3 0 0 3L9 14zM4 19a2 2 0 104 0zm6 0a2 2 0 104 0zm6 0a2 2 0 104 0z"/>', boats: '<path d="M2 14h20l-3 6H5zM5 9h4v4H5zm5 0h4v4h-4zm6-4h3v8h-3z"/>' };
  function card(m) {
    const e = document.createElement('section'); e.innerHTML = `<svg viewBox="0 0 24 24">${PICTURES[m.type]}</svg><b></b><em>$${SETTINGS.kinds[m.type].all.toLocaleString('en-US')}</em><span></span><u><i></i></u>`; e.querySelector('b').textContent = TEXT.names[m.type]; holder.append(e);
    return { box: e, bar: e.querySelector('i'), what: e.querySelector('span') };
  }
  function draw() {
    for (const m of all) if (!m.over) {
      const rest = clamp(1 - m.age / m.limit, 0, 1), words = m.many > 1 ? `${TEXT.what[m.type]} · ${TEXT.left(left(m))}` : TEXT.what[m.type]; m.card.bar.style.transform = `scaleX(${rest.toFixed(3)})`; m.card.box.dataset.state = rest < 0.25 ? 'low' : 'ok'; if (m.card.what.textContent !== words) m.card.what.textContent = words;
    }
  }
  const sign = kit.sign('chance', true), small = Array.from({ length: 7 }, () => kit.sign('bossy'));
  function mark(camera, hidden) {
    const list = hidden ? [] : live(), me = plane.position; if (!list.length) { sign.hide(); for (const one of small) one.hide(); return; }
    const near = [...list].sort((a, b) => a.position.distanceTo(me) - b.position.distanceTo(me)), first = near[0]; sign.show(camera, spot.copy(first.position).setY(first.position.y + 16), TEXT.names[first.chance.type]);
    small.forEach((one, i) => { const t = near[i + 1]; if (t && t.position.distanceTo(me) < 2600) one.show(camera, spot.copy(t.position).setY(t.position.y + 9), ''); else one.hide(); });
  }

  // ---------- For the friends ----------
  const pack = () => all.map((m) => [m.id, TYPES.indexOf(m.type), m.way, m.start, m.dir, m.many, m.limit, Math.round(m.age * 10) / 10, m.over, m.targets.reduce((sum, t, i) => sum + (t.dead ? 0 : 1 << i), 0)]);
  function unpack(list) {
    if (boss() || !Array.isArray(list) || quiet()) return; const there = new Set();
    for (const d of list.slice(0, 4)) {
      const K = Array.isArray(d) && d.length === 10 && d.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) && SETTINGS.kinds[TYPES[d[1]]]; if (!K || ![d[0], d[2], d[5]].every(Number.isInteger) || !roads()[d[2]] || Math.abs(d[4]) !== 1 || d[5] < 1 || d[5] > K.many[1] || d[6] < 20 || d[7] < 0) continue;
      const [id, type, way, start, dir, many, limit, age, over, mask] = d; there.add(id); let m = all.find((one) => one.id === id);
      if (!m) { if (over || done.has(id)) continue; m = add(id, TYPES[type], way, start, dir, many, limit, age); }
      if (m.over) continue;
      if (Math.abs(m.age - age) > 0.8) m.age = age; else m.age += (age - m.age) * 0.2;
      m.targets.forEach((t, i) => { if (!t.dead && !(mask & 1 << i)) { harmed.delete(t.id); broke(t); } });
      if (over) { done.add(id); finish(m, over > 0); }
    }
    for (const m of all) if (!m.over && !there.has(m.id)) { m.over = -1; m.shown = SETTINGS.stay; m.card.box.remove(); }
  }
  const live = () => all.filter((m) => !m.over).flatMap((m) => m.targets.filter((t) => !t.dead));
  const api = {
    SETTINGS, TEXT, update, mark, make, harm, clear, reset, pack, unpack, roads, where, solids: live, get targets() { return live(); },
    struck(id, amount, who) { for (const t of live()) if (t.id === id) harm(t, amount, who); }, claims: () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100])),
    get dots() { return live().map((t) => ({ position: t.position, name: TEXT.names[t.chance.type] })); }, get list() { return all; }, get eased() { return eased > 0; }, get wait() { return wait; }, set wait(n) { wait = n; }
  };
  return api;
};
