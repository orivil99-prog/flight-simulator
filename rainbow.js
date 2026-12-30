// The magic of the unicorn: a rainbow that stays in the air behind the turbo, stars, and confetti when something explodes.
// Mine and those of my friends. The soft cards and the clock come from missiles.js.
window.createRainbow = function createRainbow(drawing) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = { lasts: 6, gap: 6, thin: 0.45, wide: 2.6, stars: 90, confetti: 80, jump: 200 }; // seconds, metres, half widths in metres, stars a second, pieces, metres
  const POINTS = 440, TRAILS = 4, CARDS = 1100, { cards, show, time } = drawing, vector = () => new THREE.Vector3();

  // ---------- Stars and confetti ----------
  // The random number tells what it is: under 1 = a star, above 1 = a piece of confetti that flies and falls.
  const bits = cards(CARDS, {
    shape: `
      float wide, own = fract(vSeed * 13.7), angle = vSeed * 40.0 + age * (own - 0.5) * 9.0;
      if (vSeed < 1.0) { wide = max(0.45 + 0.7 * own, vFar * 0.006) * (1.0 - vAge) * (0.7 + 0.3 * sin(age * 14.0 + vSeed * 50.0)); p.y -= age * 0.7; }
      else {
        vec3 moved = along * (1.0 - exp(-age * 1.8)) / 1.8; moved.y -= 2.6 * age * age;
        p.xyz += mat3(viewMatrix) * moved; wide = max(0.42, vFar * 0.0034) * (1.0 - 0.6 * vAge);
      }
      size = 0.0; a = vec2(cos(angle), sin(angle));`,
    color: `
      vec2 q = abs(vAt); float hue = fract(vSeed * 7.31), cover;
      vec3 color = 0.5 + 0.5 * cos(6.2832 * (hue + vec3(0.0, 0.67, 0.33))); color = color * color * 2.6 + 0.12;
      if (vSeed < 1.0) { cover = clamp(0.036 / (q.x * q.y + 0.02) * (1.0 - r), 0.0, 1.0); color = mix(color * 1.6, vec3(5.0, 4.6, 3.6), smoothstep(0.5, 0.0, r)); }
      else cover = step(max(q.x, q.y * 1.7), 0.68) * (1.0 - smoothstep(0.7, 1.0, vAge));`
  }, THREE.OneMinusSrcAlphaFactor);
  bits.mesh.material.uniforms.life = { value: 2.4 };
  show(bits.mesh, 1004); bits.mesh.visible = false;
  let next = 0, last = -1e6, added = false;
  function bit(place, way, seed, late = 0) {
    place.toArray(bits.data.center.array, next * 3); way.toArray(bits.data.along.array, next * 3);
    bits.data.info.array.set([time.value - late, seed], next * 2);
    next = (next + 1) % CARDS; added = true; last = time.value;
  }
  const fly = vector(), spot = vector();
  function confetti(place, push = null) {
    for (let i = 0; i < SETTINGS.confetti; i++) {
      fly.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize().multiplyScalar(12 + Math.random() * 38);
      if (push) fly.addScaledVector(push, 0.35);
      bit(place, fly, 1.001 + Math.random() * 0.99);
    }
  }
  drawing.confetti = confetti;                                      // for the missiles and the gun

  // ---------- The rainbow: a band that always turns its colors to the eye ----------
  const { worldDepth, worldSize } = bits.mesh.material.uniforms;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { time, worldDepth, worldSize },
    vertexShader: `
      attribute vec3 center, along; attribute vec2 info; attribute float edge; uniform float time;
      varying float vAcross, vAge, vFar, vOn, vBirth;
      void main() {
        float age = time - info.x; vAge = age / ${SETTINGS.lasts.toFixed(1)}; vOn = info.y; vAcross = edge * 0.5 + 0.5; vBirth = info.x;
        vec4 p = viewMatrix * vec4(center, 1.0); vFar = -p.z;
        vec3 side = cross(mat3(viewMatrix) * along, p.xyz); side /= max(length(side), 1.0e-3);
        float wide = max(mix(${SETTINGS.thin}, ${SETTINGS.wide}, 1.0 - exp(-age * 2.2)), -p.z * 0.0065);
        p.xyz += side * edge * wide;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D worldDepth; uniform vec2 worldSize; uniform float time; varying float vAcross, vAge, vFar, vOn, vBirth;
      vec3 band(float i) {
        return i < 0.5 ? vec3(1.0, 0.16, 0.24) : i < 1.5 ? vec3(1.0, 0.52, 0.10) : i < 2.5 ? vec3(1.0, 0.90, 0.16) : i < 3.5 ? vec3(0.20, 0.86, 0.34)
          : i < 4.5 ? vec3(0.13, 0.72, 1.0) : i < 5.5 ? vec3(0.28, 0.36, 1.0) : vec3(0.72, 0.30, 0.96);
      }
      void main() {
        float cover = clamp(vOn, 0.0, 1.0) * 0.86 * (1.0 - smoothstep(0.45, 1.0, vAge)) * smoothstep(2.0, 7.0, vFar) * exp(-vFar / 9000.0);
        cover *= smoothstep(0.0, 0.05, vAcross) * smoothstep(1.0, 0.95, vAcross);
        if (cover < 0.004 || texture2D(worldDepth, gl_FragCoord.xy / worldSize).r < gl_FragCoord.z) discard;
        float at = clamp(vAcross, 0.0, 0.9999) * 7.0, i = floor(at), f = fract(at), soft = min(0.5, fwidth(at) + 0.08);
        vec3 color = mix(band(i), band(min(i + 1.0, 6.0)), smoothstep(1.0 - soft, 1.0, f));
        color += 0.13 * pow(0.5 + 0.5 * sin(vBirth * 34.0 + vAcross * 5.0 - time * 7.0), 6.0);   // light that runs along it
        gl_FragColor = vec4(color * cover, cover);
      }`
  });
  const index = []; for (let i = 0; i < POINTS - 1; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  // The newest point is always the first one.
  const trails = Array.from({ length: TRAILS }, () => {
    const geometry = new THREE.BufferGeometry(), data = {};
    for (const [name, size] of [['center', 3], ['along', 3], ['info', 2], ['edge', 1]]) geometry.setAttribute(name, data[name] = new THREE.BufferAttribute(new Float32Array(POINTS * 2 * size), size).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < POINTS * 2; i++) data.edge.array[i] = i % 2 ? 1 : -1;
    data.info.array.fill(-1e6); geometry.setIndex(index); geometry.setAttribute('position', data.center);
    const mesh = new THREE.Mesh(geometry, material); show(mesh, 1003); mesh.visible = false;
    return { mesh, data, key: null, on: false, seen: -1e6, end: vector(), stars: 0 };
  });
  const way = vector(), back = vector();
  function write(t, i, place, on) {
    const { center, info } = t.data;
    for (const k of [0, 1]) { place.toArray(center.array, (i * 2 + k) * 3); info.array[(i * 2 + k) * 2] = time.value; info.array[(i * 2 + k) * 2 + 1] = on; }
  }
  const lean = (t, i) => { for (const k of [0, 1]) way.toArray(t.data.along.array, (i * 2 + k) * 3); };
  function push(t, place, on) {
    for (const name of ['center', 'along', 'info']) { const { array, itemSize } = t.data[name]; array.copyWithin(itemSize * 2, 0, array.length - itemSize * 2); }
    write(t, 0, place, on);
  }
  const close = (t) => { if (t.on) { t.on = false; t.data.info.array[1] = t.data.info.array[3] = 0; touch(t); } };
  const touch = (t) => { for (const name of ['center', 'along', 'info']) t.data[name].needsUpdate = true; };
  // Every frame for every unicorn. key: whose it is. place: where the rainbow comes out. forward: where the unicorn looks.
  function follow(key, place, forward, active, dt) {
    let t = trails.find((one) => one.key === key);
    if (!active) { if (t) close(t); return; }
    if (!t) { t = trails.reduce((a, b) => (b.seen < a.seen ? b : a)); close(t); t.key = key; }
    t.seen = time.value;
    if (t.on && t.end.distanceTo(place) > SETTINGS.jump) close(t);
    if (!t.on) { way.copy(forward); t.on = true; push(t, place, 0); lean(t, 0); push(t, place, 1); lean(t, 0); push(t, place, 1); lean(t, 0); t.end.copy(place); }
    way.fromArray(t.data.center.array, 6); back.subVectors(place, way);
    const long = back.length();
    write(t, 0, place, 1);
    if (long > 0.5) { way.copy(back).divideScalar(long); lean(t, 0); }
    if (long > SETTINGS.gap) push(t, place, 1);
    for (t.stars += dt * SETTINGS.stars; t.stars >= 1; t.stars--) {
      spot.lerpVectors(t.end, place, Math.random());
      for (const axis of ['x', 'y', 'z']) spot[axis] += (Math.random() - 0.5) * 4;
      bit(spot, way, Math.random() * 0.99);
    }
    t.end.copy(place); touch(t);
  }
  function update() {
    for (const t of trails) {
      const { array } = t.data.info; let many = 0;
      while (many < POINTS && time.value - array[many * 4] < SETTINGS.lasts) many++;
      t.mesh.visible = many > 1; t.mesh.geometry.setDrawRange(0, Math.max(0, Math.min(many + 1, POINTS) - 1) * 6);
    }
    bits.mesh.visible = time.value - last < 2.6;
    if (added) { bits.touch(); added = false; }
  }
  function reset(key) {
    for (const t of trails) if (!key || t.key === key) { t.on = false; t.key = null; t.seen = -1e6; t.data.info.array.fill(-1e6); touch(t); }
  }
  return { SETTINGS, follow, update, reset, confetti, get trails() { return trails.map((t) => ({ on: t.on, points: t.mesh.visible ? t.mesh.geometry.drawRange.count / 6 : 0 })); } };
};
