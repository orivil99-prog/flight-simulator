// How a helicopter flies: straight up and down, in every direction, and standing still in the air.
// Used only when the plane I fly now has "heli" settings (see hangar.js). The keys are the same as in the planes.
window.createHelicopter = function createHelicopter(parts) {
  'use strict';
  const { plane, flight, forward, before, landing, turbo, explosion, city, airport, settings } = parts;
  const { damp, clamp, degToRad } = THREE.MathUtils;
  const TEXT = {
    tricks: tr`X עם חץ עושה תרגיל: {arrows}, וגם {turns}`, low: tr`נמוך מדי לתרגיל`, roll: tr`בורג`, loop: tr`סלטה לאחור`, flip: tr`סלטה קדימה`, spin: tr`סיבוב חד לאחור`,
    level: tr`המסוק היה נטוי מדי`, first: tr`{arrows}: תנועה לכל כיוון. {turns}: סיבוב. עוזבים הכול, והמסוק מרחף במקום`,
    landed: tr`נחתת. עומדים כאן כדי לתדלק ולמלא תחמושת`
  };
  // What moves: metres per second to the front, to the right and up. power: 0 = the rotor rests, 1 = it can lift.
  const state = { front: 0, side: 0, up: 0, turn: 0, heading: 0, pitch: 0, bank: 0, power: 0, taught: false };
  // A stunt: { kind, way, time, turned }. It turns the helicopter for a moment, and then it flies on as before.
  // A helicopter that has flares drops them when X is pressed without a direction (see gunship.js).
  let answered = false;
  let trick = null, rest = 0, held = 0, told = false, asked = 0, used = false, frontWas = 0;
  const view = new THREE.Quaternion();                              // where the camera looks: calmer than the helicopter itself
  const { smoothstep, lerp } = THREE.MathUtils;
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), spot = new THREE.Vector3(), push = new THREE.Vector3(), step = new THREE.Vector3();
  let dust = 0;

  function reset() {
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    Object.assign(state, { front: flight.speed, side: 0, up: 0, turn: 0, heading: euler.y, pitch: euler.x, bank: 0, power: landing.grounded ? 0 : 1 });
    if (!landing.grounded) flight.throttle = 0.5;
    dust = 0; trick = null; rest = held = 0; view.copy(plane.quaternion);
  }

  // keys: { up, front, side, turn, trick } from -1 to 1, boosted: the turbo works. Returns what went wrong, or ''.
  function update(dt, keys, boosted) {
    const s = settings(), engine = landing.fuel > 0;
    before.copy(plane.position);
    if (landing.grounded) {
      // First the rotor turns faster, then it lifts.
      state.power = clamp(state.power + (keys.up > 0 && engine ? dt / s.start : -dt / s.stop), 0, 1);
      flight.throttle = state.power;
      flight.speed = 0; flight.pitch = flight.roll = flight.yaw = 0;
      landing.stand(dt);
      wash(dt, state.power ** 2);
      forward.set(0, 0, -1).applyQuaternion(plane.quaternion); view.copy(plane.quaternion);
      if (state.power < 1) return '';
      landing.lift();
      reset(); state.up = 0.6;
      if (!state.taught) { state.taught = true; landing.say(TEXT.first, 8); }
      return '';
    }

    // The speed that the keys ask for. Without keys: zero, so it stops and hovers.
    const high = plane.position.y - landing.level - landing.SETTINGS.gear.rest;
    // fast: 0 = hovering, 1 = flying. When it flies, S dives, W climbs steeply, and the sideways keys bend its way.
    const fast = smoothstep(state.front, 12, 45);
    rest -= dt;
    // The key to the front is often held already: with X it waits a moment, maybe another direction comes.
    const fresh = keys.front && keys.front !== frontWas; frontWas = keys.front;
    const flares = parts.flares();
    if (flares && keys.trick && !asked) answered = false;
    // A short press, or a long one without a direction. A direction that is held to the side means a stunt.
    if (flares && asked && !answered && !used && (!keys.trick || (asked > 0.45 && !keys.front && !keys.side && !keys.turn))) { answered = true; parts.flare(); }
    if (!keys.trick) { asked = 0; used = false; } else { asked += dt; if (fresh) used = false; }
    if (keys.trick && !trick && rest <= 0 && engine) begin(keys.side || keys.turn ? keys : { front: used || (!fresh && asked < 0.22) ? 0 : keys.front, wait: used || asked < 0.5 }, high);
    let extraPitch = 0, extraBank = 0, circle = null;
    if (trick) {
      trick.time += dt;
      const t = Math.min(1, trick.time / s.tricks[trick.kind]), part = t - Math.sin(t * Math.PI * 2) / (Math.PI * 2), turned = part * Math.PI * 2, { way } = trick;
      keys = { ...keys, side: 0, turn: 0 };
      if (trick.kind === 'roll') { keys.side = way; extraBank = -way * turned; }
      else if (trick.kind === 'flip') { extraPitch = -turned; keys.up = t < 0.5 ? 1 : 0; }
      else if (trick.kind === 'loop') { extraPitch = turned; circle = turned; }
      else {                                                         // it turns around, but goes on flying the old way until the rotor stops it
        const by = (part - trick.turned) * Math.PI * way; trick.turned = part;
        state.heading += by; slide(by); extraPitch = Math.sin(t * Math.PI) * 0.45; extraBank = Math.sin(t * Math.PI) * 0.5 * way;
      }
      if (t >= 1) { trick = null; rest = 0.25; }
    }
    let front = keys.front > 0 ? (boosted ? s.boost : s.front) * keys.front : s.back * keys.front + (boosted ? s.boost : 0);
    const dash = trick && trick.kind === 'roll' ? s.dash : s.side * (1 - fast * 0.75), side = dash * keys.side;
    let up = keys.up > 0 ? lerp(s.up, s.climb, fast) : lerp(s.down, s.dive * (boosted ? 1.3 : 1), fast) * keys.up;
    if (keys.up < 0) front *= lerp(1, 0.68, fast);                 // in a dive the speed goes down, not forward
    if (!engine) up = -s.fall;
    // Close to the ground the air under the rotor carries it: it comes down softly.
    if (up < 0 && over()) up = Math.max(up, -(s.soft + Math.max(0, high) * 0.35));
    const more = (value, wish, slow, quick) => damp(value, wish, Math.abs(wish) > Math.abs(value) ? quick : slow, dt);
    // Turning: a short press turns a little, for aiming; holding the key turns hard.
    const bend = clamp(keys.turn * s.turn - keys.side * s.carve * (trick ? 0 : fast), -s.hardest, s.hardest);
    held = bend ? Math.min(1, held + dt / 0.35) : 0;
    state.turn = damp(state.turn, bend * lerp(0.45, 1, held), 7, dt);
    state.heading += state.turn * dt;
    slide(state.turn * dt * s.slip);                               // in a hard turn it slides outwards a little
    const wasFront = state.front, wasSide = state.side;
    if (circle !== null) {                                           // a loop: a real circle in the air
      trick && (trick.speed = damp(trick.speed, Math.max(trick.speed, s.loop), 3, dt));
      const v = trick ? trick.speed : Math.max(state.front, s.loop);
      state.front = v * Math.cos(circle); state.up = v * Math.sin(circle); state.side = damp(state.side, 0, 3, dt);
    } else {
    state.front = more(state.front, front, s.brake, boosted ? s.push * 1.6 : s.push);
    state.side = more(state.side, side, s.brake, s.push);
    state.up = damp(state.up, up, s.lift, dt);
    }
    for (const key of ['front', 'side', 'up']) if (Math.abs(state[key]) < 0.02) state[key] = 0;

    // It leans towards where it is pushed, and a little into the wind.
    const lean = (speed, was, most) => clamp((speed - was) / dt * s.lean + speed * s.wind, -most, most);
    // When it flies, the nose points where it goes: down in a dive, up in a climb.
    const free = !trick || trick.kind === 'roll', path = free ? Math.atan2(state.up, Math.max(state.front, 1)) * fast : 0;
    const pitch = (free ? -lean(state.front, wasFront, degToRad(s.tilt)) * (1 - fast * 0.6) : 0) + path;
    const bank = -lean(state.side, wasSide, degToRad(s.tilt)) * (free ? 1 : 0) + state.turn * state.front * 0.0065;
    const turned = { x: state.pitch, z: state.bank };
    state.pitch = damp(state.pitch, pitch, 5.5, dt); state.bank = damp(state.bank, clamp(bank, -1.1, 1.1), 5.5, dt);
    flight.pitch = (state.pitch - turned.x) / dt; flight.roll = (state.bank - turned.z) / dt; flight.yaw = state.turn;
    view.setFromEuler(euler.set(state.pitch * 0.85, state.heading, state.bank * 0.45));
    plane.quaternion.setFromEuler(euler.set(state.pitch + extraPitch, state.heading, state.bank + extraBank));

    const c = Math.cos(state.heading), n = Math.sin(state.heading);
    step.set(-n * state.front + c * state.side, state.up, -c * state.front - n * state.side);
    plane.position.addScaledVector(step, dt);
    plane.position.y = Math.min(plane.position.y, s.highest);
    flight.speed = Math.hypot(state.front, state.side, circle === null ? state.up * fast : state.up);
    flight.throttle = engine ? clamp(0.5 + state.up / s.up * 0.3 + flight.speed / s.boost * 0.3, 0.15, 1) : 0;
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    wash(dt, engine ? 1 : 0.6);

    if (city.hits(plane.position, s.wide)) {
      if (step.length() > s.bump) return ' ';
      // A gentle touch only pushes it away.
      plane.position.copy(before); state.front *= -0.6; state.side *= -0.6; state.up *= -0.6;
      if (city.hits(plane.position, s.wide)) plane.position.y += dt * 2;
    } else if (plane.position.y < landing.level + landing.SETTINGS.gear.rest) {
      trick = null;
      if (over() && Math.max(Math.abs(state.pitch), Math.abs(state.bank)) > degToRad(landing.SETTINGS.landing.bank)) return TEXT.level;
      const wrong = landing.touch(before, dt);
      if (wrong) return wrong;
      state.power = 0.85;
      if (landing.under() !== 'field') landing.say(TEXT.landed, 4);
    }
    return '';
  }
  // The body turns by this angle, but its movement goes on in the old direction.
  function slide(by) {
    const c = Math.cos(by), n = Math.sin(by), { front, side } = state;
    state.front = front * c - side * n; state.side = front * n + side * c;
  }
  // X and a direction: which stunt?
  function begin(keys, high) {
    const kind = keys.side ? 'roll' : keys.turn ? 'spin' : keys.front > 0 ? 'flip' : keys.front < 0 ? 'loop' : '';
    if (!kind) { if (!told && !keys.wait && !parts.flares()) { told = true; landing.say(TEXT.tricks, 6); } return; }
    if (high < settings().room) { landing.say(TEXT.low, 1.5); rest = 0.5; answered = true; return; }
    used = answered = true;
    trick = { kind, way: keys.side || keys.turn, time: 0, turned: 0, speed: Math.max(state.front, 20) };
    landing.say(TEXT[kind], 1.2);
  }
  const over = () => landing.under();

  // The wind of the rotor: dust on the ground, spray on the sea.
  function wash(dt, strong) {
    const { level } = landing, high = plane.position.y - level, sea = plane.position.x < 0 && !level, most = settings().dust;
    if (high > most || strong < 0.3) return;
    dust += dt * (sea ? 170 : 45) * strong * (1 - high / most);
    for (; dust > 1; dust--) {
      const a = Math.random() * Math.PI * 2, far = 3 + Math.random() * 5;
      spot.set(plane.position.x + Math.cos(a) * far, level + 0.35, plane.position.z + Math.sin(a) * far);
      push.set(Math.cos(a), 0.12 + Math.random() * 0.12, Math.sin(a)).multiplyScalar(9 + Math.random() * 7);
      explosion.puff(spot, push, sea ? 0.95 : 0.42, sea ? 0.4 : 0.34, sea ? 0.42 : 0.9);
    }
  }

  return { TEXT, state, view, reset, update, get trick() { return trick && trick.kind; } };
};
