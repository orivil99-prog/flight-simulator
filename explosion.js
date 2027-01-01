// The explosion: flash, fireball, sparks, burning pieces, a smoke column, and a splash at sea.
// Every puff is a small soft card that faces the camera; the noise that shapes it is made here.
window.createExplosion = function createExplosion(scene, atmosphere, speed, hits, heard) { // heard: tells sound.js what exploded, and where
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    fire: 34, sparks: 70, pieces: 30, spray: 26, // how many of each
    smokeEvery: 0.17, flameEvery: 0.1,           // seconds between puffs while the wreck burns
    seaFire: 7,                                  // seconds that fuel burns on the water
    jolt: 1,                                     // camera shake
    burst: { drone: [22, 40, 14], missile: [12, 24, 0], rocket: [5, 10, 0] }, // fire, sparks and pieces of a hit in the air, and on a wall
    bigger: { from: 300, power: 0.6, most: 4 }   // far bursts are drawn larger, like the far drones
  };
  const FALLING = 60, MOST = 700, LAYER = 2, SMOKE = 0, SPARK = 1, FLASH = 2, RING = 3, GLOW = 4;
  const between = (a, b) => a + Math.random() * (b - a);

  // ---------- Noise picture that repeats without a seam ----------
  const noise = (() => {
    const N = 128, data = new Uint8Array(N * N * 4), sum = new Float32Array(N * N);
    let size = 4, strength = 0.5;
    for (let o = 0; o < 5; o++, size *= 2, strength *= 0.55) {
      const grid = Float32Array.from({ length: size * size }, Math.random), smooth = (t) => t * t * (3 - 2 * t);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * size, v = y / N * size, i = u | 0, j = v | 0, a = smooth(u - i), b = smooth(v - j);
        const at = (p, q) => grid[(q % size) * size + p % size];
        sum[y * N + x] += strength * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    let low = Infinity, high = -Infinity;
    for (const v of sum) { low = Math.min(low, v); high = Math.max(high, v); }
    sum.forEach((v, i) => data.fill(255 * (v - low) / (high - low), i * 4, i * 4 + 4));
    const texture = new THREE.DataTexture(data, N, N);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  })();

  // ---------- The cards ----------
  const daylight = atmosphere.uniforms.daylight;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const buffers = {};
  for (const [name, width] of [['center', 3], ['axisA', 3], ['axisB', 3], ['look', 4], ['shade', 1]]) {
    buffers[name] = new THREE.InstancedBufferAttribute(new Float32Array(MOST * width), width).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, buffers[name]);
  }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      noise: { value: noise }, sun: { value: atmosphere.sunDirection }, daylight: atmosphere.uniforms.daylight, worldDepth: speed.uniforms.depth, worldSize: speed.uniforms.screen,
      near: speed.uniforms.near, far: speed.uniforms.far
    },
    vertexShader: `
      attribute vec3 center, axisA, axisB; attribute vec4 look; attribute float shade;
      varying vec2 vAt; varying vec3 vWorld, vA, vB; varying vec4 vLook; varying float vShade, vFar;
      void main() {
        vAt = position.xy; vLook = look; vShade = shade; vA = normalize(axisA + 1.0e-6); vB = normalize(axisB + 1.0e-6);
        vWorld = center + axisA * position.x + axisB * position.y;
        vec4 p = viewMatrix * vec4(vWorld, 1.0); vFar = -p.z; gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D noise, worldDepth; uniform vec2 worldSize; uniform vec3 sun; uniform float near, far, daylight;
      varying vec2 vAt; varying vec3 vWorld, vA, vB; varying vec4 vLook; varying float vShade, vFar;
      void main() {
        float heat = vLook.x, alpha = vLook.y, seed = vLook.z, kind = vLook.w, r = length(vAt);
        if (r > 1.0) discard;
        float d = texture2D(worldDepth, gl_FragCoord.xy / worldSize).r, wall = near * far / (far - (far - near) * d);
        vec3 color = vec3(0.0); float cover = 0.0;
        if (kind < 0.5) {                                                     // fire that cools into smoke
          vec2 at = vAt * 0.21 + vec2(seed * 7.3, seed * 3.1);
          float n = texture2D(noise, at).r * 0.65 + texture2D(noise, at * 2.7 + 0.37).r * 0.35;
          cover = smoothstep(1.0, 0.45, r + (0.5 - n) * 1.7) * smoothstep(1.0, 0.8, r) * alpha;
          vec3 out_ = normalize(vA * vAt.x + vB * vAt.y + cross(vA, vB) * sqrt(1.0 - r * r) + 1.0e-5);
          float light = clamp(dot(out_, sun) * 0.5 + 0.5, 0.0, 1.0) * (0.55 + 0.75 * n);
          vec3 smoke = daylight * vShade * (vec3(3.6, 3.2, 2.7) * light * light + vec3(0.65, 0.8, 1.0));
          float e = smoothstep(0.0, 0.85, heat * 1.7 + n - 0.95 - r * 0.25);
          color = mix(smoke, mix(vec3(1.5, 0.16, 0.012), vec3(9.0, 4.6, 1.3), e * e), smoothstep(0.0, 0.35, e));
          cover *= smoothstep(0.0, 2.5, wall - vFar) * smoothstep(0.0, 1.6, vWorld.y) * smoothstep(3.0, 9.0, vFar);
          color *= cover;
        } else {
          if (wall < vFar - (kind > 2.5 ? 1.5 : 0.0) || vWorld.y < 0.0) discard;
          if (kind < 1.5) color = mix(vec3(1.6, 0.22, 0.02), vec3(5.0, 1.7, 0.35), heat) * alpha * (1.0 - r) * 1.6;
          else if (kind < 2.5) color = vec3(14.0, 9.0, 5.0) * alpha * pow(1.0 - r, 2.2);
          else if (kind < 3.5) color = vec3(1.0, 0.92, 0.8) * alpha * smoothstep(0.75, 0.95, r) * smoothstep(1.0, 0.95, r);
          else {                                                              // warm light and soot on the ground
            float n = texture2D(noise, vAt * 0.4 + seed).r;
            cover = smoothstep(1.0, 0.2, r * 1.7 + (0.5 - n) * 0.9) * 0.85 * vShade;
            color = vec3(2.6, 0.9, 0.18) * alpha * pow(1.0 - r, 2.0) + cover * 0.02;
          }
        }
        bool puff = kind < 0.5; if (puff && cover < 0.002) discard;
        gl_FragColor = vec4(puff ? color / cover : color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * (puff ? cover : 1.0), cover);
      }`
  });
  const cards = new THREE.Mesh(geometry, material);
  cards.frustumCulled = false; cards.renderOrder = 1004; cards.layers.set(LAYER);
  scene.add(cards);

  // ---------- Pieces of the plane ----------
  const shard = new THREE.BoxGeometry(1, 0.09, 1, 2, 1, 2);
  { const p = shard.attributes.position; // bent, uneven metal
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x + z * 0.3, p.getY(i) + Math.sin(x * 3 + z * 2) * 0.14, z * (1 + x * 0.7)); }
    shard.computeVertexNormals(); }
  const metal = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide });
  speed.hideBehindWorld(metal);
  const pieces = new THREE.InstancedMesh(shard, metal, SETTINGS.pieces + FALLING); // of my plane, and of drones
  pieces.frustumCulled = false; pieces.renderOrder = 1002; pieces.layers.set(LAYER);
  // Paint of the plane; when a drone was hit, part of the pieces are red.
  const paint = [0xd8d8d4, 0xe6ad00, 0x2a2826, 0x8a8a88].map((hex) => new THREE.Color(hex)), red = new THREE.Color(0x8f1c1a);
  const colorPieces = (withDrone) => {
    for (let i = 0; i < SETTINGS.pieces; i++) pieces.setColorAt(i, withDrone && i % 3 === 0 ? red : paint[i % 4]);
    pieces.instanceColor.needsUpdate = true;
  };
  colorPieces(false);
  const suit = (first, second) => { paint[0].set(first); paint[1].set(second); }; // the colors of the plane I fly now (see hangar.js)
  scene.add(pieces);

  // ---------- What is in the air now ----------
  let puffs = [], wreck = [], falling = [], nextFalling = 0, age = 0, burning = false, smokeClock = 0, flameClock = 0, sea = false;
  const place = new THREE.Vector3();
  const add = (p) => { if (puffs.length < MOST) puffs.push({ kind: SMOKE, age: 0, delay: 0, drag: 0, lift: 0, burn: 0, shade: 0.09, alpha: 1, spin: between(-0.5, 0.5), angle: between(0, 6.3), seed: Math.random(), ...p }); };
  const vector = (x, y, z) => new THREE.Vector3(x, y, z);
  function direction(up) { // random, in the upper half
    const a = between(0, Math.PI * 2), h = between(up, 1), s = Math.sqrt(1 - h * h);
    return vector(Math.cos(a) * s, h, Math.sin(a) * s);
  }

  // inAir: nothing stays burning at the place, but the pieces burn while they fall.
  function start(position, forward, velocity, inAir = false) {
    age = smokeClock = flameClock = 0;
    colorPieces(inAir);
    burning = !inAir; sea = position.x < 0 && position.y < 4;
    place.copy(position).addScaledVector(forward, -2.5); place.y = Math.max(place.y, 1.2);
    const push = forward.clone().multiplyScalar(Math.min(velocity, 300) * 0.05); push.y = Math.abs(push.y) * 0.4;
    const low = place.y < 25;
    if (low) {
      add({ kind: GLOW, position: vector(place.x, 0.2, place.z), velocity: vector(0, 0, 0), from: 38, to: 38, life: 1e9, shade: sea ? 0 : 1 });
      add({ kind: RING, position: vector(place.x, 0.4, place.z), velocity: vector(0, 0, 0), from: 4, to: 85, life: 0.55, alpha: 0.7 });
    }
    add({ kind: FLASH, position: place.clone(), velocity: vector(0, 0, 0), from: 26, to: 60, life: 0.28 });
    for (let i = 0; i < SETTINGS.fire; i++) {
      const way = direction(-0.1), late = i % 3 === 0 ? between(0.12, 0.45) : between(0, 0.06); // a second, rolling burst
      add({ position: place.clone().addScaledVector(way, between(0, 3)), velocity: way.multiplyScalar(between(10, 34)).add(push), delay: late,
        drag: 2.6, lift: between(4, 9), from: between(2, 3.5), to: between(7, 12), life: between(2.2, 4.6), burn: between(0.8, 1.7), shade: between(0.05, 0.11) });
    }
    for (let i = 0; i < SETTINGS.sparks; i++)
      add({ kind: SPARK, position: place.clone(), velocity: direction(0).multiplyScalar(between(25, 75)).add(push), drag: 0.9, lift: -14, from: 0.09, to: 0.05, life: between(0.6, 1.9) });
    if (sea) for (let i = 0; i < SETTINGS.spray; i++) {
      const way = direction(0.55);
      add({ position: vector(place.x, 0.5, place.z), velocity: way.multiplyScalar(between(12, 34)), drag: 0.5, lift: -15, from: between(1.5, 3), to: between(5, 9), life: between(1.6, 2.8), shade: 0.5, alpha: 0.75 });
    }
    wreck = Array.from({ length: SETTINGS.pieces }, (_, i) => ({
      position: place.clone(), velocity: direction(0.1).multiplyScalar(between(10, 34)).add(push), size: vector(between(0.4, 1.7), 1, between(0.4, 1.5)),
      axis: direction(-1), turn: new THREE.Quaternion().setFromAxisAngle(direction(-1), between(0, 6)), spin: between(4, 15), trail: inAir ? (i < 9 ? between(2.5, 5) : 0) : i < 7 ? between(0.8, 1.6) : 0, next: 0, puffEvery: inAir ? 0.08 : 0.04
    }));
    speed.jolt(SETTINGS.jolt);
    heard('crash', place, sea);
  }
  // A drone or a missile explodes. Many of these can run at the same time.
  function burst(position, push, drone) {
    const small = drone === 'rocket'; if (small) drone = false;       // one of many: smaller (see gunship.js)
    const [fire, sparks, parts] = SETTINGS.burst[small ? 'rocket' : drone ? 'drone' : 'missile'], { from, power, most } = SETTINGS.bigger;
    const s = Math.min(most, Math.max(1, position.distanceTo(eye) / from) ** power) * (small ? 0.5 : drone ? 1 : 0.7);
    add({ kind: FLASH, position: position.clone(), velocity: vector(0, 0, 0), from: 22 * s, to: 55 * s, life: 0.3 });
    for (let i = 0; i < fire; i++) {
      const way = direction(drone ? -1 : -0.1);
      add({ position: position.clone().addScaledVector(way, between(0, 2) * s), velocity: way.multiplyScalar(between(6, 20) * s).addScaledVector(push, 0.5), delay: i % 3 ? 0 : between(0.05, 0.25),
        drag: 2.4, lift: between(1, 4), from: between(2, 3.4) * s, to: between(5.5, 10) * s, life: between(2, 4), burn: between(1.1, 2.1), shade: between(0.05, 0.11) });
    }
    for (let i = 0; i < sparks; i++)
      add({ kind: SPARK, position: position.clone(), velocity: direction(-1).multiplyScalar(between(20, 60) * s).add(push), drag: 0.9, lift: -14, from: 0.08 * s, to: 0.05 * s, life: between(0.5, 1.6) });
    for (let i = 0; i < parts; i++) {
      falling[nextFalling] = {
        position: position.clone(), velocity: direction(-0.4).multiplyScalar(between(6, 24) * Math.sqrt(s)).add(push), size: vector(between(0.5, 1.8), 1, between(0.4, 1.5)).multiplyScalar(Math.sqrt(s)),
        axis: direction(-1), turn: new THREE.Quaternion().setFromAxisAngle(direction(-1), between(0, 6)), spin: between(4, 15), trail: i < 6 ? between(2.5, 5) : 0, next: 0, puffEvery: 0.09, wide: s
      };
      pieces.setColorAt(SETTINGS.pieces + nextFalling, i % 4 === 3 ? paint[2] : red);
      nextFalling = (nextFalling + 1) % FALLING;
    }
    pieces.instanceColor.needsUpdate = true;
    heard(drone ? 'drone' : 'ground', position, !drone && position.x < 0 && position.y < 2);
    const near = position.distanceTo(eye);
    if (near < 350) speed.jolt((small ? 0.2 : 0.5) * (1 - near / 350));
  }
  // A bullet hits a drone, or a wall and the ground.
  function chip(position, push, metal) {
    const { from, power, most } = SETTINGS.bigger, s = Math.min(most, Math.max(1, position.distanceTo(eye) / from) ** power);
    const at = metal ? position.clone().addScaledVector(direction(-1), 1.2 * s) : position.clone();
    add({ kind: FLASH, position: at, velocity: push.clone(), from: 2.5 * s, to: 6 * s, life: 0.09 });
    for (let i = 0; i < 4; i++)
      add({ kind: SPARK, position: at.clone(), velocity: direction(metal ? -1 : 0).multiplyScalar(between(10, 30) * s).add(push), drag: 1.5, lift: -14, from: 0.06 * s, to: 0.03 * s, life: between(0.2, 0.5) });
    if (!metal) add({ position: at.clone(), velocity: push.clone(), drag: 2, lift: 0.5, from: 0.6 * s, to: 2.6 * s, life: 0.8, shade: 0.4, alpha: 0.6 });
    heard(metal ? 'ping' : 'thud', position);
  }
  // White smoke of the tires when they touch the runway.
  function puff(position, push, shade = 0.6, alpha = 0.7, size = 1) {
    add({ position: position.clone(), velocity: push.clone(), drag: 1.1, lift: 0.8, from: between(0.5, 0.9) * size, to: between(2.2, 4) * size, life: between(0.9, 1.9) * Math.min(1, size + 0.25) , shade, alpha });
  }
  // One puff of something that burns for a long time: a flame, and dark smoke above it (the boats, see redsview.js).
  function blaze(position, size) {
    add({ position: position.clone(), velocity: vector(between(-1, 1) + 2, between(6, 9), between(-1, 1)), drag: 0.15, from: 1.1 * size, to: between(4.5, 6.5) * size, life: between(3.4, 5), shade: between(0.05, 0.12), alpha: 0.8 });
    for (let i = 0; i < 2; i++) add({ position: position.clone().add(vector(between(-1, 1) * size, between(-0.3, 0.6) * size, between(-1, 1) * size)), velocity: vector(between(-0.5, 1.5), between(3, 6) * Math.sqrt(size), between(-1, 1)), from: between(0.7, 1.1) * size, to: between(1.1, 1.8) * size, life: between(0.6, 1), burn: 1.2, shade: 0.08 });
  }
  function clear() { puffs = []; wreck = []; falling = []; nextFalling = 0; age = 0; burning = false; smokeClock = flameClock = 0; }

  // ---------- Every frame ----------
  const right = vector(0, 0, 0), up = vector(0, 0, 0), back = vector(0, 0, 0), a = vector(0, 0, 0), b = vector(0, 0, 0), way = vector(0, 0, 0);
  const matrix = new THREE.Matrix4(), twist = new THREE.Quaternion(), nothing = new THREE.Matrix4().makeScale(0, 0, 0), before = vector(0, 0, 0), eye = vector(0, 0, 0);
  function update(dt, camera) {
    eye.copy(camera.position);
    if (burning) {
      age += dt;
      if (age > 0.5 && (!sea || age < SETTINGS.seaFire)) {
        for (smokeClock += dt; smokeClock > SETTINGS.smokeEvery; smokeClock -= SETTINGS.smokeEvery)
          add({ position: place.clone().add(vector(between(-2, 2), 1, between(-2, 2))), velocity: vector(between(-1, 1) + 2, between(7, 10), between(-1, 1)), drag: 0.12, from: 2.2, to: between(10, 14), life: between(5.5, 7.5), shade: between(0.05, 0.09), alpha: 0.8 });
        for (flameClock += dt; flameClock > SETTINGS.flameEvery; flameClock -= SETTINGS.flameEvery)
          add({ position: place.clone().add(vector(between(-3, 3), between(-0.5, 0.8), between(-3, 3))), velocity: vector(between(-1, 1), between(4, 8), between(-1, 1)), from: between(1.4, 2.4), to: between(2, 3.6), life: between(0.7, 1.2), burn: 1.3 });
      }
    }
    for (const piece of [...wreck, ...falling]) {
      if (piece.gone) continue;
      if (!piece.still) {
        piece.velocity.y -= 14 * dt; before.copy(piece.position);
        piece.position.addScaledVector(piece.velocity, dt);
        piece.turn.premultiply(twist.setFromAxisAngle(piece.axis, piece.spin * dt));
        if (piece.position.y < 0.15) {
          if ((sea && !piece.wide) || piece.position.x < 0) { piece.gone = true; continue; }
          piece.position.y = 0.15; piece.velocity.multiply(way.set(0.55, -0.3, 0.55)); piece.spin *= 0.5;
          if (piece.velocity.length() < 1.5) piece.still = true;
        } else if (hits(piece.position, 0.2)) { piece.position.copy(before); piece.velocity.x *= -0.35; piece.velocity.z *= -0.35; }
      }
      if (piece.trail > 0 && (piece.next -= dt) <= 0) {
        piece.next = piece.puffEvery;
        add({ position: piece.position.clone(), velocity: vector(0, 1.5, 0), from: 0.5 * (piece.wide || 1), to: between(1.6, 2.6) * (piece.wide || 1), life: 1.1, burn: 0.5, alpha: 0.4 });
      }
      piece.trail -= dt;
    }
    for (const p of puffs) {
      if ((p.delay -= dt) > 0) continue;
      p.age += dt; p.angle += p.spin * dt;
      p.velocity.multiplyScalar(Math.exp(-p.drag * dt)); p.velocity.y += p.lift * dt * (p.lift > 0 ? Math.exp(-p.age) : 1);
      p.position.addScaledVector(p.velocity, dt);
      p.far = p.position.distanceToSquared(camera.position);
    }
    puffs = puffs.filter((p) => p.age < p.life);
    // Far ones first; light and soot on the ground before everything, the flash last.
    const rank = (p) => (p.kind === GLOW || p.kind === RING ? 1e12 : p.kind === FLASH ? -1 : p.far || 0);
    puffs.sort((p, q) => rank(q) - rank(p));

    camera.matrixWorld.extractBasis(right, up, back);
    let count = 0;
    for (const p of puffs) {
      if (p.delay > 0) continue;
      const t = p.age / p.life, size = p.kind === GLOW ? p.to : p.from + (p.to - p.from) * (1 - (1 - t) ** 2.4);
      let heat = p.burn ? Math.max(0, 1 - p.age / p.burn) : 0, alpha = p.alpha;
      if (p.kind === SPARK) {
        way.copy(p.velocity); a.copy(way).multiplyScalar(0.014).addScaledVector(way.normalize(), 0.15);
        b.crossVectors(way, back).normalize().multiplyScalar(size); heat = 1 - t; alpha = 1 - t * t;
      } else if (p.kind >= RING) {
        a.set(size, 0, 0); b.set(0, 0, size);
        const flicker = 0.8 + 0.12 * Math.sin(age * 17) + 0.08 * Math.sin(age * 29);
        alpha *= p.kind === RING ? (1 - t) ** 2 : (1.1 * Math.exp(-age * 2) + (!sea || age < SETTINGS.seaFire ? 0.3 * flicker : 0));
      } else {
        const c = Math.cos(p.angle) * size, s = Math.sin(p.angle) * size;
        a.copy(right).multiplyScalar(c).addScaledVector(up, s); b.copy(right).multiplyScalar(-s).addScaledVector(up, c);
        alpha *= p.kind === FLASH ? (1 - t) ** 2 : Math.min(1, p.age * 14) * (1 - THREE.MathUtils.smoothstep(t, 0.35, 1));
      }
      p.position.toArray(buffers.center.array, count * 3); a.toArray(buffers.axisA.array, count * 3); b.toArray(buffers.axisB.array, count * 3);
      buffers.look.array.set([heat, alpha, p.seed, p.kind], count * 4); buffers.shade.array[count] = p.shade;
      count++;
    }
    // One empty card stays, so the graphics card has everything ready before the first crash.
    if (!count) { for (const n of ['axisA', 'axisB']) buffers[n].array.fill(0, 0, 3); count = 1; }
    geometry.instanceCount = count;
    for (const n in buffers) buffers[n].needsUpdate = true;
    for (let i = 0; i < SETTINGS.pieces + FALLING; i++) {
      const piece = i < SETTINGS.pieces ? wreck[i] : falling[i - SETTINGS.pieces];
      pieces.setMatrixAt(i, piece && !piece.gone ? matrix.compose(piece.position, piece.turn, piece.size) : nothing);
    }
    pieces.instanceMatrix.needsUpdate = true;
  }

  return { SETTINGS, suit, start, burst, chip, puff, blaze, clear, update, noise, daylight, get count() { return geometry.instanceCount; } };
};
