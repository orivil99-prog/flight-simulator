// The airport beside the sea, in the north of the city, where Sde Dov stood. One runway that points
// exactly north and south, so its numbers are 36 (landing to the north) and 18 (landing to the south).
// The empty place for it is kept free in city.js.
window.createAirport = function createAirport(scene, materials, city) {
  'use strict';
  const { Paint, COLOR, SURFACE, add, copies, combine, addSolid, unitBox, painted, plain, randomFrom } = city.build;
  const { x: X, z0: NORTH, z1: SOUTH, half: HALF, field } = city.airport;

  // ---------- All settings ----------
  const SETTINGS = {
    taxiway: { x: 432, half: 9 },
    apron: [441, 520, -5760, -5440],        // x from, x to, z from, z to
    ways: [-6440, -5600, -4720],            // where the taxiway meets the runway (z)
    slope: [2.3, 2.75, 3.25, 3.8],          // approach lights: each turns from red to white at this angle, degrees
    lightsAt: 300,                          // metres from the start of the runway
    pixels: 5                               // the approach lights are never smaller than this on the screen
  };
  const { taxiway: TAXI, apron: APRON, ways: WAYS } = SETTINGS;

  // ---------- Flat areas ----------
  const ROAD = 0x66686b, WAY = 0x77797c, RUBBER = [0x55575a, 0x4c4e51, 0x424447];
  for (const hex of [ROAD, WAY, ...RUBBER]) SURFACE.set(hex, 'asphalt');
  const paint = new Paint(), random = randomFrom(2024);
  const rect = (x0, x1, z0, z1, hex, step = 60) => paint.grid(Math.ceil((x1 - x0) / step), Math.ceil((z1 - z0) / step), (s, t) => [x0 + (x1 - x0) * s, z0 + (z1 - z0) * t], hex);
  rect(...field, COLOR.grass);
  rect(TAXI.x - TAXI.half, TAXI.x + TAXI.half, WAYS[0] - 9, WAYS[2] + 9, WAY);
  for (const z of WAYS) rect(X, TAXI.x, z - 11, z + 11, WAY);
  rect(...APRON, WAY);
  rect(TAXI.x, APRON[0] + 1, APRON[2], APRON[3], WAY);
  rect(X - HALF - 3, X + HALF + 3, NORTH, SOUTH, WAY);                                   // shoulders
  rect(X - HALF, X + HALF, NORTH, SOUTH, ROAD);
  // Rubber of many landings, thickest where the wheels touch first.
  for (const end of [0, 1]) for (let i = 0; i < 90; i++) {
    const from = 160 + 420 * random() * random() + 60 * random(), long = 25 + 90 * random(), side = random() < 0.5 ? -1 : 1;
    const x = X + side * (1.2 + 3.6 * random()) + (random() - 0.5) * 2, w = 0.25 + 0.35 * random(), a = end ? SOUTH - from - long : NORTH + from;
    rect(x - w, x + w, a, a + long, RUBBER[Math.floor(random() * 3)]);
  }
  // Markings. "ahead" is the landing direction: -1 to the north, 1 to the south.
  const mark = (ahead, right0, right1, from, to) => {        // from the start of the runway, as the pilot sees it
    const start = ahead < 0 ? SOUTH : NORTH, xs = [X - ahead * right0, X - ahead * right1].sort((a, b) => a - b), zs = [start + ahead * from, start + ahead * to].sort((a, b) => a - b);
    rect(...xs, ...zs, COLOR.line);
  };
  const DIGITS = { // strokes on a 6 x 14 m field: right from, right to, up from, up to
    1: [[2.2, 3.8, 0, 14], [1, 2.2, 10.4, 12]], 3: [[0, 6, 0, 1.8], [0, 6, 12.2, 14], [1.6, 6, 6.1, 7.9], [4.4, 6, 0, 14]],
    6: [[0, 6, 0, 1.8], [0, 6, 12.2, 14], [0, 6, 6.1, 7.9], [0, 1.6, 0, 14], [4.4, 6, 0, 7.9]],
    8: [[0, 6, 0, 1.8], [0, 6, 12.2, 14], [0, 6, 6.1, 7.9], [0, 1.6, 0, 14], [4.4, 6, 0, 14]]
  };
  for (const [ahead, number] of [[-1, '36'], [1, '18']]) {
    for (let i = 0; i < 6; i++) for (const side of [-1, 1]) mark(ahead, side * (2.6 + i * 3.2), side * (4.4 + i * 3.2), 8, 42);    // threshold
    [...number].forEach((digit, i) => { for (const [a, b, c, d] of DIGITS[digit]) mark(ahead, a - 7.2 + i * 8.4, b - 7.2 + i * 8.4, 54 + c, 54 + d); });
    for (const side of [-1, 1]) mark(ahead, side * 5.5, side * 11.5, 300, 350);                                                      // aiming point
    for (const [at, count] of [[150, 3], [450, 2], [600, 1]]) for (let i = 0; i < count; i++) for (const side of [-1, 1]) mark(ahead, side * (6 + i * 2.6), side * (7.8 + i * 2.6), at, at + 23);
  }
  for (let z = NORTH + 90; z < SOUTH - 100; z += 50) rect(X - 0.45, X + 0.45, z, z + 30, COLOR.line);
  for (const side of [-1, 1]) rect(...[X + side * (HALF - 1.4), X + side * (HALF - 0.6)].sort((a, b) => a - b), NORTH + 4, SOUTH - 4, COLOR.line);
  rect(TAXI.x - 0.15, TAXI.x + 0.15, WAYS[0], WAYS[2], COLOR.yellowLine);
  for (const z of WAYS) rect(X + HALF, TAXI.x, z - 0.15, z + 0.15, COLOR.yellowLine);
  for (let z = APRON[2] + 40; z < APRON[3] - 20; z += 60) { rect(TAXI.x, APRON[1] - 22, z - 0.15, z + 0.15, COLOR.yellowLine); rect(APRON[1] - 22.4, APRON[1] - 22, z - 6, z + 6, COLOR.yellowLine); }
  add(paint.mesh(-13));

  // ---------- Control tower, fuel tanks, hangars, wind sock ----------
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
  const pipe = (r0, r1, h, x, y, z, sides = 24) => new THREE.CylinderGeometry(r0, r1, h, sides).translate(x, y + h / 2, z);
  const shapes = [], T = [500, -5400];
  shapes.push(
    [box(20, 7, 14, T[0], 0, T[1]), 0xe8e4da], [box(20.1, 1.6, 14.1, T[0], 3.2, T[1]), 0x2b3a44, 0.1, 0.6],
    [pipe(2.7, 3.4, 23, T[0], 7, T[1]), 0xf0ede6], [pipe(6.2, 3.2, 2.4, T[0], 28.5, T[1], 8), 0xdcd8ce],
    [pipe(6.8, 5.7, 3.6, T[0], 30.9, T[1], 8), 0x24343f, 0.06, 0.7], [pipe(7.3, 7.3, 0.7, T[0], 34.5, T[1], 8), 0xf0ede6],
    [pipe(0.1, 0.14, 7, T[0], 35.2, T[1], 6), 0xd0463a], [pipe(1.2, 1.2, 0.5, T[0] + 3, 35.2, T[1], 12), 0xffffff, 0.3]);
  addSolid({ x: T[0], z: T[1], angle: 0, w: 20, d: 14, h: 7 });
  addSolid({ x: T[0], z: T[1], angle: 0, w: 13, d: 13, h: 36, shape: 'round' });
  for (const [x, z] of [[493, -5795], [512, -5795], [493, -5815], [512, -5815]]) {
    shapes.push([pipe(7.5, 7.5, 9, x, 0, z), 0xf4f4f0, 0.35, 0.1], [pipe(0.6, 7.6, 1.2, x, 9, z), 0xe6e6e0, 0.4, 0.1], [pipe(7.56, 7.56, 0.9, x, 5.5, z), 0xe0a800, 0.4]);
    addSolid({ x, z, angle: 0, w: 15, d: 15, h: 10, shape: 'round' });
  }
  for (const z of [-5715, -5665, -5615]) {
    const roof = new THREE.CylinderGeometry(20, 20, 20, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.32, 1).translate(533, 7, z);
    shapes.push([box(20, 7, 40, 533, 0, z), 0xd9d5ca], [roof, 0x9aa4aa, 0.45, 0.4], [box(0.3, 6.2, 30, 522.9, 0, z), 0x56707f, 0.5, 0.3]);
    addSolid({ x: 533, z, angle: 0, w: 20, d: 40, h: 13 });
  }
  shapes.push([pipe(0.09, 0.12, 7, X - 60, 0, -5000, 6), 0xf2f2f2], [new THREE.CylinderGeometry(0.25, 0.7, 4.5, 12, 1, true).rotateZ(Math.PI / 2 - 0.15).translate(X - 57.6, 6.7, -5000), 0xff7a1e]);
  shapes.push([box(3, 2.4, 8.5, 478, 0.6, -5460), 0xf2c200, 0.4], [box(2.6, 2.2, 2, 478, 0.5, -5454), 0xe9e9e6, 0.35]); // fuel truck
  addSolid({ x: 478, z: -5458, angle: 0, w: 3, d: 12, h: 3 });
  const buildings = add(new THREE.Mesh(combine(shapes), painted));
  buildings.geometry.computeBoundingSphere();
  buildings.userData.shadow = 2900;

  // ---------- Lights ----------
  const shine = (name) => materials.extend(new THREE.MeshStandardMaterial({ roughness: 1 }), name, { vertex: '', color: '', rough: '', finish: 'outgoingLight = diffuseColor.rgb * 2.6;' });
  const lamp = new THREE.OctahedronGeometry(0.32, 1), lamps = [];
  for (let z = NORTH; z <= SOUTH; z += 60) for (const side of [-1, 1]) lamps.push([X + side * (HALF + 1.5), 0.45, z, 0, 1, 1, 1, 0xfff2cc]);
  for (let i = -6; i <= 6; i++) for (const [z, hex] of [[NORTH - 2, 0x30ff70], [SOUTH + 2, 0x30ff70]]) lamps.push([X + i * 3.6, 0.45, z, 0, 1, 1, 1, hex]);
  for (let z = WAYS[0]; z <= WAYS[2]; z += 60) for (const side of [-1, 1]) lamps.push([TAXI.x + side * (TAXI.half + 1), 0.35, z, 0, 0.7, 0.7, 0.7, 0x3c78ff]);
  add(copies(lamp, shine('lamps'), lamps));

  // Red and white: 4 white = too high, 2 and 2 = right, 4 red = too low.
  const guides = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 2), shine('lamps'), 8);
  guides.frustumCulled = false;
  const WHITE = new THREE.Color(0xffffff), RED = new THREE.Color(0xff1408), matrix = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) guides.setColorAt(i, WHITE);
  scene.add(guides);
  function update(camera, screenHeight, pilot) {
    const pixel = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / screenHeight;
    [[-1, SOUTH], [1, NORTH]].forEach(([ahead, start], e) => {
      const z = start + ahead * SETTINGS.lightsAt, x = X + ahead * (HALF + 14);           // on the left of the landing pilot
      const away = (pilot.z - z) * -ahead, angle = THREE.MathUtils.radToDeg(Math.atan2(pilot.y - 1.5, Math.hypot(pilot.x - x, pilot.z - z)));
      const far = Math.hypot(camera.position.x - x, camera.position.y, camera.position.z - z), size = Math.max(0.9, pixel * SETTINGS.pixels / 2 * far);
      SETTINGS.slope.forEach((limit, i) => {
        // The light nearest to the runway turns white last.
        matrix.makeScale(size, size, size).setPosition(x + ahead * (3 - i) * Math.max(9, size * 3.4), size + 0.5, z);
        guides.setMatrixAt(e * 4 + i, away > 0 && far < 5500 ? matrix : matrix.makeScale(0, 0, 0));
        guides.setColorAt(e * 4 + i, angle > SETTINGS.slope[3 - i] ? WHITE : RED);
      });
    });
    guides.instanceMatrix.needsUpdate = true; guides.instanceColor.needsUpdate = true;
  }

  // ---------- What is under the wheels? ----------
  const inside = (x, z, [x0, x1, z0, z1], more = 0) => x > x0 - more && x < x1 + more && z > z0 - more && z < z1 + more;
  const RUNWAY = [X - HALF - 3, X + HALF + 3, NORTH, SOUTH];
  const PAVED = [[TAXI.x - TAXI.half, TAXI.x + TAXI.half, WAYS[0] - 9, WAYS[2] + 9], [TAXI.x, APRON[1], APRON[2], APRON[3]], ...WAYS.map((z) => [X, TAXI.x, z - 11, z + 11])];
  function under(x, z) {
    if (city.land) return '';                                     // far away, in the enemy land
    if (inside(x, z, RUNWAY)) return 'runway';
    if (PAVED.some((area) => inside(x, z, area, 1))) return 'paved';
    return inside(x, z, field) ? 'grass' : '';
  }

  return { SETTINGS, update, under, get closed() { return !!city.land; }, guides, x: X, z: (NORTH + SOUTH) / 2, north: NORTH, south: SOUTH };
};
