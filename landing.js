// Fuel, landing gear, landing and rolling on the ground.
// With the gear up and fuel in the tank nothing here changes how the plane flies.
window.createLanding = function createLanding(parts) {
  'use strict';
  const { plane, flight, airport, turbo, missiles, gun, explosion, gear, speed, scene, sun, fly, keyboard, water, fleet, SETTINGS } = parts;
  const { damp, clamp, degToRad } = THREE.MathUtils;
  const TEXT = {
    gear: { up: tr`סגורים`, moving: tr`בתנועה`, down: tr`פתוחים`, fixed: tr`קבועים`, skids: tr`מגלשיים` },
    tooFast: (most) => tr`מהר מדי לפתיחת הגלגלים. צריך להאט מתחת ל־${most} קמ"ש`, fixedGear: tr`במטוס הזה הגלגלים תמיד פתוחים`, wheeled: tr`הגלגלים של המסוק הזה קבועים`, skids: tr`למסוק אין גלגלים, הוא נוחת על מגלשיים`, fullHeli: tr`הכול מלא. להמראה מחזיקים {W}`, emptyHeli: tr`הדלק נגמר. המסוק יורד לאט, צריך לנחות בשדה התעופה`, onGround: tr`על הקרקע הגלגלים נשארים פתוחים`,
    noFire: tr`אי אפשר לירות על הקרקע`, gearUp: tr`הגלגלים סגורים. G פותח אותם`,
    low: tr`הדלק נמוך. צריך לנחות בשדה התעופה ולתדלק`, critical: tr`הדלק כמעט נגמר!`, empty: tr`הדלק נגמר. אפשר לגלוש עד שדה התעופה`,
    stuck: tr`הדלק נגמר מחוץ למסלול. R מתחיל טיסה חדשה`, full: tr`הכול מלא. להמראה מחזיקים {W}, ואז {down}`,
    start: tr`להמראה: מחזיקים {W}`, lift: tr`עכשיו {down}, והמטוס ממריא`, fold: tr`G סוגר את הגלגלים`,
    bulletsLow: (n) => tr`נשארו ${n} כדורים`, bulletsEmpty: tr`נגמרו הכדורים. ממלאים בשדה התעופה`,
    filling: (fuel, missiles, bullets, water) => [water && tr`ממלא מים ${water}`, fuel && tr`מתדלק ${fuel}`, missiles && tr`טוען טילים ${missiles}`, bullets && tr`טוען כדורים ${bullets}`].filter(Boolean).join('  •  '),
    brake: tr`{S} בולם. עוצרים כאן כדי לתדלק ולמלא טילים`,
    stockLow: tr`נשארו 2 טילים`, stockEmpty: tr`נגמרו הטילים. צריך לנחות בשדה התעופה ולמלא`,
    crash: { gear: tr`הגלגלים לא היו פתוחים`, fast: tr`המהירות הייתה גבוהה מדי לנחיתה`, steep: tr`הנחיתה הייתה חזקה מדי`, level: tr`הכנפיים לא היו ישרות`, place: tr`נגעת בקרקע מחוץ לשדה התעופה`, field: tr`יצאת משטח שדה התעופה` }
  };

  let sinkBefore = 0, fuel = 1, wanted = 0, out = 0, grounded = false, pull = Infinity;
  let pitch = 0, bank = 0, heading = 0, hop = 0, rise = 0, squash = 0, press = 0, since = 0, steer = 0, warned = 1, served = false, busy = false, poured = 0, lesson = '';
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), forward = new THREE.Vector3(), spot = new THREE.Vector3(), push = new THREE.Vector3();

  // ---------- What is below me: the airport, or the deck of a ship (see fleet.js) ----------
  // level: the height of the deck, or 0.
  let level = 0, ship = null, wire = 0, launch = 0, armed = false, bolter = false, aboard = false;   // aboard: the last roll was on a deck
  function under() {
    ship = fleet.deck(plane.position); level = ship ? fleet.SETTINGS.high : 0;
    const field = !ship && fly.heli && parts.field?.(plane.position.x, plane.position.z); if (field) { level = field.y; return 'field'; }   // where the commandos get out (see ops.js)
    return ship ? 'deck' : airport.under(plane.position.x, plane.position.z);
  }
  const standing = (place) => place === 'runway' || place === 'paved' || place === 'deck';

  // ---------- Short messages ----------
  const note = document.getElementById('note');
  let left = 0;
  const say = (words, seconds = 3) => { const text = keyboard.text(words); if (note.textContent !== text) note.textContent = text; left = seconds; };

  function reset() {
    wire = launch = 0; armed = bolter = aboard = false; ship = null; level = 0;
    fuel = 1; wanted = out = SETTINGS.gear.fixed ? 1 : 0; grounded = served = busy = false; pull = Infinity; hop = rise = squash = press = steer = 0; warned = 1; left = 0; lesson = ''; note.textContent = '';
    gear.pose(out, 0, 0, 0); gauge();
  }
  // A new flight: the plane stands on its wheels. toward: the direction of the nose, radians.
  function park(toward, high = 0) {
    reset();
    wanted = out = 1; grounded = true; pitch = bank = 0; heading = toward; since = 1; lesson = high ? '' : 'start';
    plane.quaternion.setFromEuler(euler.set(0, heading, 0)); plane.position.y = high + SETTINGS.gear.rest;
    gear.pose(1, 0, 0, 0); if (high) { under(); aboard = level > 0; }   // on the deck of a ship
  }
  // The first take-off is explained step by step. Other messages come first.
  const hint = (text) => { if (left <= 0 || [TEXT.start, TEXT.lift].map(keyboard.text).includes(note.textContent)) say(text, 0.5); };
  function teach() {
    if (!lesson) return;
    if (grounded && lesson !== 'fold') {
      if (kmh(flight.speed) > SETTINGS.ground.takeoff - 15) lesson = 'lift';
      hint(lesson === 'lift' ? TEXT.lift : TEXT.start);
    } else if (!grounded) {
      if (!wanted || SETTINGS.gear.fixed) lesson = '';
      else if (plane.position.y > 40) { say(TEXT.fold, 5); lesson = ''; }
      else lesson = 'fold';
    } else lesson = '';                                       // landed again before that
  }
  const kmh = (v) => v * 3.6;
  const gearState = () => (out === wanted ? (out ? 'down' : 'up') : 'moving');

  function toggleGear() {
    if (SETTINGS.gear.fixed) say(fly.heli ? (fly.heli.wheels ? TEXT.wheeled : TEXT.skids) : TEXT.fixedGear);
    else if (grounded) say(TEXT.onGround);
    else if (!wanted && kmh(flight.speed) > SETTINGS.gear.fastest) say(TEXT.tooFast(SETTINGS.gear.fastest));
    else wanted = 1 - wanted;
  }

  // ---------- Fuel ----------
  function burn(dt, boosted) {
    if (grounded && flight.throttle === 0 && flight.speed < 0.5) return;             // standing still costs nothing
    const { minutes, idle, turbo: times } = SETTINGS.fuel, use = idle + (1 - idle) * flight.throttle * 2;   // 1 at medium throttle
    fuel = Math.max(0, fuel - dt / (minutes * 60) * use * (boosted ? times : 1));
  }

  // Fuel that comes from the refuelling plane (see refuel.js).
  function pour(part) { fuel = Math.min(1, fuel + part); poured = 3; if (fuel >= SETTINGS.fuel.low) warned = 1; }

  // ---------- In the air: the new speed ----------
  function airSpeed(dt, boosted) {
    const v = flight.speed, slower = 1 - SETTINGS.gear.drag * out;
    if (fuel <= 0) { // only the weight of the plane pulls it
      forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
      const { ratio, at } = SETTINGS.glide;
      return Math.max(0, v + (-9.8 * forward.y - 9.8 / ratio * (v / at) ** 2 * (1 + out * SETTINGS.gear.drag * 3)) * dt);
    }
    let next = damp(v, (boosted ? turbo.SETTINGS.speed : flight.throttle * fly.max) * slower, boosted ? turbo.SETTINGS.push : fly.push, dt);
    if (pull < Infinity) { // just after take-off the engine does not suddenly pull much harder
      next = Math.min(next, v + pull * dt);
      pull += SETTINGS.ground.ease * dt;
      if (pull > 160) pull = Infinity;
    }
    return next;
  }

  // Close above the airfield, with the wheels down, the air under the wings softens a steep descent.
  // A gentle descent stays as it is, so the plane does not float along the runway.
  function cushion(before, dt) {
    const place = under(), height = plane.position.y - level - SETTINGS.gear.rest, { from, part } = SETTINGS.cushion, gentle = level && !fly.heli ? fleet.SETTINGS.gentle : SETTINGS.cushion.gentle, extra = before.y - plane.position.y - gentle * dt;   // on a ship it must not float over the cables
    if (out < 1 || extra <= 0 || height > from || !place) return;
    plane.position.y += extra * part * Math.min(1, 1.5 * (1 - Math.max(0, height) / from));
  }
  // When the main wheels are in front of the middle (planes with a tail wheel), raising the nose lets the middle come lower.
  const floor = () => under() && level + bottom() || bottom();
  const bottom = () => (out < 1 ? SETTINGS.gear.belly || 1.5 : SETTINGS.gear.mainAt < 0 ? SETTINGS.gear.rest + SETTINGS.gear.mainAt * clamp(forward.set(0, 0, -1).applyQuaternion(plane.quaternion).y, 0, 0.5) : SETTINGS.gear.rest);

  // The plane reached the ground. Returns what was wrong, or '' for a good landing.
  function touch(before, dt) {
    const { x } = plane.position, place = under(), limit = place === 'deck' ? { ...SETTINGS.landing, fastest: SETTINGS.landing.fastest * fleet.SETTINGS.faster, sink: SETTINGS.landing.sink * fleet.SETTINGS.harder, bank: SETTINGS.landing.bank + fleet.SETTINGS.bank } : SETTINGS.landing, sink = (before.y - plane.position.y) / dt;
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    if (out < 1) return place ? TEXT.crash.gear : ' ';
    if (!place) return x < 0 ? ' ' : TEXT.crash.place;             // in the sea it is simply a crash
    if (kmh(flight.speed) > limit.fastest) return TEXT.crash.fast;
    if (Math.abs(euler.z) > degToRad(limit.bank) || euler.x > degToRad(limit.nose)) return TEXT.crash.level;
    if (sink > limit.sink) return TEXT.crash.steep;
    pitch = euler.x; heading = euler.y; bank = euler.z;
    sinkBefore = sink;
    grounded = true; aboard = level > 0; served = false; since = 0; hop = 0; press = -sink * 0.9;
    rise = sink > limit.bounce ? sink * 0.85 : 0;
    flight.pitch = flight.roll = flight.yaw = 0;
    smoke(sink);
    if (ship && !fly.heli) { hook(); return ''; }
    say(TEXT.brake, 4);
    return '';
  }
  // ---------- On a ship ----------
  // The direction along the deck in which the nose points: 1 = as the ship, -1 = against it. ahead: metres of deck in front of me.
  const along = () => (Math.cos(heading - ship.heading) >= 0 ? 1 : -1);
  const ahead = (to) => fleet.SETTINGS.long + to * fleet.v(ship, plane.position.z);
  const bend = (to) => { const a = ship.heading + (to < 0 ? Math.PI : 0) - heading; return Math.atan2(Math.sin(a), Math.cos(a)); };
  // The wheels touched the deck: does a cable catch the plane?
  function hook() {
    const S = fleet.SETTINGS, to = along(), gone = S.long * 2 - ahead(to), good = gone < S.wires && Math.abs(bend(to)) < degToRad(S.angle) && !turbo.active;
    armed = false; launch = 0; bolter = !good;
    wire = good ? Math.max(9, flight.speed ** 2 / (2 * S.stop)) : 0;
    rise = 0; say(good ? fleet.TEXT.wire : fleet.TEXT.missed, 3);
  }
  // Rolling on the deck. Returns the new speed.
  function onDeck(dt, v, keys) {
    const S = fleet.SETTINGS, to = launch || along(), guide = (quick, pull = 9) => { heading += clamp(bend(to), -quick * dt, quick * dt); const off = S.middle - fleet.u(ship, plane.position.x); plane.position.x += clamp(off, -pull * dt, pull * dt) * ship.side; return Math.abs(off); };
    if (wire) {
      flight.throttle = 0; guide(1.5, 18); v = Math.max(0, v - wire * dt);
      if (v < 0.3) { v = wire = 0; served = true; }
      return v;
    }
    if (bolter && (keys.brake || v < 25)) bolter = false;
    if (!launch && !bolter) { // standing or slow: the brakes hold the plane until the launcher takes it
      if (!keys.gas) armed = true;                                   // the key that was held in the air does not start the launcher
      if (!armed || fuel <= 0) flight.throttle = 0;
      if (armed && flight.throttle > 0.2 && (v < 3 || ahead(to) >= S.least)) { launch = ahead(to) >= S.least ? to : -to; since = 0; sound('clunk'); say(fleet.TEXT.launch, 3); }
      return Math.max(0, Math.min(v, flight.speed) - SETTINGS.ground.brakes * dt);
    }
    if (launch) { // first to the line in the middle, with the nose along the deck; then it pushes
      const off = guide(1.6); flight.throttle = Math.max(flight.throttle, 0.6);
      if (v < 3 && (off > 1.5 || Math.abs(bend(launch)) > 0.05)) return 0;
    } else guide(0.5);
    const last = SETTINGS.ground.takeoff / 3.6 * S.over, room = Math.min(S.launch, Math.max(20, ahead(to) - 8));
    if (v < last) v = Math.min(last, v + clamp((last * last - v * v) / (2 * room), ...S.push) * dt);
    if (v > last * 0.8) pitch = Math.min(degToRad(7), pitch + 0.35 * dt);
    if (v >= last - 0.1 && ahead(to) < 30 || ahead(to) < 6) leave();      // it always leaves at the edge of the deck
    return v;
  }
  function leave() { grounded = aboard = false; launch = 0; bolter = false; pull = SETTINGS.ground.push; flight.pitch = 0.15; flight.throttle = Math.max(flight.throttle, 0.6); squash = press = hop = rise = 0; }
  const sound = (name) => parts.sound && parts.sound().play(name);

  function smoke(sink) {
    for (const side of [-1, 1]) for (let i = 0; i < 8 + sink * 3; i++) {
      spot.set(side * (SETTINGS.gear.side || 1.45) + (Math.random() - 0.5) * 0.4, 0, SETTINGS.gear.mainAt + Math.random() * 2).applyQuaternion(plane.quaternion).add(plane.position); spot.y = level + 0.4;
      push.set(0, 0, -1).applyQuaternion(plane.quaternion).multiplyScalar(flight.speed * (0.35 + Math.random() * 0.5)); push.y = 0.8 + Math.random();
      explosion.puff(spot, push);
    }
  }

  // ---------- On the ground ----------
  // keys: { brake, steer (1 = left), lift }. Returns what went wrong, or ''.
  function roll(dt, keys) {
    const g = SETTINGS.ground, was = aboard, place = under();
    aboard = level > 0;
    if (was && !aboard) { launch = wire = 0; bolter = false; grounded = false; pull = g.push; squash = press = hop = rise = 0; return ''; }   // over the edge of the ship: it flies, or falls
    if (!place) return TEXT.crash.field;
    since += dt;
    const target = fuel > 0 ? flight.throttle * fly.max : 0;
    let v = flight.speed;
    if (target > v) v = Math.min(target, v + Math.min(g.push, (target - v) * 0.5 + 0.3) * dt);
    else v = Math.max(target, v - (g.friction + v * v * g.air) * dt);
    if (flight.throttle === 0 && keys.brake) v = Math.max(0, v - g.brakes * dt);
    if (place === 'grass' && v > g.grass) v = Math.max(g.grass, v - g.grassBrakes * dt);
    const own = wire || launch || bolter; if (ship) v = onDeck(dt, flight.speed && own ? flight.speed : v, keys);
    flight.speed = v;

    steer = damp(steer, keys.steer, 6, dt);
    heading += steer * Math.min(g.steer * Math.min(1, v / 5), g.sideways / Math.max(v, 1)) * dt;
    const raise = keys.lift && kmh(v) > g.noseUp;
    if (!launch && !bolter) pitch = raise ? Math.min(degToRad(11), pitch + 0.22 * dt) : damp(pitch, 0, 2.5, dt);
    bank = damp(bank, 0, 6, dt);

    // Bounces, and the springs of the legs.
    if (hop > 0 || rise > 0) {
      hop += rise * dt; rise -= 9.8 * dt;
      if (hop <= 0) { hop = 0; const hit = -rise; press -= hit * 0.7; if (hit > 0.7) smoke(hit * 0.5); rise = hit > 0.9 ? hit * 0.35 : 0; }
    }
    press += (-squash * 130 - press * 11) * dt; squash += press * dt;
    const dip = clamp(-squash, -0.05, 0.2);

    plane.quaternion.setFromEuler(euler.set(pitch, heading, bank));
    forward.set(-Math.sin(heading), 0, -Math.cos(heading));
    plane.position.addScaledVector(forward, v * dt);
    plane.position.y = level + SETTINGS.gear.rest + hop - dip + Math.max(0, Math.sin(pitch)) * SETTINGS.gear.mainAt;
    gear.pose(1, dip, v * dt, steer * 0.5);

    if (!grounded) return '';
    if (raise && hop === 0 && since > 0.5 && pitch > degToRad(4) && kmh(v) > g.takeoff && flight.throttle > 0.3) {
      grounded = false; pull = g.push; flight.pitch = 0.15; squash = press = 0;
    }
    return '';
  }

  // ---------- The helicopter on the ground (see heli.js) ----------
  function stand(dt) {
    since += dt; under();
    press += (-squash * 130 - press * 11) * dt; squash += press * dt;
    pitch = damp(pitch, 0, 6, dt); bank = damp(bank, 0, 6, dt);
    const dip = clamp(-squash, -0.05, 0.15);
    plane.quaternion.setFromEuler(euler.set(pitch, heading, bank));
    plane.position.y = level + SETTINGS.gear.rest - dip;
    gear.pose(1, dip, 0, 0);
  }
  function lift() { grounded = false; under(); squash = press = 0; plane.position.y = level + SETTINGS.gear.rest + 0.02; gear.pose(1, 0, 0, 0); }

  // ---------- Every frame ----------
  function update(dt) {
    if (!grounded && out !== wanted) {
      out = clamp(out + Math.sign(wanted - out) * dt / SETTINGS.gear.seconds, 0, 1);
    }
    if (!grounded) gear.pose(out, 0, 0, 0);
    if ((left -= dt) <= 0 && note.textContent) note.textContent = '';
    if (flight.crashed) { note.textContent = ''; shade(); return; }

    const { low, critical, fill } = SETTINGS.fuel, place = under();
    busy = poured > 0 && poured-- > 0;
    if (grounded && flight.speed < 0.5 && (standing(place) || (place && place !== 'field' && fly.heli))) {
      const loading = gun.rearm(dt), wet = water.rearm(dt), rearming = missiles.rearm(dt) || loading || wet;
      if (fuel < 0.99 || rearming) {
        const { stock, SETTINGS: { stock: most } } = missiles;
        busy = fuel < 0.99; served = true;
        say(TEXT.filling(busy && `${Math.floor(fuel * 100)}%`, stock < most && `${stock}/${most}`, loading && `${gun.ammo}/${gun.SETTINGS.ammo}`, wet && `${Math.floor(water.amount * 100)}%`) || (fly.heli ? TEXT.fullHeli : TEXT.full), 0.5);
        fuel = Math.min(1, fuel + dt / fill);
      }
      else { fuel = 1; if (served) { served = false; say(fly.heli ? TEXT.fullHeli : ship ? fleet.TEXT.ready : TEXT.full, 5); } }
      if (fuel >= low) warned = 1;
    } else if (fuel <= 0) { if (warned > 0 || grounded) say(grounded && flight.speed < 0.5 ? TEXT.stuck : fly.heli ? TEXT.emptyHeli : TEXT.empty, 6); warned = 0; }
    else if (fuel <= critical && warned > critical) { warned = critical; say(TEXT.critical, 4); }
    else if (fuel <= low && warned > low) { warned = low; say(parts.hint?.() || TEXT.low, 5); }
    else if (!wanted && !grounded && left <= 0 && plane.position.y < 120 && kmh(flight.speed) < SETTINGS.gear.fastest) {
      // Coming in to land with the wheels still inside.
      forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
      const away = (airport.z - plane.position.z) * Math.sign(forward.z);
      if (fleet.ships.some((s) => s.down && s.down.back < 2200 && s.down.back > 400 && plane.position.y < 250)) say(TEXT.gearUp, 1.5);
      if (Math.abs(plane.position.x - airport.x) < 150 && away > 600 && away < 2600 && Math.abs(forward.z) > 0.9 && forward.y < 0) say(TEXT.gearUp, 1.5);
    }
    teach();
    gauge(); shade();
  }

  // ---------- The gauge ----------
  const box = document.getElementById('fuel'), bar = box.querySelector('i');
  function gauge() {
    bar.style.transform = `scaleX(${fuel.toFixed(3)})`;
    const state = busy ? 'filling' : fuel <= 0 ? 'empty' : fuel <= SETTINGS.fuel.critical ? 'critical' : fuel <= SETTINGS.fuel.low ? 'low' : 'ok';
    if (box.dataset.state !== state) box.dataset.state = state;
  }

  // ---------- The soft shadow under the plane, close to the ground ----------
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  {
    const g = canvas.getContext('2d'), at = ([x, z]) => [128 + x * 18, 128 + z * 18];
    g.filter = 'blur(5px)'; g.fillStyle = '#fff';
    for (const shape of [[[-0.2, -5], [0.2, -5], [0.75, -1.5], [0.95, 0.5], [0.6, 4.3], [-0.6, 4.3], [-0.95, 0.5], [-0.75, -1.5]],
      [[0, -1.6], [5.4, 1.6], [5.4, 2.6], [0, 1.7], [-5.4, 2.6], [-5.4, 1.6]], [[0, 2.4], [2.2, 3.6], [2.2, 4.4], [0, 4], [-2.2, 4.4], [-2.2, 3.6]]]) {
      g.beginPath(); shape.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p))); g.fill();
    }
  }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(256 / 18, 256 / 18).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x0c1218, alphaMap: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  shadow.visible = false; scene.add(shadow);
  const jetShadow = shadow.material.alphaMap;
  let shadowSize = 1;
  // draw(g, size of the picture): the outline of another plane, white, around the middle. metres: the size of the picture in the world.
  function silhouette(draw, metres) {
    if (shadow.material.alphaMap !== jetShadow) shadow.material.alphaMap.dispose();
    if (!draw) { shadow.material.alphaMap = jetShadow; shadowSize = 1; return; }
    const picture = document.createElement('canvas'); picture.width = picture.height = 256;
    const g = picture.getContext('2d'); g.filter = 'blur(4px)'; g.translate(128, 128); draw(g, 256);
    shadow.material.alphaMap = new THREE.CanvasTexture(picture); shadowSize = metres / (256 / 18);
  }
  function shade() {
    under(); const { x, z } = plane.position, y = plane.position.y - level, high = y - SETTINGS.gear.rest;
    shadow.visible = !flight.crashed && (x > 0 || level > 0) && high < 45;
    if (!shadow.visible) return;
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    shadow.position.set(x - sun.x / sun.y * y, level + 0.06, z - sun.z / sun.y * y);
    shadow.rotation.y = euler.y; shadow.scale.set(Math.max(0.25, Math.abs(Math.cos(euler.z))) * shadowSize, 1, shadowSize);
    shadow.material.opacity = 0.62 * (1 - clamp(high / 45, 0, 1));
  }

  // Another plane now stands here (see hangar.js).
  function changed() { under(); aboard = level > 0; wire = launch = 0; armed = bolter = false; heading = euler.setFromQuaternion(plane.quaternion, 'YXZ').y; squash = press = hop = rise = 0; gear.pose(1, 0, 0, 0); plane.position.y = level + SETTINGS.gear.rest; lesson = ship ? '' : 'start'; }
  const parked = () => { if (!grounded || flight.speed >= 0.5 || flight.crashed || wire || launch) return false; const place = under(); return standing(place) || (!!fly.heli && !!place && place !== 'field'); };
  return {
    get parked() { return parked(); }, get sink() { return sinkBefore; }, changed, silhouette, pour, under, get level() { under(); return level; }, get ship() { under(); return ship; }, get wire() { return wire; }, get launching() { return launch; },
    SETTINGS, TEXT, reset, park, toggleGear, burn, airSpeed, cushion, floor, touch, roll, stand, lift, update, say, gearState,
    get grounded() { return grounded; }, get fuel() { return fuel; }, set fuel(v) { fuel = v; }, get gear() { return out; }
  };
};

