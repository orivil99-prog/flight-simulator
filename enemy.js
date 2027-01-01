// The attack on the two enemy lands: the way there and back, six targets in each, and the last one: the fortress and the last boss, or the missile base and its big missile.
// The picture and the mountains are in land.js and desert.js. How far I am is kept with the bosses (bosses.save.targets): how many times each target fell.
// With friends (see guard.js) the host decides what fell, and the targets follow how far the host is. The guns shoot at every player in his own browser.
window.createEnemy = function createEnemy(parts) {
  'use strict';
  const { land, kit, scene, bosses, threat, reds, drones, missions, armada, fires, supply, missiles, explosion, sound, money, landing, plane, flight, fly, hangar, fleet, airport, skyline, room } = parts;
  const { vector, between, box, tube, pole, flat } = kit, { save, PLAN } = bosses, HARD = () => threat.mode === 'hard';

  // ---------- All settings ----------
  const SETTINGS = {
    health: { radar: 100, tower: 50, hangar: 100, bird: 25, ship: 100, tank: 45, battery: 50, machine: 50, shield: 100, core: 300, gun: 18, dome: 100, drone: 25, pump: 50, rig: 110, launcher: 70, bunker: 100, dump: 45, silo: 50, titan: 250 },   // a missile takes 50, a bullet about 1
    again: 0.4, hard: 1.3,                                         // more health in every new round, and in the hard game
    prize: { part: 150, target: 2500, more: 500, crown: 12000, desert: 18000 },   // dollars
    chain: { reach: 95, power: 25, wait: 0.55 },                   // the fuel: metres, what the next tank feels, seconds
    guns: { range: 1050, wait: [3.4, 5.4], burst: 4, gap: 0.13, miss: 0.014, together: 2 },
    rockets: { range: 5000, wait: 11, low: 110, close: 650, most: 1 },   // metres; seconds; whoever flies lower than this above the ground is not seen, if he is not close
    hunters: [2, 1], slow: [1, 1.5],                               // how many with and without their airfield; the time between them without their radar
    blind: { near: 1100, after: 6 },                               // without the radar hunters see me only from here, or so many seconds after I shot
    friends: 0.5,                                                  // more health for every friend
    // The missile base. doors: seconds of one round, how long they are open, and how long after that a hit still counts. titan: seconds until it starts, m/s2, metres where it is gone, seconds until the next one is there
    doors: { round: 18, open: 11, late: 1.5 }, titan: { ready: 20, push: 1.1, top: 2700, again: 14 },
    movers: { round: 26, drive: 14, r: 34, speed: 5 },              // seconds of one round, how long they drive; metres; m/s
    clip: 6.5, last: 9                                              // seconds: the flight over the sea; until the last boss comes
  };
  const TEXT = {
    names: { radar: tr`תחנות מכ"ם`, airfield: tr`שדה התעופה של האויב`, port: tr`הנמל והצי`, fuel: tr`מאגרי הדלק`, missiles: tr`סוללות טילים`, factory: tr`מפעל המטוסים`, fort: tr`מבצר הפיקוד`, eyes: tr`כיפות המכ"ם`, strip: tr`שדה הכטב"מים`, wells: tr`שדה הנפט`, movers: tr`משגרים ניידים`, nests: tr`סוללות הקניון`, depot: tr`מחסני התחמושת`, base: tr`בסיס הטילים` },
    how: { radar: tr`שלושה מכ"מים על ראשי ההרים`, airfield: tr`מגדל, האנגרים ומטוסים חונים`, port: tr`חמש ספינות. טיל נגד צי מצטיין כאן`, fuel: tr`מיכל שמתפוצץ פוגע בשכנים שלו`, missiles: tr`טסים נמוך בעמק, והן לא רואות אותך`, factory: tr`בתוך ההר. נכנסים דרך המנהרה`, fort: tr`קודם ארבעה מגנים, ואז הליבה`, eyes: tr`שלוש כיפות על ההרים השטוחים`, strip: tr`מגדל, האנגרים וכטב"מים חונים`, wells: tr`משאבות, מגדל קידוח ומיכלים שמתפוצצים יחד`, movers: tr`שש משאיות. הן נוסעות, ונעצרות כדי להרים את הטיל`, nests: tr`טסים נמוך בתוך הקניון, והן לא רואות אותך`, depot: tr`ערמת תחמושת שמתפוצצת פוגעת בכל מה שלידה`, base: tr`הדלתות של הטילים נפתחות ונסגרות. יורים כשהן פתוחות` },
    after: { radar: tr`עכשיו האויב מגלה אותך מאוחר יותר, גם בתל אביב`, airfield: tr`עכשיו יש פחות ציידים, גם בתל אביב`, port: tr`עכשיו יגיעו פחות אוניות לתל אביב`, fuel: tr`עכשיו יגיעו פחות מטוסי תדלוק של האויב`, missiles: tr`ההרים בטוחים יותר עכשיו`, factory: tr`האויב לא בונה עוד מטוסים`, eyes: tr`עכשיו האויב כאן מגלה אותך מאוחר יותר`, strip: tr`עכשיו יש כאן פחות ציידים`, wells: tr`עכשיו יגיעו פחות מטוסי תדלוק של האויב`, movers: tr`הטילים הניידים הושמדו. נשארו רק אלה שבבסיס`, nests: tr`הדרך בקניון אל הבסיס פתוחה`, depot: tr`נגמרת להם התחמושת. התותחים כאן יורים פחות` },
    one: { radar: tr`מכ"ם`, tower: tr`מגדל פיקוח`, hangar: tr`האנגר`, bird: tr`מטוס חונה`, ship: tr`ספינת קרב`, tank: tr`מיכל דלק`, battery: tr`סוללה`, machine: tr`מכונה`, shield: tr`מחולל מגן`, core: tr`הליבה`, gun: tr`תותח`, dome: tr`כיפת מכ"ם`, drone: tr`כטב"ם חונה`, pump: tr`משאבת נפט`, rig: tr`מגדל קידוח`, launcher: tr`משגר טילים`, bunker: tr`בונקר`, dump: tr`ערמת תחמושת`, silo: tr`טיל בבור`, titan: tr`הטיל הגדול` },
    title: tr`ארץ האויב`, sub: tr`ביירות והרי הלבנון`, home: tr`תל אביב`, skip: tr`רווח מדלג`, list: tr`היעדים`, wave: (n) => tr`נפתח בגל ${n}`, tunnel: tr`הכניסה למנהרה`, gone: (name) => tr`${name}: הושמד!`,
    start: tr`בוחרים יעד לפי הסימנים. חוזרים לכאן לתדלק ולהתחמש`, unarmed: tr`במטוס הזה אין נשק. E מחליף מטוס`, fort: tr`כל היעדים הושמדו! מבצר הפיקוד נפתח`, flee: tr`המפקד העליון בורח מעל הים! לעצור אותו!`, shut: tr`המגן עוד פועל. קודם ארבעת המחוללים`, low: tr`סוללת טילים רואה אותך! לרדת נמוך אל העמק`,
    won: tr`ניצחת את ארץ האויב!`, medal: tr`מדליית הארז`, plane: tr`קיבלת את הפניקס, מטוס שאי אפשר לקנות`, round: tr`כל היעדים נבנו מחדש, והם חזקים יותר`, crash: tr`התנגשת במטרה של האויב`, attack: tr`לתקוף את ארץ האויב`, defend: tr`להגן על תל אביב`, later: tr`ארץ האויב נפתחת אחרי הבוס של גל 10`,
    doors: tr`הדלתות סגורות. יורים כשהן נפתחות`, titan: tr`הטיל הגדול מתכונן לשיגור! להשמיד אותו לפני שייעלם בשמיים!`, rises: tr`הוא עולה! רודפים אחריו למעלה!`, escaped: tr`הטיל ברח. מכינים שם עוד אחד`, launch: (n) => tr`שיגור בעוד ${n}`, height: (n) => tr`${n} מ'`,
    // The words of the desert, instead of the ones above.
    desert: { title: tr`ארץ המדבר`, sub: tr`הקניון ובסיס הטילים`, fort: tr`כל היעדים הושמדו! בסיס הטילים נפתח`, won: tr`השמדת את בסיס הטילים!`, medal: tr`מדליית השמש`, plane: tr`קיבלת את בז המדבר, מטוס שאי אפשר לקנות`, attack: tr`לתקוף את בסיס הטילים במדבר`, later: tr`ארץ המדבר נפתחת אחרי הבוס של גל 15` }
  };
  // The two lands. order: the targets, the last one opens after the others. kept: where the number of victories is kept. first: the numbers of the parts.
  // finale: no boss at the end. air, eyes, rockets: the target that brings hunters, that sees far, and that sends missiles.
  const LANDS = {
    beirut: { order: ['radar', 'airfield', 'port', 'fuel', 'missiles', 'factory', 'fort'], kept: 'last', first: 5000000, opens: PLAN.land, plane: 'phoenix', prize: 'crown', air: 'airfield', eyes: 'radar', rockets: 'missiles', commandos: true },
    desert: { order: ['eyes', 'strip', 'wells', 'movers', 'nests', 'depot', 'base'], kept: 'lastd', first: 5500000, opens: PLAN.desert, plane: 'falcon', prize: 'desert', air: 'strip', eyes: 'eyes', rockets: 'nests', finale: true }
  };
  for (const one of Object.values(LANDS)) { one.last = one.order[6]; one.six = one.order.slice(0, 6); }
  let C = LANDS.beirut; const words = (key) => (C === LANDS.desert && TEXT.desert[key]) || TEXT[key];
  function choose(name) { if (on || !Object.hasOwn(LANDS, name)) return; C = LANDS[name]; }
  const wave = {}; for (const list of [PLAN.opens, PLAN.dunes]) for (const [n, names] of Object.entries(list)) for (const name of names) wave[name] = +n;
  // With friends everybody follows the book of the crew, which starts as a copy of the book of the host. best 0: nothing was heard yet.
  let crewOn = false, crew = null, known = false, crowned = false; const harmed = new Map();
  const guard = () => (parts.guard ? parts.guard() : null), guest = () => crewOn && !guard().host, book = () => (crewOn ? crew : save);
  const count = (name, b = book()) => b.targets[name] || 0, round = (b = book()) => count(C.last, b), kept = (b = book()) => (b === save ? save[C.kept] : b.last);
  // Open: the boss before it fell. Every target falls once in a round; the fortress is last.
  const open = (name, b = book()) => (name === C.last ? C.six.every((one) => count(one, b) > round(b)) && round(b) <= kept(b) : b.best >= wave[name]);
  const down = (name, b = book()) => (name === C.last ? round(b) > kept(b) : count(name, b) > round(b) || round(b) > kept(b));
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
    dome: { size: [34, 44, 34], make: (g) => { const list = [[cube(24, 9, 24), CONCRETE], [cube(24.5, 1, 24.5, 0, 7, 0), SAND], [pole(8, 9.5, 9, 0, 9, 0, 16), 0xb9a88a, 0.8], [new THREE.SphereGeometry(14, 36, 24).translate(0, 29, 0), 0xf1ede4, 0.35], [pole(0.25, 0.4, 26, 14, 9, 10, 6), DARK]]; for (let i = 0; i < 5; i++) list.push([new THREE.TorusGeometry(14.05, 0.16, 5, 40).rotateY(i * Math.PI / 5).translate(0, 29, 0), 0xc4bba8, 0.5]); for (const y of [22, 29, 36]) list.push([new THREE.TorusGeometry(Math.sqrt(196 - (y - 29) ** 2) + 0.05, 0.16, 5, 40).rotateX(Math.PI / 2).translate(0, y, 0), 0xc4bba8, 0.5]); kit.mesh(list, g); g.add(glow(0.9, 14, 36, 10), glow(0.7, 0, 44, 0)); } },
    drone: { size: [16, 8, 14], make: (g) => { const wing = [[0, -5], [7.4, 4.2], [7.4, 5.4], [0, 4.6]]; kit.mesh([[flat(wing, 0.5, 2.6), 0xcfc4ac, 0.6], [flat(kit.mirror(wing), 0.5, 2.6), 0xcfc4ac, 0.6], [tube(0.5, 0.85, 9, 0, 2.7, -1.5), 0xb8ab90, 0.6], [new THREE.SphereGeometry(0.6, 12, 8).translate(0, 2.7, -6), 0x1a1f24, 0.1, 0.5], [cube(0.25, 2.6, 2, 7.2, 1.7, 4.6), RED], [cube(0.25, 2.6, 2, -7.2, 1.7, 4.6), RED], [tube(0.6, 0.5, 1.4, 0, 2.8, 4.6), DARK], [cube(3.2, 0.2, 0.3, 0, 2.7, 5.5), DARK], ...[[-1.6, 1], [1.6, 1], [0, -4]].map(([x, z]) => [pole(0.14, 0.14, 2.4, x, 0, z, 6), DARK])], g); } },
    pump: { size: [18, 26, 28], make: (g) => { kit.mesh([[cube(12, 1.6, 26), CONCRETE], [cube(1, 15, 1.4, -2.6, 1.6, -1).rotateZ(0.12), RED, 0.5], [cube(1, 15, 1.4, 2.6, 1.6, -1).rotateZ(-0.12), RED, 0.5], [cube(1, 15, 1.4, 0, 1.6, 3).rotateX(-0.2), RED, 0.5], [cube(5, 5, 6, 0, 1.6, 8.5), DARK, 0.5], [pole(0.7, 0.9, 6, 0, 1.6, -10.5), GREY, 0.4, 0.5]], g); const beam = new THREE.Group(); beam.position.set(0, 16.6, 0); kit.mesh([[cube(1.6, 2, 20, 0, -1, -0.5), 0xffb21a, 0.5], [cube(2, 6.5, 2.6, 0, -4, -10.6), 0xffb21a, 0.5], [cube(4.4, 4.4, 3.4, 0, -4.6, 8.6), DARK, 0.5], [pole(0.12, 0.12, 11, 0, -14.6, -10.6, 6), DARK]], beam); g.add(beam); return { beam }; } },
    rig: { size: [26, 62, 26], make: (g) => { const list = [[cube(24, 6, 24), CONCRETE], [cube(26, 1.2, 26, 0, 6, 0), RED], [cube(8, 5, 7, 7, 7.2, 6), LIGHT, 0.5], [cube(5, 3, 5, 0, 58, 0), RED, 0.5], [pole(0.6, 0.6, 50, 0, 7, 0), DARK]]; for (const x of [-1, 1]) for (const z of [-1, 1]) list.push([pole(0.5, 0.8, 53, 0, 0, 0, 6).rotateZ(x * 0.13).rotateX(-z * 0.13).translate(x * 8.6, 6.5, z * 8.6), x === z ? RED : 0xe9e4d8, 0.5]); for (let y = 14; y < 56; y += 7) { const w = 17.2 * (1 - (y - 6.5) / 60); for (const z of [-1, 1]) list.push([cube(w, 0.5, 0.5, 0, y, z * w / 2), GREY], [cube(0.5, 0.5, w, z * w / 2, y, 0), GREY]); } kit.mesh(list, g); g.add(glow(1, 0, 63, 0)); } },
    launcher: { size: [13, 14, 30], make: (g) => { const list = [[cube(4.6, 1.5, 24, 0, 1.6, 0), 0xb0966a, 0.75], [cube(4.7, 3.4, 4.4, 0, 2.2, -10.4), 0xa88c5e, 0.7], [cube(4.2, 1.5, 0.1, 0, 3.9, -12.64), 0x111a20, 0.1, 0.5], [cube(4.4, 1.6, 3, 0, 3.1, -6.6), 0x8a7048]]; for (const z of [-9.5, -6, 0, 3.4, 6.8, 10]) for (const x of [-1, 1]) list.push([new THREE.CylinderGeometry(1.35, 1.35, 0.9, 14).rotateZ(Math.PI / 2).translate(x * 2.3, 1.35, z), DARK, 0.9]); kit.mesh(list, g); const up = new THREE.Group(); up.position.set(0, 3.6, 10.6); kit.mesh([[cube(2.2, 0.7, 18, 0, 0, -9), 0x7a6a4c, 0.6], [tube(1.2, 1.2, 14.5, 0, 1.9, -8.2), 0xe9e4d8, 0.4], [tube(0.06, 1.2, 4.6, 0, 1.9, -17.7), RED, 0.4], [cube(4.6, 0.2, 2.2, 0, 1.8, -2.2), DARK], [cube(0.2, 4.6, 2.2, 0, -0.4, -2.2), DARK], [tube(1.23, 1.23, 0.9, 0, 1.9, -12), RED, 0.4]], up); g.add(up); return { up }; } },
    bunker: { size: [36, 17, 40], make: (g) => { kit.mesh([[new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(19, 14, 21), 0xc79a62, 0.95], [cube(24, 13, 6, 0, 0, 17), CONCRETE, 0.9], [cube(26, 1.6, 7.5, 0, 13, 17), 0x857a66], [cube(13, 9.5, 0.6, 0, 0, 20.1), 0x4e5338, 0.5, 0.3], [cube(0.5, 9.5, 0.8, 0, 0, 20.2), 0xffc21a], [pole(0.8, 0.8, 4, -5, 12, -3), DARK], [pole(0.8, 0.8, 4, 5, 12, -6), DARK]], g); g.add(glow(0.7, 0, 11.5, 20.6)); } },
    dump: { size: [26, 13, 26], make: (g) => { const list = []; for (const [x, z, n] of [[-7, -6, 3], [0, -6, 2], [7, -6, 3], [-7, 1, 2], [0, 1, 4], [7, 1, 2], [-7, 8, 1], [0, 8, 3], [7, 8, 2]]) for (let k = 0; k < n; k++) list.push([cube(5.8, 2.7, 5.6, x, k * 2.8, z), (x + z + k) % 2 ? 0x5c6144 : 0x8a7a4e, 0.8], [cube(5.9, 0.4, 0.8, x, k * 2.8 + 1.2, z + 2.5), 0xffc21a, 0.6]); for (let i = 0; i < 6; i++) list.push([tube(0.5, 0.5, 7, -6 + i * 1.3, 5.8 + (i % 2) * 1, 2), 0xe0dccf, 0.4]); kit.mesh(list, g); } },
    // A hole with two doors that slide to the sides, and a missile that comes up when they are open.
    silo: { size: [34, 24, 34], make: (g) => { kit.mesh([[new THREE.CylinderGeometry(17, 19, 3.4, 40, 1, true).translate(0, 1.7, 0), CONCRETE], [new THREE.RingGeometry(8.6, 17, 40).rotateX(-Math.PI / 2).translate(0, 3.4, 0), 0xa89a80], [new THREE.CylinderGeometry(8.6, 8.6, 3.2, 32, 1, true).translate(0, 1.8, 0), DARK], [new THREE.CircleGeometry(8.6, 32).rotateX(-Math.PI / 2).translate(0, 0.45, 0), 0x0b0c0d], ...[0, 1, 2, 3].map((i) => [cube(3, 6, 5, 0, 0, 18).rotateY(i * Math.PI / 2 + 0.785), 0x8a7a60])], g);
      const doors = [-1, 1].map((s) => { const d = new THREE.Group(); d.position.set(s * 4.5, 3.6, 0); const list = [[cube(8.9, 1.6, 18), 0x6f6552, 0.5, 0.3]]; for (let i = 0; i < 4; i++) list.push([cube(2, 0.12, 2.2, -s * 3.2, 1.6, -7 + i * 4.6), i % 2 ? 0x1c1c1c : 0xffc21a]); kit.mesh(list, d); g.add(d); return d; });
      const rocket = new THREE.Group(), clip = [[pole(3.2, 3.2, 20, 0, 0, 0, 20), 0xeee9dc, 0.35], [pole(0.15, 3.2, 7, 0, 20, 0, 20), RED, 0.35], [pole(3.25, 3.25, 1.4, 0, 14, 0, 20), 0x1c1c1c]]; kit.mesh(clip, rocket); rocket.position.y = -21; g.add(rocket); const ball = glow(0.9, 0, 6.5, 18); g.add(ball); return { doors, rocket, ball }; } },
    titan: { size: [17, 70, 17], make: (g) => { const list = [[pole(5, 5, 44, 0, 4, 0, 28), 0xf0ebdf, 0.35], [pole(3.6, 5, 5, 0, 48, 0, 28), 0x1c1c1c, 0.4], [pole(3.6, 3.6, 7, 0, 53, 0, 28), 0xf0ebdf, 0.35], [pole(0.2, 3.6, 10, 0, 60, 0, 28), RED, 0.35], [pole(5.05, 5.05, 3, 0, 30, 0, 28), RED, 0.4], [pole(5.05, 5.05, 1, 0, 14, 0, 28), 0x1c1c1c, 0.4], [pole(3, 4.4, 4, 0, 0, 0, 20), DARK, 0.4, 0.6]]; for (let i = 0; i < 4; i++) list.push([kit.fin([[4.6, 4], [9, 0], [9, 6], [4.6, 16]], 0.7).rotateY(i * Math.PI / 2), RED, 0.5]); kit.mesh(list, g); const fire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 34, 20, 1, true).rotateX(Math.PI).translate(0, -17, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 3.4, 0.8), fog: false, side: THREE.DoubleSide })); g.add(fire); return { fire }; } },
    gun: { size: [9, 10, 9], make: (g) => { kit.mesh([[pole(4.6, 5, 2, 0, 0, 0, 14), SAND], [pole(2.4, 3, 2.4, 0, 2, 0), OLIVE]], g); const turn = new THREE.Group(); turn.position.y = 5.4; const up = new THREE.Group(); up.rotation.x = 0.45; kit.mesh([[cube(3.4, 2.4, 4, 0, -1.2, 0.6), OLIVE], [tube(0.22, 0.3, 8, -0.9, 0.2, -5), 0x14161a, 0.3, 0.7], [tube(0.22, 0.3, 8, 0.9, 0.2, -5), 0x14161a, 0.3, 0.7]], up); turn.add(up); g.add(turn); return { turn, aims: true }; } }
  };
  // Where every part stands: [shape, x, z, heading, y]. Without y it stands on the ground.
  const { SPOTS, AIRFIELD: A, DEPOT: F, TUNNEL: T } = land.all.beirut, dunes = () => land.all.desert;
  const from = (p, list) => list.map(([shape, x, z, turn = 0]) => [shape, p.x + x, p.z + z, turn]);
  const PLACES = {
    radar: () => SPOTS.radar.flatMap((p) => from(p, [['radar', 0, 0], ['gun', 34, 26]])),
    airfield: () => [['tower', A.x + 330, 7150], ['hangar', A.x + 610, 7420, -Math.PI / 2], ['hangar', A.x + 610, 7980, -Math.PI / 2], ['bird', A.x + 420, 7560, 0.6], ['bird', A.x + 420, 7640, 0.6], ['bird', A.x + 420, 7800, 0.6], ['bird', A.x + 420, 7880, 0.6], ['gun', A.x + 130, 7000], ['gun', A.x + 330, 8300]],
    port: () => [['ship', 4800, -1650, 0, 0], ['ship', 5350, -1680, Math.PI, 0], ['ship', 6170, -1660, 0, 0], ['ship', 6900, -1900, Math.PI / 2, 0], ['ship', 4600, -2080, Math.PI / 2 - 0.2, 0], ['gun', 4700, -1840], ['gun', 6250, -1840]],
    fuel: () => [0, 1, 2, 3].flatMap((i) => [['tank', F.area[0] + 330 + i * 78, -330, i], ['tank', F.area[0] + 330 + i * 78, -252, i]]).concat([['gun', F.area[0] + 260, -190], ['gun', F.area[0] + 660, -400]]),
    missiles: () => SPOTS.missiles.flatMap((p) => from(p, [['battery', 0, 0]])),
    factory: () => { const list = [[-1, -85], [1, -30], [-1, 30], [1, 85]].map(([s, z]) => { const p = land.outOf(s * 38, z); return ['machine', p.x, p.z, 0, T.y]; }); for (const s of [-1, 1]) { const p = land.outOf(62, s * 580); list.push(['gun', p.x, p.z]); } return list; },
    fort: () => from(SPOTS.fort, [['core', 0, 0], ['shield', 115, 115], ['shield', -115, 115], ['shield', 115, -115], ['shield', -115, -115], ['gun', 0, 140], ['gun', 0, -140], ['gun', 140, 0], ['gun', -140, 0]]),
    // The desert.
    eyes: () => dunes().SPOTS.radar.flatMap((p) => from(p, [['dome', 0, 0], ['gun', 36, 28]])),
    strip: () => from({ x: dunes().STRIP.x, z: 6150 }, [['tower', 300, -430], ['hangar', 575, -170, -Math.PI / 2], ['hangar', 575, 150, -Math.PI / 2], ...[-250, -190, -130, 60, 120, 180].map((z) => ['drone', 370, z, 0.7]), ['gun', 130, -560], ['gun', 330, 420]]),
    wells: () => from({ x: 0, z: 0 }, [...[2620, 2860, 3100].flatMap((x) => [['pump', x, -1965, 0], ['pump', x, -1635, Math.PI]]), ['rig', 3330, -1800], ['tank', 3270, -2250], ['tank', 3348, -2250], ['gun', 2740, -2260], ['gun', 2740, -1350]]),
    movers: () => dunes().MOVERS.map(([x, z]) => ['launcher', x, z]).concat([['gun', 4950, 3400], ['gun', 6050, 3640]]),
    nests: () => dunes().SPOTS.missiles.flatMap((p) => from(p, [['battery', 0, 0]])),
    depot: () => from({ x: dunes().DEPOT.area[0], z: dunes().DEPOT.area[2] }, [...[260, 500, 740].flatMap((x) => [['bunker', x, 180, 0], ['bunker', x, 660, Math.PI]]), ['dump', 380, 400], ['dump', 440, 430], ['dump', 620, 400], ['dump', 680, 430], ['gun', 150, 420], ['gun', 880, 420]]),
    base: () => from(dunes().SPOTS.fort, [...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i + 0.5) / 6 * Math.PI * 2; return ['silo', Math.cos(a) * 420, Math.sin(a) * 420, -a]; }), ['titan', 0, 0], ['gun', 210, 0], ['gun', -210, 0], ['gun', 0, 210], ['gun', 0, -210]])
  };

  // ---------- The targets of this visit ----------
  const targets = {}; let on = false, state = 'none', time = 0, clock = 0, fought = false, waitLast = 0, told = false, lowAt = -1e6;
  const spot = vector(), push = vector(), at = vector();
  function make(name) {
    const old = targets[name]; if (old) { for (const p of old.parts) p.group.visible = false; }
    const strong = strength(), t = targets[name] = { name, parts: [], guns: [], over: false, middle: vector() };
    PLACES[name]().forEach(([shape, x, z, turn = 0, y], i) => {
      const S = SHAPES[shape], [wide, tall, long] = S.size, ground = y ?? land.high(x, z), p = kit.part(C.first + C.order.indexOf(name) * 100 + i, api, { target: t, shape, health: Math.round(SETTINGS.health[shape] * strong), box: { wide, long, down: tall / 2 + 2, up: tall / 2 }, gun: 'guns', wait: between(1, 4), burst: 0, gap: 0 });
      const was = old && old[shape === 'gun' ? 'guns' : 'parts'].concat(old.guns).find((one) => one.id === p.id);
      p.group = was ? was.group : new THREE.Group(); if (!was) { p.extra = S.make(p.group) || {}; p.group.traverse((one) => { if (one.isMesh) one.castShadow = one.material === kit.steel; }); p.group.position.set(x, ground, z); p.group.rotation.y = turn; scene.add(p.group); } else p.extra = was.extra;
      p.group.visible = true; p.group.traverse((one) => { if (one.material === kit.burnt) one.material = kit.steel; else if (one.isMesh && one.material !== kit.steel) one.visible = true; });
      p.home = [x, z]; p.floor = ground; kit.move(p, x, ground + tall / 2, z, turn, 0); (shape === 'gun' ? t.guns : t.parts).push(p); if (shape !== 'gun') t.middle.add(p.position);
    });
    t.middle.divideScalar(t.parts.length); return t;
  }
  const alive = (p) => p.health > 0, left = (t) => t.parts.filter(alive), active = () => (on && state === 'here' && !bosses.on ? C.order.map((name) => targets[name]).filter((t) => t && !t.over) : []);
  const shut = (p) => (p.shape === 'core' ? p.target.parts.some((one) => one.shape === 'shield' && alive(one)) : p.shape === 'silo' ? !wide(p, SETTINGS.doors.late) : p.shape === 'titan' ? !p.there : false);
  // What stands there now: everything open that did not fall in this round.
  function setUp() { for (const name of C.order) if (open(name) && !down(name)) { if (!targets[name] || targets[name].over) make(name); } else if (name !== C.last && down(name) && book().best >= wave[name]) ruins(name); else if (targets[name]) hideAll(targets[name]); }
  function ruins(name) { if (targets[name] && targets[name].over && targets[name].parts[0].group.visible) return; const t = make(name); t.over = true; for (const p of [...t.parts, ...t.guns]) { p.health = 0; p.group.traverse((one) => { if (one.material === kit.steel) one.material = kit.burnt; else if (one.isMesh) one.visible = false; }); } }
  function hideAll(t) { t.over = true; for (const p of [...t.parts, ...t.guns]) p.group.visible = false; }

  // ---------- Being hit ----------
  let chipAt = 0;
  function harm(p, amount) {
    if (!on || !alive(p) || p.target.over) return; if (p.hit && clock > chipAt) { chipAt = clock + 0.05; explosion.chip(p.hit, push.set(0, 3, 0), true); }
    if (shut(p)) { if (clock > (p.toldAt || 0)) { p.toldAt = clock + 4; landing.say(p.shape === 'core' ? TEXT.shut : TEXT.doors, 3); } return; }
    if (p.shape === 'core' || p.shape === 'titan') amount = Math.min(amount, 90); hurt(p, amount);
  }
  function hurt(p, amount, who = '') {
    p.health -= amount; if (guest()) { harmed.set(p.id, (harmed.get(p.id) || 0) + amount); p.health = Math.max(p.health, 0.5); return; }   // the host decides
    if (p.health <= 0) { if (crewOn) guard().scored(who); broke(p); }
  }
  function broke(p) {
    p.health = 0; const t = p.target, { shape } = p, big = { ship: 8, tank: 7, hangar: 5, core: 18, shield: 4, rig: 5, dump: 7, bunker: 4, silo: 7, launcher: 4, titan: 20 }[shape] || 2; explosion.burst(p.position, push.set(0, 14, 0), true); for (let i = 1; i < big; i++) kit.boom(i * 0.13, kit.around(p.position, p.box.wide * 0.42, 9), i % 2 === 0); sound.play('crash', { place: p.position, loud: 1.2 });
    p.group.traverse((one) => { if (one.material === kit.steel) one.material = kit.burnt; else if (one.isMesh && one.material !== kit.burnt) one.visible = false; }); p.smoke = 0;
    if (shape === 'gun') { money.pay(TEXT.one.gun, 50); return; } money.pay(TEXT.one[shape], SETTINGS.prize.part);
    if ((shape === 'tank' || shape === 'dump') && !guest()) for (const n of t.parts) if (alive(n) && n.position.distanceTo(p.position) < SETTINGS.chain.reach) (t.chain ||= []).push({ n, wait: SETTINGS.chain.wait + between(0, 0.3) });
    if (shape === 'titan') for (let i = 0; i < 14; i++) kit.boom(0.1 + i * 0.09, vector(p.position.x + between(-14, 14), p.position.y + between(-34, 34), p.position.z + between(-14, 14)), true);
    if (t.name === 'fort' && shape === 'shield' && !t.parts.some((one) => one.shape === 'shield' && alive(one))) landing.say(bosses.TEXT.open.split('!')[0] + '!', 4);
    if (!left(t).length) won(t);
  }
  let lines = [], lineWait = 0; const talk = (...list) => { lines.push(...list); };
  function won(t) {
    // My own book too, if this target was open for me.
    const now = round(), mine = !crewOn || (open(t.name, save) && !down(t.name, save)); t.over = true; if (mine) save.targets[t.name] = count(t.name, save) + 1; if (crewOn) crew.targets[t.name] = count(t.name) + 1; bosses.keep(); money.pay(TEXT.gone(TEXT.names[t.name]), SETTINGS.prize.target + SETTINGS.prize.more * now); sound.play('prize', { onScreen: true });
    for (const g of t.guns) if (alive(g)) { g.health = 0; g.group.traverse((one) => { if (one.material === kit.steel) one.material = kit.burnt; }); }
    if (t.name === C.last) { waitLast = C.finale ? 3 : SETTINGS.last; if (!C.finale) talk(TEXT.flee); return; }
    talk(TEXT.after[t.name]); if (open(C.last)) { talk(words('fort')); setUp(); }
  }

  // ---------- They shoot at me ----------
  const seen = () => { const h = plane.position.y - Math.max(0, land.high(plane.position.x, plane.position.z)); return h > SETTINGS.rockets.low; };
  function shoot(dt) {
    if (parts.chances().eased) dt *= 0.5; if (C.finale && count('depot') > round()) dt *= 0.6;                            // a convoy was stopped (see chances.js)
    if (!threat.on || flight.crashed || threat.safe || threat.jammed > 0) return; let busy = 0; const me = plane.position, list = active(); for (const t of list) for (const g of t.guns) if (g.burst > 0) busy++;
    for (const t of list) for (const g of t.guns) {
      if (!alive(g)) continue; const far = g.position.distanceTo(me);
      if (g.burst > 0) { if ((g.gap -= dt) <= 0) { g.gap = SETTINGS.guns.gap; g.burst--; threat.spray(spot.copy(g.position).setY(g.position.y + 3), g, SETTINGS.guns.miss); if (g.burst % 2) sound.play('shot', { place: g.position, rate: 0.6, loud: 1.3 }); } continue; }
      if (far > SETTINGS.guns.range || (g.wait -= dt) > 0) continue; if (busy >= SETTINGS.guns.together || land.hidden(spot.copy(g.position).setY(g.position.y + 6), me)) { g.wait = 0.5; continue; }
      busy++; g.wait = between(...SETTINGS.guns.wait) * (HARD() ? 0.7 : 1); g.burst = SETTINGS.guns.burst; g.gap = 0.2;
    }
    const t = targets[C.rockets]; if (!t || t.over || !active().includes(t)) return; const R = SETTINGS.rockets, high = seen(), flying = missiles.flying.filter((m) => m.enemy).length;
    for (const b of t.parts) {
      if (!alive(b)) continue; const far = b.position.distanceTo(me); if (far > R.range || (b.wait -= dt) > 0) continue; b.wait = 0.6;
      if (!(high || far < R.close) || flying >= R.most + (HARD() ? 1 : 0) || land.hidden(spot.copy(b.position).setY(b.position.y + 12), me)) continue;
      if (threat.send(spot, b, 'rocket')) { for (const one of t.parts) one.wait = Math.max(one.wait, 3.5); b.wait = R.wait * (HARD() ? 0.7 : 1); if (clock - lowAt > 25) { lowAt = clock; landing.say(TEXT.low, 4); } return; }
    }
  }

  // ---------- The way there and back ----------
  const veil = document.createElement('div'); veil.id = 'voyage'; veil.hidden = true; veil.dir = language.dir; veil.innerHTML = '<b></b><span></span><small></small>'; document.body.append(veil); const [vTitle, vSub, vSkip] = veil.children;
  const alone = () => !(room() && room().flying), can = (name) => save.best >= LANDS[name].opens, allowed = (name = 'beirut') => can(name) && alone();
  function swap(yes) {
    on = yes; if (yes) land.use(C === LANDS.desert ? 'desert' : 'beirut'); document.body.classList.toggle('abroad', yes); land.show(yes); airport.guides.visible = !yes; skyline.show(!yes); bosses.end(false); missiles.reset(); explosion.clear(); supply.clear(); if (yes) { fires.clear(); setUp(); waitLast = SETTINGS.last; } else for (const t of Object.values(targets)) { for (const p of [...t.parts, ...t.guns]) p.group.visible = false; t.over = true; }
    parts.chances().reset(); parts.ops().reset(); calm(yes); lines = []; told = false; if (!yes) reds.wait = Math.max(reds.wait, 45);
  }
  // Nobody attacks Tel Aviv meanwhile, and nobody comes over the sea here.
  function calm(yes) { reds.hold(yes); drones.hold(yes); missions.stop(yes); if (yes) armada.clear(); }
  function go(yes, quick = false, country = 'beirut') {
    if (yes === on || state === 'clip' || state === 'dark' || (yes && !allowed(country))) return false; if (yes) choose(country);
    if (quick) { swap(yes); state = yes ? 'here' : 'none'; veil.hidden = true; parts.restart(); return true; }
    state = 'dark'; time = 0; veil.hidden = false; veil.className = 'dark'; vTitle.textContent = yes ? words('title') : TEXT.home; vSub.textContent = yes ? words('sub') : ''; vSkip.textContent = ''; veil.goal = yes; return true;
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
  function begin(host, many, country = 'beirut') {
    choose(country);
    crewOn = true; crowned = false; known = host; harmed.clear(); crew = { targets: host ? { ...save.targets } : {}, last: host ? save[C.kept] : 0, best: host ? save.best : 0, strong: 1 };
    if (host) { // everything that is open fell already: together it is there again
      if (!C.order.some((name) => open(name) && !down(name)) && round() <= crew.last) for (const name of C.six) crew.targets[name] = round();
      crew.strong = Math.round((1 + SETTINGS.again * round()) * (HARD() ? SETTINGS.hard : 1) * (1 + SETTINGS.friends * many) * 100) / 100;
    }
    for (const t of Object.values(targets)) hideAll(t);
    swap(true); state = 'here'; fought = false; veil.hidden = false; veil.className = 'dark'; vTitle.textContent = words('title'); vSub.textContent = words('sub'); vSkip.textContent = '';
    setTimeout(() => { veil.className = ''; setTimeout(() => { if (state !== 'clip' && state !== 'dark') veil.hidden = true; }, 700); }, 1600);
  }
  function leave() { if (!crewOn) return; swap(false); state = 'none'; crewOn = known = false; veil.hidden = card.hidden = panel.hidden = true; harmed.clear(); }
  const short = (n) => Math.round(n * 10) / 10;
  const pack = () => [crew.best, crew.last, crew.strong, C.order.map((name) => count(name)), C.order.flatMap((name, i) => { const t = targets[name]; return t && !t.over ? [[i, ...[...t.parts, ...t.guns].map((p) => (alive(p) ? Math.max(0.1, short(p.health)) : 0))]] : []; }), pulse()];
  function unpack(d) {
    const whole = (n) => Number.isInteger(n) && n >= 0 && n < 1e4;
    if (!guest() || !Array.isArray(d) || d.length !== 6 || !whole(d[0]) || !whole(d[1]) || !(d[2] >= 1 && d[2] < 1e3) || !Array.isArray(d[3]) || d[3].length !== C.order.length || !d[3].every(whole) || !Array.isArray(d[4]) || d[4].length > C.order.length || !Array.isArray(d[5]) || d[5].length !== 3 || !d[5].every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)) return;
    const first = !known; known = true; Object.assign(crew, { best: d[0], strong: d[2] }); if (first) crew.last = d[1];
    C.order.forEach((name, i) => {
      if (d[3][i] === count(name)) return; const t = targets[name];
      if (!first && d[3][i] > count(name) && t && !t.over) { for (const p of t.parts) if (alive(p)) broke(p); if (!t.over) won(t); }
      crew.targets[name] = d[3][i]; if (!first) setUp();
    });
    if (first) setUp();
    follow(d[5]);
    for (const one of d[4]) {
      const t = Array.isArray(one) && targets[C.order[one[0]]], all = t && [...t.parts, ...t.guns]; if (!t || t.over || one.length !== all.length + 1 || !one.every((n) => Number.isFinite(n) && n >= 0 && n < 1e6)) continue;
      all.forEach((p, i) => { const h = one[i + 1]; if (!alive(p)) return; if (h > 0) p.health = Math.min(p.health, h); else if (p.shape === 'gun' || left(t).length > 1) { harmed.delete(p.id); broke(p); } });
    }
  }
  // ---------- What moves in the desert ----------
  // The doors of the silos open one after the other, the trucks drive in circles, and at the end the big missile rises. With friends the host tells the time.
  let pulseTime = 0;
  const base = () => (targets.base && !targets.base.over ? targets.base : null), titan = () => base()?.parts.find((p) => p.shape === 'titan');
  const wide = (p, late = 0) => (pulseTime + p.id % 100 * 3) % SETTINGS.doors.round < SETTINGS.doors.open + late;
  const pulse = () => { const p = titan(); return [short(pulseTime), p && p.rise !== undefined ? 1 : 0, p && p.rise !== undefined ? short(p.rise) : 0]; };
  function follow([time2, has, rise]) { if (Math.abs(time2 - pulseTime) > 0.6) pulseTime = time2; const p = titan(); if (p && has && (p.rise === undefined || Math.abs(p.rise - rise) > 0.6)) { if (p.rise === undefined) begins(p); p.rise = rise; } }
  function begins(p) { p.rise = -SETTINGS.titan.ready; landing.say(TEXT.titan, 6); sound.play('horn', { onScreen: true, loud: 1 }); }
  function status(t) { const p = t === base() && titan(); if (!p || p.rise === undefined) return ''; return p.rise < 0 ? TEXT.launch(Math.ceil(-p.rise)) : TEXT.height(Math.round(SETTINGS.titan.push * p.rise ** 2 / 10) * 10); }
  function alive2(dt) {
    if (!C.finale) return; pulseTime = (pulseTime + dt) % 46800;                                  // 46800 fits both rounds
    const M = SETTINGS.movers; for (const p of targets.movers && !targets.movers.over ? targets.movers.parts : []) {
      if (!alive(p)) continue; const t = pulseTime + p.id % 100 * 4.3, turn = Math.floor(t / M.round), at2 = t % M.round, s = (turn * M.drive + Math.min(at2, M.drive)) * M.speed, a = s / M.r, x = p.home[0] + Math.cos(a) * M.r, z = p.home[1] + Math.sin(a) * M.r, y = land.high(x, z);
      kit.move(p, x, y + SHAPES.launcher.size[1] / 2, z, Math.PI - a, dt); p.group.position.set(x, y, z); p.group.rotation.y = Math.PI - a; p.extra.up.rotation.x = 1.4 * THREE.MathUtils.smoothstep(at2, M.drive + 1, M.drive + 5) * (1 - THREE.MathUtils.smoothstep(at2, M.round - 4, M.round - 0.5));
    }
    const t = base(); if (!t) return;
    for (const p of t.parts) if (p.shape === 'silo' && alive(p)) { const k = p.shown2 = THREE.MathUtils.damp(p.shown2 ?? 0, wide(p) ? 1 : 0, 3, dt), { doors, rocket } = p.extra; doors[0].position.x = -4.5 - 8.6 * k; doors[1].position.x = 4.5 + 8.6 * k; rocket.position.y = -21 + 15 * k; }
    const p = titan(), T = SETTINGS.titan; if (!p || !alive(p)) return;
    if (p.rise === undefined) { p.there = false; p.group.visible = false; if (!guest() && !t.parts.some((one) => one.shape === 'silo' && alive(one))) begins(p); return; }
    const was = p.rise; p.rise += dt; if (was < 0 && p.rise >= 0) { landing.say(TEXT.rises, 5); sound.play('missile', { place: p.position, loud: 2, rate: 0.5 }); }
    const up = p.rise > 0 ? T.push * p.rise ** 2 : -56 * (1 - THREE.MathUtils.smoothstep(p.rise, -T.ready, -T.ready + 5)), y = p.floor + up; p.there = p.rise > -T.ready + 1.5;
    if (up > T.top && !guest()) { landing.say(TEXT.escaped, 5); p.rise = -T.ready - T.again; p.health = p.full; p.there = false; }
    p.group.visible = p.rise > -T.ready; p.group.position.y = y; kit.move(p, p.group.position.x, y + SHAPES.titan.size[1] / 2, p.group.position.z, 0, dt); kit.above(p.group, y); p.extra.fire.visible = p.rise > -2.5; p.extra.fire.scale.setScalar(0.8 + 0.25 * Math.sin(clock * 40));
    if (p.group.visible && (p.puff = (p.puff || 0) - dt) <= 0) { p.puff = p.rise > -2.5 ? 0.06 : 0.4; explosion.blaze(spot.set(p.group.position.x + between(-4, 4), Math.max(y - 6, p.floor + 2), p.group.position.z + between(-4, 4)), p.rise > -2.5 ? 5 : 1.2); }
  }
  // Back on the deck after a crash, or at the start.
  function deck() { const s = fleet.ships[0], S = fleet.SETTINGS; plane.position.set(s.position.x + s.side * S.middle, S.high, s.position.z + s.side * (crewOn ? 20 + 45 * room().place : 60)); landing.park(s.heading, S.high); }

  // ---------- Every frame ----------
  function update(dt) {
    clock += dt; if (lines.length && (lineWait -= dt) <= 0) { landing.say(lines.shift(), 4.8); lineWait = 5; }
    if (!on || state !== 'here') return;
    if (bosses.on) { fought = true; return; } if (fought) { fought = false; calm(true); }
    if (C.finale && round() > kept()) { if (!crowned && (waitLast -= dt) <= 0) crown(); return; }
    if (round() > kept() && !guest() && (crewOn || (!flight.crashed && !landing.grounded)) && (waitLast -= dt) <= 0) { waitLast = 20; bosses.warn(Math.max(4, save.beaten), true); return; }
    for (const t of Object.values(targets)) if (t.chain) { for (const one of t.chain) if ((one.wait -= dt) <= 0) { one.done = true; harm(one.n, SETTINGS.chain.power); } t.chain = t.chain.filter((one) => !one.done); }
    alive2(dt); shoot(dt);
  }
  // The last boss fell (see bosses.js).
  function crown() {
    const first = !hangar.owned(C.plane); hangar.give(C.plane); money.pay(words('won'), SETTINGS.prize[C.prize]); show(first); waitLast = SETTINGS.last; if ((crewOn || C.finale) && round(save) > kept(save)) { save[C.kept]++; bosses.keep(); } if (crewOn) { crowned = true; return; } for (const name of C.order) if (targets[name]) targets[name].over = true; if (on) { setUp(); talk(TEXT.round); }
  }
  const card = document.createElement('div'); card.id = 'medal'; card.hidden = true; card.dir = language.dir; document.body.append(card); let cardAt = 0;
  function show(first) {
    card.innerHTML = '<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M36 0h48l-14 52H50z" fill="#c1272d"/><path d="M52 0h16l-6 52h-4z" fill="#fff"/><circle cx="60" cy="98" r="46" fill="#ffd21a" stroke="#a87400" stroke-width="5"/><path d="M60 66l12 18h-6l11 15h-8l13 17H66v12H54v-12H38l13-17h-8l11-15h-6z" fill="#1f6b3a"/></svg><b></b><em></em><span></span>';
    card.children[1].textContent = words('won'); card.children[2].textContent = words('medal'); card.children[3].textContent = first ? words('plane') : ''; if (C.finale) { const [ribbon, , , star] = card.querySelectorAll('path, circle'); ribbon.setAttribute('fill', '#1d6f8f'); star.setAttribute('fill', '#ff9a1f'); card.querySelectorAll('path')[2].setAttribute('d', 'M60 62l7 17 17-7-7 17 17 9-17 9 7 17-17-7-7 17-7-17-17 7 7-17-17-9 17-9-7-17 17 7z'); card.querySelectorAll('path')[2].setAttribute('fill', '#d8541a'); } card.hidden = false; cardAt = performance.now() + 9000; sound.play('prize', { onScreen: true, loud: 1.4 });
  }

  // ---------- What it looks like ----------
  let smokeAt = 0;
  function draw(dt) {
    if (cardAt && performance.now() > cardAt) { cardAt = 0; card.hidden = true; } if (!on) return; const me = plane.position; let smoked = 0; smokeAt -= dt;
    for (const t of Object.values(targets)) for (const p of [...t.parts, ...t.guns]) {
      if (!p.group.visible) continue; const { turn, aims, ball } = p.extra;
      if (alive(p)) { if (turn && aims) { const a = Math.atan2(-(me.x - p.position.x), -(me.z - p.position.z)) - p.group.rotation.y, d = a - turn.rotation.y; turn.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 2); } else if (turn) turn.rotation.y += dt * 1.1; if (p.extra.beam) p.extra.beam.rotation.x = 0.24 * Math.sin(clock * 1.5 + p.id); if (ball) { const beat = 0.6 + 0.4 * Math.sin(clock * 5 + p.id); if (shut(p)) ball.material.color.setRGB(0.2, 0.6 + beat, 2.5); else ball.material.color.setRGB(1.5 + 4 * beat, 0.3 + beat * 0.8, 0.15); } }
      else if (smokeAt <= 0 && smoked < 5 && p.shape !== 'titan' && p.position.distanceTo(me) < 3800) { smoked++; explosion.blaze(spot.copy(p.position).setY(p.position.y + between(-2, 6)), p.shape === 'gun' ? 0.8 : ['tank', 'ship', 'dump', 'silo', 'rig'].includes(p.shape) ? 3.4 : 2); }
    }
    if (smokeAt <= 0) smokeAt = 0.24;
  }
  const panel = document.createElement('div'); panel.id = 'targets'; panel.hidden = true; panel.dir = language.dir; document.body.append(panel); let written = '';
  function list() {
    const rows = C.order.map((name) => { const t = targets[name], done = down(name), can = open(name); return [name, done ? '✓' : !can ? (name === C.last ? `${C.six.filter((name) => down(name)).length}/6` : TEXT.wave(wave[name] * PLAN.every)) : t ? status(t) || `${t.parts.length - left(t).length}/${t.parts.length}` : '', done ? 'done' : can ? 'open' : 'shut']; }).concat([[parts.refuel.row[0], parts.refuel.row[1], `${parts.refuel.row[2]} call`], ...(C.commandos ? [parts.ops().row] : [])]), key = JSON.stringify(rows); if (key === written) return; written = key;
    panel.replaceChildren(Object.assign(document.createElement('b'), { textContent: TEXT.list }), ...rows.map(([name, words, cls]) => { const row = document.createElement('p'), a = document.createElement('span'), b = document.createElement('em'); row.className = cls; a.textContent = TEXT.names[name] || name; b.textContent = words; row.append(a, b); return row; }));
  }
  const big = Array.from({ length: 7 }, (_, i) => kit.sign('gold', i === 0)), small = Array.from({ length: 6 }, () => kit.sign('bossy'));
  function mark(camera, hidden) {
    const showing = on && state === 'here' && !bosses.on; if (panel.hidden === showing) panel.hidden = !showing; if (showing) list();
    const all = showing && !hidden ? active().map((t) => [t, t.middle.distanceTo(plane.position)]).sort((a, b) => a[1] - b[1]) : []; let n = 0, k = 0;
    all.forEach(([t, far], i) => {
      const near = t.parts.some((p) => alive(p) && p.position.distanceTo(plane.position) < 2600);
      if (t.name === 'factory' && !land.tube(plane.position.x, plane.position.y, plane.position.z, 0)) { const a = land.outOf(0, 560, 24), b = land.outOf(0, -560, 24); big[n++].show(camera, a.distanceTo(plane.position) < b.distanceTo(plane.position) ? a : b, near ? TEXT.tunnel : TEXT.names.factory); return; }
      if (near && i === 0) { const parts = t.parts.filter((p) => alive(p) && !shut(p)).sort((a, b) => a.position.distanceTo(plane.position) - b.position.distanceTo(plane.position)); parts.slice(0, small.length).forEach((p, j) => small[k++].show(camera, spot.copy(p.position).setY(p.position.y + p.box.up + 4), j < 2 ? TEXT.one[p.shape] : '')); if (parts.length) big[n++].show(camera, at.copy(parts[0].position).setY(parts[0].position.y + parts[0].box.up + 26), far > 1500 ? TEXT.names[t.name] : ''); return; }
      const goal = left(t).sort((a, b) => a.position.distanceTo(plane.position) - b.position.distanceTo(plane.position))[0]; if (goal) big[n++].show(camera, spot.copy(['radar', 'missiles', 'eyes', 'nests', 'movers'].includes(t.name) || goal.shape === 'titan' ? goal.position : t.middle).setY(goal.position.y + 40), TEXT.names[t.name]);
      if (i === 0 && far < 4200 && t.hinted !== true && !landing.grounded && !parts.ops().op.phase) { t.hinted = true; talk(TEXT.how[t.name]); }
    });
    for (; n < big.length; n++) big[n].hide(); for (; k < small.length; k++) small[k].hide();
  }
  // In Tel Aviv too: what fell here helps there.
  const fell = (name) => alone() && count(name) > 0;
  const api = {
    SETTINGS, TEXT, LANDS, choose, can, allow: allowed, get ORDER() { return C.order; }, get country() { return land.country; }, begin, leave, pack, unpack, targets, go, skip, voyage, update, draw, mark, deck, crown, harm, make, setUp, open, down, show,
    struck(id, amount, who) { for (const t of active()) for (const p of [...t.parts, ...t.guns]) if (p.id === id && alive(p) && !shut(p)) hurt(p, amount, who); }, claims: () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100])),
    get crowned() { return crowned; }, get fallen() { return C.six.filter((name) => down(name)).length; }, get idle() { return on && !parts.ops().busy && state === 'here' && !bosses.on && !lines.length && round() <= kept() && !active().length; },
    solids: () => active().flatMap((t) => [...t.parts, ...t.guns].filter((p) => alive(p) && !(p.shape === 'titan' && !p.there))), get list() { return active(); },
    get dots() { return active().map((t) => ({ position: t.middle, name: TEXT.names[t.name] })); },
    get on() { return on; }, get ending() { return on && round() > kept(); }, get busy() { return state === 'dark' || state === 'clip'; }, get state() { return state; }, get allowed() { return allowed(); }, get alone() { return alone(); },
    // For threat.js, reds.js and armada.js.
    get most() { return on ? SETTINGS.hunters[count(C.air) ? 1 : 0] : fell('airfield') ? 'less' : null; }, get slower() { return (on ? count(C.eyes) : fell('radar')) ? SETTINGS.slow[1] : 1; }, get blind() { return on && count(C.eyes) ? SETTINGS.blind : null; }, get fewer() { return fell('port'); }, get thirsty() { return fell('fuel') || fell('wells'); }
  };
  Object.defineProperty(api, 'targets', { get: () => active().flatMap((t) => [...t.parts, ...t.guns].filter((p) => alive(p) && !shut(p))) }); api.all = targets;
  return api;
};
