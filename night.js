// The hour of the day: after a while in the air the sun goes down, slowly, over the sea. Then night, with a moon, stars and the lamps
// of the city, and later the sun comes up again behind the hills. The sky itself is in atmosphere.js.
// Also here: the night glasses (Y), and the small lamps on my own plane.
window.createNight = function createNight(parts) {
  'use strict';
  const { atmosphere, renderer, scene, camera, speed, plane, flight, hangar, landing, sound, targets, room, lead } = parts;   // targets: warm things for the best glasses. lead: am I the one who tells the others what time it is
  const { clamp, damp, smoothstep } = THREE.MathUtils;

  // ---------- All settings ----------
  const SETTINGS = {
    day: 240, dusk: 190, night: 330, dawn: 110, again: 300,          // seconds: the first day, the sunset, the night, the sunrise, and every other day
    high: 18, low: -14, west: 12, east: 140,                         // degrees: the sun by day and at night, and where it goes down and comes up
    quick: 9,                                                        // degrees a second, when the hour is changed by hand
    dark: 0.5                                                        // from here it is dark enough to speak about the glasses
  };
  // gain: how many times brighter. grain: noise. rim: how dark the edge is. lines: edges are drawn. tint: the colour of the whole picture. hot: warm things shine.
  const GLASSES = [
    { gain: 6, grain: 0.19, rim: 0.95, lines: 0, tint: [0.30, 1.0, 0.36] },
    { gain: 7.5, grain: 0.11, rim: 0.65, lines: 0, tint: [0.34, 1.0, 0.42] },
    { gain: 8.5, grain: 0.06, rim: 0.38, lines: 0.05, tint: [0.42, 1.0, 0.56] },
    { gain: 9, grain: 0.03, rim: 0.16, lines: 0.12, tint: [0.72, 0.95, 1.0] },
    { gain: 8, grain: 0.015, rim: 0.05, lines: 0.16, tint: [0.80, 0.95, 1.0], hot: true }
  ];
  const TEXT = {
    dusk: tr`השמש שוקעת. עוד מעט יהיה חושך`, dark: tr`חשוך! Y מפעיל ראיית לילה`, dawn: tr`השמש זורחת`, on: tr`ראיית לילה פועלת`, off: tr`ראיית לילה כבויה`, bright: tr`עוד מואר מדי לראיית לילה`,
    modes: { cycle: tr`שעה: יום ולילה מתחלפים`, day: tr`שעה: תמיד יום`, night: tr`שעה: תמיד לילה` },
    levels: [tr`ירוקה ומרעישה`, tr`ירוקה, חזקה יותר`, tr`נקייה ורחבה`, tr`זרחן לבן, עם קווי מתאר`, tr`תרמית: אויבים זוהרים בחושך`]
  };
  const PLACE = 'flight-simulator-hour', MODES = ['cycle', 'day', 'night'];
  let mode = 'cycle', clock = 0, height = SETTINGS.high, side = SETTINGS.west, on = false, shown = 0, level = 0, told = '', ready = false, waited = 0, asked = null;
  try { const saved = localStorage.getItem(PLACE); if (MODES.includes(saved)) mode = saved; } catch { /* nothing saved */ }
  const team = () => { const one = room(); return one && one.flying ? one : null; };
  const rule = () => (team() && !lead() && asked ? asked : mode);    // with friends the host chooses

  // ---------- What time it is ----------
  const ROUND = () => SETTINGS.dusk + SETTINGS.night + SETTINGS.dawn + SETTINGS.again;
  function sunAt(t) {                                                // [height, side, name of the part of the day]
    const { day, dusk, night, dawn, again, high, low, west, east } = SETTINGS;
    if (t < day) return [high, west, 'day'];
    t = (t - day) % ROUND();
    if (t < dusk) return [high + (low - high) * (t / dusk), west, 'dusk'];
    if ((t -= dusk) < night) return [low, t < night / 2 ? west : east, 'night'];
    if ((t -= night) < dawn) return [low + (high - low) * (t / dawn), east, 'dawn'];
    return [high, east + (west - east) * ((t - dawn) / again), 'day'];
  }
  function wish() { const r = rule(); return r === 'day' ? [SETTINGS.high, SETTINGS.west, 'day'] : r === 'night' ? [SETTINGS.low, SETTINGS.west, 'night'] : sunAt(clock); }
  const dark = () => smoothstep(-height, -2.5, 7);
  function choose() {                                                // the button in the window of Escape
    mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length]; try { localStorage.setItem(PLACE, mode); } catch { /* not saved */ }
    if (mode === 'cycle') clock = 0; return mode;
  }

  // ---------- The glasses ----------
  const tint = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { tint: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform vec3 tint; void main() { gl_FragColor = vec4(tint, 1.0); }'
  }));
  tint.frustumCulled = false; const overScene = new THREE.Scene(), overCamera = new THREE.Camera(); overScene.add(tint);
  function press() {
    if (!on && dark() < 0.15) { landing.say(TEXT.bright, 3); return false; }
    on = !on; sound.play('lock', { onScreen: true, rate: on ? 1.5 : 0.8, loud: 0.5 }); landing.say(on ? `${TEXT.on}: ${TEXT.levels[level]}` : TEXT.off, 3); return on;
  }
  const spot = new THREE.Vector3(), ahead = new THREE.Vector3();
  function warm(u) {                                                 // where the warm things are on the screen: the sixteen nearest
    const list = []; camera.getWorldDirection(ahead);
    for (const t of targets()) {
      const p = t.position || t; if (!p || t.lost || t.gone) continue; const far = spot.subVectors(p, camera.position).dot(ahead); if (far < 10 || far > 8000) continue;
      list.push([far, p, t.box ? clamp(Math.max(t.box.wide || 0, t.box.long || 0) * 0.55, 3, 60) : 5]);
    }
    list.sort((a, b) => a[0] - b[0]); let n = 0;
    for (const [far, p, big] of list) { if (n === 16) break; spot.copy(p).project(camera); if (Math.abs(spot.x) > 1.2 || Math.abs(spot.y) > 1.2) continue; u.hot.value[n++].set(spot.x * 0.5 + 0.5, spot.y * 0.5 + 0.5, far, big); }
    u.hots.value = n;
  }

  // ---------- Small lamps on my plane ----------
  const lamps = [[0xff2a18, 1], [0x28ff62, 1], [0xffffff, 0]].map(([color, still]) => {
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); speed.hideBehindWorld(material);
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), material); mesh.layers.set(2); mesh.renderOrder = 1003; mesh.visible = false; scene.add(mesh); return { mesh, still, at: new THREE.Vector3() };
  });
  let fitted = '';
  function fit() {                                                   // the ends of the wings and the tail, from the shape itself
    const model = plane.children[0]; if (!model) return; fitted = hangar.id; plane.updateMatrixWorld(true);
    const back = new THREE.Matrix4().copy(plane.matrixWorld).invert(), one = new THREE.Matrix4(), p = new THREE.Vector3(), left = new THREE.Vector3(), right = new THREE.Vector3(), tail = new THREE.Vector3(); let l = Infinity, r = -Infinity, t = -Infinity;
    const heli = !!PLANES[hangar.id].heli;
    plane.traverse((part) => {
      if (!part.isMesh || part.isInstancedMesh || part.material.transparent || !part.geometry.attributes.position) return; const { position } = part.geometry.attributes, step = Math.max(1, Math.floor(position.count / 4000)); one.multiplyMatrices(back, part.matrixWorld);
      for (let i = 0; i < position.count; i += step) {
        p.fromBufferAttribute(position, i).applyMatrix4(one); if (heli && (p.y > 0.9 || Math.abs(p.x) > 2.2)) continue;   // not the rotor
        if (p.x < l) { l = p.x; left.copy(p); } if (p.x > r) { r = p.x; right.copy(p); } if (p.z > t) { t = p.z; tail.copy(p); }
      }
    });
    lamps[0].at.copy(left); lamps[1].at.copy(right); lamps[2].at.copy(tail);
  }

  // ---------- Every frame ----------
  function update(dt) {
    waited += dt; if (!ready && (waited > 1.5 || rule() !== 'cycle')) ready = atmosphere.prepare(rule() === 'night' || wish()[0] < SETTINGS.high - 3);   // late already, for example at a friend's: everything at once
    clock += dt;
    const [h, s, name] = wish(), step = SETTINGS.quick * dt;
    if (Math.abs(h - height) <= Math.max(step, 0.6)) { height = h; side = s; }
    else { if (Math.abs(s - side) > 5 && height < SETTINGS.low + 0.5) side = s; height += clamp(h - height, -step, step); }
    if (ready) atmosphere.setSun(height, side);
    const { uniforms: u } = speed, deep = dark(), now = deep > SETTINGS.dark ? 'dark' : name;
    if (now !== told) {
      const before = told; told = now;
      if (before && !flight.crashed) { if (now === 'dusk') landing.say(TEXT.dusk, 5); else if (now === 'dark' && !on) landing.say(TEXT.dark, 7); else if (now === 'dawn' && before === 'dark') landing.say(TEXT.dawn, 4); }
    }
    if (on && deep < 0.1) { on = false; landing.say(TEXT.off, 2); }
    shown = damp(shown, on ? 1 : 0, 9, dt); if (Math.abs(shown - (on ? 1 : 0)) < 0.01) shown = on ? 1 : 0;
    const G = GLASSES[level]; u.glass.value = shown;
    if (shown) { u.gain.value = G.gain / (0.12 + 0.88 * deep) * 0.9; u.grain.value = G.grain; u.rim.value = G.rim; u.lines.value = G.lines; u.tick.value = Math.random() * 6; if (G.hot) warm(u); else u.hots.value = 0; tint.material.uniforms.tint.value.set(...G.tint).lerp(spot.set(1, 1, 1), 1 - shown); }
    speed.lift = 1 + shown * 3.2;                                      // my own plane through the glasses
    // The lamps of my plane.
    if (fitted !== hangar.id) fit();
    const blink = (performance.now() / 1000) % 1.3 < 0.08;
    for (const { mesh, still, at } of lamps) {
      mesh.visible = deep > 0.05 && plane.visible && !flight.crashed && (!!still || blink); if (!mesh.visible) continue;
      mesh.position.copy(at).applyQuaternion(plane.quaternion).add(plane.position); mesh.scale.setScalar(still ? 0.10 : 0.16); mesh.material.opacity = deep;
    }
  }
  // After everything was drawn: the colour of the glasses.
  function draw() { if (!shown) return; const clear = renderer.autoClear; renderer.autoClear = false; renderer.render(overScene, overCamera); renderer.autoClear = clear; }

  // ---------- Friends ----------
  const pack = () => [Math.round(clock), MODES.indexOf(mode)];
  function unpack(d) {
    if (!Array.isArray(d) || !Number.isFinite(d[0]) || d[0] < 0 || d[0] > 1e6 || !MODES[d[1]]) return;
    asked = MODES[d[1]]; if (Math.abs(clock - d[0]) > 3) clock = d[0];
  }
  return { SETTINGS, TEXT, GLASSES, press, choose, update, draw, pack, unpack, begin() { clock = 0; asked = null; }, get mode() { return mode; }, get dark() { return dark(); }, get on() { return on; }, get level() { return level; }, set level(n) { level = clamp(n, 0, GLASSES.length - 1); },
    get clock() { return clock; }, set clock(t) { clock = t; }, get height() { return height; }, words: () => TEXT.modes[rule()], get follows() { return !!team() && !lead(); } };
};
