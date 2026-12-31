// Missions that appear during the game: somebody who is wanted, an important target, a friend to protect, a challenge, a special crate.
// Nobody has to do them. A card at the side shows what, how much and how long; a golden sign shows where.
// With friends the host makes them and everybody gets the prize (see guard.js).
window.createMissions = function createMissions(parts) {
  'use strict';
  const { kit, reds, threat, explosion, sound, money, landing, plane, flight, fly, hangar, refuel, fleet, supply, skyline, drones, room } = parts;
  const { clamp } = THREE.MathUtils, { vector, between, box, tube, pole, flat, fin, mirror } = kit;

  // ---------- All settings ----------
  const SETTINGS = {
    first: 60, every: [120, 180], most: 2,          // seconds in the air until the first one, and between them; how many together
    step: 0.2, limit: 2,                             // every success in a row adds 20% to the next prize, up to twice
    show: 5,                                         // seconds that a finished card stays
    // prize in dollars, time in seconds. gun: only for planes with weapons. alone: not with friends
    kinds: {
      ace: { prize: [500, 900, 1500], time: 150, gun: true }, ammo: { prize: 900, time: 160, gun: true }, chief: { prize: 1000, time: 120, gun: true }, spy: { prize: 700, time: 100, gun: true },
      guard: { prize: 1000, time: 75, gun: true }, kills: { prize: 500, time: 60, gun: true, alone: true }, pirate: { prize: 600, time: 120, gun: true },
      gate: { prize: 400, time: 100, alone: true }, crate: { prize: 400, time: 80, alone: true }
    },
    health: { ammo: 140, chief: 45, spy: 22, raider: 14, pirate: 28 }, attackers: 5
  };
  const TEXT = {
    names: { ace: tr`מבוקש`, ammo: tr`ספינת תחמושת`, chief: tr`מטוס של מפקד`, spy: tr`כטב"ם ריגול בורח`, guard: tr`הגנה`, kills: tr`אתגר: שלוש הפלות`, pirate: tr`אתגר: רק מקלע`, gate: tr`אתגר: דרך המגדל`, crate: tr`משלוח מיוחד` },
    what: {
      ammo: tr`מטביעים אותה לפני שתברח`, chief: tr`מפילים אותו לפני שיברח`, spy: tr`מהיר ומתחמק. לא נותנים לו לברוח`, kills: tr`מפילים שלושה מטוסי אויב תוך דקה`,
      pirate: tr`מטביעים את הסירה בלי טילים`, gate: tr`עוברים בפתח שמסומן בזהב`, crate: tr`תופסים את הארגז לפני שהאויב יורה בו`
    },
    protect: (who) => tr`לא נותנים לתוקפים להגיע אל ${who}`, tanker: tr`מטוס התדלוק`, ship: tr`המשחתת שלנו`,
    aces: [tr`הברון הוורוד`, tr`קפטן פלאפל`, tr`דודו טורבו`, tr`האחות הרעשנית`, tr`סבא רקטה`, tr`יוסי בלי ברקס`], ace: (name) => tr`${name}: טס טוב יותר מכולם`,
    done: tr`המשימה הצליחה!`, failed: tr`המשימה נכשלה`, late: tr`נגמר הזמן`, fresh: (name) => tr`משימה חדשה: ${name}`, streak: (n) => tr`רצף ${n}`, dodge: tr`המבוקש התחמק מהטיל! עוד פעם`, target: tr`מטרה`, escort: tr`להגן`
  };
  const GOLD = 0xffc93c, COLORS = [0xff6fb5, 0xffa51f, 0x46d1ff, 0xb476ff, 0x7be04a, 0xf4f43c], FIRST = 3000000, TYPES = Object.keys(SETTINGS.kinds);
  let all = [], number = 0, wait = SETTINGS.first, streak = 0, held = false, harmed = new Map(), last = '', dots = [];
  const spot = vector(), other = vector(), UP = vector(0, 1, 0), push = vector();
  const team = () => { const one = room(); return one && one.flying ? one : null; }, boss = () => { const one = team(); return !one || one.host === one.id; };

  // ---------- The shapes ----------
  const GREY = 0x5b6068, DARK = 0x2c2f35, RED = 0xb3271c, CREAM = 0xe9e2d2, BLACK = 0x17181b, WOOD = 0x9a6b35;
  const SHAPES = {
    ammo: () => {
      const list = [[box(20, 11, 104, 0, 3, 4), RED, 0.6], [tube(1, 14.2, 18, 0, 3, -56, 4).scale(1, 0.78, 1), RED, 0.6], [box(20.4, 1, 104.4, 0, 9, 4), CREAM, 0.6], [box(17, 15, 14, 0, 16, 46), CREAM, 0.5], [box(17.4, 2.2, 14.4, 0, 20, 46), BLACK, 0.1, 0.6], [pole(2.2, 2.6, 9, 0, 23, 48), DARK, 0.6]];
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) list.push([box(8, 6, 10, s * 4.6, 12.5, -40 + i * 13), i % 2 ? WOOD : 0x4f6b3a, 0.8], [box(8.3, 1, 1.4, s * 4.6, 13, -40 + i * 13), GOLD, 0.5]);
      return list;
    },
    chief: () => {
      const wing = [[1.3, -3], [12, 5], [12, 7.4], [1.3, 3.6]], tail = [[0.4, 11], [5.4, 14.2], [5.4, 15.8], [0.4, 14.4]];
      return [[new THREE.CapsuleGeometry(1.75, 21, 8, 18).rotateX(Math.PI / 2), 0x23262d, 0.25, 0.4], [box(3.1, 0.55, 14, 0, 0.5, -1), GOLD, 0.35, 0.5], [box(2, 0.8, 1.6, 0, 1.1, -11.2), BLACK, 0.1, 0.6], [flat(wing, 0.3, -0.8), 0x23262d, 0.3], [flat(mirror(wing), 0.3, -0.8), 0x23262d, 0.3], [flat(tail, 0.25, 5.4), GOLD, 0.4], [flat(mirror(tail), 0.25, 5.4), GOLD, 0.4], [fin([[8, 1], [12, 5.6], [15.4, 5.6], [13, 1]], 0.35), 0x23262d, 0.3], [tube(0.95, 0.7, 4.6, 2.6, 0.8, 7.5), CREAM, 0.3, 0.4], [tube(0.95, 0.7, 4.6, -2.6, 0.8, 7.5), CREAM, 0.3, 0.4]];
    },
    spy: () => { const wing = [[0, -4.4], [10, 3.8], [9.2, 5.4], [0, 2.4]]; return [[flat(wing, 0.45), 0x3a4048, 0.4, 0.3], [flat(mirror(wing), 0.45), 0x3a4048, 0.4, 0.3], [new THREE.SphereGeometry(1.5, 14, 10).scale(1, 0.62, 2.1).translate(0, 0.25, -1), 0x272b31, 0.35], [new THREE.SphereGeometry(0.75, 12, 9).translate(0, -0.7, -2.6), 0x36e0ff, 0.1, 0.4], [box(0.3, 0.2, 7, 3.4, 0.35, 0), GOLD, 0.5], [box(0.3, 0.2, 7, -3.4, 0.35, 0), GOLD, 0.5]]; },
    raider: () => { const wing = [[0.6, -1.5], [7.5, 4], [7.5, 6], [0.6, 3.4]]; return [[tube(0.35, 1.1, 13, 0, 0, 0), GREY, 0.45], [new THREE.ConeGeometry(0.4, 2.4, 12).rotateX(-Math.PI / 2).translate(0, 0, -7.6), RED, 0.5], [flat(wing, 0.28), DARK, 0.5], [flat(mirror(wing), 0.28), DARK, 0.5], [fin([[3, 0.7], [5.6, 3.6], [7, 3.6], [6.4, 0.7]], 0.25), RED, 0.5], [tube(0.65, 0.8, 1.4, 0, 0, 7), BLACK, 0.7]]; },
    pirate: () => [[box(5.4, 2.4, 14, 0, 1.1, 1), 0x17181b, 0.5], [tube(0.3, 3.7, 6, 0, 1.1, -8.6, 4).scale(1, 0.62, 1), 0x17181b, 0.5], [box(5.6, 0.4, 14.2, 0, 2.3, 1), RED, 0.5], [box(3, 2, 4, 0, 3.4, 2), CREAM, 0.5], [pole(0.09, 0.12, 7, 0, 4, 3), WOOD, 0.7], [box(0.12, 2.2, 3.6, 0, 9.6, 5), BLACK, 0.8], [box(0.2, 0.8, 0.9, 0, 9.8, 5), CREAM, 0.7]]
  };
  const SIZE = { ammo: { wide: 24, long: 126, down: 6, up: 27 }, chief: { wide: 30, long: 32, tall: 12 }, spy: { wide: 28, long: 22, tall: 11 }, raider: { wide: 22, long: 22, tall: 10 }, pirate: { wide: 9, long: 24, down: 4, up: 11 } }, GROW = { chief: 1.25, spy: 1.35, raider: 1.35, pirate: 1.3, ammo: 1 };
  const store = {};                                                 // finished shapes, used again and again
  function take(kind) {
    const list = store[kind] ||= []; let one = list.find((m) => !m.busy);
    if (!one) { const group = new THREE.Group(); if (list[0]) { const twin = new THREE.Mesh(list[0].group.children[0].geometry, kit.steel); group.add(twin); } else kit.mesh(SHAPES[kind](), group); group.scale.setScalar(GROW[kind]); parts.scene.add(group); one = { group }; list.push(one); }
    one.busy = true; one.group.visible = true; one.group.rotation.set(0, 0, 0); return one;
  }

  // ---------- Where the targets are, from the age of the mission only ----------
  const SPEED = { ammo: 9, chief: 78, spy: 92, raider: 88, pirate: 15 };
  function where(m, i, age, out) {
    const { x, z, turn, pace, seed } = m, kind = m.type === 'guard' ? 'raider' : m.type, far = age * SPEED[kind] * pace, sin = -Math.sin(turn), cos = -Math.cos(turn);
    if (kind === 'ammo') out.set(x + sin * far, 6, z + cos * far);
    else if (kind === 'pirate') { const a = far / 260; out.set(x + Math.sin(a) * 260, 3, z + Math.sin(a * 2) * 130); }
    else if (kind === 'chief') out.set(x + sin * far + cos * 130 * Math.sin(age * 0.22), m.y + 45 * Math.sin(age * 0.31 + seed), z + cos * far - sin * 130 * Math.sin(age * 0.22));
    else if (kind === 'spy') { const w = 170 * Math.sin(age * 0.62 + seed) + 45 * Math.sin(age * 1.7); out.set(x + sin * far + cos * w, m.y + 80 * Math.sin(age * 0.5), z + cos * far - sin * w); }
    else { // a raider flies at the friend
      const t = age - i * 9, a = seed + i * 2.1, left = 3600 - t * SPEED.raider * pace; friend(m, out); const r = Math.max(left, 0); out.x += Math.cos(a) * r; out.z += Math.sin(a) * r; out.y = Math.max(out.y + 20, 60) + Math.min(r, 1500) * 0.16 + 14 * Math.sin(age * 1.3 + i);
    }
    return out;
  }
  const friend = (m, out) => (m.ship ? out.copy(fleet.ships[m.ship - 1].position).setY(30) : out.copy(refuel.station.position));

  // ---------- A new mission ----------
  function add(id, type, prize, data, age = 0) {
    const m = { id, type, prize, age, limit: SETTINGS.kinds[type].time, over: 0, targets: [], ...data }; number = Math.max(number, id);
    const kind = type === 'guard' ? 'raider' : type;
    if (SHAPES[kind]) for (let i = 0; i < (kind === 'raider' ? SETTINGS.attackers : 1); i++) m.targets.push(kit.part(FIRST + id * 10 + i, api, { mission: m, n: i, shape: kind, health: SETTINGS.health[kind], box: { ...SIZE[kind] }, look: take(kind) }));
    m.card = card(m); all.push(m);
    if (age < 4) { landing.say(TEXT.fresh(m.title), 4); sound.play('lock', { onScreen: true, rate: 0.7 }); }
    return m;
  }
  function make(type) {
    const kind = SETTINGS.kinds[type], times = Math.min(SETTINGS.limit, 1 + streak * SETTINGS.step), level = clamp(threat.star - 2, 0, 2), prize = Math.round((Array.isArray(kind.prize) ? kind.prize[level] : kind.prize) * times / 10) * 10;
    const quick = clamp(fly.heli ? 0.45 : fly.max * 0.7 / 95, 0.4, 1.05), way = Math.atan2(-parts.forward.x, -parts.forward.z), data = { seed: Math.round(between(0, 62)) / 10, pace: Math.round(quick * 100) / 100, turn: 0, x: 0, y: 0, z: 0, ship: 0, extra: 0 }, p = plane.position;
    if (type === 'ammo' || type === 'pirate') { data.x = Math.round(type === 'ammo' ? -2100 : -1100); data.z = Math.round(clamp(p.z + between(-1500, 1500), -3800, 4200)); data.turn = 1.2; data.pace = 1; }
    if (type === 'chief' || type === 'spy') { const a = way + between(-0.5, 0.5), far = type === 'spy' ? 1100 : 1700; data.x = Math.round(p.x - Math.sin(a) * far); data.z = Math.round(p.z - Math.cos(a) * far); data.y = Math.round(clamp(p.y + 60, 330, 900)); data.turn = Math.round((data.x > 2500 ? 1.57 : a) * 100) / 100; }
    if (type === 'guard') data.ship = Math.floor(between(0, 3));
    if (type === 'gate') { const list = skyline.openings.filter((o) => o.level < 2).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); data.extra = list[Math.floor(Math.random() * Math.min(4, list.length))].id; }
    if (type === 'ace') data.extra = Math.floor(Math.random() * TEXT.aces.length);
    const m = add(number + 1, type, prize, data);
    if (type === 'ace') m.ace = threat.ace({ color: COLORS[m.extra], lives: 2 + level, bullets: 9 + level * 3 });
    if (type === 'crate') m.crate = supply.launch(null, crateAt(p, way));
    if (type === 'gate') m.passed = skyline.passed.length;
    m.count = 0; return m;
  }
  function crateAt(p, way) { const [west, east, north, south] = supply.SETTINGS.area; return [clamp(p.x - Math.sin(way) * 1500, west, east), clamp(p.z - Math.cos(way) * 1500, north, south)]; }
  function choose() {
    const armed = hangar.spec.stock, friends = !!team();
    const list = TYPES.filter((type) => { const k = SETTINGS.kinds[type]; return type !== last && (!k.gun || armed) && !(k.alone && friends) && (type !== 'ace' || threat.on) && !all.some((m) => m.type === type); });
    if (!list.length) return; last = list[Math.floor(Math.random() * list.length)]; make(last);
  }

  // ---------- The end of a mission ----------
  function finish(m, won, why = TEXT.failed) {
    if (m.over) return;
    m.over = won ? 1 : -1; m.shown = 0; m.card.box.dataset.state = won ? 'won' : 'lost'; m.card.what.textContent = won ? TEXT.done : why;
    for (const t of m.targets) if (t.health > 0 && !t.lost) away(t);
    if (m.ace && !m.ace.gone) m.ace.leaving = true;
    if (won) { streak++; money.pay(m.title, m.prize); landing.say(streak > 1 ? `${TEXT.done} ${TEXT.streak(streak)}` : TEXT.done, 4); sound.play('prize', { onScreen: true }); } else streak = 0;
  }
  const away = (t) => { t.lost = true; t.look.busy = false; t.look.group.visible = false; };
  function burst(t) {
    away(t); const big = t.shape === 'ammo', p = t.position; explosion.burst(p, push.copy(t.velocity).multiplyScalar(0.4), true);
    if (big) for (let i = 0; i < 14; i++) kit.boom(i * 0.16, spot.set(p.x + between(-8, 8), between(6, 26), p.z + between(-45, 45)), i % 3 !== 1); else if (t.shape !== 'raider') { kit.boom(0.12, kit.around(p, 8), true); kit.boom(0.3, kit.around(p, 12), 'rocket'); }
    if (big) reds.blast(spot.set(p.x, 0.5, p.z), 200, 120);
  }
  function harm(t, amount) {
    if (t.lost || t.mission.over) return;
    if (t.shape === 'pirate' && amount >= 20) amount = 1000 + t.health;       // not with a missile
    t.health -= amount;
    if (!boss()) { harmed.set(t.id, (harmed.get(t.id) || 0) + amount); t.health = Math.max(t.health, 0.5); return; }
    if (t.health > 0) return;
    const m = t.mission; burst(t);
    if (t.shape === 'pirate' && t.health < -500) finish(m, false); else if (m.targets.every((one) => one.lost)) finish(m, true);
  }
  function struck(id, amount) { for (const m of all) for (const t of m.targets) if (t.id === id && !t.lost) harm(t, amount); }
  // I shot something down (see game.js).
  function kill() { for (const m of all) if (m.type === 'kills' && !m.over && ++m.count >= 3) finish(m, true); }

  // ---------- Every frame ----------
  let crashed = false;
  function update(dt) {
    if (flight.crashed && !crashed) streak = 0; crashed = flight.crashed;
    if (boss() && !held && !flight.crashed && !landing.grounded && (wait -= dt) <= 0) { if (all.filter((m) => !m.over).length < SETTINGS.most) choose(); wait = between(...SETTINGS.every); }
    for (const m of all) {
      m.age += dt; if (m.over) { m.shown += dt; continue; }
      for (const t of m.targets) if (!t.lost) {
        if (m.type === 'guard' && m.age < t.n * 9) { t.position.set(0, -500, 0); t.fresh = true; t.look.group.visible = false; continue; }
        where(m, t.n, m.age, spot); where(m, t.n, m.age + 0.15, other); const dx = other.x - spot.x, dz = other.z - spot.z, turn = Math.hypot(dx, dz) > 0.02 ? Math.atan2(-dx, -dz) : t.heading;
        let bend = turn - t.heading; bend = Math.atan2(Math.sin(bend), Math.cos(bend)); t.bank = THREE.MathUtils.damp(t.bank || 0, clamp(bend / Math.max(dt, 0.005) * 1.1, -1, 1), 3, dt);
        kit.move(t, spot.x, spot.y, spot.z, turn, dt); const g = t.look.group; g.visible = true; g.position.copy(t.position); if (t.shape === 'ammo') g.position.y = 0; if (t.shape === 'pirate') g.position.y = 0.3; g.rotation.set(t.shape === 'ammo' || t.shape === 'pirate' ? 0 : Math.asin(clamp((other.y - spot.y) / Math.max(other.distanceTo(spot), 0.1), -1, 1)), turn, t.shape === 'ammo' ? 0 : t.bank, 'YXZ'); kit.above(g, t.position.y);
        if (t.health < t.full * 0.6 && (t.smoke = (t.smoke || 0) - dt) <= 0) { t.smoke = 0.15; explosion.blaze(spot.copy(t.position).setY(t.position.y + (t.shape === 'ammo' ? 14 : 1)), t.shape === 'ammo' ? 2.4 : 0.8); }
        if (!boss()) continue;
        if (t.shape === 'raider' && t.position.distanceTo(friend(m, other)) < 70) { burst(t); kit.boom(0.1, other, false); finish(m, false); break; }
      }
      if (!boss() || m.over) continue;
      if (m.ace) { if (m.ace.dodged) { m.ace.dodged = false; landing.say(TEXT.dodge, 2.5); explosion.burst(m.ace.position, push.copy(m.ace.velocity), 'rocket'); } if (m.ace.gone) { finish(m, !!m.ace.killed); continue; } }
      if (m.type === 'gate' && skyline.passed.slice(m.passed).some((o) => o.id === m.extra)) { finish(m, true); continue; }
      if (m.crate) { if (m.crate.caught) { finish(m, true); continue; } if (m.crate.over) { finish(m, false); continue; } if (m.age > 55 && !m.torn) { m.torn = true; explosion.burst(spot.copy(m.crate.position).setY(m.crate.position.y + 9), push.set(0, 0, 0), 'rocket'); supply.rip(m.crate); } }
      if (m.age > m.limit) finish(m, m.type === 'guard', TEXT.late);
    }
    for (const m of all) if (m.over && m.shown > SETTINGS.show) m.card.box.remove();
    all = all.filter((m) => !(m.over && m.shown > SETTINGS.show)); draw();
  }
  function stop(on) { held = on; if (on) { clearAll(); wait = Math.max(wait, 25); } }
  function clearAll() { for (const m of all) { for (const t of m.targets) if (!t.lost) away(t); if (m.ace && !m.ace.gone) m.ace.leaving = true; m.card.box.remove(); } all = []; harmed.clear(); }
  function clear() { clearAll(); wait = SETTINGS.first; streak = 0; for (const one of signs) one.hide(); }

  // ---------- The cards and the signs ----------
  const holder = document.createElement('div'); holder.id = 'missions'; holder.className = 'cards'; holder.dir = language.dir; document.body.append(holder);
  const PICTURES = {
    ace: '<path d="M12 2l2 7 8 5v2l-8-2-1 5 3 2v1l-4-1-4 1v-1l3-2-1-5-8 2v-2l8-5z"/>', chief: '<path d="M12 2l2 8 8 4v2l-8-1v5l2 2h-8l2-2v-5l-8 1v-2l8-4z"/>', spy: '<path d="M12 5l10 9-1 2-7-2-2 2-2-2-7 2-1-2z"/>', ammo: '<path d="M2 14h20l-3 6H5zM5 8h4v5H5zm5 0h4v5h-4zm6-4h3v9h-3z"/>',
    pirate: '<path d="M3 16h18l-3 5H6zM11 3h1v12h-1zM12 4l7 3-7 4z"/>', guard: '<path d="M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z"/>', kills: '<path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 3a7 7 0 110 14 7 7 0 010-14zm0 4a3 3 0 100 6 3 3 0 000-6z"/>', gate: '<path d="M3 2h18v20h-5V9H8v13H3z"/>', crate: '<path d="M4 9a8 7 0 0116 0l-6 5h-4zM8 15h8v7H8z"/>'
  };
  function card(m) {
    const e = document.createElement('section'); m.title = m.type === 'ace' ? `${TEXT.names.ace}: ${TEXT.aces[m.extra]}` : TEXT.names[m.type];
    const what = m.type === 'ace' ? TEXT.ace(TEXT.aces[m.extra]) : m.type === 'guard' ? TEXT.protect(m.ship ? TEXT.ship : TEXT.tanker) : TEXT.what[m.type];
    e.innerHTML = `<svg viewBox="0 0 24 24">${PICTURES[m.type]}</svg><b></b><em>$${m.prize.toLocaleString('en-US')}</em><span></span><u><i></i></u>`; e.querySelector('b').textContent = m.title; e.querySelector('span').textContent = what; holder.append(e);
    return { box: e, bar: e.querySelector('i'), what: e.querySelector('span') };
  }
  function draw() {
    dots = [];
    for (const m of all) {
      const left = m.over ? 0 : clamp(1 - m.age / m.limit, 0, 1); m.card.bar.style.transform = `scaleX(${left.toFixed(3)})`; if (!m.over) m.card.box.dataset.state = left < 0.25 ? 'low' : 'ok';
      if (m.type === 'kills' && !m.over) { const words = `${TEXT.what.kills} (${m.count}/3)`; if (m.card.what.textContent !== words) m.card.what.textContent = words; }
      if (m.over) continue;
      for (const t of m.targets) if (!t.lost && t.position.y > -100) dots.push({ position: t.position, name: m.type === 'guard' ? TEXT.target : m.title });
      if (m.type === 'guard') dots.push({ position: friend(m, m.friend ||= vector()).clone().setY(m.friend.y + 25), name: TEXT.escort, friend: true });
      const at = m.ace && !m.ace.gone ? m.ace.position : m.crate && !m.crate.over ? m.crate.position : m.spot; if (at) dots.push({ position: at, name: m.title });
      if (m.type === 'gate') { const o = skyline.openings[m.extra]; dots.push({ position: m.gate ||= vector(o.x, o.y + o.high / 2 + 8, o.z), name: m.title }); }
    }
  }
  const signs = Array.from({ length: 7 }, () => kit.sign('gold', true));
  function mark(camera, hidden) { signs.forEach((one, i) => { const d = hidden ? null : dots[i]; if (d) one.show(camera, spot.copy(d.position).setY(d.position.y + 12), d.name); else one.hide(); }); }

  // ---------- For the friends ----------
  const r = (n) => Math.round(n * 10) / 10, FIELDS = ['x', 'y', 'z', 'turn', 'pace', 'seed', 'ship', 'extra'];
  const pack = () => all.map((m) => [m.id, TYPES.indexOf(m.type), m.prize, r(m.age), m.over, ...FIELDS.map((f) => m[f]), m.targets.reduce((sum, t, i) => sum + (t.lost ? 0 : 1 << i), 0), ...(m.ace ? m.ace.position.toArray().map(Math.round) : [0, 0, 0])]);
  function unpack(list) {
    if (boss() || !Array.isArray(list)) return; const there = new Set();
    for (const d of list.slice(0, 4)) {
      if (!Array.isArray(d) || d.length !== 17 || !d.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) || !TYPES[d[1]] || !Number.isInteger(d[0]) || d[2] > 5000 || !(d[11] >= 0 && d[11] < 3) || (TYPES[d[1]] === 'ace' && !TEXT.aces[d[12]])) continue;
      const [id, type, prize, age, over] = d; there.add(id); let m = all.find((one) => one.id === id);
      if (!m) { if (over || done.has(id)) continue; m = add(id, TYPES[type], prize, Object.fromEntries(FIELDS.map((f, i) => [f, d[5 + i]])), age); }
      if (m.over) continue;
      if (Math.abs(m.age - age) > 0.8) m.age = age; else m.age += (age - m.age) * 0.2;
      m.targets.forEach((t, i) => { if (!t.lost && !(d[13] & 1 << i)) burst(t); });
      if (TYPES[type] === 'ace') m.spot = (m.spot || vector()).set(d[14], d[15], d[16]);
      if (over) { done.add(id); finish(m, over > 0); }
    }
    for (const m of all) if (!m.over && !there.has(m.id)) { m.over = -1; m.shown = 99; for (const t of m.targets) if (!t.lost) away(t); }
    for (const id of harmed.keys()) if (!all.some((m) => m.targets.some((t) => t.id === id && !t.lost))) harmed.delete(id);
  }
  const done = new Set();
  const live = () => all.filter((m) => !m.over).flatMap((m) => m.targets.filter((t) => !t.lost && t.position.y > -100));
  const api = {
    SETTINGS, TEXT, update, mark, make, kill, harm, struck, stop, clear, pack, unpack, solids: live, get targets() { return live(); },
    claims: () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100])),
    get list() { return all; }, get dots() { return dots; }, get streak() { return streak; }, get wait() { return wait; }, set wait(n) { wait = n; }
  };
  return api;
};
