// Turbo: a short burst above the normal top speed. It empties while it is used and fills up again with time.
window.createTurbo = function createTurbo(plane, tail, hideBehindWorld) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    speed: 1400 / 3.6,   // m/s that the turbo pulls towards (the normal top speed is 900 km/h)
    push: 0.8,           // how quickly the plane gets there (higher = quicker)
    lasts: 4,            // seconds from full to empty
    refill: 10,          // seconds from empty to full
    wait: 0.8,           // seconds after use before it starts to fill
    again: 0.25          // after it was emptied, it must fill this much before it works again
  };

  let working = false, charge = 1, rest = 0, empty = false, strength = 0, clock = 0;
  const reset = () => { charge = 1; rest = 0; empty = false; strength = 0; };

  // held = the key is down. Returns true while the turbo pushes.
  function update(dt, held, flying) {
    if (empty && charge >= SETTINGS.again) empty = false;
    const active = held && flying && !empty && charge > 0;
    working = active;
    if (active) {
      charge = Math.max(0, charge - dt / SETTINGS.lasts);
      rest = SETTINGS.wait;
      if (charge === 0) empty = true;
    } else if ((rest -= dt) <= 0) charge = Math.min(1, charge + dt / SETTINGS.refill);
    strength = THREE.MathUtils.damp(strength, active ? 1 : 0, active ? 9 : 5, dt);
    clock += dt;
    uniforms.strength.value = strength; uniforms.time.value = clock;
    for (const [fire] of jets) { const { size } = fire.userData; fire.scale.set(size, size, size * (0.05 + strength * (5.2 + Math.sin(clock * 71) * 0.25 + Math.sin(clock * 43) * 0.3))); }
    meter.style.transform = `scaleX(${charge.toFixed(3)})`;
    const state = active ? 'on' : empty ? 'empty' : charge < 1 ? 'filling' : 'ready';
    if (box.dataset.state !== state) box.dataset.state = state;
    return active;
  }

  // ---------- The flame behind the engine ----------
  const uniforms = { strength: { value: 0 }, time: { value: 0 } };
  const flameMaterial = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `
      varying vec3 vNormal2, vWay; varying float vAlong;
      void main() {
        vAlong = position.z; vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal2 = normalMatrix * normal; vWay = p.xyz; gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      #include <common>
      uniform float strength, time; varying vec3 vNormal2, vWay; varying float vAlong;
      void main() {
        #include <clipping_planes_fragment>
        float facing = pow(abs(dot(normalize(vNormal2), normalize(vWay))), 1.5);
        float rings = 0.75 + 0.25 * cos(vAlong * 32.0 - time * 9.0);                  // bright knots in the jet
        float fade = pow(1.0 - vAlong, 1.6);
        vec3 color = mix(vec3(1.0, 0.33, 0.08), vec3(0.45, 0.62, 1.0), smoothstep(0.55, 0.0, vAlong)) + 0.55 * fade * fade;
        gl_FragColor = vec4(color * (0.25 + facing) * fade * rings * strength * 1.1, 1.0);
      }`
  });
  const profile = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; profile.push(new THREE.Vector2(0.36 * (1 + 0.35 * Math.sin(t * Math.PI * 0.8)) * Math.sqrt(1 - t) + 0.005, -t)); }
  const flame = new THREE.Mesh(new THREE.LatheGeometry(profile, 28).rotateX(-Math.PI / 2), flameMaterial);
  flame.position.set(0, 0, tail + 0.12);
  flame.renderOrder = 1003;
  flame.layers.set(2);
  hideBehindWorld(flameMaterial);
  plane.add(flame);
  // The glow inside and around the engine, seen from behind.
  const glowMaterial = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      #include <common>
      uniform float strength, time; varying vec2 vAt;
      void main() {
        #include <clipping_planes_fragment>
        float r = length(vAt), flicker = 0.92 + 0.08 * sin(time * 57.0);
        vec3 color = vec3(1.0, 0.85, 0.7) * smoothstep(0.4, 0.12, r) + vec3(1.0, 0.42, 0.12) * pow(max(0.0, 1.0 - r / 1.1), 2.5) * 0.9;
        gl_FragColor = vec4(color * strength * flicker, 1.0);
      }`
  });
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), glowMaterial);
  glow.position.set(0, 0, tail + 0.52);
  glow.renderOrder = 1003;
  glow.layers.set(2);
  hideBehindWorld(glowMaterial);
  plane.add(glow);

  // One flame and glow for each engine of the plane: [x, y, z of the end of the engine, size].
  const jets = [[flame, glow]];
  function place(list) {
    while (jets.length < list.length) { const pair = [flame.clone(), glow.clone()]; plane.add(...pair); jets.push(pair); }
    jets.forEach(([fire, light], i) => {
      fire.visible = light.visible = i < list.length;
      if (i >= list.length) return;
      const [x, y, z, size] = list[i];
      fire.position.set(x, y, z + 0.12); light.position.set(x, y, z + 0.52); light.scale.setScalar(size); fire.userData.size = size;
    });
  }
  flame.userData.size = 1;

  // ---------- The meter on the screen ----------
  const box = document.getElementById('turbo'), meter = box.querySelector('i');

  return { SETTINGS, place, update, reset, get strength() { return strength; }, get active() { return working; }, get charge() { return charge; }, set charge(v) { charge = v; } };
};
