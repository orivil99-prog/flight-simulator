// The jet: smooth shapes built from cross-sections, and a painted metal skin
// drawn in code (panel lines, rivets, soot, scratches). The nose points to -Z.
// Same size as the old plane: 11 m wingspan, about 10 m long.
window.createPlane = function createPlane(materials) {
  'use strict';
  const plane = new THREE.Group();
  const random = materials.randomFrom(77);
  const between = (a, b) => a + (b - a) * random();

  // ---------- Painted metal skin ----------
  // Draws the same marks on three pictures at once: colour, roughness + metalness,
  // and height. Coordinates are metres; (0, 0) is the corner of the part.
  function paintSkin(width, height, pixels, draw, base = '#e4e6e6') {
    const w = Math.round(width * pixels), h = Math.round(height * pixels);
    const layer = () => {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext('2d', { willReadFrequently: true });
      g.scale(w / width, h / height);
      g.lineCap = 'round';
      return g;
    };
    const color = layer(), surface = layer(), relief = layer();
    const grey = (v) => `rgb(${v},${v},${v})`;
    const rough = (roughness, metal) => `rgb(0,${Math.round(roughness * 255)},${Math.round(metal * 255)})`;
    const fill = (g, style) => { g.fillStyle = style; g.fillRect(0, 0, width, height); };
    fill(color, base); fill(surface, rough(0.3, 0.1)); fill(relief, grey(128));

    const stroke = (g, points, style, thickness) => {
      g.strokeStyle = style; g.lineWidth = thickness; g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    const shape = (points, style) => {
      color.fillStyle = style; color.beginPath();
      points.forEach(([x, y], i) => (i ? color.lineTo(x, y) : color.moveTo(x, y)));
      color.fill();
    };
    // A groove between two metal sheets, with a row of rivets on each side.
    const seam = (points, rivets = true) => {
      stroke(color, points, 'rgba(60,66,72,0.7)', 0.012);
      stroke(color, points, 'rgba(70,70,66,0.05)', 0.08);
      stroke(surface, points, rough(0.7, 0.1), 0.014);
      stroke(relief, points, grey(40), 0.016);
      if (!rivets) return;
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1], [x1, y1] = points[i], length = Math.hypot(x1 - x0, y1 - y0);
        if (length < 0.01) continue;
        const ux = (x1 - x0) / length, uy = (y1 - y0) / length;
        for (let p = 0.04; p < length; p += 0.085) for (const side of [-0.045, 0.045]) {
          const x = x0 + ux * p - uy * side, y = y0 + uy * p + ux * side;
          for (const [g, style, r] of [[color, 'rgba(95,100,104,0.4)', 0.008], [relief, grey(200), 0.0085], [surface, rough(0.38, 0.5), 0.007]]) {
            g.fillStyle = style; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
          }
        }
      }
    };
    // A long, thin scratch down to the bare metal, pointed at both ends.
    const scratch = (x, y, angle, length, thickness) => {
      thickness *= 0.55; length *= 1.25;
      const n = 14, bend = between(-0.04, 0.04), path = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = angle + bend * t;
        path.push([x + Math.cos(a) * length * t, y + Math.sin(a) * length * t]);
      }
      for (let i = 0; i < n; i++) {
        const t = thickness * Math.min(1, 4 * Math.min(i + 0.6, n - i - 0.4) / n), part = [path[i], path[i + 1]];
        stroke(color, part, 'rgba(62,56,50,0.75)', t * 1.8);  // edge of the broken paint
        stroke(surface, part, rough(0.55, 0.2), t * 1.8);
        stroke(relief, part, grey(92), t * 1.3);
      }
      for (let i = 0; i < n; i++) {
        const t = thickness * Math.min(1, 4 * Math.min(i + 0.6, n - i - 0.4) / n), part = [path[i], path[i + 1]];
        stroke(color, part, '#c9ced2', t);
        stroke(surface, part, rough(0.24, 1), t);
      }
    };
    // Soft dark smoke marks, stretched along the airflow (y).
    const soot = (x, y, wide, long, strength) => {
      for (const [g, dark, end] of [[color, `rgba(24,21,19,${strength})`, 'rgba(24,21,19,0)'], [surface, `rgba(0,215,0,${strength})`, 'rgba(0,215,0,0)']]) {
        g.save(); g.translate(x, y); g.scale(wide, long);
        const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gradient.addColorStop(0, dark); gradient.addColorStop(1, end);
        g.fillStyle = gradient; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
      }
    };
    // Uneven, slightly dirty paint.
    for (let i = 0; i < width * height * 14; i++) {
      soot(random() * width, random() * height, between(0.03, 0.2), between(0.2, 0.9), between(0.01, 0.045));
    }
    draw({ width, height, seam, scratch, soot, shape, stroke, color, surface, relief, rough });

    // Height -> slopes.
    const source = relief.getImageData(0, 0, w, h).data, normalImage = relief.createImageData(w, h), out = normalImage.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const at = (px, py) => source[(Math.min(h - 1, Math.max(0, py)) * w + Math.min(w - 1, Math.max(0, px))) * 4];
      const nx = (at(x - 1, y) - at(x + 1, y)) / 170, ny = (at(x, y - 1) - at(x, y + 1)) / 170, length = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
      out[i] = 127.5 + 127.5 * nx / length; out[i + 1] = 127.5 + 127.5 * ny / length; out[i + 2] = 127.5 + 127.5 / length; out[i + 3] = 255;
    }
    relief.putImageData(normalImage, 0, 0);
    const texture = (g, isColor) => {
      const t = new THREE.CanvasTexture(g.canvas);
      t.flipY = false; t.anisotropy = materials.anisotropy;
      if (isColor) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const surfaceMap = texture(surface);
    return new THREE.MeshStandardMaterial({
      map: texture(color, true), roughnessMap: surfaceMap, metalnessMap: surfaceMap, normalMap: texture(relief), roughness: 1, metalness: 1
    });
  }

  // ---------- Smooth surface through a grid of points ----------
  function surfaceThrough(rows, columns, point) {
    const position = [], uv = [], index = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
      const p = point(i / rows, j / columns);
      position.push(p[0], p[1], p[2]); uv.push(p[3], p[4]);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j, b = a + columns + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }
  // Round shapes meet themselves at a seam: give both sides of it the same normal.
  function closeSeam(geometry, rows, columns) {
    const n = geometry.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) {
      const a = i * (columns + 1), b = a + columns;
      v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
    }
    return geometry;
  }
  // Smooth curve through a table of [position, value, value...].
  function curve(table, at) {
    let k = 0;
    while (k < table.length - 2 && at > table[k + 1][0]) k++;
    const p1 = table[k], p2 = table[k + 1], p0 = table[k - 1] || p1, p3 = table[k + 2] || p2;
    const span = p2[0] - p1[0], t = Math.min(1, Math.max(0, (at - p1[0]) / span)), t2 = t * t, t3 = t2 * t;
    return p1.slice(1).map((_, c) => {
      const i = c + 1, m1 = (p2[i] - p0[i]) / (p2[0] - p0[0]) * span, m2 = (p3[i] - p1[i]) / (p3[0] - p1[0]) * span;
      return (2 * t3 - 3 * t2 + 1) * p1[i] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[i] + (t3 - t2) * m2;
    });
  }
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    plane.add(mesh);
    return mesh;
  };

  // ---------- Fuselage ----------
  const NOSE = -5.2, TAIL = 4.15, LENGTH = TAIL - NOSE, AROUND = 4.6;
  // distance along the plane, half width, half height, middle height
  const BODY = [
    [-5.2, 0.01, 0.01, -0.1], [-5.05, 0.13, 0.12, -0.1], [-4.6, 0.27, 0.26, -0.08], [-3.7, 0.45, 0.46, -0.03], [-2.6, 0.6, 0.62, 0.02],
    [-1.2, 0.72, 0.72, 0.03], [0.4, 0.78, 0.71, 0.02], [1.8, 0.74, 0.66, 0.02], [3, 0.62, 0.58, 0.02], [4.15, 0.47, 0.47, 0]
  ];
  const YELLOW = '#fcc800', DARK = '#2b3137';
  const bodySkin = paintSkin(AROUND, LENGTH, 240, ({ width, height, seam, scratch, soot, shape, stroke, color, surface, rough }) => {
    const y = (z) => z - NOSE, top = width / 2;
    shape([[0, 0], [width, 0], [width, y(-4.35)], [0, y(-4.35)]], YELLOW);                                    // nose
    shape([[top - 0.42, y(-3.6)], [top + 0.42, y(-3.6)], [top + 0.2, y(-2.8)], [top - 0.2, y(-2.8)]], DARK); // anti-glare panel
    shape([[top - 0.2, y(-4.35)], [top + 0.2, y(-4.35)], [top + 0.42, y(-3.6)], [top - 0.42, y(-3.6)]], DARK);
    for (const side of [-1, 1]) {                                                                             // side stripe
      const s = top + side * 1.02;
      shape([[s - 0.07, y(-4.35)], [s + 0.07, y(-4.35)], [s + 0.16, y(3.3)], [s - 0.16, y(3.3)]], YELLOW);
    }
    shape([[top - 0.3, y(-0.4)], [top + 0.3, y(-0.4)], [top + 0.14, y(2.2)], [top - 0.14, y(2.2)]], YELLOW);   // spine
    for (const z of [-4.35, -3.6, -2.95, -0.45, 0.35, 1.2, 2.05, 2.8, 3.45]) seam([[0, y(z)], [width, y(z)]]);
    for (const offset of [0.62, 1.38, 1.95]) for (const side of [-1, 1]) {
      const s = top + side * offset;
      seam([[s, y(-4.35)], [s, y(-0.45)], [s + side * 0.05, y(1.2)], [s, y(3.45)]]);
    }
    for (const [x, z, w, h] of [[top + 0.75, -3.4, 0.4, 0.3], [top - 1.15, -3.4, 0.4, 0.3], [top + 0.3, 0.55, 0.3, 0.45], [top - 0.25, 2.25, 0.5, 0.36], [0.4, 0.5, 0.5, 0.5], [width - 0.9, 0.5, 0.5, 0.5]]) {
      seam([[x, y(z)], [x + w, y(z)], [x + w, y(z) + h], [x, y(z) + h], [x, y(z)]]);                          // hatches
    }
    // Heat-stained metal and soot around the engine.
    for (const [g, from, to] of [[color, 'rgba(92,78,68,0)', 'rgba(70,60,54,0.95)'], [surface, 'rgba(0,130,200,0)', 'rgba(0,130,200,0.9)']]) {
      const gradient = g.createLinearGradient(0, y(3.2), 0, height);
      gradient.addColorStop(0, from); gradient.addColorStop(1, to);
      g.fillStyle = gradient; g.fillRect(0, y(3.2), width, height);
    }
    for (let i = 0; i < 70; i++) soot(random() * width, y(between(2.7, 4.3)), between(0.05, 0.22), between(0.35, 1.3), between(0.12, 0.36));
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) soot(top + side * between(0.8, 1.4), y(between(2, 2.9)), 0.08, between(0.4, 0.9), 0.2);
    // Scratches, most of them along the airflow.
    for (let i = 0; i < 26; i++) scratch(random() * width, y(between(-4.2, 2.6)), Math.PI / 2 + between(-0.35, 0.35), between(0.35, 1.5), between(0.007, 0.016));
    for (const [x, z, a, l, t] of [[top - 0.35, 0, 1.45, 2.1, 0.026], [top + 0.42, -0.3, 1.72, 1.7, 0.022], [top + 0.1, 0.9, 1.4, 1.4, 0.024], [top - 0.75, 0.6, 1.66, 1.9, 0.024]]) scratch(x, y(z), a, l, t);
    stroke(color, [[0, height], [width, height]], '#3a3532', 0.06);
    stroke(surface, [[0, height], [width, height]], rough(0.5, 0.9), 0.06);
  });
  const section = (z, angle) => { // angle 0 = below, half a turn = top
    const [w, h, middle] = curve(BODY, z);
    return [-Math.sin(angle) * w, middle - Math.cos(angle) * h];
  };
  add(closeSeam(surfaceThrough(90, 56, (s, t) => {
    const z = NOSE + LENGTH * s ** 1.25, [x, y] = section(z, t * Math.PI * 2);
    return [x, y, z, t, (z - NOSE) / LENGTH];
  }), 90, 56), bodySkin);

  // ---------- Wings and tail ----------
  // table: [span position, front edge z, chord, thickness]. Curved like a real wing profile.
  function wingSurface(table, uvBox, vertical = false, spans = 64, around = 32) {
    const first = table[0][0], last = table[table.length - 1][0];
    const profile = (x) => 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    return surfaceThrough(spans, around, (s, t) => {
      const span = first + (last - first) * s;
      let k = 0;
      while (k < table.length - 2 && span > table[k + 1][0]) k++;
      const a = table[k], b = table[k + 1], m = (span - a[0]) / (b[0] - a[0]);
      const [front, chord, thick] = [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * m);
      const turn = t * 2 - 1, along = turn * turn, lift = Math.sign(turn) * profile(along) * chord * thick, z = front + along * chord;
      const uv = [(span - uvBox[0]) / uvBox[1], (z - uvBox[2]) / uvBox[3]];
      return vertical ? [-lift, span, z, ...uv] : [span, -lift, z, ...uv];
    });
  }
  const wing = (table, skin, uvBox, vertical) => add(wingSurface(table, uvBox, vertical), skin);
  // Panel lines that follow a swept wing. edge(x) gives [front, back] in skin metres.
  function wingMarks({ width, seam, scratch, soot }, edge, ribs, from, to, scratches) {
    for (const f of [0.14, 0.42, 0.7]) {
      const points = [];
      for (let i = 0; i <= 16; i++) { const x = from + (to - from) * i / 16, [a, b] = edge(x); points.push([x, a + (b - a) * f]); }
      seam(points);
    }
    for (const x of ribs) { const [a, b] = edge(x); seam([[x, a + (b - a) * 0.02], [x, b]]); }
    for (let i = 0; i < scratches; i++) {
      const x = between(from, to), [a, b] = edge(x);
      scratch(x, a + (b - a) * between(0, 0.55), Math.PI / 2 + between(-0.4, 0.4), between(0.3, 0.6) * (b - a), between(0.008, 0.018));
    }
  }

  const WING_BOX = [-5.5, 11, -1.7, 4.4];
  const wingFront = (x) => -1.6 + Math.abs(x) * 0.6, wingChord = (x) => 3.2 - Math.abs(x) * 0.4;
  const wingSkin = paintSkin(WING_BOX[1], WING_BOX[3], 186, (skin) => {
    const { shape, seam, scratch, soot, width, height } = skin;
    const edge = (x) => { const s = x - 5.5; return [wingFront(s) + 1.7, wingFront(s) + wingChord(s) + 1.7]; };
    for (const side of [0, 1]) {
      const m = (x) => (side ? width - x : x);
      shape([[m(0), 0], [m(1.15), 0], [m(1.15), height], [m(0), height]], YELLOW);                               // tips
      shape([[m(1.35), 0], [m(1.5), 0], [m(1.5), height], [m(1.35), height]], YELLOW);
      const stripe = [];                                                                                      // walkway next to the body
      for (const x of [3.9, 4.6]) stripe.push([m(x), edge(x)[0] + 0.7]);
      for (const x of [4.6, 3.9]) stripe.push([m(x), edge(x)[0] + 2]);
      shape(stripe, 'rgba(60,66,72,0.55)');
    }
    wingMarks(skin, edge, [0.3, 1.15, 2.1, 3, 3.9, 4.7, 6.3, 7.1, 8, 8.9, 9.85, 10.7], 0.1, width - 0.1, 22);
    for (const [x, f, a, l, t] of [[1.9, 0.25, 1.95, 1.5, 0.028], [3.3, 0.12, 1.25, 1.7, 0.026], [8.2, 0.2, 1.2, 1.6, 0.028], [9.3, 0.15, 2, 1.2, 0.026], [7.2, 0.3, 1.8, 1.3, 0.024], [0.8, 0.2, 1.4, 1.1, 0.026]]) {
      const [p, q] = edge(x); scratch(x, p + (q - p) * f, a, l, t);
    }
    for (const x of [5, 5.5, 6]) for (let i = 0; i < 4; i++) soot(x + between(-0.2, 0.2), height - between(0.3, 1.2), 0.2, 0.7, 0.12);
  });
  const tip = (at, front, chord, thick) => [ // thin, rounded wing tip
    [at, front, chord, thick], [at + 0.12, front + 0.12, chord - 0.16, thick * 0.85], [at + 0.2, front + 0.34, chord - 0.5, 0.004]
  ];
  const mirrored = (half) => [...half.map(([x, ...rest]) => [-x, ...rest]).reverse().slice(0, half[0][0] === 0 ? -1 : undefined), ...half];
  wing(mirrored([[0, wingFront(0), wingChord(0), 0.095], ...tip(5.3, wingFront(5.3), wingChord(5.3), 0.07)]), wingSkin, WING_BOX).position.y = -0.16;

  const TAIL_BOX = [-2.3, 4.6, 2.3, 2.4];
  const tailFront = (x) => 2.45 + Math.abs(x) * 0.55, tailChord = (x) => 1.45 - Math.abs(x) * 0.3;
  const tailSkin = paintSkin(TAIL_BOX[1], TAIL_BOX[3], 200, (skin) => {
    const edge = (x) => { const s = x - 2.3; return [tailFront(s) - 2.3, tailFront(s) + tailChord(s) - 2.3]; };
    for (const x of [0, skin.width - 0.5]) skin.shape([[x, 0], [x + 0.5, 0], [x + 0.5, skin.height], [x, skin.height]], YELLOW);
    wingMarks(skin, edge, [0.5, 1.2, 3.4, 4.1], 0.1, skin.width - 0.1, 9);
    for (let i = 0; i < 26; i++) skin.soot(2.3 + between(-0.9, 0.9), between(0.6, 1.9), 0.13, between(0.4, 0.8), between(0.12, 0.3));
  });
  wing(mirrored([[0, tailFront(0), tailChord(0), 0.08], ...tip(2.05, tailFront(2.05), tailChord(2.05), 0.07)]), tailSkin, TAIL_BOX).position.y = 0.12;

  const FIN_BOX = [0.2, 2.4, 1.3, 3.2];
  const finFront = (y) => 1.45 + (y - 0.3) * 0.85, finChord = (y) => 2.3 - (y - 0.3) * 0.62;
  const finSkin = paintSkin(FIN_BOX[1], FIN_BOX[3], 200, (skin) => {
    const edge = (x) => [finFront(x + 0.2) - 1.3, finFront(x + 0.2) + finChord(x + 0.2) - 1.3];
    skin.shape([[0.75, 0], [skin.width, 0], [skin.width, skin.height], [0.75, skin.height]], YELLOW);
    wingMarks(skin, edge, [0.6, 1.2, 1.8], 0.2, 2.2, 8);
    for (let i = 0; i < 16; i++) skin.soot(between(0, 0.6), between(1.2, 2.9), 0.16, 0.6, 0.25);
  });
  wing([[0.3, finFront(0.3), finChord(0.3), 0.075], ...tip(2.2, finFront(2.2), finChord(2.2), 0.06)], finSkin, FIN_BOX, true);

  // ---------- Engine ----------
  const burnt = new THREE.MeshStandardMaterial({ color: 0x6b5f57, metalness: 1, roughness: 0.42, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95 });
  const ring = (points) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), 40).rotateX(Math.PI / 2);
  add(ring([[0.475, 0], [0.465, 0.2], [0.43, 0.42], [0.405, 0.52], [0.38, 0.52], [0.36, 0.3], [0.34, -0.2]]), burnt, 0, 0, TAIL - 0.03);
  add(new THREE.CircleGeometry(0.37, 32), black, 0, 0, TAIL + 0.02);
  for (let i = 0; i < 12; i++) { // ribs around the nozzle
    const a = i * Math.PI / 6, rib = add(new THREE.BoxGeometry(0.02, 0.02, 0.42), burnt, Math.sin(a) * 0.452, Math.cos(a) * 0.452, TAIL + 0.22);
    rib.rotation.set(Math.cos(a) * 0.14, -Math.sin(a) * 0.14, 0);
  }

  // Air intakes on both sides.
  const INTAKE = [[-1.55, 0.21, 0.36], [-1.4, 0.24, 0.39], [0, 0.27, 0.4], [1.4, 0.2, 0.33], [2.5, 0.03, 0.12]];
  const intakeSkin = paintSkin(2.1, 4.05, 200, ({ width, height, seam, scratch, soot, shape }) => {
    shape([[0, 0], [width, 0], [width, 0.16], [0, 0.16]], YELLOW);
    for (const y of [0.16, 0.95, 1.8, 2.7, 3.4]) seam([[0, y], [width, y]]);
    for (const x of [0.55, 1.05, 1.55]) seam([[x, 0.16], [x, height]]);
    for (let i = 0; i < 12; i++) scratch(random() * width, between(0.2, 2.6), Math.PI / 2 + between(-0.25, 0.25), between(0.4, 1.1), between(0.012, 0.022));
    for (let i = 0; i < 14; i++) soot(random() * width, between(3.1, 4), 0.14, 0.6, 0.16);
  });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bfc4, roughness: 0.25, metalness: 1 });
  for (const side of [-1, 1]) {
    const x = side * 0.74, y = -0.02;
    add(closeSeam(surfaceThrough(30, 28, (s, t) => {
      const z = -1.55 + 4.05 * s, [w, h] = curve(INTAKE, z), a = t * Math.PI * 2;
      return [-Math.sin(a) * w, -Math.cos(a) * h, z, t, s];
    }), 30, 28), intakeSkin, x, y);
    const mouth = add(new THREE.CircleGeometry(1, 32), black, x, y, -1.52);
    mouth.rotation.y = Math.PI; mouth.scale.set(0.2, 0.35, 1);
    const lip = add(new THREE.TorusGeometry(1, 0.07, 10, 40), metal, x, y, -1.55);
    lip.scale.set(0.205, 0.355, 0.4);
  }

  // ---------- Cockpit ----------
  const cockpit = new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: 0.85 });
  const ellipsoid = new THREE.SphereGeometry(1, 40, 28);
  add(ellipsoid, cockpit, 0, 0.46, -1.95).scale.set(0.37, 0.27, 1.02);                             // dark interior
  add(new THREE.BoxGeometry(0.34, 0.5, 0.12), cockpit, 0, 0.78, -1.42).rotation.x = 0.2;           // seat
  add(new THREE.SphereGeometry(0.15, 24, 16), new THREE.MeshStandardMaterial({ color: 0xf0f0ee, roughness: 0.25 }), 0, 0.9, -1.72); // helmet
  add(new THREE.SphereGeometry(0.135, 24, 16), new THREE.MeshStandardMaterial({ color: 0x20180c, roughness: 0.08, metalness: 0.7 }), 0, 0.89, -1.76);
  add(new THREE.SphereGeometry(0.2, 20, 12), new THREE.MeshStandardMaterial({ color: 0x56603f, roughness: 0.9 }), 0, 0.66, -1.7);  // shoulders
  // Tinted glass: see-through from the front, more reflective towards the edges.
  const canopyGlass = new THREE.MeshStandardMaterial({ color: 0xa9c6d2, roughness: 0.03, metalness: 0.9, transparent: true, depthWrite: false });
  canopyGlass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      diffuseColor.a = mix(0.36, 0.95, pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0));
      #include <opaque_fragment>`);
  };
  const glass = add(ellipsoid, canopyGlass, 0, 0.42, -1.95);
  glass.scale.set(0.46, 0.76, 1.3);
  const plainYellow = new THREE.MeshStandardMaterial({ color: 0xe6ad00, roughness: 0.35 });
  for (const z of [-2.55, -1.2]) { // canopy frames follow the glass
    const k = Math.sqrt(1 - ((z + 1.95) / 1.3) ** 2);
    const bow = add(new THREE.TorusGeometry(1, 0.03, 8, 40, Math.PI), plainYellow, 0, 0.42, z);
    bow.scale.set(0.462 * k, 0.763 * k, 1);
  }

  plane.userData.tail = TAIL; // where the engine ends
  plane.userData.workshop = { paintSkin, surfaceThrough, closeSeam, curve, wingSurface, between }; // the drones are made with the same tools
  return plane;
};
