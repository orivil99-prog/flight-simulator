// The feeling of speed: motion blur, a view that widens, a kick and a light shake.
//
// The world is first drawn into a picture that also remembers the depth of every pixel.
// The blur works on that picture. The plane is not in it: the plane is drawn afterwards,
// straight on the screen, so it stays sharp and its colours cannot smear.
window.createSpeed = function createSpeed(renderer, scene, camera, parts) {
  'use strict';
  const { sun, plane, maxSpeed, hits } = parts;

  // ---------- All settings ----------
  const SETTINGS = {
    blur: {
      on: true,
      samples: 10,
      shutter: 1 / 75,        // seconds of movement that are smeared together, at any frame rate
      longest: 0.045,         // longest blur, as a part of the screen height
      calm: 0.42,             // radius around the flight direction where the blur grows from almost zero
      center: 0.12            // strength left at the exact point of flight
    },
    view: {
      normal: 60,             // degrees, at low speed
      wider: 25,              // extra degrees at full speed
      from: 0.2,              // the view starts to widen at this part of the full speed
      curve: 1.25,            // above 1: most of the change comes at high speed
      follow: 2.2             // how quickly it follows (higher = quicker)
    },
    kick: { degrees: 6, opening: 5, fading: 1.6, full: 0.3 }, // full: throttle ahead of speed by this much = whole kick
    turbo: { degrees: 7, shake: 0.8 },                        // the plane pulls away from the camera; more shake
    crash: { back: 48, up: 8, follow: 1.5, shake: 1.6 },      // the camera moves away to show the explosion (metres, degrees)
    shake: { degrees: 0.075, metres: 0.035, curve: 2.2 },
    camera: { back: 20, up: 4.5 }                             // metres behind and above the plane, at the normal view
  };
  const PLANE_LAYER = 2;
  const { damp, clamp, degToRad } = THREE.MathUtils;

  // ---------- View, kick and shake ----------
  let wide = 0, kick = 0, shake = 0, clock = 0, away = 0, blast = 0;
  const free = new THREE.Vector3(), offset = new THREE.Vector3(), sway = new THREE.Vector3(), turn = new THREE.Quaternion(), euler = new THREE.Euler();
  const halfTan = (degrees) => Math.tan(degToRad(degrees / 2));
  // Smooth, never repeating movement between about -1 and 1.
  const wobble = (t, seed) => (Math.sin(t * 23.1 + seed) + Math.sin(t * 37.7 + seed * 2.3) * 0.7 + Math.sin(t * 61.3 + seed * 4.1) * 0.4) / 2.1;

  function reset(speed) {
    wide = wideAt(speed / maxSpeed); kick = 0; shake = 0; away = 0; blast = 0;
  }
  function wideAt(part) {
    const { from, curve } = SETTINGS.view;
    return clamp((part - from) / (1 - from), 0, 1) ** curve;
  }
  // Places the camera behind the plane. rotation = the smoothed direction of the camera.
  // look: the chosen view (see views.js). seat: 0 = outside, 1 = the pilot's eyes.
  let pulled = 1;
  const seat = new THREE.Vector3(), above = new THREE.Vector3();
  function placeCamera(dt, rotation, flight, look, eye, arc) {
    const part = flight.crashed ? 0 : flight.speed / maxSpeed, { view } = SETTINGS;
    clock += dt;
    wide = damp(wide, wideAt(part), view.follow, dt);
    const push = flight.crashed ? 0 : clamp((flight.throttle - part) / SETTINGS.kick.full, 0, 1);
    kick = damp(kick, push, push > kick ? SETTINGS.kick.opening : SETTINGS.kick.fading, dt);
    const boost = flight.turbo || 0;
    shake = damp(shake, Math.min(part, 1) ** SETTINGS.shake.curve + boost * SETTINGS.turbo.shake, 3, dt);
    const place = look, calmer = look.shake;
    blast *= Math.exp(-2.6 * dt);

    const base = view.normal + view.wider * wide, fov = base + SETTINGS.kick.degrees * kick + SETTINGS.turbo.degrees * boost + look.degrees;
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
    // A wider view makes things smaller; coming closer by the same amount keeps the plane's size.
    const closer = halfTan(view.normal) / halfTan(base), move = SETTINGS.shake.metres * shake * calmer, angle = degToRad((SETTINGS.shake.degrees * shake + SETTINGS.crash.shake * blast) * calmer);
    sway.set(wobble(clock, 1), wobble(clock, 5), 0).multiplyScalar(move);
    offset.set(0, place.up * closer, place.back * closer).add(sway).applyQuaternion(rotation);
    camera.position.copy(plane.position).add(offset);
    // From far away a building could be in the way: come closer until the place is free.
    let free_ = 1;
    if (look.back > SETTINGS.camera.back + 1) while (free_ > 0.35 && hits(camera.position, 3)) camera.position.copy(plane.position).addScaledVector(offset, free_ -= 0.1);
    pulled = free_ < pulled ? free_ : damp(pulled, free_, 2, dt);
    if (pulled < 0.999) camera.position.copy(plane.position).addScaledVector(offset, pulled);
    if (flight.crashed) {
      // Move back only while the way is free, so the camera never ends inside a building.
      const next = damp(away, 1, SETTINGS.crash.follow, dt);
      free.set(0, SETTINGS.crash.up, SETTINGS.crash.back).multiplyScalar(next).applyQuaternion(rotation).add(camera.position);
      if (!hits(free, 4)) away = next;
      camera.position.add(free.set(0, SETTINGS.crash.up, SETTINGS.crash.back).multiplyScalar(away).applyQuaternion(rotation));
    }
    camera.position.y = Math.max(camera.position.y, 3);
    camera.quaternion.copy(rotation);
    if (look.seat > 0) { // on the way into the cockpit, or in it
      seat.set(...eye).add(sway).applyQuaternion(plane.quaternion).add(plane.position);
      above.set(0, Math.sin(look.seat * Math.PI) * arc, 0).applyQuaternion(plane.quaternion);
      camera.position.lerp(seat, look.seat).add(above);
      camera.quaternion.slerp(plane.quaternion, look.seat);
    }
    camera.quaternion.multiply(turn.setFromEuler(euler.set(wobble(clock, 9) * angle, wobble(clock, 13) * angle, wobble(clock, 17) * angle)));
  }

  // ---------- The picture of the world, with depth ----------
  const world = new THREE.WebGLRenderTarget(16, 16, {
    samples: 4, stencilBuffer: true, resolveStencilBuffer: false, // copying the stencil is not needed and very slow
    format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type,
    depthTexture: new THREE.DepthTexture(16, 16, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat)
  });
  const uniforms = {
    world: { value: world.texture }, depth: { value: world.depthTexture }, screen: { value: new THREE.Vector2() },
    corner: { value: new THREE.Vector3() }, across: { value: new THREE.Vector3() }, upwards: { value: new THREE.Vector3() },
    moved: { value: new THREE.Vector3() }, before: { value: new THREE.Matrix4() }, now: { value: new THREE.Matrix4() },
    near: { value: 1 }, far: { value: 1 }, height: { value: 0 }, amount: { value: 0 }, longest: { value: 0 }, calm: { value: 1 }, center: { value: 0 },
    aim: { value: new THREE.Vector2(0.5, 0.5) },
    // The night glasses (see night.js). glass: 0 off, 1 on. gain, grain, edge: how bright, how much noise, how dark the rim is. hot: warm things: where on the screen (x, y), how far, how big.
    height_: { value: 1 }, glass: { value: 0 }, gain: { value: 1 }, grain: { value: 0 }, rim: { value: 0 }, lines: { value: 0 }, tick: { value: 0 }, hots: { value: 0 }, hot: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }
  };
  const blur = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      varying vec2 vAt;
      uniform sampler2D world, depth; uniform vec2 screen, aim; uniform float height_; uniform vec3 corner, across, upwards, moved; uniform mat4 before, now;
      uniform float near, far, height, amount, longest, calm, center, glass, gain, grain, rim, lines, tick; uniform int hots; uniform vec4 hot[16];
      float metres(vec2 at) { return near * far / (far - (far - near) * texture2D(depth, at).r); }
      float noise_(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + tick) * 43758.5453); }
      // What the glasses show: only light and dark, many times stronger. The colour is laid over everything later.
      vec3 glasses(vec3 color, float distance_) {
        float light = dot(color, vec3(0.3, 0.55, 0.15));
        light = light * gain / (1.0 + light * gain * 0.55);
        if (lines > 0.0 && distance_ < 9000.0) {                        // the edges of things, drawn thin
          vec2 px = 1.3 / screen; float bend = abs(metres(vAt + vec2(px.x, 0.0)) + metres(vAt - vec2(px.x, 0.0)) - 2.0 * distance_) + abs(metres(vAt + vec2(0.0, px.y)) + metres(vAt - vec2(0.0, px.y)) - 2.0 * distance_);
          light += lines * smoothstep(0.02, 0.12, bend / distance_) * (1.0 - smoothstep(3000.0, 9000.0, distance_));
        }
        for (int i = 0; i < hots; i++) {                                // warm things shine
          vec4 h = hot[i]; float size = max(h.w * height_ / h.z, 0.006), off = length((vAt - h.xy) * vec2(screen.x / screen.y, 1.0)) / size;
          if (off < 1.0) light += step(abs(distance_ - h.z), h.w * 1.6) * 1.5 * (1.0 - 0.35 * off);
          light += 0.10 * exp(-off * off * 0.5);
        }
        vec2 spot = floor(vAt * screen / 1.6);
        light += (noise_(spot) - 0.5) * grain * (0.3 + 0.7 * sqrt(max(light, 0.0))) + step(0.9993, noise_(spot + 31.0)) * grain * 1.6;
        light *= 1.0 - rim * smoothstep(0.42, 0.95, length((vAt - 0.5) * vec2(min(screen.x / screen.y, 1.5), 1.0)));
        return vec3(max(light, 0.0));
      }
      void main() {
        // Where this pixel is in the world, counted from the camera.
        vec3 way = corner + across * vAt.x + upwards * vAt.y;           // reaches 1 metre ahead
        float d = texture2D(depth, vAt).r, distance_ = near * far / (far - (far - near) * d);
        // The flat ground and the sea are not in the depth buffer; their height is known: 0.
        if (d >= 1.0) distance_ = way.y < -1.0e-5 ? min(height / -way.y, 1.0e6) : 1.0e6;
        vec3 point = way * distance_;
        // Where the same place was seen in the last frame.
        vec4 old = before * vec4(point + moved, 1.0), new_ = now * vec4(point, 1.0);
        vec2 path = old.w > 0.1 ? (new_.xy / new_.w - old.xy / old.w) * 0.5 * amount : vec2(0.0);

        float aspect = screen.x / screen.y;
        path *= mix(center, 1.0, smoothstep(0.0, calm, length((vAt - aim) * vec2(aspect, 1.0))));
        float size = length(path * vec2(aspect, 1.0));
        path *= longest * (1.0 - exp(-size / longest)) / max(size, 1.0e-6);   // never longer than the limit

        vec3 color = texture2D(world, vAt).rgb;
        if (length(path * screen) > 0.7) {
          float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          color = vec3(0.0);
          for (int i = 0; i < ${SETTINGS.blur.samples}; i++) {
            float t = (float(i) + noise) / ${SETTINGS.blur.samples}.0 - 0.5;
            color += min(texture2D(world, clamp(vAt + path * t, vec2(0.0), vec2(1.0))).rgb, vec3(6.0));
          }
          color /= ${SETTINGS.blur.samples}.0;
        }
        if (glass > 0.0) color = mix(color, glasses(color, distance_), glass);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.00583715, 0.06711056)))) - 0.5) / 255.0; // hides colour steps
      }`
  });
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), blur);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene(), quadCamera = new THREE.Camera();
  quadScene.add(quad);

  // ---------- The plane on its own layer ----------
  // For things that are drawn after the blur: a building between them and the camera still hides them.
  function hideBehindWorld(material) {
    const earlier = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, r) => {
      earlier.call(material, shader, r);
      Object.assign(shader.uniforms, { worldDepth: uniforms.depth, worldSize: uniforms.screen });
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D worldDepth; uniform vec2 worldSize;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (texture2D(worldDepth, gl_FragCoord.xy / worldSize).r < gl_FragCoord.z) discard;');
    };
    material.customProgramCacheKey = () => key + ':speed';
    material.needsUpdate = true;
  }
  sun.layers.enable(PLANE_LAYER);
  function wrap(model) {
    const done = new Set();
    model.traverse((part) => {
      part.layers.set(PLANE_LAYER);
      if (!part.material || done.has(part.material)) return;
      done.add(part.material);
      hideBehindWorld(part.material);
    });
  }
  wrap(plane);

  // ---------- Drawing one frame ----------
  const size = new THREE.Vector2(), right = new THREE.Vector3(), up = new THREE.Vector3(), back = new THREE.Vector3(), heading = new THREE.Vector4();
  const oldPosition = new THREE.Vector3(), oldView = new THREE.Matrix4();
  let known = false; // is there a last frame to compare with?

  function render(dt, view = camera) {
    renderer.getDrawingBufferSize(size);
    if (world.width !== size.x || world.height !== size.y) world.setSize(size.x, size.y);
    view.updateMatrixWorld();

    // This frame's camera without its position: distances stay small and exact.
    const tall = halfTan(view.fov), matrix = uniforms.now.value.copy(view.matrixWorldInverse).setPosition(0, 0, 0).premultiply(view.projectionMatrix);
    view.matrixWorld.extractBasis(right, up, back);
    uniforms.across.value.copy(right).multiplyScalar(2 * tall * view.aspect);
    uniforms.upwards.value.copy(up).multiplyScalar(2 * tall);
    uniforms.corner.value.copy(back).negate().addScaledVector(uniforms.across.value, -0.5).addScaledVector(uniforms.upwards.value, -0.5);
    uniforms.moved.value.subVectors(view.position, oldPosition);
    uniforms.before.value.copy(oldView);
    uniforms.screen.value.copy(size); uniforms.height_.value = 0.5 / tall;
    uniforms.near.value = view.near; uniforms.far.value = view.far; uniforms.height.value = Math.max(view.position.y, 0.1);

    // The movement of one frame, scaled to a fixed shutter time: equal at 30 and 120 FPS.
    const follows = known && dt > 0 && uniforms.moved.value.length() < 60;
    uniforms.amount.value = follows && SETTINGS.blur.on ? SETTINGS.blur.shutter / dt : 0;
    uniforms.longest.value = SETTINGS.blur.longest; uniforms.calm.value = SETTINGS.blur.calm; uniforms.center.value = SETTINGS.blur.center;
    // The point on the screen that the camera moves towards.
    heading.set(uniforms.moved.value.x, uniforms.moved.value.y, uniforms.moved.value.z, 0).applyMatrix4(matrix);
    if (heading.w > 1e-4) uniforms.aim.value.set(heading.x / heading.w * 0.5 + 0.5, heading.y / heading.w * 0.5 + 0.5);
    else uniforms.aim.value.set(0.5, 0.5);

    renderer.setRenderTarget(world);
    renderer.render(scene, view);                   // everything but the plane
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCamera);         // blurred, on the screen
    const layers = view.layers.mask, clear = renderer.autoClear;
    const exposure = renderer.toneMappingExposure; renderer.toneMappingExposure = exposure * api.lift;
    view.layers.set(PLANE_LAYER); renderer.autoClear = false;
    renderer.render(scene, view);                   // the plane, sharp
    renderer.toneMappingExposure = exposure; view.layers.mask = layers; renderer.autoClear = clear;

    oldPosition.copy(view.position); oldView.copy(matrix); known = true;
  }
  const forget = () => { known = false; };          // after a jump there is nothing to blur
  const toggleBlur = () => { SETTINGS.blur.on = !SETTINGS.blur.on; return SETTINGS.blur.on; };

  const jolt = (amount) => { blast = amount; };

  // lift: how much brighter the plane is drawn (the night glasses, see night.js)
  const api = { lift: 1, wrap, SETTINGS, hideBehindWorld, jolt, placeCamera, reset, render, forget, toggleBlur, uniforms };
  return api;
};
