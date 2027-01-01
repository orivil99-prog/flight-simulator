// Realistic (PBR) surface materials. Every texture here is computed when the
// game starts; there are no image files.
//
// Each surface has a colour, a roughness (0 mirror - 1 matt), a metalness and a
// normal (tiny slopes that catch the light). Textures are averaged by the
// graphics card in the distance, which is what prevents flickering.
window.createMaterials = function createMaterials(renderer, atmosphere) {
  'use strict';
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // ---------- Repeating noise ----------
  function randomFrom(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Soft noise that repeats without a seam, in the range 0 to 1, average 0.5.
  function softNoise(size, cells, octaves, seed) {
    const out = new Float32Array(size * size), random = randomFrom(seed);
    let weight = 1, total = 0;
    for (let o = 0; o < octaves && cells <= size; o++, cells *= 2, weight *= 0.5) {
      const grid = Float32Array.from({ length: cells * cells }, random), step = cells / size;
      total += weight;
      for (let y = 0; y < size; y++) {
        const gy = y * step, y0 = Math.floor(gy), ty = gy - y0, sy = ty * ty * (3 - 2 * ty);
        const r0 = y0 * cells, r1 = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < size; x++) {
          const gx = x * step, x0 = Math.floor(gx), tx = gx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
          const a = grid[r0 + x0] * (1 - sx) + grid[r0 + x1] * sx, b = grid[r1 + x0] * (1 - sx) + grid[r1 + x1] * sx;
          out[y * size + x] += (a * (1 - sy) + b * sy) * weight;
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, 0.5 + (out[i] / total - 0.5) * 1.7));
    return out;
  }
  function dataTexture(size, bytes) {
    const texture = new THREE.DataTexture(bytes, size, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
    return texture;
  }
  // Turns a height picture into slopes (red, green); blue and alpha carry extra data.
  function slopeTexture(size, height, metresPerPixel, strength, blue) {
    const bytes = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const at = (dx, dy) => height[((y + dy + size) % size) * size + (x + dx + size) % size];
      const nx = (at(-1, 0) - at(1, 0)) / (2 * metresPerPixel) * strength, ny = (at(0, -1) - at(0, 1)) / (2 * metresPerPixel) * strength;
      const length = Math.hypot(nx, ny, 1), i = (y * size + x) * 4;
      bytes[i] = 127.5 + 127.5 * nx / length;
      bytes[i + 1] = 127.5 + 127.5 * ny / length;
      bytes[i + 2] = 255 * (blue ? blue[y * size + x] : 0.5);
      bytes[i + 3] = 255;
    }
    return dataTexture(size, bytes);
  }

  // Red: large soft spots. Green: medium spots. Blue: fine grain. Alpha: other large spots.
  const noiseMap = (() => {
    const size = 512, bytes = new Uint8Array(size * size * 4);
    [softNoise(size, 4, 5, 1), softNoise(size, 24, 4, 2), softNoise(size, 256, 2, 3), softNoise(size, 4, 5, 4)]
      .forEach((layer, c) => layer.forEach((value, i) => { bytes[i * 4 + c] = value * 255; }));
    return dataTexture(size, bytes);
  })();
  const grainMap = slopeTexture(256, softNoise(256, 24, 4, 5), 1, 9);

  // 12 x 12 m of beach: wind ripples, grains and trails of footprints.
  const sandMap = (() => {
    const size = 1024, metres = 12, pixel = metres / size;
    const height = new Float32Array(size * size), shade = new Float32Array(size * size).fill(0.7);
    const bend = softNoise(size, 6, 3, 6), grain = softNoise(size, 256, 2, 7), strength = softNoise(size, 5, 2, 8);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x, wave = Math.sin(2 * Math.PI * (46 * x / size + 5 * y / size) + bend[i] * 13);
      height[i] = 0.011 * wave * strength[i] + 0.004 * grain[i];
      shade[i] += 0.16 * wave * strength[i] + 0.25 * (grain[i] - 0.5);
    }
    const random = randomFrom(9);
    const press = (cx, cy, angle) => { // one footprint, 28 x 11 cm
      const cos = Math.cos(angle), sin = Math.sin(angle), reach = Math.ceil(0.24 / pixel);
      for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
        const mx = dx * pixel, my = dy * pixel, along = mx * cos + my * sin, across = -mx * sin + my * cos;
        const d = Math.hypot(along / 0.15, across / (0.055 + 0.015 * Math.sign(along)));
        if (d > 1.7) continue;
        const i = ((Math.floor(cy / pixel) + dy + size) % size) * size + (Math.floor(cx / pixel) + dx + size) % size;
        if (d < 1) { height[i] = height[i] * 0.3 - 0.035 * (1 - d * d * d); shade[i] -= 0.22 * (1 - d * d); }
        else height[i] += 0.012 * (1 - Math.abs(d - 1.3) / 0.4);
      }
    };
    for (let trail = 0; trail < 7; trail++) {
      let x = random() * metres, y = random() * metres, angle = Math.PI / 2 * (random() < 0.75 ? 1 : 0) + (random() - 0.5);
      if (random() < 0.5) angle += Math.PI;
      for (let step = 0; step < 15; step++) {
        const side = step % 2 ? 0.1 : -0.1;
        press((x - Math.sin(angle) * side + metres) % metres, (y + Math.cos(angle) * side + metres) % metres, angle);
        x = (x + Math.cos(angle) * 0.68 + metres) % metres; y = (y + Math.sin(angle) * 0.68 + metres) % metres;
        angle += (random() - 0.5) * 0.16;
      }
    }
    return slopeTexture(size, height, pixel, 1, shade.map((v) => Math.min(1, Math.max(0, v))));
  })();

  // ---------- Adding our own code to the standard PBR material ----------
  const HELPERS = `
    uniform sampler2D noiseMap; uniform sampler2D grainMap; uniform sampler2D sandMap;
    float hash(ivec2 p) {
      uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
      uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
      return float(n) / 4294967295.0;
    }`;
  function extend(material, name, { vertexHead = '', vertex, head = '', color, rough, metal = '', normal = '', sun = '1.0', finish = '', skyLight = '', uniforms = {} }) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, { noiseMap: { value: noiseMap }, grainMap: { value: grainMap }, sandMap: { value: sandMap } });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexHead}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${HELPERS}\n${head}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${color}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rough}`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${metal}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}\nfloat farSun = ${sun};`);
      // Even light from the sky, for surfaces that compute their own reflections.
      if (skyLight) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_maps>', `irradiance += ${skyLight};`);
      if (finish) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `${finish}\n#include <opaque_fragment>`);
      atmosphere.addAir(shader);
    };
    material.customProgramCacheKey = () => name;
    return material;
  }

  // ---------- Flat ground: sand, asphalt, grass, water, road paint, paving ----------
  const KIND = { paving: 0, sand: 1, asphalt: 2, soil: 3, water: 4, paint: 5, suburb: 6 }; // suburb: the average look of a city seen from far away
  // far: a light version for distant areas, with the average look and no small details.
  const groundMaterial = (far) => extend(new THREE.MeshStandardMaterial({
    // The ground is drawn after the buildings, top layer first. The stencil remembers which
    // pixels are done, so hidden ground costs nothing and layers never flicker.
    vertexColors: true, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp
  }), far ? 'ground-far' : 'ground', {
    vertexHead: 'attribute float kind; flat varying float vKind; varying vec2 vGround;',
    vertex: 'vKind = kind; vGround = position.xz;',
    head: `flat varying float vKind; varying vec2 vGround;
    // A painted city for the far suburbs: roofs with dark streets between them. Where a
    // house is smaller than a pixel it becomes the average colour, so nothing flickers.
    float suburbRandom(vec2 p) { return fract(sin(dot(mod(p, 1024.0), vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 suburb(vec2 p, vec3 wall) {
      const vec2 SIZE = vec2(72.0, 62.0), HOUSE = vec2(27.0, 22.0);
      vec2 pixel = max(abs(dFdx(p)) + abs(dFdy(p)), 0.01), cell = floor(p / SIZE), at = abs(p - (cell + 0.5) * SIZE);
      vec2 inside = mix(clamp((HOUSE - at) / pixel + 0.5, 0.0, 1.0), HOUSE * 2.0 / SIZE, smoothstep(0.3, 1.0, pixel / SIZE));
      float plain = smoothstep(0.3, 1.0, max(pixel.x / SIZE.x, pixel.y / SIZE.y)), r = suburbRandom(cell);
      float house = inside.x * inside.y * mix(step(0.08, r), 0.92, plain);
      vec3 roof = wall * mix(0.75 + 0.5 * suburbRandom(cell + 31.0), 1.0, plain);
      return mix(wall * vec3(0.17, 0.19, 0.17), roof, house) * mix(1.0, 1.2, plain); // from afar, sunlit walls add light
    }
    // At night: warm light of the street lamps on the roads, and small lights in the far suburbs.
    vec3 streetLight(int kind, vec2 p, float wide) {
      const vec3 WARM = vec3(1.0, 0.52, 0.17);
      if (kind == 2) {
        float pixel = max(length(dFdx(p)), length(dFdy(p))), small = 1.0 - smoothstep(4.0, 14.0, pixel);
        vec2 q = abs(fract(vec2(p.x + p.y, p.x - p.y) / 58.0) - 0.5); float pool = 1.0 - smoothstep(0.05, 0.62, length(q));
        return WARM * night * (0.055 + 0.1 * mix(0.42, pool, small)) * (0.7 + 0.6 * wide);
      }
      if (kind == 0) return WARM * night * 0.022 * (0.5 + wide);
      if (kind != 6) return vec3(0.0);
      vec2 size = vec2(36.0, 31.0), cell = floor(p / size), at = abs(p - (cell + 0.5) * size), pixel = max(abs(dFdx(p)) + abs(dFdy(p)), 0.01);
      float r = suburbRandom(cell + 57.0), plain = smoothstep(0.4, 1.3, max(pixel.x / size.x, pixel.y / size.y)), lit = step(0.62, r) * step(max(at.x, at.y), 5.0) * 1.15;
      float town = 0.35 + 1.3 * smoothstep(0.35, 0.75, texture2D(noiseMap, p / 6100.0).r);
      return mix(vec3(1.0, 0.62, 0.28), vec3(0.85, 0.92, 1.0), step(0.93, r)) * night * town * mix(lit, 0.036, plain);
    }`,
    color: far ? `
      vec2 slope = vec2(0.0); float surfaceRoughness = 0.9; vec3 lamps = vec3(0.0);
      {
        float wide = texture2D(noiseMap, vGround / 97.0).r;
        int kind = int(vKind + 0.5);
        if (kind == 1) {
          float wet = 1.0 - smoothstep(6.0, 11.0, vGround.x);
          diffuseColor.rgb *= (0.88 + 0.2 * wide) * mix(vec3(1.0), vec3(0.56, 0.52, 0.47), wet);
          surfaceRoughness = mix(0.95, 0.24, wet);
        } else if (kind == 2) diffuseColor.rgb *= 0.81 + 0.36 * wide;
        else if (kind == 3) diffuseColor.rgb *= 0.79 + 0.4 * wide;
        else if (kind == 6) diffuseColor.rgb = suburb(vGround, diffuseColor.rgb);
        else diffuseColor.rgb *= 0.89 + 0.22 * wide;
        if (night > 0.0) lamps = streetLight(kind, vGround, wide);
      }` : `
      vec2 slope = vec2(0.0); float surfaceRoughness = 0.9; vec3 lamps = vec3(0.0);
      {
        vec2 p = vGround;
        float pixel = max(length(dFdx(p)), length(dFdy(p)));   // metres covered by one pixel
        vec4 wide = texture2D(noiseMap, p / 97.0), near = 0.5 * (texture2D(noiseMap, p / 7.3) + texture2D(noiseMap, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 17.9));
        vec2 grain = texture2D(grainMap, p / 2.3).rg + texture2D(grainMap, vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8) / 5.9).rg - 1.0;
        int kind = int(vKind + 0.5);
        if (kind == 1) {
          float edge = p.x + (texture2D(noiseMap, vec2(0.3, p.y / 60.0)).r - 0.5) * 7.0;
          float wet = 1.0 - smoothstep(6.0, 11.0, edge);
          vec3 sand = texture2D(sandMap, p / 12.0).rgb;
          diffuseColor.rgb *= (0.88 + 0.2 * wide.r + 0.1 * (near.g - 0.5)) * mix(0.62 + 0.54 * sand.b, 1.0, wet * 0.8);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.56, 0.52, 0.47), wet);
          slope = (sand.rg * 2.0 - 1.0) * (1.0 - 0.9 * wet) * 1.3;
          surfaceRoughness = mix(0.95, 0.24, wet);
        } else if (kind == 2) {
          diffuseColor.rgb *= 0.72 + 0.36 * wide.r + 0.26 * near.r + 0.35 * (near.b - 0.5);
          surfaceRoughness = 0.8 + 0.15 * near.g;
          // Repaired rectangles, darker or lighter, with a tar line around them.
          vec2 area = p / vec2(9.0, 13.0); ivec2 id = ivec2(floor(area)); vec2 q = (fract(area) - 0.5) * vec2(9.0, 13.0);
          vec2 size = vec2(0.8 + 2.4 * hash(id + 11), 1.0 + 4.0 * hash(id + 23)) ;
          vec2 middle = (vec2(hash(id + 37), hash(id + 41)) - 0.5) * (vec2(9.0, 13.0) - 2.0 * size);
          vec2 inside = size - abs(q - middle);
          float border = min(inside.x, inside.y), soft = max(pixel, 0.02), some = step(0.45, hash(id));
          float patchArea = some * clamp(border / soft + 0.5, 0.0, 1.0);
          float seam = some * clamp((0.07 - abs(border)) / soft + 0.5, 0.0, 1.0) * min(1.0, 0.14 / soft);
          diffuseColor.rgb *= mix(1.0, hash(id + 5) < 0.65 ? 0.66 : 1.28, patchArea);
          diffuseColor.rgb *= 1.0 - 0.55 * seam;
          // Thin cracks.
          float crack = abs(texture2D(noiseMap, p / 23.0).a - 0.5) * 23.0;
          diffuseColor.rgb *= 1.0 - 0.45 * (1.0 - smoothstep(0.03, 0.12, crack)) * (1.0 - patchArea) * step(0.5, wide.g) * (1.0 - smoothstep(0.1, 0.5, pixel));
          surfaceRoughness = mix(surfaceRoughness, 0.62, seam);
          slope = grain * 0.22;
        } else if (kind == 3) {
          diffuseColor.rgb *= 0.62 + 0.4 * wide.r + 0.34 * near.r;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.08, 0.72), smoothstep(0.5, 0.8, wide.a) * 0.6);
          surfaceRoughness = 0.96; slope = grain * 0.28;
        } else if (kind == 6) {
          diffuseColor.rgb = suburb(vGround, diffuseColor.rgb);
        } else if (kind == 5) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12), smoothstep(0.52, 0.85, near.g) * 0.65);
          surfaceRoughness = 0.6;
        } else {
          diffuseColor.rgb *= 0.8 + 0.22 * wide.r + 0.18 * near.r;
          vec2 tile = abs(fract(p / 0.8) - 0.5) * 0.8;
          float joint = clamp((max(tile.x, tile.y) - 0.385) / max(pixel, 0.004), 0.0, 1.0) * (1.0 - smoothstep(0.06, 0.25, pixel));
          diffuseColor.rgb *= 1.0 - 0.3 * joint;
          surfaceRoughness = 0.85; slope = grain * 0.15;
        }
        if (night > 0.0) lamps = streetLight(kind, p, wide.r);
      }`,
    rough: 'roughnessFactor = surfaceRoughness;',
    normal: 'normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);', finish: 'outgoingLight += lamps;',
    // With a low sun, streets and yards lie mostly in the shade of the houses; sand does not.
    sun: '(vKind > 0.5 && vKind < 1.5) || vGround.x < 85.0 ? 1.0 : vKind > 5.5 ? 0.85 : 0.22'
  });
  const ground = groundMaterial(false), groundFar = groundMaterial(true);

  // ---------- Walls with windows ----------
  // pitch: size of one window cell in metres; low/high: the glass part of it (0 to 1).
  // plaster: 1 for painted walls with rain stains, 0 for metal frames. shutters: 0 or 1.
  function facade(name, { pitch, low, high, glass, plaster, shutters = 0, tilt }, far = false) {
    const f = (n) => n.toFixed(4), vec2 = (a) => `vec2(${a.map(f).join(',')})`, c = new THREE.Color(glass);
    return extend(new THREE.MeshStandardMaterial(), `facade-${name}${far ? '-far' : ''}`, {
      vertexHead: `
        varying vec4 vFacade; varying vec2 vRoof; varying float vTop; flat varying float vSeed; flat varying vec2 vRoofSize;
        #ifndef USE_INSTANCING
        attribute vec4 facade;
        #endif`,
      vertex: `
        #ifdef USE_INSTANCING
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vFacade = abs(normal.x) > 0.5
          ? vec4((position.z + 0.5) * size.z, position.y * size.y, size.y, size.z)
          : vec4((position.x + 0.5) * size.x, position.y * size.y, size.y, size.x);
        vRoof = position.xz * size.xz; vRoofSize = size.xz * 0.5;
        vSeed = floor(mod(instanceMatrix[3].x * 7.0 + instanceMatrix[3].z * 13.0, 4096.0)) + normal.x * 5000.0 + normal.z * 9000.0;
        #else
        vFacade = facade; vRoof = position.xz; vRoofSize = vec2(1.0e5); vSeed = 77.0;
        #endif
        vTop = normal.y;`,
      head: 'varying vec4 vFacade; varying vec2 vRoof; varying float vTop; flat varying float vSeed; flat varying vec2 vRoofSize;',
      color: far ? `
        float surfaceRoughness = 0.95, surfaceMetal = 0.0; vec3 lamps = vec3(0.0);
        if (abs(vTop) < 0.5) { // the average of the detailed version below
          float window = ${f((high[0] - low[0]) * (high[1] - low[1]))} * step(vFacade.y, vFacade.z - 1.0), shut = ${shutters ? '0.45' : '0.0'};
          float glassPart = window * (1.0 - shut);
          vec3 wallColor = diffuseColor.rgb * ${plaster ? '0.96' : '0.92'};
          diffuseColor.rgb = mix(mix(wallColor, vec3(0.44, 0.42, 0.37), window * shut), vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)}), glassPart);
          surfaceRoughness = mix(mix(${plaster ? '0.91' : '0.42'}, 0.6, window * shut), 0.16, glassPart);
          surfaceMetal = mix(${plaster ? '0.0' : '0.55'} * (1.0 - window), 0.85, glassPart);
          if (night > 0.0) {                                    // groups of lit windows, big enough to be seen from far away
            vec2 cell = vec2(vFacade.x / ${f(pitch[0] * 2.2)}, vFacade.y / ${f(pitch[1] * 2)}), blur = fwidth(cell), at = fract(cell); ivec2 id = ivec2(floor(cell)) + ivec2(int(vSeed) * 31, int(vSeed) * 17);
            float one = step(1.0 - 0.36 * night, hash(id)) * step(0.22, at.x) * step(at.x, 0.78) * step(0.25, at.y) * step(at.y, 0.72) * 3.0, soft = smoothstep(0.35, 0.95, max(blur.x, blur.y));
            lamps = mix(vec3(1.0, 0.63, 0.27), vec3(0.8, 0.9, 1.0), step(0.8, hash(id + 77))) * window * night * mix(one, 0.24, soft) * ${plaster ? '0.55' : '0.34'};
          }
        } else diffuseColor.rgb *= vec3(0.75, 0.72, 0.65);` : `
        vec3 lamps = vec3(0.0); float glassPart = 0.0, surfaceRoughness, surfaceMetal = 0.0, detail = 0.0; vec2 lean = vec2(0.0);
        {
          const vec2 low = ${vec2(low)}, high = ${vec2(high)};
          float height = vFacade.z, wall = step(abs(vTop), 0.5);
          // Whole windows only: stretch the cells to fit the wall, and stop below the roof edge.
          float columns = max(1.0, floor(vFacade.w / ${f(pitch[0])} + 0.5)), rows = floor((height - 0.8) / ${f(pitch[1])});
          vec2 cell = vec2(vFacade.x / vFacade.w * columns, vFacade.y / ${f(pitch[1])});
          vec2 blur = max(fwidth(cell), 0.001), q = fract(cell);
          vec2 band = clamp((q - low) / blur + 0.5, 0.0, 1.0) * clamp((high - q) / blur + 0.5, 0.0, 1.0);
          // Where a window is smaller than a pixel, everything fades to its average.
          vec2 fade = smoothstep(0.3, 0.8, blur);
          band = mix(band, high - low, fade);
          detail = 1.0 - max(fade.x, fade.y);
          float window = band.x * band.y * wall * clamp((rows - cell.y) / blur.y + 0.5, 0.0, 1.0);
          ivec2 id = ivec2(floor(cell)) + ivec2(int(vSeed) * 31, int(vSeed) * 17);
          float r1 = hash(id), r2 = hash(id + 101), r3 = hash(id + 211);
          vec2 inside = clamp((q - low) / (high - low), 0.0, 1.0);

          vec2 along = vec2(vFacade.x + vSeed * 3.7, vFacade.y);
          vec3 spots = texture2D(noiseMap, along / 11.0).rgb;
          vec3 baseColor = diffuseColor.rgb, wallColor = baseColor;
          surfaceRoughness = ${plaster ? '0.86 + 0.1 * spots.g' : '0.42'};
          ${plaster ? `
          float streak = smoothstep(0.5, 0.82, texture2D(noiseMap, vec2(along.x / 9.0, along.y / 70.0)).g);
          float fromTop = smoothstep(height - 9.0, height, vFacade.y), nearGround = 1.0 - smoothstep(0.0, 2.2, vFacade.y);
          wallColor *= 0.93 + 0.12 * spots.r + 0.05 * (spots.b - 0.5);
          wallColor *= mix(vec3(1.0), vec3(0.66, 0.63, 0.57), streak * (0.14 + 0.46 * fromTop));
          wallColor *= 1.0 - 0.18 * nearGround;` : 'wallColor *= 0.92; surfaceMetal = 0.55;'}

          vec3 tint = vec3(${f(c.r)}, ${f(c.g)}, ${f(c.b)});
          tint *= mix(vec3(1.0), vec3(0.74 + 0.4 * r1, 0.78 + 0.36 * r1 + 0.06 * r2, 0.82 + 0.36 * r1), detail);
          tint *= 1.0 - 0.45 * detail * smoothstep(0.86, 1.0, inside.y);   // shade of the frame above
          float shut = 0.0; vec3 shutter = vec3(0.0);
          ${shutters ? `
          float closed = r2 < 0.45 ? 0.12 : r2 < 0.8 ? 0.55 : 1.0;
          shut = mix(0.45, smoothstep(1.0 - closed - 0.02, 1.0 - closed + 0.02, inside.y), detail);
          float slats = 0.5 + 0.5 * sin(vFacade.y * 78.0), slatFade = 1.0 - smoothstep(0.02, 0.05, blur.y);
          float which = hash(ivec2(int(vSeed) + 9, 3));
          shutter = (which < 0.55 ? vec3(0.62, 0.61, 0.57) : which < 0.8 ? vec3(0.42, 0.37, 0.29) : vec3(0.22, 0.32, 0.27)) * mix(0.82, 0.6 + 0.44 * slats, slatFade);` : ''}
          glassPart = window * (1.0 - shut);
          diffuseColor.rgb = mix(mix(wallColor, shutter, window * shut), tint, glassPart);
          surfaceRoughness = mix(mix(surfaceRoughness, 0.6, window * shut), mix(0.16, 0.06 + 0.05 * r3, detail), glassPart);
          surfaceMetal = mix(surfaceMetal * (1.0 - window), 0.85, glassPart);
          if (night > 0.0) {                                    // the windows are lit one after another
            float lit = mix(0.26 * night, step(1.0 - 0.36 * night, fract(r3 * 7.31 + r1)), detail), some = mix(1.0, 0.35 + 1.1 * r2, detail);
            vec3 warm = mix(vec3(1.0, 0.60, 0.24), r1 < 0.5 ? vec3(1.0, 0.78, 0.48) : vec3(0.74, 0.88, 1.0), detail * step(0.62, r2));
            lamps = warm * lit * some * glassPart * (0.75 + 0.35 * inside.y) * ${plaster ? '0.95' : '0.55'};
          }
          lean = (vec2(r2, r3) - 0.5) * ${f(tilt)} * detail * step(0.5, window);

          // Roof: dust, dark water stains and a clean raised edge.
          if (wall < 0.5) {
            vec2 place = vRoof + vSeed * 1.7; // two sizes at different angles, so no pattern repeats
            vec4 dust = mix(texture2D(noiseMap, place / 19.0), texture2D(noiseMap, vec2(place.x * 0.8 - place.y * 0.6, place.x * 0.6 + place.y * 0.8) / 71.0), 0.6);
            vec2 toEdge = vRoofSize - abs(vRoof);
            float edge = 1.0 - smoothstep(0.3, 0.45, min(toEdge.x, toEdge.y));
            vec3 roof = baseColor * mix(vec3(0.66, 0.63, 0.57), vec3(0.86, 0.82, 0.74), dust.r) * (0.94 + 0.12 * dust.b);
            roof *= 1.0 - 0.3 * smoothstep(0.6, 0.85, dust.a);
            diffuseColor.rgb = mix(roof, baseColor * 0.92, edge);
            surfaceRoughness = 0.95; surfaceMetal = 0.0; glassPart = 0.0; lamps = vec3(0.0);
          }
        }`,
      rough: 'roughnessFactor = surfaceRoughness;',
      metal: 'metalnessFactor = surfaceMetal;',
      normal: far ? '' : `
        {
          vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, side = cross(up, normal);
          vec2 bumps = (texture2D(grainMap, vFacade.xy / 1.9).rg * 2.0 - 1.0) * ${plaster ? '0.09' : '0.0'} * (1.0 - glassPart);
          normal = normalize(normal + (side * (lean.x + bumps.x) + up * (lean.y + bumps.y)) * step(abs(vTop), 0.5));
        }`,
      finish: 'outgoingLight += lamps;',
      // Neighbouring houses hide the sun from the lower part of a wall.
      sun: 'abs(vTop) > 0.5 ? 1.0 : 1.0 - 0.8 * smoothstep(3.0, 9.0, vFacade.z - vFacade.y) * (1.0 - smoothstep(20.0, 26.0, vFacade.y))'
    });
  }

  // ---------- Everything else: trees, rocks, yachts, balconies ----------
  // surface = roughness and metalness of each part, stored in the shape itself.
  function solid(name, options = {}, roughness = 0, finish = '') {
    return extend(new THREE.MeshStandardMaterial(options), 'solid-' + name, {
      vertexHead: 'varying vec3 vPlace; varying vec2 vSurface; attribute vec2 surface;',
      vertex: `
        vec4 place = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        place = instanceMatrix * place;
        #endif
        vPlace = place.xyz; vSurface = ${roughness ? `vec2(${roughness.toFixed(2)}, 0.0)` : 'surface'};`,
      head: 'varying vec3 vPlace; varying vec2 vSurface;',
      color: `
        vec3 spots = texture2D(noiseMap, vec2(vPlace.x + vPlace.z, vPlace.y * 1.3 + vPlace.z * 0.4) / 6.0).rgb;
        diffuseColor.rgb *= 1.0 + (${options.vertexColors ? 0.5 : 0.2} * (spots.g - 0.5) + 0.12 * (spots.b - 0.5)) * vSurface.x;`,
      rough: 'roughnessFactor = clamp(vSurface.x + 0.12 * (spots.r - 0.5), 0.04, 1.0);',
      metal: 'metalnessFactor = vSurface.y;',
      sun: '0.6', finish
    });
  }

  return { ground, groundFar, KIND, facade, solid, anisotropy, softNoise, randomFrom, extend, dataTexture, noiseMap };
};
