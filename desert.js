// The second enemy land: a desert at a warm sea, with a missile base in a crater behind a canyon. It is made of rules, not of a real map.
// It gives the same things as land.js, and joinLands (at the end) lets the rest of the game talk with the one that is shown now.
// x = 0 is about the water line, east is +X, north is -Z. The targets are in enemy.js.
window.createDesert = function createDesert(parts) {
  'use strict';
  const { scene, materials, city, water, clouds } = parts, { combine, copies } = city.build, { clamp, smoothstep, lerp } = THREE.MathUtils, vector = (...at) => new THREE.Vector3(...at);
  const STEP = 80, W = 285, H = 300, X0 = -3200, Z0 = -12800, X1 = X0 + (W - 1) * STEP, Z1 = Z0 + (H - 1) * STEP, MAP = 2048;
  const random = materials.randomFrom(4471);

  // ---------- Where everything is, in metres ----------
  const STRIP = { x: 4300, z0: 5000, z1: 7300, half: 28, y: 46, area: [4020, 5200, 4850, 7450] };
  const WELLS = { y: 26, area: [2350, 3500, -2350, -1250] }, DEPOT = { y: 82, area: [7050, 8050, 2450, 3300] };
  const BASE = { x: 14900, z: -1700, y: 128, r: 860 }, OASIS = [3650, 1650];
  const MOVERS = [[4300, 3150], [4950, 3650], [5550, 3000], [5250, 2350], [6050, 3900], [6250, 2450]];
  const MESAS = [[6300, -5300, 620, 250], [7100, 5300, 560, 270], [8300, -2900, 520, 220], [5600, 8900, 470, 190], [4700, -8200, 560, 210]];   // x, z, radius, height
  const TOWNS = [[OASIS[0] - 420, OASIS[1] - 260, 420, 0.75], [620, -4650, 480, 0.8], [8250, 300, 330, 0.65], [900, 4100, 330, 0.6]];
  // The dry river: from the crater, through the canyon, to the sea.
  const curve = (points, n = 14) => new THREE.CatmullRomCurve3(points.map(([x, z]) => vector(x, 0, z)), false, 'centripetal').getPoints(points.length * n).map((p) => [p.x, p.z]);
  const RIVER = curve([[-300, 1000], [1500, 1500], [3300, 1250], [4900, 1500], [6600, 850], [8200, 1050], [9200, 500], [10000, 850], [10900, 250], [11500, -650], [12500, -550], [13200, -1450], [14100, -1650]]);
  const ROADS = [[14, [[620, -12600], [700, -9000], [560, -6000], [900, -3000], [760, -600], [900, 2200], [760, 5000], [900, 8000], [700, 11000]]],
    [11, [[760, 5000], [2200, 5300], [3700, 5700], [4150, 6100]]], [11, [[900, -3000], [1700, -2500], [2500, -1900], [3300, -1500]]],
    [11, [[850, 1900], [2300, 2000], [3700, 2050], [5200, 1900], [6700, 1500], [7500, 1900], [7600, 2700]]], [11, [[6700, 1500], [7900, 1150], [8700, 820], [9200, 500], [10000, 850], [10900, 250], [11500, -650], [12500, -550], [13200, -1450], [14100, -1650], [14700, -1700]]],
    [9, [[3300, -1500], [4700, -3000], [5600, -4300], [5500, -6500], [4300, -9500], [3900, -12000]]], [9, [[7600, 2700], [7900, 4200], [6200, 6800], [6600, 9000]]]].map(([wide, points]) => [wide, points]);

  // ---------- Noise ----------
  const chance = (i, j, k = 1) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z, k = 1) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(chance(i, j, k), chance(i + 1, j, k), a), lerp(chance(i, j + 1, k), chance(i + 1, j + 1, k), a), b); };
  const cloud = (x, z, k) => 0.55 * noise(x, z, k) + 0.3 * noise(x * 2.1 + 5, z * 2.1, k + 1) + 0.15 * noise(x * 4.3, z * 4.3 + 9, k + 2), ridge = (x, z, k) => { let sum = 0, much = 0.55; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(2 * noise(x, z, k + i) - 1); sum += much * n * n; much *= 0.5; x = x * 2.03 + 3.7; z = z * 2.03 + 1.3; } return sum; };
  const coast = (z) => 150 * Math.sin(z / 2300 + 0.6) + 230 * Math.sin(z / 5200) + 55 * Math.sin(z / 690);
  function toRiver(x, z) {                                           // how far, and how much of the way
    let best = 1e9, at = 0; for (let i = 1; i < RIVER.length; i++) { const [a, b] = RIVER[i - 1], [c, d] = RIVER[i], ux = c - a, uz = d - b, t = clamp(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz), 0, 1), far = Math.hypot(x - a - ux * t, z - b - uz * t); if (far < best) { best = far; at = a + ux * t; } } return [best, at];
  }
  const salty = (x, z) => smoothstep(x, 1050, 1350) * (1 - smoothstep(x + 260 * noise(z / 400, 3, 5), 2500, 2800)) * smoothstep(z, -7600, -7000) * (1 - smoothstep(z, -4300, -3700));     // the white salt ground

  // ---------- The heights ----------
  const heights = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP, d = x - coast(z); if (d < 0) { heights[j * W + i] = Math.max(-80, d * 0.05 - 1.2); continue; }
    let y = 0.6 + 2.6 * (1 - Math.exp(-d / 90)) + d * 0.0088; const [c, at] = toRiver(x, z), salt = salty(x, z);
    // Dunes: long backs, softly up with the wind and steep on the other side.
    const u = (x + 420 * cloud(x / 1500, z / 900, 3) + 0.25 * z) / 640, p = u - Math.floor(u), back = p < 0.7 ? smoothstep(p, 0, 0.7) : 1 - smoothstep(p, 0.7, 1), where = smoothstep(d, 1300, 2300) * (1 - smoothstep(d, 6200, 7400)) * smoothstep(c, 260, 800) * (1 - salt) * (0.25 + 0.75 * smoothstep(cloud(x / 2600, z / 2600, 7), 0.33, 0.6));
    y += where * (14 + 52 * noise(x / 1300, z / 700, 9)) * back; y += (1 - salt) * 5 * cloud(x / 330, z / 330, 11) * smoothstep(d, 60, 500); y += (3.2 + 0.4 * noise(x / 90, z / 90) - y) * salt;
    // Table mountains in the plain.
    for (const [a, b, r, h] of MESAS) { const far = Math.hypot(x - a, z - b) + 150 * (cloud(x / 420, z / 420, 21) - 0.5); if (far < r * 1.7) y += h * (0.78 * (1 - smoothstep(far, r * 0.66, r * 0.92)) + 0.22 * (1 - smoothstep(far, r * 0.8, r * 1.6))); }
    // The mountains, in steps of hard and soft stone.
    const m = smoothstep(d + 1500 * (cloud(x / 2600, z / 2600, 31) - 0.5), 7900, 11200);
    if (m > 0) { let up = m * (130 + 980 * ridge(x / 5200, z / 5200, 41) + 150 * ridge(x / 1300, z / 1300, 51) + 330 * smoothstep(x, 13000, 18500)); const t = up / 78, step = (Math.floor(t) + smoothstep(t - Math.floor(t), 0.42, 0.95)) * 78; up += (step - up) * 0.75; y += up; }
    // Around the canyon and the base the mountains stay below the clouds.
    { const q = Math.hypot(x - BASE.x, z - BASE.z), low = Math.max(1 - smoothstep(q, 1500, 2700), smoothstep(at, 8400, 9400) * (1 - smoothstep(c, 800, 2000))); if (low > 0) y = lerp(y, Math.min(y, 0.12 * y + 290 + 90 * cloud(x / 620, z / 620, 91), 350 + 130 * cloud(x / 500, z / 500, 95)), low); }
    // The river bed, and the canyon with its walls.
    const deep = smoothstep(at, 8700, 9900), floor = lerp(76, BASE.y, smoothstep(at, 9000, 14000)); y -= (1 - deep) * 7 * (1 - smoothstep(c, 50, 190)) * smoothstep(d, 200, 900);
    if (deep > 0) { y = Math.max(y, floor + (230 + 130 * cloud(x / 700, z / 700, 61)) * smoothstep(c, 190, 360) * (1 - smoothstep(c, 700, 1500)) * deep); y = lerp(y, floor + 3 * noise(x / 120, z / 120), deep * (1 - smoothstep(c, 165, 335))); }
    const q = Math.hypot(x - BASE.x, (z - BASE.z) * 1.12) + 110 * (cloud(x / 380, z / 380, 71) - 0.5); if (q < 2400) { const gate = 1 - smoothstep(c, 170, 330); y = Math.max(y, (BASE.y + 260 + 160 * cloud(x / 600, z / 600, 81)) * smoothstep(q, BASE.r, BASE.r + 230) * (1 - smoothstep(q, 1500, 2300)) * (1 - gate)); y = lerp(y, BASE.y, 1 - smoothstep(q, BASE.r, BASE.r + 210)); }
    heights[j * W + i] = Math.max(0.8, y);
  }
  const flat = (x0, x1, z0, z1, y, soft) => {
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP, away = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1)); if (away < soft + STEP) { const k = 1 - smoothstep(away, STEP * 0.8, soft + STEP); heights[j * W + i] += (y - heights[j * W + i]) * k; } }
  };
  function high(x, z) {
    const u = clamp((x - X0) / STEP, 0, W - 1.001), v = clamp((z - Z0) / STEP, 0, H - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = j * W + i, p = heights[n], q = heights[n + 1], r = heights[n + W], s = heights[n + W + 1];
    return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b);
  }
  function summit(x, z, reach, pad = 60) {
    let best = [x, z], top = -1e9; for (let a = -reach; a <= reach; a += 40) for (let b = -reach; b <= reach; b += 40) { const y = high(x + a, z + b); if (Math.hypot(a, b) <= reach && y > top) { top = y; best = [x + a, z + b]; } }
    const y = Math.round(top) - 4; flat(best[0] - pad, best[0] + pad, best[1] - pad, best[1] + pad, y, 90); return vector(best[0], high(...best), best[1]);
  }
  flat(...STRIP.area, STRIP.y, 260); flat(...WELLS.area, WELLS.y, 200); flat(...DEPOT.area, DEPOT.y, 220); for (const [x, z] of MOVERS) flat(x - 50, x + 50, z - 50, z + 50, Math.round(high(x, z)) - 3, 110); flat(OASIS[0] - 700, OASIS[0] + 260, OASIS[1] - 520, OASIS[1] + 160, Math.round(high(...OASIS)), 260);
  const SPOTS = {
    radar: [summit(6300, -5300, 260), summit(7100, 5300, 240), summit(8300, -2900, 220)],
    missiles: [summit(10300, -250, 330), summit(11300, 1050, 330), summit(12300, -1500, 330), summit(13300, -350, 330)],
    fort: vector(BASE.x, high(BASE.x, BASE.z), BASE.z), pads: []
  };

  // ---------- Solid things ----------
  const CELL = 100, grid = new Map(), GROUND = { iron: true, h: 0, land: true }, spot = vector();
  function solid(s) { s.iron = true; const r = Math.hypot(s.w, s.d) / 2 + 3; for (let i = Math.floor((s.x - r) / CELL); i <= Math.floor((s.x + r) / CELL); i++) for (let j = Math.floor((s.z - r) / CELL); j <= Math.floor((s.z + r) / CELL); j++) { const key = i * 10000 + j; if (grid.has(key)) grid.get(key).push(s); else grid.set(key, [s]); } return s; }
  function solidAt({ x, y, z }, margin) {
    const ground = high(x, z); if (ground > 0.5 && y < ground + margin * 0.8) { GROUND.h = ground; return GROUND; } const near = grid.get(Math.floor(x / CELL) * 10000 + Math.floor(z / CELL));
    return near && near.find((s) => { if (y > s.h + margin || y < (s.low ?? -1e9) - margin) return false; const dx = x - s.x, dz = z - s.z, cos = Math.cos(s.angle), sin = Math.sin(s.angle); return Math.abs(dx * cos - dz * sin) < s.w / 2 + margin && Math.abs(dx * sin + dz * cos) < s.d / 2 + margin; });
  }
  function hidden(from, to) { const n = Math.ceil(from.distanceTo(to) / 90); for (let i = 1; i < n; i++) { spot.lerpVectors(from, to, i / n); if (high(spot.x, spot.z) > spot.y) return true; } return false; }
  const box = (x, z, [x0, x1, z0, z1], more = 0) => x > x0 - more && x < x1 + more && z > z0 - more && z < z1 + more;
  function town(x, z) { let much = 0; for (const [a, b, r, m] of TOWNS) { const far = Math.hypot(x - a, z - b); if (far < r) much = Math.max(much, m * (1 - smoothstep(far, r * 0.45, r))); } return much; }

  // ---------- The picture of the ground ----------
  const lines = ROADS.map(([wide, points]) => [wide, curve(points, 12)]), group = new THREE.Group(); group.visible = false; let built = false; const homes = [], chunks = [];
  const roadGrid = new Set(); for (const [wide, line] of lines) for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i], n = Math.ceil(Math.hypot(c - a, d - b) / 12); for (let k = 0; k <= n; k++) for (const s of [[0, 0], [wide, 0], [-wide, 0], [0, wide], [0, -wide]]) roadGrid.add(`${Math.floor((a + (c - a) * k / n + s[0]) / 15)},${Math.floor((b + (d - b) * k / n + s[1]) / 15)}`); }
  const onRoad = (x, z) => roadGrid.has(`${Math.floor(x / 15)},${Math.floor(z / 15)}`);
  // Red: roads. Green: where water is under the ground. Blue: salt. Alpha: paved.
  function paintMap() {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = MAP; const g = canvas.getContext('2d', { willReadFrequently: true }), sx = MAP / (X1 - X0), sz = MAP / (Z1 - Z0), bytes = new Uint8Array(MAP * MAP * 4), at = ([x, z]) => [(x - X0) * sx, (z - Z0) * sz];
    const take = (channel) => { const { data } = g.getImageData(0, 0, MAP, MAP); for (let i = channel, j = 0; i < bytes.length; i += 4, j += 4) bytes[i] = data[j]; g.fillStyle = '#000'; g.fillRect(0, 0, MAP, MAP); }, draw = (line) => { g.beginPath(); line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.stroke(); };
    g.fillStyle = '#000'; g.fillRect(0, 0, MAP, MAP); g.lineCap = g.lineJoin = 'round';
    for (let k = 1; k <= 24; k++) { const v = Math.round(k / 24 * 255); g.strokeStyle = `rgb(${v},${v},${v})`; for (const [wide, line] of lines) { g.lineWidth = 2 * (72 * (1 - k / 24) + (wide - 10) * 0.6 + 3) * sx; draw(line); } } take(0);
    for (let k = 1; k <= 10; k++) { const v = Math.round(k / 10 * 150); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2 * 190 * (1.1 - k / 10) * sx; draw(RIVER); } { const [x, z] = at(OASIS), shade = g.createRadialGradient(x, z, 0, x, z, 520 * sx); shade.addColorStop(0, '#fff'); shade.addColorStop(0.45, '#ddd'); shade.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = shade; g.fillRect(x - 60, z - 60, 120, 120); } take(1);
    const n = 512, small = document.createElement('canvas'); small.width = small.height = n; const s = small.getContext('2d'), image = s.createImageData(n, n); for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i += 4) { image.data[i] = 255 * salty(X0 + (k + 0.5) / n * (X1 - X0), Z0 + (j + 0.5) / n * (Z1 - Z0)); image.data[i + 3] = 255; } s.putImageData(image, 0, 0); g.drawImage(small, 0, 0, MAP, MAP); take(2);
    const rect = ([x0, x1, z0, z1]) => { const [a, b] = at([x0, z0]), [c, d] = at([x1, z1]); g.fillRect(a, b, c - a, d - b); }, disc = (x, z, r) => { g.beginPath(); g.arc(...at([x, z]), r * sx, 0, 7); g.fill(); }; g.filter = 'blur(1px)'; g.fillStyle = '#aaa'; rect([DEPOT.area[0] + 90, DEPOT.area[1] - 90, DEPOT.area[2] + 90, DEPOT.area[3] - 90]); g.fillStyle = '#888'; rect([WELLS.area[0] + 120, WELLS.area[1] - 120, WELLS.area[2] + 120, WELLS.area[3] - 120]); g.fillStyle = '#bbb'; disc(BASE.x, BASE.z, 640); for (const p of [...SPOTS.radar, ...SPOTS.missiles]) disc(p.x, p.z, 42); take(3); g.filter = 'none';
    const texture = new THREE.DataTexture(bytes, MAP, MAP); texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = materials.anisotropy; texture.needsUpdate = true; return texture;
  }
  function ground(map) {
    return materials.extend(new THREE.MeshStandardMaterial({ stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }), 'desert', {
      uniforms: { landPaint: { value: map } }, vertexHead: 'varying vec3 vLand; varying vec3 vLean;', vertex: 'vLand = position; vLean = normal;', head: 'varying vec3 vLand; varying vec3 vLean; uniform sampler2D landPaint;',
      color: `
        if (vLand.y < 0.02) discard;
        vec2 p = vLand.xz; float pixel = max(length(dFdx(vLand)), length(dFdy(vLand))), level = vLand.y; vec3 lean = normalize(vLean); float steep = 1.0 - lean.y, soft = max(pixel, 0.3);
        vec4 what = texture2D(landPaint, (p - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${(X1 - X0).toFixed(1)}, ${(Z1 - Z0).toFixed(1)}));
        vec4 big = texture2D(noiseMap, p / 1910.0), wide = texture2D(noiseMap, p / 307.0), near = texture2D(noiseMap, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 43.0), tiny = texture2D(noiseMap, p / 7.3);
        float east = smoothstep(7200.0, 9800.0, p.x + 1500.0 * (big.r - 0.5));
        // Sand: gold at the sea, orange in the dunes. Stones lie on the open plain.
        vec3 sandColor = texture2D(sandMap, p / 12.0).rgb * 1.5 * mix(vec3(0.86, 0.70, 0.42), vec3(0.97, 0.60, 0.235), clamp(smoothstep(900.0, 3400.0, p.x) + 0.5 * (wide.r - 0.5), 0.0, 1.0)) * (0.84 + 0.34 * big.g);
        vec3 stones = mix(vec3(0.44, 0.30, 0.18), vec3(0.62, 0.46, 0.29), near.r) * (0.82 + 0.36 * tiny.g);
        float gravel = smoothstep(0.50, 0.66, 0.5 * wide.g + 0.35 * big.b + 0.15 * near.g + 0.30 * east - 0.02 * max(0.0, level - 110.0) * (1.0 - east)) * (1.0 - smoothstep(0.07, 0.14, steep) * (1.0 - east));
        vec3 color = mix(sandColor, stones, gravel);
        // Rock in layers, one on the other, as the sea left them long ago.
        float layer = level + 26.0 * (big.r - 0.5) + 7.0 * (wide.b - 0.5) + 2.5 * (near.r - 0.5), bands = texture2D(noiseMap, vec2(layer / 330.0, 0.37)).g, thin = texture2D(noiseMap, vec2(layer / 83.0, 0.71)).r;
        vec3 rock = mix(vec3(0.43, 0.185, 0.090), vec3(0.64, 0.42, 0.245), smoothstep(0.25, 0.75, bands)); rock = mix(rock, vec3(0.50, 0.26, 0.135), 0.7 * smoothstep(0.45, 0.65, thin)); rock *= (0.72 + 0.4 * near.g) * (0.86 + 0.28 * tiny.r);
        float lines2 = abs(fract(layer / 9.0) - 0.5); rock *= 1.0 - 0.32 * (1.0 - smoothstep(0.03, 0.10 + pixel * 0.03, lines2)) * (1.0 - smoothstep(2.0, 12.0, pixel));
        float bare = smoothstep(0.13, 0.27, steep + 0.10 * (near.b - 0.5)) * smoothstep(20.0, 95.0, level + 60.0 * east); color = mix(color, rock, max(bare, 0.35 * east * smoothstep(0.4, 0.7, wide.r)));
        float surfaceRoughness = 0.95;
        // The dry river: grey stones, and bushes where water is under the ground.
        float river = what.g; color = mix(color, mix(vec3(0.40, 0.33, 0.25), vec3(0.55, 0.47, 0.36), near.b) * (0.8 + 0.4 * tiny.r), smoothstep(0.18, 0.42, river + 0.12 * (near.r - 0.5)) * (1.0 - bare));
        float grown = smoothstep(0.50, 0.85, river + 0.35 * (wide.g - 0.5)), leaf = mix(smoothstep(0.42, 0.60, near.a * 0.6 + tiny.g * 0.4), 0.5, smoothstep(4.0, 16.0, pixel)); color = mix(color, mix(vec3(0.075, 0.10, 0.030), vec3(0.17, 0.19, 0.065), tiny.b), grown * leaf * 0.9);
        // Salt, white and broken into plates.
        vec2 plate = p / 17.0 + 0.6 * (near.rg - 0.5); float crack = min(abs(fract(plate.x + 0.5 * floor(plate.y)) - 0.5), abs(fract(plate.y) - 0.5)); vec3 salt = mix(vec3(0.60, 0.55, 0.49), vec3(0.86, 0.83, 0.78), 0.5 * wide.r + 0.5 * tiny.r) * (1.0 - 0.28 * (1.0 - smoothstep(0.01, 0.05 + pixel * 0.02, crack)) * (1.0 - smoothstep(1.0, 6.0, pixel)));
        float white = smoothstep(0.3, 0.75, what.b + 0.25 * (wide.b - 0.5)); color = mix(color, salt, white); surfaceRoughness = mix(surfaceRoughness, 0.72, white);
        float wet = 1.0 - smoothstep(0.7, 1.7, level + 0.5 * (near.r - 0.5)); color = mix(color, color * vec3(0.52, 0.48, 0.43), wet); surfaceRoughness = mix(surfaceRoughness, 0.35, wet);
        // Paved ground and roads; the wind carries sand over them.
        float drift = smoothstep(0.52, 0.72, 0.6 * wide.r + 0.4 * near.r); vec3 slab = vec3(0.40, 0.355, 0.30) * (0.8 + 0.3 * near.r) * (1.0 - 0.3 * step(0.965, max(fract(p.x / 18.0), fract(p.y / 18.0))) * (1.0 - smoothstep(0.3, 1.2, pixel)));
        color = mix(color, slab, smoothstep(0.35, 0.55, what.a) * (1.0 - 0.75 * drift));
        float away = (1.0 - what.r) * 72.0, road = 1.0 - smoothstep(8.0, 8.0 + soft * 1.2, away + 3.0 * drift), middle = (1.0 - smoothstep(0.5, 0.5 + soft, away)) * step(0.4, fract((p.x + p.y) / 14.0)) * (1.0 - smoothstep(1.0, 4.0, pixel)); color = mix(color, mix(vec3(0.115, 0.105, 0.095) * (0.85 + 0.3 * near.g), vec3(0.66, 0.60, 0.48), middle), road * (0.92 - 0.55 * drift));
        color *= 0.9 + 0.2 * tiny.g * (1.0 - smoothstep(2.0, 9.0, pixel)) + 0.1 * smoothstep(2.0, 9.0, pixel); diffuseColor.rgb = color;
        // Small waves that the wind makes in the sand.
        float open = (1.0 - gravel) * (1.0 - bare) * (1.0 - white) * (1.0 - road) * (1.0 - wet) * (1.0 - smoothstep(0.2, 0.5, what.a)), phase = (p.x * 0.93 + p.y * 0.36 + 1.6 * near.r + 7.0 * wide.g) * 1.9, phase2 = (p.x * 0.9 - p.y * 0.43 + 34.0 * wide.r) * 0.24;
        vec2 bump = open * (vec2(0.93, 0.36) * 0.13 * cos(phase) * (1.0 - smoothstep(0.5, 1.6, pixel)) + vec2(0.9, -0.43) * 0.10 * cos(phase2) * (1.0 - smoothstep(4.0, 12.0, pixel))) + ((near.rg - 0.5) * 0.4 + (tiny.gb - 0.5) * 0.4 * (1.0 - smoothstep(1.0, 5.0, pixel))) * (1.0 - open) * (1.0 - road) * (1.0 - 0.7 * white) + (wide.gb - 0.5) * 0.6 * bare;`,
      rough: 'roughnessFactor = surfaceRoughness;', normal: 'normal = normalize((viewMatrix * vec4(normalize(lean + vec3(bump.x, 0.0, bump.y)), 0.0)).xyz);', sun: '1.0'
    });
  }
  function terrain(material) {
    const N = 23, FARTHEST = 60000, px = (i) => (i === 0 ? X0 - FARTHEST : i === W - 1 ? X1 + FARTHEST : X0 + i * STEP), pz = (j) => (j === 0 ? Z0 - FARTHEST : j === H - 1 ? Z1 + FARTHEST : Z0 + j * STEP), normal = vector();
    const lean = (i, j, out) => out.set(heights[j * W + Math.max(0, i - 1)] - heights[j * W + Math.min(W - 1, i + 1)], 2 * STEP, heights[Math.max(0, j - 1) * W + i] - heights[Math.min(H - 1, j + 1) * W + i]).normalize();
    for (let v = 0; v < H - 1; v += N) for (let u = 0; u < W - 1; u += N) {
      const w = Math.min(N, W - 1 - u), h = Math.min(N, H - 1 - v), position = [], normals = [], index = []; let top = -1e9;
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const y = heights[(v + j) * W + u + i]; top = Math.max(top, y); position.push(px(u + i), y, pz(v + j)); lean(u + i, v + j, normal); normals.push(normal.x, normal.y, normal.z); } if (top < 0) continue;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1; if (Math.max(position[a * 3 + 1], position[b * 3 + 1], position[c * 3 + 1], position[d * 3 + 1]) < 0) continue; index.push(a, c, b, b, c, d); }
      const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)); shape.setIndex(index); shape.computeBoundingSphere();
      const mesh = new THREE.Mesh(shape, material); mesh.receiveShadow = true; mesh.renderOrder = 3; mesh.layers.enable(1); group.add(mesh); chunks.push(mesh);
    }
  }

  // ---------- Villages of clay, tents, rocks, the airstrip and the base ----------
  const cube = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), pole = (top, low, h, x = 0, y = 0, z = 0, n = 14) => new THREE.CylinderGeometry(top, low, h, n).translate(x, y + h / 2, z);
  const rock = (r, seed, more = 3) => { const g = new THREE.IcosahedronGeometry(r, more), p = g.attributes.position, v = vector(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), k = 0.86 + 0.13 * Math.sin(n.x * 5 + seed) * Math.sin(n.y * 7 + seed * 2) + 0.07 * Math.sin(n.y * 22 + n.x * 3 + seed); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); const q = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize().multiplyScalar(0.8); q.setXYZ(i, q.getX(i) + v.x, q.getY(i) + v.y, q.getZ(i) + v.z); } g.normalizeNormals(); return g; };
  const place = (list, material, shadow, until) => { const mesh = new THREE.Mesh(combine(list), material); mesh.userData.shadow = shadow; if (until) mesh.userData.until = until; mesh.receiveShadow = true; group.add(mesh); homes.push(mesh); return mesh; };
  function villages(steel) {
    const walls = [], more = [], CLAY = [0xd9ac77, 0xc9985f, 0xe3bf90, 0xcfa573, 0xead2ae];
    TOWNS.forEach(([a, b, r], n) => {
      for (let z = b - r; z < b + r; z += 25) for (let x = a - r; x < a + r; x += 25) {
        const c = random(), d = random(), e = random(), u = x + (d - 0.5) * 9, v = z + (e - 0.5) * 9, much = town(u, v), y = high(u, v); if (c > much || onRoad(u, v) || y < 1.5) continue;
        const w = 9 + d * 9, l = 9 + e * 8, h = c < 0.12 ? 10.5 : 4 + (d > 0.6 ? 3.4 : 0), hex = CLAY[Math.floor(e * 5)]; walls.push([u, y - 2, v, (n + d) * 0.3, w, h + 2, l, hex]); solid({ x: u, z: v, w, d: l, h: y + h, angle: (n + d) * 0.3 });
        if (e > 0.72) more.push([new THREE.SphereGeometry(Math.min(w, l) * 0.36, 16, 8, 0, 7, 0, 1.57).translate(u, y + h - 0.1, v), 0xf0e6d2, 0.8]); else if (d > 0.4) more.push([cube(w * 0.42, 2.6, l * 0.42, u + w * 0.18, y + h, v), hex, 0.9]);
      }
      const y = high(a, b); for (const s of [0, 1, 2]) more.push([pole(2.1 - s * 0.45, 2.3 - s * 0.45, 11, a, y + s * 11, b, 8), s % 2 ? 0xe9d9ba : 0xf4ecdc, 0.8]); more.push([pole(2.4, 2.4, 1, a, y + 22, b, 8), 0xc9985f], [new THREE.ConeGeometry(1.5, 6, 8).translate(a, y + 36, b), 0x3f8f7c, 0.4]); solid({ x: a, z: b, w: 5, d: 5, h: y + 38, angle: 0, tall: true });
    });
    const open = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), look = { pitch: [4.6, 3.3], low: [0.36, 0.36], high: [0.64, 0.74], glass: 0x2c241c, plaster: 1, tilt: 0 }, near = materials.facade('desert-home', look), far = materials.facade('desert-home', look, true), mesh = copies(open, near, walls); Object.assign(mesh.userData, { near, far, shadow: 1600 }); mesh.receiveShadow = true; group.add(mesh); homes.push(mesh);
    // Black tents, and the stone well at the oasis.
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 330 + (i % 4) * 55, x = OASIS[0] + Math.cos(a) * r, z = OASIS[1] + 40 + Math.sin(a) * r * 0.55, y = high(x, z); if (onRoad(x, z)) continue; const tent = new THREE.CylinderGeometry(0.4, 5.6, 4.2, 4, 1).rotateY(0.785).scale(1.6, 1, 1).translate(0, 2.1, 0).rotateY(a); more.push([tent.translate(x, y, z), i % 3 ? 0x2a211b : 0x6b4a32, 0.95]); }
    place(more, steel, 1500, 9000);
  }
  function stones(steel) {
    const list = [], RED = 0xb0643a, PALE = 0xcf9a6a, gate = (x, z, turn, high2, wide) => {     // a natural arch: a plane can fly through
      const y = high(x, z), cos = Math.cos(turn), sin = Math.sin(turn); for (const s of [-1, 1]) { const a = x + cos * s * wide / 2, b = z - sin * s * wide / 2, foot = high(a, b), tall = y + high2 * 1.12 - foot; list.push([rock(17, 3 + s + x).scale(1, tall / 30, 1.05).translate(a, foot + tall * 0.46, b), RED, 0.95]); solid({ x: a, z: b, w: 25, d: 26, h: y + high2, angle: turn }); }
      list.push([rock(20, 9 + z).scale(wide / 27, 0.62, 0.95).rotateY(turn).translate(x, y + high2 * 1.12, z), RED, 0.95], [rock(16, 5).scale(wide / 30, 0.3, 0.9).rotateY(turn).translate(x, y + high2 * 1.12 + 11, z), PALE, 0.95]); solid({ x, z, w: wide + 16, d: 26, h: y + high2 * 1.12 + 13, low: y + high2 * 0.88, angle: turn });
    };
    gate(2550, 1430, 1.45, 62, 86); gate(8620, 790, 0.95, 78, 104); gate(5000, -5300, 0.3, 66, 92);
    // Pillars of stone with a hard hat, in front of the mountains.
    for (let i = 0, n = 0; n < 46 && i < 900; i++) { const x = 6600 + random() * 2600, z = -9500 + random() * 18500, y = high(x, z), s = 0.7 + random() * 1.1, q = random(); if (onRoad(x, z) || box(x, z, DEPOT.area, 160) || y > 210 || town(x, z) > 0 || toRiver(x, z)[0] < 120) continue; n++; const tall = 30 * s; list.push([rock(9 * s, i, 2).scale(1, tall / (13 * s), 0.9).translate(x, y + tall * 0.42, z), q > 0.5 ? RED : PALE, 0.95], [rock(9.6 * s, i + 7, 2).scale(1.15, 0.42, 1.1).translate(x, y + tall * 1.02, z), 0x7d4426, 0.95]); solid({ x, z, w: 15 * s, d: 14 * s, h: y + tall * 1.15, angle: 0 }); }
    place(list, steel, 3500);
  }
  function works(steel) {
    const list = [], floor = [], lay = (shape, hex) => floor.push([shape, hex, 0.95]), add = (shape, hex, r = 0.85, m = 0) => list.push([shape, hex, r, m]), CONCRETE = 0xb09a7c, IRON = 0x6b6258, RUST = 0x8a4a2c;
    // The airstrip.
    { const { x, z0, z1, half, y } = STRIP, on = y + 0.35, mark = (w, d, a, b, hex, up = 0) => lay(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(a, on + up, b), hex); mark(half * 2 + 8, z1 - z0, x, (z0 + z1) / 2, 0x6d6152); mark(22, z1 - z0 - 240, x + 180, (z0 + z1) / 2, 0x7a6c5a); for (const z of [z0 + 130, (z0 + z1) / 2, z1 - 130]) mark(180, 22, x + 90, z, 0x7a6c5a, 0.05); mark(420, 720, x + 420, 6150, 0xa39274, 0.02);
      for (let z = z0 + 150; z < z1 - 150; z += 60) mark(1.1, 30, x, z, 0xe9dfc8, 0.12); for (const e of [z0 + 34, z1 - 34]) for (let k = 0; k < 10; k++) mark(2, 30, x + (k - 4.5) * 4.8, e, 0xe9dfc8, 0.12); }
    // The oil field: pipes, and two tall flames.
    { const y = WELLS.y; for (const z of [-2130, -1800, -1470]) { add(new THREE.CylinderGeometry(1.1, 1.1, 900, 8).rotateZ(Math.PI / 2).translate(2925, y + 2, z), RUST, 0.6, 0.4); for (let x = 2500; x < 3380; x += 40) add(cube(0.8, 2, 3, x, y, z), IRON); } for (const z of [-2210, -1390]) { add(pole(0.7, 1.4, 58, 2440, y, z, 8), IRON, 0.5, 0.4); add(pole(2.2, 1.4, 4, 2440, y + 57, z, 10), RUST, 0.5, 0.4); solid({ x: 2440, z, w: 5, d: 5, h: y + 62, angle: 0, tall: true }); }
      const fire = new THREE.Mesh(combine([-2210, -1390].flatMap((z) => [[new THREE.SphereGeometry(3.4, 12, 10).scale(1, 2.6, 1).translate(2440, y + 69, z), 0xffffff], [new THREE.SphereGeometry(2.2, 12, 10).scale(1, 2.4, 1).translate(2441.5, y + 77, z + 1), 0xffffff]])), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.6, 0.5) })); group.add(fire); }
    // The base: walls against explosions, watch towers, gates in the rock and a ring road.
    { const { x, z, y } = BASE, ring = (r, w, hex, up) => lay(new THREE.RingGeometry(r, r + w, 72).rotateX(-Math.PI / 2).translate(x, y + 0.35 + up, z), hex); ring(560, 16, 0x6d6152, 0.02); ring(150, 10, 0x6d6152, 0.02); for (const a of [0.66, 2.48, 3.8, 5.62]) { const len = 400; lay(new THREE.PlaneGeometry(len, 14).rotateX(-Math.PI / 2).translate(355, y + 0.36, 0).rotateY(a).translate(x, 0, z), 0x6d6152); }
      for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; if (Math.abs(a - Math.PI) < 0.3) continue; const u = x + Math.cos(a) * 640, v = z - Math.sin(a) * 640; add(cube(5, 9, 210).rotateY(a).translate(u, y, v), CONCRETE, 0.95); add(cube(6, 1, 210, 0, 9, 0).rotateY(a).translate(u, y, v), RUST, 0.7); solid({ x: u, z: v, w: 7, d: 210, h: y + 10, angle: a }); if (i % 3 === 0) { for (const [p, q] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) add(cube(0.8, 22, 0.8, u + p, y, v + q), IRON, 0.5, 0.4); add(cube(9, 5, 9, u, y + 22, v), CONCRETE); add(cube(10.5, 0.8, 10.5, u, y + 27, v), RUST); solid({ x: u, z: v, w: 9, d: 9, h: y + 28, angle: 0 }); } }
      for (const a of [0.35, -0.35, 1.5, -1.5]) { const r = 868, u = x + Math.cos(a) * r, v = z - Math.sin(a) * r / 1.12; for (const [w, h, d, up, hex] of [[70, 44, 40, 0, CONCRETE], [44, 30, 41, 0, 0x1a1714], [76, 6, 44, 44, RUST]]) add(cube(d, h, w, 0, up, 0).rotateY(a).translate(u, y, v), hex, 0.9); solid({ x: u, z: v, w: 42, d: 74, h: y + 50, angle: a }); }
      for (const [dx, dz] of [[-300, 40], [-250, -120], [260, 60], [40, 300], [-60, -310]]) { add(cube(34, 9, 18, x + dx, y, z + dz), 0xcbb189, 0.9); add(cube(35, 1, 19, x + dx, y + 9, z + dz), RUST, 0.8); add(cube(35, 2, 0.6, x + dx, y + 4.5, z + dz + 9), 0x1f2a30, 0.2, 0.4); solid({ x: x + dx, z: z + dz, w: 35, d: 19, h: y + 10, angle: 0 }); } }
    // An old ship that the sea left on the beach.
    { const z = -9300, x = coast(z) + 25, hull = [[0, -46], [7, -30], [8.5, 0], [8, 34], [6, 42]], points = [...hull, ...hull.map(([a, b]) => [-a, b]).reverse()], shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), turn = (g) => g.rotateZ(0.22).rotateY(0.6).translate(x, 1, z); add(turn(new THREE.ExtrudeGeometry(shape, { depth: 13, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 11, 0)), RUST, 0.9, 0.2); add(turn(cube(12, 10, 14, 0, 11, 26)), 0xa08a6c); add(turn(pole(1.8, 2.2, 9, 0, 21, 27)), RUST); add(turn(pole(0.3, 0.4, 22, 0, 11, -12, 6)), IRON); solid({ x, z, w: 24, d: 92, h: 22, angle: 0.6 }); }
    place(floor, steel, 0); place(list, steel, 4000).layers.enable(1);
  }

  // ---------- Palms where there is water, dry bushes everywhere else ----------
  const PALMS = 1500, BUSHES = 3600, REACH = 1000; let palms = null, bushes = null, plantedAt = vector(1e9);
  function makePlants(steel) {
    const leaf = (turn, down) => { const g = new THREE.PlaneGeometry(1.1, 5, 2, 5).rotateX(-Math.PI / 2).translate(0, 0, -2.5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = -p.getZ(i) / 5; p.setY(i, 1.3 * k - (2.5 + down) * k * k - Math.abs(p.getX(i)) * 0.5); p.setX(i, p.getX(i) * (1.1 - 0.9 * k)); } g.computeVertexNormals(); return g.rotateY(turn); };
    const crown = []; for (let i = 0; i < 13; i++) crown.push([leaf(i * 2.4, i % 3).translate(0, 9.3, 0), i % 2 ? 0x55702c : 0x6b7f36, 0.8]); const palm = combine([[new THREE.CylinderGeometry(0.24, 0.42, 9.4, 6, 3, true).translate(0, 4.7, 0), 0x7d6145], ...crown]);
    const bush = combine([0, 1, 2].map((i) => [new THREE.IcosahedronGeometry(1 - i * 0.2, 1).scale(1, 0.6, 1).translate(i ? Math.cos(i * 2.5) * 0.9 : 0, 0.45, i ? Math.sin(i * 2.5) * 0.9 : 0), [0x7a7544, 0x8d8250, 0x68683c][i], 0.95]));
    [palms, bushes] = [[palm, PALMS], [bush, BUSHES]].map(([shape, most]) => { const one = new THREE.InstancedMesh(shape, steel, most); one.count = 0; one.frustumCulled = false; one.receiveShadow = true; group.add(one); return one; });
  }
  function put(mesh, n, x, y, z, s, a) { const list = mesh.instanceMatrix.array, o = n * 16, cos = Math.cos(a) * s, sin = Math.sin(a) * s; list[o] = cos; list[o + 1] = 0; list[o + 2] = -sin; list[o + 3] = 0; list[o + 4] = 0; list[o + 5] = s; list[o + 6] = 0; list[o + 7] = 0; list[o + 8] = sin; list[o + 9] = 0; list[o + 10] = cos; list[o + 11] = 0; list[o + 12] = x; list[o + 13] = y - 0.2; list[o + 14] = z; list[o + 15] = 1; }
  function plant(me) {
    if (Math.hypot(me.x - plantedAt.x, me.z - plantedAt.z) < 110) return; plantedAt.copy(me); let n = 0, k = 0; const busy = (x, z) => onRoad(x, z) || box(x, z, STRIP.area) || box(x, z, WELLS.area, -80) || box(x, z, DEPOT.area) || Math.hypot(x - BASE.x, z - BASE.z) < 700;
    if (me.y - high(me.x, me.z) < 900) {
      for (let j = Math.floor((me.z - REACH) / 15); j * 15 < me.z + REACH; j++) for (let i = Math.floor((me.x - REACH) / 15); i * 15 < me.x + REACH && n < PALMS; i++) { const c = chance(i, j, 1); if (c > 0.6) continue; const x = (i + chance(i, j, 2)) * 15, z = (j + chance(i, j, 3)) * 15, far = Math.hypot(x - OASIS[0], z - OASIS[1]); let much = far < 420 ? 0.62 * (1 - smoothstep(far, 200, 420)) : 0; if (!much && c < 0.07 && x < 8800 && x > 250) much = toRiver(x, z)[0] < 95 ? 0.07 : 0; much = Math.max(much, 0.08 * town(x, z)); if (c > much || busy(x, z)) continue; const y = high(x, z); if (y > 1.5) put(palms, n++, x, y, z, 0.8 + chance(i, j, 4) * 0.7, c * 90); }
      for (let j = Math.floor((me.z - REACH) / 26); j * 26 < me.z + REACH; j++) for (let i = Math.floor((me.x - REACH) / 26); i * 26 < me.x + REACH && k < BUSHES; i++) { const c = chance(i, j, 5), x = (i + chance(i, j, 6)) * 26, z = (j + chance(i, j, 7)) * 26; if (c > 0.55 * smoothstep(noise(x / 420, z / 420, 13), 0.35, 0.75) || busy(x, z) || salty(x, z) > 0.2) continue; const y = high(x, z); if (y < 2 || y > 520 || Math.abs(high(x + 12, z) - y) + Math.abs(high(x, z + 12) - y) > 6) continue; put(bushes, k++, x, y, z, 0.8 + chance(i, j, 8) * 1.5, c * 90); }
    }
    palms.count = n; bushes.count = k; palms.instanceMatrix.needsUpdate = bushes.instanceMatrix.needsUpdate = true;
  }

  // ---------- The map for the radar, the depth for the sea, and showing it ----------
  const chart = document.createElement('canvas'); chart.width = W; chart.height = H; let shore = null, on = false;
  function drawChart() { const g = chart.getContext('2d'), image = g.createImageData(W, H); for (let i = 0; i < W * H; i++) { const y = heights[i], o = i * 4; if (y <= 0) continue; const k = Math.min(1, y / 900); image.data.set([200 + 20 * k, 160 - 40 * k, 95 - 20 * k, 75 + 110 * k], o); if (i % W && heights[i - 1] <= 0 || i % W < W - 1 && heights[i + 1] <= 0 || heights[i - W] <= 0 || heights[i + W] <= 0) image.data.set([250, 226, 160, 235], o); } g.putImageData(image, 0, 0); }
  function depthMap() { const data = new Uint16Array(W * H); for (let i = 0; i < W * H; i++) data[i] = THREE.DataUtils.toHalfFloat(clamp(heights[i], -100, 2700)); const t = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
  function build() {
    if (built) return; built = true; const steel = materials.solid('land', { vertexColors: true, side: THREE.DoubleSide });
    terrain(ground(paintMap())); villages(steel); stones(steel); works(steel); makePlants(steel); drawChart(); shore = { map: depthMap(), x: X0 - STEP / 2, z: Z0 - STEP / 2, wide: W * STEP, deep: H * STEP, high };
    group.matrixAutoUpdate = false; scene.add(group); group.traverse((one) => { one.updateMatrixWorld(true); one.matrixAutoUpdate = false; });
    for (const one of homes) one.sphere = one.boundingSphere || one.geometry.boundingSphere || (one.geometry.computeBoundingSphere(), one.geometry.boundingSphere);
  }
  function show(yes) { if (yes) build(); if (on === yes) return; on = yes; group.visible = yes; if (yes) water.shore = shore; city.visit(yes ? api : null); water.visit(yes); clouds.visit(yes ? shore : null, () => false); plantedAt.x = 1e9; }
  function update(camera, screenHeight, redraw) {
    const plainFrom = 3.3 * 0.8 * screenHeight / (2 * Math.tan(camera.fov * Math.PI / 360)); plant(camera.position);
    for (const mesh of homes) { const data = mesh.userData, s = mesh.sphere, far = s.center.distanceTo(camera.position) - s.radius; data.distance = far + s.radius * 0.5; if (data.near) { const m = far > plainFrom ? data.far : data.near; if (mesh.material !== m) mesh.material = m; } if (data.until) mesh.visible = far < data.until; if (redraw) mesh.castShadow = !!data.shadow && far < data.shadow; }
    for (const mesh of chunks) mesh.userData.distance = mesh.geometry.boundingSphere.center.distanceTo(camera.position) - mesh.geometry.boundingSphere.radius * 0.5;
  }
  const api = { gentle: false, show, update, high, solidAt, hidden, solid, lines, outOf: (x, z, y = 0) => vector(x, y, z), into: () => [1e9, 1e9], tube: () => 0, town, group, homes, chart, RIVER, SPOTS, STRIP, WELLS, DEPOT, BASE, MOVERS, box: { x: X0, z: Z0, wide: (W - 1) * STEP, deep: (H - 1) * STEP }, sea: [[[-700, 7500], [-800, 4500], [-700, 1500], [-800, -1500], [-600, -3300], [-330, -4500]], [[-1200, -11500], [-900, -9000], [-800, -7000], [-600, -5600], [-330, -4750]]], get on() { return on; }, get built() { return built; } };
  return api;
};

// One land for the rest of the game: whatever is asked goes to the one that was chosen.
// makers: every land by its name; the first one is ready, the others are functions that make them when they are needed, so the game starts quickly.
window.joinLands = function joinLands(makers) {
  'use strict';
  const all = {}, names = Object.keys(makers); let now = names[0];
  for (const name of names) { let made = typeof makers[name] === 'function' ? null : makers[name]; Object.defineProperty(all, name, { enumerable: true, get: () => (made ||= makers[name]()) }); }
  const land = { all, get country() { return now; }, use(name) { if (name === now || !names.includes(name)) return; all[now].show(false); now = name; } };
  for (const key of Object.keys(all[now])) Object.defineProperty(land, key, { get: () => all[now][key], set: (value) => { all[now][key] = value; } });
  return land;
};
