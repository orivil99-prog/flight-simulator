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

  const sunDirection = new THREE.Vector3(
    -Math.cos(SUN_HEIGHT) * Math.cos(SUN_SIDE), Math.sin(SUN_HEIGHT), Math.cos(SUN_HEIGHT) * Math.sin(SUN_SIDE));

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
  function skyRadiance(height, around) {
    const level = Math.sqrt(1 - height * height), sunUp = sunDirection.y, sunLevel = Math.cos(SUN_HEIGHT);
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
        const again = (0.55 * sunlight[c] + 0.45) * (RAYLEIGH[c] * air + MIE * haze) / (4 * Math.PI);
        result[c] += left[c] * (direct + again) * (loss > 0 ? (1 - through) / loss : step);
        left[c] *= through;
      }
    }
    return result.map((v) => v * SUNLIGHT);
  }

  // ---------- The small sky texture ----------
  // Across: compass angle away from the sun. Up: height above the horizon. Both are
  // finer near the sun and the horizon, where the colours change quickly.
  const WIDTH = 96, HEIGHT = 64;
  const skyMap = (() => {
    const data = new Uint16Array(WIDTH * HEIGHT * 4), half = THREE.DataUtils.toHalfFloat;
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      const s = x / (WIDTH - 1), color = skyRadiance((y / (HEIGHT - 1)) ** 2, 1 - 2 * s * s);
      color.forEach((v, c) => { data[(y * WIDTH + x) * 4 + c] = half(v); });
      data[(y * WIDTH + x) * 4 + 3] = half(1);
    }
    const texture = new THREE.DataTexture(data, WIDTH, HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  })();
  const sunColor = sunlightAt(EARTH + EYE, sunDirection.y);
  // Light from the whole sky on a level surface, and what the lit city sends back up.
  const skyLight = [0, 0, 0];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 24; j++) {
    const height = (i + 0.5) / 12, color = skyRadiance(height, Math.cos((j + 0.5) / 24 * Math.PI * 2));
    for (let c = 0; c < 3; c++) skyLight[c] += color[c] * height * (1 / 12) * (Math.PI * 2 / 24);
  }

  // ---------- Shader code shared by the sky and every surface ----------
  const uniforms = {
    skyMap: { value: skyMap },
    sunDirection: { value: sunDirection },
    mirrored: { value: 0 }              // 1 while the reflection in the water is drawn
  };
  const glsl = `
    uniform sampler2D skyMap; uniform vec3 sunDirection; uniform float mirrored;
    vec3 skyColor(vec3 direction) {
      vec2 level = direction.xz / max(length(direction.xz), 1.0e-4);
      float around = dot(level, normalize(sunDirection.xz));
      vec2 at = vec2(sqrt(clamp((1.0 - around) * 0.5, 0.0, 1.0)), sqrt(clamp(direction.y, 0.0, 1.0)));
      vec2 size = vec2(${WIDTH}.0, ${HEIGHT}.0);
      return texture2D(skyMap, (at * (size - 1.0) + 0.5) / size).rgb;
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
      varying vec3 vDirection;
      ${glsl}
      void main() {
        vec3 direction = normalize(vDirection), color = skyColor(direction);
        float fromSun = length(direction - sunDirection);
        vec3 sunLight = vec3(${sunColor.map((v) => (v * SUNLIGHT).toFixed(4)).join(',')});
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
  {
    const ground = [0.40, 0.37, 0.32].map((albedo, c) => albedo / Math.PI * (sunColor[c] * SUNLIGHT * sunDirection.y * 0.55 + skyLight[c]));
    const vec3 = (a) => `vec3(${a.map((v) => v.toFixed(4)).join(',')})`;
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, toneMapped: false, uniforms,
      vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 vDirection;
        ${glsl}
        float random(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        void main() {
          vec3 d = normalize(vDirection);
          float around = atan(d.z, d.x), land = smoothstep(-0.12, 0.12, d.x);
          vec3 above = skyColor(d);
          float distanceDown = 1.0 / max(-d.y, 0.02);
          vec2 block = floor(vec2(around * 9.0, distanceDown * 2.0));
          vec3 city = ${vec3(ground)} * (0.6 + 0.9 * random(block));
          city = mix(city, city * vec3(0.45, 0.65, 0.35), step(0.86, random(block + 7.0)));
          vec3 below = mix(skyColor(vec3(d.x, abs(d.y), d.z)) * 0.35 + ${vec3(ground)} * vec3(0.05, 0.2, 0.35), city, land);
          below = mix(skyColor(vec3(d.x, 0.0, d.z)), below, smoothstep(0.0, 0.16, -d.y));   // haze towards the horizon
          float roofs = land * (0.01 + 0.06 * pow(random(vec2(floor(around * 14.0), 3.0)), 3.0));
          vec3 skyline = mix(above, city, 0.55);
          gl_FragColor = vec4(d.y > roofs ? above : d.y > 0.0 ? skyline : below, 1.0);
        }`
    }));
    const surroundings = new THREE.Scene(), generator = new THREE.PMREMGenerator(renderer);
    surroundings.add(sphere);
    scene.environment = generator.fromScene(surroundings, 0, 0.1, 100).texture;
    scene.environmentIntensity = 1.2; // light that bounces between the houses
    generator.dispose(); sphere.geometry.dispose(); sphere.material.dispose();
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
  const across = SHADOW_REACH, low = SHADOW_REACH * Math.sin(SUN_HEIGHT), high = low + 200 * Math.cos(SUN_HEIGHT);
  sun.shadow.mapSize.set(4096, 1536);
  Object.assign(sun.shadow.camera, { left: -across, right: across, bottom: -low, top: high, near: 1000, far: 7000 });
  sun.shadow.camera.updateProjectionMatrix();

  const sideways = new THREE.Vector3(0, 1, 0).cross(sunDirection).normalize(), upwards = sunDirection.clone().cross(sideways);
  const pixelX = 2 * across / 4096, pixelY = (low + high) / 1536;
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
  return { sun, sunDirection, addAir, setMirrored, setClouds, glsl, uniforms, update, skyLight, sunColor, SUNLIGHT };
};
