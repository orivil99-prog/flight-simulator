// The enemy land: Beirut and Mount Lebanon, from real heights (see beirut.js). Only the picture and the solid things are here;
// the targets are in enemy.js. It is built once, when somebody flies there for the first time. While it is shown, Tel Aviv is not drawn.
// x = 0 is the western tip of Beirut. North is -Z, like everywhere.
window.createLand = function createLand(parts) {
  'use strict';
  const { scene, materials, city, water, clouds } = parts, { combine, copies } = city.build, { clamp, smoothstep } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at);
  const D = window.BEIRUT, { step: STEP, wide: W, deep: H, x: X0, z: Z0 } = D, X1 = X0 + (W - 1) * STEP, Z1 = Z0 + (H - 1) * STEP, MAP = 2048;
  const random = materials.randomFrom(961);

  // ---------- From the real map to the game (the same rule as the script that made beirut.js) ----------
  const place = (lat, lon) => { const east = (lon - 35.4655) * 111320 * Math.cos(33.9 * Math.PI / 180); return [east < 8000 ? east : east < 18050 ? 8000 + (east - 8000) / 1.5 : 14700 + (east - 18050) / 2.8, (33.893 - lat) * 110930]; };
  const ROADS = [                                                    // [width, points]: the main roads
    [15, [33.785, 35.478], [33.803, 35.485], [33.822, 35.4975], [33.84, 35.4995], [33.858, 35.503], [33.872, 35.505], [33.886, 35.506], [33.8975, 35.511], [33.8975, 35.53], [33.8955, 35.545], [33.8935, 35.556], [33.899, 35.571], [33.914, 35.586], [33.93, 35.592], [33.945, 35.597], [33.9545, 35.601], [33.966, 35.611], [33.976, 35.619], [33.985, 35.633], [33.997, 35.645]],
    [11, [33.9015, 35.504], [33.902, 35.489], [33.9005, 35.478], [33.8975, 35.4715], [33.8905, 35.4735], [33.883, 35.4775], [33.874, 35.483], [33.862, 35.4845], [33.848, 35.4855], [33.836, 35.4895]],                       // along the sea
    [13, [33.89, 35.507], [33.876, 35.517], [33.865, 35.531], [33.855, 35.545], [33.846, 35.558], [33.834, 35.569], [33.819, 35.581], [33.808, 35.6], [33.804, 35.625], [33.8075, 35.655], [33.801, 35.7], [33.808, 35.757], [33.812, 35.82]],      // to Damascus
    [9, [33.867, 35.556], [33.862, 35.575], [33.8625, 35.6], [33.874, 35.613], [33.883, 35.626], [33.894, 35.663], [33.906, 35.707], [33.92, 35.74]], [9, [33.911, 35.584], [33.905, 35.615], [33.912, 35.645], [33.917, 35.679], [33.906, 35.707]],
    [9, [33.965, 35.61], [33.96, 35.635], [33.972, 35.66], [33.985, 35.69], [33.99, 35.74]], [10, [33.8955, 35.476], [33.8955, 35.49], [33.894, 35.505]], [10, [33.889, 35.483], [33.8885, 35.5], [33.8875, 35.52], [33.892, 35.54]], [10, [33.8765, 35.486], [33.8765, 35.505], [33.876, 35.517]],
    [9, [33.855, 35.545], [33.838, 35.535], [33.82, 35.515], [33.805, 35.5]], [9, [33.846, 35.558], [33.835, 35.595], [33.838, 35.64], [33.845, 35.69]], [8, [33.9, 35.6], [33.925, 35.625], [33.945, 35.655], [33.955, 35.7]]
  ].map(([wide, ...points]) => [wide, points.map((p) => place(...p))]);
  const TOWNS = [[33.862, 35.6, 700, 0.8], [33.883, 35.626, 800, 0.8], [33.806, 35.6, 900, 0.85], [33.8075, 35.655, 600, 0.7], [33.846, 35.56, 900, 0.8], [33.894, 35.663, 550, 0.6], [33.917, 35.679, 650, 0.7], [33.906, 35.707, 550, 0.6], [33.801, 35.7, 450, 0.55], [33.838, 35.64, 500, 0.5], [33.845, 35.69, 450, 0.5], [33.905, 35.62, 550, 0.6],
    [33.925, 35.625, 450, 0.55], [33.96, 35.635, 600, 0.65], [33.972, 35.66, 450, 0.55], [33.955, 35.7, 400, 0.5], [33.985, 35.69, 450, 0.5], [33.82, 35.545, 700, 0.7], [33.8, 35.55, 650, 0.6], [33.93, 35.7, 350, 0.45], [33.92, 35.74, 350, 0.4], [33.99, 35.74, 350, 0.4]].map(([a, b, r, much]) => [...place(a, b), r, much]);
  const AIRFIELD = { x: 1950, z0: 6650, z1: 9150, half: 30, y: 7, area: [1620, 2820, 6450, 9350] };                        // the runway points north and south, like the longest real one
  const PORT = { y: 4, quay: [4050, 7350, -1330, -820], piers: [[4700, 90], [5450, 110], [6250, 100]], out: -1880, wall: [[3650, -1750], [4300, -2280], [7000, -2620], [7450, -2560]] };
  const DEPOT = { y: 5, area: [8010, 9210, -620, 160] };
  const TUNNEL = { x: 11270, z: 2749, turn: 1.35, long: 900, y: 582, wide: 66, high: 46, hall: 300, hallWide: 150, hallHigh: 74, out: 90 };   // through a real ridge; hall: the factory in the middle

  // ---------- The heights ----------
  const heights = new Float32Array(W * H);
  { const raw = atob(D.heights); for (let i = 0; i < W * H; i++) { const n = raw.charCodeAt(i * 2) | raw.charCodeAt(i * 2 + 1) << 8; heights[i] = (n > 32767 ? n - 65536 : n) / 2; } }
  const flat = (x0, x1, z0, z1, y, soft) => {                         // a level place, with soft edges
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = X0 + i * STEP, z = Z0 + j * STEP, away = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1)); if (away < soft + STEP) { const k = 1 - smoothstep(away, STEP * 0.8, soft + STEP); heights[j * W + i] += (y - heights[j * W + i]) * k; }
    }
  };
  function high(x, z) {
    const u = clamp((x - X0) / STEP, 0, W - 1.001), v = clamp((z - Z0) / STEP, 0, H - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = j * W + i;
    // The same two triangles as in the picture.
    const p = heights[n], q = heights[n + 1], r = heights[n + W], s = heights[n + W + 1]; return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b);
  }
  // The highest place near here, made level: for a radar, a battery or a fortress.
  function summit(x, z, reach, pad = 60) {
    let best = [x, z], top = -1e9; for (let a = -reach; a <= reach; a += 36) for (let b = -reach; b <= reach; b += 36) { const y = high(x + a, z + b); if (Math.hypot(a, b) <= reach && y > top) { top = y; best = [x + a, z + b]; } }
    const y = Math.round(top) - 4; flat(best[0] - pad, best[0] + pad, best[1] - pad, best[1] + pad, y, 90); return vector(best[0], high(...best), best[1]);
  }
  flat(3700, 7700, -2700, -1500, -14, 60); flat(...PORT.quay, PORT.y, 30); flat(...AIRFIELD.area, AIRFIELD.y, 260); flat(...DEPOT.area, DEPOT.y, 90);
  const SPOTS = {
    radar: [summit(7650, 5350, 420), summit(9950, -1500, 450), summit(11900, -4300, 450)],
    missiles: [summit(11900, -6100, 330), summit(12700, -7450, 380), summit(13800, -5450, 380), summit(14850, -6750, 420)],
    fort: summit(13000, -1900, 700, 190),
    pads: [[2500, 3750], [4500, 2500], [5500, 8000]].map(([x, z]) => { const y = Math.round(high(x, z)); flat(x - 75, x + 75, z - 75, z + 75, y, 130); return vector(x, y, z); })      // where a helicopter can land (see ops.js)
  };
  let gentle = false;                                                // a helicopter may touch the ground at those places

  // ---------- The tunnel ----------
  const T = { cos: Math.cos(TUNNEL.turn), sin: Math.sin(TUNNEL.turn) };
  const into = (x, z) => { const dx = x - TUNNEL.x, dz = z - TUNNEL.z; return [dx * T.cos - dz * T.sin, dx * T.sin + dz * T.cos]; };     // across, along
  const outOf = (across, along, y = 0) => vector(TUNNEL.x + across * T.cos + along * T.sin, TUNNEL.y + y, TUNNEL.z - across * T.sin + along * T.cos);
  const LONG = TUNNEL.long / 2 + TUNNEL.out;
  // 0: not here; 1: open air inside; 2: its walls.
  function tube(x, y, z, m) {
    const [a, b] = into(x, z), side = Math.abs(a), far = Math.abs(b), up = y - TUNNEL.y; if (far > LONG || side > TUNNEL.hallWide / 2 + 6 || up < -8 || up > TUNNEL.hallHigh + 6) return 0;
    const hall = far < TUNNEL.hall / 2, w = (hall ? TUNNEL.hallWide : TUNNEL.wide) / 2, h = hall ? TUNNEL.hallHigh : TUNNEL.high;
    if (side < w - m && up > m && up < h - m && (!hall || far < TUNNEL.hall / 2 - m || (side < TUNNEL.wide / 2 - m && up < TUNNEL.high - m))) return 1;
    return side < w + 6 && up < h + 6 ? 2 : 0;
  }

  // ---------- Solid things ----------
  const CELL = 100, grid = new Map(), GROUND = { iron: true, h: 0, land: true }, WALL = { iron: true, h: 0, land: true };
  function solid(s) {
    s.iron = true; const r = Math.hypot(s.w, s.d) / 2 + 3; for (let i = Math.floor((s.x - r) / CELL); i <= Math.floor((s.x + r) / CELL); i++) for (let j = Math.floor((s.z - r) / CELL); j <= Math.floor((s.z + r) / CELL); j++) { const key = i * 10000 + j; if (grid.has(key)) grid.get(key).push(s); else grid.set(key, [s]); }
    return s;
  }
  function solidAt({ x, y, z }, margin) {
    if (Math.abs(x - TUNNEL.x) < 620 && Math.abs(z - TUNNEL.z) < 400) { const t = tube(x, y, z, margin); if (t === 1) return undefined; if (t === 2) { WALL.h = y; return WALL; } }
    const ground = high(x, z); if (ground > 0.5 && y < ground + margin * 0.8 && !(gentle && y > ground + 0.6 && SPOTS.pads.some((p) => Math.hypot(x - p.x, z - p.z) < 60))) { GROUND.h = ground; return GROUND; }
    const near = grid.get(Math.floor(x / CELL) * 10000 + Math.floor(z / CELL));
    return near && near.find((s) => { if (y > s.h + margin || y < (s.low ?? -1e9) - margin) return false; const dx = x - s.x, dz = z - s.z, cos = Math.cos(s.angle), sin = Math.sin(s.angle); return Math.abs(dx * cos - dz * sin) < s.w / 2 + margin && Math.abs(dx * sin + dz * cos) < s.d / 2 + margin; });
  }
  // Is there a mountain between two places?
  const spot = vector();
  function hidden(from, to) { const n = Math.ceil(from.distanceTo(to) / 90); for (let i = 1; i < n; i++) { spot.lerpVectors(from, to, i / n); if (high(spot.x, spot.z) > spot.y) return true; } return false; }

  // ---------- Where the town is thick ----------
  const box = (x, z, [x0, x1, z0, z1], more = 0) => x > x0 - more && x < x1 + more && z > z0 - more && z < z1 + more;
  const fields = [place(33.8715, 35.5105), place(33.8605, 35.492)];                                                       // the pine forest, and the golf course
  function town(x, z, y = high(x, z)) {
    if (y < 1.6 || box(x, z, AIRFIELD.area, 60) || box(x, z, DEPOT.area, 40) || box(x, z, PORT.quay, 10) || Math.hypot(x - fields[0][0], z - fields[0][1]) < 520 || Math.hypot(x - fields[1][0], z - fields[1][1]) < 480) return 0;
    if (SPOTS.pads.some((p) => Math.hypot(x - p.x, z - p.z) < 560)) return 0;        // open ground: the cars can be seen
    for (const list of [SPOTS.radar, SPOTS.missiles, [SPOTS.fort]]) for (const p of list) if (Math.hypot(x - p.x, z - p.z) < 330) return 0;     // nobody lives near the targets
    let much = 0;
    if (x < 9200 && z > -1400 && z < 7600) much = 1 - smoothstep(y, 90, 210); else if (z >= 7600 && x < 5200) much = 0.65 * (1 - smoothstep(y, 60, 170)); else if (z <= -1400) much = 0.8 * (1 - smoothstep(y, 45, 130)) * (1 - smoothstep(-z, 11200, 12600));
    for (const [a, b, r, m] of TOWNS) { const far = Math.hypot(x - a, z - b); if (far < r) much = Math.max(much, m * (1 - smoothstep(far, r * 0.35, r))); }
    return much;
  }

  // ---------- Building all of it, once ----------
  const group = new THREE.Group(); group.visible = false; let built = false, on = false, shore = null, trees = null, lampTime = 0; const mirrored = [], chunks = [];
  // For every place on the map: the nearest road, the town, sand, and paved ground.
  function paintMap() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = MAP; const g = canvas.getContext('2d', { willReadFrequently: true }), sx = MAP / (X1 - X0), sz = MAP / (Z1 - Z0), bytes = new Uint8Array(MAP * MAP * 4), at = ([x, z]) => [(x - X0) * sx, (z - Z0) * sz];
    const take = (channel) => { const { data } = g.getImageData(0, 0, MAP, MAP); for (let i = channel, j = 0; i < bytes.length; i += 4, j += 4) bytes[i] = data[j]; g.fillStyle = '#000'; g.fillRect(0, 0, MAP, MAP); };
    g.fillStyle = '#000'; g.fillRect(0, 0, MAP, MAP); g.lineCap = g.lineJoin = 'round';
    for (let k = 1; k <= 24; k++) { const v = Math.round(k / 24 * 255); g.strokeStyle = `rgb(${v},${v},${v})`; for (const [wide, points] of ROADS) { g.lineWidth = 2 * (72 * (1 - k / 24) + (wide - 10) * 0.6 + 3) * sx; g.beginPath(); curve(points).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.stroke(); } }
    take(0);
    const n = 512, small = document.createElement('canvas'); small.width = small.height = n; const s = small.getContext('2d'), image = s.createImageData(n, n);
    for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i += 4) { image.data[i] = 255 * town(X0 + (k + 0.5) / n * (X1 - X0), Z0 + (j + 0.5) / n * (Z1 - Z0)); image.data[i + 3] = 255; }
    s.putImageData(image, 0, 0); g.drawImage(small, 0, 0, MAP, MAP); take(1);
    g.strokeStyle = g.fillStyle = '#fff'; g.filter = 'blur(2px)'; g.lineWidth = 170 * sx; g.beginPath(); [[33.8835, 35.477], [33.877, 35.4795], [33.868, 35.4815], [33.858, 35.4815], [33.848, 35.482]].map((p) => place(...p)).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.stroke();     // the sandy beach south of the rocks
    g.lineWidth = 110 * sx; g.beginPath(); [[33.812, 35.479], [33.8, 35.479], [33.79, 35.474]].map((p) => place(...p)).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.stroke(); take(2); g.filter = 'none';
    const rect = ([x0, x1, z0, z1]) => { const [a, b] = at([x0, z0]), [c, d] = at([x1, z1]); g.fillRect(a, b, c - a, d - b); }; g.fillStyle = '#fff'; rect(PORT.quay); rect([DEPOT.area[0] + 60, DEPOT.area[1] - 60, DEPOT.area[2] + 40, DEPOT.area[3] - 40]); g.fillStyle = '#999'; for (const p of [...SPOTS.radar, ...SPOTS.missiles]) rect([p.x - 45, p.x + 45, p.z - 45, p.z + 45]); rect([SPOTS.fort.x - 170, SPOTS.fort.x + 170, SPOTS.fort.z - 170, SPOTS.fort.z + 170]); take(3);
    const texture = new THREE.DataTexture(bytes, MAP, MAP); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = materials.anisotropy; texture.needsUpdate = true; return texture;
  }
  // A soft line through the points.
  function curve(points) { const line = new THREE.CatmullRomCurve3(points.map(([x, z]) => vector(x, 0, z)), false, 'centripetal'); return line.getPoints(points.length * 12).map((p) => [p.x, p.z]); }
  const lines = ROADS.map(([wide, points]) => [wide, curve(points)]);
  const roadGrid = new Set(); for (const [wide, line] of lines) for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], n = Math.ceil(Math.hypot(c - a, d - b) / 12); for (let k = 0; k <= n; k++) for (const s of [[0, 0], [wide, 0], [-wide, 0], [0, wide], [0, -wide], [wide + 8, wide + 8], [-wide - 8, -wide - 8], [wide + 8, -wide - 8], [-wide - 8, wide + 8]]) roadGrid.add(`${Math.floor((a + (c - a) * k / n + s[0]) / 15)},${Math.floor((b + (d - b) * k / n + s[1]) / 15)}`); }
  const onRoad = (x, z) => roadGrid.has(`${Math.floor(x / 15)},${Math.floor(z / 15)}`);

  const BLOCK = 88;                                                // from street to street, metres
  function ground(map) {
    const make = (cut) => materials.extend(new THREE.MeshStandardMaterial({ stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }), cut ? 'land-cut' : 'land', {
      uniforms: { landPaint: { value: map } }, vertexHead: 'varying vec3 vLand; varying vec3 vLean;', vertex: 'vLand = position; vLean = normal;',
      head: `varying vec3 vLand; varying vec3 vLean; uniform sampler2D landPaint;
        float landRandom(vec2 p) { return fract(sin(dot(mod(p, 1024.0), vec2(12.9898, 78.233))) * 43758.5453); }`,
      color: `
        if (vLand.y < 0.02) discard;
        ${cut ? `{ vec2 d = vLand.xz - vec2(${TUNNEL.x.toFixed(1)}, ${TUNNEL.z.toFixed(1)}); vec2 q = abs(vec2(d.x * ${T.cos.toFixed(6)} - d.y * ${T.sin.toFixed(6)}, d.x * ${T.sin.toFixed(6)} + d.y * ${T.cos.toFixed(6)}));
          if (q.x < ${(TUNNEL.wide / 2 + 2).toFixed(1)} && q.y < ${LONG.toFixed(1)} && vLand.y > ${(TUNNEL.y - 1).toFixed(1)} && vLand.y < ${(TUNNEL.y + TUNNEL.high + 2).toFixed(1)}) discard; }` : ''}
        vec2 p = vLand.xz; float pixel = max(length(dFdx(vLand)), length(dFdy(vLand))), level = vLand.y; vec3 lean = normalize(vLean); float steep = 1.0 - lean.y;
        vec4 what = texture2D(landPaint, (p - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${(X1 - X0).toFixed(1)}, ${(Z1 - Z0).toFixed(1)}));
        vec4 big = texture2D(noiseMap, p / 1610.0), wide = texture2D(noiseMap, p / 283.0), near = texture2D(noiseMap, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 41.0), tiny = texture2D(noiseMap, p / 7.7);
        float mix1 = 0.45 * big.r + 0.35 * wide.g + 0.2 * near.b, green = smoothstep(0.42, 0.56, mix1 + 0.10 - 0.55 * smoothstep(1150.0, 1900.0, level) - 0.35 * smoothstep(0.24, 0.5, steep) + 0.07 * lean.z * -1.0);
        vec3 stone = mix(vec3(0.30, 0.275, 0.235), vec3(0.46, 0.43, 0.38), 0.6 * near.r + 0.4 * tiny.g), earth = mix(vec3(0.27, 0.195, 0.105), vec3(0.36, 0.29, 0.17), wide.r);
        vec3 color = mix(earth, stone, clamp(smoothstep(0.10, 0.34, steep + 0.25 * (near.g - 0.5)) + 0.7 * smoothstep(1000.0, 1700.0, level), 0.0, 1.0));
        vec3 bush = mix(vec3(0.050, 0.075, 0.026), vec3(0.105, 0.125, 0.045), near.g); float clumps = mix(smoothstep(0.36, 0.60, near.a * 0.55 + tiny.r * 0.45 + 0.35 * (green - 0.5)), 0.72, smoothstep(4.0, 16.0, pixel));
        color = mix(color, bush, green * clumps);
        // Terraces: walls of stone along the slopes, where people grow things.
        float farm = smoothstep(0.50, 0.60, wide.b * 0.6 + big.g * 0.4) * smoothstep(0.05, 0.10, steep) * (1.0 - smoothstep(0.22, 0.32, steep)) * smoothstep(60.0, 140.0, level) * (1.0 - smoothstep(1100.0, 1400.0, level));
        float rows = level / 5.0 + near.r * 0.5, rowBlur = fwidth(rows), row = fract(rows), wall = mix(smoothstep(0.0, 0.05 + rowBlur, row) * (1.0 - smoothstep(0.22, 0.27 + rowBlur, row)), 0.25, smoothstep(0.25, 0.7, rowBlur));
        color = mix(color, mix(mix(earth, bush, 0.55), stone * 0.82, wall), farm * 0.8);
        // Snow on the high mountains.
        float snow = smoothstep(1720.0, 2050.0, level + 420.0 * (wide.g - 0.5) + 160.0 * (near.r - 0.5) - 700.0 * max(0.0, steep - 0.3)); color = mix(color, vec3(0.86, 0.89, 0.94), snow);
        float surfaceRoughness = mix(0.95, 0.6, snow);
        // The town: yards and streets; far away the roofs are painted too.
        float much = what.g; vec2 street = abs(fract(p / ${BLOCK.toFixed(1)}) - 0.5) * ${BLOCK.toFixed(1)}; float edge = min(street.x, street.y), soft = max(pixel, 0.3);
        float inTown = smoothstep(0.10, 0.30, much + 0.12 * (near.r - 0.5)), asphalt = mix(1.0 - smoothstep(5.0, 5.0 + soft, edge), 0.22, smoothstep(12.0, 40.0, pixel));
        vec3 yard = mix(vec3(0.23, 0.21, 0.175), vec3(0.33, 0.30, 0.25), tiny.r); yard = mix(yard, bush * 1.3, 0.45 * smoothstep(0.5, 0.7, near.g)); yard = mix(yard, vec3(0.44, 0.40, 0.33), smoothstep(14.0, 45.0, pixel) * 0.6);
        color = mix(color, mix(yard, vec3(0.085, 0.085, 0.09), asphalt), inTown * smoothstep(0.0, 0.35, much + 0.25));
        // Sand near the water, wet at the edge.
        float sand = max(what.b, 0.75 * (1.0 - smoothstep(2.2, 3.4, level + near.r)) * (1.0 - what.a)) * (1.0 - smoothstep(6.0, 12.0, level)), wet = 1.0 - smoothstep(0.35, 1.3, level + 0.5 * (near.r - 0.5));
        color = mix(color, texture2D(sandMap, p / 12.0).rgb * vec3(0.66, 0.56, 0.40) * 1.05 * (0.85 + 0.3 * wide.r), sand); color = mix(color, color * vec3(0.5, 0.47, 0.43), wet); surfaceRoughness = mix(surfaceRoughness, 0.35, wet);
        // Paved ground, and the main roads with their lines.
        color = mix(color, vec3(0.27, 0.265, 0.25) * (0.82 + 0.3 * near.r) * (1.0 - 0.25 * step(0.965, max(fract(p.x / 18.0), fract(p.y / 18.0))) * (1.0 - smoothstep(0.3, 1.2, pixel))), smoothstep(0.35, 0.55, what.a));
        float away = (1.0 - what.r) * 72.0, road = 1.0 - smoothstep(8.0, 8.0 + soft * 1.2, away), middle = (1.0 - smoothstep(0.5, 0.5 + soft, away)) * (1.0 - smoothstep(1.0, 4.0, pixel)), border = smoothstep(6.6 - soft, 6.6, away) * (1.0 - smoothstep(7.1, 7.1 + soft, away)) * (1.0 - smoothstep(0.6, 2.5, pixel));
        color = mix(color, mix(vec3(0.075, 0.075, 0.08) * (0.85 + 0.3 * near.g), vec3(0.62), max(middle, border * 0.8)), road * (1.0 - snow) * 0.94);
        color *= 0.86 + 0.28 * tiny.g * (1.0 - smoothstep(2.0, 9.0, pixel)) + 0.14 * smoothstep(2.0, 9.0, pixel);
        diffuseColor.rgb = color; vec2 bump = ((near.rg - 0.5) * 0.35 + (tiny.gb - 0.5) * 0.4 * (1.0 - smoothstep(1.0, 5.0, pixel)) + (wide.gb - 0.5) * 0.45 * smoothstep(0.05, 0.2, steep)) * (1.0 - max(road, inTown * 0.8)) * (1.0 - 0.6 * snow);`,
      rough: 'roughnessFactor = surfaceRoughness;', normal: 'normal = normalize((viewMatrix * vec4(normalize(lean + vec3(bump.x, 0.0, bump.y)), 0.0)).xyz);', sun: '1.0'
    });
    return [make(false), make(true)];
  }
  function terrain([plain, cut]) {
    const N = 23, FARTHEST = 60000;                                  // squares in one piece; the last row is pulled far away, to the horizon
    const px = (i) => (i === 0 ? X0 - FARTHEST : i === W - 1 ? X1 + FARTHEST : X0 + i * STEP), pz = (j) => (j === 0 ? Z0 - FARTHEST : j === H - 1 ? Z1 + FARTHEST : Z0 + j * STEP);
    const lean = (i, j, out) => { const a = heights[j * W + Math.max(0, i - 1)], b = heights[j * W + Math.min(W - 1, i + 1)], c = heights[Math.max(0, j - 1) * W + i], d = heights[Math.min(H - 1, j + 1) * W + i]; return out.set(a - b, 2 * STEP, c - d).normalize(); }, normal = vector();
    for (let v = 0; v < H - 1; v += N) for (let u = 0; u < W - 1; u += N) {
      const w = Math.min(N, W - 1 - u), h = Math.min(N, H - 1 - v), position = [], normals = [], index = []; let top = -1e9;
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const y = heights[(v + j) * W + u + i]; top = Math.max(top, y); position.push(px(u + i), y, pz(v + j)); lean(u + i, v + j, normal); normals.push(normal.x, normal.y, normal.z); }
      if (top < 0) continue;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1; if (Math.max(position[a * 3 + 1], position[b * 3 + 1], position[c * 3 + 1], position[d * 3 + 1]) < 0) continue; index.push(a, c, b, b, c, d); }
      const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); shape.setIndex(index); shape.computeBoundingSphere();
      const x0 = X0 + u * STEP, z0 = Z0 + v * STEP, touches = TUNNEL.x + 640 > x0 && TUNNEL.x - 640 < x0 + w * STEP && TUNNEL.z + 640 > z0 && TUNNEL.z - 640 < z0 + h * STEP;
      const mesh = new THREE.Mesh(shape, touches ? cut : plain); mesh.receiveShadow = true; mesh.renderOrder = 3; mesh.layers.enable(1); group.add(mesh); chunks.push(mesh);
    }
  }

  // ---------- Houses ----------
  const homes = [], WALLS = [0xe9dcc2, 0xe2d3b4, 0xf0e6d2, 0xd9c9ab, 0xe6d8c6, 0xcfc2ac, 0xf1ebdf, 0xdcc7a6], ROOFS = [0xb4532f, 0xa84a2a, 0xbf6038, 0x9c4527];
  function houses() {
    const cells = new Map(), roofs = new Map(), towers = [], put = (map, x, z, item) => { const key = `${Math.floor(x / 1200)},${Math.floor(z / 1200)}`; if (map.has(key)) map.get(key).push(item); else map.set(key, [item]); };
    const pick = (list) => list[Math.floor(random() * list.length)];
    for (let bz = Math.floor(-12600 / BLOCK); bz * BLOCK < 11400; bz++) for (let bx = 1; bx * BLOCK < 17500; bx++) {
      const x0 = (bx - 0.5) * BLOCK, z0 = (bz - 0.5) * BLOCK; if (town(x0 + BLOCK / 2, z0 + BLOCK / 2) < 0.06) { for (let i = 0; i < 8; i++) random(); continue; }
      for (const [u, v] of [[0.29, 0.29], [0.71, 0.29], [0.29, 0.71], [0.71, 0.71]]) {
        // The streets are where x / BLOCK is a whole number and a half (see the paint of the ground).
        const x = x0 + u * BLOCK + (random() - 0.5) * 4, z = z0 + v * BLOCK + (random() - 0.5) * 4, y = high(x, z), much = town(x, z, y), chance = random(), a = random(), b = random(), c = random();
        if (much < 0.12 || chance > 0.22 + much * 0.78) continue;
        const w = 17 + a * 12, d = 17 + b * 12; if (onRoad(x, z) || onRoad(x + w / 2, z) || onRoad(x - w / 2, z) || onRoad(x, z + d / 2) || onRoad(x, z - d / 2)) continue;
        const low = Math.min(high(x - w / 2, z - d / 2), high(x + w / 2, z - d / 2), high(x - w / 2, z + d / 2), high(x + w / 2, z + d / 2)); if (low < 1.3 || y - low > 14) continue;
        const slope = y > 130, seaside = x < 1500 || (z < 300 && x < 7000), floors = slope ? 2 + Math.floor(c * 3) : Math.floor(3 + c * c * 7 + (seaside ? 2.5 : 0)), tall = floors * 3.2 + 1, size = slope ? 0.72 : 1;
        if (!slope && seaside && b > 0.95) { towers.push([x, low - 2, z, 0, w * 0.95, 48 + a * 62 + y - low, d * 0.95, pick([0xffffff, 0xf2ead8, 0xe8edf0])]); solid({ x, z, w: w * 0.95, d: d * 0.95, h: low + 46 + a * 62 + y - low, angle: 0, tall: true }); continue; }
        put(cells, x, z, [x, low - 2, z, 0, w * size, tall + 2 + (y - low), d * size, pick(WALLS)]); solid({ x, z, w: w * size, d: d * size, h: tall + y, angle: 0 });
        if (slope && c < 0.75) put(roofs, x, z, [x, tall + y - 0.1, z, 0, w * size * 1.08, 4.2, d * size * 1.08, pick(ROOFS)]);
      }
    }
    const near = materials.facade('land-home', { pitch: [3.4, 3.2], low: [0.2, 0.2], high: [0.8, 0.76], glass: 0x54606a, plaster: 1, shutters: 1, tilt: 0.03 }), far = materials.facade('land-home', { pitch: [3.4, 3.2], low: [0.2, 0.2], high: [0.8, 0.76], glass: 0x54606a, plaster: 1, shutters: 1, tilt: 0.03 }, true);
    const openBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), index = [...openBox.index.array]; openBox.setIndex(index.filter((_, i) => Math.floor(i / 6) !== 3));
    for (const list of cells.values()) { const mesh = copies(openBox, near, list); Object.assign(mesh.userData, { near, far, shadow: 900 }); mesh.receiveShadow = true; group.add(mesh); homes.push(mesh); }
    const tile = materials.solid('land-roof', {}, 0.85), roof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.5, 0).toNonIndexed(); roof.computeVertexNormals();
    for (const list of roofs.values()) { const mesh = copies(roof, tile, list); mesh.userData.until = 9000; mesh.receiveShadow = true; group.add(mesh); homes.push(mesh); }
    const glass = materials.facade('land-tower', { pitch: [3, 3.5], low: [0.08, 0.12], high: [0.92, 0.9], glass: 0x7e9cae, plaster: 1, tilt: 0.045 }), mesh = copies(openBox, glass, towers); mesh.userData.shadow = 2500; mesh.receiveShadow = true; mesh.layers.enable(1); group.add(mesh); homes.push(mesh);
  }

  // ---------- Known places, the port and the airfield ----------
  const cube = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), pole = (top, low, h, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(top, low, h, n).translate(x, y + h / 2, z);
  const rock = (r, seed) => { const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position, v = vector(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), k = 0.84 + 0.13 * Math.sin(n.x * 5 + seed) * Math.sin(n.y * 7 + seed * 2) + 0.09 * Math.sin(n.z * 13 + n.y * 9 + seed); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  function known(steel) {
    const list = [], ROCK = 0xcdbb98, DARK = 0xa8946f, add = (shape, hex, r = 0.85, m = 0) => list.push([shape, hex, r, m]);
    // Pigeon Rocks: the big one is a gate that a plane can fly through, and a small one beside it.
    const [rx, rz] = [95, 460]; for (const s of [-1, 1]) { add(rock(24, 3 + s).scale(0.85, 1.75, 0.8).translate(rx, 18, rz + s * 38), ROCK); solid({ x: rx, z: rz + s * 38, w: 34, d: 30, h: 52, angle: 0 }); }
    add(rock(30, 9).scale(0.75, 0.72, 1.85).translate(rx, 60, rz), ROCK); add(rock(26, 4).scale(0.7, 0.25, 1.7).translate(rx, 78, rz), 0x8a8a55); solid({ x: rx, z: rz, w: 38, d: 96, h: 80, low: 45, angle: 0 }); add(rock(20, 6).scale(0.8, 2.3, 0.8).translate(rx + 40, 14, rz - 120), DARK); solid({ x: rx + 40, z: rz - 120, w: 28, d: 28, h: 52, angle: 0 });
    // The lighthouse, black and white.
    { const [x, z] = place(33.8995, 35.4725), y = high(x, z); for (let i = 0; i < 6; i++) add(pole(3.4 - i * 0.22, 3.6 - i * 0.22, 8, x, y + i * 8, z), i % 2 ? 0x202225 : 0xf3f1ea, 0.6); add(pole(4.4, 4.4, 1.2, x, y + 48, z), 0x202225); add(pole(2, 2, 4, x, y + 49, z), 0xffe9a8, 0.1, 0.4); solid({ x, z, w: 7, d: 7, h: y + 54, angle: 0, tall: true }); }
    // A tall unfinished tower of bare concrete, in the middle of the city.
    { const [x, z] = place(33.8965, 35.4955), y = high(x, z); add(cube(27, 132, 27, x, y - 3, z), 0x8d877c); for (let i = 0; i < 33; i++) for (const s of [-1, 1]) { add(cube(23, 1.7, 0.5, x, y + 3 + i * 3.8, z + s * 13.5), 0x2b2a28); add(cube(0.5, 1.7, 23, x + s * 13.5, y + 3 + i * 3.8, z), 0x2b2a28); } solid({ x, z, w: 28, d: 28, h: y + 130, angle: 0, tall: true }); }
    // The sports city: a big ring of seats.
    { const [x, z] = place(33.8628, 35.4958), y = high(x, z); add(new THREE.LatheGeometry([[78, 0], [118, 24], [122, 24], [122, -4]].map((p) => new THREE.Vector2(...p)), 48).scale(0.82, 1, 1.1).translate(x, y, z), 0xe5ded0); add(new THREE.CylinderGeometry(76, 76, 1, 40).scale(0.82, 1, 1.1).translate(x, y + 1, z), 0x4f7a35); for (const [a, b, w, d] of [[-88, 0, 26, 230], [88, 0, 26, 230], [0, -115, 170, 28], [0, 115, 170, 28]]) solid({ x: x + a, z: z + b, w, d, h: y + 24, angle: 0 }); }
    // The clock tower in its square, and a white figure on the mountain above the northern bay.
    { const [x, z] = place(33.8963, 35.5043), y = high(x, z); add(cube(6, 26, 6, x, y - 1, z), 0xe3cfa4); add(new THREE.ConeGeometry(4.6, 6, 4).rotateY(Math.PI / 4).translate(x, y + 28, z), 0xb98b4e); solid({ x, z, w: 7, d: 7, h: y + 31, angle: 0 }); }
    { const [x, z] = place(33.9815, 35.6515), y = high(x, z); add(pole(5, 13, 20, x, y - 2, z, 24), 0xf3f1ea, 0.6); add(pole(1.1, 2.7, 9, x, y + 18, z), 0xffffff, 0.5); add(new THREE.SphereGeometry(1.3, 12, 8).translate(x, y + 28, z), 0xffffff, 0.5); solid({ x, z, w: 16, d: 16, h: y + 28, angle: 0 }); }
    // The port: piers, a long wall against the waves, cranes and containers.
    for (const [x, w] of PORT.piers) { add(cube(w, PORT.y + 14, PORT.quay[2] - PORT.out + 40, x, -14, (PORT.quay[2] + PORT.out) / 2 + 20), 0x9b9588, 0.95); solid({ x, z: (PORT.quay[2] + PORT.out) / 2 + 20, w, d: PORT.quay[2] - PORT.out + 40, h: PORT.y, angle: 0 }); }
    for (let i = 1; i < PORT.wall.length; i++) { const [a, b] = PORT.wall[i - 1], [c, d] = PORT.wall[i], long = Math.hypot(c - a, d - b), angle = Math.atan2(-(d - b), c - a), x = (a + c) / 2, z = (b + d) / 2; add(cube(long + 12, 21, 16, 0, -14, 0).rotateY(angle).translate(x, 0, z), 0xa59d8c, 0.95); add(cube(long + 12, 3, 3, 0, 7, -6).rotateY(angle).translate(x, 0, z), 0xb9b2a2, 0.95); solid({ x, z, w: long + 12, d: 16, h: 10, angle }); for (let k = 0; k < long; k += 11) { const t = k / long, s = 4.5 + random() * 3; add(new THREE.DodecahedronGeometry(s, 0).rotateY(random() * 6).translate(a + (c - a) * t, 0.5, b + (d - b) * t - 10), 0x857d6e, 0.95); } }
    for (const [x, z, hex] of [[4300, -1300, 0x2f6fb0], [4950, -1270, 0xc8452e], [5150, -1270, 0xc8452e], [5800, -1290, 0x2f6fb0], [6000, -1290, 0x2f6fb0], [6700, -1290, 0xe0a52a], [6900, -1290, 0xe0a52a], [7100, -1290, 0xe0a52a]]) {
      const y = PORT.y; for (const a of [-11, 11]) for (const b of [-12, 12]) add(cube(1.8, 44, 1.8, x + a, y, z + b), hex, 0.5, 0.3); add(cube(24, 2.4, 2, x, y + 26, z - 12), hex, 0.5, 0.3); add(cube(24, 2.4, 2, x, y + 26, z + 12), hex, 0.5, 0.3); add(cube(5, 3.4, 100, x, y + 44, z - 14), hex, 0.5, 0.3); add(cube(7, 5, 11, x, y + 47, z + 18), 0xe8e8e4, 0.5); add(cube(1.6, 20, 1.6, x - 3, y + 46, z), hex, 0.5, 0.3); add(cube(1.6, 20, 1.6, x + 3, y + 46, z), hex, 0.5, 0.3);
      const stay = new THREE.CylinderGeometry(0.3, 0.3, 50, 5).rotateX(1.16).translate(x, y + 56, z - 24); add(stay, 0x303438, 0.5); solid({ x, z, w: 26, d: 28, h: y + 46, low: y + 24, angle: 0 }); solid({ x, z: z - 14, w: 6, d: 100, h: y + 50, low: y + 42, angle: 0 });
    }
    // The airfield: one long runway with its lines, a taxiway, and paved places.
    { const { x, z0, z1, half, y } = AIRFIELD, on = y + 0.35, strip = (w, d, a, b, hex, up = 0) => add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(a, on + up, b), hex, 0.95); strip(half * 2 + 10, z1 - z0, x, (z0 + z1) / 2, 0x4b4d50); strip(24, z1 - z0 - 200, x + 210, (z0 + z1) / 2, 0x5a5c5e); for (const z of [z0 + 130, (z0 + z1) / 2, z1 - 130]) strip(200, 24, x + 110, z, 0x5a5c5e, 0.05); strip(420, 900, x + 460, 7700, 0x6c6d6c, 0.02);
      for (const s of [-1, 1]) strip(1.2, z1 - z0 - 20, x + s * half, (z0 + z1) / 2, 0xf4f4f0, 0.12); for (let z = z0 + 160; z < z1 - 160; z += 60) strip(1.1, 32, x, z, 0xf4f4f0, 0.12); for (const e of [z0 + 34, z1 - 34]) for (let k = 0; k < 12; k++) strip(2, 32, x + (k - 5.5) * 4.6, e, 0xf4f4f0, 0.12); }
    const mesh = new THREE.Mesh(combine(list), steel); mesh.userData.shadow = 4000; mesh.receiveShadow = true; mesh.layers.enable(1); group.add(mesh); homes.push(mesh);
    const crates = []; for (let i = 0; i < 520; i++) { const x = 4120 + Math.floor(random() * 210) * 15, z = -1190 + Math.floor(random() * 9) * 34 + Math.floor(random() * 3) * 7, h = 1 + Math.floor(random() * 4); crates.push([x, PORT.y, z, 0, 12.2, 2.6 * h, 2.5, [0xb5432f, 0x2f6a9e, 0x3f7f57, 0xd08b2c, 0xd8d6cf, 0x6b4a86][Math.floor(random() * 6)]]); solid({ x, z, w: 12, d: 3, h: PORT.y + 2.6 * h, angle: 0 }); }
    const many = copies(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), materials.solid('land-crate', {}, 0.6), crates); many.receiveShadow = true; Object.assign(many.userData, { shadow: 1500, until: 7000 }); group.add(many); homes.push(many);
    const boats = []; for (let i = 0; i < 46; i++) { const [x, z] = place(33.9022, 35.4965); boats.push([x + (i % 12) * 13 - 70, 0, z - 85 - Math.floor(i / 12) * 26, i % 2 ? 0 : Math.PI, 1, 1, 1, 0xffffff]); } const yacht = combine([[new THREE.CapsuleGeometry(2, 8, 4, 10).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(0, 0.7, 0), 0xf7f7f5, 0.3], [cube(2.4, 1.6, 4, 0, 1.6, 0.6), 0x33475a, 0.2], [pole(0.1, 0.12, 13, 0, 1.5, -1, 5), 0xdddddd, 0.4]]);
    const fleet = copies(yacht, steel, boats); fleet.userData.until = 5000; group.add(fleet); homes.push(fleet);
  }
  function tunnel(steel) {
    const { wide, high: tall, hall, hallWide, hallHigh, long } = TUNNEL, list = [], glow = [], end = long / 2 + TUNNEL.out, A = 0x8b8a84, B = 0x6d6c68, add = (shape, hex, r = 0.9, m = 0) => list.push([shape, hex, r, m]), t = 4;
    for (const s of [-1, 1]) {
      const from = hall / 2, len = end - from, mid = s * (from + len / 2);
      add(cube(wide + t * 2, t, len, 0, -t, mid), 0x4a4b4c); for (const a of [-1, 1]) add(cube(t, tall, len, a * (wide / 2 + t / 2), 0, mid), A); add(cube(wide + t * 2, t, len, 0, tall, mid), B);
      add(cube(wide + 30, 7, 9, 0, tall, s * (end - 2)), 0xa09b8e); for (const a of [-1, 1]) add(cube(15, tall + 26, 9, a * (wide / 2 + 7.5), -26, s * (end - 2)), 0xa09b8e); for (let k = 0; k < 8; k++) add(cube((wide + 30) / 8, 3, 1, (k - 3.5) * (wide + 30) / 8, tall + 2, s * (end + 2.6)), k % 2 ? 0x1b1c1e : 0xffc21a, 0.6);
      for (const a of [-1, 1]) add(cube((hallWide - wide) / 2 + t, hallHigh, t, a * (wide / 2 + (hallWide - wide) / 4 + t / 2), 0, s * (from + t / 2)), A); add(cube(wide, hallHigh - tall, t, 0, tall, s * (from + t / 2)), A);
      for (let z = from + 26; z < end; z += 32) { for (const a of [-1, 1]) glow.push([cube(0.8, 1.2, 9, a * (wide / 2 - 0.5), tall - 9, s * z), 0xffffff]); add(cube(wide, 1.5, 2, 0, tall - 1.5, s * z), 0x57564f); for (const a of [-1, 1]) add(cube(1.5, tall, 2, a * (wide / 2 - 0.7), 0, s * z), 0x57564f); }
      for (let z = from + 6; z < end; z += 24) add(cube(1.2, 0.2, 12, 0, 0, s * z), 0xffc21a, 0.7);
    }
    add(cube(hallWide + t * 2, t, hall, 0, -t, 0), 0x55585a); add(cube(hallWide + t * 2, t, hall, 0, hallHigh, 0), B); for (const a of [-1, 1]) add(cube(t, hallHigh, hall, a * (hallWide / 2 + t / 2), 0, 0), A);
    for (let z = -120; z <= 120; z += 40) { add(cube(hallWide, 3, 3, 0, hallHigh - 5, z), 0x7a3b2a, 0.6, 0.3); for (const a of [-45, 0, 45]) glow.push([cube(16, 0.8, 3, a, hallHigh - 6, z), 0xffffff]); }
    for (const a of [-1, 1]) for (let z = -110; z <= 110; z += 55) { const g = [[new THREE.CapsuleGeometry(1.7, 11, 6, 12).rotateX(Math.PI / 2).translate(0, 3.4, 0), 0x59636b, 0.4, 0.4], [cube(13, 0.4, 4.5, 0, 3.2, 1.5), 0x4a535a, 0.4, 0.4], [cube(5, 0.3, 2.4, 0, 3.6, 6.2), 0x4a535a, 0.4, 0.4], [cube(0.4, 3.4, 2.6, 0, 4, 6), 0x9c2f24, 0.5]]; for (const [shape, hex, r, m] of g) add(shape.rotateY(a * 1.2).translate(a * 62, 0, z), hex, r, m); }     // half-built planes along the walls
    const stand = new THREE.Group(); stand.position.set(TUNNEL.x, TUNNEL.y, TUNNEL.z); stand.rotation.y = TUNNEL.turn;
    // No sun comes in here.
    const inside = materials.extend(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'land-inside', { vertexHead: 'attribute vec2 surface; varying vec2 vSurface; varying vec3 vPlace;', vertex: 'vSurface = surface; vPlace = position;', head: 'varying vec2 vSurface; varying vec3 vPlace;',
      color: `float dirt = texture2D(noiseMap, vec2(vPlace.x + vPlace.z, vPlace.y * 1.3 + vPlace.z * 0.4) / 23.0).g; diffuseColor.rgb *= 0.75 + 0.5 * dirt;`, rough: 'roughnessFactor = vSurface.x;', metal: 'metalnessFactor = vSurface.y;', sun: `smoothstep(${(end - 30).toFixed(1)}, ${(end + 4).toFixed(1)}, abs(vPlace.z))`,
      finish: 'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * (0.35 + 0.5 * pow(abs(cos(vPlace.z * 0.0982)), 4.0));' });
    const mesh = new THREE.Mesh(combine(list), inside); stand.add(mesh); const lights = new THREE.Mesh(combine(glow), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.2, 2.8) })); stand.add(lights); group.add(stand); homes.push(mesh);
  }

  // ---------- Pines near the plane ----------
  const PINES = 5200, GAP = 27, REACH = 1050; let treesAt = vector(1e9);
  function makeTrees(steel) {
    const pine = combine([[new THREE.CylinderGeometry(0.22, 0.4, 7, 5, 1, true).translate(0, 3.5, 0), 0x6b513a], [new THREE.IcosahedronGeometry(3.6, 1).scale(1, 0.42, 1).translate(0, 8, 0), 0x35502a], [new THREE.IcosahedronGeometry(2.5, 1).scale(1, 0.45, 1).translate(0.8, 9.2, 0.4), 0x40602f]]);
    trees = new THREE.InstancedMesh(pine, steel, PINES); trees.count = 0; trees.frustumCulled = false; trees.receiveShadow = true; group.add(trees);
  }
  const chance = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  function plant(me) {
    if (Math.hypot(me.x - treesAt.x, me.z - treesAt.z) < 110) return; treesAt.copy(me); const list = trees.instanceMatrix.array; let n = 0;
    if (me.y - high(me.x, me.z) < 900) for (let j = Math.floor((me.z - REACH) / GAP); j * GAP < me.z + REACH; j++) for (let i = Math.floor((me.x - REACH) / GAP); i * GAP < me.x + REACH && n < PINES; i++) {
      const c = chance(i, j, 1); if (c > 0.62) continue; const x = (i + chance(i, j, 2)) * GAP, z = (j + chance(i, j, 3)) * GAP; if (Math.hypot(x - me.x, z - me.z) > REACH) continue; const y = high(x, z); if (y < 5 || y > 1500) continue;
      const forest = Math.hypot(x - fields[0][0], z - fields[0][1]) < 500 ? 1 : 0.5 + 0.5 * Math.sin(x / 410 + 2 * Math.sin(z / 530)) * Math.cos(z / 370 + Math.sin(x / 290)); if (c > forest * 0.62 || onRoad(x, z) || box(x, z, AIRFIELD.area, 20) || box(x, z, DEPOT.area) || box(x, z, PORT.quay) || (forest < 1 && town(x, z, y) > 0.35)) continue;
      if (SPOTS.fort.distanceTo(spot.set(x, y, z)) < 230 || [...SPOTS.radar, ...SPOTS.missiles].some((p) => p.distanceTo(spot) < 75) || SPOTS.pads.some((p) => p.distanceTo(spot) < 95) || tube(x, y + 2, z, 0)) continue;
      const s = 0.75 + chance(i, j, 4) * 0.7, a = c * 40, o = n * 16, cos = Math.cos(a) * s, sin = Math.sin(a) * s; list[o] = cos; list[o + 1] = 0; list[o + 2] = -sin; list[o + 3] = 0; list[o + 4] = 0; list[o + 5] = s; list[o + 6] = 0; list[o + 7] = 0; list[o + 8] = sin; list[o + 9] = 0; list[o + 10] = cos; list[o + 11] = 0; list[o + 12] = x; list[o + 13] = y - 0.3; list[o + 14] = z; list[o + 15] = 1; n++;
    }
    trees.count = n; trees.instanceMatrix.needsUpdate = true;
  }

  // ---------- A small map for the radar, and the depth for the sea ----------
  const chart = document.createElement('canvas'); chart.width = W; chart.height = H;
  function drawChart() { const g = chart.getContext('2d'), image = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { const y = heights[i], o = i * 4; if (y <= 0) continue; const k = Math.min(1, y / 1500); image.data.set([150 + 60 * k, 165 + 20 * k, 110 + 60 * k, 70 + 95 * k], o); if (i % W && heights[i - 1] <= 0 || i % W < W - 1 && heights[i + 1] <= 0 || heights[i - W] <= 0 || heights[i + W] <= 0) image.data.set([240, 214, 150, 235], o); } g.putImageData(image, 0, 0); }
  function depthMap() { const data = new Uint16Array(W * H); for (let i = 0; i < W * H; i++) data[i] = THREE.DataUtils.toHalfFloat(clamp(heights[i], -100, 2700)); const t = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
  function build() {
    if (built) return; built = true; const steel = materials.solid('land', { vertexColors: true, side: THREE.DoubleSide });
    terrain(ground(paintMap())); houses(); known(steel); tunnel(steel); makeTrees(steel); drawChart(); shore = { map: depthMap(), x: X0 - STEP / 2, z: Z0 - STEP / 2, wide: W * STEP, deep: H * STEP, high };
    group.matrixAutoUpdate = false; scene.add(group); group.traverse((one) => { one.updateMatrixWorld(true); one.matrixAutoUpdate = false; });
    for (const one of homes) { one.sphere = one.boundingSphere || one.geometry.boundingSphere || (one.geometry.computeBoundingSphere(), one.geometry.boundingSphere); }
  }
  function show(yes) { if (yes) build(); if (on === yes) return; on = yes; group.visible = yes; if (yes) water.shore = shore; city.visit(yes ? api : null); water.visit(yes); clouds.visit(yes ? shore : null, ({ x, y, z }) => tube(x, y, z, 0) === 1 && Math.abs(into(x, z)[1]) < TUNNEL.long / 2 - 60); treesAt.x = 1e9; }
  function update(camera, screenHeight, redraw) {
    const plainFrom = 3.4 * 0.8 * screenHeight / (2 * Math.tan(camera.fov * Math.PI / 360)); plant(camera.position);
    for (const mesh of homes) { const data = mesh.userData, s = mesh.sphere, far = s.center.distanceTo(camera.position) - s.radius; data.distance = far + s.radius * 0.5; if (data.near) { const m = far > plainFrom ? data.far : data.near; if (mesh.material !== m) mesh.material = m; } if (data.until) mesh.visible = far < data.until; if (redraw) mesh.castShadow = !!data.shadow && far < data.shadow; }
    for (const mesh of chunks) mesh.userData.distance = mesh.geometry.boundingSphere.center.distanceTo(camera.position) - mesh.geometry.boundingSphere.radius * 0.5;
  }
  const api = { sea: [[[-900, 6500], [-900, 4000], [-1000, 1500], [-900, -500], [0, -1900], [1800, -2900], [3200, -3100]], [[9500, -9500], [8800, -8000], [7600, -6000], [7000, -4500], [6200, -3400]]], set gentle(yes) { gentle = yes; }, show, update, high, solidAt, hidden, solid, place, lines, outOf, into, tube, town, group, homes, chart, SPOTS, AIRFIELD, PORT, DEPOT, TUNNEL, box: { x: X0, z: Z0, wide: (W - 1) * STEP, deep: (H - 1) * STEP }, get on() { return on; }, get built() { return built; } };
  return api;
};
