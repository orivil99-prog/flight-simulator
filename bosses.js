// The bosses: after every five waves a very big enemy comes, and nobody else is there while it fights.
// The browser of the host flies it (with friends); everybody sees the attacks on his own plane and checks only that plane.
// The progress is kept here too: which wave I reached, how many bosses fell, and what is open in the enemy land.
window.createBosses = function createBosses(parts) {
  'use strict';
  const { kit, reds, threat, missions, armada, drones, missiles, explosion, sound, money, landing, plane, flight, fly, hangar, city, room, mates, guard, scene } = parts;
  const { clamp, damp } = THREE.MathUtils, { vector, between, box, tube, pole, flat, fin, mirror } = kit;

  // ---------- The whole plan and all the numbers ----------
  const PLAN = {
    every: 5,                                        // a boss after every so many waves
    order: ['hawk', 'fortress', 'ghost', 'mother'],  // waves 5, 10, 15, 20, and then again, stronger
    land: 2,                                         // the enemy land opens after so many bosses (2 = wave 10)
    desert: 3,                                       // the second land, the desert (3 = wave 15)
    dunes: { 3: ['eyes', 'strip', 'wells'], 4: ['movers', 'nests', 'depot'] },             // and its targets
    opens: { 2: ['radar', 'airfield'], 3: ['port', 'fuel'], 4: ['missiles', 'factory'] },   // targets that every boss opens there (see enemy.js)
    prize: [2000, 1000], warn: 15, back: 0.25,       // dollars: the first boss, and more for each next one; seconds; how much of its life comes back when I crash
    again: { life: 0.5, wait: 0.88, pair: 2 },       // each time that they return: more life, shorter pauses; from this round every second boss brings the hawk along
    friends: 0.6, most: 0.2, hard: 1.25              // more life for every friend; the most that one fleet missile takes; life in the hard game
  };
  // life: for the parts. wait: seconds between strong attacks, in the three stages. strong: which ones, in each stage. burst: seconds between simple bursts.
  const BOSSES = {
    hawk: { life: 560, wait: [7, 5.5, 4.2], strong: [['salvo'], ['salvo', 'charge'], ['charge', 'zones', 'salvo']], burst: [3, 2.4, 1.8], shots: 7, flares: [9, 8, 7], quick: 1.12, range: 900 },
    fortress: { life: 46, engine: 58, wait: [10, 7.5, 6], strong: [['zones'], ['zones', 'salvo'], ['beam', 'zones', 'salvo']], burst: [2.6, 2.4, 1.8], shots: 4, range: 850 },
    ghost: { life: 600, wait: [6, 5, 4], strong: [['salvo'], ['beam', 'salvo'], ['beam', 'zones', 'salvo']], burst: [2.6, 2.2, 1.7], shots: 6, seen: 10, hidden: 6, quick: 1, range: 950 },
    mother: { life: 60, core: 340, wait: [8, 6.5, 5], strong: [['zones', 'salvo'], ['wave', 'zones', 'beam'], ['wave', 'beam', 'salvo', 'zones']], burst: [2.4, 2.2, 1.7], shots: 4, range: 1300 }
  };
  const HURT = { zone: 18, beam: 30, wave: 20, bump: 25 }, ATTACKS = ['salvo', 'charge', 'zones', 'beam', 'wave'], WARN = { salvo: 0.9, charge: 1.3, zones: 1.9, beam: 1.3, wave: 1.2 }, LAST = { salvo: 1.6, charge: 3.4, zones: 3.4, beam: 3.2, wave: 9 };
  const TEXT = {
    names: { hawk: tr`הנץ האדום`, fortress: tr`מבצר מעופף`, ghost: tr`הרוח`, mother: tr`ספינת האם המעופפת`, last: tr`המפקד העליון` }, two: (a, b) => tr`${a} וגם ${b}`,
    soon: (name, n) => tr`אזהרה! ${name} מגיע בעוד ${n}`, ready: tr`כל שאר האויבים נסוגו. זה הזמן להתחמש`, unarmed: tr`במטוס הזה אין נשק. אפשר לנחות ולהחליף מטוס`, stage: (n) => tr`שלב ${n} מתוך 3`,
    how: { hawk: tr`הוא מפזר נורים נגד טילים. המקלע תמיד פוגע`, fortress: tr`קודם שישה צריחים, ואז ארבעת המנועים`, ghost: tr`כשהוא נעלם מחפשים את השובל. טיל ננעל רק כשרואים אותו`, mother: tr`קודם ארבעה מחוללי מגן, ואז טסים פנימה אל הליבה` },
    engines: tr`הצריחים הושמדו! עכשיו המנועים`, open: tr`המגן נפל! לטוס פנימה דרך הפתח ולפגוע בליבה`, gone: tr`הוא נעלם! מחפשים את השובל`, seen: tr`הנה הוא!`,
    warn: { salvo: tr`טילים!`, charge: tr`הוא מסתער! לזוז הצידה`, zones: tr`אזורים אדומים: לצאת מהם!`, beam: tr`קרן! לפנות חזק`, wave: tr`גל הדף! לעלות או לרדת` },
    down: (name) => tr`${name} הושמד!`, by: tr`הבוס הפיל אותך`, healed: tr`הבוס תיקן את עצמו קצת`, desert: tr`ארץ המדבר נפתחה! Esc ואז "לתקוף את בסיס הטילים במדבר"`, five: tr`עוד 5 גלים, ותוכל לתקוף את ארץ האויב!`, land: tr`ארץ האויב נפתחה! Esc ואז "לתקוף את ארץ האויב"`, more: tr`נפתחו עוד יעדים בארץ האויב`, color: tr`צבע חדש למטוס! בוחרים אותו ב־Esc`,
    turret: tr`צריח`, engine: tr`מנוע`, core: tr`הליבה`, shield: tr`מחולל מגן`, door: tr`הפתח`, crash: tr`התנגשת בבוס`,
    paints: [tr`רגיל`, tr`אדום נץ`, tr`זהב`, tr`סגול רוח`, tr`כחול לילה`, tr`ברונזה של אלופים`], paint: (name) => tr`צבע המטוס: ${name}`, resume: (n) => tr`הגלים: ממשיכים מגל ${n}`, first: tr`להתחיל שוב מגל 1`, sure: tr`בטוח? ללחוץ שוב`
  };
  const FIRST = 4000000, UP = vector(0, 1, 0), AHEAD = vector(0, 0, -1), ZERO = vector();

  // ---------- The progress, kept in the browser ----------
  const PLACE = 'flight-simulator-progress', save = { wave: 0, beaten: 0, best: 0, together: 0, paints: 0, paint: 0, targets: {}, last: 0, lastd: 0 };                 // last, lastd: how many times the first and the second enemy land fell
  try {
    const d = JSON.parse(localStorage.getItem(PLACE)), good = (n, most) => (Number.isInteger(n) && n >= 0 && n <= most ? n : 0);
    if (d) { for (const key of ['wave', 'beaten', 'best', 'together', 'last', 'lastd']) save[key] = good(d[key], 9999); save.paints = good(d.paints, 63); save.paint = good(d.paint, 5); if (d.targets && typeof d.targets === 'object') for (const [k, n] of Object.entries(d.targets).slice(0, 20)) if (/^[a-z]{3,12}$/.test(k)) save.targets[k] = good(n, 999); }
  } catch { /* nothing saved */ }
  const keep = () => { try { localStorage.setItem(PLACE, JSON.stringify(save)); } catch { /* play without saving */ } };
  const team = () => !!guard() && guard().on, together = () => !!room() && room().flying, chief = () => !team() || guard().host;

  // ---------- How they look ----------
  const glow = (color) => new THREE.MeshBasicMaterial({ color, fog: false });
  const HOT = new THREE.Color(5, 1.1, 0.25), DEAD = new THREE.Color(0.03, 0.03, 0.03);
  const TINTS = [[0xa8161b, 0xe8b12a, 0x2a1416], [0x4d5647, 0xc79a2e, 0x262a24], [0x2b2536, 0x8a5cff, 0x15121c], [0x4a515c, 0xd23b2a, 0x20242b]], AGAIN = [[0x15161a, 0xff7a1c, 0x2c2320], [0x233a5e, 0x42d7ff, 0x131c2a], [0x4a0f22, 0xff4a7a, 0x220812], [0x5a4a22, 0xffd21a, 0x2a2210]];
  const STATS = { hawk: { long: 54, wide: 46, tall: 15 }, fortress: { long: 88, wide: 140, tall: 26 }, ghost: { long: 40, wide: 74, tall: 11 }, mother: { long: 344, wide: 344, tall: 110 } };
  // spots: the weak places [name, x, y, z, box size, life].
  const MODELS = {
    hawk: ([body, mark, dark]) => {
      const wing = [[2.2, -6], [21, 9], [22, 15], [16, 14], [2.4, 12]], front = [[1.6, -15], [8, -9], [8.4, -6.6], [1.8, -8]];
      return { solid: [[new THREE.CapsuleGeometry(3.1, 32, 8, 20).rotateX(Math.PI / 2).scale(1, 0.85, 1), body, 0.35, 0.45], [new THREE.ConeGeometry(2.7, 13, 20).rotateX(-Math.PI / 2).translate(0, -0.2, -24), mark, 0.4], [new THREE.SphereGeometry(1.7, 18, 12).scale(1, 0.75, 3).translate(0, 2.3, -10), 0x0b1016, 0.05, 0.7],
        [flat(wing, 0.9), body, 0.35, 0.4], [flat(mirror(wing), 0.9), body, 0.35, 0.4], [flat([[14, 5.2], [21.2, 11], [21.6, 13.4], [14, 9.6]], 1), mark, 0.4], [flat(mirror([[14, 5.2], [21.2, 11], [21.6, 13.4], [14, 9.6]]), 1), mark, 0.4], [flat(front, 0.6, 0.8), dark, 0.4], [flat(mirror(front), 0.6, 0.8), dark, 0.4],
        ...[-1, 1].flatMap((s) => [[fin([[7, 2], [15, 11], [20, 11], [18, 2]], 0.7).rotateZ(-s * 0.3).translate(s * 4.2, 0, 0), body, 0.35, 0.4], [fin([[13.5, 8.4], [15.4, 10.8], [20, 10.8], [19.4, 8.4]], 0.9).rotateZ(-s * 0.3).translate(s * 4.2, 0, 0), mark, 0.4], [box(3.4, 3.6, 17, s * 4.6, -0.6, 4), dark, 0.4, 0.4], [tube(1.9, 2.2, 5, s * 3.4, 0, 18), 0x14151a, 0.35, 0.7], [tube(0.5, 0.6, 9, s * 9, -1.3, 1), 0xd8d8d8, 0.4], [tube(0.5, 0.6, 9, s * 13, -1.1, 4), 0xd8d8d8, 0.4]])],
        hot: [[-3.4, 0, 21, 2], [3.4, 0, 21, 2]], guns: [[-4.6, 0, -12], [4.6, 0, -12]], spots: [['body', 0, 0, 0, [44, 15, 52], 1]] };
    },
    fortress: ([body, mark, dark]) => {
      const wing = [[5, -12], [66, 8], [68, 16], [40, 13], [5, 14]], tail = [[2, 32], [22, 40], [22, 46], [2, 43]], solid = [[new THREE.CapsuleGeometry(6, 70, 10, 24).rotateX(Math.PI / 2), body, 0.5, 0.35], [new THREE.SphereGeometry(5.6, 20, 14).scale(1, 0.85, 1.4).translate(0, 1.2, -34), 0x10181f, 0.06, 0.7], [box(8, 4, 26, 0, 6.6, -12), body, 0.5, 0.3], [box(8.4, 1, 26.4, 0, 6.4, -12), mark, 0.5],
        [flat(wing, 2.2, -1), body, 0.5, 0.35], [flat(mirror(wing), 2.2, -1), body, 0.5, 0.35], [flat([[56, 5], [66.6, 8.4], [68, 15.8], [56, 14.8]], 2.4, -1), mark, 0.5], [flat(mirror([[56, 5], [66.6, 8.4], [68, 15.8], [56, 14.8]]), 2.4, -1), mark, 0.5], [flat(tail, 1.2, 9), body, 0.5], [flat(mirror(tail), 1.2, 9), body, 0.5],
        ...[-1, 1].map((s) => [fin([[30, 4], [38, 23], [46, 23], [46, 4]], 1.4, s * 14), body, 0.5]), ...[-1, 1].map((s) => [fin([[36.4, 19], [38, 22.8], [46, 22.8], [46, 19]], 1.7, s * 14), mark, 0.5])], spots = [], hot = [];
      for (const s of [-1, 1]) for (const [x, z] of [[22, -3], [42, 4]]) { solid.push([tube(4, 3.4, 20, s * x, -4.5, z), dark, 0.4, 0.5], [tube(4.3, 4.3, 2, s * x, -4.5, z - 10), mark, 0.4]); hot.push([s * x, -4.5, z + 10.4, 3]); }
      for (const [x, y, z] of [[0, 9.6, -22], [0, 9.6, 2], [0, -7, -20], [0, -7, 16], [-32, 2, 2], [32, 2, 2]]) spots.push(['turret', x, y, z, [13, 13, 13], 0]);
      for (const [x, y, z] of hot) spots.push(['engine', x, y, z - 10, [13, 13, 26], 1]);
      return { solid, hot, guns: null, spots };
    },
    ghost: ([body, mark, dark]) => {
      const wing = [[0, -18], [36, 12], [34, 17], [22, 11], [12, 19], [0, 13]];
      return { solid: [[flat(wing, 1.6), body, 0.6, 0.2], [flat(mirror(wing), 1.6), body, 0.6, 0.2], [new THREE.SphereGeometry(7, 24, 14).scale(1, 0.48, 1.9).translate(0, 1.2, -2), dark, 0.5, 0.2], [new THREE.SphereGeometry(3, 18, 12).scale(1, 0.5, 1.8).translate(0, 3.6, -9), 0x06080c, 0.05, 0.6], [flat([[29, 6.2], [36, 12], [34, 17], [28, 13.6]], 1.9), mark, 0.5], [flat(mirror([[29, 6.2], [36, 12], [34, 17], [28, 13.6]]), 1.9), mark, 0.5]], hot: [[-5, 0.6, 15, 1.6], [5, 0.6, 15, 1.6]], guns: [[-9, -1, -10], [9, -1, -10]], spots: [['body', 0, 0, 0, [70, 11, 38], 1]] };
    },
    mother: ([body, mark, dark]) => {
      const half = (r, s, gap) => { const a = Math.acos(gap / r), shape = new THREE.Shape(); shape.moveTo(gap, -Math.sin(a) * r); shape.absarc(0, 0, r, -a, a, false); shape.closePath(); const g = new THREE.ExtrudeGeometry(shape, { depth: 56, bevelEnabled: false, curveSegments: 40 }).rotateX(Math.PI / 2).translate(0, 28, 0); return s < 0 ? g.rotateY(Math.PI) : g; };
      const solid = [[half(172, 1, 38), body, 0.55, 0.4], [half(172, -1, 38), body, 0.55, 0.4], [new THREE.CylinderGeometry(120, 172, 18, 56).translate(0, 37, 0), dark, 0.5, 0.4], [new THREE.CylinderGeometry(172, 118, 17, 56).translate(0, -36.5, 0), dark, 0.5, 0.4], [new THREE.SphereGeometry(62, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1).translate(0, 45, 0), body, 0.4, 0.5], [new THREE.TorusGeometry(172, 2.6, 8, 72).rotateX(Math.PI / 2).translate(0, 19, 0), mark, 0.4], [pole(1, 3, 30, 0, 66, 0), dark, 0.4]], hot = [], spots = [];
      for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * Math.PI * 2; if (Math.abs(Math.sin(a) * 172) < 50) continue; solid.push([box(16, 7, 3, 0, -4, 0).rotateY(a).translate(Math.sin(a) * 172, 0, Math.cos(a) * 172), i % 2 ? 0x8fd8ff : 0x10151c, 0.1, 0.5]); }
      for (const z of [-1, 1]) for (const s of [-1, 1]) solid.push([box(5, 62, 7, s * 40.5, 0, z * 166), mark, 0.4]); for (const z of [-1, 1]) solid.push([box(86, 5, 7, 0, 30.5, z * 166), mark, 0.4], [box(86, 5, 7, 0, -30.5, z * 166), mark, 0.4]);
      for (let z = -140; z <= 140; z += 35) if (z) for (const s of [-1, 1]) solid.push([box(1.5, 50, 4, s * 37.4, 0, z), 0x5ad0ff, 0.2]);
      for (const [x, z] of [[92, 92], [-92, 92], [92, -92], [-92, -92]]) { solid.push([pole(5, 9, 14, x, 44, z), dark, 0.4]); spots.push(['shield', x, 66, z, [24, 26, 24], 0]); }
      spots.push(['core', 0, 21, 0, [24, 19, 24], 1]); return { solid, hot, guns: null, spots };
    }
  };
  // The hull of the mother ship: solid all around, with a tunnel from one side to the other. x, y, z: from its middle.
  function hull(x, y, z, m, shut) {
    const r = Math.hypot(x, z), dome = y > 45 ? 62 * Math.sqrt(Math.max(0, 1 - ((y - 45) / 26) ** 2)) : 0;
    if (y > 45 + m || y < -45 - m) return r < dome + m && y > 0;
    const edge = Math.abs(y) <= 28 ? 172 : 172 - (Math.abs(y) - 28) * 3; if (r > edge + m) return false;
    const inside = Math.abs(x) < 38 - m && Math.abs(y) < 28 - m; return !inside || (shut && Math.abs(z) > 150);
  }

  // ---------- One boss ----------
  let bosses = [], state = 'none', left = 0, clock = 0, wave = 0, tier = 0, kind = '', number = 0, last = false, shake = 0, harmed = new Map(), spoken = '', deathAt = 0, crashed = false, fallen = new Set();
  const spot = vector(), other = vector(), push = vector(), wish = vector(), quat = new THREE.Quaternion(), turner = new THREE.Quaternion(), local = vector(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const store = {};
  function build(type, look) {
    const key = type + look; if (store[key]) return store[key];
    const M = MODELS[type]((look ? AGAIN : TINTS)[PLAN.order.indexOf(type)]), group = new THREE.Group(), body = kit.mesh(M.solid, group), flames = [], lights = [];
    for (const [x, y, z, r] of M.hot) { const one = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10).scale(1, 1, 2.2), glow(HOT.clone())); one.position.set(x, y, z); group.add(one); flames.push(one); }
    for (const [name, x, y, z, size] of M.spots) {
      let one = null;
      if (name === 'turret') { one = new THREE.Group(); const s = y < 0 ? -1 : 1; kit.mesh([[new THREE.SphereGeometry(4.2, 18, 12), 0x23272c, 0.4, 0.4], [tube(0.5, 0.7, 9, -1.2, s * 0.8, -6), 0x111317, 0.3, 0.7], [tube(0.5, 0.7, 9, 1.2, s * 0.8, -6), 0x111317, 0.3, 0.7]], one); const eye = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8), glow(HOT.clone())); eye.position.set(0, s * 3.2, 0); one.add(eye); one.eye = eye; }
      else if (name === 'shield' || name === 'core') { one = new THREE.Group(); const ball = new THREE.Mesh(name === 'core' ? new THREE.IcosahedronGeometry(9, 2) : new THREE.OctahedronGeometry(8, 1), glow(HOT.clone())); one.add(ball); one.eye = ball; kit.mesh([[new THREE.TorusGeometry(name === 'core' ? 11.5 : 10.5, 0.8, 8, 28), 0x23272c, 0.3, 0.6], [new THREE.TorusGeometry(name === 'core' ? 11.5 : 10.5, 0.8, 8, 28).rotateX(Math.PI / 2), 0x23272c, 0.3, 0.6]], one); }
      if (one) { one.position.set(x, y, z); group.add(one); } lights.push(one);
    }
    let doors = null, shield = null, haze = null;
    if (type === 'mother') { doors = new THREE.Mesh(new THREE.BoxGeometry(76, 56, 308), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.15), transparent: true, opacity: 0.42, depthWrite: false })); group.add(doors); }
    // The ghost when it hides: only its edge shimmers.
    if (type === 'ghost') { haze = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, power: { value: 1 } }, vertexShader: 'varying vec3 n; varying vec3 p; uniform float time; void main() { p = position; n = normalize(normalMatrix * normal); vec3 q = position + normal * 0.5 * sin(position.x * 1.7 + position.z * 1.3 + time * 9.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0); }', fragmentShader: 'varying vec3 n; varying vec3 p; uniform float time; uniform float power; void main() { float e = pow(1.0 - abs(n.z), 2.0); float w = 0.5 + 0.5 * sin(p.x * 1.2 + p.z * 2.1 + time * 7.0); gl_FragColor = vec4(vec3(0.75, 0.8, 1.0), (0.05 + 0.22 * e + 0.1 * w * w) * power); }' }); }
    group.visible = false; group.rotation.order = 'YXZ'; scene.add(group);
    return (store[key] = { group, body, flames, lights, doors, haze, M });
  }
  function add(type, slot, scale) {
    const B = BOSSES[type], look = build(type, tier > 0 || last ? 1 : 0), base = FIRST + number * 200 + slot * 100;
    const b = { type, slot, B, look, position: vector(), before: vector(), velocity: vector(), way: vector(0, 0, -1), heading: 0, pitch: 0, roll: 0, quick: 60, parts: [], stage: 1, burst: 3, strong: 7, turn: 0, mode: 'attack', time: 0, seen: 1, hiding: 0, cloak: false, attack: null, flare: 4, dead: 0, target: null, was: 0 };
    b.body = kit.part(base + 99, api, { boss: b, spot: 'hull', health: 1, box: { wide: STATS[type].wide, long: STATS[type].long, tall: STATS[type].tall } });
    if (type === 'mother' || type === 'fortress') b.body.through = (from, to, margin) => throughHull(b, from, to, margin);
    look.M.spots.forEach(([name, x, y, z, size, late], i) => {
      const life = Math.round((name === 'engine' ? B.engine : name === 'core' ? B.core : B.life) * scale), p = kit.part(base + i, api, { boss: b, spot: name, late, health: life, at: vector(x, y, z), box: { wide: size[0], tall: size[1], long: size[2] }, wait: i * 0.4 });
      b.parts.push(p);
    });
    b.life = b.parts.reduce((sum, p) => sum + p.full, 0); b.position.set(-2600, type === 'mother' ? 380 : 420, 900 + slot * 500); b.heading = -Math.PI / 2; b.way.set(1, 0, 0); if (type === 'mother') { b.heading = 0; b.position.set(-3300, 380, 700); }
    look.group.visible = true; look.body.material = kit.steel; for (const one of look.lights) if (one) one.visible = true; if (look.doors) look.doors.visible = true; for (const f of look.flames) f.visible = true;
    bosses.push(b); place(b, 0); return b;
  }
  // The flying fortress: its body and its wings.
  const bomber = (x, y, z, m) => (Math.abs(x) < 6 + m && Math.abs(y) < 6.5 + m && Math.abs(z) < 45 + m) || (Math.abs(y + 1) < 1.8 + m && Math.abs(x) < 67 && z > -13 + Math.abs(x) * 0.3 - m && z < 15 + m);
  const seg = vector(), rel = vector();
  function throughHull(b, from, to, margin) {
    const a = rel.copy(from).sub(b.position), d = seg.copy(to).sub(from), long = d.length(), mother = b.type === 'mother'; if (a.length() - long > (mother ? 200 : 90) + margin) return null;
    const steps = Math.max(1, Math.ceil(long / (mother ? 5 : 2.5))), shut = guarded(b), m = Math.min(margin, 4), cos = Math.cos(b.heading), sin = Math.sin(b.heading);
    for (let i = 0; i <= steps; i++) { const t = i / steps, x = a.x + d.x * t, y = a.y + d.y * t, z = a.z + d.z * t; if (mother ? hull(x, y, z, m, shut) : bomber(x * cos - z * sin, y, x * sin + z * cos, m)) return t; }
    return null;
  }
  const alive = (p) => p.health > 0, life = (b) => b.parts.reduce((sum, p) => sum + Math.max(0, p.health), 0);
  const guarded = (b) => b.parts.some((p) => !p.late && alive(p));   // the later parts are still protected
  const open = (p) => alive(p) && !p.boss.dead && !(p.late && guarded(p.boss));
  function place(b, dt) {
    quat.setFromEuler(euler.set(b.pitch, b.heading, b.roll)); const g = b.look.group; g.position.copy(b.position); g.quaternion.copy(quat); kit.above(g, b.position.y);
    kit.move(b.body, b.position.x, b.position.y, b.position.z, b.heading, dt);
    for (const p of b.parts) { spot.copy(p.at).applyQuaternion(quat).add(b.position); kit.move(p, spot.x, spot.y, spot.z, b.heading, dt); }
  }

  // ---------- Being hit ----------
  let chipAt = 0;
  function harm(p, amount, summed = false) {
    const b = p.boss; if (state !== 'fight' || !b || b.dead) return;
    if (p.hit && clock > chipAt) { chipAt = clock + 0.05; explosion.chip(p.hit, push.set(0, 3, 0), true); }
    if (p.spot === 'hull') { if (b.type === 'mother' || b.type === 'fortress') return; p = b.parts[0]; }
    if (!open(p)) return;
    if (amount >= 180 && !summed) amount = b.life * PLAN.most / 8;                // a head of the fleet missile: eight of them together take a fifth
    p.health -= amount; p.flash = 0.12;
    if (!chief()) { harmed.set(p.id, (harmed.get(p.id) || 0) + amount); p.health = Math.max(p.health, 0.5); return; }
    if (p.health <= 0) broke(p);
  }
  function struck(id, amount) { for (const b of bosses) for (const p of b.parts) if (p.id === id) harm(p, amount, true); }
  function broke(p) {
    const b = p.boss; if (p.broken) return; p.broken = true; p.health = 0;
    explosion.burst(p.position, push.copy(b.velocity), true); kit.boom(0.15, kit.around(p.position, 6), true); kit.boom(0.4, kit.around(p.position, 9), 'rocket');
    const n = b.parts.indexOf(p), one = b.look.lights[n]; if (one && p.spot !== 'turret') one.visible = false; else if (one) one.eye.material.color.copy(DEAD);
    if (p.spot === 'engine') b.look.flames[n - 6].visible = false;
    if (!guarded(b) && !p.late) { landing.say(b.type === 'mother' ? TEXT.open : TEXT.engines, 6); sound.play('horn', { onScreen: true, loud: 0.7 }); if (b.look.doors) b.look.doors.visible = false; }
    if (!b.parts.some(alive)) die(b);
  }
  function die(b) {
    if (b.dead) return; b.dead = 0.001; b.attack = null; clearSigns(b); b.look.body.material = kit.burnt; const { wide, long } = STATS[b.type], n = b.type === 'mother' ? 34 : 20, time = b.type === 'mother' ? 6.5 : 4.5;
    for (let i = 0; i < n; i++) (b.booms ||= []).push({ at: time * (i / n) ** 0.8, x: between(-wide, wide) * 0.4, y: between(-8, 12), z: between(-long, long) * 0.4, big: i % 3 > 0 });
    b.end = time;
  }
  function dying(b, dt) {
    b.dead += dt; b.velocity.multiplyScalar(Math.exp(-0.15 * dt)); b.velocity.y -= (b.type === 'mother' ? 6 : 14) * dt; b.position.addScaledVector(b.velocity, dt); b.position.y = Math.max(b.position.y, 25); b.roll += dt * (b.type === 'mother' ? 0.03 : 0.22); b.pitch -= dt * 0.05; place(b, dt);
    for (const one of b.booms) if (!one.done && b.dead > one.at) { one.done = true; explosion.burst(spot.set(one.x, one.y, one.z).applyQuaternion(quat).add(b.position), push.copy(b.velocity).multiplyScalar(0.5), one.big); if (Math.random() < 0.6) explosion.blaze(spot, 4); }
    if (b.dead > b.end && !b.gone) { b.gone = true; b.look.group.visible = false; const r = b.type === 'mother' ? 90 : 35; for (let i = 0; i < (b.type === 'mother' ? 16 : 9); i++) kit.boom(i * 0.05, kit.around(b.position, r, r * 0.4), true); sound.play('crash', { place: b.position, loud: 2 }); parts.speed.jolt(0.8); }
  }

  // ---------- How they fly ----------
  // Whom they fight now: with friends it changes from time to time.
  function victim(b) {
    const me = { position: plane.position, velocity: threat.self.velocity, ok: !flight.crashed && !threat.safe }, list = [me];
    if (team()) for (const m of mates().list) if (!m.crashed && !m.lost && m.position) list.push({ position: m.position, velocity: m.velocity || ZERO, ok: true });
    const good = list.filter((one) => one.ok); return good.length ? good[Math.floor(clock / 14 + b.slot) % good.length] : null;
  }
  function steer(b, goal, quick, turning, dt) {
    wish.subVectors(goal, b.position); if (wish.lengthSq() < 1) wish.copy(b.way); wish.normalize(); const angle = b.way.angleTo(wish), most = turning * dt; let bend = 0;
    if (angle > 1e-4) { bend = b.way.x * wish.z - b.way.z * wish.x; local.crossVectors(b.way, wish); if (local.lengthSq() < 1e-8) local.copy(UP); b.way.applyAxisAngle(local.normalize(), Math.min(angle, most)).normalize(); }
    b.way.y = clamp(b.way.y, -0.5, 0.5); b.way.normalize(); b.quick = damp(b.quick, quick, 1.5, dt); b.velocity.copy(b.way).multiplyScalar(b.quick); b.position.addScaledVector(b.velocity, dt);
    const low = b.position.x > -350 ? 430 : 110; if (b.position.y < low) b.position.y += Math.min(60 * dt, low - b.position.y); b.position.y = Math.min(b.position.y, 1500);
    b.heading = Math.atan2(-b.way.x, -b.way.z); b.pitch = Math.asin(clamp(b.way.y, -1, 1)); b.roll = damp(b.roll, clamp(-bend * 2.4, -1.1, 1.1), 3, dt);
  }
  const speedOf = (who) => clamp(Math.max(who ? who.velocity.length() : 0, fly.heli ? 25 : 60), 40, 190);
  function hunt(b, dt) {
    const who = victim(b), S = b.B; b.time += dt;
    if (!who) { steer(b, spot.set(-1500 + 500 * Math.sin(clock * 0.1 + b.slot * 3), 420, plane.position.z * 0.5 + 700 * Math.cos(clock * 0.1 + b.slot * 3)), 75, 0.6, dt); return; }
    const far = b.position.distanceTo(who.position), go = speedOf(who) * S.quick;
    if (b.attack && b.attack.kind === 'charge') { const t = b.attack.time; if (t < WARN.charge) steer(b, who.position, go * 0.5, 1.6, dt); else steer(b, spot.copy(b.position).addScaledVector(b.way, 500), 230, 0, dt); b.mode = 'away'; b.time = 0; return; }
    if (b.mode === 'attack') {
      spot.copy(who.position).addScaledVector(who.velocity, clamp(far / 260, 0, 2)); spot.y += 24; steer(b, spot, far > 900 ? go + 70 : go, 1.15, dt);
      if (far < 170 || b.time > 16) { b.mode = 'away'; b.time = 0; b.side = Math.random() < 0.5 ? -1 : 1; }
    } else if (b.mode === 'away') {                                      // past me, and then in front of me: my turn to shoot
      other.copy(who.velocity); if (other.lengthSq() < 9) other.copy(b.way); other.normalize(); spot.copy(who.position).addScaledVector(other, 340).addScaledVector(local.crossVectors(other, UP).normalize(), Math.sin(clock * 0.8) * 90 + 40 * (b.side || 1)); spot.y += 30 * Math.sin(clock * 0.6);
      const ahead = local.subVectors(b.position, who.position).dot(other); steer(b, spot, ahead > 260 ? go * 0.8 : go + 55, 1.35, dt); if (b.time > 11) { b.mode = 'attack'; b.time = 0; }
    }
  }
  function cloak(b, dt) {
    const S = b.B; b.hiding += dt;
    if (!b.cloak && b.hiding > S.seen && !b.attack) { b.cloak = true; b.hiding = 0; }
    else if (b.cloak && b.hiding > S.hidden) { b.cloak = false; b.hiding = 0; b.mode = 'attack'; b.time = 0; b.strong = Math.min(b.strong, 1.5); }
    else if (b.cloak && b.hiding > 1.2 && b.was !== number + Math.floor(clock / 5)) {      // somewhere else, once each time
      if (!b.jumped) { b.jumped = true; const who = victim(b) || { position: plane.position }, a = Math.random() * 6.28; b.position.set(who.position.x + Math.sin(a) * 700, clamp(who.position.y + between(-60, 160), 200, 1200), who.position.z + Math.cos(a) * 700); if (b.position.x > -350) b.position.y = Math.max(b.position.y, 450); b.way.subVectors(who.position, b.position).setY(0).normalize(); b.fresh = true; }
    }
    if (!b.cloak) b.jumped = false;
  }
  function patrol(b, dt) {
    if (b.type === 'mother') { const a = clock * 0.02; const x = -2500 + 260 * Math.sin(a), z = 500 + 400 * Math.cos(a); spot.set(x, 380, z).sub(b.position); const far = spot.length(); b.velocity.copy(spot).multiplyScalar(Math.min(1, 45 / Math.max(far, 1))); if (far < 90) b.velocity.copy(spot).multiplyScalar(0.12); b.position.addScaledVector(b.velocity, dt); return; }
    b.round = (b.round ?? 1.57) + 44 / 1100 * dt; const a = b.round; spot.set(-1500 + 1100 * Math.cos(a + 0.16), 390 + 30 * Math.sin(clock * 0.2), 500 + 1100 * Math.sin(a + 0.16)); const far = b.position.distanceTo(spot); steer(b, spot, far > 400 ? 80 : 44, 0.3, dt);
  }

  // ---------- Their attacks ----------
  const stageOf = (b) => { const part = life(b) / b.life; return part > 0.66 ? 1 : part > 0.33 ? 2 : 3; };
  function decide(b, dt) {                                               // only at the host
    const S = b.B, k = b.stage - 1, pace = PLAN.again.wait ** tier * (threat.mode === 'hard' ? 0.75 : 1); if (threat.mode === 'calm') return;
    if (b.attack) { if (b.attack.time > LAST[b.attack.kind]) b.attack = null; return; }
    if (b.cloak || !victim(b) || (b.strong -= dt) > 0) return;
    const list = S.strong[k], name = list[b.turn++ % list.length]; b.strong = S.wait[k] * pace; b.attack = { kind: name, n: ++b.many || (b.many = 1), time: 0 };
  }
  const signs3 = { ball: new THREE.SphereGeometry(1, 28, 18), line: new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), ring: new THREE.TorusGeometry(1, 0.012, 8, 96).rotateX(Math.PI / 2) };
  const pool = [];
  function shape(name) { let one = pool.find((m) => !m.visible && m.geometry === signs3[name]); if (!one) { one = new THREE.Mesh(signs3[name], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); one.renderOrder = 1004; one.frustumCulled = false; scene.add(one); pool.push(one); } one.visible = true; return one; }
  function clearSigns(b) { for (const one of b.signs || []) one.mesh.visible = false; b.signs = []; }
  const RED = new THREE.Color(3, 0.25, 0.1), WHITE = new THREE.Color(6, 1.6, 0.7);
  // What a strong attack does to my own plane. Every browser does this for itself.
  function strike(b, dt) {
    const A = b.attack; if (!A) { if (b.signs?.length) clearSigns(b); return; }
    A.time += dt; const { kind: name, time } = A, warn = WARN[name], near = b.position.distanceTo(plane.position) < 2600, me = plane.position, v = threat.self.velocity;
    if (!A.begun) { A.begun = true; A.sent = 0; clearSigns(b); if (near && !flight.crashed) { say(TEXT.warn[name]); sound.play('warn', { onScreen: true, loud: 1.4 }); } if (name === 'beam') A.way = vector().subVectors(me, b.position).normalize(); }
    if (!near) return;
    if (name === 'salvo') { const many = 1 + b.stage + (tier > 0 ? 1 : 0); while (A.sent < many && time > warn + A.sent * 0.35) { A.sent++; if (!threat.safe && !flight.crashed) threat.send(muzzle(b, spot, A.sent), b.body); } }
    if (name === 'zones') {
      const many = 2 + b.stage; while (b.signs.length < many && time > b.signs.length * 0.4) { const i = b.signs.length, lead = warn + between(-0.15, 0.15), at = vector().copy(me).addScaledVector(v, lead); if (i % 2) at.add(kit.around(ZERO, 70, 25)); const mesh = shape('ball'); mesh.position.copy(at); mesh.scale.setScalar(62); b.signs.push({ mesh, start: time, at }); }
      for (const z of b.signs) if (!z.done) { const t = (time - z.start) / warn; z.mesh.material.color.copy(RED); z.mesh.material.opacity = (0.09 + 0.2 * t * (0.7 + 0.3 * Math.sin(time * 26))) * (z.at.distanceTo(me) < 80 ? 0.5 : 1); if (t >= 1) { z.done = true; z.mesh.visible = false; explosion.burst(z.at, ZERO, true); kit.boom(0.05, kit.around(z.at, 25), 'rocket'); kit.boom(0.1, kit.around(z.at, 25), 'rocket'); sound.play('flak', { place: z.at, loud: 1.5 }); const far = z.at.distanceTo(me); if (far < 62) threat.hurt(HURT.zone * (1 - 0.5 * far / 62), b.body, 'boss'); } }
    }
    if (name === 'beam') {
      if (!b.signs.length) b.signs.push({ mesh: shape('line') }); const mesh = b.signs[0].mesh, start = muzzle(b, spot, 0), on = time > warn && time < LAST.beam - 0.2; other.subVectors(me, start); const far = other.length(); other.normalize();
      const angle = A.way.angleTo(other), most = (on ? 0.2 : 0.9) * dt; if (angle > 1e-4) { local.crossVectors(A.way, other); if (local.lengthSq() > 1e-9) A.way.applyAxisAngle(local.normalize(), Math.min(angle, most)).normalize(); }
      mesh.position.copy(start); mesh.quaternion.setFromUnitVectors(push.set(0, 0, 1), A.way); const wide = on ? 7 + Math.sin(time * 60) : 0.9; mesh.scale.set(wide, wide, 2600); mesh.material.color.copy(on ? WHITE : RED); mesh.material.opacity = on ? 0.5 : 0.35 + 0.25 * Math.sin(time * 30); if (time >= LAST.beam - 0.2) mesh.visible = false;
      if (on) { if ((A.hum = (A.hum || 0) - dt) <= 0) { A.hum = 0.22; sound.play('zap', { place: start, rate: 0.35, loud: 3 }); } const along = local.subVectors(me, start).dot(A.way); if (along > 0 && local.addScaledVector(A.way, -along).length() < 15) { A.burn = (A.burn || 0) + dt; if (A.burn > 0.25) { A.burn = 0; threat.hurt(HURT.beam * 0.25, b.body, 'boss'); } } }
    }
    if (name === 'wave') {
      if (!b.signs.length) { b.signs.push({ mesh: shape('ring') }, { mesh: shape('ring') }, { mesh: shape('ring') }); A.y = clamp(me.y, b.position.y - 90, b.position.y + 90); }
      const r = Math.max(180, 180 + (time - warn) * 230), was = Math.max(180, r - 230 * dt - 1); b.signs.forEach(({ mesh }, i) => { mesh.position.set(b.position.x, A.y + (i - 1) * 24, b.position.z); mesh.scale.set(r, 260, r); mesh.material.color.copy(RED); mesh.material.opacity = time < warn ? 0.35 + 0.3 * Math.sin(time * 30) : clamp(1 - (r - 180) / 1900, 0, 0.85); });
      if (time > warn && !A.hit) { const far = Math.hypot(me.x - b.position.x, me.z - b.position.z); if (far < r + 12 && far > was - 12 && far > 185) { A.hit = true; if (Math.abs(me.y - A.y) < 44) threat.hurt(HURT.wave, b.body, 'boss'); } }
    }
    if (name === 'charge') { if (!b.signs.length) b.signs.push({ mesh: shape('line') }); const mesh = b.signs[0].mesh; mesh.position.copy(b.position); mesh.quaternion.setFromUnitVectors(push.set(0, 0, 1), b.way); mesh.scale.set(14, 14, 1100); mesh.material.color.copy(RED); mesh.material.opacity = time < warn ? 0.12 + 0.12 * Math.sin(time * 30) : 0.08; if (time > 3) mesh.visible = false; }
  }
  function muzzle(b, out, n) { const list = b.look.M.guns, at = list ? list[n % list.length] : b.type === 'fortress' ? [0, 9, -34] : [[0, 74, 0], [150, 30, 60], [-150, 30, -60]][n % 3]; return out.set(...at).applyQuaternion(quat.setFromEuler(euler.set(b.pitch, b.heading, b.roll))).add(b.position); }
  // The simple bursts, at my own plane.
  function shoot(b, dt) {
    if (b.cloak || !threat.on || threat.safe || flight.crashed || b.attack && b.attack.kind !== 'zones') { b.left = 0; return; }
    const S = b.B, k = b.stage - 1, far = b.position.distanceTo(plane.position); if (b.type === 'mother' && Math.hypot(plane.position.x - b.position.x, plane.position.z - b.position.z) < 175) return;
    if (b.left > 0) { if ((b.gap -= dt) <= 0) { b.gap = 0.11; b.left--; if (b.gunner && !alive(b.gunner)) b.left = 0; else { const start = b.gunner ? spot.copy(b.gunner.position) : muzzle(b, spot, b.left); threat.spray(start, b.gunner || b.body, 0.016); if (b.left % 2) sound.play('shot', { place: start, rate: 0.55, loud: 1.4 }); } } return; }
    if ((b.burst -= dt) > 0 || far > S.range) return; b.burst = S.burst[k] * (threat.mode === 'hard' ? 0.7 : 1) * PLAN.again.wait ** tier;
    if (b.type === 'fortress') { const list = b.parts.filter((p) => p.spot === 'turret' && alive(p)); if (!list.length && b.stage < 3) return; b.gunner = list.length ? list.sort((x, y) => x.position.distanceTo(plane.position) - y.position.distanceTo(plane.position))[Math.floor(Math.random() * Math.min(3, list.length))] : null; }
    else { b.gunner = null; if (b.type !== 'mother') { other.subVectors(plane.position, b.position).normalize(); if (b.way.angleTo(other) > 0.7) return; } }
    b.left = S.shots; b.gap = 0.25;
  }
  // Flares against my missiles.
  const lights = [];
  function flares(b, dt) {
    for (const f of lights) if (!f.gone) { f.age += dt; f.velocity.y -= 14 * dt; f.velocity.multiplyScalar(Math.exp(-0.7 * dt)); f.position.addScaledVector(f.velocity, dt); explosion.puff(f.position, ZERO, 1.5, 0.9, 0.7); if (f.age > 2.6) f.gone = true; } while (lights.length && lights[0].gone) lights.shift();
    if (!b.B.flares || (b.flare -= dt) > 0) return;
    const near = missiles.flying.filter((m) => !m.enemy && !m.show && !m.fooled && m.target && m.target.boss === b && m.position.distanceTo(b.position) < 260); if (!near.length) return;
    b.flare = b.B.flares[b.stage - 1]; for (let i = 0; i < 6; i++) lights.push({ decoy: true, gone: false, age: 0, position: b.position.clone(), velocity: b.velocity.clone().multiplyScalar(0.4).add(vector(between(-45, 45), between(-10, 25), between(-45, 45))) });
    near.slice(0, 2).forEach((m, i) => { m.target = lights[lights.length - 1 - i]; m.fooled = true; }); sound.play('flare', { place: b.position });
  }
  let bump = 0;
  // My plane touched it. True: that is a crash. The light ones only push me away.
  function touched(part) { const b = part.boss; if (!b || b.dead || state !== 'fight') return false; if (b.type === 'mother' || b.type === 'fortress') return true; if (bump <= 0) { bump = 1.5; threat.hurt(HURT.bump, b.body, 'boss'); explosion.burst(plane.position, ZERO, 'rocket'); } return false; }

  // ---------- When they come ----------
  const armed = () => hangar.spec.stock;
  function lineup(n) { const i = n % 4; tier = Math.floor(n / 4); return [PLAN.order[i], tier >= PLAN.again.pair - 1 && i % 2 === 1 ? 'hawk' : ''].filter(Boolean); }
  let types = [];
  function warn(n, theLast = false) {
    end(false); last = theLast; wave = (n + 1) * PLAN.every; types = theLast ? ['mother', 'hawk'] : lineup(n); if (theLast) tier = 1; kind = types[0]; state = 'warn'; left = PLAN.warn; number = (number + 1) % 500; hush(true); sound.play('horn', { onScreen: true, loud: 1 }); spoken = ''; types.forEach((type) => build(type, tier > 0 || last ? 1 : 0)); sound.music.ready?.();
  }
  function fight() {
    state = 'fight'; const many = team() ? mates().list.length : 0, scale = (1 + PLAN.again.life * tier) * (1 + PLAN.friends * many) * (threat.mode === 'hard' ? PLAN.hard : 1) * (types.length > 1 ? 0.75 : 1);
    types.forEach((type, i) => add(type, i, scale)); tell();
  }
  const tell = () => { say(armed() ? TEXT.how[kind] : TEXT.unarmed, 7); sound.music(1); };
  // Everybody else leaves, and comes back afterwards.
  let quiet = false;
  function hush(on) { if (quiet === on) return; quiet = on; reds.hold(on); threat.hold(on); drones.hold(on); missions.stop(on); if (on) armada.clear(); }
  function end(won) {
    for (const b of bosses) { clearSigns(b); b.look.group.visible = false; } const was = { n: Math.max(0, wave / PLAN.every - 1), kind, last }; bosses = []; harmed.clear(); fallen.clear(); state = 'none'; sound.music(0); hush(false); show();
    if (!won) return;
    const prize = PLAN.prize[0] + PLAN.prize[1] * was.n, name = TEXT.names[was.last ? 'last' : was.kind], friends = team(); money.pay(TEXT.down(name), prize); sound.play('prize', { onScreen: true });
    const bit = was.last ? 5 : PLAN.order.indexOf(was.kind) + 1, fresh = !(save.paints & 1 << bit); save.paints |= 1 << bit;
    if (friends && was.last) { keep(); parts.done?.(); return; }
    if (friends) { save.together++; keep(); if (fresh) say(TEXT.color, 5); return; }
    if (was.last) { save.last++; keep(); parts.done?.(); return; }
    const opened = save.best; save.beaten = Math.max(save.beaten, was.n + 1); save.best = Math.max(save.best, save.beaten); keep(); reds.wait = 45;
    const list = [TEXT.down(name)]; if (save.beaten < PLAN.land && save.best < PLAN.land) list.push(TEXT.five); else if (opened < PLAN.land && save.best >= PLAN.land) list.push(TEXT.land); else if (opened < save.best && PLAN.opens[save.best]) list.push(TEXT.more); if (opened < PLAN.desert && save.best >= PLAN.desert) list.push(TEXT.desert); if (fresh) list.push(TEXT.color);
    lines = list; lineWait = 0;
  }
  let lines = [], lineWait = 0;

  // ---------- Every frame ----------
  function update(dt) {
    for (let rest = Math.min(dt, 2); rest > 1e-6; rest -= 0.1) step(Math.min(rest, 0.1));
  }
  function step(dt) {
    clock += dt; bump -= dt; const solo = !together(), now = reds.state;
    if (lines.length && (lineWait -= dt) <= 0) { landing.say(lines.shift(), 4.5); lineWait = 4.6; }
    if (solo && !parts.away() && state === 'none') {
      if (!now.running && now.wave !== save.wave && now.wave > 0) { save.wave = now.wave; keep(); }
      const next = save.beaten; if (!now.running && now.wave >= (next + 1) * PLAN.every && !flight.crashed && !landing.grounded) warn(next);
    }
    if (state === 'warn') {
      left -= dt; const n = Math.max(1, Math.ceil(left)); if (Math.ceil(left + dt) !== n && n <= 5) sound.play('warn', { onScreen: true }); if (left <= 0) { if (chief()) fight(); else left = 0.01; }
    } else if (state === 'fight') {
      if (flight.crashed && !crashed && !team()) heal(1);
      if (team() && chief()) for (const m of mates().list) { if (m.crashed && !fallen.has(m.id)) { fallen.add(m.id); heal(1 / (mates().list.length + 1)); } else if (!m.crashed) fallen.delete(m.id); }
      if (team() && chief() && flight.crashed && !crashed) heal(1 / (mates().list.length + 1));
      for (const b of bosses) {
        if (b.dead) { dying(b, dt); continue; } if (state !== 'fight') break;
        const stage = stageOf(b); if (stage > b.stage) { b.stage = stage; b.strong = Math.min(b.strong, 2); sound.play('horn', { onScreen: true, loud: 0.8 }); explosion.burst(b.position, push.copy(b.velocity), true); } b.stage = stage;
        if (chief()) { if (b.type === 'ghost') cloak(b, dt); if (b.type === 'hawk' || b.type === 'ghost') hunt(b, dt); else patrol(b, dt); decide(b, dt); }
        else { b.goal.addScaledVector(b.velocity, dt); b.position.addScaledVector(b.velocity, dt); if (b.position.distanceTo(b.goal) > 200) b.position.copy(b.goal); else b.position.lerp(b.goal, 1 - Math.exp(-5 * dt)); const f = 1 - Math.exp(-6 * dt), d = b.turned - b.heading; b.heading += Math.atan2(Math.sin(d), Math.cos(d)) * f; b.pitch += (b.pitched - b.pitch) * f; b.roll += (b.rolled - b.roll) * f; b.way.set(0, 0, -1).applyEuler(euler.set(b.pitch, b.heading, 0)); }
        if (b.fresh) { b.fresh = false; for (const p of [b.body, ...b.parts]) p.fresh = true; }
        place(b, dt); strike(b, dt); shoot(b, dt); flares(b, dt);
        const hurtNow = life(b) / b.life; if (hurtNow < 0.66 && (b.smoke = (b.smoke || 0) - dt) <= 0 && !b.cloak) { b.smoke = hurtNow < 0.33 ? 0.12 : 0.28; const broken = b.parts.filter((p) => p.broken), at = broken.length ? broken[Math.floor(Math.random() * broken.length)].position : b.position; explosion.blaze(spot.copy(at), b.type === 'mother' ? 4 : 2); }
        if (b.cloak && (b.trail = (b.trail || 0) - dt) <= 0) { b.trail = 0.07; for (const s of [-1, 1]) explosion.puff(spot.set(s * 30, 0, 14).applyQuaternion(quat).add(b.position), ZERO, 1.15, 0.35, 1.1); }
      }
      sound.music(bosses.length ? Math.max(...bosses.filter((b) => !b.dead).map((b) => b.stage), 0) || 1 : 0);
      if (bosses.length && bosses.every((b) => b.gone)) { if (chief()) { ended = number; end(true); wonAt = clock; } }
    }
    crashed = flight.crashed;
  }
  let ended = -1, wonAt = -1e6;
  function heal(part) { let done = false; for (const b of bosses) if (!b.dead) { let more = b.life * PLAN.back * part; for (const p of b.parts) if (alive(p) && more > 0) { const add = Math.min(more, p.full - p.health); p.health += add; more -= add; if (add > 0) done = true; } } if (done) say(TEXT.healed, 3); }

  // ---------- What it looks like now ----------
  const pulse = new THREE.Color();
  function draw(dt) {
    for (const b of bosses) if (!b.gone) {
      const { look } = b; b.seen = damp(b.seen, b.cloak ? 0 : 1, 4, dt); const hidden = b.seen < 0.5 && !!look.haze;
      if (look.haze) { look.haze.uniforms.time.value = clock; if (!b.dead) look.body.material = hidden ? look.haze : kit.steel; for (const f of look.flames) f.visible = !hidden; }
      for (const f of look.flames) f.scale.setScalar(0.9 + 0.2 * Math.sin(clock * 40 + f.position.x));
      b.parts.forEach((p, i) => { const one = look.lights[i]; p.flash = Math.max(0, (p.flash || 0) - dt); if (!one || p.broken) return; const can = open(p), beat = 0.6 + 0.4 * Math.sin(clock * 7 + i); one.eye.material.color.copy(pulse.setRGB(can ? 1.4 + 4 * beat : 0.5, can ? 0.25 + beat : 0.12, 0.12)); if (p.flash) one.eye.material.color.setRGB(12, 12, 12); if (p.spot !== 'turret') one.rotation.y = clock * 0.9; else one.lookAt(plane.position), one.rotateY(Math.PI); });
      if (look.doors && look.doors.visible) look.doors.material.opacity = 0.34 + 0.1 * Math.sin(clock * 5);
      if (b.type === 'hawk' || b.type === 'ghost') { const white = b.parts[0].flash > 0; if (white && !hidden && !b.dead) look.flames.forEach((f) => f.material.color.setRGB(12, 9, 7)); else look.flames.forEach((f) => f.material.color.copy(HOT)); }
    }
    show();
  }

  // ---------- On the screen ----------
  const bar = document.createElement('div'); bar.id = 'boss'; bar.hidden = true; bar.dir = language.dir; bar.innerHTML = '<b></b><u><i></i><s></s><s></s></u><span></span>'; document.body.append(bar);
  const [title, , words] = bar.children, fill = bar.querySelector('i'), text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const nameNow = () => { const names = last ? [TEXT.names.last] : types.map((t) => TEXT.names[t]); return names.length > 1 ? TEXT.two(...names) : names[0]; };
  function show() {
    const on = state !== 'none'; if (bar.hidden === on) { bar.hidden = !on; document.body.classList.toggle('boss', on); } if (!on) return;
    bar.dataset.state = state;
    if (state === 'warn') { text(title, TEXT.soon(nameNow(), Math.max(1, Math.ceil(left)))); text(words, armed() ? TEXT.ready : TEXT.unarmed); fill.style.transform = `scaleX(${(1 - left / PLAN.warn).toFixed(3)})`; return; }
    const all = bosses.reduce((sum, b) => sum + b.life, 0) || 1, part = bosses.reduce((sum, b) => sum + (b.dead ? 0 : life(b)), 0) / all; text(title, nameNow()); text(words, TEXT.stage(Math.max(1, ...bosses.map((b) => b.stage)))); fill.style.transform = `scaleX(${part.toFixed(3)})`;
  }
  const say = (words, seconds = 2.2) => landing.say(words, seconds), tags = Array.from({ length: 6 }, () => kit.sign('bossy', true));
  function mark(camera, hidden) {
    let n = 0; const put = (at, name) => { if (n < tags.length) tags[n++].show(camera, at, name); };
    if (!hidden && state === 'fight') for (const b of bosses) {
      if (b.dead || (b.cloak && b.seen < 0.3)) continue; const list = b.parts.filter(open).sort((x, y) => x.position.distanceTo(plane.position) - y.position.distanceTo(plane.position));
      if (b.type === 'hawk' || b.type === 'ghost') put(spot.copy(b.position).setY(b.position.y + 14), TEXT.names[b.type]);
      else if (b.type === 'mother' && !guarded(b)) { const inside = Math.abs(plane.position.x - b.position.x) < 60 && Math.abs(plane.position.z - b.position.z) < 420, s = plane.position.z > b.position.z ? 1 : -1; put(inside ? spot.copy(list[0]?.position || b.position) : spot.copy(b.position).add(other.set(0, 0, s * 172)), inside ? TEXT.core : TEXT.door); }
      else { const name = { turret: TEXT.turret, engine: TEXT.engine, shield: TEXT.shield }; list.slice(0, 3).forEach((p) => put(spot.copy(p.position).setY(p.position.y + 9), name[p.spot] || '')); }
    }
    for (; n < tags.length; n++) tags[n].hide();
  }

  // ---------- For the friends ----------
  const r = (x, k = 10) => Math.round(x * k) / k;
  function pack() { return [state === 'warn' ? 1 : state === 'fight' ? 2 : 0, wave, tier, number, r(left), types.map((t) => PLAN.order.indexOf(t)), bosses.map((b) => [...b.position.toArray().map((x) => r(x)), ...b.velocity.toArray().map((x) => r(x)), r(b.heading, 1000), r(b.pitch, 1000), r(b.roll, 1000), b.cloak ? 1 : 0, b.attack ? ATTACKS.indexOf(b.attack.kind) : -1, b.attack ? b.attack.n : 0, b.attack ? r(b.attack.time, 100) : 0, b.life, ...b.parts.map((p) => r(p.health))]), ended]; }
  function unpack(d) {
    if (chief() || !Array.isArray(d) || d.length !== 8 || !Array.isArray(d[5]) || !Array.isArray(d[6]) || d[5].length > 2 || d[6].length > 2 || !d[5].every((i) => PLAN.order[i]) || ![0, 1, 2, 3, 4].every((i) => Number.isFinite(d[i]) && d[i] >= 0 && d[i] < 1e5)) return;
    const [to, w, t, num, rest, list, all, over] = d;
    if (to === 0) { if (state !== 'none') end(over === number && state === 'fight'); return; }
    if (state === 'none' || num !== number) { end(false); last = parts.away(); wave = w; tier = t; types = list.map((i) => PLAN.order[i]); kind = types[0]; number = num; state = 'warn'; hush(true); left = rest; sound.play('horn', { onScreen: true }); }
    if (to === 1) { left = rest; return; }
    if (state === 'warn') { state = 'fight'; types.forEach((type, i) => add(type, i, 1)); tell(); }
    all.forEach((n, i) => {
      const b = bosses[i]; if (!b || !Array.isArray(n) || n.length !== 14 + b.parts.length || !n.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6)) return; const met = !!b.goal; b.goal = (b.goal || vector()).set(n[0], n[1], n[2]); if (!met) b.position.copy(b.goal);
      b.velocity.set(n[3], n[4], n[5]); b.turned = n[6]; b.pitched = n[7]; b.rolled = n[8]; b.cloak = !!n[9]; b.life = Math.max(1, n[13]); b.position.distanceTo(b.goal) > 200 && (b.fresh = true);
      if (n[10] >= 0 && ATTACKS[n[10]]) { if (!b.attack || b.attack.n !== n[11]) { if (n[12] < 2) b.attack = { kind: ATTACKS[n[10]], n: n[11], time: n[12] }; } } else b.attack = null; b.many = n[11];
      b.parts.forEach((p, j) => { p.full = Math.max(p.full, n[14 + j]); if (n[14 + j] <= 0) { if (!p.broken) broke(p); harmed.delete(p.id); } else p.health = Math.min(n[14 + j], p.full); });
    });
  }
  for (const key of ['goal']) void key;

  // ---------- Another colour for my plane ----------
  let painted = '', TINT = [null, [1.5, 0.35, 0.3], [1.7, 1.15, 0.3], [0.85, 0.5, 1.6], [0.35, 0.5, 1.15], [1.35, 0.8, 0.45]];
  function paint() {
    const key = hangar.id + save.paint; if (key === painted) return; painted = key; const tint = TINT[save.paint];
    plane.traverse((one) => { for (const m of one.isMesh ? [one.material].flat() : []) if (m && m.color && m.isMeshStandardMaterial) { m.userData.plain ||= m.color.clone(); m.color.copy(m.userData.plain); if (tint) { m.color.r *= tint[0]; m.color.g *= tint[1]; m.color.b *= tint[2]; } } });
  }
  function repaint() { let n = save.paint; do n = (n + 1) % 6; while (n && !(save.paints & 1 << n)); save.paint = n; keep(); paint(); }

  // A new start: nobody is here. What I reached stays.
  function clear() { end(false); lines = []; }
  function load() { reds.jump(save.wave); reds.wait = save.wave ? 60 : reds.SETTINGS.first; }
  function fromStart() { end(false); save.wave = save.beaten = 0; keep(); reds.clear(); parts.wipe?.(); }

  const live = () => (state === 'fight' ? bosses.filter((b) => !b.dead) : []);
  const api = {
    PLAN, BOSSES, TEXT, save, keep, warn, end, update, draw, mark, paint, repaint, harm, struck, touched, pack, unpack, clear, load, fromStart, heal,
    solids: () => live().flatMap((b) => [b.type === 'mother' ? b.body : null, ...b.parts.filter(open), b.type === 'mother' ? null : b.body]).filter(Boolean),
    get targets() { return live().flatMap((b) => (b.cloak ? [] : b.parts.filter(open))); },
    claims: () => Object.fromEntries([...harmed].map(([id, sum]) => [id, Math.round(sum * 100) / 100])),
    get dots() { return live().filter((b) => !b.cloak).map((b) => ({ position: b.position, boss: true })); },
    get on() { return state !== 'none'; }, get state() { return state; }, get list() { return bosses; }, set left(n) { left = n; }, get land() { return save.best >= PLAN.land; }, get won() { return ended === number && state === 'none'; }, get number() { return number; }
  };
  return api;
};
