// The sea, the marina and the river.
//
// Large waves are Gerstner waves: every point of the water moves in a circle, which
// makes sharp crests and wide valleys. Smaller ripples only tilt the surface. A wave
// that is smaller than a pixel cannot be drawn, so it is counted as roughness
// instead: the water then looks right from far away and does not flicker.
//
// The city is drawn a second time, upside down and at half resolution, and the
// water shows that picture as its reflection.
window.createWater = function createWater(renderer, scene, atmosphere, materials, city) {
  'use strict';

  // ---------- Settings ----------
  // [length in metres, direction in degrees (0 = straight towards the beach), steepness]
  const WAVES = [
    [83, 8, 0.036], [57, -21, 0.040], [41, 31, 0.042], [29.5, -4, 0.048],
    [20.7, 47, 0.046], [14.3, -38, 0.050], [9.7, 17, 0.052], [6.6, -62, 0.050]
  ].map(([length, degrees, steepness]) => {
    const angle = degrees * Math.PI / 180, k = 2 * Math.PI / length;
    return { length, k, x: Math.cos(angle), z: Math.sin(angle), steepness, height: steepness / k, speed: Math.sqrt(9.81 * k) };
  });
  // Ripple pictures: [size in metres, turned by degrees, metres per second, strength]
  const RIPPLES = [[67, 23, 2.3, 0.55], [23.7, -41, 1.5, 0.8], [7.9, 71, 0.9, 0.9], [2.7, 10, 0.5, 0.8]];
  const REFLECTION_SIZE = 0.5, REFLECTION_TOP = 2600; // no mirrored city above this height
  const { MARINA, breakwaters, riverMouth, river } = city.coast;
  const f = (n) => { const s = String(+n.toFixed(6)); return /[.e]/.test(s) ? s : s + '.0'; };

  // ---------- Ripple picture ----------
  // Many small waves that fit exactly in the picture. Red and green: slope. Blue: slope
  // squared; far away it tells how rough the water is after the slopes average out.
  const RANGE = 0.55;
  const rippleMap = (() => {
    const size = 512, random = materials.randomFrom(77), sine = new Float32Array(size), sx = new Float32Array(size * size), sz = new Float32Array(size * size);
    for (let i = 0; i < size; i++) sine[i] = Math.sin(i / size * 2 * Math.PI);
    for (let n = 0; n < 72; n++) {
      const cycles = 3 * Math.pow(12, random()), angle = (random() + random() + random() - 1.5) * 1.9;
      const kx = Math.round(Math.cos(angle) * cycles), kz = Math.round(Math.sin(angle) * cycles), length = Math.hypot(kx, kz);
      if (!length) continue;
      const slope = 0.036, ax = kx / length * slope, az = kz / length * slope, start = Math.floor(random() * size);
      for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
        const s = sine[(start + kx * x + kz * y) & (size - 1)];
        sx[i] += ax * s; sz[i] += az * s;
      }
    }
    const bytes = new Uint8Array(size * size * 4), clamp = (v) => Math.max(-1, Math.min(1, v / RANGE));
    for (let i = 0; i < size * size; i++) {
      const a = clamp(sx[i]), b = clamp(sz[i]);
      bytes[i * 4] = Math.round(127.5 + 127.5 * a); bytes[i * 4 + 1] = Math.round(127.5 + 127.5 * b);
      bytes[i * 4 + 2] = Math.min(255, Math.round(255 * (a * a + b * b))); bytes[i * 4 + 3] = 255;
    }
    const texture = materials.dataTexture(size, bytes);
    texture.anisotropy = Math.min(2, texture.anisotropy); // ripples are blurred in the distance anyway
    return texture;
  })();

  // ---------- Map of the coast ----------
  // Red: distance to the nearest breakwater (0 to 40 m). Green: how sheltered the water is.
  const MAP = { x: -400, z: -6700, width: 420, depth: 13400, step: 2 };
  const coastMap = (() => {
    const w = MAP.width / MAP.step, h = MAP.depth / MAP.step, bytes = new Uint8Array(w * h * 4);
    const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < w * h; i++) { bytes[i * 4] = 255; bytes[i * 4 + 3] = 255; }
    const visit = (x0, z0, x1, z1, point) => {
      const column = (x) => Math.min(w - 1, Math.max(0, Math.floor((x - MAP.x) / MAP.step))), row = (z) => Math.min(h - 1, Math.max(0, Math.floor((z - MAP.z) / MAP.step)));
      for (let r = row(z0); r <= row(z1); r++) for (let c = column(x0); c <= column(x1); c++) {
        point(MAP.x + (c + 0.5) * MAP.step, MAP.z + (r + 0.5) * MAP.step, (r * w + c) * 4);
      }
    };
    for (const [x0, z0, x1, z1] of breakwaters) {
      const dx = x1 - x0, dz = z1 - z0, long = dx * dx + dz * dz;
      visit(Math.min(x0, x1) - 42, Math.min(z0, z1) - 42, Math.max(x0, x1) + 42, Math.max(z0, z1) + 42, (x, z, i) => {
        const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / long));
        bytes[i] = Math.min(bytes[i], Math.hypot(x - x0 - dx * t, z - z0 - dz * t) / 40 * 255);
      });
      if (x0 === x1 && x0 > -200) visit(x0, z0 - 30, 0, z1 + 30, (x, z, i) => { // the quiet side, towards the beach
        const calm = 0.6 * smooth(-30, 25, Math.min(z - z0, z1 - z)) * smooth(x0, x0 + 12, x) * smooth(0, 70, -x);
        bytes[i + 1] = Math.max(bytes[i + 1], calm * 255);
      });
    }
    visit(-262, MARINA[0], 20, MARINA[1], (x, z, i) => {
      bytes[i + 1] = 255 * smooth(-262, -245, x) * smooth(0, 12, Math.min(z - MARINA[0], MARINA[1] - z));
    });
    visit(-90, riverMouth - 90, 20, riverMouth + 90, (x, z, i) => {
      bytes[i + 1] = Math.max(bytes[i + 1], 255 * smooth(90, 35, Math.hypot(x, z - riverMouth)));
    });
    const texture = new THREE.DataTexture(bytes, w, h);
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  })();

  // ---------- Reflection ----------
  const mirror = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mirrorCamera = new THREE.PerspectiveCamera();
  mirrorCamera.layers.set(1);           // only large things are on layer 1
  atmosphere.sun.layers.enable(1);

  // ---------- Shader ----------
  const softMap = materials.noiseMap.clone(); // the same soft noise, with a cheaper filter
  softMap.anisotropy = 1; softMap.needsUpdate = true;
  const uniforms = {
    softMap: { value: softMap }, rippleMap: { value: rippleMap }, coastMap: { value: coastMap }, mirrorMap: { value: mirror.texture },
    mirrorMatrix: { value: new THREE.Matrix4() }, mirrorAmount: { value: 0 }, time: { value: 0 },
    shoreOn: { value: 0 }, shoreMap: { value: coastMap }, shoreBox: { value: new THREE.Vector4(0, 0, 1, 1) },   // another country has its own coast (see land.js)
    wavePhase: { value: WAVES.map(() => 0) }, center: { value: new THREE.Vector2() }
  };
  const WAVE_COUNT = WAVES.length;
  const tables = `
    uniform float wavePhase[${WAVE_COUNT}]; uniform float time;
    const vec4 WAVE[${WAVE_COUNT}] = vec4[](${WAVES.map((w) => `vec4(${f(w.x)}, ${f(w.z)}, ${f(w.k)}, ${f(w.steepness)})`).join(', ')});`;
  const vec3 = (hex, scale = 1) => { const c = new THREE.Color(hex); return `vec3(${f(c.r * scale)}, ${f(c.g * scale)}, ${f(c.b * scale)})`; };
  const sunSide = new THREE.Vector2(atmosphere.sunDirection.x, atmosphere.sunDirection.z).normalize();

  const waterMaterial = (still) => materials.extend(new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp
  }), still ? 'river' : 'sea', {
    uniforms,
    vertexHead: `varying vec2 vGround; varying vec3 vPoint; uniform vec2 center; uniform float shoreOn; uniform sampler2D shoreMap; uniform vec4 shoreBox; ${tables}`,
    vertex: still ? 'vGround = position.xz; vPoint = position;' : `
      transformed.xz += center;
      if (shoreOn < 0.5) transformed.x = min(transformed.x, 12.0);
      vGround = transformed.xz;
      {
        // Waves that the mesh is too coarse to show are left out here; the shading still has them.
        float spacing = length(position.xz) * 0.045, open = smoothstep(4.0, 90.0, shoreOn > 0.5 ? -29.0 * textureLod(shoreMap, (vGround - shoreBox.xy) / shoreBox.zw, 0.0).r : -vGround.x);
        if (shoreOn < 0.5) open *= 1.0 - 0.93 * smoothstep(-275.0, -250.0, vGround.x) * step(${f(MARINA[0])}, vGround.y) * step(vGround.y, ${f(MARINA[1])});
        for (int i = 0; i < ${WAVE_COUNT}; i++) {
          vec4 w = WAVE[i];
          float size = w.w / w.z * open * (1.0 - smoothstep(0.12, 0.3, spacing * w.z / 6.2832));
          float angle = dot(w.xy, vGround) * w.z - wavePhase[i];
          transformed.y += size * cos(angle);
          transformed.xz -= size * sin(angle) * w.xy;
        }
      }
      vPoint = transformed;`,
    head: `
      varying vec2 vGround; varying vec3 vPoint;
      uniform sampler2D softMap, rippleMap, coastMap, mirrorMap, shoreMap; uniform float shoreOn; uniform vec4 shoreBox; uniform mat4 mirrorMatrix; uniform float mirrorAmount; ${tables}
      vec2 turned(vec2 p, vec2 a) { return vec2(p.x * a.x + p.y * a.y, -p.x * a.y + p.y * a.x); }
      vec2 turnedBack(vec2 p, vec2 a) { return vec2(p.x * a.x - p.y * a.y, p.x * a.y + p.y * a.x); }`,
    color: `
      vec2 p = vGround, dx = dFdx(p), dy = dFdy(p), slope = vec2(0.0);
      float pixel = max(length(dx), length(dy)), offshore = shoreOn > 0.5 ? -29.0 * textureLod(shoreMap, (p - shoreBox.xy) / shoreBox.zw, 0.0).r : -p.x, inland = -offshore;
      float unseen = 0.0025;        // squared slopes too small to see: roughness
      float crest = 0.0, foam = 0.0, foamAt = 0.0, calm = 1.0, open = 0.0, depth = 3.0, film = 0.0;
      // Gusts of wind: large irregular areas of smoother and rougher water.
      float gust = 0.6 * texture2D(softMap, p / 3170.0 + time * 0.0006).r + 0.4 * texture2D(softMap, turned(p, vec2(0.8, 0.6)) / 1130.0 - time * 0.001).a;
      // Two moving pictures give the pattern of the foam.
      float lace = 0.5 * texture2D(softMap, p / 31.0 + vec2(time * 0.006, 0.0)).g + 0.5 * texture2D(softMap, turned(p, vec2(0.6, 0.8)) / 11.3 - vec2(0.0, time * 0.012)).g;
      lace = clamp(0.5 + (lace - 0.5) * 2.0, 0.0, 1.0);
      ${still ? '' : `
      vec4 coast = texture2D(coastMap, (p - vec2(${f(MAP.x)}, ${f(MAP.z)})) / vec2(${f(MAP.width)}, ${f(MAP.depth)}));
      if (shoreOn > 0.5) coast = vec4(1.0, 0.0, 0.0, 1.0);
      calm = coast.g;
      // 1 on the sandy beach, 0 at the marina quay and the river mouth.
      float beach = 1.0 - smoothstep(${f(MARINA[0] - 25)}, ${f(MARINA[0] - 5)}, p.y) * (1.0 - smoothstep(${f(MARINA[1] + 5)}, ${f(MARINA[1] + 25)}, p.y));
      beach *= smoothstep(48.0, 75.0, abs(p.y - ${f(riverMouth)}));
      if (shoreOn > 0.5) beach = 0.45;

      // Rows of breaking waves roll in; each one runs up the sand and slides back.
      bool nearBeach = offshore < 125.0;
      float detail = log2(max(pixel, 0.01) * 512.0);
      vec4 shoreA = vec4(0.5), shoreB = vec4(0.5);
      if (nearBeach) {
        shoreA = textureLod(softMap, vec2(p.y / 2310.0, 0.17), detail - 11.2);
        shoreB = textureLod(softMap, vec2(p.y / 613.0, 0.61), detail - 9.3);
      }
      float arrival = time / 8.5 + shoreA.r * 5.0 + shoreB.r * 1.6, atSand = fract(arrival);
      float runUp = 0.6 + beach * (2.2 + 6.5 * shoreB.a) * sin(3.14159 * sqrt(atSand)) + beach * (lace - 0.5) * 1.6;
      float edge = beach > 0.0 ? mix(0.0, runUp, beach) : 0.0;
      if (inland > edge && shoreOn < 0.5) discard;
      film = smoothstep(-2.0, 0.5, inland);
      depth = 2.2 * (1.0 - exp(-max(offshore, 0.0) / 22.0)) + 25.0 * (1.0 - exp(-max(offshore, 0.0) / 850.0)) + max(offshore, 0.0) * 0.003;
      depth *= 0.72 + 0.56 * texture2D(softMap, p / vec2(410.0, 970.0)).r;
      depth = mix(max(depth, 0.02), 4.0, (1.0 - beach) * calm);
      open = smoothstep(4.0, 90.0, offshore);

      // Large waves, each stronger in some areas than in others, so no pattern repeats.
      vec4 areaA = texture2D(softMap, turned(p, vec2(0.96, 0.28)) / 1370.0), areaB = texture2D(softMap, turned(p, vec2(0.6, -0.8)) / 890.0);
      vec4 area = vec4(areaA.r, areaB.a, areaB.r, areaA.a);
      float strength = open * (1.0 - 0.93 * calm) * (0.72 + 0.56 * gust), high = 0.0;
      for (int i = 0; i < ${WAVE_COUNT}; i++) {
        vec4 w = WAVE[i];
        float steep = w.w * strength * (0.25 + 1.5 * area[i % 4]), angle = dot(w.xy, p) * w.z - wavePhase[i];
        float across = (abs(dot(w.xy, dx)) + abs(dot(w.xy, dy))) * w.z, seen = exp(-0.3 * across * across);
        slope -= w.xy * (steep * seen * sin(angle));
        unseen += 0.5 * steep * steep * (1.0 - seen * seen);
        if (i < 5) crest += cos(angle) * seen * 0.2;
      }

      if (nearBeach) {
      // Foam of the breaking rows.
      float row = offshore / 25.0 + arrival, behind = fract(row), wide = smoothstep(5.0, 16.0, abs(dx.x) + abs(dy.x));
      float broken = smoothstep(0.38, 0.62, textureLod(softMap, vec2(p.y / 190.0, floor(row) * 0.137), detail - 7.6).r);
      float zone = beach * (1.0 - smoothstep(30.0, 80.0, offshore + 30.0 * (shoreA.a - 0.5))) * (1.0 - 0.6 * calm) * step(inland, 0.0);
      float roller = smoothstep(0.0, 0.05, behind) * exp(-behind * 4.5);
      foam = zone * mix(roller * (0.45 + 0.75 * broken), 0.16, wide) * 1.25;
      slope.x += zone * (1.0 - wide) * 0.3 * (exp(-behind * 9.0) - 0.11);
      foam = max(foam, beach * (1.0 - smoothstep(0.0, 1.3, edge - inland)) * 0.95);                         // edge of the water on the sand
      foam = max(foam, beach * smoothstep(-13.0, 0.0, inland) * mix(0.62, 0.3, atSand));                    // thin foam sliding back
      }
      // Water churning around the rocks, more on the side of the open sea.
      float rocks = coast.r * 40.0, surge = 0.5 + 0.5 * sin(time * 0.75 + p.y * 0.045 + gust * 9.0);
      foam = max(foam, (1.0 - calm * 0.75) * 1.15 * (1.0 - smoothstep(6.0, 13.0 + 9.0 * surge, rocks + (lace - 0.5) * 6.0)));
      // Whitecaps: a few small ones, on the highest crests, where the wind is strong.
      if (crest > 0.5 && pixel < 9.0) {
        float windy = textureLod(softMap, p / 173.0 - time * vec2(0.008, 0.002), detail - 7.4).g;
        foam = max(foam, open * (1.0 - calm) * smoothstep(0.5, 0.75, crest) * smoothstep(0.66, 0.74, windy) * smoothstep(0.42, 0.6, gust) * (1.0 - smoothstep(2.0, 9.0, pixel)));
      }
      `}
      // Ripples.
      {
        float ripple = ${still ? '0.42' : 'mix(mix(0.55, 1.0, open), 0.4, calm) * (0.6 + 0.8 * gust) * (1.0 - 0.7 * film)'};
        vec3 r; vec2 s; float extra;
        ${RIPPLES.map(([size, degrees, speed, strength]) => {
          const a = degrees * Math.PI / 180, turn = `vec2(${f(Math.cos(a))}, ${f(Math.sin(a))})`, power = f(strength * RANGE);
          return `
        r = texture2D(rippleMap, (turned(p, ${turn}) - vec2(${f(speed)} * time, 0.0)) / ${f(size)}).rgb;
        s = (r.xy * 2.0 - 1.0) * (1.0 - smoothstep(${f(size * 0.008)}, ${f(size * 0.035)}, pixel)); extra = max(0.0, r.z - dot(s, s));
        slope -= turnedBack(s, ${turn}) * (${power} * ripple); unseen += extra * ${f((strength * RANGE) ** 2)} * ripple * ripple;`;
        }).join('')}
      }
      foamAt = smoothstep(1.0 - foam, 1.45 - foam, lace) * step(0.01, foam);
      if (foamAt > 0.0) foamAt *= 0.75 + 0.25 * textureLod(softMap, p / 2.9, log2(max(pixel, 0.01) * 177.0)).b;

      // Colour: light that went down to the sand and back, and light scattered by the water.
      vec3 water = ${still ? 'vec3(0.030, 0.075, 0.062)' : 'mix(vec3(0.008, 0.045, 0.125), vec3(0.018, 0.170, 0.245), exp(-depth / 6.5))'};
      vec3 through = exp(-${still ? 'vec3(1.1, 0.7, 0.9)' : 'vec3(0.62, 0.19, 0.11)'} * depth);
      vec3 floorColor = mix(vec3(0.44, 0.45, 0.42), ${vec3(0xe6d3a3)} * vec3(0.56, 0.52, 0.47), smoothstep(-22.0, 0.0, ${still ? 'p.x' : 'inland'}));
      vec3 body = mix(water, floorColor, through);
      float surfaceRoughness = 1.0;`,
    rough: 'roughnessFactor = surfaceRoughness;',
    normal: 'normal = normalize((viewMatrix * vec4(slope.x * 0.3, 1.0, slope.y * 0.3, 0.0)).xyz);',
    skyLight: `vec3(${atmosphere.skyLight.map((v) => f(v * 1.2)).join(', ')})`,
    // Runs after the light was computed for a white surface (diffuseColor is white).
    finish: `
      {
        vec3 toEye = normalize(cameraPosition - vPoint), white = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse);
        vec3 facing = normalize(vec3(slope.x, 1.0, slope.y));
        float rough = sqrt(unseen), level = max(dot(facing, toEye), 0.02);
        // Fresnel: a mirror at a low angle, clear from above. Rough water is less of a mirror.
        float fresnel = 0.02 + 0.98 * pow(1.0 - level, 5.0 * exp(-2.69 * rough)) / (1.0 + 22.7 * pow(unseen, 0.75));
        vec3 back = reflect(-toEye, facing);
        vec3 toCity = normalize(vec3(back.x, sqrt(back.y * back.y + unseen * 0.03), back.z));
        back.y = sqrt(back.y * back.y + unseen * 0.8);  // unseen waves show higher parts of the sky
        vec3 seen = skyColor(normalize(back));
        // The mirrored city, in the direction in which this wave reflects.
        vec4 at = mirrorMatrix * vec4(vec3(vGround.x, 0.0, vGround.y) + toCity * 170.0, 1.0);
        vec2 uv = at.xy / at.w;
        vec4 city = textureLod(mirrorMap, clamp(uv, 0.001, 0.999), clamp(log2(1.0 + rough * 55.0) - 1.0, 0.0, 4.0));
        city *= mirrorAmount * step(0.0, at.w) * smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x);
        seen = seen * (1.0 - city.a) + city.rgb;

        // Sun glitter. The average brightness follows from how many slopes point at the sun...
        vec3 half_ = normalize(toEye + sunDirection);
        vec2 needed = half_.xz / half_.y - slope;
        float spread = unseen + 0.0008;
        float glow = exp(-dot(needed, needed) / spread) / (3.14159 * spread * pow(half_.y, 4.0));
        glow *= (0.02 + 0.98 * pow(1.0 - max(dot(half_, toEye), 0.0), 5.0)) / (4.0 * max(toEye.y, 0.5 * rough + 0.03));
        // ...and is divided into separate flashes, each a few pixels wide, that live for a moment.
        vec2 q = vec2(dot(vGround, vec2(${f(sunSide.x)}, ${f(sunSide.y)})), dot(vGround, vec2(${f(-sunSide.y)}, ${f(sunSide.x)})));
        vec2 alongStep = vec2(dFdx(q.x), dFdy(q.x)), acrossStep = vec2(dFdx(q.y), dFdy(q.y));
        float reach = max(length(alongStep), 1.0e-4), width = abs(alongStep.x * acrossStep.y - alongStep.y * acrossStep.x) / reach;
        vec2 cell = exp2(ceil(log2(max(vec2(reach, width) * 1.05, 0.08))));
        vec2 grid = q / cell; ivec2 id = ivec2(floor(grid)); vec2 inside = fract(grid) * 2.0 - 1.0;
        float chance = clamp(glow * 0.11, 0.015, 0.32), first = hash(id), second = hash(id + 7919);
        float on = step(fract(first + time * (0.7 + 1.6 * second)), chance);
        float flash = on / chance * exp(-4.0 * dot(inside, inside)) / 0.195;
        vec3 glitter = directLight.color * glow * (0.9 * flash + 0.1) * (1.0 - foamAt);

        float cover = clamp(foamAt, 0.0, 1.0);
        outgoingLight = mix(white * body * (1.0 - fresnel) + seen * fresnel, white * vec3(1.12, 1.08, 1.02), cover) + glitter;
      }`
  });

  // ---------- Sea mesh: rings around the camera, dense near it ----------
  const SECTORS = 224, RADII = [];
  // Beyond 600 m the waves are too low to need a dense mesh.
  for (let radius = 0.8; radius < 140000; radius *= radius < 600 ? 1.046 : 1.25) RADII.push(radius);
  const RINGS = RADII.length;
  const sea = (() => {
    const position = new Float32Array((RINGS * SECTORS + 1) * 3), normal = new Float32Array(position.length), index = [];
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SECTORS; s++) {
      const i = (1 + r * SECTORS + s) * 3, radius = RADII[r], angle = (s + (r % 2) / 2) / SECTORS * 2 * Math.PI;
      position[i] = Math.cos(angle) * radius; position[i + 2] = Math.sin(angle) * radius;
    }
    for (let i = 1; i < normal.length; i += 3) normal[i] = 1;
    // From near to far, so that a near wave hides the water behind it.
    for (let s = 0; s < SECTORS; s++) index.push(0, 1 + (s + 1) % SECTORS, 1 + s);
    for (let r = 0; r < RINGS - 1; r++) for (let s = 0; s < SECTORS; s++) {
      const a = 1 + r * SECTORS + s, b = 1 + r * SECTORS + (s + 1) % SECTORS, c = a + SECTORS, d = b + SECTORS;
      if (r % 2) index.push(a, b, d, a, d, c); else index.push(a, b, c, b, d, c);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setIndex(index);
    return new THREE.Mesh(geometry, waterMaterial(false));
  })();
  sea.frustumCulled = false;
  sea.renderOrder = 15.5; // before the sand, so the water can run over it
  scene.add(sea);
  river.material = waterMaterial(true);
  river.receiveShadow = true;

  // ---------- Every frame ----------
  const frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), size = new THREE.Vector2(), plane = new THREE.Plane(), corner = new THREE.Vector4();
  const seaBox = new THREE.Box3(new THREE.Vector3(-1e5, -1, -1e5), new THREE.Vector3(10, 1, 1e5)), riverBox = new THREE.Box3();
  const half = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const look = new THREE.Vector3(), up = new THREE.Vector3();
  let ready = false;

  function drawReflection(camera) {
    // The same camera, mirrored below the water.
    look.set(0, 0, -1).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mirrorCamera.position.set(camera.position.x, -camera.position.y, camera.position.z);
    mirrorCamera.up.set(up.x, -up.y, up.z);
    mirrorCamera.lookAt(camera.position.x + look.x, -camera.position.y - look.y, camera.position.z + look.z);
    mirrorCamera.updateMatrixWorld();
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix);
    uniforms.mirrorMatrix.value.copy(half).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
    // Cut away everything below the water (Lengyel's tilted near plane).
    plane.setComponents(0, 1, 0, 0).applyMatrix4(mirrorCamera.matrixWorldInverse);
    const e = mirrorCamera.projectionMatrix.elements, n = plane.normal;
    corner.set((Math.sign(n.x) + e[8]) / e[0], (Math.sign(n.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    const scale = 2 / (n.x * corner.x + n.y * corner.y + n.z * corner.z + plane.constant * corner.w);
    e[2] = n.x * scale; e[6] = n.y * scale; e[10] = n.z * scale + 1; e[14] = plane.constant * scale;
    mirrorCamera.projectionMatrixInverse.copy(mirrorCamera.projectionMatrix).invert();

    for (const mesh of city.mirrored) { // houses only near the camera, towers always
      const near = !mesh.userData.box || mesh.userData.distance < 1500;
      if (near) mesh.layers.enable(1); else mesh.layers.disable(1);
    }
    const redraw = renderer.shadowMap.needsUpdate, alpha = renderer.getClearAlpha();
    renderer.shadowMap.needsUpdate = false; // shadows are drawn with the main picture
    renderer.setClearAlpha(0);
    atmosphere.setMirrored(true);
    renderer.setRenderTarget(mirror);
    renderer.render(scene, mirrorCamera);
    renderer.setRenderTarget(null);
    atmosphere.setMirrored(false);
    renderer.setClearAlpha(alpha);
    renderer.shadowMap.needsUpdate = redraw;
  }

  function update(camera, seconds, hidden = false) {
    uniforms.time.value = seconds % 36000;
    WAVES.forEach((w, i) => { uniforms.wavePhase.value[i] = (w.speed * seconds) % (2 * Math.PI); });
    uniforms.center.value.set(camera.position.x, camera.position.z);

    renderer.getDrawingBufferSize(size).multiplyScalar(REFLECTION_SIZE).ceil();
    if (mirror.width !== size.x || mirror.height !== size.y) mirror.setSize(size.x, size.y);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    riverBox.min.set(Math.max(0, camera.position.x - 4000), -1, riverMouth - 300); riverBox.max.set(camera.position.x + 4000, 1, riverMouth + 300);
    sea.visible = frustum.intersectsBox(seaBox);
    const amount = THREE.MathUtils.clamp((REFLECTION_TOP - camera.position.y) / 800, 0, 1);
    const needed = ready && !hidden && amount > 0 && (sea.visible || frustum.intersectsBox(riverBox));
    uniforms.mirrorAmount.value = needed ? amount : 0;
    if (needed) drawReflection(camera);
    ready = true; // the first picture has no shadow map yet
  }

  // How high the water is here now. The same waves as in the picture, also where the picture leaves small ones out.
  let there = null;
  function visit(on) {
    there = on ? api.shore : null; uniforms.shoreOn.value = on ? 1 : 0; if (on) { uniforms.shoreMap.value = there.map; uniforms.shoreBox.value.set(there.x, there.z, there.wide, there.deep); }
    seaBox.max.x = on ? 1e5 : 10;
  }
  function height(x, z) {
    const shore = there ? there.high(x, z) * 29 : x; if (shore > -4) return 0;
    const { center, wavePhase } = uniforms, spacing = Math.hypot(x - center.value.x, z - center.value.y) * 0.045, smooth = THREE.MathUtils.smoothstep;
    let open = smooth(-shore, 4, 90), y = 0;
    if (!there && z > MARINA[0] && z < MARINA[1]) open *= 1 - 0.93 * smooth(x, -275, -250);
    WAVES.forEach((w, i) => { y += w.height * open * (1 - smooth(spacing * w.k / 6.2832, 0.12, 0.3)) * Math.cos((w.x * x + w.z * z) * w.k - wavePhase.value[i]); });
    return y;
  }

  const api = { update, height, sea, mirror, uniforms, visit, shore: null };
  return api;
};
