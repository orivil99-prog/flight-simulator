// The attack on the enemy land: the way there and back, six targets, the fortress and the last boss.
// The picture and the mountains are in land.js. How far I am is kept with the bosses (bosses.save.targets): how many times each target fell.
// With friends (see guard.js) the host decides what fell, and the targets follow how far the host is. The guns shoot at every player in his own browser.
window.createEnemy = function createEnemy(parts) {
  'use strict';
  const { land, kit, scene, bosses, threat, reds, drones, missions, armada, fires, supply, missiles, explosion, sound, money, landing, plane, flight, fly, hangar, fleet, airport, skyline, room } = parts;
  const { vector, between, box, tube, pole, flat } = kit, { save, PLAN } = bosses, HARD = () => threat.mode === 'hard';

  // ---------- All settings ----------
  const SETTINGS = {
    health: { radar: 100, tower: 50, hangar: 100, bird: 25, ship: 100, tank: 45, battery: 50, machine: 50, shield: 100, core: 300, gun: 18 },   // a missile takes 50, a bullet about 1
    again: 0.4, hard: 1.3,                                         // more health in every new round, and in the hard game
    prize: { part: 150, target: 2500, more: 500, crown: 12000 },   // dollars
    chain: { reach: 95, power: 25, wait: 0.55 },                   // the fuel: metres, what the next tank feels, seconds
    guns: { range: 1050, wait: [3.4, 5.4], burst: 4, gap: 0.13, miss: 0.014, together: 2 },
    rockets: { range: 5000, wait: 11, low: 110, close: 650, most: 1 },   // metres; seconds; whoever flies lower than this above the ground is not seen, if he is not close
    hunters: [2, 1], slow: [1, 1.5],                               // how many with and without their airfield; the time between them without their radar
    blind: { near: 1100, after: 6 },                               // without the radar hunters see me only from here, or so many seconds after I shot
    friends: 0.5,                                                  // more health for every friend
    clip: 6.5, last: 9                                              // seconds: the flight over the sea; until the last boss comes
  };
  const TEXT = {
    names: { radar: tr`תחנות מכ"ם`, airfield: tr`שדה התעופה של האויב`, port: tr`הנמל והצי`, fuel: tr`מאגרי הדלק`, missiles: tr`סוללות טילים`, factory: tr`מפעל המטוסים`, fort: tr`מבצר הפיקוד` },
    how: { radar: tr`שלושה מכ"מים על ראשי ההרים`, airfield: tr`מגדל, האנגרים ומטוסים חונים`, port: tr`חמש ספינות. טיל נגד צי מצטיין כאן`, fuel: tr`מיכל שמתפוצץ פוגע בשכנים שלו`, missiles: tr`טסים נמוך בעמק, והן לא רואות אותך`, factory: tr`בתוך ההר. נכנסים דרך המנהרה`, fort: tr`קודם ארבעה מגנים, ואז הליבה` },
    after: { radar: tr`עכשיו האויב מגלה אותך מאוחר יותר, גם בתל אביב`, airfield: tr`עכשיו יש פחות ציידים, גם בתל אביב`, port: tr`עכשיו יגיעו פחות אוניות לתל אביב`, fuel: tr`עכשיו יגיעו פחות מטוסי תדלוק של האויב`, missiles: tr`ההרים בטוחים יותר עכשיו`, factory: tr`האויב לא בונה עוד מטוסים` },
    one: { radar: tr`מכ"ם`, tower: tr`מגדל פיקוח`, hangar: tr`האנגר`, bird: tr`מטוס חונה`, ship: tr`ספינת קרב`, tank: tr`מיכל דלק`, battery: tr`סוללה`, machine: tr`מכונה`, shield: tr`מחולל מגן`, core: tr`הליבה`, gun: tr`תותח` },
    title: tr`ארץ האויב`, sub: tr`ביירות והרי הלבנון`, home: tr`תל אביב`, skip: tr`רווח מדלג`, list: tr`היעדים`, wave: (n) => tr`נפתח בגל ${n}`, tunnel: tr`הכניסה למנהרה`, gone: (name) => tr`${name}: הושמד!`,
    start: tr`בוחרים יעד לפי הסימנים. חוזרים לכאן לתדלק ולהתחמש`, unarmed: tr`במטוס הזה אין נשק. E מחליף מטוס`, fort: tr`כל היעדים הושמדו! מבצר הפיקוד נפתח`, flee: tr`המפקד העליון בורח מעל הים! לעצור אותו!`, shut: tr`המגן עוד פועל. קודם ארבעת המחוללים`, low: tr`סוללת טילים רואה אותך! לרדת נמוך אל העמק`,
    won: tr`ניצחת את ארץ האויב!`, medal: tr`מדליית הארז`, plane: tr`קיבלת את הפניקס, מטוס שאי אפשר לקנות`, round: tr`כל היעדים נבנו מחדש, והם חזקים יותר`, crash: tr`התנגשת במטרה של האויב`, attack: tr`לתקוף את ארץ האויב`, defend: tr`להגן על תל אביב`, later: tr`ארץ האויב נפתחת אחרי הבוס של גל 10`
  };
  const ORDER = ['radar', 'airfield', 'port', 'fuel', 'missiles', 'factory', 'fort'], FIRST = 5000000, SIX = ORDER.slice(0, 6), ZERO = vector();
  const wave = {}; for (const [n, list] of Object.entries(PLAN.opens)) for (const name of list) wave[name] = +n;
  // With friends everybody follows the book of the crew, which starts as a copy of the book of the host. best 0: nothing was heard yet.
  let crewOn = false, crew = null, known = false, crowned = false; const harmed = new Map();
  const guard = () => (parts.guard ? parts.guard() : null), guest = () => crewOn && !guard().host, book = () => (crewOn ? crew : save);
  const count = (name, b = book()) => b.targets[name] || 0, round = (b = book()) => count('fort', b);
  // Open: the boss before it fell. Every target falls once in a round; the fortress is last.
  const open = (name, b = book()) => (name === 'fort' ? SIX.every((one) => count(one, b) > round(b)) && round(b) <= b.last : b.best >= wave[name]);
  const down = (name, b = book()) => (name === 'fort' ? round(b) > b.last : count(name, b) > round(b) || round(b) > b.last);
  const strength = () => (crewOn ? crew.strong : (1 + SETTINGS.again * round()) * (HARD() ? SETTINGS.hard : 1));

  // ---------- The shapes ----------
  const GREY = 0x59606a, DARK = 0x2b2f36, LIGHT = 0x8a919a, RED = 0xb3261c, SAND = 0xb09a74, OLIVE = 0x5c6144, CONCRETE = 0x9b9689, HOT = new THREE.Color(5, 1, 0.25);
  const glow = (r, x, y, z, color = HOT) => { const one = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshBasicMaterial({ color: color.clone(), fog: false })); one.position.set(x, y, z); return one; };
  const cube = (w, h, d, x = 0, y = 0, z = 0) => box(w, h, d, x, y + h / 2, z);
  const SHAPES = {
    radar: { size: [26, 34, 26], make: (g) => { kit.mesh([[cube(20, 7, 20), CONCRETE], [cube(20.4, 1, 20.4, 0, 5, 0), RED], [pole(2.2, 4.4, 12, 0, 7, 0), GREY, 0.5, 0.3], [cube(8, 3, 8, 0, 19, 0), DARK, 0.5]], g); const turn = new THREE.Group(); turn.position.y = 23;
      const dish = []; for (let i = -4; i <= 4; i++) dish.push([cube(2.9, 11 - Math.abs(i) * 0.9, 0.7, 0, -5, 0).rotateY(-i * 0.11).translate(i * 2.8, 5, -Math.abs(i) * Math.abs(i) * 0.24), i % 2 ? LIGHT : 0xc9cfd4, 0.5, 0.3]); dish.push([cube(1.2, 1.2, 9, 0, 3, -4), DARK]); kit.mesh(dish, turn); turn.add(glow(1.1, 0, 4, -9)); g.add(turn); return { turn }; } },
    tower: { size: [18, 44, 18], make: (g) => { kit.mesh([[pole(4.5, 6, 30), 0xd8d2c4, 0.8], [pole(8.5, 5.5, 4, 0, 30, 0), CONCRETE], [pole(9.5, 8.6, 5, 0, 34, 0, 10), 0x20313c, 0.08, 0.6], [pole(8, 10, 1.6, 0, 39, 0), RED], [pole(0.2, 0.3, 9, 0, 40, 0), DARK]], g); g.add(glow(0.9, 0, 50, 0)); } },
    hangar: { size: [54, 24, 46], make: (g) => { kit.mesh([[new THREE.CylinderGeometry(24, 24, 44, 28, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), OLIVE, 0.8], [cube(38, 15, 0.8, 0, 0, 22.3), DARK, 0.5], [cube(52, 3, 46, 0, 0, 0), CONCRETE], [cube(2, 15, 1.2, 0, 0, 22.4), 0xffc21a], [cube(20, 2, 1, 0, 16.5, 22.4), RED]], g); } },
    bird: { size: [18, 9, 20], make: (g) => { const wing = [[0.8, -3], [8.5, 3.5], [8.5, 5.5], [0.8, 4.5]]; kit.mesh([[new THREE.CapsuleGeometry(1.4, 13, 6, 14).rotateX(Math.PI / 2).translate(0, 3, 0), GREY, 0.4, 0.4], [new THREE.ConeGeometry(1.3, 5, 14).rotateX(-Math.PI / 2).translate(0, 3, -9.5), DARK, 0.4], [flat(wing, 0.35, 3), GREY, 0.4], [flat(kit.mirror(wing), 0.35, 3), GREY, 0.4], [cube(0.4, 4.5, 4, 0, 3.5, 6), RED, 0.4], [new THREE.SphereGeometry(1, 12, 8).scale(1, 0.8, 2).translate(0, 4.2, -4), 0x101820, 0.05, 0.6], [pole(0.3, 0.3, 2, 2.4, 0.6, 2, 6), DARK], [pole(0.3, 0.3, 2, -2.4, 0.6, 2, 6), DARK], [pole(0.3, 0.3, 2, 0, 0.6, -6, 6), DARK]], g); } },
    ship: { size: [26, 46, 172], make: (g) => { const hull = [[0, -84], [7, -58], [10.5, -30], [10.5, 66], [8.5, 80]], both = [...hull, ...kit.mirror(hull).reverse()]; kit.mesh([[flat(both, 15, 1.5), GREY, 0.5, 0.2], [flat(both.map(([x, z]) => [x * 1.02, z * 1.003]), 3, -1.5), RED, 0.6], [cube(15, 9, 46, 0, 9, 0), LIGHT, 0.5], [cube(12, 8, 22, 0, 18, -10), LIGHT, 0.5], [cube(12.6, 2, 14, 0, 22, -14), 0x101a22, 0.08, 0.6], [pole(1, 2, 18, 0, 26, -8), GREY, 0.4, 0.3], [cube(9, 0.7, 0.7, 0, 36, -8), GREY], [pole(2.6, 3.4, 9, 0, 18, 14), DARK], [cube(8, 4, 9, 0, 9, -46), DARK, 0.5, 0.3], [tube(0.5, 0.6, 14, 0, 12, -56), 0x14161a, 0.3, 0.7], [cube(7, 3.6, 8, 0, 9, 42), DARK, 0.5, 0.3], [tube(0.5, 0.6, 12, 0, 11.6, 34), 0x14161a, 0.3, 0.7], [cube(13, 0.4, 20, 0, 9, 62), 0x3c4148], [cube(1.4, 0.2, 9, -2.6, 9.45, 62), 0xf2f2f2], [cube(1.4, 0.2, 9, 2.6, 9.45, 62), 0xf2f2f2], [cube(5, 0.2, 1.4, 0, 9.45, 62), 0xf2f2f2]], g); g.add(glow(0.9, 0, 45, -8)); } },
    tank: { size: [48, 24, 48], make: (g) => { const list = [[pole(22, 22, 20, 0, 0, 0, 36), 0xe6e3da, 0.5], [pole(21, 22.2, 2.4, 0, 20, 0, 36), 0xcfccc2, 0.5], [pole(22.3, 22.3, 2.2, 0, 13, 0, 36), RED, 0.5], [cube(1.4, 21, 2.4, 22.6, 0, 0), DARK]]; for (let i = 0; i < 14; i++) list.push([cube(3.4, 0.4, 1.6, 22.6 * Math.cos(i * 0.12), 1.4 + i * 1.4, 22.6 * Math.sin(i * 0.12)).translate(0, 0, 0), DARK]); kit.mesh(list, g); } },
    battery: { size: [20, 15, 20], make: (g) => { kit.mesh([[pole(12, 13, 1.6, 0, 0, 0, 20), SAND], [cube(7, 3, 13, 0, 1.6, 0), OLIVE], [pole(2.4, 2.8, 2.6, 0, 4.4, 0), DARK]], g); const turn = new THREE.Group(); turn.position.y = 7.5; const list = [[cube(9, 1, 3, 0, -0.5, 1), OLIVE]]; for (const x of [-3, -1, 1, 3]) list.push([tube(0.7, 0.7, 9, x, 1.2, -1), 0xe8e8e4, 0.4], [new THREE.ConeGeometry(0.7, 2.2, 10).rotateX(-Math.PI / 2).translate(x, 1.2, -6.6), RED, 0.4]); const up = new THREE.Group(); up.rotation.x = 0.7; kit.mesh(list, up); turn.add(up); g.add(turn); g.add(glow(0.7, 0, 5, 5.5)); return { turn, aims: true }; } },
    machine: { size: [18, 26, 18], make: (g) => { kit.mesh([[cube(16, 3, 16), DARK], [pole(5, 6, 14, 0, 3, 0, 18), 0x7b858d, 0.35, 0.5], [new THREE.TorusGeometry(6.4, 0.9, 8, 26).rotateX(Math.PI / 2).translate(0, 7, 0), 0xffc21a, 0.4], [new THREE.TorusGeometry(6.4, 0.9, 8, 26).rotateX(Math.PI / 2).translate(0, 13, 0), 0xffc21a, 0.4], [pole(1.6, 1.6, 8, 0, 17, 0), GREY]], g); const ball = glow(3, 0, 23, 0); g.add(ball); return { ball }; } },
    shield: { size: [24, 40, 24], make: (g) => { kit.mesh([[cube(20, 5, 20), CONCRETE], [pole(3, 6.5, 22, 0, 5, 0), GREY, 0.4, 0.4], [new THREE.TorusGeometry(8, 1, 8, 28).translate(0, 32, 0), DARK, 0.3, 0.6], [new THREE.TorusGeometry(8, 1, 8, 28).rotateY(Math.PI / 2).translate(0, 32, 0), DARK, 0.3, 0.6]], g); const ball = glow(5, 0, 32, 0); g.add(ball); return { ball }; } },
    core: { size: [86, 62, 86], make: (g) => { const list = [[pole(46, 54, 16, 0, 0, 0, 8), CONCRETE], [pole(34, 42, 16, 0, 16, 0, 8), 0x827d72], [pole(22, 30, 14, 0, 32, 0, 8), CONCRETE], [pole(13, 17, 8, 0, 46, 0, 8), 0x20313c, 0.1, 0.6]]; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; list.push([cube(12, 5, 2, 0, 20, 38.5).rotateY(a), 0x14181c, 0.2], [cube(5, 22, 7, 0, 0, 51).rotateY(a), 0x6f6a60], [cube(3, 9, 0.6, 0, 34, 27).rotateY(a), RED]); } kit.mesh(list, g); const ball = glow(8, 0, 58, 0); g.add(ball); return { ball }; } },
    gun: { size: [9, 10, 9], make: (g) => { kit.mesh([[pole(4.6, 5, 2, 0, 0, 0, 14), SAND], [pole(2.4, 3, 2.4, 0, 2, 0), OLIVE]], g); const turn = new THREE.Group(); turn.position.y = 5.4; const up = new THREE.Group(); up.rotation.x = 0.45; kit.mesh([[cube(3.4, 2.4, 4, 0, -1.2, 0.6), OLIVE], [tube(0.22, 0.3, 8, -0.9, 0.2, -5), 0x14161a, 0.3, 0.7], [tube(0.22, 0.3, 8, 0.9, 0.2, -5), 0x14161a, 0.3, 0.7]], up); turn.add(up); g.add(turn); return { turn, aims: true }; } }
  };
  // Where every part stands: [shape, x, z, heading, y]. Without y it stands on the ground.
  const { SPOTS, AIRFIELD: A, DEPOT: F, TUNNEL: T } = land;
  const from = (p, list) => list.map(([shape, x, z, turn = 0]) => [shape, p.x + x, p.z + z, turn]);
  const PLACES = {
    radar: () => SPOTS.radar.flatMap((p) => from(p, [['radar', 0, 0], ['gun', 34, 26]])),
    airfield: () => [['tower', A.x + 330, 7150], ['hangar', A.x + 610, 7420, -Math.PI / 2], ['hangar', A.x + 610, 7980, -Math.PI / 2], ['bird', A.x + 420, 7560, 0.6], ['bird', A.x + 420, 7640, 0.6], ['bird', A.x + 420, 7800, 0.6], ['bird', A.x + 420, 7880, 0.6], ['gun', A.x + 130, 7000], ['gun', A.x + 330, 8300]],
    port: () => [['ship', 4800, -1650, 0, 0], ['ship', 5350, -1680, Math.PI, 0], ['ship', 6170, -1660, 0, 0], ['ship', 6900, -1900, Math.PI / 2, 0], ['ship', 4600, -2080, Math.PI / 2 - 0.2, 0], ['gun', 4700, -1840], ['gun', 6250, -1840]],
    fuel: () => [0, 1, 2, 3].flatMap((i) => [['tank', F.area[0] + 330 + i * 78, -330, i], ['tank', F.area[0] + 330 + i * 78, -252, i]]).concat([['gun', F.area[0] + 260, -190], ['gun', F.area[0] + 660, -400]]),
    missiles: () => SPOTS.missiles.flatMap((p) => from(p, [['battery', 0, 0]])),
    factory: () => { const list = [[-1, -85], [1, -30], [-1, 30], [1, 85]].map(([s, z]) => { const p = land.outOf(s * 38, z); return ['machine', p.x, p.z, 0, T.y]; }); for (const s of [-1, 1]) { const p = land.outOf(62, s * 580); list.push(['gun', p.x, p.z]); } return list; },
    fort: () => from(SPOTS.fort, [['core', 0, 0], ['shield', 115, 115], ['shield', -115, 115], ['shield', 115, -115], ['shield', -115, -115], ['gun', 0, 140], ['gun', 0, -140], ['gun', 140, 0], ['gun', -140, 0]])
  };

  // ---------- The targets of this visit ----------
  const targets = {}; let on = false, state = 'none', time = 0, clock = 0, fought = false, waitLast = 0, told = false, lowAt = -1e6;
  const spot = vector(), push = vector(), at = vector();
  function make(name) {
    const old = targets[name]; if (old) { for (const p of old.parts) p.group.visible = false; }
    const strong = strength(), t = targets[name] = { name, parts: [], guns: [], over: false, middle: vector() };
    PLACES[name]().forEach(([shape, x, z, turn = 0, y], i) => {
      const S = SHAPES[shape], [wide, tall, long] = S.size, ground = y ?? land.high(x, z), p = kit.part(FIRST + ORDER.indexOf(name) * 100 + i, api, { target: t, shape, health: Math.round(SETTINGS.health[shape] * strong), box: { wide, long, down: tall / 2 + 2, up: tall / 2 }, gun: 'guns', wait: between(1, 4), burst: 0, gap: 0 });
      const was = old && old[shape === 'gun' ? 'guns' : 'parts'].concat(old.guns).find((one) => one.id === p.id);
      p.group = was ? was.group : new THREE.Group(); if (!was) { p.extra = S.make(p.group) || {}; p.group.traverse((one) => { if (one.isMesh) one.castShadow = one.material === kit.steel; }); p.group.position.set(x, ground, z); p.group.rotation.y = turn; scene.add(p.group); } else p.extra = was.extra;
      p.group.visible = true; p.group.traverse((one) => { if (one.material === kit.burnt) one.material = kit.steel; else if (one.isMesh && one.material !== kit.steel) one.visible = true; });
      kit.move(p, x, ground + tall / 2, z, turn, 0); (shape === 'gun' ? t.guns : t.parts).push(p); if (shape !== 'gun') t.middle.add(p.position);
    });
    t.middle.divideScalar(t.parts.length); return t;
  }
  const alive = (p) => p.health > 0, left = (t) => t.parts.filter(alive), active = () => (on && state === 'here' && !bosses.on ? ORDER.map((name) => targets[name]).filter((t) => t && !t.over) : []);
  const shut = (p) => p.shape === 'core' && p.target.parts.some((one) => one.shape === 'shield' && alive(one));
  // What stands there now: everything open that did not fall in this round.
  function setUp() { for (const name of ORDER) if (open(name) && !down(name)) { if (!targets[name] || targets[name].over) make(name); } else if (name !== 'fort' && down(name) && book().best >= wave[name]) ruins(name); else if (targets[name]) hideAll(targets[name]); }
  function ruins(name) { if (targets[name] && targets[name].over && targets[name].parts[0].group.visible) return; const t = make(name); t.over = true; for (const p of [...t.parts, ...t.guns]) { p.health = 0; p.group.traverse((one) => { if (one.material === kit.steel) one.material = kit.burnt; else if (one.isMesh) one.visible = false; }); } }
  function hideAll(t) { t.over = true; for (const p of [...t.parts, ...t.guns]) p.group.visible = false; }

  // ---------- Being hit ----------
  let chipAt = 0;
  function harm(p, amount) {
    if (!on || !alive(p) || p.target.over) return; if (p.hit && clock > chipAt) { chipAt = clock + 0.05; explosion.chip(p.hit, push.set(0, 3, 0), true); }
    if (shut(p)) { if (clock > (p.toldAt || 0)) { p.toldAt = clock + 4; landing.say(TEXT.shut, 3); } return; }
    if (p.shape === 'core') amount = Math.min(amount, 90); hurt(p, amount);
  }
  function hurt(p, amount, who = '') {
    p.health -= amount; if (guest()) { harmed.set(p.id, (harmed.get(p.id) || 0) + amount); p.health = Math.max(p.health, 0.5); return; }   // the host decides
    if (p.health <= 0) { if (crewOn) guard().scored(who); broke(p); }
  }
  function broke(p) {
    p.health = 0; const t = p.target, { shape } = p, big = { ship: 8, tank: 7, hangar: 5, core: 18, shield: 4 }[shape] || 2; explosion.burst(p.position, push.set(0, 14, 0), true); for (let i = 1; i < big; i++) kit.boom(i * 0.13, kit.around(p.position, p.box.wide * 0.42, 9), i % 2 === 0); sound.play('crash', { place: p.position, loud: 1.2 });
    p.group.traverse((one) => { if (one.material === kit.steel) one.material = kit.burnt; else if (one.isMesh && one.material !== kit.burnt) one.visible = false; }); p.smoke = 0;
    if (shape === 'gun') { money.pay(TEXT.one.gun, 50); return; } money.pay(TEXT.one[shape], SETTINGS.prize.part);
    if (shape === 'tank' && !guest()) for (const n of t.parts) if (alive(n) && n.position.distanceTo(p.position) < SETTINGS.chain.reach) (t.chain ||= []).push({ n, wait: SETTINGS.chain.wait + between(0, 0.3) });
    if (t.name === 'fort' && shape === 'shield' && !t.parts.some((one) => one.shape === 'shield' && alive(one))) landing.say(bosses.TEXT.open.split('!')[0] + '!', 4);
    if (!left(t).length) won(t);
  }
  let lines = [], lineWait = 0; const talk = (...list) => { lines.push(...list); };
  function won(t) {
    // My own book too, if this target was open for me.
    const now = round(), mine = !crewOn || (open(t.name, save) && !down(t.name, save)); t.over = true; if (mine) save.targets[t.name] = count(t.name, save) + 1; if (crewOn) crew.targets[t.name] = count(t.name) + 1; bosses.keep(); money.pay(TEXT.gone(TEXT.names[t.name]), SETTINGS.prize.target + SETTINGS.prize.more * now); sound.play('prize', { onScreen: true });
    for (const g of t.guns) if (alive(g)) { g.health = 0; g.group.traverse((one) => { if (one.material === kit.steel) one.material = kit.burnt; }); }
    if (t.name === 'fort') { waitLast = SETTINGS.last; talk(TEXT.flee); return; }
    talk(TEXT.after[t.name]); if (open('fort')) { talk(TEXT.fort); setUp(); }
  }

  // ---------- They shoot at me ----------
  const seen = () => { const h = plane.position.y - Math.max(0, land.high(plane.position.x, plane.position.z)); return h > SETTINGS.rockets.low; };
  function shoot(dt) {
    if (parts.chances().eased) dt *= 0.5;                            // a convoy was stopped (see chances.js)
    if (!threat.on || flight.crashed || threat.safe || threat.jammed > 0) return; let busy = 0; const me = plane.position, list = active(); for (const t of list) for (const g of t.guns) if (g.burst > 0) busy++;
    for (const t of list) for (const g of t.guns) {
      if (!alive(g)) continue; const far = g.position.distanceTo(me);
      if (g.burst > 0) { if ((g.gap -= dt) <= 0) { g.gap = SETTINGS.guns.gap; g.burst--; threat.spray(spot.copy(g.position).setY(g.position.y + 3), g, SETTINGS.guns.miss); if (g.burst % 2) sound.play('shot', { place: g.position, rate: 0.6, loud: 1.3 }); } continue; }
      if (far > SETTINGS.guns.range || (g.wait -= dt) > 0) continue; if (busy >= SETTINGS.guns.together || land.hidden(spot.copy(g.position).setY(g.position.y + 6), me)) { g.wait = 0.5; continue; }
      busy++; g.wait = between(...SETTINGS.guns.wait) * (HARD() ? 0.7 : 1); g.burst = SETTINGS.guns.burst; g.gap = 0.2;
    }
    const t = targets.missiles; if (!t || t.over || !active().includes(t)) return; const R = SETTINGS.rockets, high = seen(), flying = missiles.flying.filter((m) => m.enemy).length;
    for (const b of t.parts) {
      if (!alive(b)) continue; const far = b.position.distanceTo(me); if (far > R.range || (b.wait -= dt) > 0) continue; b.wait = 0.6;
      if (!(high || far < R.close) || flying >= R.most + (HARD() ? 1 : 0) || land.hidden(spot.copy(b.position).setY(b.position.y + 12), me)) continue;
      if (threat.send(spot, b, 'rocket')) { for (const one of t.parts) one.wait = Math.max(one.wait, 3.5); b.wait = R.wait * (HARD() ? 0.7 : 1); if (clock - lowAt > 25) { lowAt = clock; landing.say(TEXT.low, 4); } return; }
    }
  }

  // ---------- The way there and back ----------
  const veil = document.createElement('div'); veil.id = 'voyage'; veil.hidden = true; veil.dir = language.dir; veil.innerHTML = '<b></b><span></span><small></small>'; document.body.append(veil); const [vTitle, vSub, vSkip] = veil.children;
  const alone = () => !(room() && room().flying), allowed = () => bosses.land && alone();
  function swap(yes) {
    on = yes; document.body.classList.toggle('abroad', yes); land.show(yes); airport.guides.visible = !yes; skyline.show(!yes); bosses.end(false); missiles.reset(); explosion.clear(); supply.clear(); if (yes) { fires.clear(); setUp(); waitLast = SETTINGS.last; } else for (const t of Object.values(targets)) { for (const p of [...t.parts, ...t.guns]) p.group.visible = false; t.over = true; }
    parts.chances().reset(); calm(yes); lines = []; told = false; if (!yes) reds.wait = Math.max(reds.wait, 45);
  }
  // Nobody attacks Tel Aviv meanwhile, and nobody comes over the sea here.
  function calm(yes) { reds.hold(yes); drones.hold(yes); missions.stop(yes); if (yes) armada.clear(); }
  function go(yes, quick = false) {
    if (yes === on || state === 'clip' || state === 'dark' || (yes && !allowed())) return false;
    if (quick) { swap(yes); state = yes ? 'here' : 'none'; veil.hidden = true; parts.restart(); return true; }
    state = 'dark'; time = 0; veil.hidden = false; veil.className = 'dark'; vTitle.textContent = yes ? TEXT.title : TEXT.home; vSub.textContent = yes ? TEXT.sub : ''; vSkip.textContent = ''; veil.goal = yes; return true;
  }
  function skip() { if (state === 'clip' && time > 0.8) time = Math.max(time, SETTINGS.clip); }
  // Instead of flying, while the way there is shown.
  function voyage(dt) {
    time += dt;
    if (state === 'dark' && time > 0.7) { const yes = veil.goal; swap(yes); time = 0; if (yes) { state = 'clip'; parts.restart(true); vSkip.textContent = TEXT.skip; veil.className = 'clip'; } else { state = 'none'; arrive(); } }
    if (state !== 'clip') return;
    const t = Math.min(time / SETTINGS.clip, 1); plane.position.set(-5600 + 1750 * t, 62 + 60 * t * t, 1050 + 60 * Math.sin(t * 3)); plane.rotation.set(0.03 * t, -Math.PI / 2 + 0.12 * Math.cos(t * 3), 0.12 * Math.sin(t * 5)); Object.assign(flight, { speed: 230, throttle: 0.8, pitch: 0, roll: 0, yaw: 0, crashed: false });
    if (time >= SETTINGS.clip) { veil.className = 'dark'; if (time > SETTINGS.clip + 0.6) { state = 'here'; arrive(); } }
  }
  function arrive() { parts.restart(); veil.className = ''; setTimeout(() => { if (state !== 'clip' && state !== 'dark') veil.hidden = true; }, 700); if (on) { landing.say(hangar.spec.stock ? TEXT.start : TEXT.unarmed, 7); } }
  // ---------- With friends (see guard.js) ----------
  function begin(host, many) {
    crewOn = true; crowned = false; known = host; harmed.clear(); crew = { targets: host ? { ...save.targets } : {}, last: host ? save.last : 0, best: host ? save.best : 0, strong: 1 };
    if (host) { // everything that is open fell already: together it is there again
      if (!ORDER.some((name) => open(name) && !down(name)) && round() <= crew.last) for (const name of SIX) crew.targets[name] = round();
      crew.strong = Math.round((1 + SETTINGS.again * round()) * (HARD() ? SETTINGS.hard : 1) * (1 + SETTINGS.friends * many) * 100) / 100;
    }
    for (const t of Object.values(targets)) hideAll(t);
    swap(true); state = 'here'; fought = false; veil.hidden = false; veil.className = 'dark'; vTitle.textContent = TEXT.title; vSub.textContent = TEXT.sub; vSkip.textContent = '';
    setTimeout(() => { veil.className = ''; setTimeout(() => { if (state !== 'clip' && state !== 'dark') veil.hidden = true; }, 700); }, 1600);
  }
  function leave() { if (!crewOn) return; swap(false); state = 'none'; crewOn = known = false; veil.hidden = card.hidden = panel.hidden = true; harmed.clear(); }
  const short = (n) => Math.round(n * 10) / 10;
  const pack = () => [crew.best, crew.last, crew.strong, ORDER.map((name) => count(name)), ORDER.flatMap((name, i) => { const t = targets[name]; return t && !t.over ? [[i, ...[...t.parts, ...t.guns].map((p) => (alive(p) ? Math.max(0.1, short(p.health)) : 0))]] : []; })];
  function unpack(d) {
    const whole = (n) => Number.isInteger(n) && n >= 0 && n < 1e4;
    if (!guest() || !Array.isArray(d) || d.length !== 5 || !whole(d[0]) || !whole(d[1]) || !(d[2] >= 1 && d[2] < 1e3) || !Array.isArray(d[3]) || d[3].length !== ORDER.length || !d[3].every(whole) || !Array.isArray(d[4]) || d[4].length > ORDER.length) return;
    const first = !known; known = true; Object.assign(crew, { best: d[0], strong: d[2] }); if (first) crew.last = d[1];
    ORDER.forEach((name, i) => {
      if (d[3][i] === count(name)) return; const t = targets[name];
      if (!first && d[3][i] > count(name) && t && !t.over) { for (const p of t.parts) if (alive(p)) broke(p); if (!t.over) won(t); }
      crew.targets[name] = d[3][i]; if (!first) setUp();
    });
    if (first) setUp();
    for (const one of d[4]) {
      const t = Array.isArray(one) && targets[ORDER[one[0]]], all = t && [...t.parts, ...t.guns]; if (!t || t.over || one.length !== all.length + 1 || !one.every((n) => Number.isFinite(n) && n >= 0 && n < 1e6)) continue;
      all.forEach((p, i) => { const h = one[i + 1]; if (!alive(p)) return; if (h > 0) p.health = Math.min(p.health, h); else if (p.shape === 'gun' || left(t).length > 1) { harmed.delete(p.id); broke(p); } });
    }
  }
  // Back on the deck after a crash, or at the start.
  function deck() { const s = fleet.ships[0], S = fleet.SETTINGS; plane.position.set(s.position.x + s.side * S.middle, S.high, s.position.z + s.side * (crewOn ? 20 + 45 * room().place : 60)); landing.park(s.heading, S.high); }

  // ---------- Every frame ----------
  function update(dt) {
    clock += dt; if (lines.length && (lineWait -= dt) <= 0) { landing.say(lines.shift(), 4.8); lineWait = 5; }
    if (!on || state !== 'here') return;
    if (bosses.on) { fought = true; return; } if (fought) { fought = false; calm(true); }
    if (round() > book().last && !guest() && (crewOn || (!flight.crashed && !landing.grounded)) && (waitLast -= dt) <= 0) { waitLast = 20; bosses.warn(Math.max(4, save.beaten), true); return; }
    for (const t of Object.values(targets)) if (t.chain) { for (const one of t.chain) if ((one.wait -= dt) <= 0) { one.done = true; harm(one.n, SETTINGS.chain.power); } t.chain = t.chain.filter((one) => !one.done); }
    shoot(dt);
  }
  // The last boss fell (see bosses.js).
  function crown() {
    const first = !hangar.owned('phoenix'); hangar.give('phoenix'); money.pay(TEXT.won, SETTINGS.prize.crown); show(first); waitLast = SETTINGS.last; if (crewOn) { crowned = true; if (count('fort', save) > save.last) { save.last++; bosses.keep(); } return; } for (const name of ORDER) if (targets[name]) targets[name].over = true; if (on) { setUp(); talk(TEXT.round); }
  }
  const card = document.createElement('div'); card.id = 'medal'; card.hidden = true; card.dir = language.dir; document.body.append(card); let cardAt = 0;
  function show(first) {
    card.innerHTML = '<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M36 0h48l-14 52H50z" fill="#c1272d"/><path d="M52 0h16l-6 52h-4z" fill="#fff"/><circle cx="60" cy="98" r="46" fill="#ffd21a" stroke="#a87400" stroke-width="5"/><path d="M60 66l12 18h-6l11 15h-8l13 17H66v12H54v-12H38l13-17h-8l11-15h-6z" fill="#1f6b3a"/></svg><b></b><em></em><span></span>';
    card.children[1].textContent = TEXT.won; card.children[2].textContent = TEXT.medal; card.children[3].textContent = first ? TEXT.plane : ''; card.hidden = false; cardAt = performance.now() + 9000; sound.play('prize', { onScreen: true, loud: 1.4 });
  }

  // ---------- What it looks like ----------
  let smokeAt = 0;
  function draw(dt) {
    if (cardAt && performance.now() > cardAt) { cardAt = 0; card.hidden = true; } if (!on) return; const me = plane.position; let smoked = 0; smokeAt -= dt;
    for (const t of Object.values(targets)) for (const p of [...t.parts, ...t.guns]) {
      if (!p.group.visible) continue; const { turn, aims, ball } = p.extra;
      if (alive(p)) { if (turn && aims) { const a = Math.atan2(-(me.x - p.position.x), -(me.z - p.position.z)) - p.group.rotation.y, d = a - turn.rotation.y; turn.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 2); } else if (turn) turn.rotation.y += dt * 1.1; if (ball) { const beat = 0.6 + 0.4 * Math.sin(clock * 5 + p.id); if (shut(p)) ball.material.color.setRGB(0.2, 0.6 + beat, 2.5); else ball.material.color.setRGB(1.5 + 4 * beat, 0.3 + beat * 0.8, 0.15); } }
      else if (smokeAt <= 0 && smoked < 5 && p.position.distanceTo(me) < 3800) { smoked++; explosion.blaze(spot.copy(p.position).setY(p.position.y + between(-2, 6)), p.shape === 'gun' ? 0.8 : p.shape === 'tank' || p.shape === 'ship' ? 3.4 : 2); }
    }
    if (smokeAt <= 0) smokeAt = 0.24;
  }
  const panel = document.createElement('div'); panel.id = 'targets'; panel.hidden = true; panel.dir = language.dir; document.body.append(panel); let written = '';
  function list() {
    const rows = ORDER.map((name) => { const t = targets[name], done = down(name), can = open(name); return [name, done ? '✓' : !can ? (name === 'fort' ? `${SIX.filter((name) => down(name)).length}/6` : TEXT.wave(wave[name] * PLAN.every)) : t ? `${t.parts.length - left(t).length}/${t.parts.length}` : '', done ? 'done' : can ? 'open' : 'shut']; }).concat([['call', ...parts.refuel.row.slice(1)]]), key = JSON.stringify(rows); if (key === written) return; written = key;
    panel.replaceChildren(Object.assign(document.createElement('b'), { textContent: TEXT.list }), ...rows.map(([name, words, cls]) => { const row = document.createElement('p'), a = document.createElement('span'), b = document.createElement('em'); row.className = cls; a.textContent = TEXT.names[name] || parts.refuel.row[0]; b.textContent = words; row.append(a, b); return row; }));
  }
  const big = Array.from({ length: 7 }, (_, i) => kit.sign('gold', i === 0)), small = Array.from({ length: 6 }, () => kit.sign('bossy'));
  function mark(camera, hidden) {
    const showing = on && state === 'here' && !bosses.on; if (panel.hidden === showing) panel.hidden = !showing; if (showing) list();
    const all = showing && !hidden ? active().map((t) => [t, t.middle.distanceTo(plane.position)]).sort((a, b) => a[1] - b[1]) : []; let n = 0, k = 0;
    all.forEach(([t, far], i) => {
      const near = t.parts.some((p) => alive(p) && p.position.distanceTo(plane.position) < 2600);
      if (t.name === 'factory' && !land.tube(plane.position.x, plane.position.y, plane.position.z, 0)) { const a = land.outOf(0, 560, 24), b = land.outOf(0, -560, 24); big[n++].show(camera, a.distanceTo(plane.position) < b.distanceTo(plane.position) ? a : b, near ? TEXT.tunnel : TEXT.names.factory); return; }
      if (near && i === 0) { const parts = t.parts.filter((p) => alive(p) && !shut(p)).sort((a, b) => a.position.distanceTo(plane.position) - b.position.distanceTo(plane.position)); parts.slice(0, small.length).forEach((p, j) => small[k++].show(camera, spot.copy(p.position).setY(p.position.y + p.box.up + 4), j < 2 ? TEXT.one[p.shape] : '')); if (parts.length) big[n++].show(camera, at.copy(parts[0].position).setY(parts[0].position.y + parts[0].box.up + 26), far > 1500 ? TEXT.names[t.name] : ''); return; }
      const goal = left(t).sort((a, b) => a.position.distanceTo(plane.position) - b.position.distanceTo(plane.position))[0]; if (goal) big[n++].show(camera, spot.copy(t.name === 'radar' || t.name === 'missiles' ? goal.position : t.middle).setY(goal.position.y + 40), TEXT.names[t.name]);
      if (i === 0 && far < 4200 && t.hinted !== true && !landing.grounded) { t.hinted = true; talk(TEXT.how[t.name]); }
    });
    for (; n < big.length; n++) big[n].hide(); for (; k < small.length; k++) small[k].hide();
  }
  // In Tel Aviv too: what fell here helps there.
  const fell = (name) => alone() && count(name) > 0;
  const api = {
    SETTINGS, TEXT, ORDER, begin, leave, pack, unpack, targets, go, skip, voyage, update, draw, mark, deck, crown, harm, make, setUp, open, down, show,
    struck(id, amount, who) { for (const t of active()) for (const p of [...t.parts, ...t.guns]) if (p.id === id && alive(p) && !shut(p)) hurt(p, amount, who); }, claims: () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100])),
    get crowned() { return crowned; }, get fallen() { return SIX.filter((name) => down(name)).length; }, get idle() { return on && state === 'here' && !bosses.on && !lines.length && round() <= book().last && !active().length; },
    solids: () => active().flatMap((t) => [...t.parts, ...t.guns].filter(alive)), get list() { return active(); },
    get dots() { return active().map((t) => ({ position: t.middle, name: TEXT.names[t.name] })); },
    get on() { return on; }, get ending() { return on && round() > book().last; }, get busy() { return state === 'dark' || state === 'clip'; }, get state() { return state; }, get allowed() { return allowed(); }, get alone() { return alone(); },
    // For threat.js, reds.js and armada.js.
    get most() { return on ? SETTINGS.hunters[count('airfield') ? 1 : 0] : fell('airfield') ? 'less' : null; }, get slower() { return (on ? count('radar') : fell('radar')) ? SETTINGS.slow[1] : 1; }, get blind() { return on && count('radar') ? SETTINGS.blind : null; }, get fewer() { return fell('port'); }, get thirsty() { return fell('fuel'); }
  };
  Object.defineProperty(api, 'targets', { get: () => active().flatMap((t) => [...t.parts, ...t.guns].filter((p) => alive(p) && !shut(p))) }); api.all = targets;
  return api;
};
