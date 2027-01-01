// Three views: behind the plane, from the cockpit, and a wide one. V moves to the next.
// The cockpit is a small world of its own, drawn last, so clouds, sparks and smoke never get into it.
window.createViews = function createViews(renderer, camera, plane, sun, normal, daylight, parts) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    change: 0.4,                                                   // seconds from one view to the next
    list: [                                                        // back, up: metres from the plane; degrees: extra width of the view
      { id: 'behind', name: tr`מבט מאחור`, back: normal.back, up: normal.up, degrees: 0, seat: 0, shake: 1 },
      { id: 'cockpit', name: tr`תא הטייס`, back: normal.back, up: normal.up, degrees: 8, seat: 1, shake: 0.45 },
      { id: 'wide', name: tr`מבט רחב`, back: 46, up: 14, degrees: 12, seat: 0, shake: 0.7 }
    ],
    eye: [0, 0.95, -1.75],                                         // where the pilot's eyes are, in metres from the middle of the plane
    arc: 3,                                                        // the camera passes this high above the tail on its way in and out
    swap: 0.86,                                                    // at this part of the way the outside of the plane gives place to the cockpit
    cabin: { fov: 68, sides: 0.6 },                                // sides: metres of the dashboard that are always seen, left and right
    dials: { speed: 1400, height: 2000 }                           // the ends of the scales
  };
  const PLACE = 'flight-simulator-view', { damp, clamp } = THREE.MathUtils;

  // ---------- Which view ----------
  let chosen = 0, time = 1;
  try { chosen = Math.max(0, SETTINGS.list.findIndex((v) => v.id === localStorage.getItem(PLACE))); } catch { /* not saved */ }
  const look = { ...SETTINGS.list[chosen] }, from = { ...look };
  function next() {
    chosen = (chosen + 1) % SETTINGS.list.length;
    Object.assign(from, look); time = 0;
    try { localStorage.setItem(PLACE, SETTINGS.list[chosen].id); } catch { /* play without saving */ }
    return SETTINGS.list[chosen].name;
  }
  // After a crash the camera is outside at once; a new flight starts in the chosen view.
  const reset = () => { time = 1; Object.assign(look, SETTINGS.list[chosen]); };
  function update(dt, flight, instruments) {
    const goal = SETTINGS.list[chosen];
    time = Math.min(1, time + dt / SETTINGS.change);
    const s = time * time * (3 - 2 * time);
    for (const key of ['back', 'up', 'degrees', 'seat', 'shake']) look[key] = from[key] + (goal[key] - from[key]) * s;
    if (time === 1) Object.assign(look, goal);
    if (flight.crashed) look.seat = 0;
    const inside = look.seat > SETTINGS.swap;
    if (inside !== shown) { shown = inside; document.body.classList.toggle('inside', inside); }
    plane.visible = !flight.crashed && !inside;
    if (inside) show(dt, flight, instruments);
  }
  let shown = false;

  // ---------- The cockpit, seen from the pilot's eyes (0, 0, 0), looking to -Z ----------
  const cabin = new THREE.Scene(), view = new THREE.PerspectiveCamera(SETTINGS.cabin.fov, 1, 0.05, 12);
  const light = new THREE.DirectionalLight(0xfff0d8, 3.2), sky = new THREE.HemisphereLight(0xbfd8f0, 0x3a3630, 1.5);
  cabin.add(light, light.target, sky);
  const paint = (color) => new THREE.MeshLambertMaterial({ color });                                    // simple and quick to draw
  const dark = paint(0x25292d), black = paint(0x131517), grey = paint(0x565d63), frame = paint(0xd9b11c), glove = paint(0x59633f), sleeve = paint(0x6c7650);
  const put = (parent, geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // The nose of the plane in front of the window.
  const nose = put(cabin, new THREE.SphereGeometry(1, 48, 24), paint(0xfcc800), 0, -0.68, -2.55), jetOnly = [];
  nose.scale.set(0.5, 0.42, 1.55);
  const glare = put(cabin, new THREE.SphereGeometry(1, 32, 24), black, 0, -0.672, -2.4);
  glare.scale.set(0.22, 0.425, 1.3);
  // The hood above the instruments, the walls and the frame of the glass.
  const hood = put(cabin, new THREE.CylinderGeometry(1, 1, 1.36, 40, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), black, 0, -0.19, -0.86);
  hood.scale.set(1, 0.062, 0.2);
  put(cabin, box(1.36, 0.02, 0.12), black, 0, -0.142, -0.765).rotation.x = 0.12;
  for (const side of [-1, 1]) {
    put(cabin, box(0.09, 0.05, 1.5), grey, side * 0.7, -0.17, -0.2);                                    // edge of the body
    put(cabin, box(0.05, 0.6, 1.5), dark, side * 0.72, -0.48, -0.2);
    put(cabin, box(0.2, 0.05, 0.8), dark, side * 0.6, -0.42, -0.35);                                    // side consoles
    for (let i = 0; i < 4; i++) put(cabin, new THREE.CylinderGeometry(0.012, 0.014, 0.03, 12), i % 2 ? frame : grey, side * (0.55 + 0.05 * (i % 2)), -0.38, -0.62 + i * 0.09);
  }
  const bow = (rx, ry, y, z, thick, material) => { const mesh = put(cabin, new THREE.TorusGeometry(1, thick, 10, 64, Math.PI), material, 0, y, z); mesh.scale.set(rx, ry, 1); return mesh; };
  jetOnly.push(bow(0.7, 0.6, -0.17, -0.62, 0.024, grey), bow(0.685, 0.585, -0.17, -0.6, 0.012, dark));
  for (const side of [-1, 1]) { // the front window has two posts that lean forward
    const post = put(cabin, new THREE.CylinderGeometry(0.011, 0.014, 0.92, 12), dark, side * 0.4, 0.12, -1.0);
    post.rotation.set(0.55, 0, side * 0.42); jetOnly.push(post);
  }
  // The airliner: wide windows with straight posts and a panel above them.
  const airliner = new THREE.Group(); airliner.visible = false; cabin.add(airliner);
  put(airliner, box(0.045, 0.72, 0.06), dark, 0, 0.14, -0.92).rotation.x = 0.35;
  for (const side of [-1, 1]) { const post = put(airliner, box(0.06, 0.78, 0.07), dark, side * 0.64, 0.14, -0.8); post.rotation.set(0.35, 0, side * 0.1); put(airliner, box(0.05, 0.12, 0.9), dark, side * 0.74, 0.36, -0.42); }
  put(airliner, box(1.6, 0.16, 0.5), dark, 0, 0.47, -0.58).rotation.x = 0.25;
  for (let i = 0; i < 14; i++) put(airliner, new THREE.CylinderGeometry(0.009, 0.009, 0.02, 10).rotateX(Math.PI / 2), i % 4 ? grey : frame, -0.39 + i * 0.06, 0.405 + (i % 2) * 0.03, -0.79);
  // The helicopter: a big round window with thin posts, a console above, and the shimmer of the rotor.
  const copter = new THREE.Group(); copter.visible = false; cabin.add(copter);
  bow2(1.02, 0.86, -0.2, -0.78, 0.016, grey);
  for (const side of [-1, 1]) { const post = put(copter, box(0.022, 0.95, 0.03), dark, side * 0.3, 0.24, -0.86); post.rotation.set(0.5, 0, side * 0.16); }
  put(copter, box(0.34, 0.07, 0.34), dark, 0, 0.5, -0.6).rotation.x = 0.35;
  for (let i = 0; i < 8; i++) put(copter, new THREE.CylinderGeometry(0.007, 0.007, 0.02, 10).rotateX(Math.PI / 2), i % 3 ? grey : frame, -0.12 + (i % 4) * 0.08, 0.455 + Math.floor(i / 4) * 0.03, -0.78);
  function bow2(rx, ry, y, z, thick, material) { const mesh = put(copter, new THREE.TorusGeometry(1, thick, 10, 64, Math.PI), material, 0, y, z); mesh.scale.set(rx, ry, 1); }
  const over = new THREE.Group(); over.position.set(0, 1.35, 1.2); copter.add(over);
  const overPaint = new THREE.MeshBasicMaterial({ color: 0x20262b, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  put(over, new THREE.CircleGeometry(5.4, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x30363c, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  for (let i = 0; i < 4; i++) put(over, new THREE.PlaneGeometry(0.3, 5.2).translate(0, 2.7, 0).rotateX(-Math.PI / 2), overPaint).rotation.y = i * Math.PI / 2;
  // A propeller in front of the window.
  const blades = new THREE.Group(); blades.position.set(0, -0.68, -4.1); blades.visible = false; cabin.add(blades);
  const discPaint = new THREE.MeshBasicMaterial({ color: 0x30363c, transparent: true, opacity: 0.1, depthWrite: false }), bladePaint = new THREE.MeshBasicMaterial({ color: 0x20262b, transparent: true, depthWrite: false });
  put(blades, new THREE.CircleGeometry(1.9, 48), discPaint);
  const arms = [0, 1, 2].map(() => { const arm = new THREE.Group(); blades.add(arm); put(arm, new THREE.PlaneGeometry(0.17, 1.9).translate(0, 0.95, 0), bladePaint); return arm; });

  // The unicorn: its head, ears, mane and horn (see unicorn.js). Built only when it is needed.
  let horse = null;
  function mount(on) {
    if (on && !horse) { horse = createUnicorn(plane.userData.workshop).cabin(); horse.group.position.set(0, -2, 0.55); horse.group.rotation.x = -0.07; cabin.add(horse.group); }
    if (horse) horse.group.visible = on;
  }
  // The seat of each plane: distance of the camera, place of the eyes, and what is seen from the cockpit.
  const normalList = SETTINGS.list.map(({ back, up }) => ({ back, up }));
  function suit({ size, eye, cabin: look2, dial: [last, step] }) {
    SETTINGS.list.forEach((v, i) => { v.back = normalList[i].back * size; v.up = normalList[i].up * size; });
    SETTINGS.eye = eye; SETTINGS.arc = 3 * size;
    nose.material.color.setHex(look2.nose); nose.visible = glare.visible = !look2.airliner && !look2.heli && !look2.unicorn; mount(!!look2.unicorn); copter.visible = !!look2.heli;
    nose.scale.x = look2.propeller ? 0.62 : 0.5; glare.scale.x = look2.propeller ? 0.1 : 0.22;
    for (const part of jetOnly) part.visible = !look2.airliner && !look2.heli && !look2.unicorn;
    airliner.visible = !!look2.airliner; blades.visible = !!look2.propeller;
    arms.forEach((arm, i) => { arm.visible = i < (look2.propeller || 0); arm.children[0].rotation.z = 0; arm.rotation.z = i * Math.PI * 2 / (look2.propeller || 1); });
    speedDial.scale(last, step);
  }
  function spin(dt, speed) { if (horse) horse.spin(dt); over.rotation.y += speed * 0.6 * dt; overPaint.opacity = Math.max(0.13, Math.min(1, 1 - (speed - 12) / 30)); blades.rotation.z -= speed * dt; bladePaint.opacity = Math.max(0.12, Math.min(1, 1 - (speed - 8) / 22)); }

  // ---------- Instruments ----------
  const board = new THREE.Group();
  board.position.set(0, -0.288, -0.76); board.rotation.x = -0.16; cabin.add(board);
  put(board, box(1.44, 0.8, 0.02), dark, 0, -0.28, -0.012);
  put(board, box(1.3, 0.004, 0.004), grey, 0, -0.118, 0);
  const flat = (options) => new THREE.MeshBasicMaterial({ toneMapped: false, ...options });
  function picture(w, h, draw) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d'), texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    draw(g);
    return { g, texture };
  }
  const R = 0.082, ringShape = (r) => new THREE.TorusGeometry(r + 0.004, 0.006, 10, 48);
  // A round scale from lower left to lower right. frac 0..1
  const START = Math.PI * 0.75, TURN = Math.PI * 1.5;
  function dial(x, title, unit, last, step, small) {
    const paintFace = (g) => {
      g.fillStyle = '#0b0f13'; g.fillRect(0, 0, 256, 256);
      for (let v = 0; v <= last + 1e-6; v += step / small) {
        const a = START + TURN * v / last, big = Math.abs(v / step - Math.round(v / step)) < 0.01, r = big ? 98 : 107;
        g.strokeStyle = big ? '#fff' : '#9fb0bd'; g.lineWidth = big ? 5 : 2.5; g.beginPath();
        g.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.stroke();
        if (big) { g.fillStyle = '#fff'; g.font = 'bold 23px Arial'; g.fillText(v / 100, 128 + Math.cos(a) * 78, 128 + Math.sin(a) * 78); }
      }
      g.fillStyle = '#9fdcff'; g.font = 'bold 22px Arial'; g.direction = language.dir; g.fillText(title, 128, 88, 96);
      g.fillStyle = '#7f909c'; g.font = '16px Arial'; g.direction = 'ltr'; g.fillText(unit, 128, 238);
    };
    const face = picture(256, 256, paintFace);
    put(board, new THREE.CircleGeometry(R, 48), flat({ map: face.texture }), x, 0, 0.001);
    put(board, ringShape(R), grey, x, 0, 0.002);
    const number = picture(128, 48, () => {}), screen = put(board, new THREE.PlaneGeometry(0.056, 0.021), flat({ map: number.texture }), x, -0.04, 0.003);
    screen.renderOrder = 1;
    const needle = put(board, new THREE.PlaneGeometry(0.0055, 0.076).translate(0, 0.026, 0), flat({ color: 0xffd21a }), x, 0, 0.005);
    put(board, new THREE.CircleGeometry(0.008, 20), flat({ color: 0xb8c4cc }), x, 0, 0.006);
    let written = '';
    const set = (value, write) => {
      needle.rotation.z = TURN / 2 - TURN * clamp(value / last, 0, 1.03);         // straight up is the middle of the scale
      const text = String(Math.round(value));
      if (!write || text === written) return;
      written = text;
      const { g, texture } = number;
      g.fillStyle = '#05080a'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#fff'; g.font = 'bold 40px Arial'; g.fillText(text, 64, 26);
      texture.needsUpdate = true;
    };
    set.scale = (newLast, newStep) => { last = newLast; step = newStep; paintFace(face.g); face.texture.needsUpdate = true; };
    return set;
  }
  const speedDial = dial(-0.42, tr`מהירות`, tr`×100 קמ"ש`, SETTINGS.dials.speed, 200, 4);
  const heightDial = dial(-0.215, tr`גובה`, tr`×100 מטר`, SETTINGS.dials.height, 400, 4);

  // The artificial horizon: a picture that slides with the nose and turns with the wings.
  const world = picture(256, 512, (g) => {
    g.fillStyle = '#2f86d6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#8a5a2b'; g.fillRect(0, 256, 256, 256);
    g.fillStyle = '#fff'; g.fillRect(0, 253, 256, 6); g.font = 'bold 17px Arial';
    for (let d = 10; d <= 80; d += 10) for (const s of [-1, 1]) {
      const y = 256 - s * d * 512 / 180, w = d % 20 ? 26 : 46;
      g.fillRect(128 - w, y - 1.5, w * 2, 3);
      if (d % 20 === 0) for (const side of [-1, 1]) g.fillText(d, 128 + side * 64, y);
    }
  });
  world.texture.repeat.y = 0.5;
  const horizon = put(board, new THREE.CircleGeometry(0.094, 48), flat({ map: world.texture }), 0, 0, 0.001);
  put(board, ringShape(0.094), grey, 0, 0, 0.002);
  for (const side of [-1, 1]) put(board, box(0.034, 0.005, 0.001), flat({ color: 0xffd21a }), side * 0.036, 0, 0.004);
  put(board, new THREE.CircleGeometry(0.005, 16), flat({ color: 0xffd21a }), 0, 0, 0.004);

  // The compass: the card turns, the mark on top stays.
  const card = picture(256, 256, (g) => {
    g.fillStyle = '#0b0f13'; g.fillRect(0, 0, 256, 256); g.translate(128, 128);
    for (let d = 0; d < 360; d += 10) {
      g.save(); g.rotate(d * Math.PI / 180);
      g.fillStyle = d % 30 ? '#9fb0bd' : '#fff'; g.fillRect(-1.5, -118, 3, d % 30 ? 8 : 16);
      const letter = { 0: tr`צ`, 90: tr`מז`, 180: tr`ד`, 270: tr`מע` }[d];
      if (letter) { g.fillStyle = d ? '#fff' : '#ff6a5c'; g.font = 'bold 34px Arial'; g.fillText(letter, 0, -80); }
      else if (d % 30 === 0) { g.font = 'bold 20px Arial'; g.fillText(d / 10, 0, -86); }
      g.restore();
    }
  });
  const compass = put(board, new THREE.CircleGeometry(R, 48), flat({ map: card.texture }), 0.215, 0, 0.001);
  put(board, ringShape(R), grey, 0.215, 0, 0.002);
  put(board, new THREE.CircleGeometry(0.011, 3).rotateZ(-Math.PI / 2), flat({ color: 0xffd21a }), 0.215, R - 0.006, 0.004);

  // Fuel and turbo columns, and the light of the landing gear.
  function column(x, title) {
    const label = picture(128, 48, (g) => { g.fillStyle = '#25292d'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#fff'; g.font = 'bold 32px Arial'; g.direction = language.dir; g.fillText(title, 64, 26, 120); });
    put(board, new THREE.PlaneGeometry(0.07, 0.026), flat({ map: label.texture }), x, -0.085, 0.001);
    put(board, new THREE.PlaneGeometry(0.034, 0.134), flat({ color: 0x0b0f13 }), x, 0.003, 0.001);
    const bar = put(board, new THREE.PlaneGeometry(0.026, 0.126).translate(0, 0.063, 0), flat({ color: 0xffffff }), x, -0.06, 0.003);
    return (value, color) => { bar.scale.y = Math.max(value, 0.001); bar.material.color.setHex(color); };
  }
  const fuelColumn = column(0.375, tr`דלק`), turboColumn = column(0.455, tr`טורבו`);
  const lamp = put(board, new THREE.CircleGeometry(0.012, 24), flat({ color: 0x303030 }), 0.54, 0.02, 0.002);
  const gearLabel = picture(128, 48, (g) => { g.fillStyle = '#25292d'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.fillText(tr`גלגלים`, 64, 26, 120); });
  put(board, new THREE.PlaneGeometry(0.07, 0.026), flat({ map: gearLabel.texture }), 0.54, -0.015, 0.001);

  // ---------- The hands ----------
  function hand(side) {
    const group = new THREE.Group();
    put(group, new THREE.SphereGeometry(1, 20, 14), glove, 0, 0, 0.012).scale.set(0.034, 0.042, 0.036);
    for (let i = 0; i < 4; i++) put(group, new THREE.CapsuleGeometry(0.0105, 0.036, 6, 12).rotateZ(Math.PI / 2), glove, -side * 0.004, 0.027 - i * 0.018, -0.022);
    put(group, new THREE.CapsuleGeometry(0.011, 0.03, 6, 12), glove, -side * 0.026, 0.034, -0.004).rotation.set(0.5, 0, side * 0.5);
    const arm = put(group, new THREE.CylinderGeometry(0.036, 0.052, 0.34, 18), sleeve, side * 0.05, -0.13, 0.13);
    arm.rotation.set(-0.85, 0, side * 0.3);
    return group;
  }
  const stick = new THREE.Group(); stick.position.set(0, -0.56, -0.52); cabin.add(stick);
  put(stick, new THREE.CylinderGeometry(0.012, 0.016, 0.24, 14), grey, 0, 0.1);
  put(stick, new THREE.CylinderGeometry(0.019, 0.017, 0.11, 16), black, 0, 0.215);
  put(stick, new THREE.CylinderGeometry(0.006, 0.006, 0.012, 10), paint(0xc0281c), 0.004, 0.275);
  const rightHand = hand(1); rightHand.position.set(0.004, 0.205, 0.012); stick.add(rightHand);
  const lever = new THREE.Group(); lever.position.set(-0.5, -0.5, -0.45); cabin.add(lever);
  put(lever, box(0.02, 0.16, 0.024), grey, 0, 0.08);
  put(lever, new THREE.CapsuleGeometry(0.018, 0.05, 6, 14).rotateZ(Math.PI / 2), black, 0, 0.16);
  const leftHand = hand(-1); leftHand.position.set(0, 0.165, 0.012); lever.add(leftHand);

  // ---------- Every frame inside ----------
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), way = new THREE.Quaternion();
  let wait = 0, leanX = 0, leanZ = 0;
  function show(dt, flight, { fuel, charge, boosting, gear, axisPitch, axisRoll }) {
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    const write = (wait -= dt) <= 0; if (write) wait = 0.12;
    speedDial(flight.speed * 3.6, write); heightDial(plane.position.y, write);
    horizon.rotation.z = -euler.z; world.texture.offset.y = 0.25 + euler.x / Math.PI;
    compass.rotation.z = -euler.y;
    fuelColumn(fuel, fuel <= 0.1 ? 0xff4438 : fuel <= 0.25 ? 0xffb02e : 0x5fd38a);
    turboColumn(charge, boosting > 0.3 ? 0xff9a2e : 0x46c8ff);
    lamp.material.color.setHex({ down: 0x3dff7c, moving: 0xffb02e, up: 0x3a4046 }[gear]);
    leanX = damp(leanX, axisPitch, 9, dt); leanZ = damp(leanZ, axisRoll, 9, dt);
    stick.rotation.set(leanX * 0.2, 0, leanZ * 0.24);
    lever.rotation.x = 0.35 - flight.throttle * 0.75;
    const day = daylight.value, lift = 1 + 4 * parts.glasses(); light.intensity = 3.2 * day * lift; sky.intensity = (0.1 + 1.4 * Math.min(1, day)) * lift;   // dim at night, the dials shine by themselves
    light.position.copy(sun).applyQuaternion(way.copy(plane.quaternion).invert());                      // the sun moves through the cockpit
  }
  function draw() {
    if (!shown) return;
    view.aspect = camera.aspect;
    const half = Math.atan(Math.max(Math.tan(SETTINGS.cabin.fov * Math.PI / 360), SETTINGS.cabin.sides / 0.75 / view.aspect));
    view.fov = half * 360 / Math.PI; view.updateProjectionMatrix();
    const clear = renderer.autoClear;
    renderer.autoClear = false; renderer.clearDepth();
    renderer.render(cabin, view);
    renderer.autoClear = clear;
  }

  return { SETTINGS, look, suit, spin, next, reset, update, draw, get inside() { return shown; }, get name() { return SETTINGS.list[chosen].id; } };
};
