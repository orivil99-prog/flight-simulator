// Enemy drones: red delta wings that come from the east, cross the city and fly out to sea.
// These do not shoot (the hunters do, see threat.js). All of them are drawn together, as copies of one shape.
window.createDrones = function createDrones(scene, materials, workshop) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    fewest: 6, most: 10,             // how many are in the air
    group: [1, 4],                   // how many fly together
    every: 14,                       // seconds between new groups, while there is room
    speed: [200 / 3.6, 280 / 3.6],   // m/s
    height: [250, 700],              // metres; the tallest building is lower
    size: 3,                         // times the real size (2.5 m wide)
    seen: { from: 300, power: 0.72 }, // beyond this distance they shrink more slowly than in reality, so they can be found
    pixels: 2.2,                     // far away, never drawn narrower than this on the screen
    appear: 7500,                    // a new group starts this far from the player, metres
    leave: -4500, unseen: 5000,      // disappears west of this line, when the player is this far away
    lost: 13000,                     // also when it is this far from the player
    sway: { metres: 13, pace: 0.42, bank: 0.24, bob: 3 },
    propeller: 24,                   // radians per second
    touch: 6.5                       // closer than this to the plane = collision, metres
  };
  const HUNTERS = 14;               // room for the dark ones that chase the pilots (see threat.js). They move by themselves
  const WIDTH = 2.5;
  const { randFloat: between, randInt, clamp, degToRad } = THREE.MathUtils;

  // ---------- The shape, in real metres (the nose points to -Z) ----------
  const RED = '#b3201f', DARK = '#26282b';
  const { paintSkin, surfaceThrough, closeSeam, curve, wingSurface, between: any } = workshop;
  function join(parts) {
    const joined = new THREE.BufferGeometry(), index = [];
    let offset = 0;
    for (const part of parts) { for (const i of part.index.array) index.push(i + offset); offset += part.attributes.position.count; }
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]])
      joined.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((part) => Array.from(part.attributes[name].array)), size));
    return joined.setIndex(index);
  }

  const NOSE = -1.75, LENGTH = 3.3;
  const BODY = [[-1.75, 0.01], [-1.69, 0.085], [-1.5, 0.155], [-1.1, 0.21], [-0.2, 0.24], [0.8, 0.225], [1.3, 0.19], [1.55, 0.14]];
  const body = closeSeam(surfaceThrough(36, 24, (s, t) => {
    const z = NOSE + LENGTH * s ** 1.4, [r] = curve(BODY, z), a = t * Math.PI * 2;
    return [-Math.sin(a) * r, -Math.cos(a) * r, z, t, (z - NOSE) / LENGTH];
  }), 36, 24);
  const bodySkin = paintSkin(1.5, LENGTH, 300, ({ width, height, seam, scratch, soot, shape }) => {
    shape([[0, 0], [width, 0], [width, 0.2], [0, 0.2]], DARK);                       // nose cap
    for (const y of [0.2, 0.62, 1.5, 2.35, 2.85]) seam([[0, y], [width, y]]);
    for (const x of [0.38, 1.12]) seam([[x, 0.2], [x, 2.85]], false);
    for (let i = 0; i < 16; i++) soot(any(0, width), any(2.6, height), any(0.05, 0.14), any(0.2, 0.6), any(0.2, 0.45));
    for (let i = 0; i < 12; i++) scratch(any(0, width), any(0.3, 2.4), Math.PI / 2 + any(-0.3, 0.3), any(0.15, 0.5), any(0.006, 0.012));
  }, RED);

  // Flat parts share one picture; the empty corner in front of the left wing holds the fins.
  const BOX = [-1.35, 2.7, -1.4, 2.8], FIN = [-0.34, 2.7, 0.52, 2.8];
  const front = (x) => (x < 0.35 ? -1.35 + x / 0.35 * 0.65 : -0.7 + (x - 0.35) / 0.9 * 1.45), end = 1.25;
  const half = [[0, front(0), end - front(0), 0.05], [0.35, front(0.35), end - front(0.35), 0.06], [1.22, front(1.22), end - front(1.22), 0.09], [1.27, 0.86, 0.36, 0.01]];
  const wings = wingSurface([...half.slice(1).map(([x, ...rest]) => [-x, ...rest]).reverse(), ...half], BOX, false, 40, 20);
  const fins = [-1.25, 1.25].map((x) => wingSurface([[-0.3, 0.8, 0.42, 0.05], [0, 0.6, 0.66, 0.06], [0.42, 0.88, 0.34, 0.05]], FIN, true, 14, 12).translate(x, 0, 0));
  const wingSkin = paintSkin(BOX[1], BOX[3], 330, ({ width, seam, scratch, soot, shape }) => {
    for (const side of [0, 1]) {
      const m = (x) => (side ? width - x : x), at = (x) => m(1.35 - x);
      seam([[at(0.35), 0.75], [at(0.35), 2.6]]);
      seam([[at(0.82), 1.5], [at(0.82), 2.6]]);
      seam([[at(0.25), 2.32], [at(1.2), 2.32]], false);                               // control surface
      shape([[at(0.98), 1.4], [at(1.1), 1.4], [at(1.1), 2.7], [at(0.98), 2.7]], 'rgba(38,40,43,0.85)');
      for (let i = 0; i < 8; i++) scratch(at(any(0.3, 1.1)), any(1.6, 2.2), Math.PI / 2 + any(-0.4, 0.4), any(0.2, 0.5), any(0.006, 0.013));
    }
    for (let i = 0; i < 10; i++) soot(width / 2 + any(-0.3, 0.3), any(2.2, 2.65), 0.1, 0.35, any(0.15, 0.35));
  }, RED);

  const engine = join([
    new THREE.CylinderGeometry(0.13, 0.15, 0.16, 16).rotateX(Math.PI / 2).translate(0, 0, 1.6),
    new THREE.CylinderGeometry(0.055, 0.055, 0.46, 10).rotateZ(Math.PI / 2).translate(0, 0, 1.6),   // two cylinders
    new THREE.CylinderGeometry(0.03, 0.06, 0.16, 12).rotateX(Math.PI / 2).translate(0, 0, 1.76)
  ]);
  const blade = (side) => new THREE.BoxGeometry(0.4, 0.065, 0.012).rotateX(0.45 * side).translate(0.22 * side, 0, 0);
  const propeller = join([blade(1), blade(-1)]), PROPELLER_AT = 1.8;

  // ---------- Copies of the shape ----------
  // The haze and the shadows of the clouds are the same as on the buildings.
  const real = (material, name) => materials.extend(material, name, {
    vertex: '', color: '', rough: '',
    // Far away the paint shines a little, or the small red spot would look gray.
    finish: name === 'drone' ? 'outgoingLight += vec3(1.0, 0.012, 0.01) * smoothstep(250.0, 1200.0, length(vViewPosition));' : ''
  });
  const dark = real(new THREE.MeshStandardMaterial({ color: 0x25272a, roughness: 0.6, metalness: 0.4 }), 'drone-dark');
  const disc = real(new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.7, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), 'drone-disc');
  const copies = (geometry, material) => {
    const mesh = new THREE.InstancedMesh(geometry, material, SETTINGS.most + HUNTERS);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };
  const still = [copies(body, real(bodySkin, 'drone')), copies(join([wings, ...fins]), real(wingSkin, 'drone')), copies(engine, dark)];
  const blades = copies(propeller, dark), blurred = copies(new THREE.CircleGeometry(0.42, 28), disc);

  // ---------- Flight ----------
  let list = [], wait = 0, clock = 0;
  const simple = () => list.reduce((sum, drone) => sum + (drone.hunter ? 0 : 1), 0);
  const PLAIN = new THREE.Color(1, 1, 1), DARK_RED = new THREE.Color(0.42, 0.3, 0.34);
  function addGroup(x, z, height, count) {
    const speed = between(...SETTINGS.speed), course = Math.PI / 2 + degToRad(between(-9, 9)); // west, more or less
    height = clamp(height, SETTINGS.height[0] + 25, SETTINGS.height[1] - 25);
    for (let i = 0; i < count; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;                                       // a loose arrow
      const way = new THREE.Vector3(x + row * between(35, 60), height + (i ? between(-18, 18) : 0), z + side * row * between(35, 60));
      list.push({ way, speed, course, fresh: true, phase: between(0, 6.3), pace: between(0.85, 1.15), shown: 0, position: way.clone(), before: way.clone(), turn: new THREE.Quaternion(), velocity: new THREE.Vector3() });
    }
  }
  const room = () => Math.min(SETTINGS.most - simple(), randInt(...SETTINGS.group));
  function arrive(player) {
    const z = clamp(player.z, -6000, 6000) + between(-3500, 3500);
    addGroup(Math.max(9000, player.x + SETTINGS.appear), z, between(...SETTINGS.height), room());
  }
  // A new flight: some drones are already over the city, the first group not far ahead.
  // ahead: -1 = the plane looks north, 1 = south.
  function reset(player, ahead = -1, far = 2900) {
    list = []; wait = SETTINGS.every; if (held) return;
    addGroup(player.x + 3100, player.z + ahead * far, 390, 3);
    while (list.length < SETTINGS.fewest + 1)
      addGroup(player.x + between(4200, 9500), player.z - ahead * between(-4500, 3500), between(...SETTINGS.height), room());
    for (const drone of list) drone.shown = 1;
  }

  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), matrix = new THREE.Matrix4(), size = new THREE.Vector3(), spot = new THREE.Vector3();
  const spin = new THREE.Quaternion(), BACK = new THREE.Vector3(0, 0, 1), NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);
  function update(dt, player) {
    clock += dt;
    list = list.filter((drone) => !drone.leaving || drone.shown > 0 || drone.hunter);
    if (held) for (const drone of list) if (!drone.hunter) { drone.leaving = true; drone.shown -= dt / 2; }
    if (!held && (wait -= dt) <= 0) {
      if (simple() < SETTINGS.most) arrive(player);
      wait = SETTINGS.every;
    }
    while (!held && simple() < SETTINGS.fewest) arrive(player);
    const { metres, pace, bank, bob } = SETTINGS.sway;
    for (const drone of list) {
      if (drone.hunter) continue;
      const { way, course, speed } = drone, sin = Math.sin(course), cos = Math.cos(course);
      way.x -= sin * speed * dt; way.z -= cos * speed * dt;
      if (way.y < 500 && way.x > -300) for (const t of window.sim?.city.skyline.list || []) if (way.y < t.top + 35 && Math.hypot(t.x - way.x, t.z - way.z) < 260) { way.y += 65 * dt; break; }   // over the tall towers
      const w = pace * drone.pace, t = clock * w + drone.phase, aside = metres * Math.sin(t);
      drone.before.copy(drone.position);
      drone.position.set(way.x - cos * aside, way.y + bob * Math.sin(t * 0.73 + 1), way.z + sin * aside);
      if (drone.fresh) { drone.before.copy(drone.position); drone.fresh = false; }
      drone.turn.setFromEuler(euler.set(bob * 0.73 * w * Math.cos(t * 0.73 + 1) / speed, course + metres * w * Math.cos(t) / speed, -bank * Math.sin(t)));
      if (dt > 0 && !drone.fresh) drone.velocity.subVectors(drone.position, drone.before).divideScalar(dt);
      const far = drone.position.distanceTo(player);
      drone.leaving = drone.leaving || (way.x < SETTINGS.leave && far > SETTINGS.unseen) || far > SETTINGS.lost;
      drone.shown = clamp(drone.shown + (drone.leaving ? -dt : dt) / 4, 0, 1);
    }
  }
  // Placed after the camera, because the smallest size depends on the view.
  function draw(camera, screenHeight) {
    const pixel = 2 * Math.tan(degToRad(camera.fov / 2)) / screenHeight;               // size of a pixel, 1 metre away
    list.length = Math.min(list.length, SETTINGS.most + HUNTERS);
    list.forEach((drone, i) => {
      const far = drone.position.distanceTo(camera.position);
      const scale = drone.shown * Math.max(SETTINGS.size * Math.max(1, far / SETTINGS.seen.from) ** SETTINGS.seen.power, SETTINGS.pixels * pixel * far / WIDTH);
      size.setScalar(scale);
      matrix.compose(drone.position, drone.turn, size);
      for (const mesh of still) { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, drone.color || (drone.hunter ? DARK_RED : PLAIN)); }
      spot.set(0, 0, PROPELLER_AT * scale).applyQuaternion(drone.turn).add(drone.position);
      spin.setFromAxisAngle(BACK, clock * SETTINGS.propeller + drone.phase).premultiply(drone.turn);
      matrix.compose(spot, spin, size);
      blades.setMatrixAt(i, matrix);
      blurred.setMatrixAt(i, far < 700 ? matrix : NOTHING);
    });
    for (const mesh of [...still, blades, blurred]) { mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
  }

  // Did something (my plane, a missile), on its way from one point to the next, touch a drone? That drone is gone.
  const from = new THREE.Vector3(), step = new THREE.Vector3();
  function near(before, now, distance) {
    return list.find((drone) => {
      from.subVectors(before, drone.before); step.subVectors(now, drone.position).sub(from);
      from.y *= 1.6; step.y *= 1.6;                                                      // wide and flat
      const t = clamp(-from.dot(step) / Math.max(step.lengthSq(), 1e-9), 0, 1);
      return from.addScaledVector(step, t).length() < Math.max(distance, distance > 5 && drone.touch || 0);   // hunters are easier to hit
    });
  }
  const remove = (drone) => { list.splice(list.indexOf(drone), 1); };
  function touched(before, now, distance = SETTINGS.touch) {
    const drone = near(before, now, distance);
    if (drone && drone.lives > 1) { if (clock > (drone.rest || 0)) { drone.lives--; drone.rest = clock + 1.5; drone.dodged = true; } return null; }   // somebody who is wanted (see missions.js)
    if (drone) remove(drone);
    return drone || null;
  }

  // With friends nobody flies by himself here (see raid.js): only the propellers turn.
  const tick = (dt) => { clock += dt; };
  let held = false;                                                  // a boss is here (see bosses.js)
  return { hold(on) { held = on; }, get held() { return held; }, SETTINGS, tick, reset, update, draw, touched, near, remove, addGroup, get list() { return list; } };
};
