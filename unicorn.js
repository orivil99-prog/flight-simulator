// The flying unicorn: body, wings, legs that gallop, hair in the wind, and the golden horn.
// The nose points to -Z, sizes are in metres. Everything of one color group is one shape, so it is quick to draw.
window.createUnicorn = function createUnicorn(tools) {
  'use strict';
  const { curve } = tools;
  const color = (hex) => new THREE.Color(hex), WHITE = color(0xfff3f6), BLUSH = color(0xffb0d6), PINK = color(0xff6fb8), HOT = color(0xf0389a), LILAC = color(0xb98cff), GOLD = color(0xffc02e), DARK = color(0x2a1230);
  const HORN = { from: [0, 1.62, -3.3], to: [0, 2.3, -4.85] };      // the bullets and the missiles leave from its tip (see hangar.js)
  const { smoothstep, clamp, lerp } = THREE.MathUtils, mix = (a, b, t) => a.clone().lerp(b, clamp(t, 0, 1));

  // ---------- Tools ----------
  // A round shape along a line in space. rows: [x, y, z, half width, half height]. paint(t, a): color, t = 0 to 1 along it, a = angle.
  function tube(rows, paint, long = 24, around = 16, flat = null) {
    const table = rows.map((row, i) => [i / (rows.length - 1), ...row]), position = [], colors = [], index = [], way = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
    for (let i = 0; i <= long; i++) {
      const t = i / long, [x, y, z, w, h] = curve(table, t), a = curve(table, Math.max(0, t - 0.02)), b = curve(table, Math.min(1, t + 0.02));
      way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      side.copy(flat || side.set(1, 0, 0)); side.addScaledVector(way, -side.dot(way)).normalize(); up.crossVectors(side, way);
      for (let j = 0; j <= around; j++) {
        const turn = j / around * Math.PI * 2, c = Math.cos(turn) * Math.max(w, 0.001), s = Math.sin(turn) * Math.max(h, 0.001), one = paint(t, turn);
        position.push(x + side.x * c + up.x * s, y + side.y * c + up.y * s, z + side.z * c + up.z * s); colors.push(one.r, one.g, one.b);
      }
    }
    for (let i = 0; i < long; i++) for (let j = 0; j < around; j++) { const a = i * (around + 1) + j, b = a + around + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geometry.setIndex(index);
    geometry.computeVertexNormals();
    const n = geometry.attributes.normal;                           // no seam where the shape meets itself
    for (let i = 0; i <= long; i++) { const a = i * (around + 1), b = a + around; way.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, way.x, way.y, way.z); n.setXYZ(b, way.x, way.y, way.z); }
    return geometry;
  }
  const tinted = (geometry, one) => { const count = geometry.attributes.position.count; geometry.deleteAttribute('uv'); geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => [one.r, one.g, one.b][i % 3]), 3)); return geometry; };
  function join(list) {
    const data = {}, index = []; let start = 0;
    for (const one of list) {
      for (const name in one.attributes) (data[name] ||= { size: one.attributes[name].itemSize, list: [] }).list.push(...one.attributes[name].array);
      const count = one.attributes.position.count;
      if (one.index) for (const i of one.index.array) index.push(start + i); else for (let i = 0; i < count; i++) index.push(start + i);
      start += count;
    }
    const geometry = new THREE.BufferGeometry(); geometry.setIndex(index);
    for (const name in data) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name].list, data[name].size));
    return geometry;
  }
  const ball = (x, y, z, rx, ry, rz, one, turn = 0) => tinted(new THREE.SphereGeometry(1, 20, 14).scale(rx, ry, rz).rotateX(turn).translate(x, y, z), one);

  // ---------- Hair: every lock is a soft tube that waves more towards its end ----------
  const lock = (from, to, bend, wide, first, second, seed) => {
    const at = (t) => [0, 1, 2].map((k) => lerp(from[k], to[k], t) + bend[k] * Math.sin(t * Math.PI)), rows = [0, 0.15, 0.4, 0.7, 1].map((t, i) => [...at(t), wide * [0.7, 1, 1, 0.65, 0.02][i], wide * [0.7, 0.8, 0.6, 0.4, 0.02][i]]);
    const geometry = tube(rows, (t) => mix(first, second, t * 1.1), 14, 9), wave = [];
    for (let i = 0; i <= 14; i++) for (let j = 0; j <= 9; j++) wave.push((i / 14) ** 1.6, seed);
    geometry.setAttribute('wave', new THREE.Float32BufferAttribute(wave, 2));
    return geometry;
  };
  const HAIR = [[HOT, PINK], [PINK, BLUSH], [LILAC, PINK], [BLUSH, WHITE], [PINK, LILAC]];
  function mane(slim = false) {                                      // slim: seen from the saddle, very near
    const list = [];
    if (slim) {
      for (let i = 0; i < 26; i++) {
        const t = i / 25, y = lerp(1.93, 0.95, t), z = lerp(-3.0, -1.5, t), side = Math.sin(i * 2.4) * 0.5, [a, b] = HAIR[i % 5];
        list.push(lock([side * 0.12, y, z], [side * 0.85, y - 0.3 - 0.12 * (i % 3), z + 0.42], [side * 0.12, 0.13, 0], 0.045, a, b, i * 1.7));
      }
      return join(list);
    }

    for (let i = 0; i < 18; i++) {
      const t = i / 17, y = lerp(1.98, 0.72, t ** 0.9), z = lerp(-3.0, -1.15, t), side = (i % 3 - 1) * 0.5, [a, b] = HAIR[i % 5];
      list.push(lock([side * 0.1, y, z], [side * 1.15, y - 0.35 - 0.1 * (i % 2), z + 1.15 + 0.35 * Math.sin(i * 2.1)], [side * 0.15, 0.42, 0], 0.15, a, b, i * 1.7));
    }
    for (let i = 0; i < 4; i++) list.push(lock([(i - 1.5) * 0.07, 1.95, -3.12], [(i - 1.5) * 0.3, 1.55, -3.75], [0, 0.16, 0], 0.075, ...HAIR[i], i * 2.3));       // on the forehead
    return join(list);
  }
  function tail() {
    const list = [];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, r = i % 2 ? 1 : 0.55, x = Math.cos(a) * r, y = Math.sin(a) * r;
      list.push(lock([x * 0.08, 0.55 + y * 0.07, 1.95], [x * 0.55, 0.5 + y * 0.4, 4.3 + 0.35 * Math.sin(i * 1.9)], [x * 0.12, 0.62, 0], 0.17, ...HAIR[i % 5], i * 1.3));
    }
    return join(list);
  }
  function hairPaint(clock) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.hairClock = clock;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wave; uniform float hairClock;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float swing = hairClock - position.z * 1.7 + wave.y * 0.35;
          transformed += vec3(0.17 * sin(swing), 0.15 * sin(swing * 0.83 + wave.y), 0.0) * wave.x;`);
    };
    return material;
  }

  // ---------- Head, body and legs ----------
  const gold = () => new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.2, metalness: 0.85, emissive: 0x6a3c00, emissiveIntensity: 0.35 });
  const coat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.04, emissive: 0xffa8c8, emissiveIntensity: 0.07 });
  function horn() {
    const from = new THREE.Vector3(...HORN.from), way = new THREE.Vector3(...HORN.to).sub(from), long = way.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()), list = [];
    const plain = (g) => { g.deleteAttribute('uv'); return g; };
    list.push(plain(new THREE.CylinderGeometry(0.012, 0.1, long, 16).translate(0, long / 2, 0)));
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const t = i / 59, r = lerp(0.1, 0.014, t); return new THREE.Vector3(Math.cos(t * 38) * r, t * long, Math.sin(t * 38) * r); }));
    list.push(plain(new THREE.TubeGeometry(path, 240, 0.02, 6)));   // the twist
    return join(list).applyQuaternion(turn).translate(...HORN.from);
  }
  function head() {
    const list = [tube([[0, 1.62, -2.72, 0.02, 0.02], [0, 1.66, -2.8, 0.2, 0.24], [0, 1.58, -3.1, 0.255, 0.33], [0, 1.4, -3.5, 0.2, 0.25], [0, 1.2, -3.88, 0.165, 0.19], [0, 1.08, -4.1, 0.16, 0.165], [0, 1.02, -4.22, 0.02, 0.02]], (t) => mix(WHITE, BLUSH, (t - 0.62) * 3), 30, 20)];
    for (const side of [-1, 1]) {
      list.push(tube([[side * 0.13, 1.82, -2.88, 0.075, 0.05], [side * 0.17, 2.03, -2.9, 0.085, 0.045], [side * 0.18, 2.3, -2.93, 0.005, 0.005]], (t) => mix(WHITE, BLUSH, t), 10, 10));
      list.push(ball(side * 0.215, 1.62, -3.2, 0.07, 0.125, 0.115, WHITE), ball(side * 0.235, 1.62, -3.22, 0.066, 0.105, 0.09, LILAC), ball(side * 0.262, 1.62, -3.235, 0.05, 0.078, 0.062, DARK), ball(side * 0.297, 1.665, -3.26, 0.02, 0.027, 0.022, WHITE));
      for (let i = 0; i < 3; i++) list.push(ball(side * 0.25, 1.735 - i * 0.012, -3.14 - i * 0.07, 0.055, 0.012, 0.012, DARK));             // eyelashes
      list.push(ball(side * 0.185, 1.42, -3.42, 0.03, 0.055, 0.075, BLUSH), ball(side * 0.095, 1.12, -4.13, 0.022, 0.032, 0.028, PINK));           // cheek, nostril
    }
    list.push(tube([[-0.13, 1.03, -3.98, 0.01, 0.01], [-0.08, 0.985, -4.09, 0.016, 0.012], [0, 0.97, -4.13, 0.018, 0.012], [0.08, 0.985, -4.09, 0.016, 0.012], [0.13, 1.03, -3.98, 0.01, 0.01]], () => HOT, 12, 6, new THREE.Vector3(0, 1, 0)));
    return join(list);
  }
  const trunk = (from = 0) => tube([[0, 0.3, 2.16, 0.02, 0.02], [0, 0.22, 2.02, 0.42, 0.46], [0, 0.12, 1.45, 0.66, 0.72], [0, 0.03, 0.4, 0.6, 0.68], [0, 0.06, -0.6, 0.6, 0.7], [0, 0.22, -1.25, 0.52, 0.72], [0, 0.72, -1.85, 0.34, 0.58], [0, 1.2, -2.4, 0.235, 0.4], [0, 1.6, -2.88, 0.19, 0.27], [0, 1.66, -3.0, 0.02, 0.02]].slice(from),
    (t, a) => mix(WHITE, BLUSH, smoothstep(-Math.sin(a), 0.55, 1.2) * 0.8), 56, 28);
  function legs(horse, paint, shiny) {
    const list = [], hoof = new THREE.CylinderGeometry(0.135, 0.185, 0.22, 18).rotateX(-0.06); hoof.deleteAttribute('uv');
    for (const front of [true, false]) for (const side of [-1, 1]) {
      const hip = new THREE.Group(), knee = new THREE.Group(), upper = front ? 0.85 : 0.9;
      hip.position.set(side * 0.33, front ? -0.22 : -0.12, front ? -0.95 : 1.4);
      const rest = 2 + hip.position.y - upper;                       // from the knee to the ground
      knee.position.set(0, -upper, front ? 0 : 0.08); hip.add(knee); horse.add(hip);
      const thick = front ? 1 : 1.3, y = -(rest - 0.2);
      hip.add(new THREE.Mesh(tube([[0, 0.3, 0, 0.12, 0.16], [0, 0, 0, 0.25 * thick, 0.31 * thick], [0, -upper * 0.55, front ? 0 : 0.03, 0.16, 0.18 * thick], [0, -upper, front ? 0 : 0.08, 0.115, 0.125], [0, -upper - 0.09, front ? 0 : 0.08, 0.03, 0.03]], () => WHITE, 18, 14), paint));
      knee.add(new THREE.Mesh(join([tube([[0, 0.08, 0, 0.05, 0.05], [0, 0, 0, 0.115, 0.125], [0, y * 0.5, 0, 0.082, 0.09], [0, y * 0.88, 0, 0.12, 0.13], [0, y, 0, 0.1, 0.1]], (t) => mix(WHITE, PINK, (t - 0.45) * 1.7), 16, 14)]), paint));
      knee.add(new THREE.Mesh(hoof.clone().translate(0, y - 0.09, 0), shiny));
      list.push({ hip, knee, front, phase: (front ? 0 : 0.5) + (side > 0 ? 0.12 : 0) });
    }
    let phase = 0, gallop = 0;
    // out: 0 = folded for flying, 1 = standing. way: metres walked in this frame.
    return (out, squash, way) => {
      gallop += (clamp(way / 0.14, 0, 1) - gallop) * 0.12; phase = (phase + Math.min(way / 5, 0.06)) % 1;
      const down = smoothstep(out, 0, 1), run = gallop * down;
      for (const one of list) {
        const a = (phase + one.phase) * Math.PI * 2;
        one.hip.rotation.x = lerp(one.front ? 1.15 : -1.05, 0.62 * run * Math.sin(a), down);
        one.knee.rotation.x = lerp(one.front ? -1.95 : -0.35, -0.95 * run * Math.max(0, Math.cos(a)), down);
      }
      horse.position.y = squash * -0.3 + 0.09 * run * Math.sin(phase * Math.PI * 2);
    };
  }

  // ---------- Wings of feathers. The outer half hangs on the inner one ----------
  const feather = (x, y, z, out, long, wide, first, second) => {
    const dx = Math.sin(out), dz = Math.cos(out), rows = [0, 0.3, 0.7, 0.93, 1].map((t, i) => [x + dx * long * t, y + 0.07 * Math.sin(t * Math.PI) - 0.05 * t, z + dz * long * t, wide * [0.35, 0.9, 1, 0.6, 0.02][i], 0.022 * (1.1 - t)]);
    return tube(rows, (t) => mix(first, second, (t - 0.45) * 2), 8, 6, new THREE.Vector3(dz, 0, -dx));
  };
  function wings(horse, paint) {
    const pairs = [], HALF = 1.75, bone = (t) => [t * 4.2, 0.28 * Math.sin(t * Math.PI * 0.8), -0.5 * Math.sin(t * Math.PI * 0.75) + 0.35 * t * t];
    const half = (a, b, [ox, oy, oz]) => {
      const list = [tube([0, 0.33, 0.67, 1].map((k) => { const t = lerp(a, b, k), p = bone(t), r = lerp(0.19, 0.05, t); return [p[0] - ox, p[1] - oy, p[2] - oz, r, r * 0.75]; }), () => WHITE, 14, 10, new THREE.Vector3(0, 0, 1))];
      for (const [count, lift, long, wide, first, second, end] of [[19, 0, 1, 0.2, WHITE, PINK, 1], [15, 0.05, 0.62, 0.19, WHITE, LILAC, 0.95], [12, 0.1, 0.36, 0.17, WHITE, BLUSH, 0.9]]) for (let i = 0; i < count; i++) {
        const t = 0.04 + (end - 0.04) * i / (count - 1); if (t < a || t >= b + (b === 1 ? 0.01 : 0)) continue;
        const [x, y, z] = bone(t); list.push(feather(x - ox, y - oy + lift - i * 0.0015, z - oz, 0.05 + 1.15 * t ** 2.2, (1.45 + 0.75 * Math.sin(t * 2.4)) * long, wide, first, second));
      }
      return join(list);
    };
    const inner = half(0, HALF / 4.2, [0, 0, 0]), elbow = bone(HALF / 4.2), outer = half(HALF / 4.2, 1, elbow);
    for (const side of [-1, 1]) {
      const root = new THREE.Group(), end = new THREE.Group(), mirror = (g) => { if (side > 0) return g.clone(); const m = g.clone().scale(-1, 1, 1), i = m.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; return m; };
      root.position.set(side * 0.42, 0.5, -0.75); end.position.set(side * elbow[0], elbow[1], elbow[2]);
      root.add(new THREE.Mesh(mirror(inner), paint), end); end.add(new THREE.Mesh(mirror(outer), paint)); horse.add(root);
      pairs.push({ root, end, side });
    }
    return (a) => { for (const { root, end, side } of pairs) { root.rotation.z = side * (0.13 + 0.2 * Math.sin(a)); end.rotation.z = side * (0.02 + 0.24 * Math.sin(a - 0.9)); } };
  }

  // ---------- The rider's things ----------
  function heart(size) {
    const s = new THREE.Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-1.5, 0.2, -0.75, 1.25, 0, 0.45); s.bezierCurveTo(0.75, 1.25, 1.5, 0.2, 0, -0.9);
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2, curveSegments: 10 }).scale(size, size, size);
  }
  function rider() {
    const suit = color(0x5a3fc0), list = [ball(0, 0.8, 0.12, 0.25, 0.09, 0.36, DARK), ball(0, 1.12, 0.12, 0.2, 0.32, 0.16, suit), ball(0, 1.58, 0.05, 0.19, 0.2, 0.2, PINK), ball(0, 1.56, -0.03, 0.15, 0.11, 0.15, DARK), ball(0, 1.79, 0.07, 0.03, 0.06, 0.12, GOLD)];
    for (const side of [-1, 1]) {
      list.push(tube([[side * 0.17, 1.28, 0.1, 0.07, 0.07], [side * 0.27, 1.08, -0.08, 0.065, 0.065], [side * 0.13, 1.02, -0.36, 0.05, 0.05]], () => suit, 10, 8));
      list.push(tube([[side * 0.12, 0.88, 0.1, 0.11, 0.11], [side * 0.62, 0.62, -0.2, 0.1, 0.1], [side * 0.74, 0.1, -0.02, 0.075, 0.075], [side * 0.74, -0.08, -0.04, 0.07, 0.07]], (t) => (t > 0.8 ? DARK : suit), 14, 9), ball(side * 0.75, -0.15, -0.12, 0.075, 0.07, 0.17, DARK));
    }
    return list;
  }
  function build(group) {
    const horse = new THREE.Group(), clock = { value: 0 }, white = coat(), shiny = gold(), hair = hairPaint(clock);
    group.add(horse);
    const hearts = [-1, 1].map((side) => tinted(heart(0.17).rotateY(side * Math.PI / 2).rotateZ(side * -0.16).translate(side * 0.645, 0.28, 1.45), HOT));
    const cloth = [tube([0.55, 0.3, 0.05, -0.2, -0.45].map((z) => [0, 0.045, z, 0.63, 0.715]), (t) => (t < 0.11 || t > 0.89 ? GOLD : HOT), 20, 28)];
    horse.add(new THREE.Mesh(join([trunk(), head(), ...cloth, ...hearts.map((h) => { if (h.index) return h; h.setIndex(Array.from({ length: h.attributes.position.count }, (_, i) => i)); return h; }), ...rider()]), white));
    horse.add(new THREE.Mesh(horn(), shiny), new THREE.Mesh(join([mane(), tail()]), hair));
    const step = legs(horse, white, shiny), flap = wings(horse, white);
    let beat = 0;
    flap(0);
    return {
      gear: { pose: step },
      spin(dt, speed) { clock.value += dt * (2.5 + speed * 0.13); beat += dt * (speed < 13 ? 1.2 : 2.4 + speed * 0.045); flap(beat); }
    };
  }
  // What the pilot sees: the neck, the mane, the ears and the horn.
  function cabin() {
    const group = new THREE.Group(), clock = { value: 0 };
    group.add(new THREE.Mesh(join([trunk(5), head()]), coat()), new THREE.Mesh(horn(), gold()), new THREE.Mesh(mane(true), hairPaint(clock)));
    return { group, spin(dt) { clock.value += dt * 8; } };
  }
  return { build, cabin, HORN };
};
