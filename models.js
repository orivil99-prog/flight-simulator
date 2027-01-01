// The planes that can be bought: how each one looks. The nose points to -Z, sizes are in metres.
// Built with the same tools as the yellow jet (see plane.js). A plane is built only when it is needed.
window.createModels = function createModels(tools) {
  'use strict';
  const { paintSkin, surfaceThrough, closeSeam, curve, wingSurface, between } = tools;
  const YELLOW = '#fcc800';

  // ---------- The outlines: for the shape itself, the drawing in the shop and the shadow ----------
  // body: [z, half width, half height, middle height]. wings: [distance from the middle, front edge, length, thickness].
  const SHAPES = {
    jet: {
      colors: ['#e4e6e6', YELLOW], span: 11, long: 10,
      body: [[-5.2, 0.01], [-4.6, 0.27], [-3.7, 0.45], [-1.2, 0.85], [0.4, 0.95], [1.8, 0.9], [3, 0.62], [4.15, 0.47]],
      wings: [[[0, -1.6, 3.2], [5.3, 1.58, 1.08]], [[0, 2.45, 1.45], [2.05, 3.58, 0.83]]], glass: [-1.95, 0.42, 1.2]
    },
    biplane: {
      colors: [YELLOW, '#1f4f8f'], span: 9.4, long: 7.4,
      body: [[-3.1, 0.5, 0.5, 0], [-2.95, 0.56, 0.56, 0], [-2.3, 0.55, 0.57, 0], [-1.2, 0.5, 0.58, 0.02], [0.2, 0.46, 0.55, 0.04], [1.8, 0.3, 0.4, 0.08], [3.4, 0.12, 0.24, 0.14], [4.2, 0.04, 0.16, 0.16]],
      wings: [[[0, -1.75, 1.5, 0.11], [4.2, -1.75, 1.5, 0.1], [4.55, -1.62, 1.15, 0.09], [4.7, -1.35, 0.6, 0.02]], [[0, 2.95, 1.05, 0.07], [1.2, 3.05, 0.95, 0.06], [1.5, 3.3, 0.55, 0.02]]], glass: [0.35, 0.3, 0.45], prop: [-3.3, 1.3]
    },
    stunt: {
      colors: ['#f6f6f4', '#d3202a'], span: 8, long: 7,
      body: [[-2.75, 0.3, 0.3, 0], [-2.6, 0.42, 0.4, 0], [-1.9, 0.47, 0.46, 0], [-0.8, 0.44, 0.5, 0], [0.6, 0.38, 0.46, 0.02], [2.2, 0.22, 0.32, 0.06], [3.5, 0.07, 0.2, 0.1], [3.9, 0.03, 0.14, 0.1]],
      wings: [[[0, -1.35, 1.75, 0.15], [3.75, -1.0, 1.0, 0.13], [3.95, -0.95, 0.92, 0.1], [4, -0.8, 0.6, 0.02]], [[0, 2.85, 1.0, 0.09], [1.45, 3.05, 0.65, 0.08], [1.55, 3.15, 0.45, 0.02]]], glass: [0.35, 0.33, 1.15], prop: [-2.95, 1]
    },
    airliner: {
      colors: ['#f4f6f7', '#1d5fa8'], span: 29, long: 31,
      body: [[-15, 0.02, 0.02, -0.55], [-14.8, 0.45, 0.42, -0.52], [-14, 1.0, 0.98, -0.32], [-12.6, 1.5, 1.52, -0.1], [-10.8, 1.72, 1.78, 0], [-6, 1.75, 1.82, 0], [5, 1.75, 1.82, 0], [9, 1.4, 1.5, 0.28], [13, 0.7, 0.85, 0.75], [15.8, 0.16, 0.22, 1.1]],
      wings: [[[0, -4.6, 7.4, 0.13], [4.6, -1.6, 4.6, 0.12], [13.4, 3.7, 1.7, 0.1], [14.2, 4.35, 1.1, 0.08], [14.5, 4.8, 0.5, 0.02]], [[0, 11.1, 3.4, 0.09], [5, 14, 1.4, 0.08], [5.25, 14.35, 0.8, 0.02]]],
      pods: [[4.9, -4.6, 0.95, 4.3], [-4.9, -4.6, 0.95, 4.3]]
    },
    fighter: {
      colors: ['#66727d', YELLOW], span: 11.4, long: 16,
      body: [[-8.4, 0.01, 0.01, -0.12], [-8.1, 0.1, 0.09, -0.11], [-7, 0.38, 0.34, -0.06], [-5.6, 0.62, 0.6, 0], [-4, 0.86, 0.74, 0.04], [-2.2, 1.35, 0.72, 0], [0, 1.68, 0.68, -0.02], [3, 1.72, 0.62, -0.02], [5.4, 1.6, 0.54, 0], [6.6, 1.42, 0.46, 0]],
      wings: [[[0, -5.4, 9.8, 0.03], [1.5, -3.3, 7.6, 0.04], [2, -1.7, 6, 0.045], [5.3, 2.4, 2.0, 0.045], [5.6, 2.9, 1.4, 0.03], [5.7, 3.3, 0.9, 0.01]], [[1, 4.8, 3, 0.05], [3.9, 6.9, 1.3, 0.045], [4.05, 7.15, 0.9, 0.02]]], glass: [-4.7, 0.44, 1.75]
    },
    stealth: {
      colors: ['#2b2f35', '#50575f'], span: 23, long: 10.6,
      body: [[-5.15, 0.05, 0.02, 0.05], [-4.6, 0.75, 0.42, 0.12], [-3.4, 1.35, 0.85, 0.2], [-1.8, 1.6, 1.0, 0.22], [0.2, 1.5, 0.85, 0.18], [2.2, 1.0, 0.5, 0.1], [4.2, 0.3, 0.1, 0.02]],
      wings: [[[0, -5.3, 10.4, 0.1], [2.6, -3.55, 6.7, 0.13], [5, -1.95, 7.0, 0.1], [8.2, 0.2, 2.8, 0.1], [11.2, 2.2, 2.5, 0.06], [11.5, 2.75, 1.5, 0.02]]], glass: [-3.55, 0.7, 0.6]
    },
    heli: {
      colors: ['#27405c', '#ff8a1f'], span: 11, long: 12.6,
      body: [[-3.75, 0.05, 0.04, -0.62], [-3.4, 0.5, 0.26, -0.62], [-2.7, 0.86, 0.46, -0.52], [-1.9, 1.02, 0.72, -0.3], [-1.0, 1.08, 1.05, 0], [0.2, 1.08, 1.12, 0.05], [1.4, 0.92, 0.98, 0.18], [2.5, 0.52, 0.6, 0.46], [3.3, 0.27, 0.32, 0.62], [7.6, 0.13, 0.17, 0.86]],
      wings: [[[0, -0.35, 1.2, 0.12], [2.1, -0.1, 0.9, 0.1], [2.25, 0.05, 0.6, 0.03]], [[0, 5.6, 0.8, 0.1], [1.25, 5.8, 0.55, 0.08], [1.32, 5.95, 0.3, 0.02]]], glass: [-1.75, 0.9, 1.75], rotor: [0, 5.4]
    },
    tanker: {
      colors: ['#f6c500', '#d3281e'], span: 20, long: 15.4,
      body: [[-7.3, 0.04, 0.04, -0.35], [-7.05, 0.42, 0.4, -0.32], [-6.3, 0.82, 0.8, -0.18], [-5.2, 1.05, 1.12, 0], [-3.8, 1.12, 1.25, 0.05], [1.6, 1.12, 1.25, 0.05], [3.8, 0.82, 0.95, 0.3], [6.2, 0.4, 0.55, 0.65], [7.8, 0.1, 0.2, 0.9]],
      wings: [[[0, -2.0, 2.7, 0.14], [7.6, -1.95, 2.5, 0.12], [9.6, -1.7, 1.8, 0.1], [10, -1.35, 1.0, 0.03]], [[0, 5.75, 1.75, 0.1], [3.1, 6.1, 1.25, 0.09], [3.35, 6.35, 0.8, 0.02]]],
      pods: [[3.5, -3.9, 0.55, 3.6], [-3.5, -3.9, 0.55, 3.6]], glass: [-5.2, 0.7, 0.45]
    },
    unicorn: { // see unicorn.js
      colors: ['#fff6fb', '#ff7cc0'], span: 9.6, long: 8.6,
      body: [[-4.25, 0.04], [-4.05, 0.17], [-3.5, 0.21], [-3.05, 0.27], [-2.5, 0.27], [-1.8, 0.38], [-1.1, 0.56], [0.2, 0.61], [1.5, 0.66], [2.0, 0.42], [2.15, 0.05]],
      wings: [[[0.3, -1.05, 1.5, 0.1], [1.7, -1.35, 2.1, 0.1], [3.2, -1.05, 2.3, 0.1], [4.4, -0.35, 1.9, 0.1], [4.8, 0.5, 0.7, 0.02]]], horse: true
    }
  };
  SHAPES.gunship = {
    colors: ['#5b6040', '#b39a68'], span: 11.6, long: 14,
    body: [[-4.35, 0.05, 0.05, -0.42], [-4.15, 0.3, 0.24, -0.42], [-3.5, 0.43, 0.42, -0.4], [-2.6, 0.5, 0.55, -0.3], [-1.4, 0.56, 0.74, -0.1], [0, 0.62, 0.92, 0.06], [1.4, 0.58, 0.88, 0.14], [2.6, 0.4, 0.62, 0.22], [3.7, 0.26, 0.4, 0.26], [7.9, 0.16, 0.26, 0.36], [8.6, 0.05, 0.1, 0.4]],
    wings: [[[0, -0.75, 1.35, 0.16], [2.5, -0.55, 1.05, 0.12], [2.62, -0.4, 0.7, 0.03]], [[0, 7.3, 0.85, 0.1], [1.5, 7.5, 0.6, 0.08], [1.58, 7.6, 0.35, 0.02]]], glass: [-2.2, 0.4, 1.4], rotor: [0, 5.8]
  };
  // Seen from above, the nose up. Used in the shop (in color) and for the soft shadow (all white).
  function outline(id, g, scale, white) {
    const { body, wings, colors, glass, prop, rotor, horse, pods = [] } = SHAPES[id], [main, second] = white ? ['#fff', '#fff'] : colors;
    const fill = (points, style) => { g.fillStyle = style; g.beginPath(); points.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * scale, z * scale)); g.closePath(); g.fill(); if (!white) g.stroke(); };
    const both = (list) => [...list.map(([x, z]) => [x, z]), ...[...list].reverse().map(([x, z]) => [-x, z])];
    g.lineJoin = 'round'; g.lineWidth = 1; g.strokeStyle = 'rgba(8, 18, 28, .75)';
    for (const [x, z, r, long] of pods) fill([[x - r, z], [x + r, z], [x + r * 0.8, z + long], [x - r * 0.8, z + long]], second);
    wings.forEach((table, k) => {
      const half = (side) => [...table.map(([x, z]) => [side * x, z]), ...[...table].reverse().map(([x, z, long]) => [side * x, z + long])];
      for (const side of [-1, 1]) fill(half(side), k && !['jet', 'fighter', 'tusk', 'swing', 'ghost', 'phoenix', 'falcon'].includes(id) ? second : main);
      if (white || k || id === 'stealth') return;
      for (const side of [-1, 1]) { // painted tips
        const [x, z, long] = table.at(-1), [x0, z0, long0] = table.at(-2).length ? table[Math.max(0, table.length - 3)] : table[0], m = 0.75, at = (a, b) => a + (b - a) * (table.length > 2 ? 0.55 : m);
        fill([[side * at(x0, x), at(z0, z)], [side * x, z], [side * x, z + long], [side * at(x0, x), at(z0 + long0, z + long)]], second);
      }
    });
    const smooth = []; for (let i = 0; i <= 40; i++) { const z = body[0][0] + (body.at(-1)[0] - body[0][0]) * i / 40; smooth.push([curve(body, z)[0], z]); }
    fill(both(smooth), id === 'biplane' ? second : main);
    if (glass && !white) { g.fillStyle = '#16232e'; g.beginPath(); g.ellipse(0, glass[0] * scale, glass[1] * scale, glass[2] * scale, 0, 0, 7); g.fill(); }
    if (horse && !white) { // the horn, the mane, and a rainbow behind
      const line = (points, style, wide) => { g.strokeStyle = style; g.lineWidth = wide * scale; g.lineCap = 'round'; g.beginPath(); points.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](x * scale, z * scale)); g.stroke(); };
      ['#ff2a3e', '#ff8a1a', '#ffe62a', '#35dc58', '#22b8ff', '#485cff', '#b84cf5'].forEach((one, i) => line([[(i - 3) * 0.1, 2.3], [(i - 3) * 0.17, 4.4]], one, 0.18));
      line([[0, -3.0], [0.12, -2.3], [0, -1.3]], '#f0389a', 0.3); line([[-0.1, -2.7], [-0.16, -1.8]], '#b98cff', 0.2);
      g.lineWidth = 1; g.strokeStyle = 'rgba(8, 18, 28, .75)'; fill([[-0.13, -3.3], [0.13, -3.3], [0, -4.95]], '#ffc02e');
    }
    if (prop) { g.fillStyle = white ? '#fff' : 'rgba(255,255,255,.55)'; g.fillRect(-prop[1] * scale, prop[0] * scale - 1, prop[1] * 2 * scale, 2.5); }
    if (rotor) for (let i = 0; i < 4; i++) {
      g.save(); g.translate(0, rotor[0] * scale); g.rotate(0.6 + i * Math.PI / 2);
      g.fillStyle = white ? 'rgba(255,255,255,.7)' : '#10161c'; g.fillRect(0, -0.16 * scale, rotor[1] * scale, 0.32 * scale); g.restore();
    }
  }

  // ---------- Small tools ----------
  const standard = (color, roughness = 0.5, metalness = 0.1, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const put = (parent, geometry, material, x = 0, y = 0, z = 0) => { const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const power = (v, n) => Math.sign(v) * Math.abs(v) ** (2 / n);
  const mirrored = (half) => [...half.map(([x, ...rest]) => [-x, ...rest]).reverse().slice(0, half[0][0] === 0 ? -1 : undefined), ...half];
  const rod = (parent, a, b, radius, material, flat = 1) => { // a strut between two places
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), mesh = put(parent, new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), 10), material);
    mesh.position.lerpVectors(from, to, 0.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize()); mesh.scale.z = flat;
    return mesh;
  };
  // A round body. n: 2 = ellipse, higher = more like a box. draw: paints the skin; there x = 0 is below and "top" is the middle.
  function body(parent, table, options, draw) {
    const { n = 2, around, pixels, base = '#e4e6e6', x = 0, y = 0, ease = 1.2 } = options, z0 = table[0][0], long = table.at(-1)[0] - z0;
    const skin = paintSkin(around, long, pixels, (s) => draw({ ...s, top: around / 2, y: (z) => z - z0 }), base);
    const geometry = closeSeam(surfaceThrough(84, 48, (s, t) => {
      const z = z0 + long * s ** ease, [w, h, middle] = curve(table, z), a = t * Math.PI * 2;
      return [-power(Math.sin(a), n) * w, middle - power(Math.cos(a), n) * h, z, t, (z - z0) / long];
    }), 84, 48);
    return put(parent, geometry, skin, x, y);
  }
  // A wing on both sides, or a fin. draw(skin, edge, at): edge(x) = [front, back] there; at(x) = the place of x on the skin.
  function wing(parent, half, options, draw) {
    const { pixels, base, vertical = false, x = 0, y = 0, up = 0, tilt = 0, ribs = 8, marks = true, oneSide = 0 } = options;
    let table = vertical || half[0][0] > 0 ? half : mirrored(half);
    if (oneSide) table = oneSide > 0 ? half : half.map(([s, ...rest]) => [-s, ...rest]).reverse();
    const s0 = table[0][0], s1 = table.at(-1)[0], z0 = Math.min(...table.map((r) => r[1])), z1 = Math.max(...table.map((r) => r[1] + r[2])), box = [s0, s1 - s0, z0, z1 - z0];
    const edge = (u) => {
      const s = u + s0; let k = 0; while (k < table.length - 2 && s > table[k + 1][0]) k++;
      const a = table[k], b = table[k + 1], m = (s - a[0]) / (b[0] - a[0]), front = a[1] + (b[1] - a[1]) * m;
      return [front - z0, front - z0 + a[2] + (b[2] - a[2]) * m];
    };
    const skin = paintSkin(box[1], box[3], pixels, (s) => {
      draw({ ...s, edge, at: (v) => v - s0, z: (v) => v - z0 });
      if (!marks) return;
      const lines = [0.16, 0.72].map((f) => Array.from({ length: 25 }, (_, i) => { const u = 0.05 + (box[1] - 0.1) * i / 24, [a, b] = edge(u); return [u, a + (b - a) * f]; }));
      lines.forEach((line) => s.seam(line, pixels > 90));
      for (let i = 1; i < ribs; i++) { const u = box[1] * i / ribs, [a, b] = edge(u); s.seam([[u, a], [u, b]], pixels > 90); }
    }, base);
    const geometry = wingSurface(table, box, vertical, 72, 28);
    if (up) { const p = geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.abs(p.getX(i)) * up); geometry.computeVertexNormals(); }
    const mesh = put(parent, geometry, skin, x, y);
    mesh.rotation.z = tilt;
    return mesh;
  }
  const lathe = (points, sides = 40) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), sides).rotateX(Math.PI / 2);
  function nozzle(parent, x, y, z, r) {
    const burnt = standard(0x5d5550, 0.42, 1, { side: THREE.DoubleSide }), black = standard(0x0b0b0c, 0.95, 0);
    put(parent, lathe([[1.05, -0.5], [1.06, 0], [1.0, 0.5], [0.88, 1.05], [0.84, 1.05], [0.86, 0.6], [0.8, -0.3]].map(([a, b]) => [a * r, b * r])), burnt, x, y, z);
    put(parent, new THREE.CircleGeometry(r * 0.84, 32), black, x, y, z - r * 0.1);
    for (let i = 0; i < 16; i++) { // the petals of the nozzle
      const a = i * Math.PI / 8, petal = put(parent, new THREE.BoxGeometry(r * 0.05, r * 0.05, r * 1.05), burnt, x + Math.sin(a) * r * 1.0, y + Math.cos(a) * r * 1.0, z + r * 0.52);
      petal.rotation.set(Math.cos(a) * 0.16, -Math.sin(a) * 0.16, 0);
    }
  }
  function pilot(parent, y, z, color = 0xf0f0ee) {
    const dark = standard(0x23282c, 0.85, 0);
    put(parent, new THREE.BoxGeometry(0.34, 0.5, 0.12), dark, 0, y - 0.1, z + 0.3).rotation.x = 0.2;
    put(parent, new THREE.SphereGeometry(0.15, 24, 16), standard(color, 0.25), 0, y, z);
    put(parent, new THREE.SphereGeometry(0.135, 24, 16), standard(0x20180c, 0.08, 0.7), 0, y - 0.01, z - 0.04);
    put(parent, new THREE.SphereGeometry(0.2, 20, 12), standard(0x56603f, 0.9), 0, y - 0.24, z + 0.02);
  }
  function glass(parent, y, z, size, tint = 0xa9c6d2) {
    const material = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.03, metalness: 0.9, transparent: true, depthWrite: false });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        diffuseColor.a = mix(0.36, 0.95, pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));
        #include <opaque_fragment>`);
    };
    const inside = put(parent, new THREE.SphereGeometry(1, 36, 24), standard(0x1d2226, 0.85, 0), 0, y, z); inside.scale.set(size[0] * 0.86, size[1] * 0.4, size[2] * 0.86);
    const mesh = put(parent, new THREE.SphereGeometry(1, 40, 28), material, 0, y, z); mesh.scale.set(...size);
    return mesh;
  }
  function bow(parent, y, z, at, size, material, thick = 0.03) { // a frame that follows the glass
    const k = Math.sqrt(Math.max(0, 1 - ((at - z) / size[2]) ** 2)), mesh = put(parent, new THREE.TorusGeometry(1, thick, 8, 40, Math.PI), material, 0, y, at);
    mesh.scale.set(size[0] * 1.01 * k, size[1] * 1.01 * k, 1);
  }
  // Propeller with its spinner. The blades become a soft disc when they turn fast.
  function propeller(parent, z, radius, count, color, spinner) {
    const group = new THREE.Group(); group.position.z = z; parent.add(group);
    const blade = standard(0x22262a, 0.45), tip = standard(0xf2c200, 0.5);
    if (spinner) put(group, lathe([[0.001, -0.62], [0.1, -0.52], [0.2, -0.3], [0.27, 0], [0.28, 0.12]].map(([r, l]) => [r * spinner, l * spinner])), standard(color, 0.25, 0.2));
    else put(group, new THREE.SphereGeometry(0.12, 20, 14), standard(0xc9ced2, 0.3, 0.9));
    for (let i = 0; i < count; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI * 2 / count; group.add(arm);
      const wood = put(arm, new THREE.SphereGeometry(1, 16, 14), blade, 0, radius * 0.5, -0.02); wood.scale.set(radius * 0.085, radius * 0.5, 0.025); wood.rotation.y = 0.5;
      const end = put(arm, new THREE.SphereGeometry(1, 12, 10), tip, 0, radius * 0.93, -0.02); end.scale.set(radius * 0.045, radius * 0.075, 0.027); end.rotation.y = 0.5;
    }
    const disc = softDisc(parent, z - 0.03, radius, count, 1);
    return (dt, speed) => { group.rotation.z += speed * dt; disc(dt, speed); };
  }
  function softDisc(parent, z, radius, count, strong) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const g = canvas.getContext('2d'); g.translate(128, 128);
    for (let i = 0; i < 720; i++) { g.rotate(Math.PI / 360); g.fillStyle = `rgba(255,255,255,${0.1 + 0.16 * Math.max(0, Math.cos(i * Math.PI / 360 * count)) ** 3})`; g.fillRect(12, -0.7, 108, 1.4); }
    g.rotate(0); g.strokeStyle = 'rgba(255,220,90,.35)'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.stroke();
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const disc = put(parent, new THREE.CircleGeometry(radius * 1.04, 48), new THREE.MeshStandardMaterial({ map: texture, color: 0x8d9499, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.6 }), 0, 0, z);
    return (dt, speed) => { disc.rotation.z += speed * dt * 0.13; disc.visible = speed > 14; disc.material.opacity = Math.min(1, (speed - 14) / 30) * strong; };
  }
  // Wheels that never fold, with covers. Returns the same thing as createGear: pose().
  function fixedWheels(parent, options) {
    const { x, z, rest, r, wide, color, cover, strut, tail } = options, rubber = standard(0x1a1b1d, 0.9, 0), metal = standard(0xc9ced2, 0.35, 0.7), paint = standard(color, 0.3), wheels = [];
    const wheel = (parent2, wx, wy, wz, radius, w) => {
      const group = new THREE.Group(); group.position.set(wx, wy, wz); parent2.add(group); wheels.push([group, radius]);
      put(group, new THREE.TorusGeometry(radius - w / 2, w / 2, 14, 30).rotateY(Math.PI / 2), rubber);
      put(group, new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, w * 0.7, 20).rotateZ(Math.PI / 2), metal);
      for (let i = 0; i < 4; i++) put(group, new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, w * 0.8, 8).rotateZ(Math.PI / 2), rubber, 0, Math.sin(i * 1.571) * radius * 0.36, Math.cos(i * 1.571) * radius * 0.36);
    };
    for (const side of [-1, 1]) {
      const y = r - rest;
      wheel(parent, side * x, y, z, r, wide);
      for (const from of strut) rod(parent, [side * from[0], from[1], from[2]], [side * (x - wide * 0.7), y + 0.04, z], 0.035, paint, 1.8);
      if (cover) { const shell = put(parent, new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), paint, side * x, y + r * 0.1, z + r * 0.35); shell.scale.set(wide * 1.05, r * 1.12, r * 2.1); }
    }
    if (!cover) rod(parent, [-x, r - rest, z], [x, r - rest, z], 0.03, metal);
    const steerable = new THREE.Group(); steerable.position.set(0, 0, tail.z); parent.add(steerable);
    wheel(steerable, 0, tail.y, 0.1, tail.r, tail.r * 0.6); rod(steerable, [0, tail.y + 0.02, 0.1], [0, tail.y + 0.34, -0.12], 0.025, metal);
    return { pose(out, squash, way, steer) { for (const [group, radius] of wheels) group.rotation.x -= way / radius; steerable.rotation.y = -steer; } };
  }

  // ---------- The planes ----------
  const BUILD = {
    biplane(group) {
      const { body: table, wings: [upper, tail] } = SHAPES.biplane, BLUE = '#1f4f8f', blue = standard(BLUE, 0.35), wood = standard(0x9a6a36, 0.5), wire = standard(0xb9bfc4, 0.35, 0.8), metal = standard(0x8f979d, 0.3, 0.9), black = standard(0x17191b, 0.8, 0);
      body(group, table, { around: 3.3, pixels: 190, base: BLUE, ease: 1 }, ({ width, top, y, shape, seam, soot, scratch, color }) => {
        shape([[0, 0], [width, 0], [width, y(-2.3)], [0, y(-2.3)]], '#c9cdd0');
        for (const side of [-1, 1]) shape([[top + side * 0.72, y(-2.3)], [top + side * 0.86, y(-2.3)], [top + side * 0.8, y(3.9)], [top + side * 0.76, y(3.9)]], YELLOW);
        for (const z of [-2.3, -1.5, -0.6, 0.9, 1.7, 2.5, 3.3]) seam([[0, y(z)], [width, y(z)]], z < 0);
        color.fillStyle = '#fff'; color.font = 'bold 0.5px Arial'; color.textAlign = 'center';
        for (const side of [-1, 1]) { color.save(); color.translate(top + side * 1.0, y(1.6)); color.rotate(-side * Math.PI / 2); color.fillText('27', 0, 0.16); color.restore(); }
        for (let i = 0; i < 24; i++) soot(between(0, width), y(between(-2.4, -1.4)), 0.07, between(0.3, 0.8), 0.2);
        for (let i = 0; i < 9; i++) scratch(between(0, width), y(between(-2.2, 2)), Math.PI / 2 + between(-0.3, 0.3), between(0.2, 0.6), 0.008);
      });
      // The round engine: cylinders inside an open ring.
      put(group, lathe([[0.6, 0.55], [0.665, 0.3], [0.67, 0], [0.62, -0.16], [0.56, -0.12], [0.6, 0.05], [0.58, 0.5]]), standard(0xf4c200, 0.3), 0, 0, -3.05);
      put(group, new THREE.CircleGeometry(0.57, 32).rotateY(Math.PI), black, 0, 0, -3.0);
      for (let i = 0; i < 9; i++) { const a = i * Math.PI * 2 / 9, c = put(group, new THREE.CylinderGeometry(0.085, 0.085, 0.34, 14), metal, Math.sin(a) * 0.36, Math.cos(a) * 0.36, -3.08); c.rotation.z = -a; for (let k = 0; k < 4; k++) { const fin = put(group, new THREE.CylinderGeometry(0.105, 0.105, 0.012, 14), black, Math.sin(a) * (0.28 + k * 0.06), Math.cos(a) * (0.28 + k * 0.06), -3.08); fin.rotation.z = -a; } }
      put(group, new THREE.SphereGeometry(0.2, 20, 14), metal, 0, 0, -3.08);
      const cloth = ({ shape, edge, at, width, height, stroke, relief }) => {
        for (const x of [-2.9, 2.9]) shape([[at(x) - 0.42, 0], [at(x) + 0.42, 0], [at(x) + 0.42, height], [at(x) - 0.42, height]], BLUE);
        for (let u = 0.2; u < width; u += 0.34) { const [a, b] = edge(u); stroke(relief, [[u, a], [u, b]], 'rgb(165,165,165)', 0.05); }     // ribs under the cloth
      };
      wing(group, upper, { pixels: 130, base: YELLOW, y: 1.12, up: 0.02, marks: false }, cloth);
      wing(group, upper.map(([x, z, c, t]) => [x * 0.93, z + 0.75, c * 0.95, t]), { pixels: 130, base: YELLOW, y: -0.42, up: 0.045, marks: false }, cloth);
      wing(group, tail, { pixels: 150, base: YELLOW, y: 0.24, ribs: 6 }, () => {});
      wing(group, [[0, 2.75, 1.5, 0.07], [0.7, 3.15, 1.25, 0.07], [1.15, 3.5, 0.85, 0.06], [1.3, 3.75, 0.45, 0.02]], { pixels: 170, base: YELLOW, vertical: true, y: 0.12, ribs: 4 }, ({ shape, height, width }) => shape([[0, height * 0.62], [width, height * 0.62], [width, height], [0, height]], BLUE));
      for (const side of [-1, 1]) {
        for (const [a, b] of [[[2.9, -0.27, -0.65], [2.95, 1.12, -1.4]], [[2.9, -0.27, 0.1], [2.95, 1.12, -0.6]], [[0.42, 0.4, -1.5], [0.62, 1.08, -1.4]], [[0.42, 0.4, -0.7], [0.62, 1.08, -0.6]]]) rod(group, [side * a[0], a[1], a[2]], [side * b[0], b[1], b[2]], 0.032, wood, 2);
        for (const [a, b] of [[[0.5, -0.35, -0.6], [2.95, 1.12, -1.3]], [[0.62, 1.08, -1.0], [2.9, -0.27, -0.5]], [[0.2, 0.2, 3.2], [1.1, 0.26, 3.4]]]) rod(group, [side * a[0], a[1], a[2]], [side * b[0], b[1], b[2]], 0.008, wire);
      }
      pilot(group, 0.86, 0.42, 0x6b4226);
      put(group, new THREE.TorusGeometry(0.3, 0.045, 10, 32).rotateX(Math.PI / 2), black, 0, 0.56, 0.35).scale.z = 1.4;
      const shield = put(group, new THREE.CylinderGeometry(0.32, 0.36, 0.3, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), new THREE.MeshStandardMaterial({ color: 0xbfd6de, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.45, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }), 0, 0.74, 0.12); shield.rotation.x = 0.25;
      const spin = propeller(group, -3.36, 1.3, 2, 0xc9ced2, 0);
      const gear = fixedWheels(group, { x: 0.95, z: -1.55, rest: 1.62, r: 0.36, wide: 0.15, color: BLUE, strut: [[0.35, -0.5, -1.9], [0.35, -0.5, -0.9]], tail: { z: 3.75, y: -0.32, r: 0.13 } });
      return { gear, spin };
    },

    stunt(group) {
      const { body: table, wings: [main, tail] } = SHAPES.stunt, RED = '#d3202a', WHITE = '#f6f6f4', GOLD = '#ffc400', black = standard(0x131517, 0.8, 0), steel = standard(0x8a8f94, 0.3, 1);
      const burst = (s, cx, cy, rays, reach) => { // rays of colour from one place
        for (let i = 0; i < rays; i++) { const a = i / rays * Math.PI * 2, b = a + Math.PI / rays; s.shape([[cx, cy], [cx + Math.cos(a) * reach, cy + Math.sin(a) * reach], [cx + Math.cos(b) * reach, cy + Math.sin(b) * reach]], i % 2 ? RED : GOLD); }
      };
      body(group, table, { around: 2.9, pixels: 210, base: WHITE, ease: 1 }, ({ width, top, y, shape, seam, soot, color }) => {
        shape([[0, 0], [width, 0], [width, y(-1.75)], [top, y(-0.9)], [0, y(-1.75)]], RED);
        for (const side of [-1, 1]) {
          shape([[top + side * 1.45, y(-1.75)], [top + side * 0.8, y(-1.3)], [top + side * 0.28, y(3.9)], [top + side * 0.62, y(3.9)]], RED);
          shape([[top + side * 0.8, y(-1.36)], [top + side * 0.72, y(-1.3)], [top + side * 0.2, y(3.9)], [top + side * 0.28, y(3.9)]], GOLD);
        }
        for (const z of [-1.9, -0.8, 1.4, 2.3, 3.1]) seam([[0, y(z)], [width, y(z)]], z < 0);
        for (let i = 0; i < 10; i++) soot(between(0, 0.5) + (i % 2) * (width - 0.5), y(between(-1.6, 0)), 0.1, 0.6, 0.25);
        color.fillStyle = '#1a1a1a'; color.font = 'bold 0.36px Arial'; color.textAlign = 'center';
        for (const side of [-1, 1]) { color.save(); color.translate(top + side * 0.98, y(2.05)); color.rotate(-side * Math.PI / 2); color.fillText('4X-FUN', 0, 0.1); color.restore(); }
      });
      const rays = (s) => {
        burst(s, s.at(0), s.z(-0.3), 28, 6);
        for (const side of [-1, 1]) s.shape([[s.at(side * 0.95), 0], [s.at(0), 0], [s.at(0), s.height], [s.at(side * 0.95), s.height]], WHITE);
        for (const side of [-1, 1]) s.shape([[s.at(side * 3.5), 0], [s.at(side * 4), 0], [s.at(side * 4), s.height], [s.at(side * 3.5), s.height]], WHITE);
      };
      wing(group, main, { pixels: 190, base: WHITE, y: -0.12, ribs: 10 }, rays);
      wing(group, tail, { pixels: 200, base: RED, y: 0.12, ribs: 5 }, (s) => { for (const side of [-1, 1]) s.shape([[s.at(side * 1.1), 0], [s.at(side * 1.6), 0], [s.at(side * 1.6), s.height], [s.at(side * 1.1), s.height]], GOLD); });
      wing(group, [[0, 2.5, 1.55, 0.09], [0.9, 3.0, 1.15, 0.09], [1.35, 3.25, 0.8, 0.07], [1.45, 3.45, 0.45, 0.02]], { pixels: 200, base: RED, vertical: true, y: 0.18, ribs: 4 }, (s) => burst(s, 0, s.height, 18, 3));
      const size = [0.36, 0.5, 1.25]; pilot(group, 0.62, 0.35, 0xd3202a); glass(group, 0.34, 0.35, size); bow(group, 0.34, 0.35, -0.35, size, standard(RED, 0.3), 0.04);
      for (const side of [-1, 1]) {
        const mouth = put(group, new THREE.CircleGeometry(0.12, 24).rotateY(Math.PI), black, side * 0.22, 0.02, -2.71); mouth.scale.set(1, 0.75, 1);
        put(group, new THREE.CylinderGeometry(0.045, 0.045, 0.5, 14).rotateX(1.2), steel, side * 0.2, -0.5, -1.6);
        for (const [z, h] of [[-0.6, 0.16]]) { rod(group, [side * 2.7, -0.1, z], [side * 2.7, -0.1 - h * 1.6, z], 0.012, steel); }
      }
      const spin = propeller(group, -2.86, 1.02, 3, 0xffc400, 1.05);
      const gear = fixedWheels(group, { x: 0.95, z: -1.15, rest: 1.35, r: 0.24, wide: 0.13, color: RED, cover: true, strut: [[0.3, -0.38, -1.15]], tail: { z: 3.45, y: -0.3, r: 0.09 } });
      return { gear, spin };
    },

    airliner(group, createGear, size) {
      const { body: table, wings: [main, tail], pods } = SHAPES.airliner, BLUE = '#1d5fa8', WHITE = '#f4f6f7', GREY = '#c6ccd1', steel = standard(0xc4c9cd, 0.2, 1), black = standard(0x0e0f11, 0.9, 0);
      const cover = standard(0xc3c9ce, 0.35, 0.3);
      body(group, table, { around: 11, pixels: 62, base: WHITE, ease: 1.05 }, ({ width, top, y, shape, seam, color, surface, rough }) => {
        const level = width / 4; // half-way up the side
        shape([[0, 0], [level * 0.72, 0], [level * 0.72, y(15.8)], [0, y(15.8)]], GREY); shape([[width, 0], [width - level * 0.72, 0], [width - level * 0.72, y(15.8)], [width, y(15.8)]], GREY);
        for (const side of [-1, 1]) {
          const s = (d) => top + side * (level - d);                                     // d: metres above the middle of the side
          shape([[s(-0.75), y(-13.4)], [s(-0.42), y(-13.8)], [s(-0.42), y(6)], [s(2.75), y(12)], [s(2.75), y(15.8)], [s(-0.5), y(15.8)], [s(-0.75), y(8)]], BLUE);
          shape([[s(-0.42), y(-13.8)], [s(-0.3), y(-13.8)], [s(-0.3), y(6)], [s(2.75), y(11.3)], [s(2.75), y(12)], [s(-0.42), y(6)]], YELLOW);
          for (let z = -10.6; z < 9; z += 0.62) if (Math.abs(z + 0.4) > 0.5) {
            for (const [g, style] of [[color, '#1b2731'], [surface, rough(0.08, 0.6)]]) { g.fillStyle = style; g.beginPath(); g.ellipse(s(0.42), y(z), 0.19, 0.13, 0, 0, 7); g.fill(); }
          }
          for (const z of [-12, 9.7]) seam([[s(-0.5), y(z) - 0.4], [s(1.1), y(z) - 0.4], [s(1.1), y(z) + 0.4], [s(-0.5), y(z) + 0.4], [s(-0.5), y(z) - 0.4]], false);
          color.fillStyle = BLUE; color.font = 'bold 1.05px Arial'; color.textAlign = 'center';
          color.save(); color.translate(s(1.35), y(-7)); color.rotate(-side * Math.PI / 2); color.fillText('TEL AVIV AIR', 0, 0.35); color.restore();
        }
        for (const z of [-11, -8, -5, -2, 1, 4, 7, 10, 13]) seam([[0, y(z)], [width, y(z)]], false);
      });
      // Windows of the cockpit: dark glass that follows the nose.
      const windows = standard(0x10181f, 0.06, 0.8), at = (z) => curve(table, z);
      put(group, surfaceThrough(8, 40, (s, t) => {
        const a = (t - 0.5) * 2.5, z = -13.95 + s * 0.85 + Math.abs(a) * 0.28, [w, h, m] = at(z), low = 0.42 + 0.1 * Math.abs(a);
        const b = Math.sin(a) * (1 - s * 0.05); return [b * w * 1.012, m + h * 1.014 * Math.sqrt(Math.max(0, 1 - b * b)) * (1 - 0) , z, t, s + low * 0];
      }), windows);
      for (const a of [-0.85, -0.42, 0, 0.42, 0.85]) { const p = (s) => { const z = -13.95 + s * 0.85 + Math.abs(a) * 0.28, [w, h, m] = at(z); return [Math.sin(a) * w * 1.02, m + h * 1.022 * Math.cos(a), z]; }; rod(group, p(0), p(1), 0.028, standard(0xf4f6f7, 0.4)); }
      wing(group, main, { pixels: 44, base: GREY, y: -1.0, up: 0.09, ribs: 16 }, ({ shape, edge, at: u }) => {
        for (const side of [-1, 1]) shape([[u(side * 13.3), 0], [u(side * 14.5), 0], [u(side * 14.5), 20], [u(side * 13.3), 20]], BLUE);
        for (const side of [-1, 1]) for (const [a, b] of [[2.2, 8.5], [9, 13]]) { const f = (x) => { const [p, q] = edge(u(side * x)); return [u(side * x), p + (q - p) * 0.74]; }, e = (x) => { const [, q] = edge(u(side * x)); return [u(side * x), q]; }; shape([f(a), f(b), e(b), e(a)], '#b3bac0'); }
      });
      for (const side of [-1, 1]) { // winglets
        wing(group, [[0, 4.3, 1.25, 0.08], [1.5, 5.4, 0.6, 0.07], [1.6, 5.55, 0.4, 0.02]], { pixels: 90, base: BLUE, vertical: true, x: side * 14.4, y: 0.28, tilt: -side * 0.25, ribs: 2 }, () => {});
      }
      wing(group, tail, { pixels: 60, base: GREY, y: 1.0, up: 0.1, ribs: 8 }, () => {});
      wing(group, [[0, 8.2, 6.4, 0.08], [0.9, 9.9, 4.8, 0.09], [5.4, 13.3, 2.4, 0.08], [5.7, 13.75, 1.7, 0.03]], { pixels: 80, base: BLUE, vertical: true, y: 1.35, ribs: 5 }, (s) => {
        s.color.fillStyle = YELLOW; s.color.beginPath(); s.color.arc(2.7, 4.1, 0.95, 0, 7); s.color.fill();                     // a sun
        s.color.lineWidth = 0.16; s.color.strokeStyle = YELLOW; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; s.color.beginPath(); s.color.moveTo(2.7 + Math.cos(a) * 1.15, 4.1 + Math.sin(a) * 1.15); s.color.lineTo(2.7 + Math.cos(a) * 1.5, 4.1 + Math.sin(a) * 1.5); s.color.stroke(); }
      });
      const fans = [];
      for (const [x, z, r, long] of pods) {
        const y = -1.95;
        put(group, lathe([[0.8, 0.5], [0.86, 0.05], [0.93, 0], [1, 0.12], [1.04, 0.9], [1.0, 2.2], [0.82, 3.1], [0.78, 3.1]].map(([a, b]) => [a * r, b])), standard(BLUE, 0.3, 0.1, { side: THREE.DoubleSide }), x, y, z);
        put(group, new THREE.TorusGeometry(r * 0.94, 0.07, 12, 48), steel, x, y, z + 0.05);
        put(group, new THREE.CircleGeometry(r * 0.88, 36).rotateY(Math.PI), black, x, y, z + 0.55);
        put(group, lathe([[0.6, 2.7], [0.55, 3.6], [0.36, long], [0.3, long]].map(([a, b]) => [a * r, b])), standard(0x77706a, 0.35, 1, { side: THREE.DoubleSide }), x, y, z);
        put(group, lathe([[0.34, 3.2], [0.26, long], [0.001, long + 0.6]].map(([a, b]) => [a * r, b])), standard(0x5d5550, 0.4, 1), x, y, z);
        const fan = new THREE.Group(); fan.position.set(x, y, z + 0.5); group.add(fan); fans.push(fan);
        for (let i = 0; i < 18; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 9; fan.add(arm); put(arm, new THREE.BoxGeometry(0.15, r * 0.62, 0.02), steel, 0, r * 0.55, -0.03).rotation.y = 0.7; }
        put(fan, new THREE.ConeGeometry(r * 0.26, 0.5, 24).rotateX(-Math.PI / 2), black, 0, 0, -0.2);
        const holder = put(group, new THREE.BoxGeometry(0.22, 0.75, 3), cover, x, -1.0, z + 2.2); holder.rotation.x = -0.06;
      }
      const gear = createGear(group, size, { hinge: -0.9, thick: 2.2, nose: { z: -11.6, r: 0.42, wide: 0.5 }, main: { x: 2.5, r: 0.6, wide: 0.75 }, doors: [[0.4, -1.6, -11.2, 1.7, 0.5], [0.9, -1.7, size.mainAt, 1.7, 0.8]] });
      return { gear, spin(dt, speed) { for (const fan of fans) fan.rotation.z += speed * dt; } };
    },

    fighter(group, createGear, size) {
      const { body: table, wings: [main, tail] } = SHAPES.fighter, GREY = '#66727d', DARK = '#434d57', LIGHT = '#8b97a1', black = standard(0x0d0f11, 0.9, 0);
      // Sharp-edged camouflage.
      const camouflage = (s, count, size2) => { for (let i = 0; i < count; i++) { const x = between(0, s.width), y = between(0, s.height), points = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, r = size2 * between(0.5, 1.3); points.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 1.3]); } s.shape(points, i % 3 ? DARK : LIGHT); } };
      body(group, table, { n: 2.7, around: 6.4, pixels: 125, base: GREY }, (s) => {
        const { width, top, y, shape, seam, soot, scratch } = s;
        camouflage(s, 15, 1.1);
        shape([[0, 0], [width, 0], [width, y(-7.55)], [0, y(-7.55)]], '#22272c');
        shape([[0, y(-7.55)], [width, y(-7.55)], [width, y(-7.35)], [0, y(-7.35)]], YELLOW);
        for (const side of [-1, 1]) shape([[top + side * 1.7, y(-7.35)], [top + side * 1.35, y(-7.35)], [top + side * 1.0, y(-4.2)], [top + side * 1.12, y(-4.2)]], YELLOW);
        for (const z of [-7.35, -6.2, -3.1, -1.6, -0.2, 1.2, 2.6, 4, 5.4]) seam([[0, y(z)], [width, y(z)]]);
        for (const d of [0.55, 1.15, 1.9]) for (const side of [-1, 1]) seam([[top + side * d, y(-3.1)], [top + side * d, y(5.4)]]);
        for (let i = 0; i < 70; i++) soot(between(0, width), y(between(5, 6.7)), between(0.05, 0.25), between(0.4, 1.3), between(0.12, 0.35));
        for (let i = 0; i < 16; i++) scratch(between(0, width), y(between(-6, 4)), Math.PI / 2 + between(-0.3, 0.3), between(0.3, 1.1), 0.01);
      });
      wing(group, main, { pixels: 105, base: GREY, y: 0.02, ribs: 14 }, (s) => {
        camouflage(s, 16, 0.9);
        for (const side of [-1, 1]) s.shape([[s.at(side * 5.05), 0], [s.at(side * 5.8), 0], [s.at(side * 5.8), s.height], [s.at(side * 5.05), s.height]], YELLOW);
        for (const side of [-1, 1]) { // a white ring with a yellow middle
          const x = s.at(side * 3.55), y = s.z(2.35);
          for (const [r, c] of [[0.52, '#e9eef1'], [0.36, '#1d5fa8'], [0.18, YELLOW]]) { s.color.fillStyle = c; s.color.beginPath(); s.color.arc(x, y, r, 0, 7); s.color.fill(); }
        }
      });
      for (const side of [-1, 1]) {
        wing(group, tail, { pixels: 130, base: GREY, y: -0.05, oneSide: side, ribs: 4 }, (s) => camouflage(s, 4, 0.7));
        wing(group, [[0, 2.6, 3.6, 0.045], [2.7, 4.9, 1.7, 0.045], [2.95, 5.25, 1.15, 0.02]], { pixels: 125, base: DARK, vertical: true, x: side * 1.32, y: 0.32, tilt: -side * 0.38, ribs: 3 }, (s) => {
          s.shape([[2.25, 0], [3, 0], [3, s.height], [2.25, s.height]], YELLOW); s.shape([[2.0, 0], [2.12, 0], [2.12, s.height], [2.0, s.height]], YELLOW);
        });
        // Air intakes: slanted boxes beside the body.
        const duct = [[-3.75, 0.36, 0.44, -0.12], [-3.4, 0.4, 0.48, -0.12], [-1, 0.42, 0.46, -0.1], [2.5, 0.3, 0.3, 0]];
        body(group, duct, { n: 5, around: 1.9, pixels: 130, base: GREY, x: side * 1.18, y: -0.24, ease: 1 }, (s) => { camouflage(s, 4, 0.6); s.shape([[0, 0], [s.width, 0], [s.width, 0.12], [0, 0.12]], '#22272c'); for (const y of [0.12, 1.3, 2.8, 4.4]) s.seam([[0, y], [s.width, y]]); });
        const mouth = put(group, new THREE.PlaneGeometry(0.66, 0.8).rotateY(Math.PI), black, side * 1.18, -0.36, -3.77); mouth.rotation.x = 0;
        nozzle(group, side * 0.74, 0, 6.62, 0.55);
        // Missiles under the wings and on the tips.
        const white = standard(0xe4e7e8, 0.35), red = standard(0xc22a20, 0.4), grey = standard(0x39424a, 0.5);
        for (const [x, y, z] of [[2.6, -0.52, 1.3], [3.8, -0.46, 2.2], [5.78, 0.02, 3.4]]) {
          put(group, new THREE.CylinderGeometry(0.095, 0.095, 2.3, 16).rotateX(Math.PI / 2), white, side * x, y, z);
          put(group, new THREE.ConeGeometry(0.095, 0.4, 16).rotateX(-Math.PI / 2), grey, side * x, y, z - 1.35);
          put(group, new THREE.CylinderGeometry(0.098, 0.098, 0.1, 16).rotateX(Math.PI / 2), red, side * x, y, z - 0.75);
          for (let i = 0; i < 4; i++) for (const [at, w, l] of [[0.95, 0.42, 0.34], [-0.55, 0.32, 0.2]]) { const f = put(group, new THREE.BoxGeometry(w, 0.014, l), white, side * x, y, z + at); f.rotation.z = Math.PI / 4 + i * Math.PI / 2; }
          if (x < 5) put(group, new THREE.BoxGeometry(0.09, -y - 0.06, 1.3), grey, side * x, y / 2 + 0.04, z);
        }
      }
      const size2 = [0.52, 0.72, 1.95]; pilot(group, 0.92, -4.75); glass(group, 0.46, -4.6, size2, 0xd9b35c);                       // gold tinted
      bow(group, 0.46, -4.6, -5.55, size2, standard(0x2d343a, 0.5), 0.035); bow(group, 0.46, -4.6, -3.7, size2, standard(0x2d343a, 0.5), 0.03);
      put(group, new THREE.CylinderGeometry(0.012, 0.03, 1.1, 10).rotateX(-Math.PI / 2), standard(0xc9ced2, 0.3, 0.9), 0, -0.12, -8.8);
      const gear = createGear(group, size, { hinge: -0.25, thick: 1.25, nose: { z: -4.9, r: 0.3, wide: 0.22 }, main: { x: 1.75, r: 0.44, wide: 0.3 }, doors: [[0.2, -0.6, -4.6, 1.1, 0.32], [0.5, -0.62, size.mainAt, 1.1, 0.45]] });
      return { gear };
    },

    stealth(group, createGear, size) {
      const { body: table, wings: [main] } = SHAPES.stealth, BLACK = '#2b2f35', EDGE = '#3f464e', black = standard(0x090a0b, 0.95, 0), skin = standard(0x24282d, 0.55, 0.15);
      wing(group, main, { pixels: 66, base: BLACK, y: -0.05, ribs: 16 }, ({ shape, edge, at, width }) => {
        const front = [], inner = [], back = [], innerBack = [];
        for (let i = 0; i <= 60; i++) { const u = 0.02 + (width - 0.04) * i / 60, [a, b] = edge(u); front.push([u, a]); inner.unshift([u, a + 0.5]); back.push([u, b]); innerBack.unshift([u, b - 0.35]); }
        shape([...front, ...inner], EDGE); shape([...back, ...innerBack], EDGE);
        for (const side of [-1, 1]) for (const [a, b] of [[5.4, 7.9], [8.5, 11]]) { const p = (x, d) => { const [, q] = edge(at(side * x)); return [at(side * x), q - d]; }; shape([p(a, 0.85), p(b, 0.75), p(b, 0.35), p(a, 0.35)], '#363c43'); }
      });
      body(group, table, { n: 2.2, around: 6.4, pixels: 95, base: BLACK }, ({ width, y, seam, top, shape }) => {
        for (const z of [-3.9, -2.6, -1, 0.8, 2.4]) seam([[0, y(z)], [width, y(z)]], false);
        for (const side of [-1, 1]) seam([[top + side * 0.9, y(-3.9)], [top + side * 0.9, y(2.4)]], false);
        shape([[top - 0.06, y(-3.4)], [top + 0.06, y(-3.4)], [top + 0.06, y(3.2)], [top - 0.06, y(3.2)]], '#c99a00');
      });
      const windows = standard(0x0c1a22, 0.04, 0.95), at = (z) => curve(table, z);
      put(group, surfaceThrough(6, 32, (s, t) => { const a = (t - 0.5) * 1.9, z = -4.1 + s * 0.75 + Math.abs(a) * 0.3, [w, h, m] = at(z); return [Math.sin(a) * w * 1.015, m + h * 1.02 * Math.cos(a), z, t, s]; }), windows);
      for (const a of [-0.48, 0, 0.48]) { const p = (s) => { const z = -4.1 + s * 0.75 + Math.abs(a) * 0.3, [w, h, m] = at(z); return [Math.sin(a) * w * 1.02, m + h * 1.03 * Math.cos(a), z]; }; rod(group, p(0), p(1), 0.03, skin); }
      for (const side of [-1, 1]) { // engines hidden inside the wing
        body(group, [[-2.6, 0.72, 0.12, 0.42], [-2.2, 0.82, 0.3, 0.42], [-0.6, 0.86, 0.38, 0.36], [1.4, 0.66, 0.22, 0.26], [2.9, 0.5, 0.04, 0.12]], { n: 2.6, around: 4, pixels: 80, base: BLACK, x: side * 2.75, ease: 1 }, ({ width, seam }) => { for (const v of [0.6, 1.9, 3.4]) seam([[0, v], [width, v]], false); });
        const mouth = put(group, new THREE.CircleGeometry(1, 32).rotateY(Math.PI), black, side * 2.75, 0.44, -2.62); mouth.scale.set(0.74, 0.17, 1);
        const slot = put(group, new THREE.BoxGeometry(1.2, 0.1, 0.9), standard(0x4d4641, 0.5, 0.9), side * 2.75, 0.2, 2.55); slot.rotation.x = 0.06;
      }
      const gear = createGear(group, size, { hinge: -0.25, thick: 1.4, nose: { z: -3.3, r: 0.36, wide: 0.34 }, main: { x: 2.6, r: 0.5, wide: 0.5 }, doors: [[0.3, -0.5, -3, 1.2, 0.4], [1.2, -0.45, size.mainAt, 1.4, 0.6]] });
      return { gear };
    }
  };

  // The attack helicopter: narrow, two seats one above the other, weapons on short wings, a gun that turns under the nose.
  // The army helicopter of the commandos: a wide cabin with sliding doors, two engines on the roof, a long tail and wheels.
  SHAPES.storm = {
    colors: ['#424935', '#2a2f24'], span: 11.8, long: 14.4,
    body: [[-4.75, 0.05, 0.05, -0.42], [-4.6, 0.42, 0.32, -0.44], [-4.15, 0.74, 0.55, -0.38], [-3.5, 0.98, 0.8, -0.18], [-2.75, 1.1, 1.0, 0], [-1.8, 1.14, 1.06, 0.05], [1.5, 1.14, 1.06, 0.05], [2.5, 0.9, 0.82, 0.2], [3.5, 0.5, 0.52, 0.4], [5.5, 0.34, 0.4, 0.5], [8.2, 0.2, 0.3, 0.62], [8.8, 0.05, 0.1, 0.7]],
    wings: [[[0, -0.35, 1.1, 0.14], [2.4, -0.2, 0.95, 0.12], [2.5, -0.1, 0.7, 0.03]], [[0, 7.5, 1.0, 0.1], [2.0, 7.65, 0.75, 0.08], [2.08, 7.75, 0.5, 0.02]]], glass: [-3.4, 0.6, 0.8], rotor: [-0.1, 5.9]
  };
  BUILD.storm = (group) => {
    const { body: table, wings: [stub, tail] } = SHAPES.storm, GREEN = '#424935', DARK = '#2a2f24', PALE = '#565d44';
    const green = standard(GREEN, 0.82, 0.08), deep = standard(DARK, 0.8, 0.1), black = standard(0x141617, 0.75, 0.2), steel = standard(0x3f454a, 0.45, 0.85), metal = standard(0x8d9397, 0.32, 0.9), box = new THREE.BoxGeometry(1, 1, 1);
    const worn = ({ width, shape }, long, count) => { for (let i = 0; i < count; i++) { const x = between(0, width), y = between(0, long), r = between(0.25, 0.7); shape(Array.from({ length: 14 }, (_, k) => { const a = k * Math.PI / 7; return [x + Math.cos(a) * r * (0.7 + 0.3 * Math.sin(a * 3 + i)), y + Math.sin(a) * r * 1.5]; }), i % 2 ? PALE : DARK); } };
    body(group, table, { n: 4.2, around: 7.4, pixels: 130, base: GREEN, ease: 1 }, (s) => {
      const { width, top, y, shape, seam, soot, scratch, color, surface, rough } = s, level = width / 4, pane = (corners) => { shape(corners, '#0c1318'); surface.fillStyle = rough(0.04, 0.85); surface.beginPath(); corners.forEach((p, i) => surface[i ? 'lineTo' : 'moveTo'](...p)); surface.fill(); seam([...corners, corners[0]], false); };
      worn(s, 13.5, 16);
      // The windows of the pilots: two in front, one above each, one in each door.
      for (const side of [-1, 1]) {
        const at = (d) => top + side * d;
        pane([[at(0.07), y(-3.95)], [at(0.95), y(-3.85)], [at(1.0), y(-3.0)], [at(0.07), y(-2.95)]]); pane([[at(0.2), y(-2.7)], [at(0.72), y(-2.7)], [at(0.72), y(-2.15)], [at(0.2), y(-2.15)]]);
        const e = (d) => top + side * (level - d);
        pane([[e(-0.1), y(-3.55)], [e(0.62), y(-3.3)], [e(0.62), y(-2.35)], [e(-0.1), y(-2.35)]]);
        // The big sliding door stands open: a dark cabin inside, and a window in the door behind it.
        shape([[e(-0.72), y(-1.15)], [e(0.66), y(-1.15)], [e(0.66), y(0.45)], [e(-0.72), y(0.45)]], '#0b0d0c'); seam([[e(-0.74), y(-1.17)], [e(0.68), y(-1.17)], [e(0.68), y(0.47)], [e(-0.74), y(0.47)], [e(-0.74), y(-1.17)]]);
        seam([[e(-0.74), y(0.5)], [e(0.7), y(0.5)], [e(0.7), y(2.0)], [e(-0.74), y(2.0)], [e(-0.74), y(0.5)]]); for (const z of [0.65, 1.28]) pane([[e(0.0), y(z)], [e(0.52), y(z)], [e(0.52), y(z + 0.5)], [e(0.0), y(z + 0.5)]]);
        color.fillStyle = '#1b1f17'; color.font = 'bold 0.4px Arial'; color.textAlign = 'center'; color.save(); color.translate(e(0.1), y(5.6)); color.rotate(-side * Math.PI / 2); color.fillText('TLV 60', 0, 0.13); color.restore();
      }
      for (const z of [-4.2, -2.1, 2.3, 3.4, 4.6, 6, 7.3]) seam([[0, y(z)], [width, y(z)]]);
      for (let i = 0; i < 46; i++) soot(top + between(-1.3, 1.3), y(between(1.4, 4.4)), 0.14, between(0.5, 1.5), 0.24);
      for (let i = 0; i < 14; i++) scratch(between(0, width), y(between(-3, 3)), Math.PI / 2 + between(-0.3, 0.3), between(0.3, 0.9), 0.01);
    });
    // On the roof: the housing of the rotor and an engine on each side.
    body(group, [[-1.7, 0.05, 0.05, 1.12], [-1.3, 0.46, 0.24, 1.2], [-0.2, 0.55, 0.42, 1.3], [1.5, 0.5, 0.4, 1.26], [2.9, 0.26, 0.22, 1.0], [3.5, 0.05, 0.05, 0.9]], { n: 3, around: 3.2, pixels: 110, base: GREEN, ease: 1 }, (s) => { worn(s, 5, 5); for (const v of [1, 2, 3, 4]) s.seam([[0, v], [s.width, v]]); });
    for (const side of [-1, 1]) {
      const engine = new THREE.Group(); engine.position.set(side * 0.72, 1.2, 0.75); group.add(engine);
      body(engine, [[-1.3, 0.25, 0.25, 0], [-1.05, 0.33, 0.32, 0], [0.6, 0.35, 0.34, 0], [1.35, 0.25, 0.25, 0]], { n: 2.8, around: 2.2, pixels: 110, base: DARK, ease: 1 }, (s) => { for (const v of [0.4, 1.2, 2]) s.seam([[0, v], [s.width, v]]); });
      put(engine, new THREE.CircleGeometry(0.22, 26).rotateY(Math.PI), black, 0, 0, -1.305); put(engine, new THREE.TorusGeometry(0.235, 0.035, 10, 30), steel, 0, 0, -1.3);
      const pipe = put(engine, new THREE.CylinderGeometry(0.25, 0.2, 0.75, 20, 1, true).rotateX(Math.PI / 2), standard(0x3f3833, 0.5, 1, { side: THREE.DoubleSide }), side * 0.12, 0.02, 1.55); pipe.rotation.y = side * 0.5; put(engine, new THREE.CircleGeometry(0.19, 20), black, 0, 0, 1.34);
    }
    // In the open doors: a machine gun on a post, and the soldier behind it.
    for (const side of [-1, 1]) {
      const post = new THREE.Group(); post.position.set(side * 1.16, -0.12, -0.85); post.rotation.y = -side * 1.1; group.add(post);
      put(post, box, black, 0, 0, 0.05).scale.set(0.12, 0.16, 0.6); put(post, new THREE.CylinderGeometry(0.035, 0.045, 0.85, 12).rotateX(Math.PI / 2), steel, 0, 0.02, -0.6); put(post, box, deep, 0.13, -0.05, 0.05).scale.set(0.16, 0.2, 0.26);
      rod(group, [side * 1.1, -0.95, -0.85], [side * 1.16, -0.16, -0.85], 0.035, steel);
      const man = new THREE.Group(); man.position.set(side * 0.98, 0, -0.25); group.add(man); pilot(man, 0.42, 0, 0x3a4030); put(man, new THREE.SphereGeometry(0.27, 18, 12), green, 0, -0.05, 0).scale.y = 1.35;
      rod(group, [side * 1.17, 0.78, -1.2], [side * 1.17, 0.78, 2.0], 0.025, steel);                                        // the rail of the door
      rod(group, [side * 1.2, -0.95, -1.1], [side * 1.2, -0.95, 0.5], 0.05, black);                                      // the step
    }
    // Short wings with a pod of rockets and two missiles on each.
    wing(group, stub, { pixels: 110, base: GREEN, y: 0.3, ribs: 4 }, () => {});
    for (const side of [-1, 1]) {
      rod(group, [side * 1.05, -0.55, 0.1], [side * 2.0, 0.24, 0.1], 0.05, deep); put(group, box, steel, side * 1.75, 0.08, 0.1).scale.set(0.1, 0.34, 0.8);
      const pod = new THREE.Group(); pod.position.set(side * 1.75, -0.36, 0.05); group.add(pod); put(pod, new THREE.CylinderGeometry(0.29, 0.29, 1.8, 26).rotateX(Math.PI / 2), deep); put(pod, new THREE.CylinderGeometry(0.29, 0.16, 0.28, 26).rotateX(-Math.PI / 2), steel, 0, 0, 1.04);
      put(pod, new THREE.CircleGeometry(0.28, 26).rotateY(Math.PI), steel, 0, 0, -0.902); for (let i = 0; i < 7; i++) { const a = i * Math.PI / 3, r = i ? 0.17 : 0; put(pod, new THREE.CircleGeometry(0.06, 14).rotateY(Math.PI), black, Math.cos(a) * r, Math.sin(a) * r, -0.905); }
      for (const dy of [0, -0.3]) { put(group, new THREE.CylinderGeometry(0.09, 0.09, 1.55, 16).rotateX(Math.PI / 2), deep, side * 2.4, -0.05 + dy, 0.1); put(group, new THREE.SphereGeometry(0.09, 16, 10), black, side * 2.4, -0.05 + dy, -0.68).scale.z = 1.5; }
      put(group, box, steel, side * 2.4, 0.12, 0.1).scale.set(0.08, 0.3, 0.6);
    }
    // The tail, leaning a little, and three wheels.
    wing(group, tail, { pixels: 110, base: DARK, y: 0.62, ribs: 3 }, () => {});
    wing(group, [[0, 6.95, 1.5, 0.18], [1.75, 8.35, 0.85, 0.13], [1.85, 8.45, 0.55, 0.03]], { pixels: 120, base: GREEN, vertical: true, y: 0.6, ribs: 3 }, () => {});
    const wheels = fixedWheels(group, { x: 1.45, z: -2.2, rest: 2.05, r: 0.36, wide: 0.24, color: 0x2a2f24, strut: [[0.95, -0.45, -1.7], [0.95, -0.6, -2.5]], tail: { z: 5.3, y: -1.79, r: 0.24 } });
    rod(group, [0, -1.5, 5.2], [0, 0.2, 4.7], 0.08, green); rod(group, [0, -1.5, 5.2], [0, 0.15, 5.6], 0.05, steel);
    rod(group, [-0.35, 0.8, -4.0], [-0.35, 1.25, -3.6], 0.03, black); rod(group, [0.42, -0.72, -4.5], [0.42, -0.72, -6.3], 0.05, deep);   // the blade above the window, and the long pipe for fuel
    put(group, new THREE.SphereGeometry(0.2, 22, 14), black, 0, -0.86, -4.25);
    // The gun under the nose, turned by gunship.js.
    const ring = new THREE.Group(), cradle = new THREE.Group(); ring.position.set(0, -1.18, -3.3); group.add(ring); ring.add(cradle);
    put(group, new THREE.CylinderGeometry(0.26, 0.2, 0.3, 24), deep, 0, -0.96, -3.3); put(ring, new THREE.CylinderGeometry(0.18, 0.18, 0.1, 22), steel, 0, 0.1, 0); for (const side of [-1, 1]) put(ring, box, steel, side * 0.16, -0.02, 0).scale.set(0.05, 0.28, 0.24);
    put(cradle, box, black, 0, 0, 0.08).scale.set(0.22, 0.22, 0.7); for (let i = 0; i < 3; i++) put(cradle, new THREE.CylinderGeometry(0.026, 0.026, 1.35, 10).rotateX(Math.PI / 2), steel, Math.cos(i * 2.09) * 0.05, Math.sin(i * 2.09) * 0.05, -0.95); put(cradle, new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16).rotateX(Math.PI / 2), black, 0, 0, -1.55);
    // Rotors.
    put(group, new THREE.CylinderGeometry(0.12, 0.17, 0.7, 16), metal, 0, 1.92, -0.1);
    const spins = [];
    const rotor = (x, h, l, flat, radius, wide, count, strong) => {
      const holder = new THREE.Group(), turn = new THREE.Group(); holder.position.set(x, h, l); if (flat) holder.rotation.x = -Math.PI / 2; else { holder.rotation.y = Math.PI / 2; holder.rotation.z = 0; } group.add(holder); holder.add(turn);
      put(turn, new THREE.CylinderGeometry(radius * 0.05, radius * 0.06, radius * 0.05, 20).rotateX(Math.PI / 2), steel);
      for (let i = 0; i < count; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI * 2 / count; turn.add(arm); put(arm, box, metal, 0, radius * 0.09, 0).scale.set(wide * 0.45, radius * 0.16, wide * 0.18); const blade = put(arm, box, black, 0, radius * 0.56, 0); blade.scale.set(wide, radius * 0.88, wide * 0.09); blade.rotation.y = 0.1; }
      const disc = softDisc(holder, 0.02, radius, count, strong); spins.push((dt, speed) => { turn.rotation.z += speed * dt; disc(dt, speed); });
    };
    rotor(0, 2.3, -0.1, true, 5.9, 0.42, 4, 0.75); rotor(0.24, 2.2, 8.75, false, 1.2, 0.17, 4, 0.9);
    return { gear: wheels, turret(yaw, pitch) { ring.rotation.y = yaw; cradle.rotation.x = pitch; }, spin(dt, speed) { for (const one of spins) one(dt, speed * 0.6); } };
  };
  SHAPES.owl = { ...SHAPES.gunship, colors: ['#23282e', '#3d4a55'] };
  BUILD.owl = (group, gear, size) => BUILD.gunship(group, gear, size, ['#23282e', '#12161a', '#333f49']);
  BUILD.gunship = (group, _, __, paint = ['#5b6040', '#3b4030', '#a8915f']) => {
    const { body: table, wings: [stub, tail] } = SHAPES.gunship, [OLIVE, DARK, SAND] = paint;
    const olive = standard(OLIVE, 0.75, 0.1), deep = standard(DARK, 0.75, 0.1), black = standard(0x141617, 0.7, 0.2), steel = standard(0x41474b, 0.45, 0.85), metal = standard(0x9aa0a4, 0.32, 0.9), red = standard(0xb3271e, 0.5), pale = standard(0xc9c6b4, 0.5);
    // Soft patches of paint, the same on every part.
    const patches = ({ width, long, shape }, count, size) => {
      for (let i = 0; i < count; i++) {
        const cx = between(0, width), cy = between(0, long), a = between(0, 6), color = i % 5 < 3 ? SAND : DARK;
        const blob = Array.from({ length: 18 }, (_, k) => { const t = k * Math.PI / 9, r = size * (0.62 + 0.3 * Math.sin(t * 2 + a) + 0.16 * Math.sin(t * 3 + a * 2)); return [Math.cos(t + a) * r * 0.75, Math.sin(t + a) * r * 1.35]; });
        for (const move of [-width, 0, width]) shape(blob.map(([x, y]) => [cx + x + move, cy + y]), color);
      }
    };
    body(group, table, { n: 3.6, around: 5, pixels: 130, base: OLIVE, ease: 1 }, (s) => {
      const { width, top, y, seam, soot, scratch, color } = s; patches({ ...s, long: 13 }, 30, 0.75);
      for (const z of [-3.4, -2.5, -1.3, 0.1, 1.5, 2.6, 3.7, 5, 6.4, 7.6]) seam([[0, y(z)], [width, y(z)]]);
      for (const side of [-1, 1]) {
        const m = top + side * width / 4;
        for (const [a, b] of [[-3.1, -2.3], [-1.9, -0.8], [0.3, 1.3]]) seam([[m - 0.42, y(a)], [m + 0.42, y(a)], [m + 0.42, y(b)], [m - 0.42, y(b)], [m - 0.42, y(a)]]);
        color.fillStyle = '#20241a'; color.font = 'bold 0.36px Arial'; color.textAlign = 'center';
        color.save(); color.translate(m, y(5.2)); color.rotate(-side * Math.PI / 2); color.fillText('TLV 31', 0, 0.13); color.restore();
      }
      for (let i = 0; i < 40; i++) soot(top + between(-1.2, 1.2), y(between(1.6, 4)), 0.14, between(0.5, 1.4), 0.22);
      for (let i = 0; i < 12; i++) scratch(between(0, width), y(between(-3, 3)), Math.PI / 2 + between(-0.3, 0.3), between(0.3, 0.9), 0.01);
    });
    // Two cabins with flat windows, one step above the other. points: [z, height], from the front, over the top, to the back.
    const pane = glass(new THREE.Group(), 0, 0, [1, 1, 1], 0x9db4bd).material, inside = standard(0x15191c, 0.9, 0);
    const cabin = (points, wide, narrow, posts) => {
      const shape = new THREE.Shape(points.map(([z, h]) => new THREE.Vector2(z, h))), geometry = new THREE.ExtrudeGeometry(shape, { depth: 2, bevelEnabled: false }).translate(0, 0, -1).rotateY(-Math.PI / 2);
      const low = Math.min(...points.map((p) => p[1])), high = Math.max(...points.map((p) => p[1])), half = (h) => wide + (narrow - wide) * (h - low) / (high - low), p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * half(p.getY(i)));
      geometry.computeVertexNormals(); put(group, geometry, pane);
      const at = ([z, h], side) => [side * half(h), h, z];
      for (const side of [-1, 1]) { for (let i = 1; i < points.length; i++) rod(group, at(points[i - 1], side), at(points[i], side), 0.032, olive); for (const [a, b] of posts) rod(group, at(a, side), at(b, side), 0.028, olive); }
      for (const one of points) rod(group, at(one, -1), at(one, 1), 0.03, olive);
    };
    put(group, new THREE.BoxGeometry(0.74, 0.12, 2.9), inside, 0, 0.18, -2.05);
    pilot(group, 0.52, -2.75, 0x4d5238); pilot(group, 1.02, -1.42, 0x4d5238);
    cabin([[-3.75, 0.0], [-3.05, 0.72], [-2.3, 0.8], [-2.25, 0.05]], 0.46, 0.36, [[[-2.72, 0.02], [-2.62, 0.76]]]);
    cabin([[-2.3, 0.4], [-1.95, 1.24], [-1.0, 1.32], [-0.45, 0.8], [-0.5, 0.4]], 0.5, 0.38, [[[-1.45, 0.4], [-1.4, 1.28]]]);
    // The engines on both sides, the box of the rotor between them.
    const box = new THREE.BoxGeometry(1, 1, 1);
    body(group, [[-0.65, 0.05, 0.05, 1.05], [-0.4, 0.42, 0.26, 1.1], [0.5, 0.5, 0.38, 1.12], [1.7, 0.42, 0.34, 1.06], [2.9, 0.12, 0.12, 0.92], [3, 0.02, 0.02, 0.9]], { n: 3, around: 3, pixels: 110, base: DARK, ease: 1 }, (s) => patches({ ...s, long: 3.6 }, 6, 0.4));
    for (const side of [-1, 1]) {
      const engine = new THREE.Group(); engine.position.set(side * 0.82, 0.82, 0.75); group.add(engine);
      body(engine, [[-1.05, 0.27, 0.27, 0], [-0.8, 0.33, 0.33, 0], [0.5, 0.36, 0.36, 0], [1.25, 0.24, 0.24, 0]], { n: 3, around: 2.2, pixels: 120, base: OLIVE, ease: 1 }, (s) => { patches({ ...s, long: 2.3 }, 5, 0.4); for (const v of [0.35, 1.1, 1.8]) s.seam([[0, v], [s.width, v]]); });
      put(engine, new THREE.CircleGeometry(0.25, 28).rotateY(Math.PI), black, 0, 0, -1.055);
      put(engine, new THREE.TorusGeometry(0.255, 0.035, 10, 32), steel, 0, 0, -1.05);
      const pipe = put(engine, new THREE.CylinderGeometry(0.24, 0.2, 0.62, 22, 1, true).rotateX(Math.PI / 2), standard(0x4d453f, 0.45, 1, { side: THREE.DoubleSide }), side * 0.08, 0.04, 1.45); pipe.rotation.y = side * 0.4;
      put(engine, new THREE.CircleGeometry(0.2, 20), black, 0, 0, 1.24);
    }
    // Short wings: two long pods of rockets and two heavy missiles.
    wing(group, stub, { pixels: 120, base: OLIVE, y: -0.18, ribs: 4 }, (s) => patches({ ...s, width: 5.2, long: 1.6 }, 8, 0.4));
    for (const side of [-1, 1]) {
      put(group, box, steel, side * 1.5, -0.42, -0.1).scale.set(0.12, 0.34, 0.9);
      const pod = new THREE.Group(); pod.position.set(side * 1.5, -0.88, -0.15); group.add(pod);
      put(pod, new THREE.CylinderGeometry(0.31, 0.31, 1.9, 28).rotateX(Math.PI / 2), deep); put(pod, new THREE.TorusGeometry(0.3, 0.025, 8, 32), steel, 0, 0, -0.95);
      put(pod, new THREE.CircleGeometry(0.3, 28).rotateY(Math.PI), standard(0x2c3029, 0.8, 0.2), 0, 0, -0.952); put(pod, new THREE.CylinderGeometry(0.31, 0.16, 0.3, 28).rotateX(-Math.PI / 2), steel, 0, 0, 1.1);
      for (let i = 0; i < 19; i++) { // the tubes, with the red tips of the rockets
        const ring = i ? (i < 7 ? 1 : 2) : 0, a = ring === 1 ? i * Math.PI / 3 : i * Math.PI / 6, r = ring * 0.115;
        put(pod, new THREE.CircleGeometry(0.045, 14).rotateY(Math.PI), black, Math.cos(a) * r, Math.sin(a) * r, -0.955); put(pod, new THREE.ConeGeometry(0.03, 0.07, 10).rotateX(-Math.PI / 2), red, Math.cos(a) * r, Math.sin(a) * r, -0.975);
      }
      put(group, box, steel, side * 2.35, -0.38, -0.05).scale.set(0.1, 0.3, 0.8);
      put(group, new THREE.CylinderGeometry(0.15, 0.15, 2.0, 20).rotateX(Math.PI / 2), pale, side * 2.35, -0.68, -0.1);
      put(group, new THREE.SphereGeometry(0.15, 20, 12), black, side * 2.35, -0.68, -1.1).scale.z = 1.5;
      put(group, new THREE.CylinderGeometry(0.153, 0.153, 0.1, 20).rotateX(Math.PI / 2), red, side * 2.35, -0.68, -0.8);
      for (const [z, w] of [[0.7, 0.62], [-0.35, 0.46]]) for (const turn of [0.785, -0.785]) { const fin = put(group, box, deep, side * 2.35, -0.68, z); fin.scale.set(w, 0.02, 0.28); fin.rotation.z = turn; }
    }
    // The tail, the wheels, and the round eyes on the nose.
    wing(group, tail, { pixels: 120, base: DARK, y: 0.3, ribs: 3 }, () => {});
    wing(group, [[0, 6.9, 1.3, 0.16], [1.45, 7.9, 0.8, 0.12], [1.55, 8.0, 0.5, 0.03]], { pixels: 130, base: OLIVE, vertical: true, y: 0.45, ribs: 3 }, (s) => patches({ ...s, width: 1.6, long: 1.9 }, 4, 0.4));
    const wheels = fixedWheels(group, { x: 1.25, z: -1.1, rest: 2.05, r: 0.36, wide: 0.24, color: 0x4a4f36, strut: [[0.45, -0.55, -0.7], [0.45, -0.5, -1.5]], tail: { z: 5.4, y: -1.79, r: 0.26 } });
    rod(group, [0, -1.48, 5.3], [0, 0.05, 4.6], 0.075, olive); rod(group, [0, -1.48, 5.3], [0, 0.05, 5.5], 0.05, steel);
    put(group, new THREE.CylinderGeometry(0.2, 0.24, 0.34, 24), steel, 0, 0.02, -3.95); put(group, new THREE.SphereGeometry(0.2, 24, 16), black, 0, 0.18, -3.95);
    for (const side of [-1, 1]) put(group, new THREE.SphereGeometry(0.07, 16, 12), standard(0x7b2f1c, 0.05, 0.9), side * 0.08, 0.2, -4.1);
    // The gun: the ring turns to the sides, the cradle up and down. Turned by gunship.js.
    const ring = new THREE.Group(), cradle = new THREE.Group(); ring.position.set(0, -1.12, -3.45); group.add(ring); ring.add(cradle);
    put(group, new THREE.CylinderGeometry(0.27, 0.22, 0.34, 26), deep, 0, -0.82, -3.45);
    put(ring, new THREE.CylinderGeometry(0.2, 0.2, 0.1, 24), steel, 0, 0.12, 0); for (const side of [-1, 1]) put(ring, box, steel, side * 0.17, 0, 0).scale.set(0.05, 0.3, 0.26);
    put(cradle, box, black, 0, 0, 0.1).scale.set(0.24, 0.24, 0.75); put(cradle, new THREE.CylinderGeometry(0.055, 0.07, 1.35, 16).rotateX(Math.PI / 2), steel, 0, 0, -0.95); put(cradle, new THREE.CylinderGeometry(0.085, 0.085, 0.22, 16).rotateX(Math.PI / 2), black, 0, 0, -1.65);
    for (const z of [-0.45, -0.65]) put(cradle, new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16).rotateX(Math.PI / 2), metal, 0, 0, z);
    // Rotors.
    put(group, new THREE.CylinderGeometry(0.12, 0.16, 0.75, 16), metal, 0, 1.72, 0);
    const spins = [];
    const rotor = (x, h, l, flat, radius, wide, count, strong) => {
      const holder = new THREE.Group(), turn = new THREE.Group(); holder.position.set(x, h, l); if (flat) holder.rotation.x = -Math.PI / 2; else holder.rotation.y = Math.PI / 2; group.add(holder); holder.add(turn);
      put(turn, new THREE.CylinderGeometry(radius * 0.05, radius * 0.06, radius * 0.05, 20).rotateX(Math.PI / 2), steel);
      for (let i = 0; i < count; i++) {
        const arm = new THREE.Group(); arm.rotation.z = i * Math.PI * 2 / count; turn.add(arm);
        put(arm, box, metal, 0, radius * 0.09, 0).scale.set(wide * 0.45, radius * 0.16, wide * 0.18);
        const blade = put(arm, box, black, 0, radius * 0.56, 0); blade.scale.set(wide, radius * 0.88, wide * 0.09); blade.rotation.y = 0.1;
      }
      const disc = softDisc(holder, 0.02, radius, count, strong);
      spins.push((dt, speed) => { turn.rotation.z += speed * dt; disc(dt, speed); });
    };
    rotor(0, 2.12, 0, true, 5.8, 0.4, 4, 0.75); rotor(-0.28, 1.6, 7.95, false, 1.15, 0.17, 4, 0.9);
    return { gear: wheels, turret(yaw, pitch) { ring.rotation.y = yaw; cradle.rotation.x = pitch; }, spin(dt, speed) { for (const one of spins) one(dt, speed * 0.6); } };
  };
  BUILD.heli = (group) => {
    const { body: table, wings: [stub, tail] } = SHAPES.heli, NAVY = '#27405c', DARK = '#1a2b3e', ORANGE = '#ff8a1f';
    const navy = standard(NAVY, 0.35, 0.2), black = standard(0x121416, 0.75, 0.1), metal = standard(0xa5abb0, 0.3, 0.9), steel = standard(0x4b5258, 0.4, 0.9), white = standard(0xe4e7e8, 0.35), orange = standard(ORANGE, 0.4);
    body(group, table, { n: 2.3, around: 6.6, pixels: 120, base: NAVY, ease: 1 }, ({ width, top, y, shape, seam, soot, scratch, color, surface, rough }) => {
      shape([[0, 0], [width * 0.17, 0], [width * 0.17, y(3)], [0, y(3)]], DARK); shape([[width, 0], [width * 0.83, 0], [width * 0.83, y(3)], [width, y(3)]], DARK);
      const level = width / 4;
      for (const side of [-1, 1]) {
        const s = (d) => top + side * (level - d);                                         // d: metres above the middle of the side
        shape([[s(-0.62), y(-3.7)], [s(-0.36), y(-3.7)], [s(-0.36), y(0.4)], [s(0.5), y(2.6)], [s(0.5), y(7.6)], [s(0.0), y(7.6)], [s(0.0), y(2.7)], [s(-0.62), y(0.6)]], ORANGE);
        shape([[s(-0.32), y(-3.7)], [s(-0.27), y(-3.7)], [s(-0.27), y(0.36)], [s(0.58), y(2.56)], [s(0.58), y(7.6)], [s(0.53), y(7.6)], [s(0.53), y(2.58)], [s(-0.32), y(0.38)]], '#f2f4f5');
        for (const [a, b] of [[-0.75, 0.05], [0.25, 1.0]]) {                              // windows in the doors
          const corners = [[s(0.02), y(a)], [s(0.72), y(a + 0.08)], [s(0.72), y(b)], [s(0.02), y(b)]];
          shape(corners, '#101a22'); surface.fillStyle = rough(0.05, 0.8); surface.beginPath(); corners.forEach((p, i) => surface[i ? 'lineTo' : 'moveTo'](...p)); surface.fill();
          seam([...corners, corners[0]], false);
        }
        for (const [a, b] of [[-0.95, 0.13], [0.13, 1.2]]) seam([[s(-0.9), y(a)], [s(0.92), y(a)], [s(0.92), y(b)], [s(-0.9), y(b)], [s(-0.9), y(a)]]);
        color.fillStyle = '#f2f4f5'; color.font = 'bold 0.42px Arial'; color.textAlign = 'center';
        color.save(); color.translate(s(0.24), y(5)); color.rotate(-side * Math.PI / 2); color.fillText('TLV 19', 0, 0.14); color.restore();
      }
      for (const z of [1.5, 2.6, 3.4, 4.6, 5.8, 7]) seam([[0, y(z)], [width, y(z)]]);
      for (let i = 0; i < 26; i++) soot(top + between(-0.9, 0.9), y(between(1.2, 3.4)), 0.12, between(0.4, 1.2), 0.2);
      for (let i = 0; i < 8; i++) scratch(between(0, width), y(between(-1.5, 3)), Math.PI / 2 + between(-0.3, 0.3), between(0.3, 0.9), 0.01);
    });
    // The engine above the cabin, with an intake in front and exhausts behind.
    body(group, [[-1.25, 0.05, 0.05, 1.08], [-0.95, 0.42, 0.26, 1.16], [0, 0.6, 0.42, 1.2], [1.4, 0.56, 0.4, 1.16], [2.5, 0.3, 0.24, 0.98], [3, 0.05, 0.05, 0.86]], { n: 2.6, around: 3.2, pixels: 130, base: DARK, ease: 1 }, ({ width, seam }) => { for (const v of [0.9, 1.7, 2.6, 3.4]) seam([[0, v], [width, v]]); });
    for (const side of [-1, 1]) {
      put(group, new THREE.CircleGeometry(0.17, 24).rotateY(Math.PI), black, side * 0.24, 1.2, -1.02).rotation.x = 0.25;
      const pipe = put(group, new THREE.CylinderGeometry(0.17, 0.15, 0.7, 20, 1, true).rotateX(Math.PI / 2), standard(0x5d5550, 0.4, 1, { side: THREE.DoubleSide }), side * 0.5, 1.12, 2.1); pipe.rotation.y = side * 0.35;
    }
    // The big round window with two pilots behind it.
    const size = [0.98, 1.02, 1.95], y = -0.08, z = -1.72;
    for (const side of [-1, 1]) { const seat = new THREE.Group(); seat.position.x = side * 0.4; group.add(seat); pilot(seat, 0.42, -1.75, side < 0 ? 0xf0f0ee : 0xff8a1f); }
    glass(group, y, z, size);
    for (const at of [-2.95, -1.35]) bow(group, y, z, at, size, navy, 0.035);
    const spine = put(group, new THREE.TorusGeometry(1, 0.028, 8, 48, Math.PI * 0.62), navy, 0, y, z); spine.rotation.set(0, Math.PI / 2, 0); spine.scale.set(size[2] * 1.01, size[1] * 1.012, 1);
    // Stub wings with missiles.
    wing(group, stub, { pixels: 130, base: DARK, y: -0.42, ribs: 4 }, ({ shape, at, height }) => { for (const side of [-1, 1]) shape([[at(side * 1.95), 0], [at(side * 2.3), 0], [at(side * 2.3), height], [at(side * 1.95), height]], ORANGE); });
    for (const side of [-1, 1]) {
      put(group, new THREE.BoxGeometry(0.1, 0.22, 0.8), steel, side * 1.7, -0.58, 0.25);
      for (const [dx, dy] of [[-0.15, 0], [0.15, 0], [-0.15, -0.26], [0.15, -0.26]]) {
        put(group, new THREE.CylinderGeometry(0.085, 0.085, 1.5, 16).rotateX(Math.PI / 2), white, side * 1.7 + dx, -0.76 + dy, 0.2);
        put(group, new THREE.SphereGeometry(0.085, 16, 10), black, side * 1.7 + dx, -0.76 + dy, -0.55).scale.z = 1.6;
        put(group, new THREE.CylinderGeometry(0.088, 0.088, 0.09, 16).rotateX(Math.PI / 2), orange, side * 1.7 + dx, -0.76 + dy, -0.3);
      }
    }
    // The tail: fins and a small rotor on the left side.
    wing(group, tail, { pixels: 150, base: NAVY, y: 0.8, ribs: 3 }, ({ shape, at, height }) => { for (const side of [-1, 1]) shape([[at(side * 1.05), 0], [at(side * 1.4), 0], [at(side * 1.4), height], [at(side * 1.05), height]], ORANGE); });
    wing(group, [[0, 6.7, 1.15, 0.12], [1.25, 7.45, 0.75, 0.1], [1.35, 7.55, 0.5, 0.02]], { pixels: 160, base: NAVY, vertical: true, y: 0.85, ribs: 3 }, ({ shape, height }) => shape([[0.8, 0], [1.4, 0], [1.4, height], [0.8, height]], ORANGE));
    wing(group, [[0, 6.95, 0.75, 0.1], [0.55, 7.3, 0.5, 0.08], [0.6, 7.4, 0.3, 0.02]], { pixels: 120, base: DARK, vertical: true, y: 0.8, tilt: Math.PI, ribs: 1, marks: false }, () => {});
    // The gun under the nose.
    put(group, new THREE.SphereGeometry(0.2, 20, 14), steel, 0, -1.0, -2.75);
    for (const side of [-1, 1]) put(group, new THREE.CylinderGeometry(0.028, 0.032, 1.15, 12).rotateX(Math.PI / 2), black, side * 0.07, -1.05, -3.35);
    // Rotors.
    put(group, new THREE.CylinderGeometry(0.09, 0.12, 0.75, 16), metal, 0, 1.8, 0);
    const spins = [];
    const rotor = (x, h, l, flat, radius, wide, count, strong) => {
      const holder = new THREE.Group(), turn = new THREE.Group(); holder.position.set(x, h, l); if (flat) holder.rotation.x = -Math.PI / 2; else holder.rotation.y = Math.PI / 2; group.add(holder); holder.add(turn);
      put(turn, new THREE.CylinderGeometry(radius * 0.045, radius * 0.055, radius * 0.045, 20).rotateX(Math.PI / 2), steel);
      for (let i = 0; i < count; i++) {
        const arm = new THREE.Group(); arm.rotation.z = i * Math.PI * 2 / count; turn.add(arm);
        put(arm, new THREE.BoxGeometry(wide * 0.45, radius * 0.16, wide * 0.18), metal, 0, radius * 0.09, 0);
        put(arm, new THREE.BoxGeometry(wide, radius * 0.8, wide * 0.09), black, 0, radius * 0.53, 0).rotation.y = 0.1;
        put(arm, new THREE.BoxGeometry(wide * 1.01, radius * 0.07, wide * 0.1), orange, 0, radius * 0.965, 0).rotation.y = 0.1;
      }
      const disc = softDisc(holder, 0.02, radius, count, strong);
      spins.push((dt, speed) => { turn.rotation.z += speed * dt; disc(dt, speed); });
    };
    rotor(0, 2.2, 0, true, 5.4, 0.3, 4, 0.75); rotor(-0.24, 1.35, 7.5, false, 0.95, 0.13, 3, 0.9);
    // Skids.
    const skids = new THREE.Group(); group.add(skids);
    for (const side of [-1, 1]) {
      const x = side * 1.2, low = -1.74;
      rod(skids, [x, low, -2.0], [x, low, 1.7], 0.06, steel); rod(skids, [x, low, -2.0], [x, low + 0.14, -2.4], 0.06, steel); rod(skids, [x, low + 0.14, -2.4], [x, low + 0.42, -2.62], 0.06, steel);
      for (const at of [-1.3, 1.0]) rod(skids, [x, low, at], [side * 0.55, -0.85, at], 0.05, steel);
    }
    return { gear: { pose(out, squash) { skids.position.y = squash; } }, spin(dt, speed) { for (const one of spins) one(dt, speed * 0.6); } };
  };

  BUILD.tanker = (group, createGear, size) => {
    const { body: table, wings: [main, tail] } = SHAPES.tanker, SUN = '#f6c500', RED = '#d3281e', WHITE = '#f7f7f2';
    const red = standard(RED, 0.35), dark = standard(0x20262b, 0.6, 0.2), steel = standard(0x8a9096, 0.35, 0.9);
    body(group, table, { n: 2.5, around: 7.6, pixels: 95, base: SUN, ease: 1.05 }, ({ width, top, y, shape, seam, soot, scratch, color, surface, rough }) => {
      const level = width / 4;
      shape([[0, 0], [level * 0.78, 0], [level * 0.78, y(7.8)], [0, y(7.8)]], RED); shape([[width, 0], [width - level * 0.78, 0], [width - level * 0.78, y(7.8)], [width, y(7.8)]], RED);
      const window = (corners) => { shape(corners, '#111b23'); surface.fillStyle = rough(0.05, 0.8); surface.beginPath(); corners.forEach((p, i) => surface[i ? 'lineTo' : 'moveTo'](...p)); surface.fill(); seam([...corners, corners[0]], false); };
      for (const side of [-1, 1]) {
        const s = (d) => top + side * (level - d);                                         // d: metres above the middle of the side
        shape([[s(-0.42), y(-7.2)], [s(-0.24), y(-7.2)], [s(-0.24), y(7.8)], [s(-0.42), y(7.8)]], WHITE);
        shape([[s(-0.2), y(3.6)], [s(1.6), y(4.9)], [s(1.6), y(7.8)], [s(-0.2), y(7.8)]], RED);
        window([[s(0.42), y(-5.35)], [s(1.02), y(-5.12)], [s(1.02), y(-4.45)], [s(0.42), y(-4.45)]]);
        window([[s(1.12), y(-5.2)], [top + side * 0.05, y(-5.42)], [top + side * 0.05, y(-4.95)], [s(1.12), y(-4.75)]]);
        for (const z of [-2.9, 2.5]) window([[s(0.3), y(z)], [s(0.75), y(z)], [s(0.75), y(z + 0.5)], [s(0.3), y(z + 0.5)]]);
        color.fillStyle = RED; color.font = 'bold 0.85px Arial'; color.textAlign = 'center';
        color.save(); color.translate(s(0.42), y(0.1)); color.rotate(-side * Math.PI / 2); color.fillText('FIRE 21', 0, 0.3); color.restore();
      }
      for (const z of [-6.3, -4, -1.6, 1.2, 3.4, 5, 6.6]) seam([[0, y(z)], [width, y(z)]]);
      for (let i = 0; i < 12; i++) soot(between(0, width), y(between(-1, 3)), 0.12, between(0.5, 1.2), 0.12);
      for (let i = 0; i < 12; i++) scratch(between(0, width), y(between(-6, 5)), Math.PI / 2 + between(-0.3, 0.3), between(0.3, 0.9), 0.008);
    });
    // The belly is a boat: a sharp keel with a step, so it can glide on the water.
    body(group, [[-6.7, 0.04, 0.04, -0.6], [-5.6, 0.72, 0.42, -0.92], [-3.6, 1.06, 0.62, -1.02], [0.5, 1.08, 0.64, -1.02], [0.75, 0.86, 0.4, -0.9], [3.4, 0.5, 0.26, -0.62], [5.4, 0.04, 0.04, -0.1]], { n: 1.55, around: 5.4, pixels: 80, base: RED, ease: 1 }, ({ width, y, seam }) => { for (const z of [-5, -3, -1, 0.75, 2.4]) seam([[0, y(z)], [width, y(z)]]); });
    for (const side of [-1, 1]) put(group, new THREE.BoxGeometry(0.34, 0.05, 1.3), dark, side * 0.42, -1.5, -0.4).rotation.z = side * 0.55;   // the water doors
    const stripes = ({ shape, at, height }) => { for (const side of [-1, 1]) for (const [a, b, c] of [[7.7, 10, RED], [7.35, 7.7, WHITE]]) shape([[at(side * a), 0], [at(side * b), 0], [at(side * b), height], [at(side * a), height]], c); };
    wing(group, main, { pixels: 72, base: SUN, y: 1.42, ribs: 14 }, stripes);
    wing(group, tail, { pixels: 110, base: SUN, y: 2.35, ribs: 5 }, ({ shape, at, height }) => { for (const side of [-1, 1]) shape([[at(side * 2.5), 0], [at(side * 3.35), 0], [at(side * 3.35), height], [at(side * 2.5), height]], RED); });
    wing(group, [[0, 4.3, 3.6, 0.1], [0.7, 5.2, 2.7, 0.11], [3.1, 6.3, 1.75, 0.1], [3.35, 6.6, 1.2, 0.03]], { pixels: 110, base: RED, vertical: true, y: 0.85, ribs: 5 }, ({ shape, width, height }) => shape([[1.1, 0], [1.75, 0], [1.75, height], [1.1, height]], WHITE));
    const spins = [];
    for (const side of [-1, 1]) {
      const x = side * 3.5;
      body(group, [[-3.95, 0.3, 0.32, 0], [-3.6, 0.48, 0.5, 0], [-2.4, 0.56, 0.6, -0.02], [-0.8, 0.5, 0.52, 0], [0.9, 0.24, 0.26, 0.08], [1.5, 0.04, 0.05, 0.1]], { n: 2.3, around: 3.6, pixels: 110, base: SUN, x, y: 1.42, ease: 1 }, ({ width, y, seam, shape, soot }) => {
        shape([[0, 0], [width, 0], [width, y(-3.55)], [0, y(-3.55)]], RED); for (const z of [-3.1, -1.9, -0.6]) seam([[0, y(z)], [width, y(z)]]);
        for (let i = 0; i < 8; i++) soot(between(0, width), y(between(-0.8, 0.8)), 0.1, between(0.4, 1), 0.3);
      });
      put(group, new THREE.CylinderGeometry(0.12, 0.1, 0.6, 16).rotateX(1.35), steel, x + side * 0.42, 1.2, -1.2);
      const holder = new THREE.Group(); holder.position.set(x, 1.42, 0); group.add(holder);
      spins.push(propeller(holder, -4.05, 1.65, 4, 0xd3281e, 1.05));
      // The small boat under the end of the wing.
      const float = new THREE.Group(); float.position.set(side * 8.3, -0.05, -0.8); group.add(float);
      body(float, [[-1.5, 0.03, 0.03, 0.1], [-1.1, 0.2, 0.2, 0.04], [-0.2, 0.27, 0.27, 0], [0.8, 0.2, 0.2, 0.04], [1.6, 0.03, 0.04, 0.12]], { n: 1.8, around: 1.7, pixels: 90, base: RED, ease: 1 }, () => {});
      for (const z of [-0.5, 0.5]) rod(float, [0, 0.15, z], [0, 1.45, z * 0.8], 0.05, red, 1.8);
      rod(group, [side * 1.0, -0.2, -0.7], [side * 5.2, 1.36, -0.7], 0.06, standard(SUN, 0.35), 2);
    }
    const gear = createGear(group, size, { hinge: -0.55, thick: 1.5, nose: { z: -5, r: 0.36, wide: 0.32 }, main: { x: 1.7, r: 0.52, wide: 0.42 }, doors: [[0.3, -1.25, -4.8, 1.1, 0.4]] });
    return { gear, spin(dt, speed) { spins[0](dt, speed); spins[1](dt, speed); } };
  };

  // The friendly refuelling plane (see refuel.js): four engines, and a pod under each wing where the hose comes out. Nothing on it moves.
  SHAPES.station = {
    colors: ['#e9edf0', '#12a5bf'], span: 46, long: 42,
    body: [[-20.5, 0.03, 0.03, -0.75], [-20.2, 0.6, 0.58, -0.7], [-19.1, 1.35, 1.32, -0.42], [-17.2, 2.0, 2.05, -0.12], [-14.8, 2.3, 2.4, 0], [-8, 2.35, 2.45, 0], [7, 2.35, 2.45, 0], [12.5, 1.9, 2.05, 0.35], [17.5, 0.95, 1.15, 1.0], [21.4, 0.2, 0.3, 1.5]],
    wings: [[[0, -6.2, 10, 0.13], [6, -2.2, 6.2, 0.12], [18, 5.6, 3.1, 0.1], [22, 8.3, 1.8, 0.08], [23, 9.3, 0.7, 0.02]], [[0, 15, 4.6, 0.09], [6.8, 19, 1.9, 0.08], [7.1, 19.5, 1.1, 0.02]]],
    pods: [[8, -4.2, 1.2, 5.4], [-8, -4.2, 1.2, 5.4], [14, -0.3, 1.2, 5.4], [-14, -0.3, 1.2, 5.4]]
  };
  BUILD.station = (group) => {
    const { body: table, wings: [main, tail], pods } = SHAPES.station, TEAL = '#12a5bf', WHITE = '#e9edf0', GREY = '#b9c2c9', DARK = '#2b3a46', ORANGE = '#ff8a1f';
    const steel = standard(0xc4c9cd, 0.25, 1), black = standard(0x0e0f11, 0.9, 0), cover = standard(0xb9c2c9, 0.35, 0.3), end = table.at(-1)[0];
    body(group, table, { around: 15, pixels: 44, base: WHITE, ease: 1.05 }, ({ width, top, y, shape, seam, color }) => {
      const level = width / 4;
      shape([[0, 0], [level * 0.7, 0], [level * 0.7, y(end)], [0, y(end)]], GREY); shape([[width, 0], [width - level * 0.7, 0], [width - level * 0.7, y(end)], [width, y(end)]], GREY);
      for (const side of [-1, 1]) {
        const s = (d) => top + side * (level - d);
        shape([[s(-0.9), y(-18.6)], [s(-0.2), y(-19)], [s(-0.2), y(8)], [s(3.6), y(16)], [s(3.6), y(end)], [s(-0.7), y(end)], [s(-0.9), y(10)]], TEAL);
        shape([[s(-0.2), y(-19)], [s(0.05), y(-19)], [s(0.05), y(8)], [s(3.6), y(15.2)], [s(3.6), y(16)], [s(-0.2), y(8)]], ORANGE);
        for (const z of [-16.4, -13, 9]) seam([[s(0), y(z) - 0.5], [s(1.9), y(z) - 0.5], [s(1.9), y(z) + 0.5], [s(0), y(z) + 0.5], [s(0), y(z) - 0.5]], false);
        color.fillStyle = DARK; color.font = 'bold 1.9px Arial'; color.textAlign = 'center';
        color.save(); color.translate(s(1.25), y(-6.5)); color.rotate(-side * Math.PI / 2); color.fillText('AIR FUEL', 0, 0.6); color.restore();
      }
      for (const z of [-15, -11, -7, -3, 1, 5, 9, 13, 17]) seam([[0, y(z)], [width, y(z)]], false);
    });
    const at = (z) => curve(table, z);
    put(group, surfaceThrough(8, 40, (s, t) => {
      const a = (t - 0.5) * 2.5, z = -19.05 + s * 1.15 + Math.abs(a) * 0.38, [w, h, m] = at(z), b = Math.sin(a) * (1 - s * 0.05);
      return [b * w * 1.012, m + h * 1.014 * Math.sqrt(Math.max(0, 1 - b * b)), z, t, s];
    }), standard(0x10181f, 0.06, 0.8));
    wing(group, main, { pixels: 26, base: GREY, y: -1.35, up: 0.075, ribs: 20 }, ({ shape, edge, at: u }) => {
      for (const side of [-1, 1]) {
        shape([[u(side * 21), 0], [u(side * 23), 0], [u(side * 23), 30], [u(side * 21), 30]], ORANGE);
        const f = (x, k) => { const [p, q] = edge(u(side * x)); return [u(side * x), p + (q - p) * k]; }; shape([f(3, 0.74), f(17, 0.74), f(17, 1), f(3, 1)], '#a4aeb6');
      }
    });
    wing(group, tail, { pixels: 40, base: GREY, y: 1.4, up: 0.08, ribs: 8 }, () => {});
    wing(group, [[0, 11.2, 8.6, 0.08], [1.2, 13.4, 6.5, 0.09], [7.4, 18.0, 3.2, 0.08], [7.8, 18.6, 2.2, 0.03]], { pixels: 50, base: TEAL, vertical: true, y: 1.8, ribs: 5 }, (s) => {
      s.color.fillStyle = '#ffffff'; s.color.beginPath(); s.color.moveTo(4.1, 3.6); s.color.bezierCurveTo(5.4, 5.2, 5.3, 6.6, 4.1, 6.6); s.color.bezierCurveTo(2.9, 6.6, 2.8, 5.2, 4.1, 3.6); s.color.fill();   // a drop of fuel
    });
    const shell = standard(TEAL, 0.3, 0.1, { side: THREE.DoubleSide }), hot = standard(0x77706a, 0.35, 1, { side: THREE.DoubleSide });
    for (const [x, z, r, long] of pods) {
      const y = -1.35 + Math.abs(x) * 0.075 - 1.75;
      put(group, lathe([[0.8, 0.5], [0.86, 0.05], [0.93, 0], [1, 0.15], [1.04, 1.1], [1.0, 2.8], [0.82, 3.9], [0.78, 3.9]].map(([a, b]) => [a * r, b]), 28), shell, x, y, z);
      put(group, new THREE.TorusGeometry(r * 0.94, 0.09, 8, 32), steel, x, y, z + 0.05);
      put(group, new THREE.CircleGeometry(r * 0.88, 28).rotateY(Math.PI), black, x, y, z + 0.6);
      put(group, new THREE.ConeGeometry(r * 0.28, 0.6, 16).rotateX(-Math.PI / 2), steel, x, y, z + 0.4);
      put(group, lathe([[0.62, 3.4], [0.5, long], [0.001, long + 0.6]].map(([a, b]) => [a * r, b]), 24), hot, x, y, z);
      put(group, new THREE.BoxGeometry(0.3, 1.1, 4), cover, x, y + 1.25, z + 3).rotation.x = -0.05;
    }
    for (const side of [-1, 1]) { // where the hoses come out
      put(group, lathe([[0.001, -3.2], [0.3, -2.8], [0.5, -1.6], [0.52, 1.2], [0.4, 2.2], [0.3, 2.2]], 20), standard(ORANGE, 0.4, 0.1, { side: THREE.DoubleSide }), side * 18, -0.75, 7.4);
      put(group, new THREE.BoxGeometry(0.2, 0.7, 2.2), cover, side * 18, -0.3, 7);
    }
    return {};
  };

  BUILD.unicorn = (group) => createUnicorn(tools).build(group);
  // A plane has about a hundred small parts. Those that never move and share a material become one, so drawing is quicker.
  createJets({ put, standard, rod, lathe, body, wing, nozzle, pilot, glass, bow, between, curve }, SHAPES, BUILD);   // four more warplanes (see jets.js)
  function melt(model) {
    const meshes = [], places = new Map();
    model.group.traverse((part) => { if (part.isMesh) meshes.push(part); });
    const still = (part) => { part.updateMatrix(); const old = places.get(part); places.set(part, part.matrix.clone()); return !old || old.equals(part.matrix); };
    meshes.forEach(still);
    if (model.gear) model.gear.pose(0.4, 0.1, 0.3, 0.2); if (model.spin) model.spin(0.05, 40); if (model.act) model.act(0.6);
    const groups = new Map();
    for (const part of meshes) {
      const { geometry, material, parent } = part, names = Object.keys(geometry.attributes);
      if (!still(part) || part.children.length || material.transparent || Array.isArray(material) || !part.visible || !geometry.attributes.normal || names.some((name) => !['position', 'normal', 'uv'].includes(name))) continue;
      if (!groups.has(parent)) groups.set(parent, new Map());
      const same = groups.get(parent); same.set(material, [...(same.get(material) || []), part]);
    }
    for (const [parent, same] of groups) for (const [material, parts] of same) {
      if (parts.length < 2) continue;
      const data = { position: [], normal: [], uv: [] }, index = [];
      for (const part of parts) {
        const shape = part.geometry.clone().applyMatrix4(part.matrix), count = shape.attributes.position.count, start = data.position.length / 3;
        const order = shape.index ? [...shape.index.array] : Array.from({ length: count }, (_, i) => i);
        if (part.matrix.determinant() < 0) for (let i = 0; i < order.length; i += 3) [order[i], order[i + 1]] = [order[i + 1], order[i]];
        for (const i of order) index.push(start + i);
        for (const name of ['position', 'normal']) for (const n of shape.attributes[name].array) data[name].push(n);
        for (let i = 0; i < count; i++) data.uv.push(shape.attributes.uv ? shape.attributes.uv.getX(i) : 0, shape.attributes.uv ? shape.attributes.uv.getY(i) : 0);
        parent.remove(part); shape.dispose();
      }
      const one = new THREE.BufferGeometry(); one.setIndex(index);
      one.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3)); one.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3)); one.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      parent.add(new THREE.Mesh(one, material));
    }
    if (model.act) model.act(0);
  }
  return { SHAPES, outline, melt, build(id, createGear, size) { const group = new THREE.Group(); return { group, ...BUILD[id](group, createGear, size) }; } };
};
