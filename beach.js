// The battle on the beach: at home, in the defence, eight soldiers wait on the destroyers. A helicopter takes them (U), lands on the marked beach or drops them
// there with parachutes, and they fight against the boats and the people that come from the sea. Whoever is in the air covers them. Then they are picked up again.
// The enemies are the usual reds (reds.js), so the browser of the host decides about them as always. How the soldiers look, and the panel, are in ops.js.
window.createBeach = function createBeach(parts) {
  'use strict';
  const { ops, reds, kit, scene, explosion, sound, money, landing, plane, flight, fly, hangar, fleet, enemy, bosses, room, guard, net, mates } = parts;
  const { clamp, smoothstep } = THREE.MathUtils, { vector } = kit;

  // ---------- All settings ----------
  const SETTINGS = {
    men: 8, least: 2, x: 40, line: 64, apart: 11,                       // metres from the water: where the helicopter lands, and where they kneel, and between two of them
    near: 42, stop: 1.5, ship: 1.2, collect: 6,                         // metres and seconds, like in ops.js
    jump: { reach: 230, low: 90, high: 700, fall: 9 },
    run: 5, work: 80, limit: 240, rest: 6,                              // seconds: to their places, the battle, the longest wait for a helicopter, the result on the screen
    boats: [[0, 'raft', -1], [4, 'raft', 1], [16, 'boat', 0], [26, 'raft', -1], [36, 'raft', 1], [40, 'raft', 0]], from: -560,   // seconds, what, side; metres from the beach
    shoot: { wait: [1.6, 3.2], person: 52, boat: 90, hit: 0.3, power: 0.5 }, wound: { reach: 46, seconds: 22 },   // seconds between shots, metres; one enemy so near stops one soldier in so many seconds
    prize: 2200, each: 150
  };
  const TEXT = {
    title: tr`קרב על החוף`, deck: tr`נוחתים על משחתת ולוחצים U כדי לקחת לוחמים`, bossNow: tr`אי אפשר עכשיו: יש קרב בוס`, board: tr`8 לוחמים עלו! טסים אל החוף המסומן`,
    out: tr`הלוחמים תופסים עמדות`, won: tr`החוף ניצל! הלוחמים בבית`, lost: tr`הלוחמים הובסו. אפשר לנסות שוב מהמשחתת`, place: tr`החוף`, what: tr`להחזיק את החוף`,
    row: [tr`לוחמים`, tr`פולשים קרובים`],
    now: { fly: tr`נוחתים על החול בעיגול הירוק, או U מעליו להצנחה`, fight: tr`מחפים: פוגעים בסירות לפני שהן מגיעות לחוף`, close: tr`פולשים ליד הלוחמים! יורים עליהם עם Q`, wait: tr`הפולשים בדרך. ממריאים ומחפים מהאוויר` }
  };
  const O = ops.TEXT, spot = vector(), other = vector(), last = vector();
  const EMPTY = { n: 0, phase: 0, zone: 0, age: 0, men: SETTINGS.men, by: '', result: 0, from: [0, 0, 0], long: 0, back: false };
  let op = { ...EMPTY, from: [0, 0, 0] }, clock = 0, stood = 0, climb = 0, lost = false, saidAt = -1e6, wounds = 0, sent = 0, known = true, won = 0, boarding = 0;
  const team = () => { const one = room(); return one && one.flying ? one : null; }, me = () => (team() ? team().id : 'me'), boss = () => !team() || !!(guard() && guard().on && guard().host), mine = () => op.by === me();
  const here = () => !enemy.on && (!team() || !!(guard() && guard().on && !guard().attack));
  const flat = (p, at = plane.position) => Math.hypot(at.x - p.x, at.z - p.z), army = () => fly.heli && hangar.id !== 'heli';
  const places = reds.zones.map((z) => vector(SETTINGS.x, 0, z.z)), pad = () => places[op.zone] || places[0];
  // The beach where the enemy is now, or the one that is closest to me.
  function choose() {
    const boats = reds.targets.filter((b) => !b.base && b.zone), first = boats.sort((a, b) => b.position.x - a.position.x)[0]; if (first) return Math.max(0, reds.zones.indexOf(first.zone));
    return places.reduce((best, p, i) => (flat(p) < flat(places[best]) ? i : best), 0);
  }
  function turn(phase, more = {}) { Object.assign(op, { phase, age: 0 }, more); entered(true); }
  function entered(loud) {
    stood = climb = 0; lost = false; wounds = 0; const { phase } = op, say = (words, seconds = 5) => { if (loud) landing.say(words, seconds); };
    if (phase === 1) { say(mine() ? TEXT.board : O.other(team() ? team().nameOf(op.by) : ''), 7); if (loud) sound.play('clunk', { onScreen: true }); }
    if (phase === 2) { sent = 0; say(op.from[1] ? O.chute : TEXT.out, 4); }
    if (phase === 4 && !op.back && loud) { say(O.done, 6); sound.play('prize', { onScreen: true }); }
    if (phase === 5) say(O.got, 6);
    if (phase === 6 && loud) { if (op.result > 0) { won++; landing.say(TEXT.won, 5); money.pay(TEXT.title, SETTINGS.prize + SETTINGS.each * op.men); sound.play('prize', { onScreen: true }); } else landing.say(TEXT.lost, 6); }
  }

  // ---------- What a pilot asks for; the host answers ----------
  function ask(what, p = null) { if (boss()) { answer(what, me(), p); return; } if (clock - saidAt < 0.4) return; saidAt = clock; net().send('bq', { a: what, n: op.n, p, z: choose() }); }
  function answer(what, who, p, zone = choose()) {
    const place = Array.isArray(p) && p.length === 3 && p.every((n) => Number.isFinite(n) && Math.abs(n) < 1e5) ? p.map((n) => Math.round(n)) : null, by = op.by === who;
    if (what === 'board' && op.phase === 0 && !bosses.on && places[zone]) { op = { ...EMPTY, n: op.n + 1, by: who, zone }; turn(1); }
    else if (what === 'out' && op.phase === 1 && by && place && Math.hypot(place[0] - pad().x, place[2] - pad().z) < SETTINGS.jump.reach + 60) turn(2, { from: place, long: place[1] > 0 ? clamp(place[1] / SETTINGS.jump.fall, 6, 80) : SETTINGS.run });
    else if (what === 'in' && op.phase === 4 && op.men > 0) turn(5, { by: who });
    else if (what === 'home' && op.phase === 5 && by) turn(6, { result: 1 });
    else if (what === 'crash' && by && op.phase === 1) { landing.say(O.again, 6); turn(0, { by: '' }); }
    else if (what === 'crash' && by && op.phase === 5) { landing.say(O.back, 6); turn(4, { by: '', back: true, men: Math.max(Math.min(op.men, SETTINGS.least), op.men - 2) }); }
  }
  const listen = () => net().on('bq', (d, from) => { if (team() && here() && boss() && d.n === op.n && typeof d.a === 'string') answer(d.a, from, d.p, Number.isInteger(d.z) ? d.z : -1); });

  // The key U in the defence.
  function press() {
    if (!here() || flight.crashed) return;
    if (op.phase === 0) { if (!landing.ship || !landing.parked) { landing.say(TEXT.deck, 5); return; } if (bosses.on) { landing.say(TEXT.bossNow, 4); return; } if (!army()) hangar.lend('storm'); ask('board'); return; }
    if (landing.ship && landing.parked && !army() && op.phase < 6) { if (hangar.lend('storm')) landing.say(O.lent, 6); return; }
    if (op.phase !== 1 || !mine()) { landing.say(O.busy, 3); return; } if (landing.grounded) return;
    const J = SETTINGS.jump, up = plane.position.y;
    if (flat(pad()) > J.reach) landing.say(O.far, 3); else if (up < J.low) landing.say(O.low, 4); else if (up > J.high) landing.say(O.tall, 4); else if (flight.speed > 56) landing.say(O.slow, 4); else ask('out', [plane.position.x, up, plane.position.z]);
  }
  const padUnder = (x, z) => { if (!here() || !op.phase) return null; const p = pad(); return Math.hypot(x - p.x, z - p.z) < SETTINGS.near ? p : null; };
  function pilot(dt) {
    const carrying = mine() && (op.phase === 1 || op.phase === 5), jumped = last.distanceTo(plane.position) > 300; last.copy(plane.position);
    if (carrying && (flight.crashed || jumped)) lost = true; if (lost && carrying) { ask('crash'); return; }
    const still = landing.grounded && fly.heli && flight.speed < 0.5 && !flight.crashed, close = still && flat(pad()) < SETTINGS.near; stood = still ? stood + dt : 0;
    if (close && op.phase === 1 && mine() && stood > SETTINGS.stop) ask('out', [plane.position.x, 0, plane.position.z]);
    if (close && op.phase === 4) { if (!climb) landing.say(O.climb, SETTINGS.collect); climb += dt; if (climb > SETTINGS.collect) ask('in'); } else climb = 0;
    if (op.phase === 5 && mine() && landing.ship && landing.parked && stood > SETTINGS.ship) ask('home');
  }

  // ---------- The battle ----------
  const waits = Array.from({ length: SETTINGS.men }, () => 1), post = (i, out) => out.set(SETTINGS.line + (i % 3) * 3 - 3, 0, pad().z + (i - (SETTINGS.men - 1) / 2) * SETTINGS.apart);
  const running = () => reds.people.filter((p) => (p.state === 'run' || p.state === 'jump') && !p.leaving), afloat = () => reds.targets.filter((b) => !b.base);
  let close = 0;
  function fight(dt) {
    const S = SETTINGS.shoot, list = running(), boats = afloat(), heard = flat(pad()) < 2500; close = 0;
    for (const p of list) if (Math.abs(p.position.x - SETTINGS.line) < SETTINGS.wound.reach && Math.abs(p.position.z - pad().z) < SETTINGS.men * SETTINGS.apart / 2 + 15) close++;
    for (let i = 0; i < op.men; i++) {
      if ((waits[i] -= dt) > 0) continue; waits[i] = kit.between(...S.wait); post(i, spot); let best = null, far = S.person;
      for (const p of list) { const d = Math.hypot(p.position.x - spot.x, p.position.z - spot.z); if (d < far) { far = d; best = p; } }
      let boat = null; if (!best) { far = S.boat; for (const b of boats) { const d = Math.hypot(b.position.x - spot.x, b.position.z - spot.z); if (d < far) { far = d; boat = b; } } }
      if (!best && !boat) continue; const at = (best || boat).position;
      if (heard) { explosion.chip(other.copy(spot).setY(1.5), kit.vector(0, 1, 0), true); explosion.chip(kit.around(at, 1, 0.6).setY(1), kit.vector(0, 3, 0), true); if (i % 3 === 0) sound.play('shot', { place: spot, rate: 1.15, loud: 0.6 }); }
      if (!boss()) continue; if (best) { if (Math.random() < S.hit) reds.ground(other.copy(best.position).setY(0), 0.6); } else reds.harm(boat, S.power, other.copy(boat.position));
    }
    if (boss() && close) { wounds += dt * close / SETTINGS.wound.seconds; if (wounds >= 1) { wounds = 0; op.men--; if (op.men <= 0) turn(6, { result: -1, men: 0 }); } }
  }
  function attack() {                                                 // their boats come one after the other
    const total = op.phase === 2 ? op.age : op.long + op.age, zone = reds.zones[op.zone];
    while (sent < SETTINGS.boats.length && total >= SETTINGS.boats[sent][0]) { const [, kind, side] = SETTINGS.boats[sent++]; reds.launch(kind, zone, SETTINGS.from, zone.z + side * 70, clamp(side * 45, -zone.half, zone.half)); }
  }

  // ---------- The marked place ----------
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; { const g = canvas.getContext('2d'); g.strokeStyle = '#e9ffe6'; g.fillStyle = 'rgba(40,110,60,.55)'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.lineWidth = 10; g.stroke(); g.fillStyle = '#e9ffe6'; g.fillRect(82, 66, 20, 124); g.fillRect(154, 66, 20, 124); g.fillRect(82, 118, 92, 20); }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mat = new THREE.Mesh(new THREE.CircleGeometry(16, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); mat.receiveShadow = true; mat.visible = false; mat.renderOrder = 20; scene.add(mat);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 420, 24, 1, true).translate(0, 210, 0), new THREE.MeshBasicMaterial({ color: 0x3dff86, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending })); beam.visible = false; beam.renderOrder = 1001; scene.add(beam);
  const sign = kit.sign('ops', true);

  // ---------- Every frame ----------
  function update(dt) {
    clock += dt; if (!here()) { if (op.phase) reset(); return; } pilot(dt); if (!op.phase) return; op.age += dt; const { phase, age } = op;
    if (phase === 3 || phase === 4) fight(dt); if (!boss()) return; if (phase === 2 || phase === 3) attack();
    if (op.phase !== phase) return;
    if (phase === 2 && age >= op.long) turn(3); else if (phase === 3 && age >= SETTINGS.work) turn(4, { by: '', back: false }); else if (phase === 4 && age >= SETTINGS.limit) turn(6, { result: -1 }); else if (phase === 6 && age >= SETTINGS.rest) turn(0, { by: '' });
    else if (team() && (phase === 1 || phase === 5) && !team().ids().includes(op.by)) answer('crash', op.by);
  }
  function reset() { op = { ...EMPTY, from: [0, 0, 0] }; known = boss(); stood = climb = 0; lost = false; hide(); }
  function hide() { if (ops.lent) { ops.lent = false; for (const m of ops.men) m.group.visible = false; ops.panel(null); } mat.visible = beam.visible = false; sign.hide(); }
  function taxi() {
    const good = (at) => flat(pad(), at) < SETTINGS.near && at.y < 5; if (fly.heli && !flight.crashed && landing.grounded && good(plane.position)) return plane.position;
    const list = team() && mates() ? mates().list : [], one = list.find((m) => m.news && m.news.ground && m.look && PLANES[m.look.type].heli && good(m.position)); return one ? one.position : null;
  }
  const around = (i, x, z, r, out) => { const a = i / SETTINGS.men * Math.PI * 2 + 0.3; return out.set(x + r * Math.cos(a), 0, z + r * Math.sin(a)); };
  const start = vector(), aim = vector();
  function people(dt) {
    const { phase, age } = op, p = pad(), car = phase === 4 ? taxi() : null; boarding = car ? Math.min(1, boarding + dt / SETTINGS.collect) : 0;
    ops.men.forEach((m, i) => {
      const on = phase >= 2 && phase <= 4 && i < op.men && !(car && boarding >= 0.98); if (m.group.visible !== on) { m.group.visible = on; m.at.set(0, 0, 0); } if (!on) return;
      post(i, start); let high = 0; aim.set(-60, 0, start.z);
      if (phase === 2) { const k = clamp(age / op.long, 0, 1), falling = op.from[1] > 0; around(i, op.from[0], op.from[2], falling ? 1 + i * 2.5 : 4, other); if (falling) { around(i, p.x, p.z, 14, start).sub(other).multiplyScalar(k).add(other); high = Math.max(0, op.from[1] * (1 - k) + (i % 3) * 6 * (1 - k)); } else { start.sub(other).multiplyScalar(smoothstep(k, 0, 1)).add(other); } }
      else if (phase === 3 && op.from[1] > 0 && age < 8) { around(i, p.x, p.z, 14, other); start.sub(other).multiplyScalar(smoothstep(age, 0, 8)).add(other); }
      else if (phase === 4 && car) { around(i, car.x, car.z, 2.5, other); start.lerp(other, smoothstep(boarding, 0, 0.95)); }
      ops.stand(m, i, start, 0, high, dt, aim);
    });
  }
  function draw(dt) {
    if (!here() || !op.phase) { if (ops.lent) hide(); return; } ops.lent = true; people(dt);
    const { phase, age } = op, p = pad(), marked = phase >= 1 && phase <= 4, far = flat(p); mat.visible = marked; mat.position.set(p.x, 0.14, p.z);
    beam.visible = marked; beam.position.copy(p); beam.material.opacity = (0.16 + 0.06 * Math.sin(clock * 3)) * smoothstep(far, 25, 110); beam.material.color.setHex(phase === 2 || phase === 3 ? 0xff9a2e : 0x3dff86);
    if (flight.crashed) { ops.panel(null); return; }
    const work = phase === 3 ? clamp(age / SETTINGS.work, 0, 1) : 0, near = far < SETTINGS.near;
    const what = phase === 1 ? (mine() ? TEXT.now.fly : O.other(team() ? team().nameOf(op.by) : '')) : phase === 2 ? TEXT.out : phase === 3 ? (landing.grounded ? TEXT.now.wait : close ? TEXT.now.close : TEXT.now.fight)
      : phase === 4 ? (climb || (landing.grounded && near && fly.heli) ? O.climb : fly.heli ? O.now.pick : O.now.cover) : phase === 5 ? (mine() ? O.now.home : O.now.escort) : op.result > 0 ? TEXT.won : TEXT.lost;
    ops.panel({ step: [0, 0, 0, 1, 2, 3, 4][phase], what, state: phase === 6 ? (op.result > 0 ? 'won' : 'lost') : phase === 4 ? (climb || age < SETTINGS.limit - 60 ? 'go' : 'low') : phase === 3 && close ? 'fight' : 'ok',
      left: phase === 3 ? `${TEXT.what}: ${Math.round(work * 100)}%` : phase === 4 && !climb ? O.left(Math.max(0, Math.ceil(SETTINGS.limit - age))) : '', men: phase < 6 ? `${TEXT.row[0]}: ${op.men}/${SETTINGS.men}${close ? ` · ${TEXT.row[1]}: ${close}` : ''}` : '',
      part: phase === 2 ? age / op.long : phase === 3 ? work : phase === 4 ? (climb ? climb / SETTINGS.collect : 1 - age / SETTINGS.limit) : phase === 6 ? 1 : 0 });
  }
  function goal() { const { phase } = op; return !here() || !phase || phase === 6 ? null : phase === 5 ? [fleet.nearest(plane.position).position, O.ship] : [pad(), TEXT.place]; }
  function mark(camera, hidden) { const g = hidden ? null : goal(); if (g && flat(g[0]) > 120) sign.show(camera, spot.copy(g[0]).setY(g[0].y + 26), g[1]); else sign.hide(); }

  // ---------- For the friends ----------
  const short = (n) => Math.round(n * 10) / 10, pack = () => [op.n, op.phase, op.zone, short(op.age), op.men, op.by, op.result, op.from, short(op.long), op.back ? 1 : 0];
  function unpack(d) {
    if (boss() || !here() || !Array.isArray(d) || d.length !== 10) return; const [n, phase, zone, age, many, by, result, from, long, back] = d, whole = (v, most) => Number.isInteger(v) && v >= 0 && v <= most;
    if (!whole(n, 1e6) || !whole(phase, 6) || !places[zone] || !(age >= 0 && age < 1e5) || !whole(many, SETTINGS.men) || typeof by !== 'string' || by.length > 6 || ![-1, 0, 1].includes(result) || !Array.isArray(from) || from.length !== 3 || !from.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5) || !(long >= 0 && long < 200)) return;
    const was = op.phase, old = op.n, loud = known; known = true; if (Math.abs(op.age - age) > 0.8 || phase !== was) op.age = age; else op.age += (age - op.age) * 0.2;
    if (loud && phase !== was && was === 5 && phase === 4) landing.say(O.back, 6); if (loud && was === 1 && phase === 0) landing.say(O.again, 6);
    Object.assign(op, { n, phase, zone, men: many, by, result, from, long, back: !!back }); if (phase !== was || n !== old) entered(loud);
  }
  return { SETTINGS, TEXT, press, listen, update, draw, mark, reset, pack, unpack, padUnder, places, get op() { return op; }, get won() { return won; }, get close() { return close; }, get dots() { const g = goal(); return g ? [{ position: g[0], name: g[1], op: true }] : []; } };
};
