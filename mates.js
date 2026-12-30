// The planes of my friends. Each one tells where he is a few times a second; between the messages his plane is moved
// on by his speed and his turn, and small mistakes are corrected softly, so it flies smoothly 60 times a second.
window.createMates = function createMates(parts) {
  'use strict';
  const { scene, materials, camera, hangar, explosion, room, net, duel, plane, flight, turbo, landing, city, dress, speed: motion } = parts;
  const { damp, clamp } = THREE.MathUtils, vector = () => new THREE.Vector3(), quaternion = () => new THREE.Quaternion();

  // ---------- All settings ----------
  const SETTINGS = {
    rate: [0, 0, 8, 6, 4],         // messages a second about my plane, by the number of players: the free server passes 100 a second, all counted
    ahead: 0.5,                    // seconds: how long a plane is moved on without news
    snap: 250,                     // metres: a bigger mistake is not corrected softly, the plane jumps
    soft: 7,                       // how quickly mistakes are corrected
    near: 400,                     // metres: closer than this the plane is drawn sharp like mine, further away it is a part of the view (haze, motion blur)
    quiet: 5,                      // seconds without news: "disconnected"
    apart: 55                      // metres between the planes at the start
  };
  const TEXT = { lost: tr`מנותק`, stopped: tr`בהפסקה`, crashed: tr`התרסק`, waiting: tr`עוד לא טס` };
  const mates = new Map(), models = new Map();                      // models: built once, used again

  // ---------- What a plane looks like ----------
  const flameMaterial = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
  const fire = flameMaterial(), nearFire = flameMaterial();
  motion.hideBehindWorld(nearFire);
  // Wide and bright at the engine, thin and dark at the end.
  const cone = new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => new THREE.Vector2(0.4 * (1 + 0.3 * Math.sin(i / 12 * 2.5)) * Math.sqrt(1 - i / 12) + 0.004, i / 12)), 18).rotateX(Math.PI / 2);
  {
    const at = cone.attributes.position, colors = [], start = new THREE.Color(0.75, 0.8, 1), end = new THREE.Color(1, 0.35, 0.08), one = new THREE.Color();
    for (let i = 0; i < at.count; i++) { const t = at.getZ(i); one.lerpColors(start, end, Math.min(1, t * 3)).multiplyScalar((1 - t) ** 1.5); colors.push(one.r, one.g, one.b); }
    cone.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  let glass = 0;
  // A plane has about a hundred small parts. Those that never move and share a material become one, so drawing is quicker.
  function melt(model) {
    const meshes = [], places = new Map();
    model.group.traverse((part) => { if (part.isMesh) meshes.push(part); });
    const still = (part) => { part.updateMatrix(); const old = places.get(part); places.set(part, part.matrix.clone()); return !old || old.equals(part.matrix); };
    meshes.forEach(still);
    model.gear.pose(0.4, 0.1, 0.3, 0.2); if (model.spin) model.spin(0.05, 40);
    const groups = new Map();
    for (const part of meshes) {
      const { geometry, material, parent } = part, names = Object.keys(geometry.attributes);
      if (!still(part) || part.children.length || material.transparent || Array.isArray(material) || !part.visible || !geometry.attributes.normal || names.some((name) => !['position', 'normal', 'uv'].includes(name))) continue;
      if (!groups.has(parent)) groups.set(parent, new Map());
      const same = groups.get(parent); same.set(material, [...(same.get(material) || []), part]);
    }
    for (const [parent, same] of groups) for (const [material, parts] of same) {
      if (parts.length < 2) continue;
      const data = { position: [], normal: [], uv: [] }, index = [];
      for (const part of parts) {
        const shape = part.geometry.clone().applyMatrix4(part.matrix), count = shape.attributes.position.count, start = data.position.length / 3;
        const order = shape.index ? [...shape.index.array] : Array.from({ length: count }, (_, i) => i);
        if (part.matrix.determinant() < 0) for (let i = 0; i < order.length; i += 3) [order[i], order[i + 1]] = [order[i + 1], order[i]];
        for (const i of order) index.push(start + i);
        for (const name of ['position', 'normal']) for (const n of shape.attributes[name].array) data[name].push(n);
        for (let i = 0; i < count; i++) data.uv.push(shape.attributes.uv ? shape.attributes.uv.getX(i) : 0, shape.attributes.uv ? shape.attributes.uv.getY(i) : 0);
        parent.remove(part); shape.dispose();
      }
      const one = new THREE.BufferGeometry(); one.setIndex(index);
      one.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3)); one.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3)); one.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
      parent.add(new THREE.Mesh(one, material));
    }
  }
  const build = (type) => (models.get(type) || []).pop() || make(type);
  function make(type) {
    const model = hangar.twin(type); melt(model);
    const far = new Map(), swaps = [], group = new THREE.Group();
    model.group.traverse((part) => {
      if (!part.material) return;
      swaps.push({ part, near: part.material, far: far.get(part.material) });
      if (far.has(part.material)) return;
      const { material: original } = part, material = original.clone();
      far.set(original, material); swaps.at(-1).far = material;
      // The same haze and cloud shadows as on the city. Some windows already have a change of their own: it stays.
      const own = Object.hasOwn(original, 'onBeforeCompile') ? original.onBeforeCompile : null;
      materials.extend(material, own ? `mate-glass-${type}-${glass++}` : 'mate', { vertex: '', color: '', rough: '' });
      if (own) { const air = material.onBeforeCompile; material.onBeforeCompile = (shader, r) => { own.call(material, shader, r); air(shader, r); }; }
    });
    dress(model.group);                                             // the near one: like my own plane
    const flames = PLANES[type].flames.map(([x, y, z, size]) => { const flame = new THREE.Mesh(cone, nearFire); swaps.push({ part: flame, near: nearFire, far: fire }); flame.position.set(x, y, z); flame.userData.size = size; group.add(flame); return flame; });
    // The soft shadow on the ground.
    const { span, long } = hangar.SHAPES[type], metres = Math.max(span, long) * 1.2, canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.width = canvas.height = 128; g.filter = 'blur(3px)'; g.translate(64, 64); hangar.outline(type, g, 128 / metres, true);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(metres, metres).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, alphaMap: new THREE.CanvasTexture(canvas) }));
    group.add(model.group);
    return { type, model, group, flames, shadow, swaps, near: null };
  }
  function distance(look, near) {
    if (look.near === near) return;
    look.near = near;
    for (const one of look.swaps) { one.part.material = near ? one.near : one.far; one.part.layers.set(near ? 2 : 0); one.part.renderOrder = !near ? 0 : one.near === nearFire ? 1003 : 1002; }
  }
  // Building a plane takes a moment: it is done while everybody waits in the room.
  function prepare(types) {
    for (const type of new Set(types)) {
      const ready = models.get(type) || [], used = [...mates.values()].filter((mate) => mate.look?.type === type).length, wanted = types.filter((one) => one === type).length;
      while (ready.length + used < wanted) ready.push(make(type));
      models.set(type, ready);
    }
  }
  function wear(mate, type) {
    if (mate.look?.type === type) return;
    takeOff(mate); mate.look = build(type); scene.add(mate.look.group, mate.look.shadow);
  }
  function takeOff(mate) {
    if (!mate.look) return;
    scene.remove(mate.look.group, mate.look.shadow);
    models.set(mate.look.type, [...(models.get(mate.look.type) || []), mate.look]); mate.look = null;
  }

  // ---------- News from a friend ----------
  const turned = quaternion();
  function hear(d, id) {
    const numbers = [d.a, d.q, d.v];
    if (!numbers.every(Array.isArray) || d.a.length !== 3 || d.q.length !== 4 || d.v.length !== 3 || ![...d.a, ...d.q, ...d.v, d.T].every((n) => Number.isFinite(n) && Math.abs(n) < 1e10)) return;
    let mate = mates.get(id);
    const now = performance.now();
    if (!mate) {
      const tag = document.createElement('div'); tag.innerHTML = `<i></i><span dir="${language.dir}"></span>`; tag.hidden = true; holder.append(tag);
      mates.set(id, mate = { id, position: vector(), quaternion: quaternion(), news: null, look: null, gear: 1, turbo: 0, tag, words: '', heading: 0, crashed: false, fresh: true, axis: vector(), spin: 0, speed: vector(), before: vector(), bend: vector(), health: 100, shield: false });
      mate.velocity = mate.speed;                                     // the name that the weapons use
    }
    const last = mate.news;
    if (last && d.T <= last.T && d.T > last.T - 5000) return;       // an old message that came late
    // His clock is not mine. The quickest message shows the difference; it is let go slowly, in case the wire changes.
    const gap = now - d.T;
    mate.skew = !last || Math.abs(gap - mate.skew) > 3000 ? gap : Math.min(gap, mate.skew + 1);
    const news = { T: d.T, at: now, position: vector().fromArray(d.a), quaternion: quaternion().fromArray(d.q).normalize(), speed: vector().fromArray(d.v), gear: d.g ? 1 : 0, turbo: clamp(+d.t || 0, 0, 1), engine: clamp(+d.e || 0, 0, 1), waiting: !!d.w, ground: !!d.o };
    // How he turns: from the last two messages.
    mate.spin = 0;
    const seconds = last ? (d.T - last.T) / 1000 : 0;
    if (seconds > 0.02 && seconds < 0.6 && !news.waiting) {
      turned.copy(last.quaternion).invert().premultiply(news.quaternion); if (turned.w < 0) turned.set(-turned.x, -turned.y, -turned.z, -turned.w);
      const half = Math.acos(clamp(turned.w, -1, 1)), s = Math.sin(half);
      if (s > 1e-4) { mate.axis.set(turned.x / s, turned.y / s, turned.z / s); mate.spin = Math.min(half * 2 / seconds, 6); }
    }
    mate.bend.crossVectors(mate.axis, news.speed).multiplyScalar(mate.spin);   // how his way bends, for aiming at him
    mate.news = news;
    mate.extra = Array.isArray(d.j) && d.j.length === 4 && d.j.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6) ? d.j : null;   // the gun of the attack helicopter (see gunship.js)
    parts.threat.heard(d, mate);
    wear(mate, Object.hasOwn(PLANES, d.m) ? d.m : 'jet');
    if (d.c && !mate.crashed && !mate.fresh) explosion.burst(news.position, vector().copy(news.speed).multiplyScalar(0.1), null);
    if (!d.c && mate.crashed) mate.fresh = true;                    // he starts again: at once in the new place
    mate.crashed = !!d.c;
  }
  function remove(id) {
    const mate = mates.get(id);
    if (mate) { takeOff(mate); mate.tag.remove(); mates.delete(id); }
  }
  const clear = () => { for (const id of [...mates.keys()]) remove(id); };

  // ---------- Every frame ----------
  const wish = vector(), nose = vector(), look = quaternion();
  function update(dt) {
    const now = performance.now();
    for (const mate of mates.values()) {
      const { news, look: { model, group, flames, shadow, type } } = mate, spec = PLANES[type];
      mate.lost = (now - news.at) / 1000 > SETTINGS.quiet;
      mate.before.copy(mate.position);
      const age = clamp((now - news.T - mate.skew) / 1000, 0, SETTINGS.ahead), moving = age < SETTINGS.ahead && !news.waiting;
      wish.copy(news.position).addScaledVector(news.speed, age);
      look.copy(news.quaternion); if (mate.spin) look.premultiply(turned.setFromAxisAngle(mate.axis, mate.spin * Math.min(age, 0.3)));
      if (news.ground) wish.y = news.position.y;
      if (mate.fresh || wish.distanceTo(mate.position) > SETTINGS.snap) { mate.position.copy(wish); mate.before.copy(wish); mate.quaternion.copy(look); mate.speed.copy(news.speed); mate.gear = news.gear; mate.fresh = false; } else {
        mate.speed.lerp(news.speed, 1 - Math.exp(-12 * dt));
        if (moving) mate.position.addScaledVector(mate.speed, dt);
        const k = 1 - Math.exp(-SETTINGS.soft * dt);
        mate.position.lerp(wish, k); mate.quaternion.slerp(look, 1 - Math.exp(-14 * dt));
      }
      if (mate.position.y < 0.5) mate.position.y = 0.5;
      group.position.copy(mate.position); group.quaternion.copy(mate.quaternion);
      group.visible = !mate.crashed;
      distance(mate.look, mate.position.distanceTo(camera.position) < SETTINGS.near * (mate.look.near ? 1.1 : 1));
      nose.set(0, 0, -1).applyQuaternion(mate.quaternion); if (Math.hypot(nose.x, nose.z) > 0.1) mate.heading = Math.atan2(nose.x, -nose.z);
      // Wheels, propellers and flames.
      mate.gear = clamp(mate.gear + Math.sign(news.gear - mate.gear) * dt / 1.5, 0, 1);
      model.gear.pose(mate.gear, 0, news.ground && moving ? news.speed.length() * dt : 0, 0);
      if (model.spin) model.spin(dt, news.engine || !news.ground ? 16 + 60 * news.engine : 0);
      mate.turbo = damp(mate.turbo, news.turbo, 8, dt);
      const { rainbow } = PLANES[mate.look.type];
      if (rainbow) hangar.rainbow.follow(mate, wish.set(...rainbow).applyQuaternion(mate.quaternion).add(mate.position), nose, news.turbo > 0.3 && !mate.crashed && !mate.lost, dt);
      for (const flame of flames) { const { size } = flame.userData; flame.visible = mate.turbo > 0.03; flame.scale.set(size, size, size * mate.turbo * (4.6 + Math.random() * 0.8)); }
      // The shadow: only close above flat ground.
      const high = mate.position.y, close = high < 40 && !mate.crashed && !city.solidAt(wish.set(mate.position.x, 0.3, mate.position.z), 0);
      shadow.visible = close;
      if (close) { shadow.position.set(mate.position.x, 0.12, mate.position.z); shadow.rotation.y = -mate.heading; shadow.material.opacity = 0.5 * (1 - high / 40); }
    }
  }

  // ---------- Names on the screen ----------
  const holder = document.getElementById('names'), seen = vector();
  const status = (id) => { const words = doing(id); return duel().on ? `${duel().score(id)}${words ? ` · ${words}` : ''}` : words; };
  const doing = (id) => { const mate = mates.get(id); return id === room.id ? tr`אני` : !room.flying ? '' : !mate ? TEXT.waiting : mate.lost ? TEXT.lost : mate.crashed ? TEXT.crashed : mate.news.waiting ? TEXT.stopped : ''; };
  function mark() {
    for (const mate of mates.values()) {
      const { tag } = mate, far = mate.position.distanceTo(camera.position), high = Math.max(PLANES[mate.look.type].size * 2.2, far * 0.012);
      seen.copy(mate.position); seen.y += high; seen.applyMatrix4(camera.matrixWorldInverse);
      const behind = seen.z > -1, side = seen.x, up = seen.y;
      seen.applyMatrix4(camera.projectionMatrix);
      const inside = !behind && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92;
      let x = (seen.x + 1) / 2 * innerWidth, y = (1 - seen.y) / 2 * innerHeight, turn = Math.PI;
      if (!inside) {
        const a = behind ? Math.sign(side || 1) * Math.PI / 2 : Math.atan2(side, up), place = room.ids().indexOf(mate.id);
        x = innerWidth * (0.5 + 0.34 * Math.sin(a)); y = innerHeight * (0.42 - 0.24 * Math.cos(a)) + (Math.abs(Math.sin(a)) > 0.5 ? (place - 1.5) * 52 : 0); turn = a;
      }
      const note = doing(mate.id), words = `${room.nameOf(mate.id)} · ${far < 1000 ? tr`${Math.round(far / 10) * 10} מ'` : tr`${(far / 1000).toFixed(1)} ק"מ`}${note ? ` · ${note}` : ''}`;
      if (mate.words !== words) tag.lastChild.textContent = mate.words = words;
      tag.style.setProperty('--color', room.color(mate.id));
      tag.hidden = false; tag.className = inside ? '' : 'edge';
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; tag.firstChild.style.transform = `rotate(${turn.toFixed(2)}rad)`;
    }
    room.crewList(status);
  }

  // ---------- News about me ----------
  const before = vector(), speed = vector(), round = (n, k) => Math.round(n * k) / k;
  let wait = 0, sentAt = 0, fresh = true;
  function say(waiting) {
    sentAt = performance.now(); wait = 1 / (SETTINGS.rate[Math.min(room.ids().length, 4)] || 1);
    const { position: p, quaternion: q } = plane, v = waiting ? [0, 0, 0] : speed.toArray();
    net.send('p', {
      T: Math.round(sentAt), a: p.toArray().map((n) => round(n, 100)), q: q.toArray().map((n) => round(n, 10000)), v: v.map((n) => round(n, 10)), m: hangar.id,
      g: landing.gear > 0.5 ? 1 : 0, t: round(turbo.strength, 10), e: round(flight.throttle, 10), o: landing.grounded ? 1 : 0, c: flight.crashed ? 1 : 0, w: waiting ? 1 : 0, ...parts.gunship.news(), ...parts.threat.news(), ...duel().news()
    });
  }
  // After my plane has moved.
  function report(dt) {
    if (dt > 0 && !fresh) speed.subVectors(plane.position, before).divideScalar(dt); else speed.set(0, 0, 0);
    if (speed.length() > 900 || flight.crashed) speed.set(0, 0, 0);  // a new start is not a movement
    before.copy(plane.position); fresh = false;
    const rate = SETTINGS.rate[Math.min(room.ids().length, 4)];
    if (rate && (wait -= dt) <= 0) { const rest = wait; say(false); wait = Math.max(wait + rest, 0); }
  }
  // The game stands still (Escape, the shop, another window in front): say that I am still here.
  setInterval(() => { if (room.flying && room.players.size && performance.now() - sentAt > 900) say(true); }, 500);

  return { SETTINGS, TEXT, prepare, hear, remove, clear, update, mark, status, report, speed, say, get: (id) => mates.get(id), reset() { fresh = true; }, get list() { return [...mates.values()]; } };
};
