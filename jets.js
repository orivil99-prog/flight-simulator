// Four more warplanes for the shop: the light interceptor, the attack plane, the heavy fighter and the stealth fighter.
// How they look is here, how they fly is in hangar.js. The nose points to -Z, sizes are in metres.
// act(v): the part that moves by itself, 0 to 1. The heavy fighter folds its wings, the stealth fighter opens the doors of its missiles.
window.createJets = function createJets(tools, SHAPES, BUILD) {
  'use strict';
  const { put, standard, rod, lathe, body, wing, nozzle, pilot, glass, bow, between, curve } = tools;
  const YELLOW = '#fcc800', SWEEP = 0.86, PIVOT = [2.35, 0.9];       // the most that the wings fold, radians; where they turn

  Object.assign(SHAPES, {
    dart: {
      colors: ['#dbe4ea', '#ff5a24'], span: 7.6, long: 12.4,
      body: [[-6.2, 0.01, 0.01, -0.12], [-5.9, 0.09, 0.08, -0.11], [-4.9, 0.31, 0.3, -0.05], [-3.6, 0.5, 0.54, 0], [-2.2, 0.62, 0.66, 0.02], [0, 0.7, 0.68, 0], [2.5, 0.68, 0.64, 0], [4.4, 0.58, 0.56, 0], [5.2, 0.5, 0.5, 0]],
      wings: [[[0, -2.5, 6.7, 0.035], [0.7, -1.9, 6.1, 0.04], [3.3, 2.1, 2.4, 0.04], [3.65, 2.8, 1.5, 0.03], [3.8, 3.3, 0.8, 0.01]], [[0.45, -3.3, 1.35, 0.05], [1.75, -2.35, 0.7, 0.045], [1.9, -2.1, 0.4, 0.02]]], glass: [-3.4, 0.36, 1.35]
    },
    tusk: {
      colors: ['#6f7a5c', '#e8b923'], span: 16.4, long: 14.6,
      body: [[-7.0, 0.05, 0.05, -0.22], [-6.85, 0.34, 0.34, -0.2], [-6.1, 0.62, 0.66, -0.1], [-4.6, 0.76, 0.86, 0.02], [-2.5, 0.8, 0.9, 0.05], [1.5, 0.74, 0.82, 0.08], [4, 0.5, 0.6, 0.2], [6.6, 0.22, 0.32, 0.36], [7.4, 0.05, 0.1, 0.42]],
      wings: [[[0, -1.3, 3.0, 0.13], [3.0, -1.2, 2.85, 0.12], [7.4, -0.55, 1.75, 0.1], [8.0, -0.2, 1.1, 0.06], [8.2, 0.1, 0.5, 0.02]], [[0, 5.3, 1.6, 0.1], [2.75, 5.5, 1.3, 0.09], [2.85, 5.6, 1.1, 0.03]]],
      pods: [[1.32, 0.9, 0.66, 3.4], [-1.32, 0.9, 0.66, 3.4]], glass: [-4.75, 0.46, 1.15]
    },
    swing: {
      colors: ['#7d8ea1', '#d63a2c'], span: 18.6, long: 18.4,
      body: [[-9.2, 0.01, 0.01, -0.12], [-8.85, 0.12, 0.11, -0.11], [-7.4, 0.42, 0.42, -0.03], [-5.6, 0.68, 0.74, 0.05], [-3.6, 0.86, 0.84, 0.1], [-1, 1.1, 0.62, 0.1], [3, 1.3, 0.44, 0.04], [6.5, 1.1, 0.28, 0], [8, 0.7, 0.08, 0]],
      wings: [[[0, -4.4, 9.6, 0.03], [1.5, -3.2, 7.6, 0.04], [2.5, -1.0, 4.0, 0.05], [8.9, 1.3, 1.5, 0.05], [9.3, 1.7, 0.8, 0.02]], [[1.4, 5.7, 3.2, 0.05], [4.3, 7.9, 1.4, 0.045], [4.45, 8.2, 0.9, 0.02]]], glass: [-5.4, 0.5, 2.2]
    },
    ghost: {
      colors: ['#42484f', '#5a626b'], span: 12.6, long: 15.6,
      body: [[-8, 0.02, 0.01, 0], [-7, 0.44, 0.27, 0], [-5.4, 0.95, 0.62, 0.05], [-3.4, 1.5, 0.86, 0.06], [-1, 1.9, 0.8, 0], [3, 1.95, 0.68, 0], [5.6, 1.7, 0.44, 0], [6.7, 1.5, 0.24, 0]],
      wings: [[[0, -4.4, 10.4, 0.03], [1.7, -2.6, 8.3, 0.035], [5.8, 2.5, 2.7, 0.035], [6.2, 3.3, 1.35, 0.03], [6.3, 3.7, 0.6, 0.01]], [[1.2, 5.0, 3.0, 0.04], [3.9, 6.8, 1.6, 0.035], [4.15, 7.3, 0.8, 0.02]]], glass: [-4.5, 0.5, 1.55]
    },
    falcon: {
      colors: ['#d8b27a', '#7a4a26'], span: 14.2, long: 16.4,
      body: [[-8.6, 0.01, 0.01, -0.12], [-8.2, 0.13, 0.12, -0.1], [-6.9, 0.42, 0.42, -0.02], [-5.2, 0.68, 0.74, 0.07], [-3.2, 0.98, 0.84, 0.1], [0, 1.35, 0.6, 0.05], [3.6, 1.45, 0.5, 0], [6.2, 1.25, 0.34, 0], [7.4, 0.95, 0.13, 0]],
      wings: [[[0, -0.6, 6.4, 0.045], [1.5, 0.4, 5.0, 0.045], [5.2, -1.7, 3.0, 0.035], [6.7, -2.7, 2.0, 0.025], [7.1, -2.75, 1.2, 0.01]], [[0.6, -5.0, 2.1, 0.045], [2.7, -3.9, 1.2, 0.035], [3.0, -3.5, 0.6, 0.01]], [[1.1, 5.0, 2.6, 0.045], [3.5, 6.9, 1.3, 0.035], [3.7, 7.3, 0.7, 0.01]]], glass: [-4.8, 0.5, 1.8]
    },
    phoenix: {
      colors: ['#f3ead6', '#e8a81c'], span: 13.4, long: 16,
      body: [[-8.2, 0.01, 0.01, -0.1], [-7.8, 0.13, 0.12, -0.08], [-6.4, 0.42, 0.42, 0], [-4.8, 0.66, 0.72, 0.08], [-3, 0.92, 0.82, 0.1], [0, 1.25, 0.62, 0.05], [4, 1.4, 0.5, 0], [6.4, 1.25, 0.34, 0], [7.4, 1.0, 0.14, 0]],
      wings: [[[0, -2.6, 8.8, 0.045], [1.4, -1.4, 7.4, 0.045], [5.6, 2.9, 3.0, 0.035], [6.4, 4.1, 2.0, 0.02], [6.7, 5.1, 1.3, 0.01]], [[0.6, -4.6, 1.9, 0.045], [2.5, -3.3, 1.0, 0.035], [2.75, -2.9, 0.5, 0.01]]], glass: [-4.4, 0.5, 1.9]
    }
  });

  // ---------- Things that more than one plane has ----------
  const darkness = () => standard(0x0d0f11, 0.9, 0);                // every plane its own: the game changes the paint of each one (see dress in game.js)
  // A missile with its fins. thick: 1 = the small one.
  function missile(parent, x, y, z, tip, thick = 1, hangs = 0) {
    const white = parent.userData.white ||= standard(0xe4e7e8, 0.35), dark = parent.userData.dark ||= standard(0x39424a, 0.5), paint = parent.userData[tip] ||= standard(tip, 0.4), r = 0.09 * thick, long = 2.1 * thick;
    put(parent, new THREE.CylinderGeometry(r, r, long, 16).rotateX(Math.PI / 2), white, x, y, z);
    put(parent, new THREE.ConeGeometry(r, r * 4.4, 16).rotateX(-Math.PI / 2), dark, x, y, z - long / 2 - r * 2.2);
    put(parent, new THREE.CylinderGeometry(r * 1.03, r * 1.03, r, 16).rotateX(Math.PI / 2), paint, x, y, z - long * 0.32);
    for (let i = 0; i < 4; i++) for (const [at, w, l] of [[0.42, 4.4, 0.34], [-0.24, 3.4, 0.2]]) put(parent, new THREE.BoxGeometry(r * w, 0.014, l * thick), white, x, y, z + at * long).rotation.z = Math.PI / 4 + i * Math.PI / 2;
    if (hangs) put(parent, new THREE.BoxGeometry(0.09, hangs, 1.2 * thick), dark, x, y + r + hangs / 2, z);
  }
  const blot = (s, count, size, colors, corners = 6) => {
    for (let i = 0; i < count; i++) {
      const x = between(0, s.width), y = between(0, s.height), points = [];
      for (let k = 0; k < corners; k++) { const a = k * Math.PI * 2 / corners, r = size * between(0.55, 1.3); points.push([x + Math.cos(a) * r, y + Math.sin(a) * r * 1.4]); }
      s.shape(points, colors[i % colors.length]);
    }
  };
  const circle = (s, x, y, r, color) => { s.color.fillStyle = color; s.color.beginPath(); s.color.arc(x, y, r, 0, 7); s.color.fill(); };
  const bands = (s, list) => { for (const z of list) s.seam([[0, s.y(z)], [s.width, s.y(z)]]); };
  const worn = (s, from, to) => { for (let i = 0; i < 50; i++) s.soot(between(0, s.width), s.y(between(from, to)), between(0.05, 0.22), between(0.4, 1.2), between(0.1, 0.3)); };

  // ---------- The light interceptor: a small triangle with one engine ----------
  BUILD.dart = (group, createGear, size) => {
    const black = darkness(), { body: table, wings: [main, front] } = SHAPES.dart, WHITE = '#dbe4ea', GREY = '#b3c0ca', FIRE = '#ff5a24', NAVY = '#22384f';
    body(group, table, { n: 2.2, around: 4.1, pixels: 150, base: WHITE }, (s) => {
      const { width, top, y, shape } = s;
      shape([[0, 0], [width, 0], [width, y(-5.35)], [0, y(-5.35)]], NAVY);
      for (const side of [-1, 1]) { // a flash of orange along the sides
        shape([[top + side * 1.05, y(-5.35)], [top + side * 1.3, y(-5.35)], [top + side * 1.5, y(-1.5)], [top + side * 1.15, y(-1.5)]], FIRE);
        shape([[top + side * 1.15, y(-1.5)], [top + side * 1.5, y(-1.5)], [top + side * 1.32, y(1.6)]], NAVY);
      }
      shape([[0, y(4.35)], [width, y(4.35)], [width, y(4.6)], [0, y(4.6)]], FIRE);
      bands(s, [-4.6, -2.2, -0.9, 0.6, 2.1, 3.5]);
      for (const side of [-1, 1]) s.seam([[top + side * 0.5, y(-2.2)], [top + side * 0.5, y(4.3)]]);
      worn(s, 3.9, 5.1);
    });
    const tips = (s) => {
      for (const side of [-1, 1]) s.shape([[s.at(side * 2.9), 0], [s.at(side * 3.9), 0], [s.at(side * 3.9), s.height], [s.at(side * 3.15), s.height]], FIRE);
      for (const side of [-1, 1]) s.shape([[s.at(side * 2.72), 0], [s.at(side * 2.8), 0], [s.at(side * 3.05), s.height], [s.at(side * 2.97), s.height]], NAVY);
      for (const side of [-1, 1]) { const x = s.at(side * 1.75), y = s.z(2.1); circle(s, x, y, 0.42, '#ffffff'); circle(s, x, y, 0.3, NAVY); circle(s, x, y, 0.14, FIRE); }
    };
    wing(group, main, { pixels: 130, base: GREY, y: -0.14, ribs: 12 }, tips);
    for (const side of [-1, 1]) {
      wing(group, front, { pixels: 150, base: FIRE, y: 0.24, up: 0.12, oneSide: side, ribs: 3 }, () => {});
      // The air goes in beside the pilot, around a small cone.
      body(group, [[-2.6, 0.27, 0.4, 0], [-2.3, 0.31, 0.44, 0], [-0.4, 0.3, 0.42, 0], [2.2, 0.12, 0.2, 0]], { n: 2.8, around: 1.7, pixels: 130, base: WHITE, x: side * 0.68, y: -0.02, ease: 1 }, (s) => { s.shape([[0, 0], [s.width, 0], [s.width, 0.1], [0, 0.1]], NAVY); for (const v of [0.1, 1.3, 2.7]) s.seam([[0, v], [s.width, v]]); });
      const mouth = put(group, new THREE.CircleGeometry(1, 28).rotateY(Math.PI), black, side * 0.7, -0.02, -2.615); mouth.scale.set(0.24, 0.37, 1);
      put(group, new THREE.ConeGeometry(0.2, 0.6, 20).rotateX(-Math.PI / 2), standard(0x8d979f, 0.35, 0.6), side * 0.62, -0.02, -2.72);
      missile(group, side * 1.95, -0.42, 1.75, '#ff5a24', 0.9, 0.17); missile(group, side * 3.82, -0.14, 3.0, '#ff5a24', 0.75);
      const mouthOfGun = put(group, new THREE.CylinderGeometry(0.055, 0.055, 0.9, 12).rotateX(Math.PI / 2), black, side * 0.42, -0.42, -3.1); mouthOfGun.rotation.y = 0;
      put(group, new THREE.BoxGeometry(0.17, 0.15, 1.7), standard(0xb3c0ca, 0.45), side * 0.42, -0.45, -2.25);
    }
    wing(group, [[0, 1.4, 3.7, 0.05], [2.0, 3.7, 1.6, 0.045], [2.2, 4.1, 1.0, 0.02]], { pixels: 150, base: WHITE, vertical: true, y: 0.5, ribs: 3 }, (s) => {
      s.shape([[1.35, 0], [3, 0], [3, s.height], [1.35, s.height]], FIRE); s.shape([[1.2, 0], [1.29, 0], [1.29, s.height], [1.2, s.height]], NAVY);
    });
    for (const side of [-1, 1]) wing(group, [[0, 3.3, 1.3, 0.05], [0.55, 3.8, 0.7, 0.03]], { pixels: 110, base: GREY, vertical: true, x: side * 0.3, y: -0.5, tilt: Math.PI - side * -0.45, ribs: 2 }, () => {});
    nozzle(group, 0, 0, 5.2, 0.5);
    const seat = [0.42, 0.62, 1.5], frame = standard(NAVY, 0.45); pilot(group, 0.78, -3.4); glass(group, 0.34, -3.3, seat);
    bow(group, 0.34, -3.3, -4.05, seat, frame, 0.04); bow(group, 0.34, -3.3, -2.55, seat, frame, 0.03);
    put(group, new THREE.CylinderGeometry(0.01, 0.028, 1.2, 10).rotateX(-Math.PI / 2), standard(0xc9ced2, 0.3, 0.9), 0, -0.12, -6.7);
    return { gear: createGear(group, size, { hinge: -0.3, thick: 1, nose: { z: -3.3, r: 0.25, wide: 0.17 }, main: { x: 1.35, r: 0.36, wide: 0.23 }, doors: [[0.16, -0.5, -3.1, 0.9, 0.26], [0.36, -0.6, size.mainAt, 0.9, 0.36]] }) };
  };

  // ---------- The attack plane: straight wings, a tub of armour, and a huge gun in the nose ----------
  BUILD.tusk = (group, createGear, size) => {
    const black = darkness(), { body: table, wings: [main, tail] } = SHAPES.tusk, GREEN = '#6f7a5c', DARK = '#48523c', SAND = '#9a9468', steel = standard(0x565d61, 0.35, 0.9), paint = standard(GREEN, 0.55), colors = [DARK, SAND, DARK];
    body(group, table, { n: 2.5, around: 5, pixels: 135, base: GREEN }, (s) => {
      const { width, top, y, shape, color } = s;
      blot(s, 15, 0.75, colors, 8);
      for (const side of [-1, 1]) { // a mouth full of teeth, and an eye. top + 2.5 is below.
        const at = (d) => top + side * d, row = (d, z) => [at(d), y(z)];
        shape([row(1.45, -6.8), row(1.52, -5.6), row(1.42, -4.35), row(1.86, -4.75), row(2.1, -5.6), row(2.05, -6.8)], '#7d1512');
        color.strokeStyle = '#15100f'; color.lineWidth = 0.035; color.beginPath(); [row(1.45, -6.8), row(1.52, -5.6), row(1.42, -4.35), row(1.86, -4.75), row(2.1, -5.6), row(2.05, -6.8)].forEach(([x, z], i) => color[i ? 'lineTo' : 'moveTo'](x, z)); color.stroke();
        for (let i = 0; i < 9; i++) { const z = -6.75 + i * 0.25; shape([row(1.47, z), row(1.49, z + 0.23), row(1.7, z + 0.12)], '#f6f3e6'); if (i < 8) shape([row(2.06, z), row(2.06, z + 0.23), row(1.86, z + 0.12)], '#f6f3e6'); }
        circle(s, at(1.06), y(-5.95), 0.17, '#f6f3e6'); circle(s, at(1.08), y(-6.0), 0.085, '#15100f');
      }
      bands(s, [-3.4, -2.1, -0.6, 1, 2.4, 3.8, 5.2]);
      for (const side of [-1, 1]) s.seam([[top + side * 0.7, y(-3.4)], [top + side * 0.7, y(4)]]);
      for (let i = 0; i < 45; i++) s.soot(width * (i % 2 ? 0.03 : 0.97), y(between(-6.9, -4.6)), between(0.05, 0.22), between(0.4, 1.1), between(0.15, 0.35)); // smoke of the gun
      for (let i = 0; i < 26; i++) s.scratch(between(0, width), y(between(-4, 5)), Math.PI / 2 + between(-0.4, 0.4), between(0.2, 0.9), 0.012);
    });
    // The gun: seven barrels in a ring.
    const gun = new THREE.Group(); gun.position.set(0, -0.42, -6.95); group.add(gun);
    put(gun, new THREE.CylinderGeometry(0.27, 0.31, 0.8, 24).rotateX(Math.PI / 2), black, 0, 0, 0.2);
    for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; put(gun, new THREE.CylinderGeometry(0.052, 0.052, 1.5, 12).rotateX(Math.PI / 2), steel, Math.sin(a) * 0.155, Math.cos(a) * 0.155, -0.35); }
    for (const z of [-0.95, -0.45]) put(gun, new THREE.TorusGeometry(0.19, 0.035, 8, 28), steel, 0, 0, z);
    wing(group, main, { pixels: 88, base: GREEN, y: -0.22, up: 0.035, ribs: 18 }, (s) => {
      blot(s, 22, 0.85, colors, 8);
      for (const side of [-1, 1]) {
        s.shape([[s.at(side * 7.25), 0], [s.at(side * 7.6), 0], [s.at(side * 7.6), s.height], [s.at(side * 7.25), s.height]], '#e8b923');
        const x = s.at(side * 5.4), y = s.z(0.25); circle(s, x, y, 0.5, '#e8ebe0'); circle(s, x, y, 0.36, '#2b4a6b'); circle(s, x, y, 0.16, '#e8b923');
      }
    });
    wing(group, tail, { pixels: 100, base: GREEN, y: 0.42, ribs: 8 }, (s) => blot(s, 6, 0.6, colors, 8));
    for (const side of [-1, 1]) {
      wing(group, [[0, 5.0, 2.0, 0.08], [2.15, 5.45, 1.25, 0.075], [2.4, 5.75, 0.8, 0.03]], { pixels: 110, base: GREEN, vertical: true, x: side * 2.78, y: -0.25, ribs: 3 }, (s) => { blot(s, 4, 0.5, colors, 8); s.shape([[1.75, 0], [2, 0], [2, s.height], [1.75, s.height]], '#e8b923'); });
      // The engines stand high behind the wing, on short arms.
      body(group, [[0.85, 0.56, 0.56], [1.0, 0.67, 0.67], [1.9, 0.72, 0.72], [3.1, 0.62, 0.62], [4.1, 0.45, 0.45]].map(([z, w, h]) => [z, w, h, 0]), { n: 2, around: 4.4, pixels: 95, base: GREEN, x: side * 1.32, y: 1.32, ease: 1 }, (s) => { blot(s, 6, 0.55, colors, 8); s.shape([[0, 0], [s.width, 0], [s.width, 0.14], [0, 0.14]], '#a9afb2'); for (const v of [0.14, 1.1, 2.3]) s.seam([[0, v], [s.width, v]]); });
      put(group, new THREE.CircleGeometry(0.555, 36).rotateY(Math.PI), black, side * 1.32, 1.32, 0.9);
      for (let i = 0; i < 14; i++) put(group, new THREE.BoxGeometry(0.09, 0.5, 0.03), steel, side * 1.32 + Math.sin(i * 0.4488) * 0.3, 1.32 + Math.cos(i * 0.4488) * 0.3, 0.87).rotation.set(0, 0.5, -i * 0.4488);
      put(group, new THREE.ConeGeometry(0.15, 0.32, 20).rotateX(-Math.PI / 2), steel, side * 1.32, 1.32, 0.78);
      put(group, lathe([[0.4, -0.2], [0.41, 0.25], [0.36, 0.5], [0.3, 0.5], [0.3, -0.2]]), standard(0x5d5550, 0.42, 1, { side: THREE.DoubleSide }), side * 1.32, 1.32, 4.1);
      put(group, new THREE.CircleGeometry(0.33, 28), black, side * 1.32, 1.32, 4.2);
      put(group, new THREE.BoxGeometry(0.7, 0.3, 1.7), paint, side * 0.8, 0.98, 2.4).rotation.z = side * 0.62;
      // Pods for the wheels, and all that hangs under the wings.
      body(group, [[-1.7, 0.03, 0.03, 0], [-1.3, 0.24, 0.24, 0], [-0.3, 0.3, 0.32, 0], [1.2, 0.26, 0.26, 0], [2.1, 0.04, 0.04, 0]], { n: 2.2, around: 1.9, pixels: 90, base: GREEN, x: side * 2.05, y: -0.42, ease: 1 }, (s) => blot(s, 3, 0.4, colors, 8));
      const pod = standard(0x5c664b, 0.5), dark = standard(0x2d322a, 0.6);
      put(group, new THREE.CylinderGeometry(0.24, 0.24, 1.7, 20).rotateX(Math.PI / 2), pod, side * 3.3, -0.72, 0.1); put(group, new THREE.CircleGeometry(0.22, 20).rotateY(Math.PI), dark, side * 3.3, -0.72, -0.76);
      for (let i = 0; i < 6; i++) put(group, new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10).rotateX(Math.PI / 2), steel, side * 3.3 + Math.sin(i * 1.0472) * 0.13, -0.72 + Math.cos(i * 1.0472) * 0.13, -0.78);
      put(group, new THREE.BoxGeometry(0.1, 0.26, 1.1), dark, side * 3.3, -0.4, 0.15);
      for (const x of [4.35, 5.15]) missile(group, side * x, -0.56, 0.2, '#e8b923', 1, 0.24);
      const lampAt = put(group, new THREE.SphereGeometry(0.07, 12, 8), standard(side < 0 ? 0xff2a1a : 0x25e060, 0.2, 0, { emissive: side < 0 ? 0xff2a1a : 0x25e060, emissiveIntensity: 1.5 }), side * 8.18, 0.07, 0.3); lampAt.scale.z = 1.8;
    }
    const seat = [0.5, 0.66, 1.3], frame = standard(DARK, 0.55); pilot(group, 1.18, -4.75, 0x9aa37e); glass(group, 0.72, -4.65, seat);
    for (const z of [-5.35, -4.0]) bow(group, 0.72, -4.65, z, seat, frame, 0.05);
    rod(group, [0, 0.9, 0.6], [0, 1.35, 0.85], 0.02, steel);
    return { gear: createGear(group, size, { hinge: -0.45, thick: 1.25, nose: { z: -4.6, r: 0.33, wide: 0.24 }, main: { x: 2.05, r: 0.47, wide: 0.32 }, doors: [[0.2, -0.8, -4.3, 1, 0.3]] }) };
  };

  // ---------- The phoenix: the prize for the enemy land. White and gold, with wings of fire ----------
  BUILD.phoenix = (group, createGear, size) => {
    const black = darkness(), { body: table, wings: [main, front] } = SHAPES.phoenix, WHITE = '#f3ead6', GOLD = '#e8a81c', RED = '#c9301c', FIRE = '#f0701c', NIGHT = '#2a1c1a';
    body(group, table, { n: 2.3, around: 5.6, pixels: 125, base: WHITE }, (s) => {
      const { width, top, y, shape } = s;
      shape([[0, 0], [width, 0], [width, y(-6.9)], [0, y(-6.9)]], GOLD); shape([[top - 0.4, y(-6.9)], [top + 0.4, y(-6.9)], [top + 0.5, y(-5.5)], [top - 0.5, y(-5.5)]], NIGHT);
      for (const side of [-1, 1]) { // feathers of fire run back along the sides
        [[1.0, RED, -5.2], [1.35, FIRE, -4.4], [1.7, GOLD, -3.6]].forEach(([d, color, z]) => shape([[top + side * d, y(z)], [top + side * (d + 0.3), y(z + 1.6)], [top + side * (d + 0.34), y(6.8)], [top + side * (d - 0.02), y(5.6)]], color));
        s.seam([[top + side * 0.6, y(-3.2)], [top + side * 0.6, y(6)]]);
      }
      bands(s, [-6.8, -5.6, -3, -1.2, 0.8, 2.8, 4.8]);
    });
    // Rows of feathers, from red at the tips to white at the body.
    wing(group, main, { pixels: 105, base: WHITE, y: -0.04, ribs: 10 }, (s) => {
      for (const side of [-1, 1]) {
        for (const [deep, color] of [[1, RED], [0.72, FIRE], [0.45, GOLD]]) for (let x = 1.5; x < 6.6; x += 0.62) { const [, b0] = s.edge(s.at(side * x)), [, b1] = s.edge(s.at(side * Math.min(6.7, x + 0.62))), long = (0.7 + x * 0.32) * deep; s.shape([[s.at(side * x), b0], [s.at(side * x), b0 - long * 0.55], [s.at(side * (x + 0.31)), (b0 + b1) / 2 - long], [s.at(side * (x + 0.62)), b1 - long * 0.55], [s.at(side * (x + 0.62)), b1]], color); }
        const x = s.at(side * 3.2), y = s.z(2.1); circle(s, x, y, 0.5, GOLD); circle(s, x, y, 0.36, WHITE); circle(s, x, y, 0.2, RED);
      }
    });
    wing(group, front, { pixels: 120, base: GOLD, y: 0.2, ribs: 4 }, (s) => { for (const side of [-1, 1]) s.shape([[s.at(side * 2), 0], [s.at(side * 2.8), 0], [s.at(side * 2.8), s.height], [s.at(side * 2), s.height]], RED); });
    for (const side of [-1, 1]) {
      wing(group, [[0, 3.4, 3.7, 0.05], [2.2, 5.6, 1.9, 0.04], [2.75, 6.6, 1.1, 0.02]], { pixels: 120, base: RED, vertical: true, x: side * 1.15, y: 0.25, tilt: -side * 0.32, ribs: 3 }, (s) => {
        s.shape([[1.5, 0], [1.72, 0], [1.72, s.height], [1.5, s.height]], GOLD); s.shape([[2.1, 0], [2.8, 0], [2.8, s.height], [2.1, s.height]], GOLD);
      });
      body(group, [[-2.6, 0.44, 0.48, -0.1], [-2.1, 0.52, 0.55, -0.08], [1, 0.62, 0.58, -0.04], [5, 0.64, 0.58, 0], [7, 0.56, 0.56, 0]], { n: 3.6, around: 3.1, pixels: 100, base: WHITE, x: side * 0.95, y: -0.25, ease: 1 }, (s) => { s.shape([[0, 0], [s.width, 0], [s.width, 0.2], [0, 0.2]], RED); s.shape([[0, 8.2], [s.width, 8.2], [s.width, s.height], [0, s.height]], GOLD); for (const v of [1.8, 3.6, 5.4, 7.2]) s.seam([[0, v], [s.width, v]]); });
      put(group, new THREE.PlaneGeometry(0.72, 0.8).rotateY(Math.PI), black, side * 0.95, -0.35, -2.62);
      nozzle(group, side * 0.95, -0.2, 7.0, 0.55);
      missile(group, side * 2.4, -0.5, 0.2, RED, 1.15, 0.3); missile(group, side * 3.9, -0.42, 1.6, GOLD, 1, 0.24);
    }
    const seat = [0.5, 0.74, 1.9], frame = standard(NIGHT, 0.4); pilot(group, 0.92, -4.5, 0xe8a81c); glass(group, 0.5, -4.35, seat); bow(group, 0.5, -4.35, -5.35, seat, frame, 0.035); bow(group, 0.5, -4.35, -3.4, seat, frame, 0.03);
    put(group, new THREE.CylinderGeometry(0.01, 0.03, 1.1, 10).rotateX(-Math.PI / 2), standard(0xe8a81c, 0.25, 0.9), 0, -0.1, -8.6);
    return { gear: createGear(group, size, { hinge: -0.3, thick: 1.2, nose: { z: -4.2, r: 0.29, wide: 0.21 }, main: { x: 1.9, r: 0.43, wide: 0.29 }, doors: [[0.2, -0.6, -3.9, 1.1, 0.32], [0.6, -0.75, size.mainAt, 1.0, 0.38]] }) };
  };

  // ---------- The desert falcon: the prize for the missile base. The colours of sand, and wings that point forward ----------
  BUILD.falcon = (group, createGear, size) => {
    const black = darkness(), { body: table, wings: [main, front, tail] } = SHAPES.falcon, SANDY = '#d8b27a', BROWN = '#7a4a26', CREAM = '#efdcb8', RUST = '#b4552a', NIGHT = '#241a14';
    const blot = (s, x, y, r, color, seed) => { const points = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, k = r * (0.75 + 0.3 * Math.sin(a * 3 + seed) + 0.16 * Math.sin(a * 5 + seed * 2)); points.push([x + Math.cos(a) * k * 0.7, y + Math.sin(a) * k * 1.5]); } s.shape(points, color); };
    body(group, table, { n: 2.3, around: 5.8, pixels: 125, base: SANDY }, (s) => {
      const { width, top, y, shape } = s; [[0.25, -4.6, 0.6], [0.7, -2.6, 0.7], [0.36, -0.4, 0.8], [0.62, 1.8, 0.8], [0.3, 4.2, 0.7], [0.75, 5.4, 0.6]].forEach(([u, z, r], i) => blot(s, width * u, y(z), r, i % 2 ? RUST : BROWN, i * 2.1));
      shape([[0, 0], [width, 0], [width, y(-7.3)], [0, y(-7.3)]], NIGHT); shape([[top - 0.42, y(-7.3)], [top + 0.42, y(-7.3)], [top + 0.52, y(-5.8)], [top - 0.52, y(-5.8)]], NIGHT);
      for (const side of [-1, 1]) { shape([[top + side * 1.0, y(-5.9)], [top + side * 1.5, y(-5.5)], [top + side * 1.35, y(-4.7)], [top + side * 1.0, y(-5.1)]], CREAM); s.seam([[top + side * 0.6, y(-3.4)], [top + side * 0.6, y(6)]]); }     // the eye of the bird
      bands(s, [-6.9, -5.4, -3, -1, 1, 3, 5]);
    });
    wing(group, main, { pixels: 105, base: SANDY, y: -0.03, ribs: 8 }, (s) => {
      for (const side of [-1, 1]) { [[2.2, 2.6, 0.8], [3.7, 0.6, 0.9], [5.3, -0.4, 0.6]].forEach(([x, z, r], i) => blot(s, s.at(side * x), s.z(z), r, i % 2 ? RUST : BROWN, i + side));
        for (let x = 5.2; x < 7; x += 0.45) { const [a, b] = s.edge(s.at(side * Math.min(x, 7))), [c, d] = s.edge(s.at(side * Math.min(x + 0.3, 7.05))); s.shape([[s.at(side * Math.min(x, 7)), a], [s.at(side * Math.min(x + 0.3, 7.05)), c], [s.at(side * Math.min(x + 0.3, 7.05)), d], [s.at(side * Math.min(x, 7)), b]], NIGHT); }      // dark feathers at the tips
        const x = s.at(side * 3.0), y = s.z(3.6); circle(s, x, y, 0.46, CREAM); circle(s, x, y, 0.32, RUST); circle(s, x, y, 0.15, CREAM); }
    });
    for (const [table2, y] of [[front, 0.22], [tail, -0.02]]) wing(group, table2, { pixels: 115, base: SANDY, y, ribs: 3 }, (s) => { for (const side of [-1, 1]) s.shape([[s.at(side * 2.3), 0], [s.at(side * 3.0), 0], [s.at(side * 3.0), s.height], [s.at(side * 2.3), s.height]], BROWN); });
    for (const side of [-1, 1]) {
      wing(group, [[0, 3.0, 3.8, 0.05], [2.3, 5.4, 2.0, 0.04], [2.9, 6.4, 1.1, 0.02]], { pixels: 120, base: SANDY, vertical: true, x: side * 1.2, y: 0.22, tilt: -side * 0.36, ribs: 3 }, (s) => { blot(s, 0.9, s.height * 0.5, 0.6, BROWN, side); s.shape([[2.2, 0], [3, 0], [3, s.height], [2.2, s.height]], RUST); });
      body(group, [[-2.8, 0.46, 0.5, -0.1], [-2.3, 0.54, 0.57, -0.08], [1, 0.64, 0.58, -0.04], [5, 0.64, 0.56, 0], [7, 0.56, 0.54, 0]], { n: 4, around: 3.1, pixels: 100, base: SANDY, x: side * 1.0, y: -0.27, ease: 1 }, (s) => { s.shape([[0, 0], [s.width, 0], [s.width, 0.2], [0, 0.2]], BROWN); s.shape([[0, 8.4], [s.width, 8.4], [s.width, s.height], [0, s.height]], NIGHT); for (const v of [1.8, 3.8, 5.8]) s.seam([[0, v], [s.width, v]]); });
      put(group, new THREE.PlaneGeometry(0.74, 0.82).rotateY(Math.PI), black, side * 1.0, -0.37, -2.82); nozzle(group, side * 1.0, -0.22, 7.0, 0.56);
      missile(group, side * 2.5, -0.5, 1.6, RUST, 1.15, 0.3); missile(group, side * 4.0, -0.42, 0.7, CREAM, 1, 0.24);
    }
    const seat = [0.5, 0.74, 1.85], frame = standard(NIGHT, 0.4); pilot(group, 0.92, -4.9, 0xb4552a); glass(group, 0.5, -4.75, seat); bow(group, 0.5, -4.75, -5.7, seat, frame, 0.035); bow(group, 0.5, -4.75, -3.85, seat, frame, 0.03);
    put(group, new THREE.CylinderGeometry(0.01, 0.03, 1.1, 10).rotateX(-Math.PI / 2), standard(0x3a2c22, 0.3, 0.8), 0, -0.12, -9);
    return { gear: createGear(group, size, { hinge: -0.3, thick: 1.2, nose: { z: -4.5, r: 0.29, wide: 0.21 }, main: { x: 1.95, r: 0.43, wide: 0.29 }, doors: [[0.2, -0.62, -4.2, 1.1, 0.32], [0.62, -0.77, size.mainAt, 1.0, 0.38]] }) };
  };

  // ---------- The heavy fighter: two engines, two seats, and wings that open and fold ----------
  BUILD.swing = (group, createGear, size) => {
    const black = darkness(), { body: table, wings: [, tail] } = SHAPES.swing, BLUE = '#7d8ea1', LIGHT = '#aab7c3', DARK = '#3a4756', RED = '#d63a2c';
    body(group, table, { n: 2.5, around: 5.2, pixels: 130, base: BLUE }, (s) => {
      const { width, top, y, shape } = s;
      shape([[0, 0], [width * 0.2, 0], [width * 0.2, y(8)], [0, y(8)]], LIGHT); shape([[width * 0.8, 0], [width, 0], [width, y(8)], [width * 0.8, y(8)]], LIGHT);    // bright below
      shape([[0, 0], [width, 0], [width, y(-7.7)], [0, y(-7.7)]], '#20272e');
      shape([[top - 0.42, y(-7.7)], [top + 0.42, y(-7.7)], [top + 0.5, y(-6.3)], [top - 0.5, y(-6.3)]], '#20272e');           // no glare in front of the pilot
      for (const side of [-1, 1]) shape([[top + side * 1.05, y(-7.6)], [top + side * 1.4, y(-7.6)], [top + side * 1.5, y(-3.6)], [top + side * 1.3, y(-3.6)]], RED);
      bands(s, [-7.7, -6.6, -3.4, -2.1, -0.6, 1, 2.6, 4.2, 5.8]);
      for (const side of [-1, 1]) s.seam([[top + side * 0.6, y(-3.4)], [top + side * 0.6, y(6.5)]]);
      for (let i = 0; i < 16; i++) s.scratch(between(0, width), y(between(-6, 5)), Math.PI / 2 + between(-0.3, 0.3), between(0.3, 1.1), 0.01);
    });
    // The part of the wing that never moves; the other one slides into it.
    const wall = [[0, -4.4, 9.8, 0.05], [1.5, -3.2, 8.2, 0.06], [2.75, -1.0, 5.6, 0.075], [3.0, -0.4, 4.6, 0.03]];
    wing(group, wall, { pixels: 100, base: BLUE, y: 0.09, ribs: 8 }, (s) => { for (const side of [-1, 1]) s.shape([[s.at(side * 1.5), s.z(-3.2)], [s.at(side * 2.75), s.z(-1.0)], [s.at(side * 2.75), s.z(-0.7)], [s.at(side * 1.5), s.z(-2.85)]], DARK); });
    const panel = [[-0.55, -1.15, 2.5, 0.05], [0.6, -1.15, 2.45, 0.055], [6.4, 0.55, 1.35, 0.05], [6.85, 0.85, 0.85, 0.03], [6.95, 1.1, 0.4, 0.01]], hinges = [];
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group(); hinge.position.set(side * PIVOT[0], 0.04, PIVOT[1]); group.add(hinge); hinges.push([hinge, side]);
      wing(hinge, panel, { pixels: 110, base: BLUE, oneSide: side, ribs: 9 }, (s) => {
        s.shape([[s.at(side * 5.95), 0], [s.at(side * 7), 0], [s.at(side * 7), s.height], [s.at(side * 5.95), s.height]], RED); s.shape([[s.at(side * 5.75), 0], [s.at(side * 5.85), 0], [s.at(side * 5.85), s.height], [s.at(side * 5.75), s.height]], '#f0f3f5');
        const x = s.at(side * 3.6), y = s.z(0.85); circle(s, x, y, 0.5, '#f0f3f5'); circle(s, x, y, 0.36, '#1c4f8f'); circle(s, x, y, 0.16, RED);
      });
      wing(group, tail, { pixels: 115, base: BLUE, y: -0.05, oneSide: side, ribs: 5 }, (s) => { s.shape([[s.at(side * 3.95), 0], [s.at(side * 4.5), 0], [s.at(side * 4.5), s.height], [s.at(side * 3.95), s.height]], DARK); });
      wing(group, [[0, 4.1, 3.5, 0.05], [2.4, 6.2, 1.9, 0.045], [2.7, 6.6, 1.3, 0.02]], { pixels: 125, base: RED, vertical: true, x: side * 1.42, y: 0.42, tilt: -side * 0.09, ribs: 3 }, (s) => {
        s.shape([[2.1, 0], [2.22, 0], [2.22, s.height], [2.1, s.height]], '#f0f3f5'); s.shape([[2.32, 0], [2.8, 0], [2.8, s.height], [2.32, s.height]], '#20272e');
        const points = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.17 : 0.42; points.push([1.25 - Math.cos(a) * r, s.z(6.75) + Math.sin(a) * r]); } s.shape(points, '#f0f3f5');
      });
      // Long boxes for the engines, with slanted mouths.
      body(group, [[-3.2, 0.52, 0.55, -0.1], [-2.8, 0.57, 0.6, -0.1], [0, 0.62, 0.6, -0.08], [4.5, 0.66, 0.6, -0.04], [7.4, 0.6, 0.58, 0]], { n: 4.2, around: 3.2, pixels: 105, base: BLUE, x: side * 1.42, y: -0.2, ease: 1 }, (s) => {
        s.shape([[0, 0], [s.width, 0], [s.width, 0.14], [0, 0.14]], RED); s.shape([[0, 0.14], [s.width * 0.24, 0.14], [s.width * 0.24, s.height], [0, s.height]], LIGHT); s.shape([[s.width * 0.76, 0.14], [s.width, 0.14], [s.width, s.height], [s.width * 0.76, s.height]], LIGHT);
        for (const v of [0.14, 1.6, 3.2, 4.8, 6.4, 8, 9.4]) s.seam([[0, v], [s.width, v]]); for (let i = 0; i < 35; i++) s.soot(between(0, s.width), between(9, 10.6), between(0.05, 0.22), between(0.4, 1.2), between(0.12, 0.35));
      });
      put(group, new THREE.PlaneGeometry(0.86, 0.94).rotateY(Math.PI), black, side * 1.42, -0.3, -3.22);
      nozzle(group, side * 1.42, -0.2, 7.45, 0.62);
      missile(group, side * 2.62, -0.62, -0.1, '#d63a2c', 1.25, 0.42); missile(group, side * 0.42, -0.72, 0.9, '#d63a2c', 1.3, 0.16);       // the four that are ready
      put(group, new THREE.CylinderGeometry(0.2, 0.2, 2.8, 18).rotateX(Math.PI / 2), standard(0xaab7c3, 0.4), side * 1.42, -1.1, 2.0); for (const [z, flip] of [[0.35, -1], [3.65, 1]]) put(group, new THREE.ConeGeometry(0.2, 0.55, 18).rotateX(flip * Math.PI / 2), standard(0xaab7c3, 0.4), side * 1.42, -1.1, z);
    }
    const seat = [0.54, 0.78, 2.35], frame = standard(DARK, 0.5); pilot(group, 1.02, -6.15); pilot(group, 1.1, -4.75, 0xd63a2c); glass(group, 0.5, -5.35, seat);
    for (const z of [-6.75, -5.45, -4.1]) bow(group, 0.5, -5.35, z, seat, frame, 0.035);
    put(group, new THREE.CylinderGeometry(0.012, 0.03, 1.1, 10).rotateX(-Math.PI / 2), standard(0xc9ced2, 0.3, 0.9), 0, -0.12, -9.6);
    const gear = createGear(group, size, { hinge: -0.3, thick: 1.35, nose: { z: -5.5, r: 0.31, wide: 0.24 }, main: { x: 2.15, r: 0.47, wide: 0.32 }, doors: [[0.22, -0.66, -5.2, 1.2, 0.34], [0.95, -0.8, size.mainAt, 1.1, 0.4]] });
    return { gear, act(v) { for (const [hinge, side] of hinges) hinge.rotation.y = -side * SWEEP * v; } };
  };

  // ---------- The stealth fighter: flat faces, sharp edges, missiles inside ----------
  BUILD.ghost = (group, createGear, size) => {
    const black = darkness(), { body: table, wings: [main, tail] } = SHAPES.ghost, GREY = '#42484f', EDGE = '#5a626b', DARK = '#30353b', skin = standard(0x30353b, 0.55, 0.2);
    const saw = (s, z, from, to, color) => { // panels end in a zigzag, so that radar does not come back
      const points = [], n = 7; for (let i = 0; i <= n * 2; i++) points.push([from + (to - from) * i / (n * 2), s.y(z) + (i % 2 ? 0.2 : 0)]); s.seam(points, false); if (color) s.shape([...points, [to, s.y(z) + 0.42], [from, s.y(z) + 0.42]], color);
    };
    body(group, table, { n: 1.32, around: 6.2, pixels: 105, base: GREY }, (s) => {
      const { width, top, y, shape } = s;
      shape([[0, 0], [width, 0], [width, y(-7.2)], [0, y(-7.2)]], DARK);
      for (const z of [-6.2, -2.2, 0.4, 2.9]) saw(s, z, 0, width);
      for (const side of [-1, 1]) { shape([[top + side * 1.35, y(-6.8)], [top + side * 1.6, y(-6.8)], [top + side * 1.7, y(6)], [top + side * 1.4, y(6)]], EDGE); shape([[top + side * 0.35, y(-2.4)], [top + side * 0.95, y(-2.0)], [top + side * 0.95, y(2.4)], [top + side * 0.35, y(2.8)]], '#3b4148'); }
      shape([[0, y(5.7)], [width, y(5.7)], [width, y(6.7)], [0, y(6.7)]], DARK);
    });
    const edges = (s) => { // brighter edges in front and behind, as on the big one
      const front = [], inner = [], back = [], innerBack = [];
      for (let i = 0; i <= 50; i++) { const u = 0.02 + (s.width - 0.04) * i / 50, [a, b] = s.edge(u), k = Math.min(0.32, (b - a) * 0.25); front.push([u, a]); inner.unshift([u, a + k]); back.push([u, b]); innerBack.unshift([u, b - k]); }
      s.shape([...front, ...inner], EDGE); s.shape([...back, ...innerBack], EDGE);
    };
    wing(group, main, { pixels: 100, base: GREY, y: -0.02, ribs: 1 }, (s) => {
      edges(s);
      for (const side of [-1, 1]) { const x = s.at(side * 3.7), y = s.z(2.2); circle(s, x, y, 0.4, '#565e67'); circle(s, x, y, 0.29, GREY); circle(s, x, y, 0.13, '#565e67'); }
      for (const side of [-1, 1]) for (const [a, b] of [[2.1, 3.7], [3.9, 5.5]]) { const p = (x, d) => { const [, q] = s.edge(s.at(side * x)); return [s.at(side * x), q - d]; }; s.shape([p(a, 0.95), p(b, 0.8), p(b, 0.36), p(a, 0.36)], '#4b525a'); }
    });
    for (const side of [-1, 1]) {
      wing(group, tail, { pixels: 115, base: GREY, y: -0.08, oneSide: side, ribs: 1 }, edges);
      wing(group, [[0, 3.6, 3.7, 0.045], [2.3, 5.5, 1.8, 0.04], [2.45, 5.8, 1.2, 0.02]], { pixels: 115, base: GREY, vertical: true, x: side * 1.35, y: 0.18, tilt: -side * 0.52, ribs: 1 }, edges);
      body(group, [[-3.5, 0.5, 0.4, -0.02], [-2.9, 0.62, 0.5, 0], [0.5, 0.66, 0.46, 0], [6.2, 0.62, 0.3, 0]], { n: 5, around: 2.9, pixels: 95, base: GREY, x: side * 1.2, y: -0.14, ease: 1 }, (s) => { s.shape([[0, 0], [s.width, 0], [s.width, 0.12], [0, 0.12]], EDGE); for (const v of [2.4, 5.2, 7.6]) s.seam([[0, v], [s.width, v]], false); });
      const mouth = put(group, new THREE.PlaneGeometry(0.88, 0.68).rotateY(Math.PI), black, side * 1.2, -0.16, -3.515); mouth.rotation.z = -side * 0.12;
      // Flat nozzles.
      const warm = standard(0x4d4641, 0.45, 0.9);
      for (const up of [-1, 1]) put(group, new THREE.BoxGeometry(1.12, 0.06, 1.15), warm, side * 0.86, -0.06 + up * 0.25, 6.75).rotation.x = up * 0.13;
      for (const x of [-0.56, 0.56]) put(group, new THREE.BoxGeometry(0.06, 0.5, 1.0), warm, side * 0.86 + x, -0.06, 6.65);
      put(group, new THREE.PlaneGeometry(1.06, 0.44), black, side * 0.86, -0.06, 6.5);
    }
    // The box below, where the missiles wait behind two doors.
    const FLOOR = -0.86, floor = (z, h) => [z, 0.74, h, 0];
    body(group, [floor(-2.9, 0.02), floor(-2.0, 0.24), floor(2.6, 0.24), floor(3.6, 0.02)], { n: 6, around: 2.3, pixels: 95, base: GREY, y: FLOOR + 0.25, ease: 1 }, (s) => { for (const z of [0.9, 5.5]) s.seam([[0, z], [s.width, z]], false); });
    const box = put(group, new THREE.PlaneGeometry(1.24, 4.2).rotateX(Math.PI / 2), black, 0, FLOOR - 0.004, 0.3), load = new THREE.Group(); group.add(load); box.visible = true;
    for (const side of [-1, 1]) missile(load, side * 0.3, 0, 0.3, '#fcc800', 1.05);
    const doors = [-1, 1].map((side) => {
      const door = new THREE.Group(); door.position.set(side * 0.66, FLOOR - 0.02, 0.3); group.add(door);
      put(door, new THREE.BoxGeometry(0.655, 0.03, 4.3), skin, -side * 0.33, 0, 0); put(door, new THREE.BoxGeometry(0.6, 0.01, 4.1), standard(0xc9a93a, 0.6), -side * 0.33, 0.022, 0);
      return [door, side];
    });
    const seat = [0.55, 0.6, 1.75]; pilot(group, 0.92, -4.6); glass(group, 0.48, -4.5, seat, 0xd9a93c); bow(group, 0.48, -4.5, -3.75, seat, skin, 0.035);
    const gear = createGear(group, size, { hinge: -0.4, thick: 1.25, nose: { z: -4.6, r: 0.29, wide: 0.22 }, main: { x: 1.85, r: 0.44, wide: 0.3 }, doors: [[0.2, -0.55, -4.3, 1.1, 0.32], [1.0, -0.56, size.mainAt, 1.1, 0.42]] });
    const act = (v) => { for (const [door, side] of doors) door.rotation.z = side * v * 1.75; load.position.y = FLOOR + 0.1 - 0.34 * Math.max(0, v - 0.4) / 0.6; load.visible = v > 0.02; };
    act(0);
    return { gear, act };
  };
};
