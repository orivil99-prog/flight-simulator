// Tel Aviv, generated in code. Units are metres. North is -Z, east is +X.
//
// The city is planned on a straight "plan" grid (u = metres from the waterline,
// v = metres south) and then gently bent by warp(), so the streets curve but
// the coast stays straight. Everything is placed on the plan inside the blocks
// between the roads, which is what keeps buildings and trees off the roads.
//
// Flat things (sand, asphalt, lawns, lane markings) all lie at height 0 and are
// painted in a fixed order, so they never flicker against each other.
window.createCity = function createCity(scene, materials) {
  'use strict';

  // ---------- City plan ----------
  const DETAIL_DISTANCE = 2200;     // trees, balconies, roof tanks, lane markings
  const BEACH = 60;                 // beach width
  const CITY_SOUTH = 6500, CITY_NORTH = -6500, OUTER = 13000, EAST = 12000;
  const HIGHWAY = 2950, HIGHWAY_HALF = 45;
  const STREET_HALF = 9;            // half width of the main east-west streets
  const PARK = [-4550, -4050];      // Yarkon park
  const AZRIELI = [-1090, -700];    // the block of the Azrieli towers
  const MARINA = [-1730, -1110];
  const FLOOR = 3.1;
  // The airport between the sea and the city (see airport.js): middle of the runway, its two ends, and the whole field.
  const AIRPORT = { x: 330, z0: -6480, z1: -4680, half: 22.5, field: [198, 549, -6880, -4559] };
  const airportTile = (i, j, lines, outer) => !outer && i === 1 && lines[j + 1] <= PARK[0];
  // Would something this high stand on the field, or in the way of a landing plane?
  function inTheWay(x, z, height) {
    const out = Math.max(AIRPORT.z0 - z, z - AIRPORT.z1), [x0, x1, z0, z1] = AIRPORT.field;
    if (x > x0 - 15 && x < x1 + 15 && z > z0 - 15 && z < z1) return true;
    return out > 0 && Math.abs(x - AIRPORT.x) < 90 + out * 0.1 && height > Math.max(0, (out - 60) * 0.045);
  }

  // Main north-south roads: [distance from the sea, half width, has a tree median]
  const AVENUES = [
    [90, 10], [190, 8], [560, 10], [930, 17, true], [1390, 10], [1800, 10], [2240, 17, true],
    [2650, 10], [HIGHWAY, HIGHWAY_HALF], [3250, 10], [3700, 10], [4150, 10], [4650, 10], [5200, 10]
  ];
  const OUTER_AVENUES = [
    [90, 10], [1100, 10], [2050, 10], [HIGHWAY, HIGHWAY_HALF], [3900, 10], [5200, 10], [6200, 10],
    [7150, 10], [8100, 10], [9100, 10], [10050, 10], [11000, 10], [EAST, 10]
  ];

  // ---------- Repeatable random numbers ----------
  function randomFrom(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const seedOf = (a, b, c) => Math.imul(a + 101, 73856093) ^ Math.imul(b + 503, 19349663) ^ Math.imul(c + 7, 83492791);

  // Main east-west streets, at uneven distances, passing through the fixed lines.
  function streetLines(from, to, fixed, min, max, seed) {
    const random = randomFrom(seed), lines = [from];
    for (const stop of [...fixed, to]) {
      const start = lines[lines.length - 1];
      const count = Math.max(1, Math.round((stop - start) / ((min + max) / 2)));
      const step = (stop - start) / count;
      for (let k = 1; k < count; k++) lines.push(start + step * (k + (random() - 0.5) * 0.4));
      lines.push(stop);
    }
    return lines;
  }
  const STREETS = streetLines(CITY_NORTH, CITY_SOUTH, [...PARK, ...AZRIELI], 380, 620, 11);

  // ---------- Plan -> world ----------
  function warp(u, v) {
    const t = Math.min(1, Math.max(0, (u - 200) / 2300)), s = t * t * (3 - 2 * t);
    return [
      u + s * (90 * Math.sin(v / 1900 + 0.6) + 40 * Math.sin(v / 700 + u / 1500)),
      v + s * (110 * Math.sin(u / 1700 + 0.4) + 35 * Math.sin(u / 650 + v / 2100))
    ];
  }
  // Position, direction and local stretching of the plan around one point.
  function frameAt(u, v) {
    const [x, z] = warp(u, v), [xu, zu] = warp(u + 1, v), [xv, zv] = warp(u, v + 1);
    const a = xu - x, b = xv - x, c = zu - z, d = zv - z, det = a * d - b * c;
    return { x, z, angle: -Math.atan2(c, a), inverse: [d / det, -b / det, -c / det, a / det] };
  }
  // Half size, on the plan, of a w x d box standing at this frame.
  function planExtent(frame, w, d) {
    const cos = Math.cos(frame.angle), sin = Math.sin(frame.angle), [a, b, c, e] = frame.inverse;
    return [
      Math.abs(a * cos - b * sin) * w / 2 + Math.abs(a * sin + b * cos) * d / 2,
      Math.abs(c * cos - e * sin) * w / 2 + Math.abs(c * sin + e * cos) * d / 2
    ];
  }
  const riverLine = (u) => -4300 + Math.min(1, Math.max(0, (u - 150) / 600)) * (110 * Math.sin(u / 430) + 40 * Math.sin(u / 190));
  const RIVER_HALF = 26;

  // ---------- Painting flat areas ----------
  const flatMaterial = materials.ground;
  const colorCache = new Map();
  const rgb = (hex) => {
    if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
    return colorCache.get(hex);
  };
  class Paint {
    constructor() { this.position = []; this.color = []; this.kind = []; this.index = []; }
    grid(columns, rows, point, hex) {
      const start = this.position.length / 3, c = rgb(hex), kind = materials.KIND[SURFACE.get(hex) || 'paving'];
      for (let i = 0; i <= columns; i++) for (let j = 0; j <= rows; j++) {
        const [x, z] = point(i / columns, j / rows);
        this.position.push(x, 0, z);
        this.color.push(c.r, c.g, c.b);
        this.kind.push(kind);
      }
      for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
        const a = start + i * (rows + 1) + j, b = a + rows + 1;
        this.index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    rect(u0, u1, v0, v1, hex, step = 50) {
      this.grid(Math.ceil((u1 - u0) / step), Math.ceil((v1 - v0) / step),
        (s, t) => warp(u0 + (u1 - u0) * s, v0 + (v1 - v0) * t), hex);
    }
    // A painted line along a road: axis 'u' runs north-south, 'v' runs east-west.
    line(axis, at, from, to, width, hex, dash = 0, gap = 0) {
      for (let p = from; p < to; p += dash ? dash + gap : to - from) {
        const end = dash ? Math.min(p + dash, to) : to;
        if (axis === 'u') this.rect(at - width / 2, at + width / 2, p, end, hex);
        else this.rect(p, end, at - width / 2, at + width / 2, hex);
      }
    }
    mesh(order) {
      if (!this.index.length) return null;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
      geometry.setAttribute('kind', new THREE.Float32BufferAttribute(this.kind, 1));
      const normal = new Float32Array(this.position.length);
      for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
      geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      // Last painted = on top, so it is drawn first (see the ground material).
      const quads = this.index.length / 6, index = new Uint32Array(this.index.length);
      for (let q = 0; q < quads; q++) for (let k = 0; k < 6; k++) index[q * 6 + k] = this.index[(quads - 1 - q) * 6 + k];
      geometry.setIndex(new THREE.BufferAttribute(index, 1));
      const mesh = new THREE.Mesh(geometry, flatMaterial);
      mesh.renderOrder = -order;
      return mesh;
    }
  }
  const COLOR = {
    land: 0xc6c1b6, sand: 0xe6d3a3, asphalt: 0x75777a, sidewalk: 0xc2bdb0,
    promenade: 0xd9cdb8, grass: 0x7f9a58, line: 0xf2f2ec, yellowLine: 0xf0d060, river: 0x3f7f93, bank: 0x8a8a60, gravel: 0x8b8378
  };

  // What each painted colour is made of (see materials.js). Anything else is paving.
  const YARDS = [0xb7ae98, 0xa3a884, 0xaca78f, 0x94a276];
  const SURFACE = new Map([
    [COLOR.sand, 'sand'], [COLOR.asphalt, 'asphalt'], [COLOR.river, 'water'],
    [COLOR.land, 'suburb'], [COLOR.line, 'paint'], [COLOR.yellowLine, 'paint'],
    ...[COLOR.grass, COLOR.bank, COLOR.gravel, ...YARDS].map((hex) => [hex, 'soil'])
  ]);

  // ---------- Building walls with windows (see materials.js) ----------
  const HOME = { pitch: [3.4, FLOOR], low: [0.24, 0.3], high: [0.76, 0.76], glass: 0x7d909b, plaster: 1, shutters: 1, tilt: 0.05 };
  const homeMaterial = materials.facade('home', HOME), farHomeMaterial = materials.facade('home', HOME, true);
  const hotelMaterial = materials.facade('hotel', { pitch: [3.6, 3.5], low: [0.08, 0.24], high: [0.92, 0.88], glass: 0x86a3b3, plaster: 1, tilt: 0.05 });
  const towerMaterial = materials.facade('tower', { pitch: [1.5, 3.5], low: [0.035, 0.03], high: [0.965, 0.97], glass: 0x8fb3c6, plaster: 0, tilt: 0.045 });
  const azrieliMaterial = materials.facade('azrieli', { pitch: [1.5, 3.5], low: [0.12, 0.1], high: [0.88, 0.9], glass: 0x7898ac, plaster: 1, tilt: 0.045 });

  // ---------- Shapes ----------
  const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

  // Boxes with only some of their sides (1 east, 2 west, 4 top, 8 bottom, 16 south, 32 north).
  // Sides that face away from the camera are left out, which makes thousands of boxes cheaper.
  const boxVariants = new Map();
  function boxWith(sides) {
    if (!boxVariants.has(sides)) {
      const box = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) box.setAttribute(name, unitBox.getAttribute(name));
      box.setIndex(Array.from(unitBox.index.array).filter((_, i) => sides & (1 << Math.floor(i / 6))));
      boxVariants.set(sides, box);
    }
    return boxVariants.get(sides);
  }
  const openBox = boxWith(55); // everything but the bottom
  // When shadows are drawn, the sides turned away from the sun are needed too: they make the shadow.
  const SHADOW_SIDES = 1 | 16 | 32;
  function visibleBox(mesh, camera, always) {
    const { center, radius } = mesh.boundingSphere, dx = camera.x - center.x, dz = camera.z - center.z, distance = Math.hypot(dx, dz);
    if (distance <= radius * 1.02) return boxWith(camera.y < 40 ? 63 : 55);
    const limit = -Math.sin(Math.min(Math.PI / 2, mesh.userData.turn + Math.asin(radius / distance))) * distance;
    return boxWith(always | (camera.y > 1 ? 4 : 0) | (camera.y < 40 ? 8 : 0)
      | (dx > limit ? 1 : 0) | (-dx > limit ? 2 : 0) | (dz > limit ? 16 : 0) | (-dz > limit ? 32 : 0));
  }

  // Joins simple shapes into one coloured shape.
  // Corners used by several triangles are stored once, which is faster to draw.
  function combine(parts) {
    const position = [], normal = [], color = [], surface = [], index = [], known = new Map();
    parts.forEach(([shape, hex, roughness = 0.9, metalness = 0], part) => {
      const g = shape.index ? shape.toNonIndexed() : shape, c = rgb(hex);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i += 3) {
        const corner = [p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]];
        const key = part + ':' + corner.map((value) => value.toFixed(3)).join();
        if (!known.has(key)) {
          known.set(key, position.length / 3);
          position.push(...corner.slice(0, 3)); normal.push(...corner.slice(3)); color.push(c.r, c.g, c.b); surface.push(roughness, metalness);
        }
        index.push(known.get(key));
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('surface', new THREE.Float32BufferAttribute(surface, 2));
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    return geometry;
  }
  function ball(radius) { // rounded shading on a very simple ball
    const g = new THREE.IcosahedronGeometry(radius, 0), p = g.attributes.position.array;
    g.setAttribute('normal', new THREE.BufferAttribute(p.map((n) => n / radius), 3));
    return g;
  }
  const treeShape = combine([
    [new THREE.CylinderGeometry(0.16, 0.22, 2.6, 5, 1, true).translate(0, 1.3, 0), 0x6f5a42],
    [ball(2.1).scale(1, 0.85, 1).translate(0.2, 3.7, 0), 0x5b7f3a],
    [ball(1.6).rotateY(1).translate(-0.7, 4.6, 0.5), 0x6b9144]
  ]);
  const farTreeShape = combine([[ball(2.3).scale(1, 1.05, 1).translate(0, 3.7, 0), 0x608539]]);
  const tinyTreeShape = (() => { // a few pixels on the screen
    const g = new THREE.OctahedronGeometry(2.7, 0), p = g.attributes.position.array;
    g.setAttribute('normal', new THREE.BufferAttribute(p.map((n) => n / 2.7), 3));
    return combine([[g.translate(0, 3.5, 0), 0x608539]]);
  })();
  const palmShape = (() => {
    const parts = [[new THREE.CylinderGeometry(0.17, 0.28, 8, 5, 1, true).translate(0, 4, 0), 0x86704f]];
    for (let i = 0; i < 8; i++) {
      const leaf = new THREE.BufferGeometry(); // two bent triangles pairs, drooping outwards
      const p = [[0, 8, 0], [1.6, 8.9, 0.45], [1.6, 8.9, -0.45], [3.4, 7.5, 0]];
      leaf.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[1], p[2], p[2], p[1], p[3]].flat(), 3));
      leaf.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0.2, 0.97, 0]).flat(), 3));
      parts.push([leaf.rotateY(i * Math.PI / 4), i % 2 ? 0x5d8a3c : 0x4d7834]);
    }
    return combine(parts);
  })();
  const heaterShape = combine([ // white tank and a dark solar panel leaning towards the south
    [new THREE.CylinderGeometry(0.33, 0.33, 1.5, 7).rotateZ(Math.PI / 2).translate(0, 1.25, -0.5), 0xffffff, 0.35],
    [new THREE.PlaneGeometry(1.7, 1.6).rotateX(-0.85).translate(0, 0.6, 0.45), 0x24385a, 0.08, 0.5]
  ]);
  const farHeaterShape = combine([
    [new THREE.PlaneGeometry(1.5, 0.66).rotateX(-1.1).translate(0, 1.35, -0.5), 0xffffff, 0.35],
    [new THREE.PlaneGeometry(1.7, 1.6).rotateX(-0.85).translate(0, 0.6, 0.45), 0x24385a, 0.08, 0.5]
  ]);
  const yachtShape = (() => {
    const outline = new THREE.Shape([[-1.6, -5.5], [1.6, -5.5], [1.8, 0], [1.1, 3.6], [0, 6], [-1.1, 3.6], [-1.8, 0]].map((p) => new THREE.Vector2(...p)));
    return combine([
      [new THREE.ExtrudeGeometry(outline, { depth: 1.5, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 1.4, 0), 0xffffff, 0.2],
      [new THREE.BoxGeometry(2, 0.8, 4.2).translate(0, 1.8, -0.4), 0xdfe6ea, 0.25],
      [new THREE.BoxGeometry(2.04, 0.3, 3.4).translate(0, 1.85, -0.4), 0x24343f, 0.08, 0.6],
      [new THREE.BoxGeometry(0.16, 13, 0.16).translate(0, 7.5, 0.9), 0xe8e8e8, 0.3, 0.9],
      [new THREE.BoxGeometry(0.4, 0.4, 4.6).translate(0, 3.2, -1.5), 0x2b5c94]
    ]);
  })();
  const plainMaterial = materials.solid('plain', {}, 0.88);
  const bridgeMaterial = materials.solid('bridge', { vertexColors: true, side: THREE.DoubleSide }, 0.85);
  const paintedMaterial = materials.solid('painted', { vertexColors: true });
  const leafMaterial = materials.solid('leaf', { vertexColors: true, side: THREE.DoubleSide });

  // ---------- Drawing many copies of one shape ----------
  // items: [x, y, z, angle, scaleX, scaleY, scaleZ, colour]
  const matrix = new THREE.Matrix4(), tint = new THREE.Color();
  function copies(shape, material, items) {
    if (!items.length) return null;
    const mesh = new THREE.InstancedMesh(shape, material, items.length);
    const m = mesh.instanceMatrix.array;
    items.forEach(([x, y, z, angle, sx, sy, sz, hex = 0xffffff], i) => {
      const cos = Math.cos(angle), sin = Math.sin(angle), o = i * 16;
      m[o] = cos * sx; m[o + 2] = -sin * sx;
      m[o + 5] = sy;
      m[o + 8] = sin * sz; m[o + 10] = cos * sz;
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      mesh.setColorAt(i, tint.set(hex));
    });
    mesh.computeBoundingSphere();
    return mesh;
  }

  // ---------- Solid things the plane can hit ----------
  const CELL = 100, solids = new Map();
  function addSolid(solid) {
    const r = Math.hypot(solid.w, solid.d) / 2 + 3;
    for (let i = Math.floor((solid.x - r) / CELL); i <= Math.floor((solid.x + r) / CELL); i++) {
      for (let j = Math.floor((solid.z - r) / CELL); j <= Math.floor((solid.z + r) / CELL); j++) {
        const key = i * 10000 + j;
        if (solids.has(key)) solids.get(key).push(solid); else solids.set(key, [solid]);
      }
    }
  }
  // The building at this place, or undefined.
  // land: another country is shown now instead of this city (see land.js).
  let land = null; const away = [];
  function solidAt({ x, y, z }, margin) {
    if (land) return land.solidAt({ x, y, z }, margin);
    if (y > 500) return undefined;
    const near = solids.get(Math.floor(x / CELL) * 10000 + Math.floor(z / CELL));
    return near && near.find((s) => {
      if (y > s.h + margin || y < (s.low ?? -1e9) - margin) return false;
      const dx = x - s.x, dz = z - s.z, cos = Math.cos(s.angle), sin = Math.sin(s.angle);
      const px = dx * cos - dz * sin, pz = dx * sin + dz * cos;
      if (s.shape === 'round') return Math.hypot(px, pz) < s.w / 2 + margin;
      if (s.shape === 'triangle') { // inside all three sides
        return [0, 1, 2].every((k) => {
          const a = Math.PI / 3 + k * Math.PI * 2 / 3;
          return px * Math.sin(a) + pz * Math.cos(a) < s.w / 4 + margin;
        });
      }
      return Math.abs(px) < s.w / 2 + margin && Math.abs(pz) < s.d / 2 + margin;
    });
  }

  const hits = (place, margin) => !!solidAt(place, margin);

  // ---------- Blocks and buildings ----------
  const WALLS = [0xffffff, 0xfbf8f0, 0xf6f1e4, 0xf2efe8, 0xffffff, 0xeee6d6, 0xf8f8f8, 0xe9dcc6];
  const towers = [], hotels = [];
  const pick = (random, list) => list[Math.floor(random() * list.length)];

  // Cuts a rectangle with streets until the pieces are block sized.
  function cutBlocks(random, r, maxU, maxV, tile, half) {
    const ratioU = (r.u1 - r.u0) / maxU, ratioV = (r.v1 - r.v0) / maxV;
    if (Math.max(ratioU, ratioV) <= 1) { tile.blocks.push(r); return; }
    const t = 0.37 + 0.26 * random(), h = half * (0.85 + 0.35 * random());
    if (ratioU > ratioV) {
      const at = r.u0 + (r.u1 - r.u0) * t;
      tile.streets.push({ axis: 'u', at, from: r.v0, to: r.v1, half: h });
      cutBlocks(random, { ...r, u1: at - h }, maxU, maxV, tile, half);
      cutBlocks(random, { ...r, u0: at + h }, maxU, maxV, tile, half);
    } else {
      const at = r.v0 + (r.v1 - r.v0) * t;
      tile.streets.push({ axis: 'v', at, from: r.u0, to: r.u1, half: h });
      cutBlocks(random, { ...r, v1: at - h }, maxU, maxV, tile, half);
      cutBlocks(random, { ...r, v0: at + h }, maxU, maxV, tile, half);
    }
  }

  // Puts one box inside a plan rectangle, shrinking it if it would stick out.
  function placeBox(random, u0, u1, v0, v1, w, d) {
    let u = (u0 + u1) / 2, v = (v0 + v1) / 2, frame = frameAt(u, v);
    let [eu, ev] = planExtent(frame, w, d);
    const fit = Math.min(1, (u1 - u0) / 2 / eu, (v1 - v0) / 2 / ev);
    w *= fit; d *= fit; eu *= fit; ev *= fit;
    u += (random() - 0.5) * 2 * Math.max(0, (u1 - u0) / 2 - eu) * 0.8;
    v += (random() - 0.5) * 2 * Math.max(0, (v1 - v0) / 2 - ev) * 0.8;
    frame = frameAt(u, v);
    return { x: frame.x, z: frame.z, angle: frame.angle, w, d };
  }

  function fillBlock(random, block, tile, size) {
    const inset = 6, u0 = block.u0 + inset, u1 = block.u1 - inset, v0 = block.v0 + inset, v1 = block.v1 - inset;
    const longV = v1 - v0 > u1 - u0;
    const depth = longV ? u1 - u0 : v1 - v0, length = longV ? v1 - v0 : u1 - u0;
    const rows = Math.max(1, Math.round(depth / size.rowPitch)), rowDepth = depth / rows;
    for (let r = 0; r < rows; r++) {
      const count = Math.max(1, Math.round(length / (size.pitch * (0.85 + 0.3 * random())))), step = length / count;
      for (let k = 0; k < count; k++) {
        if (random() < size.empty) continue;
        const a = r * rowDepth + (r ? size.gap / 2 : 0), b = (r + 1) * rowDepth - (r < rows - 1 ? size.gap / 2 : 0);
        const p = k * step + (k ? size.gap / 2 : 0), q = (k + 1) * step - (k < count - 1 ? size.gap / 2 : 0);
        const deep = (b - a) * (0.82 + 0.18 * random()), wide = (q - p) * (0.8 + 0.2 * random());
        const box = longV
          ? placeBox(random, u0 + a, u0 + b, v0 + p, v0 + q, deep, wide)
          : placeBox(random, u0 + p, u0 + q, v0 + a, v0 + b, wide, deep);
        if (Math.min(box.w, box.d) < 6) continue;
        box.floors = size.floors(random);
        box.h = box.floors * FLOOR + 1;
        box.color = pick(random, WALLS);
        const first = r === 0 || (r < rows - 1 && random() < 0.5);
        box.front = (longV ? 0 : 2) + (first ? 0 : 1); // 0 west, 1 east, 2 north, 3 south
        tile.buildings.push(box);
      }
    }
  }
  const HOMES = { rowPitch: 25, pitch: 25, gap: 6, empty: 0.04, floors: (r) => 3 + Math.floor(r() * 4) };
  const OUTER_BLOCKS = { rowPitch: 62, pitch: 72, gap: 18, empty: 0.08, floors: (r) => 4 + Math.floor(r() * r() * 9) };

  // Around Azrieli the other towers are fewer and lower, so the three stand out from the sea.
  const nearAzrieli = (v) => Math.abs(v + 850) < 520;
  function towerChance(u, v) {
    if (u > 2240 && u < 3700 && nearAzrieli(v)) return u > HIGHWAY ? 0.16 : 0;
    if (u > 2650 && u < 3700 && v > -2900 && v < 900) return 0.3;
    if (u > 2240 && u < 2650 && ((v > -2600 && v < -1500) || (v > 300 && v < 1100))) return 0.14;
    if (u > 560 && u < 1390 && v > 500 && v < 1700) return 0.07;
    return 0.004;
  }
  function towerBlock(random, block, u, v) {
    const u0 = block.u0 + 8, u1 = block.u1 - 8, v0 = block.v0 + 8, v1 = block.v1 - 8;
    const base = placeBox(random, u0, u1, v0, v1, u1 - u0, v1 - v0);
    Object.assign(base, { h: 9 + random() * 5, color: 0xd8d6d0 });
    hotels.push(base);
    const side = Math.min(26 + random() * 12, (u1 - u0) * 0.8, (v1 - v0) * 0.8);
    const tower = placeBox(random, u0 + 2, u1 - 2, v0 + 2, v1 - 2, side, side * (0.8 + 0.3 * random()));
    const central = u > 2240 && u < 3700;
    Object.assign(tower, { h: central ? (nearAzrieli(v) ? 60 + random() * 30 : 75 + random() * 65) : 55 + random() * 45, color: pick(random, [0xffffff, 0xdfe7ea, 0xe8e2d6, 0xc9d6dd]) });
    towers.push(tower);
  }

  // The tall towers (see towers.js): their places are known first, so nothing else is built there.
  const skyline = createTowers({ frameAt, STREETS, AVENUES, STREET_HALF, addSolid, add: (mesh) => add(mesh), copies, unitBox, materials, Paint, combine });

  // ---------- Map tiles: everything between two avenues and two main streets ----------
  const tiles = [];
  const root = new THREE.Group();
  scene.add(root);
  root.matrixAutoUpdate = false;
  const LARGEST_TURN = 0.3; // no building is rotated more than this (radians)
  const add = (mesh, parent = root) => { // nothing in the city moves, so skip that work every frame
    if (mesh) { mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; parent.add(mesh); }
    return mesh;
  };

  // The ground and the walls of neighbouring tiles are drawn together in larger chunks.
  const chunks = new Map();
  function chunkAt(x, z, outer) {
    const size = outer ? 4500 : 1600, key = `${outer ? 1 : 0},${Math.floor(x / size)},${Math.floor(z / size)}`;
    if (!chunks.has(key)) chunks.set(key, { paint: new Paint(), walls: [] });
    return chunks.get(key);
  }

  function makeTile(i, j, avenues, lines, outer) {
    const [west, westHalf] = avenues[i], [east, eastHalf, eastMedian] = avenues[i + 1];
    const area = { u0: west + westHalf, u1: east - eastHalf, v0: lines[j] + STREET_HALF, v1: lines[j + 1] - STREET_HALF };
    const random = randomFrom(seedOf(i, j, outer));
    const u = (area.u0 + area.u1) / 2, v = (area.v0 + area.v1) / 2, [x, z] = warp(u, v);
    const tile = {
      x, z, area, outer, blocks: [], streets: [], buildings: [], trees: [], palms: [],
      seed: seedOf(i, j, 50 + outer), east: { at: east, half: eastHalf, median: eastMedian }, south: lines[j + 1], north: lines[j], details: null
    };
    const chunk = chunkAt(x, z, outer), { paint } = chunk;
    const tree = (tu, tv, scale) => { const [tx, tz] = warp(tu, tv); if (!inTheWay(tx, tz, 8) && skyline.clear(tx, tz, 2)) tile.trees.push([tx, tz, scale]); };

    if (lines[j] === PARK[0]) {
      paint.rect(area.u0, area.u1, area.v0, area.v1, COLOR.grass);
      for (let k = 0; k < (area.u1 - area.u0) * 0.7; k++) {
        const tu = area.u0 + 3 + random() * (area.u1 - area.u0 - 6), tv = area.v0 + 3 + random() * (area.v1 - area.v0 - 6);
        if (Math.abs(tv - riverLine(tu)) > RIVER_HALF + 22) tree(tu, tv, 1 + random() * 0.9);
      }
    } else if (airportTile(i, j, lines, outer)) {
      // empty: the airport is built here
    } else if (lines[j] === AZRIELI[0] && east === HIGHWAY) {
      tile.blocks.push({ ...area, kind: 'azrieli' });
    } else if (outer) {
      cutBlocks(random, area, 330, 330, tile, 8);
    } else {
      cutBlocks(random, area, i === 0 ? 1000 : 95 + random() * 35, i === 0 ? 260 : 110 + random() * 60, tile, 5.2);
    }

    for (const block of tile.blocks) {
      const { u0, u1, v0, v1 } = block, bu = (u0 + u1) / 2, bv = (v0 + v1) / 2;
      const hotelRow = i === 0 && !outer && bv > -3900 && bv < 3300;
      const small = Math.min(u1 - u0, v1 - v0) < 45;
      if (!block.kind) {
        block.kind = hotelRow ? 'hotels'
          : outer ? 'homes'
          : !small && random() < towerChance(bu, bv) ? 'tower'
          : random() < 0.045 ? 'garden' : 'homes';
      }
      paint.rect(u0, u1, v0, v1, COLOR.sidewalk);
      if (block.kind !== 'azrieli') paint.rect(u0 + 4, u1 - 4, v0 + 4, v1 - 4, block.kind === 'garden' ? COLOR.grass : pick(random, YARDS));

      if (block.kind === 'homes') fillBlock(random, block, tile, outer ? OUTER_BLOCKS : HOMES);
      if (block.kind === 'tower') towerBlock(random, block, bu, bv);
      if (block.kind === 'garden') {
        for (let k = 0; k < (u1 - u0) * (v1 - v0) / 160; k++) tree(u0 + 7 + random() * (u1 - u0 - 14), v0 + 7 + random() * (v1 - v0 - 14), 0.9 + random() * 0.8);
      }
      if (block.kind === 'hotels') {
        for (let p = v0 + 10; p < v1 - 38;) {
          const long = Math.min(36 + random() * 34, v1 - 10 - p);
          const box = placeBox(random, u0 + 10, u0 + 52, p, p + long, 20 + random() * 9, long);
          hotels.push(Object.assign(box, { h: 38 + random() * 50, color: pick(random, WALLS) }));
          p += long + 20 + random() * 24;
        }
      }
      if (!outer) { // street trees on the pavement around each block
        for (const [tv, n] of [[v0 + 2, u1 - u0], [v1 - 2, u1 - u0]]) {
          for (let p = 5; p < n - 5; p += 11 + random() * 9) tree(u0 + p, tv, 0.75 + random() * 0.5);
        }
        for (const [tu, n] of [[u0 + 2, v1 - v0], [u1 - 2, v1 - v0]]) {
          for (let p = 5; p < n - 5; p += 11 + random() * 9) tree(tu, v0 + p, 0.75 + random() * 0.5);
        }
      }
    }
    if (eastMedian) { // boulevard: a green strip with trees between the two roadways
      paint.rect(east - 5, east + 5, area.v0 + 8, area.v1 - 8, COLOR.grass);
      for (let p = area.v0 + 13; p < area.v1 - 13; p += 9) if (Math.abs(p - riverLine(east)) > 60) tree(east + (random() < 0.5 ? -2.5 : 2.5), p, 1 + random() * 0.5);
    }
    if (i === 0 && !outer) { // palms on both sides of the promenade
      for (let p = lines[j]; p < lines[j + 1]; p += 13) {
        for (const pu of [BEACH + 4, BEACH + 17]) if (Math.abs(p - riverLine(pu)) > RIVER_HALF + 8) tile.palms.push([pu, p, 0.85 + random() * 0.35]);
      }
    }
    tile.buildings = tile.buildings.filter((b) => !inTheWay(b.x, b.z, b.h) && skyline.clear(b.x, b.z, Math.hypot(b.w, b.d) / 2));
    for (const b of tile.buildings) {
      addSolid(b);
      chunk.walls.push([b.x, 0, b.z, b.angle, b.w, b.h, b.d, b.color]);
    }
    tiles.push(tile);
  }

  // ---------- Close-up details of one tile, made only when the plane is near ----------
  function makeDetails(tile) {
    const random = randomFrom(tile.seed), group = new THREE.Group();
    const boxes = [], stairs = [], heaters = [];
    for (const b of tile.buildings) {
      const cos = Math.cos(b.angle), sin = Math.sin(b.angle);
      const at = (px, pz) => [b.x + px * cos + pz * sin, b.z - px * sin + pz * cos];
      const alongX = b.front >= 2, side = b.front % 2 ? 1 : -1;
      const wide = alongX ? b.w : b.d, out = (alongX ? b.d : b.w) / 2 + 0.65;
      const long = Math.min(5.5, wide * 0.36), places = wide > 13 ? [-wide / 4, wide / 4] : [0];
      for (const place of places) for (let f = 1; f < b.floors; f++) {
        const [x, z] = alongX ? at(place, side * out) : at(side * out, place);
        boxes.push([x, f * FLOOR - 0.15, z, b.angle, alongX ? long : 1.3, 1.15, alongX ? 1.3 : long, b.color]);
      }
      const [sx, sz] = at((random() - 0.5) * b.w * 0.3, (random() - 0.5) * b.d * 0.3);
      stairs.push([sx, b.h, sz, b.angle, 4, 2.6, 3.4, b.color]); // stairwell
      const count = b.floors + Math.floor(random() * 3);
      for (let k = 0; k < count; k++) {
        const row = k % 2 ? 1 : -1, px = ((Math.floor(k / 2) + 0.5) / Math.ceil(count / 2) - 0.5) * (b.w - 3);
        const [hx, hz] = at(px, row * (b.d / 2 - 2));
        heaters.push([hx, b.h, hz, 0, 1, 1, 1]); // all panels face south
      }
    }
    // Simpler shapes replace the full ones where they would be only a few pixels large.
    const part = (mesh, data) => { if (mesh) Object.assign(add(mesh, group).userData, data); };
    part(copies(unitBox, plainMaterial, boxes), { box: true, turn: LARGEST_TURN, until: 1400, shadow: 350 });
    part(copies(unitBox, plainMaterial, stairs), { box: true, turn: LARGEST_TURN });
    part(copies(heaterShape, leafMaterial, heaters), { shapes: [[450, heaterShape], [Infinity, farHeaterShape]], until: 1800 });
    part(copies(treeShape, paintedMaterial, tile.trees.map(([x, z, s]) =>
      [x, 0, z, random() * 6.28, s, s * (0.9 + random() * 0.3), s, pick(random, [0xffffff, 0xe6f0d8, 0xd2dcc0, 0xfff2d0])])), { shapes: [[450, treeShape], [950, farTreeShape], [Infinity, tinyTreeShape]], shadow: 1300 });
    part(copies(palmShape, leafMaterial, tile.palms.map(([x, z, s]) => [x, 0, z, random() * 6.28, s, s, s])), { shadow: 1300 });

    // Lane markings. They stop before the junctions.
    const paint = new Paint(), { area, east, south, north } = tile;
    for (const s of tile.streets) paint.line(s.axis, s.at, s.from + 3, s.to - 3, 0.3, COLOR.line, 4, 5);
    const v0 = north + STREET_HALF + 5, v1 = south - STREET_HALF - 5;
    if (east.at === HIGHWAY) {
      for (const sign of [-1, 1]) {
        for (let lane = 1; lane < 5; lane++) paint.line('u', HIGHWAY + sign * (11 + lane * 6), north, south, 0.35, COLOR.line, 6, 10);
        for (const edge of [10.5, 41.5]) paint.line('u', HIGHWAY + sign * edge, north, south, 0.4, COLOR.line);
      }
    } else if (east.median) {
      for (const lane of [-11, 11]) paint.line('u', east.at + lane, v0, v1, 0.3, COLOR.line, 4, 6);
    } else {
      for (const lane of [-0.35, 0.35]) paint.line('u', east.at + lane, v0, v1, 0.25, COLOR.yellowLine);
      for (const lane of [-5, 5]) paint.line('u', east.at + lane, v0, v1, 0.3, COLOR.line, 4, 6);
    }
    const u0 = area.u0 === HIGHWAY + HIGHWAY_HALF ? HIGHWAY + BRIDGE_END : area.u0 + 5;
    const u1 = east.at === HIGHWAY ? HIGHWAY - BRIDGE_END : area.u1 - 5;
    paint.line('v', south, u0, u1, 0.4, COLOR.yellowLine);
    for (const lane of [-4.6, 4.6]) paint.line('v', south + lane, u0, u1, 0.3, COLOR.line, 4, 6);
    add(paint.mesh(-14), group);
    return group;
  }
  const BRIDGE_END = 130; // where the ramps of the bridges over the highway start

  function removeDetails(tile) {
    root.remove(tile.details);
    for (const mesh of tile.details.children) {
      if (mesh.isInstancedMesh) mesh.dispose(); else mesh.geometry.dispose();
    }
    tile.details = null;
  }

  // ---------- Build: land, coast (the water is in water.js) ----------
  const FAR = 100000;
  function sheet(u0, u1, v0, v1, hex, order) {
    const paint = new Paint();
    paint.grid(1, 1, (s, t) => [u0 + (u1 - u0) * s, v0 + (v1 - v0) * t], hex);
    return add(paint.mesh(order));
  }
  const ground = sheet(0, FAR, -FAR, FAR, COLOR.land, -20);

  const base = new Paint(); // everything not covered by a block is road
  base.rect(BEACH + 20, EAST, -OUTER, OUTER, COLOR.asphalt, 200);
  add(base.mesh(-19));

  const coast = new Paint();
  coast.rect(0, BEACH, -26000, 26000, COLOR.sand, 2000);
  coast.rect(BEACH, BEACH + 20, -OUTER, OUTER, COLOR.promenade, 1000);
  coast.rect(BEACH, BEACH + 1.2, -OUTER, OUTER, 0xf4eee0, 1000);
  coast.rect(BEACH + 9, BEACH + 12, -OUTER, OUTER, 0xb98f6c, 1000); // cycle path
  coast.rect(0, BEACH, MARINA[0], MARINA[1], 0xc8c2b4, 1000);        // marina quay
  add(coast.mesh(-18));

  // ---------- Build: city tiles ----------
  for (let i = 0; i < AVENUES.length - 1; i++) for (let j = 0; j < STREETS.length - 1; j++) makeTile(i, j, AVENUES, STREETS, 0);
  const outerRows = (from, to, fixed, seed) => streetLines(from, to, fixed, 850, 1150, seed);
  const northRows = outerRows(-OUTER, CITY_NORTH, [], 21), southRows = outerRows(CITY_SOUTH, OUTER, [], 22);
  const eastRows = outerRows(CITY_NORTH, CITY_SOUTH, PARK, 23);
  const eastAvenues = OUTER_AVENUES.filter(([u]) => u >= 5200);
  for (const [avenues, rows, kind] of [[OUTER_AVENUES, northRows, 1], [OUTER_AVENUES, southRows, 2], [eastAvenues, eastRows, 3]]) {
    for (let i = 0; i < avenues.length - 1; i++) for (let j = 0; j < rows.length - 1; j++) makeTile(i, j, avenues, rows, kind);
  }

  const mirrored = []; // large things that the water reflects
  for (const { paint, walls } of chunks.values()) {
    add(paint.mesh(-18));
    const mesh = add(copies(openBox, homeMaterial, walls));
    if (mesh) Object.assign(mesh.userData, { box: true, turn: LARGEST_TURN, shadow: 2900 }) && mirrored.push(mesh);
  }

  // Beyond the mapped city: houses on the same grid as the painted suburbs (see materials.js),
  // as close together as in the city at first, then fewer and fewer up to the horizon.
  {
    const random = randomFrom(31), groups = new Map();
    for (let i = 4; i < 380; i++) for (let j = -436; j < 436; j++) {
      const x = (i + 0.5) * 72, z = (j + 0.5) * 62;
      const out = Math.max(x - EAST, Math.abs(z) - OUTER);       // metres outside the mapped city
      if (x > EAST && Math.abs(z - warp(x, (PARK[0] + PARK[1]) / 2)[1]) < 285) continue; // the river park
      if (random() > 0.92 * Math.exp(-Math.max(out, 0) / 1000) + 0.015) continue;
      if (out < 250) { // the mapped city has a bent edge: fill exactly up to it
        const [east, , south] = [warp(EAST, z)[0], 0, Math.abs(warp(x, Math.sign(z) * OUTER)[1])];
        if (x < east + 45 && Math.abs(z) < south + 40) continue;
      }
      const key = `${Math.floor(x / 9000)},${Math.floor(z / 9000)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push([x, 0, z, 0, 44 + random() * 14, 13 + Math.floor(random() * random() * 9) * 3.2, 36 + random() * 10, pick(random, WALLS)]);
    }
    for (const items of groups.values()) Object.assign(add(copies(openBox, homeMaterial, items)).userData, { box: true, turn: 0.02 });
  }

  // ---------- Build: Yarkon river and highway ----------
  let riverMesh;
  {
    const river = new Paint(), banks = new Paint();
    banks.grid(120, 1, (s, t) => warp(EAST + (45000 - EAST) * s, PARK[0] + (PARK[1] - PARK[0]) * t), COLOR.grass);
    const ribbon = (paint, half, hex) => paint.grid(1800, 1, (s, t) => { // it runs on inland, into the haze
      const u = 45000 * s, widen = 1 + 0.5 * Math.max(0, 1 - u / 300);
      return warp(u, riverLine(u) + (t * 2 - 1) * half * widen);
    }, hex);
    ribbon(river, RIVER_HALF, COLOR.river);
    ribbon(banks, RIVER_HALF + 6, COLOR.bank);
    add(banks.mesh(-17));
    riverMesh = add(river.mesh(-16.5));
    riverMesh.userData.water = true;

    const over = new Paint(); // bridges over the river, and the railway along the highway
    const crossings = [[BEACH + 10, 6], ...AVENUES, ...OUTER_AVENUES.filter(([u]) => u > 5200 && u < EAST)];
    for (const [u, half] of crossings) {
      const v = riverLine(u);
      over.rect(u - half - 1.5, u + half + 1.5, v - 55, v + 55, 0xd0ccc0);
      over.rect(u - half, u + half, v - 55, v + 55, u < 80 ? COLOR.promenade : COLOR.asphalt);
    }
    over.rect(HIGHWAY - 8, HIGHWAY + 8, -OUTER, OUTER, COLOR.gravel);
    for (const rail of [-4.7, -3.3, 3.3, 4.7]) over.line('u', HIGHWAY + rail, -OUTER, OUTER, 0.3, 0x4a4541);
    add(over.mesh(-16));
  }

  // Raised road bridges over the highway.
  {
    const position = [], color = [];
    const quad = (a, b, c, d, hex) => {
      for (const p of [a, b, c, c, b, d]) { position.push(...p); color.push(rgb(hex).r, rgb(hex).g, rgb(hex).b); }
    };
    const height = (d) => { const t = Math.min(1, Math.max(0, (BRIDGE_END - Math.abs(d)) / 74)); return 7 * t * t * (3 - 2 * t); };
    for (const v of STREETS.slice(1, -1)) {
      const point = (d, side, y) => { const [x, z] = warp(HIGHWAY + d, v + side); return [x, y, z]; };
      for (let d = -BRIDGE_END; d < BRIDGE_END; d += 10) {
        const e = d + 10, h0 = height(d) + 0.05, h1 = height(e) + 0.05;
        const strip = (s0, s1, hex, lift = 0) => quad(point(d, s0, h0 + lift), point(d, s1, h0 + lift), point(e, s0, h1 + lift), point(e, s1, h1 + lift), hex);
        strip(-9, -0.25, COLOR.asphalt); strip(-0.25, 0.25, COLOR.yellowLine); strip(0.25, 9, COLOR.asphalt);
        const open = Math.abs(d + 5) < 50; // the part above the highway is open below
        for (const s of [-1, 1]) {
          strip(s > 0 ? 9 : -10, s > 0 ? 10 : -9, 0xd8d4c8, Math.min(1, h0));
          const low0 = open ? h0 - 1.3 : 0, low1 = open ? h1 - 1.3 : 0;
          quad(point(d, s * 10, h0 + Math.min(1, h0)), point(d, s * 10, low0), point(e, s * 10, h1 + Math.min(1, h1)), point(e, s * 10, low1), 0xc8c4b8);
        }
        if (open) quad(point(d, 10, h0 - 1.3), point(d, -10, h0 - 1.3), point(e, 10, h1 - 1.3), point(e, -10, h1 - 1.3), 0x8f8c84);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.computeVertexNormals();
    add(new THREE.Mesh(geometry, bridgeMaterial));
  }

  // ---------- Build: Azrieli towers ----------
  const azrieli = [];
  {
    const position = [], normal = [], facade = [];
    const middle = (2650 + 10 + HIGHWAY - HIGHWAY_HALF) / 2, v = (AZRIELI[0] + AZRIELI[1]) / 2;
    // Walls around an outline, plus a flat roof. Outline points are [x, z] around the centre.
    const prism = (cx, cz, angle, outline, h, smooth) => {
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const turn = ([x, z]) => [x * cos + z * sin, -x * sin + z * cos];
      const around = outline.reduce((sum, p, k) => sum + Math.hypot(p[0] - outline[(k + 1) % outline.length][0], p[1] - outline[(k + 1) % outline.length][1]), 0);
      let walked = 0;
      outline.forEach((p, k) => {
        const q = outline[(k + 1) % outline.length], length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const flat = [(q[1] - p[1]) / length, -(q[0] - p[0]) / length];
        const normalOf = (c) => turn(smooth ? [c[0] / Math.hypot(...c), c[1] / Math.hypot(...c)] : flat);
        for (const [c, y, s] of [[p, 0, 0], [p, h, 0], [q, 0, 1], [q, 0, 1], [p, h, 0], [q, h, 1]]) {
          const [x, z] = turn(c), [nx, nz] = normalOf(c);
          position.push(cx + x, y, cz + z); normal.push(nx, 0, nz); facade.push((smooth ? walked : 0) + s * length, y, h, smooth ? around : length);
        }
        for (const c of [[0, 0], q, p]) {
          const [x, z] = turn(c);
          position.push(cx + x, h, cz + z); normal.push(0, 1, 0); facade.push(0, h, h, 1);
        }
        walked += length;
      });
    };
    const ring = (n, r, start = 0) => Array.from({ length: n }, (_, k) => {
      const a = start - k * Math.PI * 2 / n; return [Math.sin(a) * r, Math.cos(a) * r];
    });
    // A row from north-west to south-east, so no tower hides another from the sea or the south.
    for (const [shape, du, dv, h, outline, w] of [
      ['square', -52, -105, 154, ring(4, 30, Math.PI / 4), 42.4],
      ['round', 0, 0, 187, ring(48, 23), 46],
      ['triangle', 52, 105, 169, ring(3, 32), 64]
    ]) {
      const frame = frameAt(middle + du, v + dv);
      prism(frame.x, frame.z, frame.angle, outline, h, shape === 'round');
      const solid = { x: frame.x, z: frame.z, angle: frame.angle, w, d: w, h, shape };
      azrieli.push(solid);
      addSolid(solid);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('facade', new THREE.Float32BufferAttribute(facade, 4));
    azrieliMaterial.side = THREE.DoubleSide;
    azrieliMaterial.shadowSide = THREE.BackSide;
    const mesh = add(new THREE.Mesh(geometry, azrieliMaterial));
    mesh.userData.shadow = Infinity;
    mirrored.push(mesh);

    const mall = placeBox(() => 0.5, middle - 112, middle + 112, AZRIELI[0] + 25, AZRIELI[1] - 25, 190, 300);
    hotels.push(Object.assign(mall, { h: 17, color: 0xdedbd2 }));
  }
  for (const all of [towers, hotels]) all.splice(0, all.length, ...all.filter((b) => skyline.clear(b.x, b.z, Math.hypot(b.w, b.d) / 2)));
  for (const box of [...towers, ...hotels]) addSolid(box);
  skyline.build(towerMaterial, plainMaterial, materials.facade('tower-round', { pitch: [1.5, 3.5], low: [0.035, 0.03], high: [0.965, 0.97], glass: 0x8fb3c6, plaster: 0, tilt: 0.045 }), mirrored);
  const boxItem = (b) => [b.x, 0, b.z, b.angle, b.w, b.h, b.d, b.color];
  for (const mesh of [add(copies(openBox, towerMaterial, towers.map(boxItem))), add(copies(openBox, hotelMaterial, hotels.map(boxItem)))]) {
    mesh.userData.shadow = Infinity;
    mirrored.push(mesh);
  }

  // ---------- Build: breakwaters and marina ----------
  const breakwaters = [];
  {
    const random = randomFrom(41), rocks = [], piers = [], yachts = [];
    const rockWall = (x0, z0, x1, z1) => {
      breakwaters.push([x0, z0, x1, z1]);
      const length = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / length, uz = (z1 - z0) / length;
      for (let p = 0; p <= length; p += 2.6) for (const row of [-4, 0, 4]) {
        const side = row + (random() - 0.5) * 2, s = 2.4 + random() * 1.5;
        rocks.push([x0 + ux * p - uz * side, row ? -0.3 : 1.2, z0 + uz * p + ux * side, random() * 6.28, s, s * 0.75, s * (0.8 + random() * 0.5), pick(random, [0xb9ae98, 0xa89e8a, 0xc6bca6, 0x978f80])]);
      }
    };
    for (let v = -6200; v <= 6200; v += 390) {
      const middle = v + (random() - 0.5) * 60, half = 75 + random() * 35;
      const clear = (a, b) => middle + half < a || middle - half > b;
      if (clear(MARINA[0] - 120, MARINA[1] + 120) && clear(-4440, -4160)) rockWall(-150, middle - half, -150, middle + half);
    }
    rockWall(-3, MARINA[0], -260, MARINA[0]);
    rockWall(-260, MARINA[0], -260, MARINA[1] - 70);
    rockWall(-3, MARINA[1], -200, MARINA[1]);
    for (let z = MARINA[0] + 60; z < MARINA[1] - 40; z += 78) {
      piers.push([-85, 0, z, 0, 175, 0.9, 3, 0xb59a78]);
      for (let x = -20; x > -170; x -= 6.5) for (const side of [-1, 1]) {
        if (random() < 0.2) continue;
        const s = 0.8 + random() * 0.45;
        yachts.push([x, 0, z + side * (2.5 + 6 * s), side > 0 ? 0 : Math.PI, s, s, s]);
      }
    }
    mirrored.push(add(copies(new THREE.IcosahedronGeometry(1, 0), plainMaterial, rocks)), add(copies(unitBox, plainMaterial, piers)), add(copies(yachtShape, leafMaterial, yachts)));
  }

  // ---------- Every frame: show details near the camera only ----------
  let started = false;
  const waiting = []; // finished details that are shown one by one, so the game stays smooth
  function visit(other) {
    land = other;
    if (other) { for (const one of root.children) if (one.visible && !one.userData.stay) { one.visible = false; away.push(one); } }
    else for (const one of away.splice(0)) one.visible = true;
  }
  function update(camera, screenHeight = 1080, redrawShadows = false) {
    if (land) {
      land.update(camera, screenHeight, redrawShadows);
      for (const one of root.children) if (one.userData.stay) { const { center, radius } = one.geometry.boundingSphere, distance = center.distanceTo(camera.position); one.userData.distance = distance - radius * 0.5; if (redrawShadows) one.castShadow = !!one.userData.shadow && distance - radius < one.userData.shadow; }
      return;
    }
    // From this distance a window is smaller than a pixel.
    const plainFrom = 3.4 * 0.8 * screenHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
    const { x, y, z } = camera.position;
    let nearest = null, best = DETAIL_DISTANCE;
    for (const tile of tiles) {
      if (tile.outer) continue;
      const distance = Math.hypot(tile.x - x, y, tile.z - z);
      if (tile.details) {
        tile.details.visible = distance < DETAIL_DISTANCE;
        if (distance > DETAIL_DISTANCE * 1.6) removeDetails(tile);
      } else if (distance < best) {
        if (!started) tile.details = add(makeDetails(tile));
        else { nearest = tile; best = distance; }
      }
    }
    if (waiting.length) waiting.pop().userData.ready = true;
    else if (nearest) {
      nearest.details = add(makeDetails(nearest));
      for (const mesh of nearest.details.children) { mesh.userData.ready = false; waiting.push(mesh); }
    }
    started = true;

    for (const group of root.children) {
      if (!group.visible) continue;
      for (const mesh of group.isGroup ? group.children : [group]) {
        const sphere = mesh.boundingSphere || mesh.geometry.boundingSphere, data = mesh.userData;
        if (!sphere) continue;
        const distance = sphere.center.distanceTo(camera.position);
        data.distance = distance - sphere.radius * 0.5; // near things are drawn first and hide the rest
        const far = distance - sphere.radius > plainFrom;
        if (mesh.material === homeMaterial || mesh.material === farHomeMaterial) mesh.material = far ? farHomeMaterial : homeMaterial;
        else if (mesh.renderOrder > 0 && !data.water) mesh.material = far ? materials.groundFar : materials.ground;
        if (group.isGroup) mesh.visible = data.ready !== false && distance < (data.until || Infinity);
        if (redrawShadows) mesh.castShadow = !!data.shadow && distance - sphere.radius < data.shadow;
        if (data.box) mesh.geometry = visibleBox(mesh, camera.position, redrawShadows && mesh.castShadow ? SHADOW_SIDES : 0);
        else if (data.shapes) mesh.geometry = data.shapes.find(([until]) => distance < until)[1];
      }
    }
  }

  // Is this place on the river? more: metres that still count beside it.
  const riverPoints = Array.from({ length: Math.ceil(EAST / 20) }, (_, i) => warp(i * 20, riverLine(i * 20)));
  function onRiver({ x, z }, more = 0) {
    if (x < 0 || x > EAST - 200 || Math.abs(z + 4300) > 500) return false;
    const reach = (RIVER_HALF + more) ** 2;
    for (let i = Math.max(1, Math.floor(x / 20) - 9), end = Math.min(riverPoints.length, i + 19); i < end; i++) {
      const [ax, az] = riverPoints[i - 1], bx = riverPoints[i][0] - ax, bz = riverPoints[i][1] - az;
      const t = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
      if ((x - ax - bx * t) ** 2 + (z - az - bz * t) ** 2 < reach) return true;
    }
    return false;
  }

  return {
    visit, high: (x, z) => (land ? Math.max(0, land.high(x, z)) : 0), get land() { return land; }, update, hits, solidAt, skyline, onRiver, ground, mirrored, airport: AIRPORT,
    build: { Paint, COLOR, SURFACE, add, copies, combine, addSolid, unitBox, painted: paintedMaterial, plain: plainMaterial, randomFrom },
    coast: { MARINA, breakwaters, river: riverMesh, riverMouth: riverLine(0) },
    debug: { tiles, towers, hotels, azrieli, warp, riverLine, AVENUES, OUTER_AVENUES, STREETS, STREET_HALF, root }
  };
};
