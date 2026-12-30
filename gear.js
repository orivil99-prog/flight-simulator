// The landing gear: a nose wheel that folds backwards and two main wheels that fold into the body.
// createGear must run before the plane gets its layers and cloud shadows (see game.js).
// layout: where the legs and the doors are; the yellow jet uses the plain one.
window.createGear = function createGear(plane, SETTINGS, layout) {
  'use strict';
  const SIZE = { ...SETTINGS };                                    // every plane keeps its own size
  const { hinge: HINGE, thick: K, nose: N, main: M, doors: DOORS } = layout || {
    hinge: -0.2, thick: 1, nose: { z: -3.25, r: 0.26, wide: 0.17 }, main: { x: 1.35, r: 0.36, wide: 0.24 },
    doors: [[0.17, -0.5, -2.95, 0.95, 0.28], [0.34, -0.63, SIZE.mainAt, 0.85, 0.36]]
  };
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.35, metalness: 0.7 });
  const shiny = new THREE.MeshStandardMaterial({ color: 0xf2f4f5, roughness: 0.12, metalness: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.9 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xdfe2e2, roughness: 0.4, metalness: 0.1 });
  const inside = new THREE.MeshStandardMaterial({ color: 0xfcc800, roughness: 0.5 });
  const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); parent.add(mesh);
    return mesh;
  };
  const rod = (radius, long) => new THREE.CylinderGeometry(radius, radius, long, 14);

  // One leg, hanging down from its hinge. The lower half slides into the upper one on the ground.
  function leg(x, z, radius, wide, side) {
    const hinge = new THREE.Group(), slide = new THREE.Group(), wheel = new THREE.Group();
    hinge.position.set(x, HINGE, z); plane.add(hinge); hinge.add(slide);
    const long = SIZE.rest + HINGE - radius;                      // from the hinge to the middle of the wheel
    put(hinge, rod(0.075 * K, long * 0.55), metal, 0, -long * 0.275);
    put(slide, rod(0.05 * K, long * 0.6), shiny, 0, -long * 0.68);
    const brace = put(hinge, rod(0.035 * K, long * 0.62), metal, side ? -side * 0.17 : 0, -long * 0.27, side ? 0 : 0.17);
    if (side) brace.rotation.z = -side * 0.5; else brace.rotation.x = -0.5;
    if (side) put(slide, rod(0.045 * K, 0.2 * K), metal, side * 0.08 * K, -long).rotation.z = Math.PI / 2;
    else for (const s of [-1, 1]) put(slide, new THREE.BoxGeometry(0.03, 0.34 * K, 0.07 * K), metal, s * (wide / 2 + 0.03), -long + 0.15 * K);
    if (!side) put(slide, new THREE.BoxGeometry(wide + 0.1, 0.05 * K, 0.09 * K), metal, 0, -long + 0.32 * K);
    wheel.position.set(side * (layout ? 0.07 * K + wide / 2 : 0.14), -long, 0); slide.add(wheel);
    const round = wide * 0.3, half = wide / 2;
    const tyre = [[radius * 0.55, -half], [radius - round, -half], [radius - round * 0.3, -half + round * 0.3], [radius, -half + round], [radius, half - round], [radius - round * 0.3, half - round * 0.3], [radius - round, half], [radius * 0.55, half]];
    put(wheel, new THREE.LatheGeometry(tyre.map((p) => new THREE.Vector2(...p)), 30).rotateZ(Math.PI / 2), rubber);
    put(wheel, new THREE.CylinderGeometry(radius * 0.57, radius * 0.57, wide * 0.86, 24).rotateZ(Math.PI / 2), metal);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; put(wheel, new THREE.CylinderGeometry(radius * 0.11, radius * 0.11, wide * 0.9, 10).rotateZ(Math.PI / 2), rubber, 0, Math.sin(a) * radius * 0.34, Math.cos(a) * radius * 0.34); }
    if (side) { // this door is fixed to the leg and closes the wing below it
      put(hinge, new THREE.BoxGeometry(0.025, long * 0.62, 0.42 * K), paint, side * 0.1 * K, -long * 0.33);
      put(hinge, new THREE.BoxGeometry(0.01, long * 0.58, 0.38 * K), inside, side * (0.1 * K - 0.017), -long * 0.33);
    }
    return { hinge, slide, wheel, radius };
  }
  const nose = leg(0, N.z, N.r, N.wide, 0), main = [-1, 1].map((side) => leg(side * M.x, SIZE.mainAt, M.r, M.wide, side));
  // Doors under the body: [hinge x, y, z, length, width]
  const doors = DOORS.flatMap(([x, y, z, long, wide]) => [-1, 1].map((side) => {
    const door = new THREE.Group();
    door.position.set(side * x, y, z); plane.add(door);
    put(door, new THREE.BoxGeometry(0.02, wide, long), paint, 0, -wide / 2);
    put(door, new THREE.BoxGeometry(0.008, wide - 0.05, long - 0.06), inside, -side * 0.013, -wide / 2);
    return { door, side };
  }));
  const parts = [nose.hinge, ...main.map((m) => m.hinge), ...doors.map((d) => d.door)];

  // out: 0 = folded, 1 = down. squash: metres that the legs are pressed in. way: metres rolled in this frame.
  const { smoothstep } = THREE.MathUtils;
  function pose(out, squash, way, steer) {
    for (const part of parts) part.visible = out > 0;
    if (!out) return;
    const open = smoothstep(out, 0, 0.3), swing = 1 - smoothstep(out, 0.15, 1);
    nose.hinge.rotation.x = -swing * Math.PI / 2;
    nose.slide.rotation.y = steer;
    main.forEach((m, i) => { m.hinge.rotation.z = (i ? -1 : 1) * swing * Math.PI / 2; });
    for (const { door, side } of doors) door.rotation.z = -side * (1 - open) * Math.PI / 2 + side * open * 0.12;
    for (const m of [nose, ...main]) { m.slide.position.y = squash; m.wheel.rotation.x -= way / m.radius; }
  }
  pose(0, 0, 0, 0);
  return { pose };
};
