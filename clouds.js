// Volumetric clouds: a real 3D density that is followed step by step along every line
// of sight (ray marching). There are no cloud pictures.
//
// 1. A map of the sky (24 x 24 km, repeating) says where clouds stand, how high they
//    are and how far away the nearest cloud is, so that empty air is skipped in one jump.
// 2. A small repeating 3D noise makes the puffs, a finer one eats away at the edges.
// 3. The clouds are drawn at half resolution and averaged over a few frames.
// 4. The result is laid over the city and sky. The depth buffer keeps it behind
//    buildings. The plane is drawn after it, at full resolution, and works out for itself
//    how much cloud is between it and the camera, so no cloud can bleed over its edges.
window.createClouds = function createClouds(renderer, atmosphere) {
  'use strict';

  // ---------- Settings ----------
  const BASE = 500, TOP = 1100, PERIOD = 24000, MAP_SIZE = 512, FARTHEST = 3000; // metres
  const PUFFS = 1150, DETAIL = 170;          // size of the repeating noises, metres
  const THICKNESS = 0.05;                    // light lost per metre inside a cloud
  const STEPS = 52, RANGE = 32000;
  const WIND = [5, 1.5];                     // metres per second: from the sea to the land
  const FIRST_CLOUD = [210, 330, 980];       // x, z, radius: ahead of the starting point
  const f = (n) => { const s = String(+n.toFixed(6)); return /[.e]/.test(s) ? s : s + '.0'; };

  let seed = 20240;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------- 3D noise ----------
  // Round cells (Worley noise): 1 in the middle of a puff, 0 between puffs. Repeats seamlessly.
  function worley(size, cells, out, weight) {
    const points = Float32Array.from({ length: cells ** 3 * 3 }, random), scale = cells / size, wrap = (n) => (n + cells) % cells;
    for (let z = 0, i = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      const px = (x + 0.5) * scale, py = (y + 0.5) * scale, pz = (z + 0.5) * scale;
      const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      let best = 9;
      for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const k = ((wrap(cz + dz) * cells + wrap(cy + dy)) * cells + wrap(cx + dx)) * 3;
        const ax = cx + dx + points[k] - px, ay = cy + dy + points[k + 1] - py, az = cz + dz + points[k + 2] - pz;
        const d = ax * ax + ay * ay + az * az;
        if (d < best) best = d;
      }
      out[i] += weight * Math.max(0, 1 - Math.sqrt(best));
    }
  }
  // Soft waves (Perlin noise).
  function perlin(size, cells, out, weight) {
    const slopes = Float32Array.from({ length: cells ** 3 * 3 }, () => random() * 2 - 1), scale = cells / size;
    const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
    for (let z = 0, i = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
      const px = x * scale, py = y * scale, pz = z * scale, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
      const fx = px - cx, fy = py - cy, fz = pz - cz, u = ease(fx), v = ease(fy), w = ease(fz);
      const corner = (dx, dy, dz) => {
        const k = ((((cz + dz) % cells) * cells + (cy + dy) % cells) * cells + (cx + dx) % cells) * 3;
        return slopes[k] * (fx - dx) + slopes[k + 1] * (fy - dy) + slopes[k + 2] * (fz - dz);
      };
      out[i] += weight * mix(mix(mix(corner(0, 0, 0), corner(1, 0, 0), u), mix(corner(0, 1, 0), corner(1, 1, 0), u), v),
        mix(mix(corner(0, 0, 1), corner(1, 0, 1), u), mix(corner(0, 1, 1), corner(1, 1, 1), u), v), w);
    }
  }
  // Stretches the values to the full range from 0 to 1 and stores them.
  function volume(size, values) {
    const sorted = Float32Array.from(values).sort(), low = sorted[Math.floor(sorted.length * 0.01)], high = sorted[Math.floor(sorted.length * 0.99)];
    const texture = new THREE.Data3DTexture(Uint8Array.from(values, (v) => Math.min(1, Math.max(0, (v - low) / (high - low))) * 255), size, size, size);
    texture.format = THREE.RedFormat;
    texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true; texture.unpackAlignment = 1; texture.needsUpdate = true;
    return texture;
  }
  const puffMap = (() => {
    const size = 64, soft = new Float32Array(size ** 3), round = new Float32Array(size ** 3);
    perlin(size, 4, soft, 1); perlin(size, 8, soft, 0.5);
    worley(size, 5, round, 0.6); worley(size, 10, round, 0.28); worley(size, 20, round, 0.12);
    return volume(size, soft.map((s, i) => (s * 0.55 + 0.5 + round[i]) / (2 - round[i]) + round[i] * 0.35)); // Perlin-Worley
  })();
  const detailMap = (() => {
    const size = 32, values = new Float32Array(size ** 3);
    worley(size, 4, values, 0.62); worley(size, 8, values, 0.38);
    return volume(size, values);
  })();

  // ---------- Map of the clouds ----------
  // Red: 1 in the middle of a cloud, 0 outside. Green: height. Blue: distance to the nearest cloud.
  const texel = PERIOD / MAP_SIZE;
  const cloudMap = (() => {
    const n = MAP_SIZE, cover = new Float32Array(n * n), height = new Float32Array(n * n).fill(0.4), clouds = [];
    const apart = (a, b) => { const d = Math.abs(a - b) % PERIOD; return Math.min(d, PERIOD - d); };
    const place = (x, z, radius) => {
      clouds.push([x, z, radius]);
      const top = Math.min(1, 0.34 + radius / 1250), parts = [[0, 0, 0.72]], count = 5 + Math.floor(random() * 4), start = random() * 6.28;
      for (let k = 0; k < count; k++) {
        const angle = start + (k + random() * 0.6) / count * 6.28, out = 0.38 + random() * 0.24;
        parts.push([Math.cos(angle) * out, Math.sin(angle) * out * 0.85, 0.3 + random() * 0.18]);
      }
      const reach = Math.ceil(radius * 1.3 / texel), cx = Math.floor(x / texel), cz = Math.floor(z / texel);
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
        const at = ((cz + j + 2 * n) % n) * n + (cx + i + 2 * n) % n, dx = ((cx + i + 0.5) * texel - x) / radius, dz = ((cz + j + 0.5) * texel - z) / radius;
        let value = 0;
        for (const [px, pz, r] of parts) value = Math.max(value, (1 - ((dx - px) ** 2 + (dz - pz) ** 2) / (r * r)) * (0.55 + 0.63 * r));
        if (value > cover[at]) cover[at] = value;
        if (Math.hypot(dx, dz) < 1.3) height[at] = Math.max(height[at], top);
      }
    };
    place(...FIRST_CLOUD);
    for (let tries = 0, area = 0; tries < 9000 && area < 0.47 * PERIOD * PERIOD; tries++) {
      const x = random() * PERIOD, z = random() * PERIOD, radius = 330 + 720 * random() ** 1.7;
      if (clouds.some(([a, b, r], k) => Math.hypot(apart(a, x), apart(b, z)) < (r + radius) * (k ? 0.92 : 1.25))) continue;
      place(x, z, radius); area += Math.PI * radius * radius;
    }
    // Distances, spread from each cell to its neighbours in a few sweeps.
    const distance = Float32Array.from(cover, (c) => (c > 0 ? 0 : 1e6)), D = Math.SQRT2;
    for (let sweep = 0; sweep < 2; sweep++) {
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const at = j * n + i, up = ((j + n - 1) % n) * n, l = (i + n - 1) % n, r = (i + 1) % n;
        distance[at] = Math.min(distance[at], distance[j * n + l] + 1, distance[up + i] + 1, distance[up + l] + D, distance[up + r] + D);
      }
      for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) {
        const at = j * n + i, down = ((j + 1) % n) * n, l = (i + n - 1) % n, r = (i + 1) % n;
        distance[at] = Math.min(distance[at], distance[j * n + r] + 1, distance[down + i] + 1, distance[down + l] + D, distance[down + r] + D);
      }
    }
    const bytes = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      bytes[i * 4] = Math.min(1, cover[i]) * 255; bytes[i * 4 + 1] = height[i] * 255;
      // A little less than the real distance, so a jump never lands inside a cloud.
      bytes[i * 4 + 2] = Math.floor(Math.min(1, Math.max(0, distance[i] * 0.92 - 1.5) * texel / FARTHEST) * 255); bytes[i * 4 + 3] = 255;
    }
    const texture = new THREE.DataTexture(bytes, n, n);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true; texture.needsUpdate = true;
    return texture;
  })();

  // ---------- Shader code: density and light ----------
  const { sunDirection, sunColor, skyLight, SUNLIGHT } = atmosphere;
  const shared = { cloudMap: { value: cloudMap }, cloudDrift: { value: new THREE.Vector2() }, cloudLean: { value: new THREE.Vector2() } };
  const volumes = { puffMap: { value: puffMap }, detailMap: { value: detailMap }, cloudSun: { value: new THREE.Vector3() }, cloudSky: { value: new THREE.Vector3() }, cloudGround: { value: new THREE.Vector3() } };
  atmosphere.follow(() => {                                          // the light changes with the hour
    shared.cloudLean.value.set(sunDirection.x, sunDirection.z).divideScalar(Math.max(sunDirection.y, 0.12));
    volumes.cloudSun.value.set(...sunColor).multiplyScalar(SUNLIGHT * 0.3); volumes.cloudSky.value.set(...skyLight).divideScalar(Math.PI);
    volumes.cloudGround.value.set(...sunColor.map((v, i) => 0.3 * (v * SUNLIGHT * sunDirection.y + skyLight[i]) / Math.PI));
  });

  // How much sun gets through the clouds to a point below or between them.
  const shadowGlsl = `
    uniform sampler2D cloudMap; uniform vec2 cloudDrift, cloudLean;
    float cloudShadow(vec3 p) {
      float blocked = 0.0;
      for (int i = 0; i < 3; i++) {
        float up = ${f(BASE + 60)} + float(i) * 130.0;
        if (p.y > up) continue;
        vec2 map = texture2D(cloudMap, (p.xz + cloudLean * (up - p.y) - cloudDrift) / ${f(PERIOD)}).rg;
        blocked += max(0.0, map.r - 0.22 - 0.25 * float(i) / map.g);
      }
      return 0.3 + 0.7 * exp(-blocked * 5.0);
    }`;
  const densityGlsl = `
    uniform sampler3D puffMap, detailMap; uniform vec3 cloudSun, cloudSky, cloudGround;
    // 0 = clear air, 1 = thick cloud. map = the cloud map at this place.
    float cloudDensity(vec3 p, vec4 map, float level, float detail) {
      float h = (p.y - ${f(BASE)}) / ${f(TOP - BASE)};
      if (h <= 0.0 || h >= map.g || map.r <= 0.0) return 0.0;
      p.xz -= cloudDrift;
      float dome = map.r - pow(h / map.g, 1.9);          // flat below, round above
      if (dome <= 0.0) return 0.0;
      float puffs = textureLod(puffMap, p / ${f(PUFFS)}, level).r;
      float density = dome - (1.0 - puffs) * 0.62;
      if (density <= 0.0) return 0.0;
      if (detail > 0.0) {
        float fine = textureLod(detailMap, (p + vec3(puffs * 40.0)) / ${f(DETAIL)}, level).r;
        density -= (1.0 - fine) * 0.27 * detail * (1.0 - smoothstep(0.05, 0.5, density));
      }
      return clamp(density * 6.5, 0.0, 1.0) * smoothstep(0.0, 0.06, h);
    }
    vec4 cloudAt(vec3 p) { return textureLod(cloudMap, (p.xz - cloudDrift) / ${f(PERIOD)}, 0.0); }

    float forwards(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
    // Light that a point inside a cloud sends to the eye. toSun = cosine between view and sun.
    vec3 cloudLight(vec3 p, float toSun, float level) {
      float h = clamp((p.y - ${f(BASE)}) / ${f(TOP - BASE)}, 0.0, 1.0), thick = 0.0, walked = 0.0, pace = 24.0;
      for (int i = 0; i < 4; i++) {
        vec3 q = p + sunDirection * (walked + pace * 0.5);
        thick += cloudDensity(q, cloudAt(q), level + 0.5 * float(i), 0.0) * pace;
        walked += pace; pace *= 2.1;
      }
      thick *= ${f(THICKNESS)};
      // Light scattered once, a few times and many times: each goes deeper and is more even.
      float once = 0.55 * min(forwards(toSun, 0.72), 7.0) + 0.45 * forwards(toSun, -0.2);
      float light = 0.36 * once * exp(-thick) + 0.42 * mix(1.0, once, 0.3) * exp(-thick * 0.3) + 0.24 * exp(-thick * 0.07) + 0.42 * smoothstep(0.03, 0.4, h);   // the last part: the white glow inside
      return cloudSun * light + cloudSky * (0.9 + 0.9 * h) + cloudGround * (0.55 - 0.35 * h);
    }`;

  // ---------- Drawing the clouds into a small picture ----------
  const target = (count) => {
    const t = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false, count });
    return t;
  };
  const current = target(2);
  let history = target(1), result = target(1);
  const view = {
    eye: { value: new THREE.Vector3() }, corner: { value: new THREE.Vector3() }, across: { value: new THREE.Vector3() }, upwards: { value: new THREE.Vector3() },
    size: { value: new THREE.Vector2() }, frame: { value: 0 }
  };
  const fullScreen = 'out vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const viewGlsl = `
    precision highp float; precision highp sampler3D;
    in vec2 vAt; uniform vec3 eye, corner, across, upwards; uniform vec2 size; uniform float frame;`;
  const march = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { ...view, ...shared, ...volumes, ...atmosphere.uniforms, hillMap: { value: null }, hillBox: { value: new THREE.Vector4(0, 0, 1, 1) }, hills: { value: 0 } },
    vertexShader: fullScreen,
    fragmentShader: `
      ${viewGlsl} uniform sampler2D hillMap; uniform vec4 hillBox; uniform float hills;
      float overHills(vec3 p) { return p.y - textureLod(hillMap, (p.xz - hillBox.xy) / hillBox.zw, 0.0).r; }
      layout(location = 0) out vec4 outColor; layout(location = 1) out vec4 outDistance;
      ${atmosphere.glsl.replaceAll('cameraPosition', 'eye')}
      ${shadowGlsl} ${densityGlsl}
      void main() {
        vec3 way = normalize(corner + across * vAt.x + upwards * vAt.y);
        outColor = vec4(0.0); outDistance = vec4(${f(RANGE)});
        // The part of the line between the lowest base and the highest top.
        float t = 0.0, end = ${f(RANGE)};
        if (abs(way.y) > 1.0e-5) {
          float a = (${f(BASE)} - eye.y) / way.y, b = (${f(TOP)} - eye.y) / way.y;
          t = max(0.0, min(a, b)); end = min(end, max(a, b));
        } else if (eye.y < ${f(BASE)} || eye.y > ${f(TOP)}) return;
        if (t >= end) return;
        // Mountains (see land.js) stand in the clouds: the line ends where it meets one.
        if (hills > 0.5) {
          float far = min(end, 24000.0), was = t; for (int i = 1; i <= 40; i++) { float k = float(i) / 40.0, next = mix(t, far, k * k); if (overHills(eye + way * next) < 0.0) { float a = was, b = next; for (int j = 0; j < 6; j++) { float m = 0.5 * (a + b); if (overHills(eye + way * m) < 0.0) b = m; else a = m; } end = b; break; } was = next; }
          if (t >= end) return;
        }
        // Every pixel starts at a slightly different place, which turns stripes into fine noise.
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * frame, vec2(0.06711056, 0.00583715))));
        float flat_ = max(length(way.xz), 0.02), toSun = dot(way, sunDirection), left = 1.0, seen = 0.0, middle = 0.0;
        vec3 light = vec3(0.0);
        t += jitter * (5.0 + t * 0.011);
        for (int i = 0; i < ${STEPS} && t < end; i++) {
          vec3 p = eye + way * t;
          vec4 map = cloudAt(p);
          float pace = min(5.0 + t * 0.011, 130.0) * (1.0 + 1.6 * (1.0 - left)), jump = map.b * ${f(FARTHEST)} / flat_;
          if (jump > pace) { t += jump - pace * jitter * 0.5; continue; }    // empty air
          float level = clamp(log2(max(t, 1.0) / 1700.0), 0.0, 4.0);
          float density = cloudDensity(p, map, level, 1.0 - smoothstep(5000.0, 9000.0, t));
          if (density > 0.004) {
            float through = exp(-density * ${f(THICKNESS)} * pace), part = left * (1.0 - through);
            light += cloudLight(p, toSun, level) * part;
            middle += t * part; seen += part; left *= through;
            if (left < 0.012) { left = 0.0; break; }
            t += pace;
          } else t += pace * 1.5;
        }
        if (seen < 0.002) return;
        middle /= seen;
        light = throughAir(light / seen, way * middle);              // haze in front of the cloud
        float alpha = (1.0 - left) * (1.0 - smoothstep(${f(RANGE * 0.6)}, ${f(RANGE * 0.97)}, middle));
        outColor = vec4(light * alpha, alpha); outDistance = vec4(middle);
      }`
  });

  // Averages the noise away: the new picture is mixed with the last ones, moved to where
  // each cloud is now. Old colours that no longer fit their surroundings are dropped.
  const settle = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { ...view, now: { value: current.textures[0] }, far: { value: current.textures[1] }, before: { value: null }, lastView: { value: new THREE.Matrix4() }, keep: { value: 0 } },
    vertexShader: fullScreen,
    fragmentShader: `
      ${viewGlsl}
      layout(location = 0) out vec4 outColor;
      uniform sampler2D now, far, before; uniform mat4 lastView; uniform float keep;
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy), most = ivec2(size) - 1;
        vec4 here = texelFetch(now, at, 0), low = here, high = here, sum = here; float nearest = texelFetch(far, at, 0).r;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          if (x == 0 && y == 0) continue;
          ivec2 q = clamp(at + ivec2(x, y), ivec2(0), most);
          vec4 c = texelFetch(now, q, 0);
          low = min(low, c); high = max(high, c); sum += c; nearest = min(nearest, texelFetch(far, q, 0).r);
        }
        vec4 soft = mix(here, sum / 9.0, 0.25);
        vec4 last = lastView * vec4(eye + normalize(corner + across * vAt.x + upwards * vAt.y) * nearest, 1.0);
        vec2 uv = last.xy / last.w * 0.5 + 0.5;
        bool inside = last.w > 0.0 && all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)));
        vec4 margin = (high - low) * 0.1;
        outColor = inside ? mix(soft, clamp(texture(before, uv), low - margin, high + margin), keep) : soft;
      }`
  });
  const quadGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(quadGeometry, march), quadScene = new THREE.Scene(), quadCamera = new THREE.Camera();
  quad.frustumCulled = false; quadScene.add(quad);

  // ---------- Laying the clouds over the city and the sky ----------
  const overlay = new THREE.Mesh(quadGeometry, new THREE.ShaderMaterial({
    depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { clouds: { value: null }, depth: { value: 1 } },
    // From below, the layer lies behind everything that the depth buffer already holds. From
    // inside or above the layer, buildings are lower than every cloud and lie behind it.
    vertexShader: 'uniform float depth; varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, depth, 1.0); }',
    fragmentShader: `
      uniform sampler2D clouds; varying vec2 vAt;
      void main() {
        vec4 cloud = texture2D(clouds, vAt);
        if (cloud.a < 0.002) discard;
        gl_FragColor = vec4(cloud.rgb / cloud.a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * cloud.a, cloud.a);
      }`
  }));
  overlay.frustumCulled = false;
  overlay.renderOrder = 1001; // after the sky

  // ---------- The plane: drawn after the clouds, with the cloud in front of it added ----------
  function wrapPlane(plane) {
    const done = new Set();
    plane.traverse((part) => {
      part.renderOrder = 1002;
      if (!part.material || done.has(part.material)) return;
      const material = part.material, before = material.onBeforeCompile, key = material.customProgramCacheKey();
      done.add(material);
      material.onBeforeCompile = (shader, r) => {
        before.call(material, shader, r);
        Object.assign(shader.uniforms, shared, volumes, { sunDirection: atmosphere.uniforms.sunDirection });
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\nuniform vec3 sunDirection;\n${shadowGlsl}\n${densityGlsl}`)
          .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
            /(getShadow\( directionalShadowMap\[ i \].*?vDirectionalShadowCoord\[ i \] \) : 1\.0;)/,
            '$1\n directLight.color *= cloudShadow(cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz);'))
          .replace('#include <tonemapping_fragment>', `
            {
              vec3 way = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; float thick = 0.0;
              if (max(cameraPosition.y, cameraPosition.y + way.y) > ${f(BASE)} && cameraPosition.y < ${f(TOP + 30)}) {
                for (int i = 0; i < 4; i++) { vec3 p = cameraPosition + way * (float(i) + 0.5) / 4.0; thick += cloudDensity(p, cloudAt(p), 0.0, 1.0) * 0.25; }
                if (thick > 0.0) gl_FragColor.rgb = mix(cloudLight(cameraPosition + way * 0.5, dot(normalize(way), sunDirection), 0.0), gl_FragColor.rgb, exp(-thick * length(way) * ${f(THICKNESS)}));
              }
            }
            #include <tonemapping_fragment>`);
      };
      material.customProgramCacheKey = () => key + ':clouds';
      material.needsUpdate = true;
    });
  }

  // ---------- Every frame ----------
  const lastPosition = new THREE.Vector3(1e9, 0, 0), size = new THREE.Vector2(), right = new THREE.Vector3(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  let clock = 0, frame = 0;
  function draw(material, where) {
    quad.material = material;
    renderer.setRenderTarget(where);
    renderer.render(quadScene, quadCamera);
  }
  // In another country with mountains: its heights, and where nothing of the sky is seen (in a tunnel).
  let there = null;
  function visit(shore, closed) { there = shore ? { closed } : null; const u = march.uniforms; if (shore) { u.hillMap.value = shore.map; u.hillBox.value.set(shore.x, shore.z, shore.wide, shore.deep); } }
  function update(camera, dt) {
    march.uniforms.hills.value = there && camera.position.y >= BASE - 20 ? 1 : 0; overlay.visible = !(there && there.closed(camera.position));
    clock += dt; frame = (frame + 1) % 64;
    shared.cloudDrift.value.set(WIND[0] * clock, WIND[1] * clock);
    renderer.getDrawingBufferSize(size).multiplyScalar(0.5).ceil();
    let keep = 0.88;
    if (current.width !== size.x || current.height !== size.y) {
      for (const t of [current, history, result]) t.setSize(size.x, size.y);
      keep = 0;
    }
    camera.updateMatrixWorld();
    if (lastPosition.distanceTo(camera.position) > 60) keep = 0; // the camera jumped: forget the old picture
    lastPosition.copy(camera.position);

    const tall = Math.tan(camera.fov * Math.PI / 360);
    camera.matrixWorld.extractBasis(right, up, ahead);
    view.eye.value.copy(camera.position);
    view.across.value.copy(right).multiplyScalar(2 * tall * camera.aspect);
    view.upwards.value.copy(up).multiplyScalar(2 * tall);
    view.corner.value.copy(ahead).negate().addScaledVector(view.across.value, -0.5).addScaledVector(view.upwards.value, -0.5);
    view.size.value.copy(size); view.frame.value = frame;

    const redraw = renderer.shadowMap.needsUpdate, clear = renderer.autoClear;
    renderer.shadowMap.needsUpdate = false; renderer.autoClear = false;
    draw(march, current);
    settle.uniforms.before.value = history.texture; settle.uniforms.keep.value = keep;
    draw(settle, result);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = redraw; renderer.autoClear = clear;

    settle.uniforms.lastView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    overlay.material.uniforms.clouds.value = result.texture;
    overlay.material.uniforms.depth.value = camera.position.y < BASE - 20 ? 1 : -1;
    [history, result] = [result, history];
  }
  // Is this point well inside a cloud? (The water then does not need its mirror picture.)
  function inside(p) {
    if (p.y < BASE + 40 || p.y > TOP) return false;
    const cell = (v, drift) => ((Math.floor((v - drift) / texel) % MAP_SIZE) + MAP_SIZE) % MAP_SIZE, { x, y } = shared.cloudDrift.value;
    const at = (cell(p.z, y) * MAP_SIZE + cell(p.x, x)) * 4, bytes = cloudMap.image.data;
    return bytes[at] / 255 - ((p.y - BASE) / (TOP - BASE) / (bytes[at + 1] / 255)) ** 1.9 > 0.62;
  }
  // A new flight starts with the same sky: a large cloud ahead.
  const restart = () => { clock = 0; };

  atmosphere.setClouds(shadowGlsl, shared);
  return { visit, update, restart, inside, overlay, wrapPlane, cloudMap, march };
};
