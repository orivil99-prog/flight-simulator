// The friendly destroyers: two big ships at sea with a long flight deck. Every plane can land there, get fuel, weapons and
// repairs, and take off again. A cable stops the plane, and a launcher helps it to take off (the rolling itself is in landing.js).
// The ships hold their place, so every computer in a room sees them in the same spot without any messages.
window.createFleet = function createFleet(parts) {
  'use strict';
  const { scene, materials, city } = parts;
  const { clamp, damp, degToRad, radToDeg } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at);

  // ---------- All settings ----------
  const SETTINGS = {
    ships: [{ x: -3000, z: 1500, turned: false }, { x: -6000, z: -2600, turned: true }],  // turned: the nose to the south
    high: 16, half: 38, long: 220,       // the deck: metres above the sea, half its width, half its length
    middle: -8,                          // the line where the planes roll (the tower stands on the right)
    wires: 260, stop: 75, angle: 50,     // metres from the edge where a cable can catch; metres until it stops; degrees
    faster: 1.6, harder: 1.7, bank: 10,  // landing here may be this much faster and harder than at the airport, and so many degrees more to the side
    gentle: 5.5,                         // m/s: coming down slower than this, the air under the wings does nothing
    line: { from: 1400, over: 130, turn: 0.16, level: 1.2, most: 0.6 },   // the small help towards the middle: from here, below this height; radians per second; how fast the wings get level; radians: more than this is not a landing
    launch: 140, least: 70, push: [12, 62], over: 1.14,   // metres of the launcher; m/s2; times the take-off speed
    slope: 4, good: 0.9, touch: 95,      // degrees: the right way down, and how exact; metres from the edge where it ends
    guide: 5500,                         // metres: from here the lights help
    sign: 7000,
    guns: { range: 950, every: 2, burst: 5, gap: 0.12, power: 0.6, miss: 0.012 },  // weak on purpose. power: hits of one burst (a hunter falls after 5)
    crowd: 24                            // metres between two planes that stand on the deck
  };
  const TEXT = {
    name: (n) => tr`משחתת ${n}`, hit: tr`התנגשת במשחתת`, high: tr`גבוה מדי`, low: tr`נמוך מדי`, good: tr`בדיוק במקום`,
    wire: tr`הכבל תפס אותך!`, missed: tr`הכבל לא תפס. ממריאים ומנסים שוב`, launch: tr`מערכת השיגור עוזרת להמריא!`,
    ready: tr`הכול מלא. מחזיקים {W}, והספינה משגרת אותך`
  };
  const { high: HIGH, half: HALF, long: LONG, middle: MIDDLE } = SETTINGS;
  const ships = SETTINGS.ships.map(({ x, z, turned }, i) => ({ n: i + 1, position: vector(x, 0, z), side: turned ? -1 : 1, heading: turned ? Math.PI : 0, guns: [], wait: i * 0.7, burst: 0, gap: 0, target: null }));
  // From the world to the ship: right of its middle, and towards its back.
  const u = (s, x) => (x - s.position.x) * s.side, v = (s, z) => (z - s.position.z) * s.side;
  const width = (back) => (back < -LONG + 34 ? HALF - (-LONG + 34 - back) * 0.41 : HALF);          // the front corners are cut
  const on = (s, x, z, more = 0) => { const a = u(s, x), b = v(s, z); return Math.abs(b) < LONG + more && Math.abs(a) < width(b) + more; };

  // ---------- Questions of the others ----------
  // The ship whose deck is under this place, or null.
  const deck = ({ x, y, z }) => (y > HIGH - 3 && x < 0 ? ships.find((s) => on(s, x, z)) || null : null);
  // Lower than the deck, and already inside the ship?
  const inside = ({ x, y, z }) => x < 0 && y < HIGH - 0.6 && ships.some((s) => on(s, x, z));
  const beside = ({ x, y, z }) => x < 0 && y < 80 && ships.some((s) => on(s, x, z, 12));
  const nearest = ({ x, z }) => ships.reduce((a, b) => (Math.hypot(a.position.x - x, a.position.z - z) < Math.hypot(b.position.x - x, b.position.z - z) ? a : b));

  // ---------- The hull ----------
  const { combine, addSolid, add, anisotropy } = { ...city.build, anisotropy: materials.anisotropy };
  const GREY = 0x7f8a93, DARK = 0x5a646d, LIGHT = 0x9aa5ad, RED = 0x7c2f2a, BLACK = 0x23282d, GLASS = 0x16242e, WHITE = 0xe8ecee;
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), pipe = (r0, r1, h, x, y, z, sides = 16) => new THREE.CylinderGeometry(r0, r1, h, sides).translate(x, y + h / 2, z);
  // Walls between two outlines with the same corners. Only the right half is written, from the front to the back.
  const around = (half) => [...half, ...half.map(([x, z]) => [-x, z]).reverse()];
  function walls(top, bottom, y1, y0) {
    const a = around(top), b = around(bottom), list = [];
    a.forEach((p, i) => { const k = (i + 1) % a.length, q = a[k], r = b[i], s = b[k]; list.push(p[0], y1, p[1], q[0], y1, q[1], r[0], y0, r[1], q[0], y1, q[1], s[0], y0, s[1], r[0], y0, r[1]); });
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); shape.computeVertexNormals(); return shape;
  }
  const EDGE = [[width(-LONG), -LONG], [HALF, -LONG + 34], [HALF, 40], [HALF, LONG]], LOW = [[1.5, -LONG - 14], [22, -LONG + 70], [28, 40], [25, LONG - 7]];
  const between = (t) => EDGE.map(([x, z], i) => [x + (LOW[i][0] - x) * t, z + (LOW[i][1] - z) * t]);
  const TOWER = { x: 31, z: 12, w: 10, d: 52 };
  const SIDE = HALF + 4, GUNS = [[-SIDE, -LONG + 64], [SIDE, -LONG + 64], [-SIDE, LONG - 48], [SIDE, LONG - 48]], BOARD = [-SIDE - 0.5, LONG - 94];   // the balconies: guns, and the lights that show the way down
  function parts3d() {
    const list = [[walls(EDGE, EDGE, HIGH, HIGH - 2.4), DARK, 0.6], [walls(between(0.12), between(0.86), HIGH - 2.4, 1.6), GREY, 0.55], [walls(between(0.86), between(1), 1.6, -4), RED, 0.7]];
    // The tower: steps with windows, slanted like on a real destroyer, a mast and two chimneys.
    const { x, z } = TOWER, slant = (w, d, h, y, dx = 0, dz = 0, hex = GREY) => { const g = new THREE.CylinderGeometry(0.5 * Math.SQRT2 * 0.84, 0.5 * Math.SQRT2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(x + dx, y + h / 2, z + dz); list.push([g.toNonIndexed(), hex, 0.55]); };
    slant(10, 52, 9, HIGH); slant(9, 30, 7, HIGH + 9, 0, -7); slant(8.4, 14, 6.5, HIGH + 16, 0, -11, LIGHT);
    list.push([box(8.3, 1.6, 13, x, HIGH + 19, z - 11), GLASS, 0.1, 0.6], [box(9.1, 1.1, 24, x, HIGH + 12.4, z - 8), GLASS, 0.12, 0.6]);
    for (const dz of [10, 19]) { slant(5.4, 7, 9, HIGH + 9, 0, dz, DARK); list.push([box(3.6, 1, 4.6, x, HIGH + 17.8, z + dz), BLACK, 0.9]); }
    list.push([pipe(0.4, 0.9, 20, x, HIGH + 22, z - 9, 8), LIGHT, 0.4, 0.4], [box(8, 0.35, 0.35, x, HIGH + 33, z - 9), LIGHT, 0.4, 0.4], [box(5, 0.35, 0.35, x, HIGH + 38, z - 9), LIGHT, 0.4, 0.4], [new THREE.SphereGeometry(1.9, 16, 10).translate(x, HIGH + 24.6, z - 3.5), WHITE, 0.4], [new THREE.SphereGeometry(1.5, 16, 10).translate(x, HIGH + 21, z + 1), WHITE, 0.4]);
    // Balconies on the sides, for the guns and the landing lights, and small boats.
    for (const [bx, bz, bw, bd] of [...GUNS.map((at) => [...at, 9, 18]), [...BOARD, 10, 24]]) list.push([box(bw, 1.4, bd, bx, HIGH - 3.4, bz), DARK, 0.7], [walls([[bw / 2, -bd / 2], [bw / 2, bd / 2]], [[0.5, -bd / 2 + 2], [0.5, bd / 2 - 2]], HIGH - 3.4, HIGH - 9).translate(bx - Math.sign(bx) * 2, 0, bz), GREY, 0.7]);
    for (const side of [-1, 1]) for (const bz of [-40, -20, 20, 40]) list.push([new THREE.CapsuleGeometry(1.3, 5, 4, 10).rotateX(Math.PI / 2).translate(side * (HALF - 2.5), HIGH - 5.4, bz), 0xff8a1f, 0.5]);
    for (const side of [-1, 1]) for (let bz = -LONG + 40; bz < LONG; bz += 12) if (side < 0 || Math.abs(bz - TOWER.z) > 30) list.push([box(0.12, 0.9, 0.12, side * (HALF - 0.2), HIGH, bz), WHITE, 0.5]);
    list.push([box(16, 6, 0.3, 0, HIGH - 10, LONG - 1.4), BLACK, 0.8]);
    return list;
  }
  const steel = materials.solid('ship', { vertexColors: true, side: THREE.DoubleSide });
  const deckMaterial = (n) => {
    const k = 8, canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = HALF * 2 * k; canvas.height = LONG * 2 * k;
    g.scale(k, k); g.translate(HALF, LONG); g.fillStyle = '#4d565e'; g.fillRect(-HALF, -LONG, HALF * 2, LONG * 2);
    let seed = 7 + n; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${random() < 0.5 ? '20,24,28' : '120,130,138'},${0.03 + random() * 0.05})`; g.fillRect(-HALF + random() * HALF * 2, -LONG + random() * LONG * 2, 1 + random() * 6, 2 + random() * 14); }
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(12,14,16,.25)'; g.fillRect(MIDDLE + (random() - 0.5) * 9, LONG - 240 + random() * 200, 0.5, 6 + random() * 22); }   // rubber
    g.strokeStyle = 'rgba(20,24,28,.55)'; g.lineWidth = 0.14; for (let z = -LONG; z < LONG; z += 10) { g.beginPath(); g.moveTo(-HALF, z); g.lineTo(HALF, z); g.stroke(); }
    const wide = 14, line = (x0, z0, x1, z1, w, style, dash = []) => { g.strokeStyle = style; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, z0); g.lineTo(x1, z1); g.stroke(); g.setLineDash([]); };
    for (const side of [-1, 1]) line(MIDDLE + side * wide, -LONG + 2, MIDDLE + side * wide, LONG - 1, 0.9, '#f4f6f6');
    line(MIDDLE, -LONG + 4, MIDDLE, LONG - 4, 0.8, '#ffd21a', [9, 6]);
    line(-HALF + 0.7, -LONG + 34, -HALF + 0.7, LONG, 0.7, '#f4f6f6'); line(HALF - 0.7, -LONG + 34, HALF - 0.7, LONG, 0.7, '#f4f6f6');
    for (let i = 0; i < HALF / 2; i++) { g.fillStyle = i % 2 ? '#f4f6f6' : '#d3281e'; g.fillRect(-HALF + i * 4, LONG - 2.6, 4, 2.6); }         // the back edge
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { g.fillStyle = '#f4f6f6'; g.fillRect(MIDDLE + side * (4 + i * 3.2) - 0.9, LONG - 32, 1.8, 22); }
    for (let k = 32; k <= SETTINGS.wires; k += 16) line(MIDDLE - wide - 4, LONG - k, MIDDLE + wide + 4, LONG - k, 0.6, '#0d1012');            // the cables
    line(MIDDLE - 1.2, -LONG + 4, MIDDLE - 1.2, -LONG + 160, 0.35, '#111518'); line(MIDDLE + 1.2, -LONG + 4, MIDDLE + 1.2, -LONG + 160, 0.35, '#111518');            // the rail of the launcher
    for (const [x, z] of [[25, -LONG + 65], [25, 95], [25, 150]]) { g.strokeStyle = '#ffd21a'; g.lineWidth = 1.3; g.beginPath(); g.arc(x, z, 8.5, 0, 7); g.stroke(); g.fillStyle = '#f4f6f6'; for (const [a, b, c, d] of [[-3.4, -4, 1.4, 8], [2, -4, 1.4, 8], [-2, -0.7, 4, 1.4]]) g.fillRect(x + a, z + b, c, d); }
    g.fillStyle = '#ffffff'; g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`0${n}`, MIDDLE, -LONG + 62);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy || 8;
    return materials.extend(new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }), 'mate', { vertex: '', color: '', rough: '' });
  };
  const top = () => {
    const corners = around([[width(-LONG), -LONG], [HALF, -LONG + 34], [HALF, LONG]]), position = [], uv = [], normal = [];
    for (let i = 1; i < corners.length - 1; i++) for (const [x, z] of [corners[0], corners[i + 1], corners[i]]) { position.push(x, HIGH, z); uv.push((x + HALF) / HALF / 2, 1 - (z + LONG) / LONG / 2); normal.push(0, 1, 0); }
    const shape = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', position, 3], ['uv', uv, 2], ['normal', normal, 3]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); return shape;
  };
  const time = { value: 0 };
  // The white water around the ship and behind it.
  const foam = materials.extend(new THREE.MeshStandardMaterial({ color: 0xf2f7f8, roughness: 0.9, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'ship-foam', {
    uniforms: { foamTime: time }, vertexHead: 'varying vec2 vFoam;', vertex: 'vFoam = position.xz;', head: 'varying vec2 vFoam; uniform float foamTime;',
    color: `
      float back = vFoam.y + ${LONG + 16}.0, aside = abs(vFoam.x), t = back / 1000.0;
      vec2 on = vec2(vFoam.x, vFoam.y - foamTime * 9.0);
      float n = texture2D(noiseMap, on / 47.0).g * 0.5 + texture2D(noiseMap, on / 13.0).b * 0.25 + texture2D(noiseMap, on / 23.0 + 0.4).g * 0.25;
      float body = 29.0 * smoothstep(0.0, 86.0, back) * step(back, ${LONG * 2 + 16}.0);
      float beside = exp(-pow(max(0.0, aside - body) / (2.5 + back * 0.012), 2.0)) * step(back, ${LONG * 2 + 10}.0) * 0.75;
      float arms = exp(-pow((aside - back * 0.2 - 4.0) / (2.5 + back * 0.02), 2.0)) * (1.0 - smoothstep(0.2, 0.75, t)) * 0.7;
      float middle = smoothstep(30.0 + back * 0.02, 6.0, aside) * smoothstep(${LONG * 2 + 5}.0, ${LONG * 2 + 20}.0, back) * (1.0 - smoothstep(0.4, 1.0, t));
      diffuseColor.a = clamp(smoothstep(0.3, 0.8, (beside + arms + middle) * (0.4 + n)) * smoothstep(0.0, 12.0, back), 0.0, 0.88);`, rough: ''
  });

  // ---------- Guns, radar and lights ----------
  const shine = materials.extend(new THREE.MeshStandardMaterial({ roughness: 1 }), 'lamps', { vertex: '', color: '', rough: '', finish: 'outgoingLight = diffuseColor.rgb * 2.6;' });
  const gunShape = combine([[pipe(2.1, 2.5, 2.2, 0, 0, 0, 12), LIGHT, 0.5], [box(2.6, 1.7, 3.4, 0, 1.2, -0.4), GREY, 0.5]]), barrelShape = combine([[new THREE.CylinderGeometry(0.2, 0.26, 6, 8).rotateX(-Math.PI / 2).translate(0, 0, -4), BLACK, 0.4, 0.5]]);
  const dishShape = combine([[box(8, 2.6, 0.5, 0, 0, 0), LIGHT, 0.5], [box(7.4, 0.3, 0.9, 0, 1.1, 0.2), DARK, 0.5], [pipe(0.4, 0.4, 1.4, 0, -1.4, 0, 8), DARK, 0.5]]);
  const lampShape = new THREE.OctahedronGeometry(1, 1), LAMPS = 9, SMALL = 96, many = 2 * (LAMPS + SMALL);
  const lamps = new THREE.InstancedMesh(lampShape, shine, many); lamps.frustumCulled = false; lamps.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(lamps);
  const color = { green: new THREE.Color(0x20ff60), red: new THREE.Color(0xff1408), yellow: new THREE.Color(0xffc400), white: new THREE.Color(0xfff2cc), blue: new THREE.Color(0x3c78ff) };
  const matrix = new THREE.Matrix4(), place = vector(), way = vector();
  ships.forEach((s, i) => {
    const turn = new THREE.Matrix4().makeRotationY(s.heading).setPosition(s.position.x, 0, s.position.z);
    for (const [shape, material, shade] of [[combine(parts3d()), steel, 2900], [top(), deckMaterial(s.n), 0]]) { const mesh = add(new THREE.Mesh(shape.applyMatrix4(turn), material)); mesh.geometry.computeBoundingSphere(); mesh.userData.shadow = shade; mesh.userData.stay = true; }
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(440, 1000, 4, 12).rotateX(-Math.PI / 2).translate(0, 0, 500 - LONG - 16), foam); trail.position.set(s.position.x, 0.75, s.position.z); trail.rotation.y = s.heading; trail.renderOrder = 1; scene.add(trail);
    s.dish = new THREE.Mesh(dishShape, steel); s.dish.position.set(TOWER.x, HIGH + 43.6, TOWER.z - 9).applyMatrix4(turn); scene.add(s.dish);
    for (const [x, z] of GUNS) {
      const gun = new THREE.Group(), barrel = new THREE.Mesh(barrelShape, steel); gun.add(new THREE.Mesh(gunShape, steel), barrel); barrel.position.set(0, 2.1, -1);
      gun.position.set(x, HIGH - 2, z).applyMatrix4(turn); gun.rotation.y = s.heading; scene.add(gun); s.guns.push({ group: gun, barrel, turn: s.heading, up: 0.15 });
    }
    // Solid: the hull a little lower than the deck, so that wheels on the deck never touch it, and the tower.
    const iron = { angle: 0, iron: true };
    addSolid({ x: s.position.x, z: s.position.z + s.side * 17, w: HALF * 2, d: LONG * 2 - 34, h: HIGH - 5, ...iron }); addSolid({ x: s.position.x, z: s.position.z - s.side * (LONG - 17), w: HALF * 1.45, d: 34, h: HIGH - 5, ...iron });
    addSolid({ x: s.position.x + s.side * TOWER.x, z: s.position.z + s.side * TOWER.z, w: TOWER.w, d: TOWER.d, h: HIGH + 22, ...iron });
    // Small lamps along the edges and the landing line.
    const base = i * (LAMPS + SMALL) + LAMPS; let n = 0;
    const put = (x, z, size, one) => { place.set(x, HIGH + 0.35, z).applyMatrix4(turn); lamps.setMatrixAt(base + n, matrix.makeScale(size, size, size).setPosition(place)); lamps.setColorAt(base + n, one); n++; };
    for (let k = 0; -LONG + 36 + k * 15.2 < LONG; k++) for (const x of [-HALF + 0.6, HALF - 0.6]) put(x, -LONG + 36 + k * 15.2, 0.4, color.blue);
    for (let k = 0; k < 14; k++) for (const x of [-14.6, 14.6]) put(MIDDLE + x, LONG - 12 - k * 21, 0.32, color.white);
    for (let k = 0; k < 8; k++) put(MIDDLE - 14 + k * 4, LONG - 0.6, 0.45, color.green);
    s.turn = turn;
  });
  scene.traverse((part) => { if (part.material === steel) part.receiveShadow = true; });

  // ---------- The way down ----------
  // How the pilot comes in: null, or the angle and the words.
  function way_down(s, p) {
    const back = v(s, p.z) - (LONG - SETTINGS.touch), aside = Math.abs(u(s, p.x) - MIDDLE);
    if (back < 60 || back > SETTINGS.guide || aside > 60 + back * 0.4) return null;
    const angle = radToDeg(Math.atan2(p.y - HIGH - 2, back)), off = angle - SETTINGS.slope;
    return { back, angle, off, state: Math.abs(off) < SETTINGS.good + Math.max(0, 300 - back) * 0.012 ? 'good' : off > 0 ? 'high' : 'low' };
  }

  // ---------- Every frame ----------
  function update(dt, clock, camera, screenHeight, pilot, threat, drones, explosion, sound) {
    time.value = clock % 3600;
    const pixel = 2 * Math.tan(degToRad(camera.fov / 2)) / screenHeight;
    ships.forEach((s, i) => {
      s.dish.rotation.y = clock * 1.4 + i;
      s.down = way_down(s, pilot);
      // The board with the lights: a green row, and a ball that is above it, on it, or below it.
      place.set(BOARD[0], HIGH + 4, BOARD[1]).applyMatrix4(s.turn);
      const far = place.distanceTo(camera.position), size = Math.max(0.55, pixel * 2.2 * far), gap = size * 2.6, off = s.down ? clamp(s.down.off / 2.2, -1, 1) * gap * 2.6 : 0, show = s.down && far < SETTINGS.guide;
      for (let k = 0; k < LAMPS; k++) {
        const ball = k === LAMPS - 1, x = ball ? 0 : (k < 4 ? k - 5 : k - 2) * gap, one = ball ? s.down && s.down.state === 'good' ? color.green : s.down && s.down.state === 'low' ? color.red : color.yellow : color.green, big = show ? (ball ? size * 1.7 : size * 0.8) : 0;
        lamps.setMatrixAt(i * (LAMPS + SMALL) + k, matrix.makeScale(big, big, big).setPosition(place.x + x * s.side, place.y + gap * 2.8 + (ball ? off : 0), place.z)); lamps.setColorAt(i * (LAMPS + SMALL) + k, one);
      }
      defend(s, dt, threat, drones, explosion, sound);
    });
    lamps.instanceMatrix.needsUpdate = true; lamps.instanceColor.needsUpdate = true;
  }
  // The guns shoot at hunters that come near. Everybody sees the shots; only the browser that flies the hunter counts them.
  const muzzle = vector();
  function defend(s, dt, threat, drones, explosion, sound) {
    const G = SETTINGS.guns, all = [...threat.hunters, ...threat.others]; s.wait -= dt;
    if (!s.target || s.target.gone || !all.includes(s.target) || s.target.position.distanceTo(s.position) > G.range) {
      s.target = null; s.burst = 0; let best = G.range;
      for (const h of all) { const far = h.position.distanceTo(s.position); if (!h.gone && !h.leaving && far < best) { best = far; s.target = h; } }
    }
    const t = s.target;
    s.guns.forEach((g) => {
      let turn = s.heading, up = 0.15;
      if (t) { way.subVectors(t.position, g.group.position); turn = Math.atan2(-way.x, -way.z); up = clamp(Math.atan2(way.y, Math.hypot(way.x, way.z)), -0.1, 1.3); }
      const by = Math.atan2(Math.sin(turn - g.turn), Math.cos(turn - g.turn)); g.turn += by * (1 - Math.exp(-3 * dt)); g.up = damp(g.up, up, 4, dt); g.group.rotation.y = g.turn; g.barrel.rotation.x = g.up;
    });
    if (!t) return;
    if (s.burst > 0) {
      if ((s.gap -= dt) > 0) return;
      s.gap = G.gap; s.burst--;
      const g = s.guns.reduce((a, b) => (a.group.position.distanceTo(t.position) < b.group.position.distanceTo(t.position) ? a : b));
      muzzle.set(0, 0, -7).applyEuler(g.barrel.rotation).add(g.barrel.position).applyEuler(g.group.rotation).add(g.group.position);
      threat.tracer(muzzle, t, G.miss, s); if (s.burst % 2 === 0) sound.play('cannon', { place: g.group.position, loud: 0.8, rate: 1.1 });
      if (!s.burst && threat.hunters.includes(t)) {
        t.hurt = (t.hurt || 0) + G.power; explosion.chip(t.position, way.copy(t.velocity), true);
        if (t.hurt >= t.bullets) { explosion.burst(t.position, way.copy(t.velocity).multiplyScalar(0.5), true); if (drones.list.includes(t)) drones.remove(t); threat.shot(t, false); s.target = null; }
      }
    } else if (s.wait <= 0) { s.wait = G.every; s.burst = G.burst; s.gap = 0; }
  }

  // ---------- A little help to the middle of the deck ----------
  // free: the pilot does not steer to the side now. From both ends of the ship. Only the direction is helped, never the height.
  const face = new THREE.Euler(0, 0, 0, 'YXZ'), UP = vector(0, 1, 0), twist = new THREE.Quaternion();
  function line_up(dt, plane, free) {
    if (!free || plane.position.x > 0) return 0;
    const H = SETTINGS.line, p = plane.position, s = nearest(p); face.setFromQuaternion(plane.quaternion);
    const to = Math.cos(face.y - s.heading) >= 0 ? 1 : -1, back = to * v(s, p.z) - LONG, aside = to * (u(s, p.x) - MIDDLE), ahead = s.heading + (to < 0 ? Math.PI : 0);
    if (back > H.from || back < -LONG * 2 + 40 || Math.abs(aside) > 45 + Math.max(0, back) * 0.35 || p.y - HIGH > Math.min(H.over, 25 + Math.max(0, back + 95) * 0.16)) return 0;
    const wish = ahead + clamp(Math.atan2(aside, Math.max(160, back * 0.6)), -0.35, 0.35), off = Math.atan2(Math.sin(wish - face.y), Math.cos(wish - face.y));
    if (Math.abs(off) > H.most) return 0;
    const strong = clamp((H.from - back) / 500, 0, 1);
    plane.quaternion.premultiply(twist.setFromAxisAngle(UP, clamp(off * 1.2, -H.turn, H.turn) * strong * dt));
    face.setFromQuaternion(plane.quaternion); face.z *= Math.exp(-H.level * strong * dt); plane.quaternion.setFromEuler(face);
    return strong;
  }

  // ---------- Two planes on one deck ----------
  // A plane that stands too close to a friend is pulled a little along the deck. mates: [{ position, id }].
  function apart(dt, position, mates, me) {
    const s = deck(position); if (!s) return;
    for (const mate of mates) {
      if (!deck(mate.position) || Math.hypot(mate.position.x - position.x, mate.position.z - position.z) > SETTINGS.crowd) continue;
      const by = position.z - mate.position.z, to = Math.abs(by) > 1 ? Math.sign(by) : String(me) < String(mate.id) ? 1 : -1, z = position.z + to * 5 * dt;
      if (Math.abs(v(s, z)) < LONG - 30) position.z = z; else position.x += (u(s, mate.position.x) > MIDDLE ? -1 : 1) * s.side * 4 * dt * (Math.abs(u(s, position.x)) < HALF - 14 ? 1 : 0);
    }
  }

  // ---------- Signs on the screen ----------
  const holder = document.getElementById('marks'), seen = vector();
  for (const s of ships) { const e = document.createElement('div'); e.className = 'friend'; e.hidden = true; e.innerHTML = `<i></i><span dir="${language.dir}"></span>`; holder.append(e); s.sign = e; s.words = ''; }
  function mark(camera, hidden, busy) { // busy: the ship that has the big target now (see guide.js)
    for (const s of ships) {
      seen.set(TOWER.x, HIGH + 52, TOWER.z).applyMatrix4(s.turn); const far = seen.distanceTo(camera.position);
      seen.applyMatrix4(camera.matrixWorldInverse); const behind = seen.z > -1; seen.applyMatrix4(camera.projectionMatrix);
      const show = !hidden && s !== busy && !behind && far < SETTINGS.sign && far > 160 && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92;
      if (s.sign.hidden === show) s.sign.hidden = !show;
      if (!show) continue;
      const words = `${TEXT.name(s.n)} · ${far < 1000 ? tr`${Math.round(far / 10) * 10} מ'` : tr`${(far / 1000).toFixed(1)} ק"מ`}`;
      if (s.words !== words) s.sign.lastChild.textContent = s.words = words;
      s.sign.style.transform = `translate(${((seen.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - seen.y) / 2 * innerHeight).toFixed(1)}px)`; s.sign.firstChild.style.transform = 'rotate(3.14rad)';
    }
  }

  return { SETTINGS, TEXT, ships, deck, inside, beside, nearest, u, v, update, mark, apart, line_up };
};
