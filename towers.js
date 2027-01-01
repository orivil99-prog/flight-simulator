// The tall towers: a canyon of towers in the south near the beach, a business quarter in the east, and a few alone.
// Some have a real opening to fly through. Every tower is made of simple boxes and round pieces, and the plane hits exactly
// the same pieces that are drawn. createTowers is used while the city is built (see city.js), createSkyline while flying.
window.createTowers = function createTowers(parts) {
  'use strict';
  const { frameAt, STREETS, AVENUES, STREET_HALF, addSolid, add, copies, unitBox, Paint } = parts;
  const WHITE = 0xf4f3ef, SAND = 0xe6d9c2, BLUE = 0xb9d3e2, DARK = 0x6d7f8d, ROSE = 0xd9b7a5, GREEN = 0xa9c9bd, CONCRETE = 0xb8b4ab, YELLOW = 0xf2b81c, STEEL = 0x8a9199;
  const list = [], openings = [];

  // ---------- The shapes. x and z are metres from the middle of the tower, y from the ground ----------
  const box = (x, z, low, high, w, d, color, skin = 'glass', turn = 0) => ({ x, z, low, high, w, d, color, skin, turn });
  const round = (x, z, low, high, w) => ({ x, z, low, high, w, d: w, color: WHITE, skin: 'round', turn: 0, shape: 'round' });
  const slices = (h, step, make) => { const n = Math.round(h / step); return Array.from({ length: n }, (_, i) => make(i / n, i * h / n, (i + 1) * h / n, i)); };
  const SHAPES = {
    twist: ({ h, w, color }) => slices(h, 10.6, (t, a, b) => box(0, 0, a, b, w * (1 - 0.18 * t), w * (1 - 0.18 * t), color, 'glass', t * 1.75)),
    steps: ({ h, w, color }) => [[1, 0.34], [0.78, 0.58], [0.58, 0.78], [0.36, 0.93], [0.1, 1]].map(([part, top], i, all) => box(0, 0, i ? all[i - 1][1] * h : 0, top * h, w * part, w * part, i === 4 ? STEEL : color, i === 4 ? 'plain' : 'glass')),
    round: ({ h, w }) => [round(0, 0, 0, h * 0.9, w), round(0, 0, h * 0.9, h * 0.925, w * 1.22), round(0, 0, h * 0.925, h, w * 0.6)],
    sail: ({ h, w, d, color }) => slices(h, 9.2, (t, a, b) => { const wide = w * (0.34 + 0.66 * Math.sqrt(1 - t * t * 0.96)); return box((wide - w) / 2, 0, a, b, wide, d * (1 - 0.35 * t), color); }),
    plain: ({ h, w, d, color }) => [box(0, 0, 0, h, w, d, color), box(0, 0, h, h + 9, w * 0.5, d * 0.5, STEEL, 'plain')],
    // A tower that is still being built: finished below, open floors above, and a crane.
    crane: ({ h, w, color }) => {
      const half = h * 0.55, all = [box(0, 0, 0, half, w, w, color), box(0, 0, half, h, w * 0.34, w * 0.34, CONCRETE, 'plain')];
      for (let y = half + 7; y < h; y += 7) all.push(box(0, 0, y, y + 0.7, w, w, CONCRETE, 'plain'));
      for (const x of [-1, 1]) for (const z of [-1, 1]) all.push(box(x * (w / 2 - 1), z * (w / 2 - 1), half, h - 4, 1.4, 1.4, CONCRETE, 'plain'));
      const m = w / 2 + 5; all.push(box(m, 0, 0, h + 42, 3, 3, YELLOW, 'plain'), box(m - 22, 0, h + 36, h + 39, 84, 2.2, YELLOW, 'plain'), box(m + 17, 0, h + 30, h + 37, 6, 5, CONCRETE, 'plain'), box(m, 0, h + 42, h + 54, 1.4, 1.4, YELLOW, 'plain'));
      return all;
    },
    // A wide tower with a round hole. The hole looks along x.
    ring: ({ h, w, d, hole, y, color }) => {
      const r = hole / 2, all = [box(0, 0, 0, y - r, d, w, color), box(0, 0, y + r, h, d, w, color)], n = Math.round(hole / 3.6);
      for (let i = 0; i < n; i++) {
        const a = -r + i * hole / n, b = a + hole / n, near = Math.min(Math.abs(a), Math.abs(b)), open = Math.sqrt(r * r - (a * b < 0 ? 0 : near * near)), wide = w / 2 - open;
        for (const s of [-1, 1]) all.push(box(0, s * (open + wide / 2), y + a, y + b, d, wide, color));
      }
      return all;
    },
    // Two legs and a beam. low: where the opening begins.
    gate: ({ h, w, d, hole, low = 0, top, color }) => { const leg = (w - hole) / 2, all = [-1, 1].map((s) => box(0, s * (hole + leg) / 2, 0, h, d, leg, color)); all.push(box(0, 0, top, h, d, hole, color)); if (low) all.push(box(0, 0, 0, low, d, hole, color)); return all; }
  };

  // ---------- Where they stand, on the plan of the city ----------
  function place(type, u, v, more) {
    const pieces = SHAPES[type](more), reach = pieces.reduce(([a, b], p) => { const r = p.turn ? Math.hypot(p.w, p.d) / 2 : 0; return [Math.max(a, Math.abs(p.x) + (r || p.w / 2)), Math.max(b, Math.abs(p.z) + (r || p.d / 2))]; }, [0, 0]);
    if (type === 'crane') reach[0] = more.w / 2 + 9;
    // Never on a main street.
    if (!more.fixed) for (const [at, half] of AVENUES) if (Math.abs(u - at) < half + reach[0] + 6) u = at + Math.sign(u - at || 1) * (half + reach[0] + 6);
    for (const at of STREETS) if (Math.abs(v - at) < STREET_HALF + reach[1] + 14) v = at + Math.sign(v - at || 1) * (STREET_HALF + reach[1] + 14);
    const frame = frameAt(u, v), cos = Math.cos(frame.angle), sin = Math.sin(frame.angle), top = Math.max(...pieces.map((p) => p.high));
    const at = (x, z) => [frame.x + x * cos + z * sin, frame.z - x * sin + z * cos];
    const one = { type, u, v, x: frame.x, z: frame.z, angle: frame.angle, reach, top, at, pieces };
    list.push(one); return one;
  }
  // along: 'x' = through it from west to east, 'z' = from north to south.
  function opening(tower, { x = 0, z = 0, y, wide, high, circle = false, along = 'x', deep }) {
    const [ox, oz] = tower.at(x, z), angle = tower.angle + (along === 'x' ? 0 : Math.PI / 2);
    openings.push({ id: openings.length, x: ox, y, z: oz, angle, wide, high, circle, deep, level: wide > 60 ? 0 : wide > 40 ? 1 : 2 });
  }
  const MIDDLE = AVENUES[3][0], from = STREETS.findIndex((v) => v > 3280);
  const pairs = [[0, 0.27, 70, 0], [0, 0.73, 70, 1], [1, 0.27, 70, 0], [1, 0.73, 70, 2], [2, 0.3, 50, 3]];
  const looks = [['twist', 210, 38, BLUE], ['plain', 190, 40, SAND], ['plain', 235, 42, WHITE], ['plain', 235, 42, DARK], ['steps', 330, 46, WHITE], ['round', 250, 42], ['plain', 280, 44, GREEN], ['plain', 280, 44, GREEN], ['plain', 200, 46, ROSE], ['plain', 200, 46, ROSE]];
  pairs.forEach(([k, t, gap, bridge], i) => {
    const v = STREETS[from + k] + (STREETS[from + k + 1] - STREETS[from + k]) * t, both = [-1, 1].map((s, n) => { const [type, h, w, color] = looks[i * 2 + n]; return place(type, MIDDLE + s * (gap / 2 + (type === 'twist' ? w * 0.71 : w / 2)), v, { h, w, d: w, color, fixed: true }); });
    if (!bridge) return;
    // The bridges hang on the west tower.
    const [west, east] = both, x = (east.x - west.x) * Math.cos(west.angle) - (east.z - west.z) * Math.sin(west.angle), z = (east.x - west.x) * Math.sin(west.angle) + (east.z - west.z) * Math.cos(west.angle);
    const beam = (low, high) => west.pieces.push(box(x / 2, z / 2, low, high, x - 38, 13, WHITE, 'glass'));
    const inside = (low, high) => opening(west, { x: x / 2, z: z / 2, y: (low + high) / 2, wide: gap, high: high - low, along: 'z', deep: 13 });
    if (bridge === 1) { beam(150, 162); inside(12, 150); }
    if (bridge === 2) { beam(95, 107); beam(185, 197); inside(107, 185); }
    if (bridge === 3) { beam(100, 111); inside(12, 100); }
  });
  // The business quarter.
  const ring = place('ring', 3925, 1120, { h: 300, w: 116, d: 34, hole: 72, y: 170, color: BLUE }); opening(ring, { y: 170, wide: 72, high: 72, circle: true, deep: 34 });
  const gate = place('gate', 4400, 1160, { h: 230, w: 140, d: 44, hole: 70, top: 165, color: WHITE }); opening(gate, { y: 88, wide: 70, high: 154, deep: 44 });
  place('crane', 3475, 980, { h: 250, w: 40, color: GREEN });
  place('twist', 3475, 1560, { h: 420, w: 50, color: DARK });
  const needle = place('ring', 3925, 1800, { h: 340, w: 84, d: 24, hole: 38, y: 215, color: ROSE }); opening(needle, { y: 215, wide: 38, high: 38, circle: true, deep: 24 });
  place('round', 4400, 1780, { h: 380, w: 52 });
  place('steps', 3925, 2330, { h: 450, w: 66, color: SAND });
  const slit = place('gate', 3475, 2200, { h: 270, w: 104, d: 26, hole: 36, low: 110, top: 205, color: DARK }); opening(slit, { y: 157.5, wide: 36, high: 95, deep: 26 });
  place('sail', 4400, 2360, { h: 330, w: 70, d: 34, color: WHITE });
  // Alone, north of the middle and in the south.
  place('sail', 1600, -3420, { h: 260, w: 62, d: 30, color: BLUE });
  const twin = place('gate', 2020, -3050, { h: 230, w: 120, d: 32, hole: 48, low: 70, top: 160, color: SAND }); opening(twin, { y: 115, wide: 48, high: 90, deep: 32 });
  place('twist', 2450, -3520, { h: 300, w: 42, color: WHITE });
  place('round', 1600, -2820, { h: 200, w: 44 });
  place('steps', 2020, 3560, { h: 350, w: 56, color: BLUE });
  const small = place('ring', 2450, 4240, { h: 260, w: 88, d: 28, hole: 52, y: 140, color: GREEN }); opening(small, { y: 140, wide: 52, high: 52, circle: true, deep: 28 });

  // Is this place free of towers? more: half the size of whatever wants to stand there.
  function clear(x, z, more) {
    return !list.some((t) => {
      const dx = x - t.x, dz = z - t.z; if (Math.abs(dx) + Math.abs(dz) > 400) return false;
      const cos = Math.cos(t.angle), sin = Math.sin(t.angle);
      return Math.abs(dx * cos - dz * sin) < t.reach[0] + 5 + more && Math.abs(dx * sin + dz * cos) < t.reach[1] + 5 + more;
    });
  }

  function build(towerMaterial, plainMaterial, roundMaterial, mirrored) {
    const groups = new Map(), plaza = new Paint();
    for (const t of list) {
      const key = `${t.z < 0 ? 'n' : t.u > 3000 ? 'e' : t.u < 1200 ? 'c' : 's'}`;
      if (!groups.has(key)) groups.set(key, { glass: [], plain: [], round: [] });
      const group = groups.get(key), [a, b] = t.reach;
      plaza.grid(1, 1, (s, k) => t.at((s * 2 - 1) * (a + 5), (k * 2 - 1) * (b + 5)), 0xd0c9bb);
      for (const p of t.pieces) {
        const [x, z] = t.at(p.x, p.z), angle = t.angle + p.turn;
        addSolid({ x, z, angle, w: p.w, d: p.d, low: p.low, h: p.high, shape: p.shape, tall: t });
        if (p.skin === 'round') group.round.push({ ...p, x, z }); else group[p.skin].push([x, p.low, z, angle, p.w, p.high - p.low, p.d, p.color]);
      }
    }
    const put = (mesh) => { if (mesh) { add(mesh).userData.shadow = 9000; mirrored.push(mesh); } };
    for (const { glass, plain, round: columns } of groups.values()) {
      put(copies(unitBox, towerMaterial, glass)); put(copies(unitBox, plainMaterial, plain));
      if (!columns.length) continue;
      const position = [], normal = [], facade = [], N = 40;
      for (const { x, z, w, low, high } of columns) {
        const r = w / 2, h = high - low, around = Math.PI * w, point = (k) => [Math.sin(k / N * Math.PI * 2), Math.cos(k / N * Math.PI * 2)];
        for (let k = 0; k < N; k++) {
          const [a, b] = [point(k), point(k + 1)];
          for (const [c, y, s] of [[a, 0, 0], [b, 0, 1], [a, h, 0], [a, h, 0], [b, 0, 1], [b, h, 1]]) { position.push(x + c[0] * r, low + y, z + c[1] * r); normal.push(c[0], 0, c[1]); facade.push((k + s) / N * around, y, h, around); }
          for (const [y, up, order] of [[h, 1, [[0, 0], a, b]], [0, -1, [[0, 0], b, a]]]) for (const c of order) { position.push(x + c[0] * r, low + y, z + c[1] * r); normal.push(0, up, 0); facade.push(0, y, h, 1); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('facade', new THREE.Float32BufferAttribute(facade, 4)); g.computeBoundingSphere();
      put(new THREE.Mesh(g, roundMaterial));
    }
    add(plaza.mesh(-13.5));
  }
  return { list, openings, clear, build };
};

// The lights of the towers, the money for flying through an opening, and the warning when a tower is straight ahead.
window.createSkyline = function createSkyline(parts) {
  'use strict';
  const { scene, city, plane, money, landing, sound } = parts;
  const SETTINGS = { prize: [75, 150, 250], warn: 4.5, least: 350 };     // dollars: easy, medium, hard; seconds and metres before a tower
  const TEXT = { through: tr`עפת דרך המגדל!`, first: tr`הפתחים המוארים במגדלים: טסים דרכם ומקבלים כסף`, ahead: tr`מגדל לפנים!` };
  const { list, openings } = city.skyline, vector = (...at) => new THREE.Vector3(...at);
  const bulb = new THREE.IcosahedronGeometry(1, 1), lamps = [];
  for (const t of list) { const top = t.pieces.reduce((a, b) => (b.high > a.high ? b : a)), [x, z] = t.at(top.x, top.z); lamps.push({ at: vector(x, t.top + 1.5, z), size: 1.5, red: true, phase: lamps.length * 0.37 }); }
  const COLORS = [0x4dff9a, 0xffc23a, 0xff4fd0].map((hex) => new THREE.Color(hex).multiplyScalar(1.5)), RED = new THREE.Color(0xff2010).multiplyScalar(4), DONE = new THREE.Color(0x9fb0bb).multiplyScalar(0.6);
  for (const o of openings) {
    const cos = Math.cos(o.angle), sin = Math.sin(o.angle), ring = [];
    if (o.circle) for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; ring.push([Math.sin(a) * (o.wide / 2 + 1.5), Math.cos(a) * (o.high / 2 + 1.5)]); }
    else { const n = Math.max(2, Math.round(o.high / 22)), m = Math.max(2, Math.round(o.wide / 18)); for (const s of [-1, 1]) for (let k = 0; k <= n; k++) ring.push([s * (o.wide / 2 + 1), (k / n - 0.5) * o.high]); for (let k = 1; k < m; k++) ring.push([(k / m - 0.5) * o.wide, o.high / 2 + 1]); }
    for (const [side, up] of ring) for (const face of [-1, 1]) { const f = face * (o.deep / 2 + 0.4); lamps.push({ at: vector(o.x + f * cos + side * sin, o.y + up, o.z - f * sin + side * cos), size: 1.9, opening: o }); }
  }
  const mesh = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ color: 0xffffff }), lamps.length); mesh.frustumCulled = false; mesh.castShadow = false; scene.add(mesh);
  const matrix = new THREE.Matrix4(), color = new THREE.Color(), before = vector(), spot = vector(), done = new Set();
  let ahead = 0, look = 0, beep = 0, told = false, started = false;

  function show(yes) { mesh.visible = yes; started = false; ahead = 0; }
  function reset() { done.clear(); started = false; ahead = 0; }
  function update(dt, clock, camera, flying, speed, forward) {
    lamps.forEach((lamp, i) => {
      const far = lamp.at.distanceTo(camera.position), least = far * (lamp.red ? 0.0034 : 0.0042);
      let s = far > 7000 ? 0 : Math.max(lamp.size, least); if (lamp.red && (clock * 0.7 + lamp.phase) % 1 > 0.55) s *= 0.001;
      matrix.makeScale(s, s, s).setPosition(lamp.at); mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, lamp.red ? RED : done.has(lamp.opening.id) ? DONE : color.copy(COLORS[lamp.opening.level]).multiplyScalar(0.75 + 0.35 * Math.sin(clock * 4 + lamp.at.y * 0.05)));
    });
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    ahead = Math.max(0, ahead - dt); beep -= dt;
    if (!flying) { started = false; return; }
    if (started) for (const o of openings) {
      const cos = Math.cos(o.angle), sin = Math.sin(o.angle), side = (p) => (p.x - o.x) * cos - (p.z - o.z) * sin, a = side(before), b = side(plane.position);
      if (a * b > 0 || a === b || Math.abs(a - b) > 80) continue;
      spot.lerpVectors(before, plane.position, a / (a - b)); const across = (spot.x - o.x) * sin + (spot.z - o.z) * cos, up = spot.y - o.y;
      if (o.circle ? Math.hypot(across, up) < o.wide / 2 : Math.abs(across) < o.wide / 2 && Math.abs(up) < o.high / 2) pass(o);
    }
    before.copy(plane.position); started = true;
    if (!told && openings.some((o) => Math.hypot(o.x - plane.position.x, o.z - plane.position.z) < 1400)) { told = true; landing.say(TEXT.first, 5); }
    if ((look -= dt) > 0 || plane.position.y > 470) return;
    look = 0.1;
    const reach = Math.max(SETTINGS.least, speed * SETTINGS.warn);
    for (let d = 25; d < reach; d += 14) { spot.copy(plane.position).addScaledVector(forward, d); if (spot.y < 5) break; if (city.solidAt(spot, 2)?.tall) { ahead = 0.4; if (beep <= 0) { beep = 0.55; sound.play('tick', { onScreen: true, rate: 0.7, loud: 1.6 }); } break; } }
  }
  function pass(o) {
    passed.push(o); if (done.has(o.id)) return;
    done.add(o.id); money.pay(TEXT.through, SETTINGS.prize[o.level]);
  }
  const passed = [];                                                // for the missions (see missions.js)
  return { SETTINGS, TEXT, openings, list, show, reset, update, passed, done, get ahead() { return ahead > 0; } };
};
