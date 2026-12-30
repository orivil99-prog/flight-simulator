// The water of the firefighting plane: filling it from the sea, dropping it, and the ring that shows where it will land.
// Used only when the plane I fly now has "tank" settings (see hangar.js).
window.createTanker = function createTanker(parts) {
  'use strict';
  const { plane, flight, landing, missiles, explosion, fires, sound, city, camera, settings } = parts;
  const { damp, clamp, degToRad } = THREE.MathUtils;
  const TEXT = {
    empty: tr`אין מים. טסים נמוך מעל הים או הירקון כדי למלא`, full: tr`המיכל מלא. F שופך את המים על האש`, filling: (n) => tr`ממלא מים ${n}%`,
    ground: tr`שופכים מים רק באוויר`, noGun: tr`במטוס הכיבוי אין מקלע. F שופך מים`, hard: tr`הפגיעה במים הייתה חזקה מדי`, wheels: tr`נגעת במים עם גלגלים פתוחים`, lower: tr`עוד קצת יותר נמוך כדי למלא מים`
  };
  // How water falls: the air stops it quickly to the front, and it falls up to FALL metres per second.
  const SLOW = 0.9, HOLD = 0.3, FALL = 34, LONGEST = 9, CARDS = 2700, BLOBS = 360; // BLOBS: parts of a full tank
  const down = (t) => FALL * (t - (1 - Math.exp(-HOLD * t)) / HOLD), along = (t) => (1 - Math.exp(-SLOW * t)) / SLOW;
  const between = (a, b) => a + Math.random() * (b - a);

  const { cards, show, time } = missiles.drawing;
  const f = (n) => n.toFixed(3);
  const water = cards(CARDS, {
    shape: `
      float t = max(age, 0.0), stop = exp(-${f(SLOW)} * t);
      vec3 at = center + along * (1.0 - stop) / ${f(SLOW)}; at.y -= ${f(FALL)} * (t - (1.0 - exp(-${f(HOLD)} * t)) / ${f(HOLD)});
      vec3 going = along * stop; going.y -= ${f(FALL)} * (1.0 - exp(-${f(HOLD)} * t));
      p = viewMatrix * vec4(at, 1.0); vFar = -p.z; d = mat3(viewMatrix) * going * 0.09; size = length(d.xy); a = size > 1.0e-4 ? d.xy / size : vec2(1.0, 0.0);
      if (at.y < 0.0) age = -1.0;
      float wide = max(0.7 + 2.6 * (1.0 - exp(-t * 0.7)), vFar * 0.0016);`,
    color: `
      vec2 at = vAt * vec2(0.34, 0.26) + vec2(vSeed * 7.3 - vAge * 1.5, vSeed * 3.1);
      float n = texture2D(noise, at).r * 0.55 + texture2D(noise, at * 3.1).r * 0.45;
      float cover = smoothstep(1.0, 0.25, r + (0.5 - n) * 1.5) * smoothstep(1.0, 0.8, r) * 0.62 * exp(-vAge * 2.2) * smoothstep(2.0, 16.0, vFar);
      vec3 color = mix(vec3(0.3, 0.5, 0.7), vec3(1.25, 1.42, 1.55), smoothstep(0.3, 0.75, n));`
  }, THREE.OneMinusSrcAlphaFactor);
  water.mesh.material.uniforms.life = { value: LONGEST };
  show(water.mesh, 1005); water.mesh.visible = false;

  let amount = 1, blobs = [], next = 0, owed = 0, drops = 0, open = 0, last = -1e6, spray = 0, skimmed = 0, was = '';
  const forward = new THREE.Vector3(), spot = new THREE.Vector3(), push = new THREE.Vector3(), going = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const at = (blob, t, to) => { to.copy(blob.from).addScaledVector(blob.way, along(t)); to.y -= down(t); return to; };

  function reset() { amount = 1; blobs = []; owed = drops = open = spray = 0; skimmed = 0; water.data.info.array.fill(-1e6); water.touch(); last = -1e6; }

  // ---------- Over the sea and the river ----------
  const { MARINA } = city.coast;
  const sea = ({ x, z }) => (x < -8 && !(x > -275 && z > MARINA[0] - 20 && z < MARINA[1] + 20)) || city.onRiver({ x, z }, 3);
  // Close above the water the air carries the plane, so filling is not a matter of centimetres.
  function cushion(before, dt) {
    const s = settings(), high = plane.position.y - landing.floor(), sink = (before.y - plane.position.y) / dt;
    if (!s || high > s.soft || sink <= 1.5 || !sea(plane.position)) return;
    plane.position.y += (sink - 1.5) * dt * 0.75 * (1 - Math.max(0, high) / s.soft);
  }
  // The belly touches the water. Returns what went wrong, '' when it glides on the water, or null when this is not the sea.
  function touch(before, dt) {
    const s = settings();
    if (!s || !sea(plane.position)) return null;
    if (landing.gearState() !== 'up') return TEXT.wheels;
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    if (skimmed <= 0 && ((before.y - plane.position.y) / dt > s.sink || Math.abs(euler.z) > degToRad(s.bank) || euler.x < -degToRad(s.nose))) return TEXT.hard;
    skimmed = 0.4;
    plane.position.y = landing.floor();
    euler.x = euler.x < 0 ? damp(euler.x, 0, 6, dt) : euler.x; euler.z = damp(euler.z, 0, 3, dt);
    plane.quaternion.setFromEuler(euler);
    flight.speed *= Math.exp(-0.05 * dt);
    return '';
  }
  function fill(dt) {
    const s = settings(), high = plane.position.y - landing.floor();
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    if (landing.grounded || flight.crashed || !sea(plane.position) || high > s.scoop * 2.5) return;
    const level = Math.abs(euler.z) < degToRad(s.level), moving = flight.speed > 20;
    if (high > s.scoop || !level || !moving) { if (amount < 0.95 && moving && level && high > s.scoop) landing.say(TEXT.lower, 0.4); return; }
    if (amount < 1) {
      amount = Math.min(1, amount + dt / s.fill);
      landing.say(amount < 1 ? TEXT.filling(Math.floor(amount * 100)) : TEXT.full, amount < 1 ? 0.5 : 4);
    }
    // White water behind the belly.
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    for (spray += dt * 75; spray > 1; spray--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      spot.copy(plane.position).addScaledVector(forward, between(-6, -1)); spot.y = 0.5; spot.x -= forward.z * side * 0.9; spot.z += forward.x * side * 0.9;
      push.copy(forward).multiplyScalar(flight.speed * between(0.1, 0.45)); push.y = between(3, 8); push.x -= forward.z * side * between(2, 7); push.z += forward.x * side * between(2, 7);
      explosion.puff(spot, push, 0.95, 0.5, between(0.6, 1.1));
    }
  }
  // Standing at the airport. True while there is something to fill.
  function rearm(dt) { const s = settings(); if (!s || amount >= 1) return false; amount = Math.min(1, amount + dt / s.airport); return true; }

  // ---------- Dropping ----------
  // The key was pressed. A short press also drops some water.
  function press() {
    const s = settings();
    if (landing.grounded) landing.say(TEXT.ground);
    else if (amount <= 0) { landing.say(TEXT.empty, 4); sound.play('click'); }
    else { open = s.least; sound.play('splash', { rate: 0.75, loud: 0.9 }); }
  }
  function update(dt, held) {
    const s = settings();
    skimmed -= dt;
    if (s && !flight.crashed) {
      open = held && open > 0 ? Math.max(open, 0.05) : open - dt;
      if (landing.grounded || amount <= 0) open = 0;
      if (open > 0) drop(dt, s); else fill(dt);
    } else open = 0;
    fall(dt);
    water.mesh.visible = time.value - last < LONGEST;
    meter(s); aim(s);
  }
  function start(blob, spread) {
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    blob.from.set(between(-0.7, 0.7) * (spread ? 1 : 0), -1.3, between(-1.5, 1.5) * (spread ? 1 : 0)).applyQuaternion(plane.quaternion).add(plane.position);
    blob.way.copy(forward).multiplyScalar(flight.speed);
    if (spread) blob.way.add(push.set(between(-5, 5), between(-4, 1), between(-5, 5)));
    return blob;
  }
  const blobAt = () => ({ from: new THREE.Vector3(), way: new THREE.Vector3(), age: 0 });
  function drop(dt, s) {
    const used = Math.min(amount, dt / s.drop); amount -= used;
    if (amount < 1e-4) { amount = 0; landing.say(TEXT.empty, 4); }
    for (drops += used * BLOBS; drops > 1; drops--) blobs.push(start(blobAt(), true));
    for (owed += dt * 290; owed > 1; owed--) {
      const one = start(blobAt(), true);
      one.from.addScaledVector(forward, -Math.random() * flight.speed * dt).toArray(water.data.center.array, next * 3); one.way.toArray(water.data.along.array, next * 3);
      water.data.info.array.set([time.value, Math.random()], next * 2); next = (next + 1) % CARDS;
    }
    water.touch(); last = time.value;
  }
  // Every blob is a small part of a tank. The longer it falls, the more of it is lost in the air.
  function fall(dt) {
    for (const blob of blobs) {
      blob.age += dt; at(blob, blob.age, spot);
      const low = spot.y < 0.3;
      if (!low && blob.age < LONGEST && !city.hits(spot, 0)) continue;
      blob.gone = true;
      if (blob.age >= LONGEST) continue;
      const steam = fires.pour(spot, fires.SETTINGS.water * Math.exp(-0.12 * Math.max(0, blob.age - 2)));
      spot.y += 1;
      if (steam) explosion.puff(spot, push.set(between(-2, 2), between(8, 15), between(-2, 2)), 0.8, 0.6, between(2.4, 4.2));
      else explosion.puff(spot, push.set(between(-4, 4), between(2, 6), between(-4, 4)), 0.85, 0.4, between(0.8, 1.6));
    }
    blobs = blobs.filter((b) => !b.gone);
  }

  // ---------- The meter and the ring on the ground ----------
  const box = document.getElementById('tank'), percent = box.querySelector('b'), bar = box.querySelector('i'), ring = document.getElementById('drop');
  function meter(s) {
    if (!s) return;
    const text = `${Math.round(amount * 100)}%`;
    if (text !== was) { was = text; percent.textContent = text; bar.style.transform = `scaleX(${amount.toFixed(3)})`; box.dataset.state = amount <= 0 ? 'empty' : amount < 0.25 ? 'low' : 'ok'; }
  }
  const probe = blobAt(), land = new THREE.Vector3();
  function aim(s) {
    let on = !!s && amount > 0 && !landing.grounded && !flight.crashed && plane.position.y < s.ring && fires.list.length > 0;
    if (on) {
      start(probe, false);
      let t = 0; do { t += 0.08; at(probe, t, land); } while (t < LONGEST && land.y > 0.3 && !city.hits(land, 0));
      const good = fires.list.some((fire) => Math.hypot(land.x - fire.position.x, land.z - fire.position.z) < fires.wide(fire));
      const metres = land.distanceTo(camera.position); land.project(camera);
      on = land.z < 1 && Math.abs(land.x) < 1.1 && Math.abs(land.y) < 1.1;
      if (on) {
        const size = clamp(14 / metres / Math.tan(degToRad(camera.fov / 2)) * innerHeight / 2, 14, 90);
        ring.style.transform = `translate(${((land.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - land.y) / 2 * innerHeight).toFixed(1)}px)`;
        ring.firstElementChild.style.cssText = `width:${(size * 2).toFixed(0)}px;height:${size.toFixed(0)}px;margin:${(-size / 2).toFixed(0)}px 0 0 ${(-size).toFixed(0)}px`;
        ring.classList.toggle('good', good);
      }
    }
    if (ring.hidden === on) ring.hidden = !on;
  }

  return { TEXT, reset, press, update, rearm, touch, cushion, get amount() { return amount; }, set amount(n) { amount = clamp(n, 0, 1); }, get blobs() { return blobs; }, get skimming() { return skimmed > 0; } };
};
