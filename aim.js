// The crosshair and the red dot that locks on a drone.
// searching: the dot waits in the middle -> closing: it glides to a drone -> locked: it stays on it for a while.
// After a shot the dot goes straight to the next drone that has no missile on its way.
window.createAim = function createAim(camera, plane, hits) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    range: 3000,        // metres
    near: 7, keep: 11,  // degrees from the crosshair: to begin closing in, and to stay with it until locked
    closing: 1,         // seconds from the middle to the drone
    lock: 3,            // seconds that the dot stays on the drone
    warn: 1,            // it blinks during the last second
    rest: 1,            // seconds before it can start again
    easy: { near: 14, keep: 22, closing: 0.4, lock: 6 }, // the same for a hunter (see threat.js): quicker, and it stays longer
    wide: 24,           // degrees from the crosshair for the other targets of the heavy fighter
    back: 0.3,          // seconds to glide back to the middle
    next: { near: 11, closing: 0.4 } // after a shot: degrees from the crosshair to look for the next drone, and seconds to glide to it
  };
  const box = document.getElementById('aim'), cross = document.getElementById('cross'), lock = document.getElementById('lock');
  const dot = document.getElementById('dot'), ring = document.getElementById('ring'), text = document.getElementById('range');
  const AROUND = 2 * Math.PI * 20; // length of the ring, see index.html

  let farther = 0;                                                 // the long missile locks further away (see arsenal.js)
  const range = () => farther || SETTINGS.range;
  let more = [], many = 1, seek = 0, on = false, state = 'searching', target = null, time = 0, rest = 0, blink = 0, onward = false, closing = SETTINGS.closing, start = null, last = null;
  const middle = { x: 0, y: 0, seen: false }, spot = { x: 0, y: 0, seen: false }, left = { x: 0, y: 0 };
  const point = new THREE.Vector3(), way = new THREE.Vector3(), step = new THREE.Vector3();

  // Where a place in the world is on the screen, in pixels.
  function onScreen(place, out) {
    point.copy(place).applyMatrix4(camera.matrixWorldInverse);
    const ahead = point.z < -1;
    point.applyMatrix4(camera.projectionMatrix);
    out.x = (point.x * 0.5 + 0.5) * innerWidth; out.y = (0.5 - point.y * 0.5) * innerHeight;
    out.seen = ahead && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
    return out;
  }
  // Is there no building between my plane and this place?
  function free(place) {
    way.subVectors(place, plane.position);
    const parts = Math.ceil(way.length() / 10);
    step.copy(way).divideScalar(parts); way.copy(plane.position);
    for (let i = 1; i < parts; i++) {
      way.add(step);
      if (way.y > 200 && step.y >= 0) return true;    // above every building from here on
      if (hits(way, 0)) return false;
    }
    return true;
  }
  const of = (name) => (target && target.hunter ? SETTINGS.easy : SETTINGS)[name];
  const angle = (place, nose) => THREE.MathUtils.radToDeg(way.subVectors(place, plane.position).angleTo(nose));

  function lose() {
    left.x = spot.x; left.y = spot.y;
    state = 'back'; target = null; time = 0; rest = SETTINGS.rest;
  }
  // The heavy fighter takes other targets too: small dots on the nearest ones that no missile follows yet.
  function others(dt, nose, drones, taken) {
    const good = (one) => one !== target && drones.includes(one) && !taken.has(one) && one.position.distanceTo(plane.position) < SETTINGS.range;
    if (many < 2 || state !== 'locked' || onward) { more = []; seek = 0; return; }
    more = more.filter(good);
    if ((seek -= dt) > 0) return;
    seek = 0.12;
    more = drones.filter(good).map((one) => [angle(one.position, nose), one]).filter(([a, one]) => a < SETTINGS.wide && onScreen(one.position, place).seen && free(one.position)).sort((a, b) => a[0] - b[0]).slice(0, many - 1).map(([, one]) => one);
  }
  function reset() { more = []; state = 'searching'; target = last = null; time = rest = 0; onward = false; }
  // A missile left for the locked drone: move on at once.
  function fired() { if (target) onward = true; }
  // The drone nearest to the crosshair. Those with a missile on the way come last, or not at all.
  function pick(drones, taken, nose, near, onlyFree) {
    let found = null, best = Infinity;
    for (const drone of drones) {
      if (drone === last && onlyFree || drone.position.distanceTo(plane.position) > range()) continue;
      const a = angle(drone.position, nose), busy = taken.has(drone);
      if (a >= (drone.hunter ? Math.max(near, SETTINGS.easy.near) : near) || (busy && onlyFree)) continue;
      const order = a / (drone.hunter ? 2 : 1) + (busy ? 1000 : 0);
      if (order < best && onScreen(drone.position, spot).seen && free(drone.position)) { best = order; found = drone; }
    }
    return found;
  }
  function toggle() { on = !on; reset(); }

  // After the camera was placed, so the marks fit the picture exactly.
  function update(dt, nose, drones, crashed, missiles) {
    const show = on && !crashed;
    if (box.hidden === show) box.hidden = !show;
    if (!show) { if (target) reset(); return; }
    camera.updateMatrixWorld();
    onScreen(step.copy(plane.position).addScaledVector(nose, 20000), middle);
    time += dt; rest -= dt; blink += dt;
    const taken = new Set();
    for (const missile of missiles) if (missile.target) taken.add(missile.target);
    mark(taken);

    if (target && (onward || !drones.includes(target))) { // fired, or another missile was quicker
      onScreen(target.position, spot);
      const { x, y, seen } = spot;
      last = target; onward = false;
      const following = pick(drones, taken, nose, SETTINGS.next.near, true);
      last = null;
      if (following) { left.x = seen ? x : middle.x; left.y = seen ? y : middle.y; target = following; state = 'closing'; time = 0; closing = SETTINGS.next.closing; start = left; }
      else { spot.x = x; spot.y = y; lose(); }
    }

    if (target) {
      const far = target.position.distanceTo(plane.position);
      onScreen(target.position, spot);
      const good = spot.seen && far < range() * 1.05 && free(target.position)
        && (state === 'locked' || angle(target.position, nose) < of('keep'));
      if (!good || (state === 'locked' && time >= of('lock'))) lose();
      else if (state === 'closing' && time >= closing) { state = 'locked'; time -= closing; }
    } else if (rest <= 0) {
      target = pick(drones, taken, nose, SETTINGS.near, false);
      if (target) { onScreen(target.position, spot); state = 'closing'; time = 0; closing = of('closing'); start = middle; }
    }
    if (state === 'back' && time >= SETTINGS.back) state = 'searching';
    others(dt, nose, drones, taken); mark(more, extra, 'also');
    draw();
  }

  // A small quiet sign on every drone that has a missile on its way.
  const signs = [], extra = [], place = { x: 0, y: 0, seen: false };
  function mark(taken, list = signs, name = 'taken') {
    let used = 0;
    for (const drone of taken) {
      if (!onScreen(drone.position, place).seen) continue;
      if (!list[used]) { const sign = document.createElement('i'); sign.className = name; box.append(sign); list.push(sign); }
      list[used].hidden = false; move(list[used++], place.x, place.y);
    }
    for (; used < list.length; used++) list[used].hidden = true;
  }
  const move = (element, x, y) => { element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  function draw() {
    cross.style.visibility = middle.seen ? '' : 'hidden';
    if (middle.seen) move(cross, middle.x, middle.y);
    let x = middle.x, y = middle.y;
    const between = (a, b, t) => { const s = t * t * (3 - 2 * t); x = a.x + (b.x - a.x) * s; y = a.y + (b.y - a.y) * s; };
    if (state === 'closing') between(start, spot, Math.min(1, time / closing));
    else if (state === 'locked') { x = spot.x; y = spot.y; }
    else if (state === 'back') between(left, middle, Math.min(1, time / SETTINGS.back));
    lock.style.visibility = middle.seen || state === 'locked' ? '' : 'hidden';
    move(lock, x, y);
    if (lock.dataset.state !== state) lock.dataset.state = state;
    const remains = state === 'locked' ? 1 - time / of('lock') : 0;
    ring.style.strokeDashoffset = (AROUND * (1 - remains)).toFixed(1);
    dot.setAttribute('r', state === 'locked' ? 5.5 : state === 'closing' ? 3 + 2.5 * Math.min(1, time / closing) : 2.5);
    const ending = state === 'locked' && of('lock') - time < SETTINGS.warn;
    lock.style.opacity = ending && blink % 0.2 < 0.09 ? 0.25 : 1;
    const words = target ? tr`${(target.position.distanceTo(plane.position) / 1000).toFixed(1)} ק"מ` : '';
    if (text.textContent !== words) text.textContent = words;
  }

  return { SETTINGS, toggle, reset, fired, update, free, show() { if (!on) toggle(); }, get on() { return on; }, get more() { return more; }, set many(n) { many = n; }, set far(n) { farther = n; }, get state() { return state; }, get target() { return target; }, get locked() { return state === 'locked' && !onward ? target : null; } };
};
