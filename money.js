// Money: for drones that a missile hits, and for flying well.
// The stunts are measured from the real rotation of the plane, never from the keys.
window.createMoney = function createMoney(plane) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    prizes: { drone: 100, second: 10, loop: 75, roll: 40 },  // dollars; second = every second upside down
    stunts: 1,                      // stunts pay this many times more (see hangar.js)
    unpaid: 1,                      // the first seconds upside down pay nothing
    combo: { seconds: 5, times: [1, 1.5, 2] },
    lowest: 50,                     // stunts below this height do not count, metres
    full: 355,                      // degrees that count as a full turn
    roll: { slow: 0.3, back: 20 },  // slower than this (radians per second) is a pause; turning back this many degrees starts again
    loop: { slow: 0.15, back: 20, steep: 0.8 }, // steep: the nose must point almost straight up and straight down on the way
    pause: 0.8,                     // a longer pause starts again, seconds
    steady: { roll: 0.5, pitch: 0.4 } // upside down counts only while the plane turns slower than this
  };
  const NAMES = { drone: tr`פגיעה בכטב"ם`, second: tr`טיסה הפוכה`, loop: tr`סלטה`, roll: tr`בורג` };
  const PLACE = 'flight-simulator-money';

  // ---------- The wallet, kept in the browser ----------
  let amount = 0;
  try {
    const saved = Math.floor(Number(localStorage.getItem(PLACE)));
    if (saved > 0 && Number.isFinite(saved)) amount = saved;
  } catch { /* this browser does not allow saving: play without it */ }
  const wallet = document.getElementById('money'), list = document.getElementById('prizes');
  function change(by) {
    amount = Math.max(0, amount + by);
    wallet.textContent = '$' + amount.toLocaleString('en-US');
    try { localStorage.setItem(PLACE, amount); } catch { /* the same */ }
  }
  change(0);

  // ---------- Prizes and combos ----------
  let last = '', since = Infinity, level = 0, upside = null;
  // again: one more second of the same upside-down flight. took: how long the stunt lasted; a combo
  // counts the time until it began, or a slow loop could never be part of one.
  function earn(kind, again = false, took = 0) {
    if (!again) {
      const follows = since - took <= SETTINGS.combo.seconds && (kind === 'drone' || kind !== last);
      level = follows ? Math.min(level + 1, SETTINGS.combo.times.length - 1) : 0;
    }
    last = kind; since = 0;
    const times = SETTINGS.combo.times[level], prize = Math.round(SETTINGS.prizes[kind] * times * (kind === 'drone' ? 1 : SETTINGS.stunts));
    change(prize);
    if (again && upside) { upside.sum += prize; write(upside, kind, upside.sum, times); return prize; }
    const note = { box: document.createElement('div'), sum: prize };
    write(note, kind, prize, times);
    while (list.children.length > 3) list.firstChild.remove();
    if (kind === 'second') upside = note;
    return prize;
  }
  function write(note, kind, sum, times) {
    note.box.textContent = `${NAMES[kind]} \u2066+$${sum}\u2069${times > 1 ? tr`  קומבו \u2066×${times}\u2069` : ''}`;
    note.age = 0; notes.add(note);
    if (!note.box.isConnected) list.append(note.box);
  }
  const notes = new Set();
  // Money that is not part of a combo: the passengers and the fires. Less than zero = it costs money.
  function pay(name, sum) {
    const note = { box: document.createElement('div'), age: 0 };
    note.box.textContent = `${name} \u2066${sum < 0 ? '-' : '+'}$${Math.abs(sum)}\u2069`;
    if (sum < 0) note.box.style.color = '#ff9a7a';
    change(sum); notes.add(note); list.append(note.box);
  }

  // ---------- Measuring the stunts ----------
  // One full turn around one axis of the plane, in one direction.
  function turnCounter({ slow, back }) {
    let sum = 0, most = 0, still = 0, time = 0;
    const clear = () => { sum = most = still = time = 0; };
    return {
      clear, get seconds() { return time; }, get degrees() { return THREE.MathUtils.radToDeg(sum); },
      add(angle, dt) {                    // true when the turn is full
        still = Math.abs(angle) < slow * dt ? still + dt : 0;
        if (still > SETTINGS.pause) { clear(); return false; }
        sum += angle; time += dt;
        if (Math.abs(sum) > Math.abs(most)) most = sum;
        if (Math.abs(most - sum) > THREE.MathUtils.degToRad(back)) { sum = most = angle; time = dt; return 'again'; }
        return Math.abs(sum) >= THREE.MathUtils.degToRad(SETTINGS.full);
      }
    };
  }
  const roll = turnCounter(SETTINGS.roll), loop = turnCounter(SETTINGS.loop);
  const before = new THREE.Quaternion(), turn = new THREE.Quaternion(), up = new THREE.Vector3(), nose = new THREE.Vector3();
  let highest = 0, lowest = 0, flipped = 0, paid = 0;
  function forget() { roll.clear(); loop.clear(); highest = lowest = 0; flipped = paid = 0; upside = null; }
  // A new flight or a crash: unfinished stunts are lost, the money stays.
  function reset() { forget(); before.copy(plane.quaternion); last = ''; since = Infinity; level = 0; }

  function update(dt, flying) {
    since += dt;
    for (const note of notes) {
      note.age += dt;
      note.box.style.opacity = Math.min(1, note.age * 8, Math.max(0, (2.2 - note.age) * 2.5));
      if (note.age > 2.2) { note.box.remove(); notes.delete(note); if (note === upside && !flipped) upside = null; }
    }
    if (!flying || dt <= 0) return;

    // How the plane turned since the last frame, around its own axes: x = nose up, z = roll to the left.
    turn.copy(before).invert().multiply(plane.quaternion); before.copy(plane.quaternion);
    if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
    const size = Math.hypot(turn.x, turn.y, turn.z), scale = size > 1e-9 ? 2 * Math.atan2(size, turn.w) / size : 2;
    const pitched = turn.x * scale, rolled = turn.z * scale;
    if (plane.position.y < SETTINGS.lowest) { forget(); return; }
    up.set(0, 1, 0).applyQuaternion(plane.quaternion); nose.set(0, 0, -1).applyQuaternion(plane.quaternion);

    if (roll.add(rolled, dt) === true) { const took = roll.seconds; roll.clear(); earn('roll', false, took); }

    // A tight turn also pulls the nose around, but flat. A loop goes up and down.
    const looped = loop.add(pitched, dt);
    if (looped === 'again' || loop.degrees === 0) highest = lowest = 0;
    highest = Math.max(highest, nose.y); lowest = Math.min(lowest, nose.y);
    if (looped === true) {
      if (highest > SETTINGS.loop.steep && lowest < -SETTINGS.loop.steep) earn('loop', false, loop.seconds);
      loop.clear(); highest = lowest = 0;
    }

    // Upside down. In a roll or a loop the clock waits: the stunt itself pays.
    if (up.y < -0.5) {
      if (Math.abs(rolled) < SETTINGS.steady.roll * dt && Math.abs(pitched) < SETTINGS.steady.pitch * dt) flipped += dt;
      if (flipped >= SETTINGS.unpaid + paid + 1) { paid++; earn('second', paid > 1, flipped); }
    } else { flipped = paid = 0; upside = null; }
  }

  return { SETTINGS, change, pay, earn, update, reset, get amount() { return amount; }, get debug() { return { roll: roll.degrees, loop: loop.degrees, flipped, level }; } };
};
