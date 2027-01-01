// Sky, sun, haze and shadows.
//
// The sky is computed once, when the game starts, by following light through a
// model of the real atmosphere: air molecules scatter mostly blue light
// (Rayleigh), haze droplets scatter all colours, mostly forwards (Mie), and
// ozone absorbs some orange. The result is a small texture that everything else
// uses: the sky itself, the haze, the reflections and the colour of the sun.
window.createAtmosphere = function createAtmosphere(renderer, scene) {
  'use strict';

  // ---------- Settings ----------
  const SUN_HEIGHT = 18 * Math.PI / 180;       // above the horizon
  const SUN_SIDE = 12 * Math.PI / 180;         // west, slightly south: over the sea
  const SUNLIGHT = 5.2;                        // strength of the sun above the atmosphere
  const HALF_CONTRAST = 5000;                  // metres
  const HAZE_HEIGHT = 1200;                    // the haze gets 2.7 times thinner every 1200 m up
  const EXPOSURE = 0.92;
  const SHADOW_REACH = 2000;                   // metres around the plane
  const SHADOW_REDRAW = 90;                    // redraw after the plane moved this far

  // The sun moves (see night.js). KEYS: heights of the sun, in degrees, whose sky is worked out; between them it is mixed.
  // GLOW: how bright the light is that was scattered many times, at each of them.
  const KEYS = [18, 10, 5, 2, 0, -3, -7, -14], GLOW = [1, 0.66, 0.44, 0.36, 0.34, 0.26, 0.11, 0];
  const NIGHT = { sky: [0.0042, 0.0078, 0.0190], moon: [0.52, 0.70, 1.0], power: 0.42, exposure: 1.35, eyes: 1.1, moonHeight: 42, moonSide: 205 };  // moonSide: degrees from the west
  const LOWEST = 3.4 * Math.PI / 180;          // the shadows never get longer than from this height

  const aimAt = (out, height, side) => out.set(-Math.cos(height) * Math.cos(side), Math.sin(height), Math.cos(height) * Math.sin(side));
  // sunDirection: where the light comes from (the sun, or the moon at night). skySun: where the sun really is.
  const sunDirection = aimAt(new THREE.Vector3(), SUN_HEIGHT, SUN_SIDE), skySun = sunDirection.clone();
  const moonDirection = aimAt(new THREE.Vector3(), NIGHT.moonHeight * Math.PI / 180, NIGHT.moonSide * Math.PI / 180);

  // ---------- Light through the atmosphere ----------
  const EARTH = 6360000, TOP = 6460000, EYE = 200;
  const RAYLEIGH = [5.802e-6, 13.558e-6, 33.1e-6], OZONE = [0.65e-6, 1.881e-6, 0.085e-6];
  const MIE = 9e-6, MIE_LOSS = 10e-6, MIE_FORWARD = 0.78;
  const airAt = (h) => Math.exp(-h / 8000), hazeAt = (h) => Math.exp(-h / 1200), ozoneAt = (h) => Math.max(0, 1 - Math.abs(h - 25000) / 15000);

  // Distance from radius r to the top of the atmosphere; up = cosine of the angle from straight up.
  const toTop = (r, up) => -r * up + Math.sqrt(r * r * (up * up - 1) + TOP * TOP);
  // What is left of the sunlight after crossing the air to a point (red, green, blue).
  function sunlightAt(r, up) {
    if (up < 0 && r * r * (up * up - 1) + EARTH * EARTH > 0) return [0, 0, 0]; // behind the Earth
    const length = toTop(r, up), n = 10;
    let air = 0, haze = 0, ozone = 0;
    for (let i = 0; i < n; i++) { // short steps near the point, where the air is dense
      const a = (i / n) ** 2 * length, b = ((i + 1) / n) ** 2 * length, t = (a + b) / 2;
      const h = Math.max(0, Math.sqrt(r * r + t * t + 2 * r * t * up) - EARTH);
      air += airAt(h) * (b - a); haze += hazeAt(h) * (b - a); ozone += ozoneAt(h) * (b - a);
    }
    return [0, 1, 2].map((c) => Math.exp(-RAYLEIGH[c] * air - MIE_LOSS * haze - OZONE[c] * ozone));
  }
  // Colour of the sky. height = sine of the angle above the horizon; around = cosine of the
  // compass angle away from the sun.
  function skyRadiance(height, around, key = 0) {
    const angle = KEYS[key] * Math.PI / 180, glow = GLOW[key], level = Math.sqrt(1 - height * height), sunUp = Math.sin(angle), sunLevel = Math.cos(angle);
    const toSun = height * sunUp + level * sunLevel * around;
    const g = MIE_FORWARD, rayleighPhase = 3 / (16 * Math.PI) * (1 + toSun * toSun);
    const miePhase = 3 / (8 * Math.PI) * (1 - g * g) * (1 + toSun * toSun) / ((2 + g * g) * (1 + g * g - 2 * g * toSun) ** 1.5);
    const start = EARTH + EYE, length = toTop(start, height), n = 28;
    const result = [0, 0, 0], left = [1, 1, 1];
    for (let i = 0; i < n; i++) {
      const a = (i / n) ** 2.2 * length, b = ((i + 1) / n) ** 2.2 * length, t = (a + b) / 2, step = b - a;
      const r = Math.sqrt(start * start + t * t + 2 * start * t * height), h = Math.max(0, r - EARTH);
      const up = (start * sunUp + t * toSun) / r, sunlight = sunlightAt(r, up);
      const air = airAt(h), haze = hazeAt(h), ozone = ozoneAt(h);
      for (let c = 0; c < 3; c++) {
        const loss = RAYLEIGH[c] * air + MIE_LOSS * haze + OZONE[c] * ozone, through = Math.exp(-loss * step);
        const direct = sunlight[c] * (RAYLEIGH[c] * air * rayleighPhase + MIE * haze * miePhase);
        // Light that was scattered more than once reaches every direction about equally.
        const again = (0.55 * sunlight[c] + 0.45) * glow * (RAYLEIGH[c] * air + MIE * haze) / (4 * Math.PI);
        result[c] += left[c] * (direct + again) * (loss > 0 ? (1 - through) / loss : step);
        left[c] *= through;
      }
    }
    const dark = 1 - Math.min(1, glow * 8) * 0.999;           // the sky of the night itself, brighter near the horizon
    return result.map((v, c) => v * SUNLIGHT + (key ? dark * NIGHT.sky[c] * (1 + 1.3 * (1 - height) ** 4) : 0));
  }

  // ---------- The small sky texture ----------
  // Across: compass angle away from the sun. Up: height above the horizon. Both are
  // finer near the sun and the horizon, where the colours change quickly.
  const WIDTH = 96, HEIGHT = 64;
  // One texture for every height of the sun. The first is made at once, the others a row at a time while the game runs.
  const skies = KEYS.map(() => ({ data: new Uint16Array(WIDTH * HEIGHT * 4), row: 0, light: [0, 0, 0], texture: null }));
  function paintRow(key) {
    const one = skies[key], half = THREE.DataUtils.toHalfFloat, y = one.row++;
    for (let x = 0; x < WIDTH; x++) {
      const s = x / (WIDTH - 1), color = skyRadiance((y / (HEIGHT - 1)) ** 2, 1 - 2 * s * s, key);
      color.forEach((v, c) => { one.data[(y * WIDTH + x) * 4 + c] = half(v); });
      one.data[(y * WIDTH + x) * 4 + 3] = half(1);
    }
    if (one.row < HEIGHT) return;
    // Light from the whole sky on a level surface.
    for (let i = 0; i < 12; i++) for (let j = 0; j < 24; j++) {
      const height = (i + 0.5) / 12, color = skyRadiance(height, Math.cos((j + 0.5) / 24 * Math.PI * 2), key);
      for (let c = 0; c < 3; c++) one.light[c] += color[c] * height * (1 / 12) * (Math.PI * 2 / 24);
    }
    const texture = one.texture = new THREE.DataTexture(one.data, WIDTH, HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
  }
  while (!skies[0].texture) paintRow(0);
  // Paints one more row; returns true when all the skies are ready. all: everything now.
  function prepare(all = false) {
    for (;;) { const key = skies.findIndex((one) => !one.texture); if (key < 0) return true; paintRow(key); if (!all) return false; }
  }
  const skyMap = skies[0].texture, sunColor = sunlightAt(EARTH + EYE, sunDirection.y), skyLight = [...skies[0].light];

  // ---------- Shader code shared by the sky and every surface ----------
  const uniforms = {
    skyMap: { value: skyMap }, skyNext: { value: skyMap }, skyMix: { value: 0 },   // the sky is between these two
    sunDirection: { value: sunDirection }, skySun: { value: skySun }, moonDirection: { value: moonDirection },
    sunLight: { value: new THREE.Vector3(...sunColor).multiplyScalar(SUNLIGHT) },  // of the disc of the sun
    skyGlow: { value: new THREE.Vector3(...skyLight) }, groundGlow: { value: new THREE.Vector3() },
    night: { value: 0 }, daylight: { value: 1 },                                   // night: 0 to 1, the lamps are on. daylight: how bright smoke is
    mirrored: { value: 0 }              // 1 while the reflection in the water is drawn
  };
  const glsl = `
    uniform sampler2D skyMap, skyNext; uniform vec3 sunDirection, skySun, skyGlow; uniform float mirrored, skyMix, night;
    vec3 skyColor(vec3 direction) {
      vec2 level = direction.xz / max(length(direction.xz), 1.0e-4);
      float around = dot(level, normalize(skySun.xz));
      vec2 at = vec2(sqrt(clamp((1.0 - around) * 0.5, 0.0, 1.0)), sqrt(clamp(direction.y, 0.0, 1.0)));
      vec2 size = vec2(${WIDTH}.0, ${HEIGHT}.0);
      at = (at * (size - 1.0) + 0.5) / size; vec3 sky = texture2D(skyMap, at).rgb;
      return skyMix > 0.0 ? mix(sky, texture2D(skyNext, at).rgb, skyMix) : sky;
    }
    // Light from a surface on its way to the eye: part of it is lost, and the
    // colour of the sky behind it is added. way = from the eye to the surface.
    vec3 throughAir(vec3 color, vec3 way) {
      // In the reflection: only the part of the way after the water.
      if (mirrored > 0.5) way *= clamp(1.0 + cameraPosition.y / max(way.y, 0.01), 0.001, 1.0);
      float far = length(way), k = way.y / ${HAZE_HEIGHT.toFixed(1)};
      float thickness = exp(-max(cameraPosition.y, 0.0) / ${HAZE_HEIGHT.toFixed(1)}) * (abs(k) < 1.0e-3 ? 1.0 - 0.5 * k : (1.0 - exp(-k)) / k);
      vec3 left = exp(-vec3(0.93, 1.0, 1.10) * ${(Math.LN2 / HALF_CONTRAST).toExponential(5)} * far * thickness);
      left *= 1.0 - smoothstep(55000.0, 92000.0, far);   // the edge of the map is always pure sky
      return color * left + skyColor(way / far) * (1.0 - left);
    }`;

  // ---------- Sky dome ----------
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    // Only where neither buildings (depth) nor ground (stencil) were drawn.
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 vDirection; uniform vec3 sunLight, moonDirection;
      ${glsl}
      float spark(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      vec3 stars(vec3 d) {                              // one star in some of the cells of a grid around us
        vec3 p = d * 210.0, cell = floor(p); float r = spark(cell); if (r < 0.988) return vec3(0.0);
        vec3 at = fract(p) - 0.5 - (vec3(spark(cell + 3.0), spark(cell + 5.0), spark(cell + 9.0)) - 0.5) * 0.5;
        float big = spark(cell + 17.0), size = 0.20 + 0.20 * big * big;
        return mix(vec3(1.0, 0.82, 0.62), vec3(0.7, 0.84, 1.0), spark(cell + 21.0)) * (0.45 + 3.0 * big * big * big) * smoothstep(size, 0.0, length(at));
      }
      void main() {
        vec3 direction = normalize(vDirection), color = skyColor(direction);
        float fromSun = length(direction - skySun), high = direction.y;
        if (night > 0.0 && high > 0.0) {
          color += stars(direction) * night * smoothstep(0.02, 0.35, high);
          vec3 off = direction - moonDirection; float far = length(off) / 0.021;
          if (far < 1.0) {
            vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), moonDirection)), over = cross(moonDirection, side);
            vec2 q = vec2(dot(off, side), dot(off, over)) / 0.021;
            float seas = 0.5 + 0.5 * sin(q.x * 5.1 + 1.3 + sin(q.y * 4.3) * 1.4) * sin(q.y * 4.7 + sin(q.x * 3.7));
            color = mix(color, vec3(1.35, 1.32, 1.2) * (0.62 + 0.38 * seas) * sqrt(1.0 - far * far * 0.8), night * smoothstep(1.0, 0.94, far));
          }
          color += vec3(0.10, 0.13, 0.18) * night * (0.55 * exp(-length(off) * 26.0) + 0.16 * exp(-length(off) * 6.0));
        }
        color += sunLight * (60.0 * (1.0 - smoothstep(0.0046, 0.0056, fromSun)) + 0.55 * exp(-fromSun * 38.0));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 1000;
  scene.add(dome);

  // ---------- Reflections and sky light ----------
  // The picture that lights every surface is made again when the sky has changed enough; in between only its strength follows.
  let bake = null, baked = 1;
  const lightOf = () => skyLight[0] * 0.3 + skyLight[1] * 0.5 + skyLight[2] * 0.2 + uniforms.groundGlow.value.y * 0.6;
  function shineOf() {
    const over = Math.max(0, sunDirection.y), { groundGlow, skyGlow } = uniforms;
    groundGlow.value.set(...[0.40, 0.37, 0.32].map((albedo, c) => albedo / Math.PI * (sunColor[c] * SUNLIGHT * over * 0.55 + skyLight[c]))); skyGlow.value.set(...skyLight);
  }
  {
        shineOf();
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, toneMapped: false, uniforms,
      vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vDirection; uniform vec3 groundGlow;
        ${glsl}
        float random(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        void main() {
          vec3 d = normalize(vDirection);
          float around = atan(d.z, d.x), land = smoothstep(-0.12, 0.12, d.x);
          vec3 above = skyColor(d);
          float distanceDown = 1.0 / max(-d.y, 0.02);
          vec2 block = floor(vec2(around * 9.0, distanceDown * 2.0));
          vec3 city = groundGlow * (0.6 + 0.9 * random(block));
          city = mix(city, city * vec3(0.45, 0.65, 0.35), step(0.86, random(block + 7.0)));
          vec3 below = mix(skyColor(vec3(d.x, abs(d.y), d.z)) * 0.35 + groundGlow * vec3(0.05, 0.2, 0.35), city, land);
          below = mix(skyColor(vec3(d.x, 0.0, d.z)), below, smoothstep(0.0, 0.16, -d.y));   // haze towards the horizon
          float roofs = land * (0.01 + 0.06 * pow(random(vec2(floor(around * 14.0), 3.0)), 3.0));
          vec3 skyline = mix(above, city, 0.55);
          gl_FragColor = vec4(d.y > roofs ? above : d.y > 0.0 ? skyline : below, 1.0);
        }`
    }));
    const surroundings = new THREE.Scene(), generator = new THREE.PMREMGenerator(renderer);
    surroundings.add(sphere);
    let last = null;
    bake = () => { const next = generator.fromScene(surroundings, 0, 0.1, 100); scene.environment = next.texture; if (last) last.dispose(); last = next; baked = lightOf(); };
    bake();
    scene.environmentIntensity = 1.2; // light that bounces between the houses
  }

  // ---------- Film-like tone mapping ----------
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  // ---------- Sun and its shadows ----------
  const sun = new THREE.DirectionalLight(new THREE.Color(...sunColor), SUNLIGHT);
  scene.add(sun, sun.target);
  // Fixed samples instead of random ones: soft edges without grain.
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment
    .replaceAll('interleavedGradientNoise( gl_FragCoord.xy ) * PI2', '0.6');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.radius = 1.6;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.5;
  // Seen from a low sun the ground is foreshortened, so the picture can be wide and low.
  const across = SHADOW_REACH;
  sun.shadow.mapSize.set(4096, 1536);

  const sideways = new THREE.Vector3(), upwards = new THREE.Vector3(), pixelX = 2 * across / 4096; let pixelY = 1;
  function frame() {                                                 // the picture of the shadows, for the direction of the light now
    const low = SHADOW_REACH * sunDirection.y, high = low + 200 * Math.sqrt(1 - sunDirection.y ** 2);
    Object.assign(sun.shadow.camera, { left: -across, right: across, bottom: -low, top: high, near: 1000, far: 7000 }); sun.shadow.camera.updateProjectionMatrix();
    sideways.set(0, 1, 0).cross(sunDirection).normalize(); upwards.copy(sunDirection).cross(sideways); pixelY = (low + high) / 1536;
  }
  frame();
  const drawnAt = new THREE.Vector3(Infinity, 0, 0), middle = new THREE.Vector3();
  // Returns true when the shadows will be drawn again in this frame.
  function update(position) {
    if (Math.hypot(position.x - drawnAt.x, position.z - drawnAt.z) < SHADOW_REDRAW) return false;
    drawnAt.set(position.x, 0, position.z);
    // Move only by whole shadow pixels: standing shadows then stay exactly the same.
    const a = Math.round(drawnAt.dot(sideways) / pixelX) * pixelX, b = Math.round(drawnAt.dot(upwards) / pixelY) * pixelY;
    middle.copy(sideways).multiplyScalar(a).addScaledVector(upwards, b).addScaledVector(sunDirection, drawnAt.dot(sunDirection));
    sun.target.position.copy(middle);
    sun.position.copy(middle).addScaledVector(sunDirection, 4000);
    renderer.shadowMap.needsUpdate = true;
    return true;
  }

  // ---------- Another hour ----------
  // height, side: of the sun, in degrees (18, 12 = as it always was). Everything that depends on it follows, a little at a time.
  const state = { height: 18, side: 12, lit: 18, turned: 12, made: 18, madeSide: 12, moon: false };
  const smooth = THREE.MathUtils.smoothstep, listeners = [];
  function setSun(height, side, now = false) {
    if (height === state.height && side === state.side && !now) return;
    state.height = height; state.side = side;
    let k = 0; while (k < KEYS.length - 2 && height < KEYS[k + 1]) k++;
    const part = THREE.MathUtils.clamp((KEYS[k] - height) / (KEYS[k] - KEYS[k + 1]), 0, 1), a = skies[k], b = skies[k + 1];
    if (!a.texture || !b.texture) { while (!a.texture || !b.texture) prepare(); }
    uniforms.skyMap.value = a.texture; uniforms.skyNext.value = b.texture; uniforms.skyMix.value = part;
    for (let c = 0; c < 3; c++) skyLight[c] = a.light[c] * (1 - part) + b.light[c] * part;
    aimAt(skySun, height * Math.PI / 180, side * Math.PI / 180);
    // The light: the sun until it is gone, and right after it the moon, which slowly gets brighter.
    const moon = height < -1.6, up = Math.max(height, 0.3), color = sunlightAt(EARTH + EYE, Math.sin(up * Math.PI / 180)), day = smooth(height, -0.8, 2.6), bright = NIGHT.power * smooth(-height, 1.6, 7.5) / SUNLIGHT;
    for (let c = 0; c < 3; c++) sunColor[c] = moon ? NIGHT.moon[c] * bright : color[c] * day;
    sun.color.setRGB(...sunColor); uniforms.sunLight.value.set(...color).multiplyScalar(SUNLIGHT * smooth(height, -1.2, 0.2));
    uniforms.night.value = smooth(-height, -2.5, 7); uniforms.daylight.value = Math.max(0.035, a.light[1] * (1 - part) + b.light[1] * part) / Math.max(skies[0].light[1], 0.01);
    renderer.toneMappingExposure = EXPOSURE + (NIGHT.exposure - EXPOSURE) * smooth(-height, -6, 9) + NIGHT.eyes * smooth(-height, -3, 1.5) * (1 - smooth(-height, 4, 11));   // the eyes get used to the dark
    // The direction of the light moves in very small steps, and the shadows are drawn again after each.
    if (now || moon !== state.moon || Math.abs(height - state.lit) > 0.12 || Math.abs(side - state.turned) > 0.3) {
      const changed = moon !== state.moon || !moon; state.moon = moon; state.lit = height; state.turned = side;
      if (changed) { if (moon) sunDirection.copy(moonDirection); else aimAt(sunDirection, Math.max(height * Math.PI / 180, LOWEST), side * Math.PI / 180); frame(); drawnAt.x = Infinity; }
    }
    shineOf(); for (const tell of listeners) tell();
    if (now || Math.abs(height - state.made) > (height > 4 ? 2 : 1.4) || Math.abs(side - state.madeSide) > 20) { state.made = height; state.madeSide = side; bake(); }
    scene.environmentIntensity = 1.2 * lightOf() / Math.max(baked, 1e-5);
  }

  // ---------- For every surface: haze, and an estimate of the shade beyond the shadow map ----------
  // farSun = how much sun reaches this spot when it is too far away for real shadows.
  const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
    /\( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap\[ i \].*?vDirectionalShadowCoord\[ i \] \)) : 1\.0;/,
    (_, call) => `( receiveShadow ? softEdge( ${call}, vDirectionalShadowCoord[ i ], farSun ) : farSun ) * cloudShadow(cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz);`);
  if (!lights.includes('softEdge')) throw new Error('This version of three.js has different shadow code');
  let clouds = { glsl: 'float cloudShadow(vec3 p) { return 1.0; }', uniforms: {} };
  const setClouds = (glsl, uniforms) => { clouds = { glsl, uniforms }; };
  function addAir(shader) {
    Object.assign(shader.uniforms, uniforms, clouds.uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${glsl}
        ${clouds.glsl}
        float softEdge(float shadow, vec4 at, float farSun) {
          vec2 edge = abs(at.xy / at.w * 2.0 - 1.0);
          return mix(shadow, farSun, smoothstep(0.8, 0.98, max(edge.x, edge.y)));
        }`)
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        gl_FragColor.rgb = throughAir(gl_FragColor.rgb, (vec4(-vViewPosition, 0.0) * viewMatrix).xyz);`);
  }

  const setMirrored = (on) => { uniforms.mirrored.value = on ? 1 : 0; };
  return { setSun, prepare, follow: (tell) => { listeners.push(tell); tell(); }, NIGHT, KEYS, sun, sunDirection, addAir, setMirrored, setClouds, glsl, uniforms, update, skyLight, sunColor, SUNLIGHT };
};