// ---------- All settings of the fuel, the gear and the landing ----------
window.LANDING = {
  start: { from: 60, toward: Math.PI },                                          // a new flight: metres from the north end of the runway, the nose to the south (the city)
  fuel: { minutes: 6, idle: 0.4, turbo: 4, low: 0.25, critical: 0.1, fill: 8 },  // minutes: at medium throttle; idle: part used at zero throttle; fill: seconds
  gear: { seconds: 2, fastest: 450, drag: 0.12, rest: 1.75, mainAt: 0.7 },       // km/h; drag: this much slower; rest: height of the plane on its wheels
  landing: { fastest: 380, sink: 7, bounce: 1.8, bank: 22, nose: 28 },           // km/h, m/s, m/s, degrees
  cushion: { from: 18, part: 0.75, gentle: 2 },                                  // metres above the airfield, part of the extra sinking that it takes away, m/s
  ground: {
    push: 8, friction: 0.9, air: 0.00035, brakes: 8, ease: 30,                   // m/s2
    grass: 7, grassBrakes: 16,                                                   // m/s, m/s2
    steer: 0.55, sideways: 5,                                                    // radians per second, m/s2
    noseUp: 170, takeoff: 210                                                    // km/h
  },
  glide: { ratio: 11, at: 78 }                                                   // metres forward for each metre down, at this speed (m/s)
};
