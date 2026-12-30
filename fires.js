// Fires on buildings: a missile that hits a wall starts one. They stay until water puts them out (see tanker.js).
// The flames and the smoke move by themselves in the graphics card; here only their places and sizes are kept.
window.createFires = function createFires(parts) {
  'use strict';
  const { scene, city, missiles, explosion, speed, money, landing, clouds } = parts;
  const { clamp, damp } = THREE.MathUtils;

  // ---------- All settings ----------
  const SETTINGS = {
    most: 8,                        // fires at the same time
    first: 0.3, grow: 150,          // size of a new fire (1 = the biggest), seconds until it is the biggest
    spread: { size: 0.7, after: 35, reach: 45, first: 0.2 }, // a big fire can light one building next to it: seconds, metres
    cost: 30,                       // dollars for each fire that my missile started
    prize: [60, 240],               // dollars for putting out a fire: always, and more for a big one
    lowest: 4,                      // things lower than this do not burn, metres
    same: 25,                       // a second hit this close feeds the same fire, metres
    wet: 20,                        // seconds without growing after water reached it
    reach: [14, 8], water: 0.1      // how near the water must land, metres (more for a big fire), and how much one blob puts out
  };
  const TEXT = {
    first: tr`הבניין עולה באש! מטוס הכיבוי מהחנות יכול לכבות אותו`, spread: tr`האש התפשטה לבניין ליד`, cost: tr`שריפה`,
    out: tr`כיבית שריפה`, all: tr`כל השריפות כובו!`
  };
  const FLAMES = 30, SMOKES = 38, EACH = FLAMES + SMOKES, MARKS = 40;
  const between = (a, b) => a + Math.random() * (b - a), vector = () => new THREE.Vector3();
  const { cards, show, time } = missiles.drawing;

  let list = [], told = false;      // each: { solid, position, out (away from the wall), size, biggest, ... }
  const box = document.getElementById('fires'), count = box.querySelector('b');

  // ---------- Flames and smoke ----------
  // Every card starts again and again at the fire. center: where, along: size, how visible, 1 = flame.
  const WIND = 'vec3(1.0, 0.0, -0.35)';
  const smoke = cards(SETTINGS.most * SMOKES, {
    shape: `
      float power = along.x, turn = fract(time / life + info.y); vAge = turn; age = power > 0.0 ? turn * life : -1.0; size = 0.0;
      float slow = age * (1.0 - 0.014 * age), other = fract(info.y * 57.31);
      vec3 at = center + vec3(0.0, 1.0 + slow * (9.0 + 8.0 * power), 0.0) + ${WIND} * (0.1 * age + 0.13 * age * age)
        + vec3(sin(other * 40.0 + age * 0.5), 0.0, cos(other * 31.0 + age * 0.4)) * (0.6 + 0.3 * age) * (0.5 + power);
      p = viewMatrix * vec4(at, 1.0); vFar = -p.z; a = vec2(cos(other * 6.3 + age * 0.15), sin(other * 6.3 + age * 0.15));
      float wide = (1.6 + 2.4 * power) + age * (0.75 + 0.95 * power); vSeed = other; vSeen = along.y * (0.55 + 0.45 * power);`,
    color: `
      vec2 at = vAt * 0.21 + vec2(vSeed * 7.3, vSeed * 3.1 + vAge * 0.4);
      float n = texture2D(noise, at).r * 0.65 + texture2D(noise, at * 2.7 + 0.37).r * 0.35;
      float cover = smoothstep(1.0, 0.35, r + (0.5 - n) * 1.5) * smoothstep(1.0, 0.8, r) * 0.95 * vSeen;
      cover *= smoothstep(0.0, 0.05, vAge) * (1.0 - smoothstep(0.42, 1.0, vAge)) * smoothstep(0.0, 4.0, wall - vFar) * smoothstep(5.0, 45.0, vFar);
      if (cover < 0.003) discard;
      vec3 color = mix(vec3(0.03, 0.028, 0.03), vec3(0.34, 0.33, 0.34), n * n * (0.6 + 0.6 * vAge) * (0.75 + 0.5 * vAt.y));
      color += vec3(0.8, 0.17, 0.015) * smoothstep(0.09, 0.0, vAge) * n;                        // lit by the fire below
      color = mix(vec3(0.62, 0.74, 0.9), color, exp(-vFar / 14000.0));`
  }, THREE.OneMinusSrcAlphaFactor);
  const flame = cards(SETTINGS.most * FLAMES, {
    shape: `
      float power = along.x, turn = fract(time / life + info.y), other = fract(info.y * 57.31); vAge = turn; age = power > 0.0 ? turn * life : -1.0; size = 0.0;
      vec3 at = center + vec3(0.0, turn * (3.0 + 9.0 * power) * (0.6 + 0.8 * other), 0.0) + ${WIND} * turn * turn * 1.6;
      p = viewMatrix * vec4(at, 1.0); vFar = -p.z; a = vec2(cos(other * 6.3 + age), sin(other * 6.3 + age));
      float wide = max((1.1 + 2.3 * power) * (0.75 + 0.5 * other) * (1.0 - 0.55 * turn), vFar * 0.0016 * power); vSeed = other; vSeen = along.y;`,
    color: `
      vec2 at = vAt * 0.2 + vec2(vSeed * 7.3, vSeed * 3.1 - time * 0.12);
      float n = texture2D(noise, at).r * 0.6 + texture2D(noise, at * 2.7 + 0.37).r * 0.4;
      float hot = smoothstep(0.15, 0.85, n * 1.25 - r * 0.45 + 0.2 - vAge * 0.35);
      float cover = smoothstep(1.0, 0.4, r + (0.5 - n) * 1.7) * smoothstep(1.0, 0.8, r) * smoothstep(0.0, 0.12, vAge) * (1.0 - smoothstep(0.45, 1.0, vAge)) * vSeen;
      cover *= smoothstep(-1.0, 1.0, wall - vFar) * smoothstep(3.0, 12.0, vFar);
      if (cover < 0.003) discard;
      vec3 color = mix(vec3(1.7, 0.2, 0.012), vec3(5.6, 2.3, 0.3), hot * hot);`
  }, THREE.OneMinusSrcAlphaFactor);
  for (const one of [smoke, flame]) { // how much of it is seen: behind a cloud it fades
    const { material } = one.mesh;
    for (const kind of ['vertexShader', 'fragmentShader']) material[kind] = material[kind].replace('varying vec2 vAt;', 'varying float vSeen; varying vec2 vAt;');
  }
  // A flame is drawn a little in front of its wall, so the wall does not cut it.
  smoke.mesh.material.uniforms.life = { value: 17 }; flame.mesh.material.uniforms.life = { value: 1.15 };
  flame.mesh.material.fragmentShader = flame.mesh.material.fragmentShader.replace('if (wall < vFar) discard;', 'if (wall < vFar - 1.0) discard;').replace('uniform sampler2D', 'uniform float time; uniform sampler2D');
  show(smoke.mesh, 1003); show(flame.mesh, 1004);
  const seeds = Array.from({ length: SETTINGS.most * EACH }, () => [between(-1, 1), between(-1, 1), between(0, 1)]);
  for (const [one, each] of [[smoke, SMOKES], [flame, FLAMES]]) for (let i = 0; i < SETTINGS.most * each; i++) one.data.info.array.set([0, (i % each + Math.random() * 0.8) / each], i * 2);

  // ---------- Black marks on the walls, and the light of the fire around it ----------
  // A box around each place; the color goes on everything inside it, whatever its shape is.
  const marks = [], shape = new THREE.BoxGeometry(2, 2, 2), boxes = new THREE.InstancedBufferGeometry(), data = {};
  boxes.index = shape.index; boxes.setAttribute('position', shape.attributes.position);
  for (const [name, size] of [['place', 4], ['look', 3]]) boxes.setAttribute(name, data[name] = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * size), size).setUsage(THREE.DynamicDrawUsage));
  boxes.instanceCount = 0;
  const paint = new THREE.Mesh(boxes, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { time, noise: { value: explosion.noise }, worldDepth: speed.uniforms.depth, worldSize: speed.uniforms.screen, near: speed.uniforms.near, far: speed.uniforms.far },
    vertexShader: `
      attribute vec4 place; attribute vec3 look; varying vec4 vPlace; varying vec3 vLook, vWorld; varying float vFar;
      void main() {
        vPlace = place; vLook = look; vWorld = place.xyz + position * place.w * 2.2;
        vec4 p = viewMatrix * vec4(vWorld, 1.0); vFar = -p.z; gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D noise, worldDepth; uniform vec2 worldSize; uniform float near, far, time;
      varying vec4 vPlace; varying vec3 vLook, vWorld; varying float vFar;
      void main() {
        float d = texture2D(worldDepth, gl_FragCoord.xy / worldSize).r, wall = near * far / (far - (far - near) * d);
        vec3 at = (cameraPosition + (vWorld - cameraPosition) * (wall / vFar) - vPlace.xyz) / vPlace.w;
        float around = length(at); if (around > 2.2) discard;
        vec2 q = vec2(at.x + at.z, at.y) * 0.35 + vLook.z;
        float n = texture2D(noise, q).r * 0.6 + texture2D(noise, q * 3.1).r * 0.4;
        vec3 up = vec3(at.x, (at.y - 0.35) * (at.y > 0.35 ? 0.6 : 1.25), at.z);             // soot goes up
        float soot = smoothstep(1.0, 0.25, length(up) + (0.5 - n) * 0.8) * 0.88 * vLook.x;
        float flicker = 0.8 + 0.14 * sin(time * 13.0 + vLook.z * 9.0) + 0.1 * sin(time * 23.0 + vLook.z * 5.0);
        vec3 glow = vec3(0.85, 0.3, 0.05) * pow(max(0.0, 1.0 - around / 2.2), 2.2) * vLook.y * flicker;
        gl_FragColor = vec4(glow + soot * 0.018, soot);
      }`
  }));
  paint.frustumCulled = false; paint.renderOrder = -5; paint.layers.set(2); scene.add(paint);

  // ---------- Starting ----------
  const spot = vector(), away = vector();
  // place: where the wall was reached. Returns the fire, or null when nothing new burns.
  function light(place, solid, first) {
    if (!solid || solid.h < SETTINGS.lowest || list.length >= SETTINGS.most) return null;
    // Move out of the building, sideways or up, whatever is closer.
    const position = place.clone();
    away.set(place.x - solid.x, 0, place.z - solid.z);
    if (solid.shape) away.normalize();
    else { // the side of the box that is closest
      const cos = Math.cos(solid.angle), sin = Math.sin(solid.angle), u = away.x * cos - away.z * sin, v = away.x * sin + away.z * cos;
      if (Math.abs(u) - solid.w / 2 > Math.abs(v) - solid.d / 2) away.set(cos, 0, -sin).multiplyScalar(Math.sign(u) || 1); else away.set(sin, 0, cos).multiplyScalar(Math.sign(v) || 1);
    }
    if (position.y > solid.h - 1) { position.y = solid.h; away.set(0, 1, 0); }
    position.y = clamp(position.y, 2, solid.h);
    const mark = { x: position.x, y: position.y, z: position.z, r: 3, soot: 0, glow: 0, seed: Math.random() * 9 };
    if (marks.length >= MARKS) marks.splice(marks.findIndex((m) => !m.fire), 1);
    const fire = { solid, position, out: away.clone(), size: first, shown: 0, biggest: first, wet: 0, big: 0, spread: false, seen: 1, hidden: false, mark };
    mark.fire = fire; marks.push(mark); list.push(fire);
    return fire;
  }
  // A missile reached a wall.
  function hit(place, solid) {
    if (!solid || solid.h < SETTINGS.lowest) return null;
    const near = list.find((f) => f.solid === solid && f.position.distanceTo(place) < SETTINGS.same);
    if (near) { near.size = Math.min(1, near.size + 0.2); return near; }
    const fire = light(place, solid, SETTINGS.first);
    if (!fire) return null;
    if (money.amount > 0) money.pay(TEXT.cost, -Math.min(SETTINGS.cost, money.amount));
    if (!told) { told = true; landing.say(TEXT.first, 6); }
    return fire;
  }
  // The closest building that does not burn yet. The new fire starts on the side that looks at the old one.
  function spreadFrom(fire) {
    const { x, y, z } = fire.position, { reach, first } = SETTINGS.spread;
    for (let far = 4; far <= reach; far += 1.5) for (let i = 0; i < 24; i++) {
      const a = (i + fire.mark.seed) * Math.PI / 12;
      spot.set(x + Math.cos(a) * far, Math.min(y, 6), z + Math.sin(a) * far);
      const solid = city.solidAt(spot, 0.2);
      if (!solid || solid === fire.solid || solid.h < SETTINGS.lowest || list.some((f) => f.solid === solid)) continue;
      spot.set(x + Math.cos(a) * (far - 1.5), Math.min(y, solid.h), z + Math.sin(a) * (far - 1.5));
      const child = light(spot, solid, first);
      if (child) { child.spread = true; landing.say(TEXT.spread, 3); }
      return child;
    }
    return null;
  }

  // Water landed here. amount: part of a full tank. Returns true if it reached a fire.
  const reachOf = (fire) => SETTINGS.reach[0] + SETTINGS.reach[1] * fire.size;
  function pour(place, amount) {
    let reached = false;
    for (const fire of list) {
      const wide = reachOf(fire), d = Math.hypot(place.x - fire.position.x, place.z - fire.position.z);
      if (d > wide * 1.6) continue;
      fire.size -= amount * Math.min(1, 1.6 - d / wide); fire.wet = SETTINGS.wet; reached = true;
    }
    return reached;
  }

  // ---------- Every frame ----------
  let looked = 0, shown = -1;
  // Fires are drawn after the clouds: one that is behind a cloud has to fade by itself.
  function behindCloud(camera, { position }) {
    if (camera.position.y < 500) return false;
    for (let i = 1; i < 24; i++) if (clouds.inside(spot.lerpVectors(camera.position, position, i / 24))) return true;
    return false;
  }
  function update(dt, camera) {
    for (const fire of [...list]) {
      fire.wet -= dt;
      if (fire.wet <= 0) fire.size = Math.min(1, fire.size + dt / SETTINGS.grow * (1 - SETTINGS.first));
      fire.biggest = Math.max(fire.biggest, fire.size);
      if (fire.size <= 0.05) { // out
        list.splice(list.indexOf(fire), 1); fire.mark.fire = null;
        const [always, more] = SETTINGS.prize;
        money.pay(TEXT.out, Math.round((always + more * fire.biggest) / 5) * 5);
        for (let i = 0; i < 14; i++) explosion.puff(spot.set(between(-5, 5), between(-2, 4), between(-5, 5)).add(fire.position), away.set(between(-2, 2), between(6, 13), between(-2, 2)), 0.75, 0.6, between(3, 5));
        if (!list.length) landing.say(TEXT.all, 4);
        continue;
      }
      fire.big = fire.size > SETTINGS.spread.size ? fire.big + dt : 0;
      if (!fire.spread && fire.big > SETTINGS.spread.after && list.length < SETTINGS.most) { fire.spread = true; spreadFrom(fire); }
      fire.shown = damp(fire.shown, fire.size, 1.6, dt);
    }
    if (list.length) { looked = (looked + 1) % list.length; list[looked].hidden = behindCloud(camera, list[looked]); }
    for (const fire of list) { fire.seen = damp(fire.seen, fire.hidden ? 0 : 1, 6, dt); fire.far = fire.position.distanceToSquared(camera.position); }

    draw();
    if (list.length !== shown) { shown = list.length; count.textContent = shown; box.hidden = !shown; }
  }
  function draw() {
    smoke.mesh.visible = flame.mesh.visible = list.length > 0;
    if (list.length) {
      const order = [...list].sort((a, b) => b.far - a.far);              // far ones first
      for (let f = 0; f < SETTINGS.most; f++) {
        const fire = order[f];
        for (const [one, each, from] of [[smoke, SMOKES, 0], [flame, FLAMES, SMOKES]]) for (let i = 0; i < each; i++) {
          const off = one === smoke ? 1.5 + 4 * (fire ? fire.shown : 0) : 1.2;       // the smoke leaves the wall
          const k = f * each + i, { center, along } = one.data;
          if (!fire) { along.array[k * 3] = 0; continue; }
          const [u, v, w] = seeds[f * EACH + from + i], { position: p, out, shown: size } = fire, wide = 1.5 + 5 * size, flat = out.y > 0.5;
          // Along the wall on a side, all around on a roof.
          center.array[k * 3] = p.x + out.x * off + (flat ? u : -out.z * u) * wide;
          center.array[k * 3 + 1] = p.y - (flat ? 0 : 1.5 + 2 * size * w);
          center.array[k * 3 + 2] = p.z + out.z * off + (flat ? v : out.x * u) * wide;
          along.array[k * 3] = Math.max(0.03, size); along.array[k * 3 + 1] = fire.seen * Math.min(1, size * 6);
        }
      }
      for (const one of [smoke, flame]) { one.data.center.needsUpdate = one.data.along.needsUpdate = true; }
    }
    marks.forEach((m, i) => {
      if (m.fire) { m.r = 4 + 8 * m.fire.biggest; m.soot = Math.min(1, m.soot + 0.01); m.glow = m.fire.shown * 0.75 + 0.2; } else m.glow *= 0.95;
      data.place.array.set([m.x, m.y, m.z, m.r], i * 4); data.look.array.set([m.soot, m.glow, m.seed], i * 3);
    });
    boxes.instanceCount = marks.length; paint.visible = marks.length > 0;
    if (marks.length) data.place.needsUpdate = data.look.needsUpdate = true;
  }
  // Only a full "start over" removes the fires and the marks.
  function clear() { list = []; marks.length = 0; told = false; draw(); }

  return { SETTINGS, TEXT, hit, light, pour, wide: reachOf, update, clear, get list() { return list; }, get marks() { return marks; } };
};
