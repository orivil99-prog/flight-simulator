// Missiles: they leave from under the wing, fly to the locked drone (or straight ahead) and leave a white trail.
// They reload by themselves from the stock on the plane. The stock is filled only at the airport.
window.createMissiles = function createMissiles(scene, plane, parts) {
  'use strict';
  const { crates, drones, reds, explosion, speed, solidAt, burn, foes } = parts;       // burn: a missile reached a building (see fires.js)

  // ---------- All settings ----------
  const SETTINGS = {
    ammo: 1,               // how many can be ready
    stock: 8,              // how many the plane carries, the ready ones included
    fill: 8,               // seconds to fill an empty stock at the airport (never more than 1 for each missile)
    reload: 6,             // seconds for each missile
    speed: 2000 / 3.6,     // m/s
    push: 3.2,             // how quickly it gets there
    turn: 1.7,             // the sharpest turn, radians per second
    straight: 0.18,        // seconds before it starts to turn
    life: 8,               // seconds
    touch: 7,              // explodes this close to a drone, metres
    smoke: 5,              // seconds that the trail stays
    from: [2.7, -0.75, 0.2] // where they leave the plane (another place in every plane, see hangar.js)
  };
  const LAYER = 2, MINE = 12, MOST = 64, PUFFS = 3000, GAP = 8, LENGTH = 3.4;
  const vector = () => new THREE.Vector3();

  // ---------- Shape (the nose points to -Z) ----------
  function body() {
    const white = new THREE.Color(0xe9ebea), dark = new THREE.Color(0x2b2e31), yellow = new THREE.Color(0xe6ad00), position = [], normal = [], color = [];
    const put = (geometry, paint) => {
      const flat = geometry.toNonIndexed();
      position.push(...flat.attributes.position.array); normal.push(...flat.attributes.normal.array);
      for (let i = 0; i < flat.attributes.position.count; i++) color.push(paint.r, paint.g, paint.b);
    };
    const tube = (front, back, z, long, paint) => put(new THREE.CylinderGeometry(front, back, long, 14).rotateX(-Math.PI / 2).translate(0, 0, z), paint);
    tube(0.13, 0.13, 0.25, 2.5, white); tube(0.02, 0.13, -1.3, 0.6, dark); tube(0.133, 0.133, -0.75, 0.12, yellow); tube(0.1, 0.12, 1.6, 0.2, dark);
    for (let i = 0; i < 4; i++) for (const [z, wide, long] of [[1.2, 0.36, 0.5], [-0.5, 0.24, 0.28]])
      put(new THREE.BoxGeometry(wide, 0.02, long).translate(0.12 + wide / 2, 0, z).rotateZ(Math.PI / 4 + i * Math.PI / 2), white);
    const geometry = new THREE.BufferGeometry();
    for (const [name, list] of [['position', position], ['normal', normal], ['color', color]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return geometry;
  }
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2 });
  speed.hideBehindWorld(paint);
  const bodies = new THREE.InstancedMesh(body(), paint, MOST);
  const show = (mesh, order) => { mesh.frustumCulled = false; mesh.layers.set(LAYER); mesh.renderOrder = order; scene.add(mesh); };
  show(bodies, 1002);
  // The unicorn shoots stars.
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? 0.42 : 1; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const starPaint = new THREE.MeshStandardMaterial({ color: 0xffd23c, roughness: 0.25, metalness: 0.5, emissive: 0xff9a2a, emissiveIntensity: 0.9 });
  speed.hideBehindWorld(starPaint);
  const stars = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(star, { depth: 0.24, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }).translate(0, 0, -0.12), starPaint, MOST);
  show(stars, 1002);

  // ---------- Smoke and flame: soft cards, stretched along the flight ----------
  // Each puff is written once; the graphics card lets it grow and fade.
  function cards(count, fragment, blendDst, life = SETTINGS.smoke) {
    const geometry = new THREE.InstancedBufferGeometry(), data = {};
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, size] of [['center', 3], ['along', 3], ['info', 2]])     // info: time of birth, random number
      geometry.setAttribute(name, data[name] = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < count; i++) data.info.array[i * 2] = -1e6;
    geometry.instanceCount = count;
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst,
      uniforms: { time, daylight: explosion.daylight, noise: { value: explosion.noise }, life: { value: life }, worldDepth: speed.uniforms.depth, worldSize: speed.uniforms.screen, near: speed.uniforms.near, far: speed.uniforms.far },
      vertexShader: `
        attribute vec3 center, along; attribute vec2 info; uniform float time, life;
        varying vec2 vAt; varying float vAge, vFar, vSeed;
        void main() {
          float age = time - info.x; vAge = age / life; vSeed = info.y; vAt = position.xy;
          vec4 p = viewMatrix * vec4(center, 1.0); vFar = -p.z;
          vec3 d = mat3(viewMatrix) * along; float size = length(d.xy);
          vec2 a = size > 1.0e-4 ? d.xy / size : vec2(1.0, 0.0);
          ${fragment.shape}
          p.xy += a * position.x * (wide + size) + vec2(-a.y, a.x) * position.y * wide;
          gl_Position = age < 0.0 || vAge > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform sampler2D worldDepth, noise; uniform vec2 worldSize; uniform float near, far, daylight;
        varying vec2 vAt; varying float vAge, vFar, vSeed;
        void main() {
          float r = length(vAt); if (r > 1.0) discard;
          float d = texture2D(worldDepth, gl_FragCoord.xy / worldSize).r, wall = near * far / (far - (far - near) * d);
          if (wall < vFar) discard;
          ${fragment.color}
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);
        }`
    });
    const mesh = new THREE.Mesh(geometry, material);
    return { mesh, data, touch() { for (const name in data) data[name].needsUpdate = true; } };
  }
  const time = { value: 0 }, drawing = { cards, show, time };
  const smoke = cards(PUFFS, {
    shape: 'float wide = max(0.5 + 2.6 * (1.0 - exp(-age * 0.8)), vFar * 0.0016);',
    color: `
      vec2 at = vAt * vec2(0.3, 0.2) + vSeed * vec2(7.3, 3.1);
      float n = texture2D(noise, at).r * 0.65 + texture2D(noise, at * 2.6).r * 0.35;
      float cover = smoothstep(1.0, 0.3, r + (0.5 - n) * 0.9) * 0.62 * (1.0 - smoothstep(0.25, 1.0, vAge)) * smoothstep(4.0, 26.0, vFar) * exp(-vFar / 7000.0);
      vec3 color = daylight * mix(vec3(0.62, 0.7, 0.8), vec3(1.7, 1.62, 1.5), smoothstep(0.25, 0.8, n));
      if (vSeed > 1.0) color = mix(vec3(1.5, 0.22, 0.85), vec3(2.0, 1.1, 1.5), smoothstep(0.3, 0.75, n));                         // a star leaves pink`
  }, THREE.OneMinusSrcAlphaFactor);
  const flame = cards(MOST, {
    shape: 'float wide = max(0.42, vFar * 0.0042) * (0.9 + 0.2 * sin(time * 90.0 + vSeed * 9.0));',
    color: 'float cover = pow(1.0 - r, 1.6); vec3 color = mix(vec3(6.0, 1.7, 0.3), vec3(14.0, 11.0, 7.0), smoothstep(0.6, 0.1, r)); if (vSeed > 1.0) color = mix(vec3(5.0, 0.6, 2.6), vec3(12.0, 9.0, 10.0), smoothstep(0.6, 0.1, r));'
  }, THREE.OneFactor);
  show(smoke.mesh, 1003); show(flame.mesh, 1005);

  // ---------- Firing and reloading ----------
  let flying = [], stock = SETTINGS.stock, ammo = SETTINGS.ammo, loading = 0, filling = 0, heavy = 0, side = 1, next = 0, written = 0;
  const forward = vector(), aim = vector(), axis = vector(), now = vector(), step = vector(), spot = vector();
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion(), AXLE = new THREE.Vector3(0.25, 0.3, 1).normalize(), ONE = new THREE.Vector3(1, 1, 1), BIG = new THREE.Vector3(2.1, 2.1, 1.6), HUGE = new THREE.Vector3(4.2, 4.2, 3), HEAD = new THREE.Vector3(1.3, 1.3, 1), AHEAD = new THREE.Vector3(0, 0, -1), NOTHING = new THREE.Matrix4().makeScale(0, 0, 0);

  // target = the locked drone, or null for a straight shot.
  // n: the second, third... of missiles that leave together (see the heavy fighter in hangar.js).
  // special: a missile of a special weapon does not use the stock (see arsenal.js).
  function fire(target, planeSpeed, n = 0, special = null) {
    const big = heavy > 0 && !special;                                          // one from a purple crate goes first (see supply.js)
    if ((ammo < 1 && !big && !special) || flying.filter((m) => !m.show && !m.rocket && !m.head).length >= MINE || flying.length >= MOST) return false;
    if (big) heavy--; else if (!special) { ammo--; stock--; }
    side = -side;
    forward.copy(AHEAD).applyQuaternion(plane.quaternion);
    flying.push({
      position: new THREE.Vector3(side * SETTINGS.from[0] * (n > 1 ? 0.3 : 1), SETTINGS.from[1] - (n > 1 ? 0.5 : 0), SETTINGS.from[2]).applyQuaternion(plane.quaternion).add(plane.position),
      way: forward.clone(), speed: planeSpeed, drop: 3.5, target, age: 0, gap: 0, seed: Math.random() + (SETTINGS.magic ? 1 : 0), magic: SETTINGS.magic, power: big ? 150 : SETTINGS.power, reach: big ? 40 : undefined, heavy: big, ...special
    });
    return true;
  }
  // A missile of a friend: only a picture that flies like his. His own browser decides what it hits.
  function showMissile(position, way, planeSpeed, target, from, magic = false, special = null) {
    if (flying.length < MOST) flying.push({ position, way, speed: planeSpeed, drop: 3.5, target, age: 0, gap: 0, seed: Math.random() + (magic ? 1 : 0), show: true, from, magic, ...special });
  }
  const addFlying = (m) => { if (flying.length < MOST) flying.push({ drop: 0, age: 0, gap: 0, seed: Math.random(), ...m }); };   // the heads of the fleet missile
  // A small rocket that flies straight (see gunship.js). power: how much it takes from a boat. reach: people on the ground this near.
  const ROCKET = { speed: 420, push: 4, life: 3.2, burn: 1.0, touch: 5, bullets: 2, size: new THREE.Vector3(0.62, 0.62, 0.5) };
  function rocket(position, way, planeSpeed, { show, power, reach }) {
    if (flying.length < MOST) flying.push({ position, way, speed: planeSpeed + 40, drop: 0, target: null, age: 0, gap: 0, seed: Math.random(), show, rocket: true, power, reach });
  }
  const alive = (m) => (m.target.decoy ? !m.target.gone : m.show ? !m.target.gone && !m.target.crashed : drones.list.includes(m.target) || reds.targets.includes(m.target) || foes.list.includes(m.target));
  const places = () => Math.min(SETTINGS.ammo, stock);      // the last missiles cannot fill every place
  function reset() { stock = SETTINGS.stock; heavy = 0; ammo = places(); loading = filling = 0; flying = []; smoke.data.info.array.fill(-1e6); smoke.touch(); }

  function puff(position, way, birth, magic) {
    position.toArray(smoke.data.center.array, next * 3);
    way.toArray(smoke.data.along.array, next * 3);
    for (let i = 0; i < 3; i++) smoke.data.along.array[next * 3 + i] *= GAP * 0.8;
    smoke.data.info.array.set([birth, Math.random() + (magic ? 1.001 : 0)], next * 2);
    next = (next + 1) % PUFFS; written++;
  }

  // Returns the drones that were hit in this frame.
  function update(dt) {
    time.value += dt; written = 0;
    const down = [];
    if (ammo < places()) {
      loading += dt / SETTINGS.reload;
      if (loading >= 1) { ammo++; loading = ammo < places() ? loading - 1 : 0; }
    } else { ammo = places(); loading = 0; }

    for (const m of flying) {
      m.age += dt;
      m.speed = m.rocket ? THREE.MathUtils.damp(m.speed, ROCKET.speed, ROCKET.push, dt) : THREE.MathUtils.damp(m.speed, m.top || SETTINGS.speed, m.top ? 1.6 : SETTINGS.push, dt);   // top, bend, last, hit: a missile of a ship (see threat.js)
      const touch = m.rocket ? ROCKET.touch : SETTINGS.touch;
      if (m.target && !alive(m)) m.target = null;
      const turning = m.bend ? m.bend : m.show || foes.list.includes(m.target) ? foes.turn : m.turns || SETTINGS.turn;
      if (m.dizzy) m.way.applyAxisAngle(m.dizzy, 1.3 * dt).normalize();   // jammed: it flies in circles (see threat.js)
      if (m.guide) { m.guide(m, dt); if (m.gone) continue; }
      else if (m.target && m.age > SETTINGS.straight) {
        // Aim at the place where the drone will be when the missile gets there.
        const { position, velocity } = m.target;
        let wait = position.distanceTo(m.position) / m.speed;
        for (let i = 0; i < 3; i++) wait = aim.copy(position).addScaledVector(velocity, wait).distanceTo(m.position) / m.speed;
        aim.sub(m.position).normalize();
        const angle = m.way.angleTo(aim);
        if (angle > 1e-5) m.way.applyAxisAngle(axis.crossVectors(m.way, aim).normalize(), Math.min(angle, turning * dt)).normalize();
      }
      now.copy(m.position).addScaledVector(m.way, m.speed * dt);
      m.drop *= Math.exp(-4 * dt); now.y -= m.drop * dt;

      const foe = m.show || m.fooled || m.cruise ? null : foes.touched(m.position, now, touch), drone = foe || m.show || m.cruise ? null : drones.touched(m.position, now, touch), boat = foe || drone || m.show || m.cruise ? null : reds.missile(m.position, now, m.power);
      if (m.fooled && m.target && now.distanceTo(m.target.position) < SETTINGS.touch + 4) { // it followed a flare
        m.gone = m.target.gone = true; explosion.burst(m.target.position, axis.copy(m.target.velocity), false);
      } else if (foe && m.rocket) {
        m.gone = true; for (let i = 0; i < ROCKET.bullets; i++) foes.struck(foe, false);
        explosion.burst(foe.position, axis.copy(foe.velocity), 'rocket');
      } else if (foe) {
        m.gone = true; foes.struck(foe, true); if (m.heavy) foes.struck(foe, true);
        explosion.burst(foe.position, axis.copy(foe.velocity).addScaledVector(m.way, 25), true);
      } else if (m.show && m.target && now.distanceTo(m.target.position) < SETTINGS.touch + 4) {
        m.gone = true; explosion.burst(m.target.position, axis.copy(m.target.velocity).addScaledVector(m.way, 25), true); if (m.hit) m.hit();
      } else if (!m.show && !m.fooled && !m.cruise && crates.missile(m.position, now)) { m.gone = true;
      } else if (drone) {
        m.gone = true; down.push(drone);
        explosion.burst(drone.position, axis.copy(drone.velocity).addScaledVector(m.way, 25), true);
      } else if (boat) {
        m.gone = true; now.copy(boat.place);
        explosion.burst(now, axis.set(0, 6, 0), m.rocket ? 'rocket' : false); if (m.head) { now.y += 7; explosion.burst(now, axis.set(0, 14, 0), true); }
      } else {
        // Buildings and the ground, in short steps, so that nothing is skipped.
        const parts = Math.ceil(m.speed * dt / 6);
        step.subVectors(now, m.position).divideScalar(parts); spot.copy(m.position);
        for (let i = 0; i < parts && !m.gone; i++) {
          spot.add(step);
          const solid = spot.y < 0.3 ? null : solidAt(spot, 0.3);
          if (spot.y < 0.3 || solid) {
            m.gone = true; now.copy(spot).sub(step); now.y = Math.max(now.y, 0.5);
            explosion.burst(now, axis.set(0, 6, 0), m.rocket ? 'rocket' : false);
            if (solid) { if (!m.rocket && !m.enemy) burn(now, solid); } else if (!m.show) reds.blast(now, m.power, m.reach);
          }
        }
        if (m.age > (m.rocket ? ROCKET.life : m.last || SETTINGS.life)) m.gone = true;
      }
      if (m.gone && m.heavy && m.age <= SETTINGS.life) crates.blow(now, true);
      const long = now.distanceTo(m.position);
      for (; m.gap < long; m.gap += GAP) if (!m.rocket || (m.age < ROCKET.burn && m.age > 0.16)) puff(spot.lerpVectors(m.position, now, m.gap / long).addScaledVector(m.way, -LENGTH / 2), m.way, time.value - dt * (1 - m.gap / long), m.magic);
      if (m.gone && m.magic && m.age <= SETTINGS.life) { const hit = foe || drone || (m.show && m.target); drawing.confetti?.(hit ? hit.position : now, hit ? hit.velocity : null); }
      m.gap -= long;
      m.position.copy(now);
    }
    flying = flying.filter((m) => !m.gone);
    if (written) smoke.touch();

    for (let i = 0; i < MOST; i++) {
      const m = flying[i];
      if (m) turn.setFromUnitVectors(AHEAD, m.way);
      bodies.setMatrixAt(i, m && !m.magic ? matrix.compose(m.position, turn, m.cruise ? HUGE : m.head ? HEAD : m.rocket ? ROCKET.size : m.heavy ? BIG : ONE) : NOTHING);
      if (m && m.magic) stars.setMatrixAt(i, matrix.compose(m.position, turn.multiply(spin.setFromAxisAngle(AXLE, m.age * 9 + m.seed * 6)), ONE)); else stars.setMatrixAt(i, NOTHING);
      if (m) {
        spot.copy(m.position).addScaledVector(m.way, (-LENGTH / 2 - 0.9) * (m.cruise ? 2.6 : 1)).toArray(flame.data.center.array, i * 3);
        spot.copy(m.way).multiplyScalar(1.5).toArray(flame.data.along.array, i * 3);
      }
      flame.data.info.array.set([m && (!m.rocket || m.age < ROCKET.burn) ? time.value : -1e6, m ? m.seed : 0], i * 2);
    }
    bodies.instanceMatrix.needsUpdate = stars.instanceMatrix.needsUpdate = true; flame.touch();
    meter();
    return down;
  }

  // ---------- The meter ----------
  const box = document.getElementById('missiles'), icons = box.querySelector('p'), count = box.querySelector('span'), bar = box.querySelector('i');
  let shown = '';
  function meter() {
    const words = `${heavy}/${ammo}/${SETTINGS.ammo}/${stock}/${SETTINGS.stock}`;
    if (words !== shown) {
      shown = words;
      icons.innerHTML = '<b class="heavy"></b>'.repeat(heavy) + '<b></b>'.repeat(ammo) + '<b class="used"></b>'.repeat(Math.max(0, SETTINGS.ammo - ammo));
      count.textContent = `${stock}/${SETTINGS.stock}`;
      box.dataset.state = heavy ? 'ready' : !stock ? 'none' : ammo ? 'ready' : 'empty';
      box.dataset.stock = stock <= 2 ? 'low' : 'ok';
    }
    bar.style.transform = `scaleX(${(!stock ? 0 : ammo < places() ? loading : 1).toFixed(3)})`;
  }

  // For the shop, while the game stands still.
  const refresh = () => { stock = Math.min(stock, SETTINGS.stock); ammo = Math.min(ammo, places()); meter(); };
  const add = (ready, carried) => { stock = Math.min(stock + Math.max(0, carried), SETTINGS.stock); ammo = Math.min(ammo + Math.max(0, ready), places()); meter(); };

  // Standing at the airport: everything is loaded much faster. True while there is something to load.
  function rearm(dt) {
    if (stock < SETTINGS.stock) {
      filling += dt / Math.min(1, SETTINGS.fill / SETTINGS.stock);
      while (filling >= 1 && stock < SETTINGS.stock) { stock++; filling--; }
    } else filling = 0;
    if (ammo < places()) loading += dt;                  // and one more a second gets ready to fire
    return stock < SETTINGS.stock || ammo < places();
  }

  return { SETTINGS, ROCKET, rocket, add_flying: addFlying, drawing, refresh, add, rearm, show: showMissile, fire, reset, update, get ammo() { return ammo; }, get stock() { return stock; }, set stock(n) { stock = n; ammo = Math.min(ammo, n); }, get heavy() { return heavy; }, set heavy(n) { heavy = n; meter(); }, get loading() { return loading; }, get flying() { return flying; } };
};
