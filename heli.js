// How a helicopter flies: straight up and down, in every direction, and standing still in the air.
// Used only when the plane I fly now has "heli" settings (see hangar.js). The keys are the same as in the planes.
window.createHelicopter = function createHelicopter(parts) {
  'use strict';
  const { plane, flight, forward, before, landing, turbo, explosion, city, airport, settings } = parts;
  const { damp, clamp, degToRad } = THREE.MathUtils;
  const TEXT = {
    level: 'המסוק היה נטוי מדי', first: '{arrows}: תנועה לכל כיוון. {turns}: סיבוב. עוזבים הכול, והמסוק מרחף במקום',
    landed: 'נחתת. עומדים כאן כדי לתדלק ולמלא תחמושת'
  };
  // What moves: metres per second to the front, to the right and up. power: 0 = the rotor rests, 1 = it can lift.
  const state = { front: 0, side: 0, up: 0, turn: 0, heading: 0, pitch: 0, bank: 0, power: 0, taught: false };
  const euler = new THREE.Euler(0, 0, 0, 'YXZ'), spot = new THREE.Vector3(), push = new THREE.Vector3(), step = new THREE.Vector3();
  let dust = 0;

  function reset() {
    euler.setFromQuaternion(plane.quaternion, 'YXZ');
    Object.assign(state, { front: flight.speed, side: 0, up: 0, turn: 0, heading: euler.y, pitch: euler.x, bank: 0, power: landing.grounded ? 0 : 1 });
    if (!landing.grounded) flight.throttle = 0.5;
    dust = 0;
  }

  // keys: { up, front, side, turn } from -1 to 1, boosted: the turbo works. Returns what went wrong, or ''.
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
      forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
      if (state.power < 1) return '';
      landing.lift();
      reset(); state.up = 0.6;
      if (!state.taught) { state.taught = true; landing.say(TEXT.first, 8); }
      return '';
    }

    // The speed that the keys ask for. Without keys: zero, so it stops and hovers.
    const high = plane.position.y - landing.SETTINGS.gear.rest;
    const front = keys.front > 0 ? (boosted ? s.boost : s.front) * keys.front : s.back * keys.front + (boosted ? s.boost : 0), side = s.side * keys.side;
    let up = keys.up > 0 ? s.up : s.down * keys.up;
    if (!engine) up = -s.fall;
    // Close to the ground the air under the rotor carries it: it comes down softly.
    if (up < 0 && over()) up = Math.max(up, -(s.soft + Math.max(0, high) * 0.35));
    const more = (value, wish, slow, quick) => damp(value, wish, Math.abs(wish) > Math.abs(value) ? quick : slow, dt);
    const wasFront = state.front, wasSide = state.side;
    state.front = more(state.front, front, s.brake, boosted ? s.push * 1.6 : s.push);
    state.side = more(state.side, side, s.brake, s.push);
    state.up = damp(state.up, up, s.lift, dt);
    for (const key of ['front', 'side', 'up']) if (Math.abs(state[key]) < 0.02) state[key] = 0;
    state.turn = damp(state.turn, keys.turn * s.turn, 4, dt);
    state.heading += state.turn * dt;

    // It leans towards where it is pushed, and a little into the wind.
    const lean = (speed, was, most) => clamp((speed - was) / dt * s.lean + speed * s.wind, -most, most);
    const pitch = -lean(state.front, wasFront, degToRad(s.tilt)), bank = -lean(state.side, wasSide, degToRad(s.tilt)) + state.turn * state.front * 0.006;
    const turned = { x: state.pitch, z: state.bank };
    state.pitch = damp(state.pitch, pitch, 3.5, dt); state.bank = damp(state.bank, clamp(bank, -0.5, 0.5), 3.5, dt);
    flight.pitch = (state.pitch - turned.x) / dt; flight.roll = (state.bank - turned.z) / dt; flight.yaw = state.turn;
    plane.quaternion.setFromEuler(euler.set(state.pitch, state.heading, state.bank));

    const c = Math.cos(state.heading), n = Math.sin(state.heading);
    step.set(-n * state.front + c * state.side, state.up, -c * state.front - n * state.side);
    plane.position.addScaledVector(step, dt);
    plane.position.y = Math.min(plane.position.y, s.highest);
    flight.speed = Math.hypot(state.front, state.side);
    flight.throttle = engine ? clamp(0.5 + state.up / s.up * 0.3 + flight.speed / s.boost * 0.3, 0.15, 1) : 0;
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    wash(dt, engine ? 1 : 0.6);

    if (city.hits(plane.position, s.wide)) {
      if (step.length() > s.bump) return ' ';
      // A gentle touch only pushes it away.
      plane.position.copy(before); state.front *= -0.6; state.side *= -0.6; state.up *= -0.6;
      if (city.hits(plane.position, s.wide)) plane.position.y += dt * 2;
    } else if (plane.position.y < landing.SETTINGS.gear.rest) {
      if (over() && Math.max(Math.abs(state.pitch), Math.abs(state.bank)) > degToRad(landing.SETTINGS.landing.bank)) return TEXT.level;
      const wrong = landing.touch(before, dt);
      if (wrong) return wrong;
      state.power = 0.85;
      landing.say(TEXT.landed, 4);
    }
    return '';
  }
  const over = () => airport.under(plane.position.x, plane.position.z);

  // The wind of the rotor: dust on the ground, spray on the sea.
  function wash(dt, strong) {
    const high = plane.position.y, sea = plane.position.x < 0, most = settings().dust;
    if (high > most || strong < 0.3) return;
    dust += dt * (sea ? 170 : 45) * strong * (1 - high / most);
    for (; dust > 1; dust--) {
      const a = Math.random() * Math.PI * 2, far = 3 + Math.random() * 5;
      spot.set(plane.position.x + Math.cos(a) * far, 0.35, plane.position.z + Math.sin(a) * far);
      push.set(Math.cos(a), 0.12 + Math.random() * 0.12, Math.sin(a)).multiplyScalar(9 + Math.random() * 7);
      explosion.puff(spot, push, sea ? 0.95 : 0.42, sea ? 0.4 : 0.34, sea ? 0.42 : 0.9);
    }
  }

  return { TEXT, state, reset, update };
};
