// How "the reds" look and sound: their boats, the people, the white trails, the smoke and the words on the screen.
// What they do is decided in reds.js. All the boats of one kind, and all the people, are drawn together as copies.
window.createRedsView = function createRedsView(parts) {
  'use strict';
  const { scene, materials, city, water, reds, explosion, sound, money, landing, sun, others = () => [] } = parts;   // others: more things with a sign (the drones of a wave, see raid.js)
  const { clamp, damp, degToRad, smoothstep } = THREE.MathUtils;

  // ---------- All settings ----------
  const SETTINGS = {
    person: 1.35,                                    // times the real size, so they can be seen from a plane
    pixels: { person: 9, raft: 26, boat: 34, ship: 50 }, // never drawn smaller than this on the screen (people: height)
    largest: { person: 2.4, raft: 3, boat: 3, ship: 1.6 }, // but not more than this many times larger
    simple: 260,                                     // from this distance people get a simpler shape, metres
    shadow: 500,
    smoke: 0.14,                                     // seconds between puffs of smoke of a burning boat
    engine: { raft: 0.5, boat: 0.9, ship: 1.4 }, half: 130, // loudness of the engines, and metres until half as loud
    sum: 0.7                                         // hits within this many seconds are written together
  };
  const TEXT = {
    where: { north: tr`בצפון`, middle: tr`במרכז`, south: tr`בדרום` },
    wave: (n, where, ship) => tr`גל ${n}: האדומים באים מהים, ${where}${ship ? tr`. הפעם עם אונייה!` : ''}`,
    landed: tr`סירה הגיעה לחוף! עוצרים את האדומים עם המקלע (Q)`,
    ship: tr`האונייה תשלח סירות עד שתטבע. צריך כמה טילים (F)`,
    through: tr`אדום נכנס לעיר!`,
    stopped: tr`הגל נעצר! אף אחד לא נכנס לעיר`, over: (n) => tr`הגל נגמר. נכנסו לעיר: ${n}`,
    bonus: tr`בונוס על גל שלם`, one: tr`אדום נעצר`, many: (n) => tr`${n} אדומים נעצרו`,
    kinds: { raft: tr`סירה מהירה`, boat: tr`סירה גדולה`, ship: tr`אונייה` },
    short: { raft: tr`סירה`, boat: tr`סירה גדולה`, ship: tr`אונייה` }, group: (n) => (n > 1 ? tr`${n} פולשים` : tr`פולש`),
    soon: ({ wave, wait }) => tr`גל ${wave + 1} מהים בעוד <b>${Math.floor(Math.ceil(wait) / 60)}:${String(Math.ceil(wait) % 60).padStart(2, '0')}</b>`,
    box: ({ wave, left, through }) => tr`גל <b>${wave}</b> · אדומים <b>${left}</b> · נכנסו <b>${through}</b>`
  };
  const vector = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // ---------- Shapes ----------
  const { combine } = city.build;
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  // A hull: an outline seen from above, wide at the top and narrower at the water. The nose points to -Z.
  function hull(half, front, back, top, bottom, narrow, sharp) {
    const side = [[1, back], [1, front + (back - front) * sharp], [0.82, front + (back - front) * sharp * 0.55], [0.45, front + (back - front) * sharp * 0.2], [0, front]];
    const around = [...side, ...side.slice(0, -1).reverse().map(([x, z]) => [-x, z])], position = [];
    const at = (i, up) => { const [x, z] = around[i % around.length]; return up ? [x * half, top + (1 - Math.abs(x)) * top * 0.22, z] : [x * half * narrow, bottom, z * (z < 0 ? 0.9 : 0.98)]; };
    for (let i = 0; i < around.length; i++) {
      const a = at(i, 0), b = at(i + 1, 0), c = at(i, 1), d = at(i + 1, 1);
      position.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    for (let i = 1; i < around.length - 1; i++) position.push(...at(0, 1), ...at(i, 1), ...at(i + 1, 1));   // the deck
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); shape.computeVertexNormals();
    return shape;
  }
  const RED = 0xd3251f, DARK = 0x2a2c30, GRAY = 0x6d7378, WHITE = 0xd9dcdc, GLASS = 0x1c2c38;
  const raftShape = (() => {
    const path = new THREE.CatmullRomCurve3([[1.35, 0.5, 3.7], [1.35, 0.5, 1], [1.3, 0.52, -1.4], [0.85, 0.68, -3], [0, 0.85, -3.75], [-0.85, 0.68, -3], [-1.3, 0.52, -1.4], [-1.35, 0.5, 1], [-1.35, 0.5, 3.7]].map((p) => vector(...p)));
    const tube = new THREE.TubeGeometry(path, 34, 0.44, 9), caps = [-1.35, 1.35].map((x) => [new THREE.ConeGeometry(0.44, 0.7, 9).rotateX(Math.PI / 2).translate(x, 0.5, 4.02), DARK, 0.7]);
    const stripe = new THREE.TubeGeometry(path, 34, 0.2, 5).translate(0, 0.31, 0);
    return combine([[tube, RED, 0.62], [stripe, DARK, 0.7], ...caps, [box(2.2, 0.1, 6, 0, 0.3, 0.4), 0x4a4d50, 0.9], [box(2, 0.55, 0.14, 0, 0.6, 3.2), DARK], [box(0.5, 0.75, 0.6, 0, 1.05, 3.7), DARK, 0.4], [box(0.16, 1.1, 0.2, 0, 0.1, 3.95), GRAY, 0.4, 0.7]]);
  })();
  const boatShape = combine([
    [hull(2.35, -7.6, 7.4, 1.7, -0.6, 0.72, 0.45), 0x7a1b1a, 0.55], [hull(2.42, -7.7, 7.45, 1.25, 1.0, 0.99, 0.45), WHITE, 0.5],
    [box(3.7, 0.12, 8.2, 0, 1.76, -1.9), 0x85888a, 0.9], [box(3.3, 2.1, 3.6, 0, 2.9, 4.1), WHITE, 0.45], [box(3.36, 0.75, 3, 0, 3.3, 3.75), GLASS, 0.1, 0.5],
    [box(3.7, 0.16, 4.1, 0, 4.0, 4.1), RED, 0.5], [box(0.12, 2.2, 0.12, 0, 5.1, 4.6), GRAY, 0.4, 0.7], [box(1.3, 0.2, 0.3, 0, 5.5, 4.6), WHITE, 0.4],
    ...[-1, 1].flatMap((s) => [[box(0.1, 0.1, 9, s * 2.2, 2.5, -1), WHITE, 0.4], ...[-5, -2, 1, 3].map((z) => [box(0.07, 0.8, 0.07, s * 2.2, 2.1, z), WHITE, 0.4])])
  ]);
  const shipShape = (() => {
    const parts = [
      [hull(7.4, -45, 44, 7.5, -1.5, 0.86, 0.3), 0x3a4046, 0.6], [hull(7.46, -44, 44.1, 1.0, -1.4, 0.98, 0.3), 0x8c1c1a, 0.7],
      [box(13.4, 0.3, 74, 0, 7.6, 4), 0x6c4a42, 0.9], [box(13, 8, 13, 0, 11.6, 34), WHITE, 0.5], [box(14.4, 3, 6, 0, 17, 31), WHITE, 0.5], [box(14.5, 1.3, 6.1, 0, 17.4, 30.9), GLASS, 0.1, 0.5],
      [new THREE.CylinderGeometry(1.7, 2, 6, 14).translate(0, 18.5, 37.5), RED, 0.5], [new THREE.CylinderGeometry(1.75, 1.75, 1.2, 14).translate(0, 21.6, 37.5), DARK, 0.6],
      [box(0.4, 9, 0.4, 0, 22, 31), GRAY, 0.4, 0.6], [box(5, 0.35, 0.4, 0, 24, 31), GRAY, 0.4, 0.6]
    ];
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) parts.push([box(0.08, 0.9, 11, s * 6.52, 9.3 + k * 2.3, 34), GLASS, 0.15, 0.4]);
    const paints = [0x9a2a22, 0x7b2320, 0x59606a, 0xa8543a, 0x8f8a80];
    for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) for (let k = 0; k <= (i * 7 + j * 3 + 9) % 3; k++)
      parts.push([box(3.6, 2.7, 11.6, j * 3.9, 9.1 + k * 2.75, -24 + i * 12.6), paints[(i * 3 + j + k * 2 + 5) % 5], 0.75]);
    for (const z of [-17.6, 7.6]) parts.push([box(0.8, 11, 0.8, 0, 13, z), 0xc9a227, 0.5], [box(0.6, 0.6, 12, 0, 18.2, z - 4), 0xc9a227, 0.5]);
    return combine(parts);
  })();

  // People. Every corner knows which arm or leg it belongs to: height of the joint, how far it swings, 1 = leg.
  const SKIN = 0xb98262, SHIRT = 0xd01e1c, TROUSERS = 0x7c1615, SHOES = 0x1c1c1e;
  function people(parts) {
    const position = [], normal = [], color = [], limb = [], paint = new THREE.Color();
    for (const [shape, hex, joint = [0, 0, 0]] of parts) {
      const g = shape.index ? shape.toNonIndexed() : shape;
      position.push(...g.attributes.position.array); normal.push(...g.attributes.normal.array); paint.set(hex);
      for (let i = 0; i < g.attributes.position.count; i++) { color.push(paint.r, paint.g, paint.b); limb.push(...joint); }
    }
    const shape = new THREE.BufferGeometry();
    for (const [name, list] of [['position', position], ['normal', normal], ['color', color], ['limb', limb]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return shape;
  }
  const rounded = (top, bottom, h, x, y, z, flat = 1) => new THREE.CylinderGeometry(top, bottom, h, 7).scale(1, 1, flat).translate(x, y, z);
  const personShape = people([
    [rounded(0.23, 0.17, 0.58, 0, 1.2, 0, 0.62), SHIRT], [rounded(0.17, 0.18, 0.18, 0, 0.88, 0, 0.7), TROUSERS], [rounded(0.06, 0.07, 0.12, 0, 1.52, 0), SKIN],
    [new THREE.IcosahedronGeometry(0.135, 1).scale(0.9, 1.1, 1).translate(0, 1.68, -0.01), SKIN], [new THREE.SphereGeometry(0.145, 8, 5, 0, 6.3, 0, 1.5).translate(0, 1.71, 0.015), SHIRT], [box(0.2, 0.025, 0.13, 0, 1.73, -0.18), SHIRT],
    ...[-1, 1].flatMap((s) => [
      [rounded(0.09, 0.07, 0.46, s * 0.1, 0.64, 0), TROUSERS, [0.88, s, 1]], [rounded(0.068, 0.05, 0.42, s * 0.1, 0.24, 0.03), TROUSERS, [0.88, s, 1]], [box(0.1, 0.09, 0.27, s * 0.1, 0.045, -0.03), SHOES, [0.88, s, 1]],
      [rounded(0.06, 0.05, 0.32, s * 0.265, 1.28, 0), SHIRT, [1.43, -s, 0]], [box(0.075, 0.075, 0.3, s * 0.255, 1.12, -0.13), SKIN, [1.43, -s, 0]]
    ])
  ]);
  const simpleShape = people([
    [box(0.42, 0.62, 0.26, 0, 1.2, 0), SHIRT], [box(0.24, 0.28, 0.24, 0, 1.67, 0), SKIN], [box(0.26, 0.1, 0.26, 0, 1.8, 0), SHIRT],
    ...[-1, 1].flatMap((s) => [[box(0.17, 0.88, 0.17, s * 0.1, 0.44, 0), TROUSERS, [0.88, s, 1]], [box(0.11, 0.55, 0.12, s * 0.27, 1.18, 0), SHIRT, [1.43, -s, 0]]])
  ]);

  // ---------- Copies ----------
  const MOST = { raft: 24, boat: 8, ship: 2 }, CROWD = reds.SETTINGS.most + 12;
  // Far away the colors shine a little, or a small boat could not be found on the dark sea.
  const FAR = 'outgoingLight += diffuseColor.rgb * vec3(1.3, 0.7, 0.7) * smoothstep(120.0, 700.0, length(vViewPosition));';
  const paint = materials.solid('reds', { vertexColors: true, side: THREE.DoubleSide }, 0, FAR);
  const copies = (shape, material, count, order = 0) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = order; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh); return mesh;
  };
  const boats = { raft: copies(raftShape, paint, MOST.raft), boat: copies(boatShape, paint, MOST.boat), ship: copies(shipShape, paint, MOST.ship) };
  for (const kind in boats) boats[kind].receiveShadow = true;
  // The arms and legs swing in the graphics card. pose: the moment of the step, how strong (1 = runs, less than 0 = sits).
  const cloth = materials.extend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 'reds-people', {
    vertexHead: 'attribute vec3 limb; attribute vec2 pose;',
    vertex: `
      {
        float turn = pose.y < 0.0 ? 1.45 * limb.z + 0.5 * (1.0 - limb.z) * abs(limb.y) : pose.y * limb.y * (0.95 - 0.15 * limb.z) * sin(pose.x) + 0.18 * limb.z * pose.y;
        float c = cos(turn), s = sin(turn), h = transformed.y - limb.x;
        if (limb.y != 0.0) transformed.yz = vec2(limb.x + h * c - transformed.z * s, transformed.z * c + h * s);
        transformed.y += max(pose.y, 0.0) * 0.05 * abs(cos(pose.x));
        transformed.z -= max(pose.y, 0.0) * 0.14 * max(0.0, transformed.y - 0.8);        // leans forward while running
      }`,
    color: '', rough: '', finish: FAR
  });
  const crowd = [personShape, simpleShape].map((shape) => {
    const mesh = copies(shape, cloth, CROWD);
    mesh.pose = new THREE.InstancedBufferAttribute(new Float32Array(CROWD * 2), 2).setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute('pose', mesh.pose); mesh.receiveShadow = true;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));                      // every person is a little different
    return mesh;
  });
  const shade = materials.extend(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, transparent: true, depthWrite: false }), 'reds-shade', {
    vertexHead: 'varying vec2 vDisc;', vertex: 'vDisc = position.xz;', head: 'varying vec2 vDisc;', color: 'diffuseColor.a = 0.6 * smoothstep(1.0, 0.45, length(vDisc)) * (0.75 - 0.25 * vDisc.y);', rough: ''
  });
  const shades = copies(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shade, CROWD, 1);

  // The white trail: a flat piece of foam behind every boat, and foam around the hull.
  const time = { value: 0 }, MAX_TRAILS = MOST.raft + MOST.boat + MOST.ship;
  const foam = materials.extend(new THREE.MeshStandardMaterial({ color: 0xf2f7f8, roughness: 0.9, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'reds-foam', {
    uniforms: { foamTime: time },
    vertexHead: 'attribute vec4 trail; varying vec2 vFoam; varying vec4 vTrail;', vertex: 'vFoam = vec2(position.x, position.z); vTrail = trail;',
    head: 'varying vec2 vFoam; varying vec4 vTrail; uniform float foamTime;',
    // trail: strength, length, half width (metres), number. vFoam.y: 0 = the nose of the boat, 1 = the end.
    color: `
      float back = vFoam.y * vTrail.y, aside = abs(vFoam.x) * 2.0 * vTrail.z, hullHalf = vTrail.z * 0.22;
      float spread = hullHalf * 0.75 + (vTrail.z - hullHalf) * pow(vFoam.y, 0.62);
      vec2 on = vec2(vFoam.x * 2.0 * vTrail.z, back) + vTrail.w * 17.0;
      float n = texture2D(noiseMap, on / 19.0 + vec2(0.0, foamTime * 0.02)).g * 0.55 + texture2D(noiseMap, on / 5.3).b * 0.2 + texture2D(noiseMap, on / 9.0 - foamTime * 0.015).g * 0.25;
      float arms = exp(-pow((aside - spread * 0.9) / (0.35 + 0.1 * spread), 2.0)) * (1.0 - smoothstep(0.35, 0.95, vFoam.y));
      float middle = smoothstep(hullHalf * (1.25 + vFoam.y), 0.0, aside) * (1.0 - smoothstep(0.2, 1.0, vFoam.y));
      float cover = (arms * 0.9 + middle) * smoothstep(0.0, 0.03, vFoam.y);
      cover = smoothstep(0.32, 0.75, cover * (0.45 + n)) * vTrail.x;
      diffuseColor.a = clamp(cover, 0.0, 0.9);`,
    rough: ''
  });
  const trails = copies(new THREE.PlaneGeometry(1, 1, 1, 12).rotateX(-Math.PI / 2).translate(0, 0, 0.5), foam, MAX_TRAILS, 1);
  trails.trail = new THREE.InstancedBufferAttribute(new Float32Array(MAX_TRAILS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  trails.geometry.setAttribute('trail', trails.trail);

  // ---------- Words, money and sounds ----------
  const panel = document.getElementById('reds');
  let told = {}, sum = 0, count = 0, since = 0, written = '', burning = 0;
  function payPeople() { if (count) money.pay(count > 1 ? TEXT.many(count) : TEXT.one, sum); sum = count = since = 0; }
  const once = (name, words, seconds) => { if (!told[name]) { told[name] = true; landing.say(words, seconds); } };
  const up = vector(0, 7, 0), spot = vector(), push = vector();
  function listen(news) {
    for (const n of news) {
      if (n.kind === 'wave') { told.through = false; landing.say(TEXT.wave(n.wave, TEXT.where[n.where], n.ship), 7); sound.play('horn', { onScreen: true }); }
      else if (n.kind === 'landed') once('landed', TEXT.landed, 5);
      else if (n.kind === 'sent') { once('ship', TEXT.ship, 6); sound.play('horn', { place: n.ship.position, loud: 2.5, rate: 0.8 }); }
      else if (n.kind === 'through') once('through', TEXT.through, 3);
      else if (n.kind === 'down') {
        if (!count) since = 0;
        count++; sum += n.prize;
        if (!n.person.gone) explosion.puff(spot.copy(n.person.position).setY(0.4), push.set(0, 1, 0), 0.75, 0.5, 0.8);  // sand
      } else if (n.kind === 'sunk') {
        const { boat } = n, big = boat.kind === 'ship' ? 5 : boat.kind === 'boat' ? 2 : 1;
        money.pay(TEXT.kinds[boat.kind], n.prize);
        for (let i = 0; i < big; i++) explosion.burst(onBoat(boat, 0, reds.SETTINGS.kinds[boat.kind].high * 0.5, (i / big - 0.4) * reds.SETTINGS.kinds[boat.kind].long * 0.8, spot), up, false);
      } else if (n.kind === 'end') {
        payPeople();
        landing.say(n.through ? TEXT.over(n.through) : TEXT.stopped, 5);
        if (n.bonus) money.pay(TEXT.bonus, n.bonus);
      }
    }
  }

  // ---------- Every frame ----------
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), euler = new THREE.Euler(0, 0, 0, 'YXZ'), size = new THREE.Vector3(), place = vector(), tint = new THREE.Color();
  const poses = new Map();                                            // how every boat lies on the waves now
  function onBoat(b, x, y, z, out) {
    const pose = poses.get(b.id);
    if (!pose) return out.set(b.position.x, y, b.position.z);
    return out.set(x, y, z).multiplyScalar(pose.scale).applyQuaternion(pose.turn).add(pose.place);
  }
  function poseOf(b, camera, pixel) {
    const K = reds.SETTINGS.kinds[b.kind], far = b.position.distanceTo(camera.position);
    let pose = poses.get(b.id);
    if (!pose) poses.set(b.id, pose = { place: vector(), turn: new THREE.Quaternion(), scale: 1, pitch: 0, roll: 0, y: 0 });
    const sin = Math.sin(b.heading), cos = Math.cos(b.heading), half = K.long * 0.4, { x, z } = b.position;
    const front = water.height(x - sin * half, z - cos * half), back = water.height(x + sin * half, z + cos * half), right = water.height(x + cos * K.wide * 0.5, z - sin * K.wide * 0.5), left = water.height(x - cos * K.wide * 0.5, z + sin * K.wide * 0.5);
    const ashore = b.state === 'landing' || b.state === 'empty', nose = b.kind === 'ship' ? 0 : 0.085 * smoothstep(b.now, 2, b.speed);
    pose.y = ashore ? 0.15 : (front + back) / 2; pose.pitch = ashore ? 0.05 : Math.atan2(front - back, half * 2) + nose; pose.roll = ashore ? b.lean * 0.05 : Math.atan2(right - left, K.wide) * (b.kind === 'ship' ? 0.15 : 0.6);
    if (b.state === 'sinking') {                                       // leans, the back goes under first
      const t = clamp(b.time / K.sinks, 0, 1), deep = smoothstep(t, 0.12, 1);
      pose.roll += b.lean * 0.9 * smoothstep(t, 0, 0.7); pose.pitch += (b.kind === 'ship' ? 0.42 : 0.8) * smoothstep(t, 0.05, 0.85);
      pose.y -= deep * deep * (K.high * 1.5 + K.long * (b.kind === 'ship' ? 0.34 : 0.75));
    }
    pose.scale = b.shown * clamp(SETTINGS.pixels[b.kind] * pixel * far / K.long, 1, SETTINGS.largest[b.kind]);
    pose.place.set(x, pose.y, z); pose.turn.setFromEuler(euler.set(pose.pitch, b.heading, pose.roll)); pose.far = far;
    return pose;
  }

  function update(dt, camera, screenHeight, seconds) {
    shadeNow();
    time.value = seconds % 3600;
    listen(reds.news());
    if (count && (since += dt) > SETTINGS.sum) payPeople();
    const pixel = 2 * Math.tan(degToRad(camera.fov / 2)) / screenHeight, used = { raft: 0, boat: 0, ship: 0 }, state = reds.state;

    let trail = 0; const present = new Set();
    burning -= dt;
    const smoke = burning <= 0; if (smoke) burning = SETTINGS.smoke;
    for (const b of reds.boats) {
      const K = reds.SETTINGS.kinds[b.kind], pose = poseOf(b, camera, pixel), mesh = boats[b.kind];
      present.add(b.id);
      if (used[b.kind] < MOST[b.kind]) mesh.setMatrixAt(used[b.kind]++, matrix.compose(pose.place, pose.turn, size.setScalar(Math.max(pose.scale, 1e-3))));
      const strong = b.state === 'sinking' ? 0 : smoothstep(b.now, 0.5, K.speed * 0.8) * b.shown;
      if (strong > 0.02 && trail < MAX_TRAILS) {
        const long = (b.kind === 'ship' ? 230 : b.kind === 'boat' ? 95 : 75) * (0.35 + 0.65 * strong), wide = K.wide * 2.3 * pose.scale;
        euler.set(0, b.heading, 0); place.set(b.position.x - Math.sin(b.heading) * K.long * 0.46 * pose.scale, pose.y + 0.15, b.position.z - Math.cos(b.heading) * K.long * 0.46 * pose.scale);
        trails.setMatrixAt(trail, matrix.compose(place, turn.setFromEuler(euler), size.set(wide * 2, 1, long)));
        trails.trail.setXYZW(trail++, strong, long, wide, b.id % 31);
      }
      // A boat that was hit hard burns.
      if (smoke && b.state !== 'empty' && b.health < K.health * 0.6 && (b.state !== 'sinking' || b.time < K.sinks * 0.75)) {
        const big = b.kind === 'ship' ? 2.6 : b.kind === 'boat' ? 1.3 : 0.85, strongFire = b.state === 'sinking' ? 1.25 : 1;
        for (const z of b.kind === 'ship' ? [-14, 22] : [K.long * 0.2]) {
          onBoat(b, (Math.random() - 0.5) * K.wide * 0.5, K.high * 0.55, z, spot); if (spot.y < 0.5) spot.y = 0.5;
          explosion.blaze(spot, big * strongFire);
        }
      }
    }
    for (const id of poses.keys()) if (!present.has(id)) poses.delete(id);
    for (const kind in boats) { boats[kind].count = used[kind]; boats[kind].instanceMatrix.needsUpdate = true; }
    trails.count = trail; trails.instanceMatrix.needsUpdate = trails.trail.needsUpdate = true;

    const n = [0, 0]; let dark = 0;
    for (const p of reds.people) {
      const far = p.position.distanceTo(camera.position), simple = far > SETTINGS.simple ? 1 : 0, mesh = crowd[simple], i = n[simple];
      if (i >= CROWD) continue;
      let scale = clamp(SETTINGS.pixels.person * pixel * far / (1.8 * SETTINGS.person), 1, SETTINGS.largest.person) * SETTINGS.person * (0.94 + 0.12 * p.look), strength = 1;
      if (p.state === 'aboard') {
        const pose = poses.get(p.boat.id), [x, y, z] = reds.SEATS[p.boat.kind][p.seat];
        if (!pose || pose.scale < 0.02) continue;
        scale = SETTINGS.person * pose.scale; strength = -1;
        onBoat(p.boat, x, y - 0.78 * SETTINGS.person + 0.42, z, place); turn.copy(pose.turn);
      } else {
        place.copy(p.position);
        turn.setFromEuler(euler.set(0, p.heading, 0));
        if (p.state === 'jump') strength = 0.8;
        else if (p.state === 'hit') {                                  // falls forward, and is gone in the sand
          const t = Math.min(1, p.time / 0.45);
          turn.setFromEuler(euler.set(-Math.PI / 2 * t * t, p.side, 0)); strength = 0.5 * (1 - t);
          place.y = 0.16 * scale * t - Math.max(0, p.time - 2.2) * 0.8;
        } else strength = clamp(Math.hypot(p.velocity.x, p.velocity.z) / 4, 0, 1);
        scale *= Math.max(0.01, p.shown);
        if (far < SETTINGS.shadow && p.position.x > 2 && p.shown > 0.3 && p.time < (p.state === 'hit' ? 2.2 : Infinity)) {
          const long = p.state === 'hit' ? 0.7 : shadeLong;                 // away from the sun, from the feet
          shades.setMatrixAt(dark++, matrix.compose(spot.set(p.position.x - sun.x * shadeOut * long * scale, 0.07 + far * 0.0008, p.position.z - sun.z * shadeOut * long * scale), shadeTurn, size.set(0.3 * scale, 1, (long + 0.15) * scale)));
        }
      }
      mesh.setMatrixAt(i, matrix.compose(place, turn, size.setScalar(scale)));
      mesh.pose.setXY(i, p.pace, strength);
      mesh.setColorAt(i, tint.setRGB(0.8 + 0.4 * p.look, 0.8 + 0.4 * p.look, 0.8 + 0.4 * p.look));
      n[simple]++;
    }
    crowd.forEach((mesh, i) => { mesh.count = n[i]; mesh.instanceMatrix.needsUpdate = mesh.pose.needsUpdate = mesh.instanceColor.needsUpdate = true; });
    shades.count = dark; shades.instanceMatrix.needsUpdate = true;

    const words = reds.held ? '' : state.running ? TEXT.box(state) : TEXT.soon({ ...state, wait: Math.max(0, state.wait) });
    if (words !== written) { written = words; panel.innerHTML = words; panel.hidden = !words; }
  }
  let shadeOut = 1, shadeLong = 1; const shadeTurn = new THREE.Quaternion(), OVER = vector(0, 1, 0);
  function shadeNow() { const flat = Math.hypot(sun.x, sun.z) || 1; shadeOut = 1 / flat; shadeLong = Math.min(2.2, 0.9 * flat / sun.y); shadeTurn.setFromAxisAngle(OVER, Math.atan2(-sun.x, -sun.z)); }

  // ---------- Signs on the screen ----------
  // A red sign above every boat, and one above all the people who landed in the same place, with the distance.
  // When the nearest one is not in the picture, its sign waits at the edge with an arrow.
  const signs = [], holder = document.getElementById('marks'), seen = vector();
  function sign(i) {
    if (!signs[i]) { const box = document.createElement('div'); box.innerHTML = `<i></i><span dir="${language.dir}"></span>`; holder.append(box); signs[i] = { box, arrow: box.firstChild, text: box.lastChild, words: '' }; }
    return signs[i];
  }
  function mark(camera, hidden) {
    const things = [];
    if (!hidden) {
      for (const b of reds.targets) if (!b.base) things.push({ at: vector(b.position.x, reds.SETTINGS.kinds[b.kind].high + 4, b.position.z), name: TEXT.short[b.kind] });
      const groups = new Map();
      for (const d of others()) things.push({ at: vector(d.position.x, d.position.y + 8, d.position.z), name: d.hunter ? tr`צייד` : tr`כטב"ם` });
      for (const p of reds.people) {
        if (p.state !== 'run' && p.state !== 'jump' || p.leaving) continue;
        const g = groups.get(p.zone) || { at: vector(), n: 0 };
        g.at.add(p.position); g.n++; groups.set(p.zone, g);
      }
      for (const g of groups.values()) things.push({ at: g.at.divideScalar(g.n).setY(6), name: TEXT.group(g.n), people: true });
      for (const t of things) t.far = t.at.distanceTo(camera.position);
      things.sort((a, b) => (b.people ? 1 : 0) - (a.people ? 1 : 0) || a.far - b.far);       // those on the beach first
    }
    let used = 0; const labels = [];
    things.forEach((t, i) => {
      seen.copy(t.at).applyMatrix4(camera.matrixWorldInverse);
      const behind = seen.z > -1, side = seen.x, height = seen.y;
      seen.applyMatrix4(camera.projectionMatrix);
      const inside = !behind && Math.abs(seen.x) < 0.94 && Math.abs(seen.y) < 0.9;
      if ((!inside && i) || used >= 7) return;                          // only the most important one waits at the edge
      let x = (seen.x + 1) / 2 * innerWidth, y = (1 - seen.y) / 2 * innerHeight, turn = Math.PI;
      if (!inside) {
        const a = behind ? Math.sign(side || 1) * Math.PI / 2 : Math.atan2(side, height); // behind me: turn left or right
        x = innerWidth * (0.5 + 0.3 * Math.sin(a)); y = innerHeight * (0.4 - 0.2 * Math.cos(a)); turn = a;
      }
      const s = sign(used++), words = `${t.name} · ${t.far < 1000 ? tr`${Math.round(t.far / 10) * 10} מ'` : tr`${(t.far / 1000).toFixed(1)} ק"מ`}`;
      if (s.words !== words) s.text.textContent = s.words = words;
      const covered = labels.some(([u, v]) => Math.abs(u - x) < 125 && Math.abs(v - y) < 24);   // boats side by side: one label
      s.text.hidden = covered; if (!covered) labels.push([x, y]);
      s.box.hidden = false; s.box.className = inside ? '' : 'edge';
      s.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; s.arrow.style.transform = `rotate(${turn.toFixed(2)}rad)`;
    });
    for (; used < signs.length; used++) signs[used].box.hidden = true;
  }

  // For the sound: how loud the engines are here, and how high.
  let loud = 0, pitch = 1;
  function engines(dt, camera) {
    let all = 0, best = 0, high = 1;
    for (const b of reds.boats) {
      if (b.state === 'sinking' || b.state === 'empty') continue;
      const one = SETTINGS.engine[b.kind] * (0.35 + 0.65 * Math.min(1, b.now / b.speed)) / (1 + (b.position.distanceTo(camera.position) / SETTINGS.half) ** 2);
      all += one; if (one > best) { best = one; high = b.kind === 'raft' ? 1.5 : b.kind === 'boat' ? 0.9 : 0.45; }
    }
    loud = damp(loud, Math.min(1.4, all), 6, dt); pitch = damp(pitch, high, 3, dt);
    return { loud, pitch };
  }
  // The game ends now: pay for what happened in the last moment.
  function settle() { listen(reds.news()); payPeople(); }
  function clear() { told = {}; sum = count = 0; poses.clear(); reds.news(); }

  return { settle, SETTINGS, TEXT, update, mark, engines, clear, onBoat };
};
