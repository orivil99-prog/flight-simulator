// The commandos. On the deck of the ship eight soldiers board a helicopter (U). It lands at one of three marked places in the enemy land, or they jump there with
// parachutes. They work, enemy cars come, and a friend covers them from above. Then a helicopter lands again, takes them, and brings them home to the ship.
// Everything lost on the way can be tried again. With friends the host decides (see guard.js); where everybody stands follows from the age only.
// Here are also the prizes: things that cannot be bought. Every place gives another one, and all three together give the Owl.
window.createOps = function createOps(parts) {
  'use strict';
  const { gunship, land, kit, scene, explosion, sound, money, landing, plane, flight, fly, threat, enemy, hangar, fleet, room, guard, mates, net } = parts;
  const { clamp, smoothstep, lerp } = THREE.MathUtils, { vector, box, tube, pole } = kit;

  // ---------- All settings ----------
  const SETTINGS = {
    men: 8, least: 2,                                  // on the way home a crash costs two of them, but never the last two
    near: 45, stop: 1.5, ship: 1.2,                    // metres from the middle of the place, seconds standing there until they run out, and on the ship
    jump: { reach: 230, low: 90, high: 700, fall: 9 }, // metres: around the place, height above it; m/s with the parachute
    tall: 1.3, run: 9, work: 75, limit: 260, collect: 6,          // seconds: from the helicopter to the building; their work; the longest wait for a helicopter; to climb in
    cars: { first: 12, second: 10, gap: 5, speed: 12, from: 520, to: 150, health: 30, wound: 16, back: 1.1, prize: 150, range: 800, wait: [4, 7], miss: 0.016 },   // seconds, m/s, metres. wound: seconds until one car stops one soldier; back: how much the soldiers hurt a car every second
    prize: 2500, each: 150, rest: 6,                   // dollars; seconds that the result stays
    shield: { holds: 30, again: 40 }, cannon: 1.6, warhead: 1.5
  };
  const SITES = [
    { id: 'relay', at: [55, -12], prize: 'shield', name: tr`תחנת ההאזנה`, what: tr`לנתק את האנטנות` },
    { id: 'store', at: [-55, 10], prize: 'cannon', name: tr`מחסן הנשק`, what: tr`לפוצץ את המחסן` },
    { id: 'lab', at: [50, 25], prize: 'warhead', name: tr`מעבדת הטילים`, what: tr`לקחת את התוכניות` }
  ];
  const PRIZES = {
    shield: { name: tr`מגן אנרגיה`, about: tr`סופג את הפגיעות הראשונות, ונטען שוב אחרי 40 שניות בלי פגיעה` },
    cannon: { name: tr`תותח 30 מ"מ`, about: tr`כל כדור פוגע ב־60% יותר ומתפוצץ, בכל מטוס שיש לו מקלע` },
    warhead: { name: tr`ראש נפץ כבד`, about: tr`כל טיל פוגע במטרות של האויב ב־50% יותר` },
    owl: { name: tr`הינשוף`, about: tr`מסוק חמקן שאי אפשר לקנות: מהיר ומשוריין יותר ממסוק התקיפה` }
  };
  const TEXT = {
    elsewhere: tr`מבצעי הלוחמים יוצאים רק בביירות`, row: tr`לוחמים (U)`, ready: tr`במשחתת`, aboard: tr`על המסוק`, jumping: tr`יורדים`, wait: tr`מחכים לאיסוף`, home: tr`בדרך הביתה`,
    deck: tr`הלוחמים מחכים על המשחתת. נוחתים שם ולוחצים U`, busy: tr`הלוחמים כבר בפעולה`, board: tr`8 לוחמים עלו! נוחתים באזור ירוק, או U מעליו להצנחה`, other: (name) => tr`${name} מטיס את הלוחמים. מחפים עליו מלמעלה!`,
    lent: tr`קיבלתם מסוק בהשאלה. טסים לאסוף את הלוחמים`,
    far: tr`עוד לא מעל אזור ירוק`, low: tr`נמוך מדי להצנחה. צריך 90 מ' מעל הקרקע, או לנחות`, tall: tr`גבוה מדי להצנחה. יורדים מתחת ל־700 מ'`, slow: tr`מהר מדי להצנחה. מאטים מתחת ל־200 קמ"ש`,
    out: tr`הלוחמים בחוץ! מחפים עליהם מלמעלה`, chute: tr`הלוחמים קפצו! מחפים עליהם מלמעלה`, cars: tr`רכבי אויב מתקרבים אל הלוחמים!`, done: tr`המשימה הושלמה! מסוק צריך לנחות ולאסוף אותם. אין מסוק? U על המשחתת`, climb: tr`הלוחמים עולים. לא ממריאים!`, got: tr`כולם עלו! חוזרים לנחות על המשחתת`,
    back: tr`המסוק נפל. הלוחמים מחכים לאיסוף חדש`, again: tr`המסוק נפל בדרך. אפשר לנסות שוב מהמשחתת`, won: tr`מבצע מושלם! הלוחמים בבית`, lost: tr`המבצע נכשל. אפשר לנסות שוב מהמשחתת`, prize: (name) => tr`פרס חדש: ${name}!`, op: tr`מבצע לוחמים`, car: tr`רכב אויב`,
    men: (n) => tr`${n} לוחמים`, go: tr`טסים לאזור ירוק`, left: (s) => tr`עוד ${s} שניות`, ship: tr`לנחות על המשחתת`, shieldOff: tr`המגן ספג את הפגיעה ונטען מחדש`, shieldOn: tr`המגן מוכן`,
    steps: [tr`מורידים`, tr`מחפים`, tr`אוספים`, tr`חוזרים`], row0: tr`לוחמים`, row1: tr`רכבי אויב`,
    now: { fly: tr`נוחתים בעיגול ירוק, או U מעליו להצנחה`, out: tr`הלוחמים יורדים אל היעד`, up: tr`עוד לא אוספים! ממריאים ומחפים מלמעלה`, guard: tr`נשארים באוויר מעל הלוחמים ומחכים לרכבים`, shoot: tr`יורים על הרכבים: Q להחזיק, התותח מכוון לבד`, shootPlane: tr`משמידים את הרכבים האדומים עם Q או F`,
      pick: tr`עכשיו אוספים! נוחתים בעיגול ומחכים`, cover: tr`מסוק בא לאסוף אותם. ממשיכים לחפות`, home: tr`טסים אל המשחתת ונוחתים עליה`, escort: tr`מלווים את המסוק אל המשחתת` },
    how: (name) => tr`זוכים בו במבצע לוחמים: ${name}`, all: tr`זוכים בו אחרי שלושת המבצעים`, on: tr`פועל`, off: tr`כבוי`
  };
  const FIRST = 7000000, PLACE = 'flight-simulator-prizes', pads = land.SPOTS.pads, spot = vector(), other = vector(), push = vector();

  // ---------- The prizes, kept in the browser ----------
  const book = { won: {}, off: {} };
  try { const d = JSON.parse(localStorage.getItem(PLACE)); for (const key of ['won', 'off']) for (const id in PRIZES) if (d && d[key] && d[key][id]) book[key][id] = 1; } catch { /* nothing saved */ }
  const keep = () => { try { localStorage.setItem(PLACE, JSON.stringify(book)); } catch { /* play without saving */ } };
  const has = (id) => !!book.won[id], works = (id) => has(id) && !book.off[id];
  function fit() { Object.assign(hangar.load, { cannon: works('cannon') ? SETTINGS.cannon : 1, warhead: works('warhead') ? SETTINGS.warhead : 1 }); hangar.tune(); }
  function flip(id) { if (!has(id) || id === 'owl') return; if (book.off[id]) delete book.off[id]; else book.off[id] = 1; keep(); fit(); }
  function forget() { book.won = {}; book.off = {}; keep(); fit(); }
  function win(site) {
    const list = [SITES[site].prize].filter((id) => !has(id)); for (const id of list) book.won[id] = 1; if (!has('owl') && SITES.every((s) => has(s.prize))) { book.won.owl = 1; list.push('owl'); } if (has('owl')) hangar.give('owl');
    keep(); fit(); list.forEach((id, i) => setTimeout(() => { landing.say(TEXT.prize(PRIZES[id].name), 6); sound.play('prize', { onScreen: true, loud: 1.3 }); }, 3500 + i * 6500));
  }
  // The shield: takes the first points of every attack. Returns what is left of the hit.
  let holds = SETTINGS.shield.holds, quiet = 0;
  function shield(points) { if (!works('shield')) return points; quiet = SETTINGS.shield.again; if (holds <= 0) return points; const rest = Math.max(0, points - holds); holds = Math.max(0, holds - points); if (!holds) landing.say(TEXT.shieldOff, 3); return rest; }

  // ---------- The state ----------
  // phase: 0 on the ship, 1 on the way there, 2 running out or falling, 3 working, 4 waiting, 5 on the way home, 6 over (result 1 or -1). by: who flies them.
  const EMPTY = { n: 0, phase: 0, site: 0, age: 0, men: SETTINGS.men, by: '', result: 0, from: [0, 0, 0], long: 0, many: 2 };
  let op = { ...EMPTY, from: [0, 0, 0] }, cars = [], known = true, stood = 0, climb = 0, lost = false, saidAt = -1e6, clock = 0; const harmed = new Map(), last = vector();
  const team = () => { const one = room(); return one && one.flying ? one : null; }, me = () => (team() ? team().id : 'me'), boss = () => !team() || !!(guard() && guard().host), mine = () => op.by === me(), away = () => enemy.on && enemy.state === 'here' && enemy.country === 'beirut';
  const pad = () => pads[op.site], total = () => (op.phase === 3 ? op.age : op.phase === 4 ? SETTINGS.work + op.age : 0);
  function turn(phase, more = {}) { Object.assign(op, { phase, age: 0 }, more); entered(true); }

  // What happens in every browser when a new part of the operation begins. loud: not when I only come in the middle.
  function entered(loud) {
    stood = climb = 0; lost = false; const { phase } = op, say = (words, seconds = 5) => { if (loud) landing.say(words, seconds); };
    if (phase === 0 || phase === 1) dropCars(); if ((phase === 3 || phase === 4) && !cars.length) makeCars();
    if (phase === 1) { say(mine() ? TEXT.board : TEXT.other(team() ? team().nameOf(op.by) : ''), 8); if (loud) sound.play('clunk', { onScreen: true }); }
    if (phase === 2) say(op.from[1] ? TEXT.chute : TEXT.out, 4);
    if (phase === 4 && !op.back) { say(TEXT.done, 5); if (loud) { sound.play('prize', { onScreen: true }); const { x, y, z } = building(op.site); if (op.site !== 2) for (let i = 0; i < 6; i++) kit.boom(1 + i * 0.25, spot.set(x + (i % 3 - 1) * 5, y + 3 + i, z + (i % 2) * 6 - 3), i % 2 === 0); } }
    if (phase === 5) say(TEXT.got, 6);
    if (phase === 6 && loud) { if (op.result > 0) { landing.say(TEXT.won, 4); money.pay(TEXT.op, SETTINGS.prize + SETTINGS.each * op.men); sound.play('prize', { onScreen: true }); win(op.site); } else landing.say(TEXT.lost, 6); }
  }

  // What a pilot asks for. The host answers, also his own.
  function ask(what, more = {}) {
    if (boss()) { answer(what, me(), more); return; } if (clock - saidAt < 0.4) return; saidAt = clock; net().send('oq', { a: what, n: op.n, ...more });
  }
  function answer(what, who, { s, p } = {}) {
    const place = Array.isArray(p) && p.length === 3 && p.every((n) => Number.isFinite(n) && Math.abs(n) < 1e5) ? p.map((n) => Math.round(n)) : null, by = op.by === who, fall = place && place[1];
    if (what === 'board' && op.phase === 0) { op = { ...EMPTY, n: op.n + 1, many: Math.min(4, 1 + (team() ? team().ids().length : 1)), by: who }; turn(1); }
    else if (what === 'out' && op.phase === 1 && by && pads[s] && place && Math.hypot(place[0] - pads[s].x, place[2] - pads[s].z) < SETTINGS.jump.reach + 60) turn(2, { site: s, from: place, long: fall > 0 ? clamp(fall / SETTINGS.jump.fall, 6, 80) : SETTINGS.run });
    else if (what === 'in' && op.phase === 4 && op.men > 0) turn(5, { by: who });
    else if (what === 'home' && op.phase === 5 && by) turn(6, { result: 1 });
    else if (what === 'crash' && by && op.phase === 1) { tell(TEXT.again); turn(0, { by: '' }); }
    else if (what === 'crash' && by && op.phase === 5) { tell(TEXT.back); turn(4, { by: '', back: true, men: Math.max(Math.min(op.men, SETTINGS.least), op.men - 2) }); }
  }
  const tell = (words) => landing.say(words, 6);
  const listen = () => net().on('oq', (d, from) => { if (team() && guard().attack && guard().host && d.n === op.n && typeof d.a === 'string') answer(d.a, from, { s: Number.isInteger(d.s) && d.s >= 0 && d.s < 3 ? d.s : -1, p: d.p }); });   // called once, when the net is there

  // ---------- The key U ----------
  const army = () => fly.heli && hangar.id !== 'heli';                // the soldiers do not fly with the blue one
  function press() {
    if (enemy.on && enemy.country !== 'beirut') landing.say(TEXT.elsewhere, 4); if (!away() || flight.crashed) return;
    if (op.phase === 0) { if (!landing.ship || !landing.parked) { landing.say(TEXT.deck, 5); return; } if (!army()) hangar.lend('storm'); ask('board'); return; }
    if (landing.ship && landing.parked && !army() && op.phase < 6) { if (hangar.lend('storm')) landing.say(TEXT.lent, 6); return; }   // to pick them up
    if (op.phase !== 1 || !mine()) { landing.say(TEXT.busy, 3); return; } if (landing.grounded) return;
    const s = nearest(), p = pads[s], up = plane.position.y - p.y, J = SETTINGS.jump;
    if (flat(p) > J.reach) landing.say(TEXT.far, 3); else if (up < J.low) landing.say(TEXT.low, 4); else if (up > J.high) landing.say(TEXT.tall, 4); else if (flight.speed > 56) landing.say(TEXT.slow, 4); else ask('out', { s, p: [plane.position.x, up, plane.position.z] });
  }
  const flat = (p, at = plane.position) => Math.hypot(at.x - p.x, at.z - p.z), nearest = () => pads.reduce((best, p, i) => (flat(p) < flat(pads[best]) ? i : best), 0);
  const padUnder = (x, z) => (enemy.on && enemy.country === 'beirut' ? pads.find((p) => Math.hypot(x - p.x, z - p.z) < 60) || null : null);     // where a helicopter can stand (see landing.js)

  // My own helicopter: does it stand where the soldiers need it?
  function pilot(dt) {
    const carrying = mine() && (op.phase === 1 || op.phase === 5), jumped = last.distanceTo(plane.position) > 300; last.copy(plane.position);
    if (carrying && (flight.crashed || jumped)) lost = true; if (lost && carrying) { ask('crash'); return; }
    const still = landing.grounded && fly.heli && flight.speed < 0.5 && !flight.crashed, here = pads.findIndex((p) => flat(p) < SETTINGS.near + 15);
    stood = still ? stood + dt : 0;
    if (still && op.phase === 1 && mine() && here >= 0 && stood > SETTINGS.stop) ask('out', { s: here, p: [plane.position.x, 0, plane.position.z] });
    if (still && op.phase === 4 && here === op.site) { if (!climb) landing.say(TEXT.climb, SETTINGS.collect); climb += dt; if (climb > SETTINGS.collect) ask('in'); } else climb = 0;
    if (op.phase === 5 && mine() && landing.ship && landing.parked && stood > SETTINGS.ship) ask('home');
  }

  // ---------- The enemy cars ----------
  // From where the ground is good enough to drive to every place: found once, the same in every browser.
  const ways = pads.map(() => null);
  function waysOf(s) {
    if (ways[s]) return ways[s]; const p = pads[s], list = [], C = SETTINGS.cars;
    for (let k = 0; k < 24; k++) { const a = k / 12 * Math.PI, x = Math.cos(a), z = Math.sin(a); let good = true, was = null; for (let r = C.to - 20; r <= C.from && good; r += 20) { const h = land.high(p.x + r * x, p.z + r * z), hit = land.solidAt(spot.set(p.x + r * x, h + 3, p.z + r * z), 5); if (h < 2 || (was !== null && Math.abs(h - was) > 7) || (hit && !hit.land)) good = false; was = h; } if (good) list.push([x, z]); }
    return (ways[s] = list.length ? list : [[1, 0]]);
  }
  const CAR = { wide: 7, long: 11, down: 3, up: 5 }, OLIVE = 0x6f6a45, DARK = 0x24262a, store = [];
  function carLook() {
    let one = store.find((g) => !g.userData.busy); if (!one) {
      const list = [[box(2.1, 0.8, 5, 0, 1.1, 0), OLIVE, 0.75], [box(1.9, 0.9, 1.7, 0, 1.9, -0.5), OLIVE, 0.7], [box(1.7, 0.6, 0.1, 0, 1.95, -1.38), 0x10181f, 0.1, 0.5], [pole(0.12, 0.14, 1.3, 0, 1.5, 1.5), DARK], [tube(0.09, 0.12, 2.2, 0, 2.8, 0.8), DARK, 0.4, 0.6], [box(0.9, 0.7, 0.1, 0, 2.7, 1.2), OLIVE]];
      for (const z of [-1.6, 1.6]) for (const s of [-1, 1]) list.push([new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12).rotateZ(Math.PI / 2).translate(s * 1.05, 0.55, z), DARK, 0.9]);
      one = new THREE.Group(); kit.mesh(list, one).castShadow = true; one.scale.setScalar(1.8); scene.add(one); store.push(one);
    }
    one.userData.busy = true; one.children[0].material = kit.steel; return one;
  }
  function makeCars() { const C = SETTINGS.cars; for (let i = 0; i < op.many * 2; i++) cars.push(kit.part(FIRST + op.n % 1000 * 10 + i, api, { health: C.health, n: i, box: { ...CAR }, look: carLook(), wait: kit.between(...C.wait), burst: 0, gap: 0, start: (i < op.many ? C.first : SETTINGS.work + C.second) + i % op.many * C.gap, wound: C.wound })); }
  function dropCars() { for (const c of cars) { c.look.userData.busy = false; c.look.visible = false; } cars = []; harmed.clear(); }
  const alive = (c) => !c.dead && (op.phase === 3 || op.phase === 4) && total() >= c.start;
  function where(c, t, out) { const C = SETTINGS.cars, list = waysOf(op.site), [x, z] = list[(op.n * 7 + c.n * 5) % list.length], p = pad(), r = Math.max(C.to + c.n % op.many * 14, C.from - C.speed * (t - c.start)); out.set(p.x + r * x, 0, p.z + r * z); out.y = land.high(out.x, out.z); return r; }
  function drive(dt) {
    const C = SETTINGS.cars, t = total(), M = plane.position;
    for (const c of cars) {
      if (c.dead) { if ((c.smoke = (c.smoke || 0) - dt) <= 0) { c.smoke = 0.3; if (c.position.distanceTo(M) < 4000) explosion.blaze(spot.copy(c.position), 1.4); } continue; }
      const on = alive(c); if (c.look.visible !== on && op.phase < 5) c.look.visible = on; if (!on) continue;
      const r = where(c, t, spot), [x, z] = waysOf(op.site)[(op.n * 7 + c.n * 5) % waysOf(op.site).length], h = land.high(spot.x + x * 5, spot.z + z * 5), a = Math.atan2(x, z);
      kit.move(c, spot.x, spot.y + CAR.down, spot.z, a, dt); c.look.position.copy(spot); c.look.rotation.set(Math.atan2(spot.y - h, 5), a, 0, 'YXZ'); c.arrived = r <= C.to + c.n % op.many * 14 + 0.1;
      if (boss() && c.arrived) { if ((c.wound -= dt) <= 0) { c.wound = C.wound; op.men--; if (op.men <= 0) { turn(6, { result: -1, men: 0 }); return; } } c.health -= C.back * dt; if (c.health <= 0) broke(c); }
      if (!c.dead && c.arrived && (c.chip = (c.chip || 0) - dt) <= 0) { c.chip = kit.between(0.5, 1.1); if (c.position.distanceTo(M) < 1500) explosion.chip(kit.around(c.position, 2, 2), push.set(0, 3, 0), true); }
      if (c.dead || !threat.on || flight.crashed || threat.safe) continue;
      if (c.burst > 0) { if ((c.gap -= dt) <= 0) { c.gap = 0.14; c.burst--; threat.spray(spot.copy(c.position).setY(c.position.y + 3), c, C.miss); if (c.burst % 2) sound.play('shot', { place: c.position, rate: 0.7 }); } } else if (c.position.distanceTo(M) < C.range && (c.wait -= dt) <= 0) { c.wait = kit.between(...C.wait); if (!land.hidden(spot.copy(c.position).setY(c.position.y + 5), M)) c.burst = 4; }
    }
  }
  function harm(c, amount, who = '') {
    if (!alive(c)) return; c.health -= amount; if (!boss()) { harmed.set(c.id, (harmed.get(c.id) || 0) + amount); c.health = Math.max(c.health, 0.5); return; }
    if (c.health <= 0) { if (team()) guard().scored(who); broke(c); }
  }
  function broke(c) { c.dead = true; c.health = 0; c.look.children[0].material = kit.burnt; explosion.burst(c.position, push.set(0, 9, 0), true); sound.play('crash', { place: c.position }); money.pay(TEXT.car, SETTINGS.cars.prize); }

  // ---------- The places: a green mat with an H, a beam of light, and a building ----------
  const world = new THREE.Group(); world.visible = false; scene.add(world);
  const building = (s) => { const p = pads[s], [x, z] = SITES[s].at; return { x: p.x + x, z: p.z + z, y: land.high(p.x + x, p.z + z) }; };
  const beams = pads.map((p, s) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; const g = canvas.getContext('2d'); g.fillStyle = '#2f4a34'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#e9f3e6'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); g.fillStyle = '#e9f3e6'; g.fillRect(82, 66, 20, 124); g.fillRect(154, 66, 20, 124); g.fillRect(82, 118, 92, 20);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const mat = new THREE.Mesh(new THREE.CircleGeometry(24, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); mat.position.set(p.x, p.y + 0.12, p.z); mat.receiveShadow = true; world.add(mat);
    const b = building(s), WALL = 0xa49a80, GREY = 0x6b7278, RED = 0xb3261c, put = (list) => { const m = kit.mesh(list, world); m.position.set(b.x, b.y - 1, b.z); m.castShadow = true; };
    if (s === 0) { const list = [[box(13, 6, 9, 0, 3, 0), WALL, 0.9], [box(13.6, 0.8, 9.6, 0, 6.2, 0), GREY]]; for (const x of [-4.5, 4.5]) list.push([pole(0.3, 0.6, 22, x, 6, 0, 6), RED, 0.5], [new THREE.SphereGeometry(3, 16, 8, 0, 7, 0, 1.2).rotateX(-1).translate(x, 15, 0), 0xdadada, 0.4]); put(list); }
    if (s === 1) { const list = [[new THREE.CylinderGeometry(7, 7, 18, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 1, 0), 0x5c6144, 0.8], [box(8, 5, 0.4, 0, 3, 9.1), DARK]]; for (let i = 0; i < 7; i++) list.push([box(2.4, 1.6, 1.8, -10 - i % 2 * 2.6, 1.8 + (i > 4 ? 1.7 : 0), -6 + i % 5 * 2.6), i % 2 ? 0x8a6a35 : 0x5c6144, 0.85]); put(list); }
    if (s === 2) put([[box(18, 7, 11, 0, 3.5, 0), 0xd9d4c4, 0.8], [box(18.4, 1.6, 11.4, 0, 4.6, 0), 0x20313c, 0.1, 0.6], [new THREE.SphereGeometry(4.6, 20, 10, 0, 7, 0, 1.57).translate(-3.5, 7, 0), 0xcfd6da, 0.3, 0.4], [pole(1.1, 1.3, 9, 6, 7, 2), GREY], [box(3, 3.4, 0.3, 0, 2.2, 5.6), RED]]);
    land.solid({ x: b.x, z: b.z, w: 20, d: 20, h: b.y + (s ? 9 : 22), angle: 0 });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 420, 24, 1, true).translate(0, 210, 0), new THREE.MeshBasicMaterial({ color: 0x3dff86, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending })); beam.position.copy(p); beam.renderOrder = 1001; world.add(beam); return beam;
  });

  // ---------- The soldiers ----------
  // Real sizes, in metres: a man of 1.8 m with knees, a helmet, a vest, a pack and a rifle. The cloth gets its patches afterwards.
  const CLOTH = 0x7a8058, VEST = 0x4b5339, BOOT = 0x2b2620, SKIN = [0xc09070, 0x9c6e50, 0xb07f5e], GUN = 0x15171a, PATCH = [0x7a8058, 0x566140, 0x9a9068, 0x424b34].map((c) => new THREE.Color(c));
  const limb = (a, b, r1, r2) => { const from = vector(...a), way = vector(...b).sub(from), long = way.length(), g = new THREE.CapsuleGeometry(r1, long, 5, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = clamp(p.getY(i) / long + 0.5, 0, 1), s = lerp(1, r2 / r1, k); p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } g.computeVertexNormals(); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vector(0, 1, 0), way.clone().normalize())).translate(from.x + way.x / 2, from.y + way.y / 2, from.z + way.z / 2); };
  const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z), round = (points, flat, x = 0, y = 0, z = 0) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), 18).scale(1, 1, flat).translate(x, y, z);
  function cloth(list) {                                             // merges the parts and paints patches on the uniform
    const g = kit.combine(list), p = g.attributes.position, c = g.attributes.color, base = new THREE.Color(CLOTH), one = new THREE.Color();
    for (let i = 0; i < p.count; i++) { one.fromBufferAttribute(c, i); if (Math.abs(one.r - base.r) + Math.abs(one.g - base.g) + Math.abs(one.b - base.b) > 0.004) continue; const x = p.getX(i) * 9, y = p.getY(i) * 8, z = p.getZ(i) * 9, n = Math.sin(x + 1.7 * Math.sin(y)) + Math.sin(y * 1.3 + 2 * Math.cos(z)) + Math.sin(z * 1.1 + x * 0.6); const q = PATCH[n > 0.9 ? 1 : n < -1.2 ? 3 : n < -0.3 ? 2 : 0]; c.setXYZ(i, q.r, q.g, q.b); }
    return g;
  }
  const upper = SKIN.map((skin) => cloth([
    [round([[0.02, 0.86], [0.15, 0.88], [0.165, 0.95], [0.15, 1.04], [0.165, 1.2], [0.2, 1.36], [0.185, 1.44], [0.09, 1.5], [0.06, 1.52]], 0.72), CLOTH, 0.95], [round([[0.172, 1.06], [0.192, 1.12], [0.218, 1.3], [0.212, 1.4], [0.16, 1.47]], 0.78), VEST, 0.95], [round([[0.165, 0.92], [0.176, 0.94], [0.176, 0.99], [0.165, 1.01]], 0.74), 0x2c2f22, 0.8],
    ...[-0.12, 0, 0.12].map((x) => [box(0.095, 0.15, 0.06, x, 1.14, -0.165 + Math.abs(x) * 0.25), 0x454c35, 0.95]), [box(0.09, 0.13, 0.07, 0.17, 0.95, 0.03), VEST, 0.95], [box(0.09, 0.13, 0.07, -0.18, 0.95, 0.02), VEST, 0.95],
    [ball(0.17, 0, 1.24, 0.22, 0.95, 1.35, 0.72), 0x434a33, 0.95], [ball(0.1, 0, 1.03, 0.22, 1.2, 0.7, 0.8), 0x4b5239, 0.95], [pole(0.005, 0.007, 0.5, 0.12, 1.4, 0.24), GUN, 0.6],
    [pole(0.05, 0.058, 0.12, 0, 1.47, 0), skin, 0.75], [ball(0.098, 0, 1.64, -0.012, 0.86, 1.14, 1), skin, 0.75], [ball(0.022, 0, 1.63, -0.115, 0.8, 1.3, 1), skin, 0.75],
    [new THREE.SphereGeometry(0.138, 20, 12, 0, 2 * Math.PI, 0, 1.75).scale(0.92, 0.98, 1.1).translate(0, 1.675, 0.008), 0x4a5139, 0.9], [ball(0.05, -0.115, 1.625, 0.01, 0.5, 1, 0.9), VEST, 0.9], [ball(0.05, 0.115, 1.625, 0.01, 0.5, 1, 0.9), VEST, 0.9], [box(0.17, 0.05, 0.04, 0, 1.735, -0.135), 0x0f1417, 0.15, 0.6], [box(0.012, 0.11, 0.012, 0.085, 1.57, -0.05), VEST],
    [ball(0.085, 0.19, 1.41, 0), CLOTH, 0.95], [ball(0.085, -0.19, 1.41, 0), CLOTH, 0.95], [ball(0.1, 0.09, 0.9, 0, 1, 1, 1), CLOTH, 0.95], [ball(0.1, -0.09, 0.9, 0, 1, 1, 1), CLOTH, 0.95], [limb([0.2, 1.41, 0], [0.27, 1.17, 0.0], 0.077, 0.062), CLOTH, 0.95], [limb([0.27, 1.17, 0], [0.1, 1.16, -0.23], 0.062, 0.046), CLOTH, 0.95], [ball(0.042, 0.09, 1.16, -0.25, 1, 1, 1.2), 0x2f3024, 0.9],
    [limb([-0.2, 1.41, 0], [-0.22, 1.2, -0.2], 0.077, 0.062), CLOTH, 0.95], [limb([-0.22, 1.2, -0.2], [0.02, 1.2, -0.5], 0.062, 0.046), CLOTH, 0.95], [ball(0.042, 0.05, 1.2, -0.52, 1, 1, 1.2), 0x2f3024, 0.9],
    [box(0.045, 0.075, 0.36, 0.09, 1.23, -0.3), GUN, 0.5, 0.4], [box(0.04, 0.1, 0.2, 0.1, 1.215, 0.0), GUN, 0.6], [tube(0.011, 0.013, 0.42, 0.09, 1.245, -0.66), GUN, 0.4, 0.7], [box(0.05, 0.055, 0.22, 0.09, 1.24, -0.52), 0x23262a, 0.6], [box(0.03, 0.16, 0.06, 0.09, 1.13, -0.33).rotateX(0), GUN, 0.6], [tube(0.02, 0.022, 0.13, 0.09, 1.3, -0.3), GUN, 0.3, 0.6], [box(0.025, 0.09, 0.035, 0.09, 1.16, -0.18), GUN, 0.6]
  ]));
  const thigh = cloth([[limb([0, 0, 0], [0, -0.42, 0], 0.1, 0.075), CLOTH, 0.95], [box(0.05, 0.13, 0.11, 0.075, -0.2, 0), 0x4c5338, 0.95], [ball(0.07, 0, -0.42, -0.025, 0.95, 1.15, 0.8), VEST, 0.9]]), shin = cloth([[limb([0, 0, 0], [0, -0.3, 0.01], 0.075, 0.058), CLOTH, 0.95], [limb([0, -0.27, 0.01], [0, -0.38, 0.01], 0.055, 0.052), BOOT, 0.85], [ball(0.062, 0, -0.405, -0.055, 0.82, 0.66, 2.1), BOOT, 0.85]]);
  const silk = (() => { const list = []; for (let i = 0; i < 12; i++) list.push([new THREE.SphereGeometry(3.6, 4, 8, i * Math.PI / 6, Math.PI / 6, 0.05, 1.32).scale(1, 0.72, 1).translate(0, 4.6, 0), i % 2 ? 0x767f55 : 0x5b643f, 0.9]); for (let i = 0; i < 8; i++) { const a = i / 4 * Math.PI, way = [Math.cos(a) * 3.45, 5.25, Math.sin(a) * 3.45]; list.push([limb([Math.cos(a) * 0.15, 1.45, Math.sin(a) * 0.1], way, 0.012, 0.012), 0xcfcab8, 0.8]); } return kit.combine(list); })();
  const men = Array.from({ length: SETTINGS.men }, (_, i) => {
    const group = new THREE.Group(), add = (shape, to, y = 0, x = 0) => { const m = new THREE.Mesh(shape, kit.steel); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; to.add(m); return m; }, body = new THREE.Group(); group.add(body); add(upper[i % 3], body);
    const legs = [-1, 1].map((s) => { const hip = new THREE.Group(), knee = new THREE.Group(); hip.position.set(s * 0.1, 0.9, 0); knee.position.y = -0.43; add(thigh, hip); add(shin, knee); hip.add(knee); group.add(hip); return { hip, knee }; });
    const chute = new THREE.Group(); add(silk, chute); group.add(chute); group.scale.setScalar(SETTINGS.tall * (0.97 + 0.02 * (i % 4))); group.visible = false; scene.add(group); return { group, body, legs, chute, at: vector() };
  });
  const around = (i, x, z, r, out) => { const a = i / SETTINGS.men * Math.PI * 2 + 0.3; return out.set(x + r * Math.cos(a), 0, z + r * Math.sin(a)); };
  // The helicopter that they climb into: mine, or a friend's.
  function taxi() {
    const p = pad(), good = (at) => flat(p, at) < SETTINGS.near + 15 && at.y < p.y + 5; if (fly.heli && !flight.crashed && landing.grounded && good(plane.position)) return plane.position;
    const list = team() && mates() ? mates().list : []; const one = list.find((m) => m.news && m.news.ground && m.look && PLANES[m.look.type].heli && good(m.position)); return one ? one.position : null;
  }
  // One soldier at a place: falling (high), running when he moves, or kneeling with his rifle towards aim.
  function stand(m, i, to, ground, high, dt, aim) {
    const g = m.group, step = m.at.lengthSq() ? Math.hypot(to.x - m.at.x, to.z - m.at.z) / Math.max(dt, 0.001) : 0, moving = !high && step > 0.8; m.at.copy(to);
    g.position.set(to.x, ground + high - (moving || high ? 0 : 0.42 * SETTINGS.tall), to.z); m.chute.visible = high > 1;
    if (moving) m.turn = Math.atan2(-(to.x - (m.x ?? to.x)), -(to.z - (m.z ?? to.z))); else if (!high) m.turn = Math.atan2(-(to.x - aim.x), -(to.z - aim.z)); m.x = to.x; m.z = to.z; g.rotation.y = m.turn || 0;
    m.body.rotation.x = moving ? -0.22 : high ? 0 : -0.06; m.body.position.y = moving ? 0.03 * Math.abs(Math.sin(clock * 9 + i)) : 0;
    m.legs.forEach(({ hip, knee }, k) => { const t = clock * 9 + i + k * Math.PI; hip.rotation.x = high ? 0.25 + 0.12 * Math.sin(clock * 2 + i + k) : moving ? 0.15 + 0.8 * Math.sin(t) : k ? 1.5 : -0.05; knee.rotation.x = high ? -0.5 : moving ? -0.35 - 0.75 * Math.max(0, Math.cos(t)) : k ? -1.5 : -1.5; });
  }
  let boarding = 0;
  function people(dt) {
    const { phase, age } = op, shown = phase >= 2 && phase <= 4, p = pad(), b = shown && building(op.site), car = phase === 4 ? taxi() : null, home = vector(); boarding = car ? Math.min(1, boarding + dt / SETTINGS.collect) : 0;
    men.forEach((m, i) => {
      const on = shown && i < op.men && !(boarding >= 0.98 && car); if (m.group.visible !== on) { m.group.visible = on; m.at.set(0, 0, 0); } if (!on) return;
      const to = around(i, b.x, b.z, 15, spot), falling = phase === 2 && op.from[1] > 0; let high = 0;
      if (phase === 2) { const k = clamp(age / op.long, 0, 1), s = falling ? 1 + i * 2.5 : 4; around(i, op.from[0], op.from[2], s, home); if (falling) { const land1 = around(i, p.x, p.z, 14, other); home.lerp(land1, k); high = Math.max(0, op.from[1] * (1 - k) + (i % 3) * 6 * (1 - k)); to.copy(home); } else to.lerpVectors(home, spot, smoothstep(k, 0, 1)); }
      else if (phase === 3) { const started = op.from[1] > 0 ? around(i, p.x, p.z, 14, home) : null; if (started && age < 10) to.lerpVectors(started, around(i, b.x, b.z, 15, other), smoothstep(age, 0, 10)); }
      else { const wait = around(i, p.x, p.z, 31, home), k = op.back ? 1 : smoothstep(age, 2, 11); to.lerp(wait, k); if (car) to.lerp(around(i, car.x, car.z, 2.5, other), smoothstep(boarding, 0, 0.95)); }
      stand(m, i, to, Math.max(land.high(to.x, to.z), Math.hypot(to.x - p.x, to.z - p.z) < 60 ? p.y : 0), high, dt, phase === 4 ? p : b);
    });
  }

  // ---------- Every frame ----------
  function update(dt) {
    clock += dt; if (quiet > 0 && (quiet -= dt) <= 0 && holds < SETTINGS.shield.holds) { holds = SETTINGS.shield.holds; if (works('shield')) landing.say(TEXT.shieldOn, 2); }
    if (!away()) { if (op.phase || cars.length) reset(); return; }
    op.age += dt; const { phase, age } = op; drive(dt); if (op.phase === 3 || op.phase === 4) for (const [t, i] of [[SETTINGS.cars.first, 0], [SETTINGS.work + SETTINGS.cars.second, 1]]) if (total() >= t && total() - dt < t && i === op.phase - 3) landing.say(TEXT.cars, 4);
    if (!boss()) return;
    if (phase === 2 && age >= op.long) turn(3); else if (phase === 3 && age >= SETTINGS.work) turn(4, { by: '', back: false }); else if (phase === 4 && age >= SETTINGS.limit) turn(6, { result: -1 }); else if (phase === 6 && age >= SETTINGS.rest) turn(0, { by: '' });
    else if (team() && (phase === 1 || phase === 5) && !team().ids().includes(op.by)) answer('crash', op.by);
  }
  function reset() { op = { ...EMPTY, from: [0, 0, 0] }; known = boss(); dropCars(); for (const m of men) m.group.visible = false; for (const s of [near, ...small]) s.hide(); card.hidden = true; stood = climb = 0; lost = false; }

  // ---------- For the friends ----------
  const short = (n) => Math.round(n * 10) / 10;
  const pack = () => [op.n, op.phase, op.site, short(op.age), op.men, op.by, op.result, op.from, short(op.long), op.many, op.back ? 1 : 0, cars.map((c) => (c.dead ? 0 : Math.max(0.1, short(c.health))))];
  function unpack(d) {
    if (boss() || !away() || !Array.isArray(d) || d.length !== 12) return; const [n, phase, site, age, many, by, result, from, long, cars2, back, health] = d, whole = (v, most) => Number.isInteger(v) && v >= 0 && v <= most;
    if (!whole(n, 1e6) || !whole(phase, 6) || !whole(site, 2) || !(age >= 0 && age < 1e5) || !whole(many, SETTINGS.men) || typeof by !== 'string' || by.length > 6 || !(Math.abs(result) <= 1) || !Array.isArray(from) || from.length !== 3 || !from.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5) || !(long >= 0 && long < 200) || !whole(cars2, 4) || cars2 < 1 || !Array.isArray(health) || health.length > 8) return;
    const was = op.phase, old = op.n, loud = known; known = true; if (n !== old) dropCars(); if (Math.abs(op.age - age) > 0.8 || phase !== was) op.age = age; else op.age += (age - op.age) * 0.2;
    if (loud && phase !== was && was === 5 && phase === 4) tell(TEXT.back); if (loud && was === 1 && phase === 0) tell(TEXT.again);
    Object.assign(op, { n, phase, site, men: many, by, result, from, long, many: cars2, back: !!back }); if (phase !== was || n !== old) entered(loud);
    cars.forEach((c, i) => { const h = health[i]; if (c.dead || !Number.isFinite(h)) return; if (h > 0) c.health = Math.min(c.health, h); else { harmed.delete(c.id); if (loud) broke(c); else { c.dead = true; c.look.visible = false; } } });
  }

  // ---------- On the screen ----------
  const near = kit.sign('ops', true), small = [kit.sign('ops', true), kit.sign('ops', true), ...Array.from({ length: 5 }, () => kit.sign('bossy'))];
  // The mission, big and in the middle: the five steps, what to do now, and a bar that fills.
  const card = document.createElement('section'); card.id = 'op'; card.hidden = true; card.dir = language.dir; document.body.append(card);
  card.innerHTML = '<ol></ol><b></b><u><i></i></u><p><span></span><span></span></p>'; const [cSteps, cWhat, cBar, cLine] = card.children, [cLeft, cMen] = cLine.children, write = (e, words) => { if (e.textContent !== words) e.textContent = words; };
  const steps = TEXT.steps.map((words, i) => { const e = document.createElement('li'); e.textContent = `${i + 1}. ${words}`; cSteps.append(e); return e; });
  function what() {                                                  // the one thing to do now
    const { phase } = op, near = flat(pad()) < SETTINGS.near + 15;
    if (phase === 1) return mine() ? TEXT.now.fly : TEXT.other(team() ? team().nameOf(op.by) : ''); if (phase === 2) return TEXT.now.out;
    if (phase === 3) return landing.grounded ? TEXT.now.up : cars.some(alive) ? (fly.heli && hangar.spec.cannon ? TEXT.now.shoot : TEXT.now.shootPlane) : TEXT.now.guard;
    if (phase === 4) return climb ? TEXT.climb : landing.grounded && near && fly.heli ? TEXT.climb : fly.heli ? TEXT.now.pick : TEXT.now.cover; if (phase === 5) return mine() ? TEXT.now.home : TEXT.now.escort; return op.result > 0 ? TEXT.won : TEXT.lost;
  }
  function goals() { const { phase } = op; if (phase === 1) return pads.map((p, i) => [p, SITES[i].name]); if (phase >= 2 && phase <= 4) return [[pad(), phase === 4 ? TEXT.wait : SITES[op.site].name]]; if (phase === 5) return [[fleet.nearest(plane.position).position, TEXT.ship]]; return []; }
  // The same panel for the battle on the beach (see beach.js). lent: the soldiers and the panel are there now.
  function panel(d) {
    const hide = !d; if (card.hidden !== hide) card.hidden = hide; if (hide) return; if (card.dataset.state !== d.state) card.dataset.state = d.state;
    steps.forEach((e, i) => { const cls = i < d.step ? 'done' : i === d.step ? 'now' : ''; if (e.className !== cls) e.className = cls; }); write(cWhat, d.what); write(cLeft, d.left); write(cMen, d.men);
    cBar.hidden = !d.part; cBar.firstChild.style.transform = `scaleX(${clamp(d.part, 0, 1).toFixed(3)})`;
  }
  const focus = () => api.lent ? !!fly.heli : away() && op.phase > 0 && !!fly.heli;           // a helicopter in the mission: only the mission is on the screen
  function draw(dt) {
    const on = away(); if (document.body.classList.contains('op') !== focus()) document.body.classList.toggle('op'); const there = enemy.on && enemy.country === 'beirut'; if (world.visible !== there) world.visible = there; if (api.lent && !on) return; people(on ? dt : 0); if (!on) { if (!card.hidden) card.hidden = true; return; }
    beams.forEach((b, i) => { b.visible = op.phase === 1 || (op.phase >= 2 && op.phase <= 4 && i === op.site); b.material.opacity = (0.16 + 0.06 * Math.sin(clock * 3)) * smoothstep(flat(pads[i]), 25, 110); const hex = op.phase === 2 || op.phase === 3 ? 0xff9a2e : 0x3dff86; if (b.material.color.getHex() !== hex) b.material.color.setHex(hex); });
    const { phase, age } = op, hide = !phase || !!flight.crashed; if (card.hidden !== hide) card.hidden = hide; if (hide) return;
    const work = phase === 3 ? clamp(age / SETTINGS.work, 0, 1) : 0, left = cars.filter(alive).length, state = phase === 6 ? (op.result > 0 ? 'won' : 'lost') : phase === 4 ? (climb ? 'go' : age > SETTINGS.limit - 60 ? 'low' : 'go') : phase === 3 && left ? 'fight' : 'ok'; if (card.dataset.state !== state) card.dataset.state = state;
    const now = [0, 0, 0, 1, 2, 3, 4][phase]; steps.forEach((e, i) => { const cls = i < now ? 'done' : i === now ? 'now' : ''; if (e.className !== cls) e.className = cls; }); write(cWhat, what());
    write(cLeft, phase === 3 ? `${SITES[op.site].what}: ${Math.round(work * 100)}%` : phase === 4 && !climb ? TEXT.left(Math.max(0, Math.ceil(SETTINGS.limit - age))) : ''); write(cMen, phase < 6 ? `${TEXT.row0}: ${op.men}/${SETTINGS.men}${left ? ` · ${TEXT.row1}: ${left}` : ''}` : '');
    const k = phase === 2 ? age / op.long : phase === 3 ? work : phase === 4 ? (climb ? climb / SETTINGS.collect : 1 - age / SETTINGS.limit) : phase === 6 ? 1 : 0; cBar.hidden = !k; cBar.firstChild.style.transform = `scaleX(${clamp(k, 0, 1).toFixed(3)})`;
  }
  function mark(camera, hidden) {
    const list = away() && !hidden ? goals().filter(([p]) => flat(p) > 120).sort((a, b) => a[0].distanceTo(plane.position) - b[0].distanceTo(plane.position)) : [], enemies = hidden ? [] : cars.filter(alive);
    [near, small[0], small[1]].forEach((s, i) => { const one = list[i]; if (one) s.show(camera, spot.copy(one[0]).setY(one[0].y + 26), one[1]); else s.hide(); });
    for (let i = 0; i < 5; i++) { const c = enemies[i]; if (c) small[i + 2].show(camera, spot.copy(c.position).setY(c.position.y + 8), i ? '' : TEXT.car); else small[i + 2].hide(); }
  }
  const api = {
    lent: false, panel, stand, SETTINGS, TEXT, SITES, PRIZES, listen, update, draw, mark, press, padUnder, pilot, pack, unpack, reset, shield, fit, flip, forget, win, has, works, harm, waysOf, get op() { return op; }, get cars() { return cars; }, men, taxi,
    solids: () => cars.filter(alive), get targets() { return cars.filter(alive); }, struck(id, amount, who) { for (const c of cars) if (c.id === id) harm(c, amount, who); }, claims: () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100])),
    get dots() { return away() ? goals().map(([position, name]) => ({ position, name, op: true })) : []; }, get focus() { return focus(); }, get busy() { return away() && op.phase > 1 && op.phase < 6; },
    get row() { return [TEXT.row, [TEXT.ready, TEXT.aboard, TEXT.jumping, TEXT.men(op.men), TEXT.wait, TEXT.home, TEXT.ready][op.phase], op.phase === 4 ? 'late' : 'open']; }
  };
  fit(); if (has('owl')) hangar.give('owl');
  return api;
};
