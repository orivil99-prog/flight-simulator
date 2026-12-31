// Help for landing and for fuel in the air: a big target where I have to fly, how far it is, and a gauge that blinks until the speed is right.
// Yellow: the start of the runway, or the cables of a ship. Blue: the basket of the refuelling plane. One target at a time.
window.createGuide = function createGuide(parts) {
  'use strict';
  const { plane, flight, fly, landing, fleet, airport, refuel, camera, hangar, keyboard, copter, views, LANDING } = parts;   // in the cockpit the messages are under the target, so its name is above it
  const vector = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, degToRad, radToDeg } = THREE.MathUtils;
  const SETTINGS = {
    far: 5000, heli: 1500,               // metres: from here the target is shown; for helicopters
    low: 400, slow: 1.7,                 // planes whose wheels are always open: only below this height, and slower than this times the best speed
    runway: 170, slope: [4, 1.6],        // metres from the start of the runway; degrees: the right way down, and how exact
    best: 1.45, least: 1.2, most: 1.28,  // the best speed for landing: times the speed at which the plane falls; the ends of the green part
    safe: [0.8, 0.9],                    // but never more than this part of the speed that breaks the wheels
    ease: [1200, 0.05],                  // farther than this many metres I may be faster: km/h for each metre
    chase: [0.36, 12, 150],              // near the refuelling plane: km/h more for each metre, at least, at most
    behind: 10,                          // km/h: so much slower than the refuelling plane is still green
    near: 420,                           // metres: from here the gauge shows the difference
    // The gauge is there only when I really fly to the place. Two numbers: to show it, and to hide it again (so it does not flicker).
    // turned: how exactly towards the place; along: how exactly along the runway; steep: degrees above; metres; seconds it stays.
    meant: { turned: [0.9, 0.8], along: [0.75, 0.6], steep: [20, 28], far: [3500, 4000], heli: [700, 900], stay: 0.8 },
    after: 15,                           // seconds after take-off without a target, when the wheels are still open
    blink: [1, 0.6, 0.34]                // seconds of one blink: a little, much, and very much
  };
  const TEXT = {
    airport: tr`שדה התעופה`, slow: tr`להאט`, quick: tr`להאיץ`, brake: tr`לבלום`, good: tr`בדיוק טוב`, wire: tr`הכבל עוצר אותך`,
    title: tr`מהירות לנחיתה`, fuel: tr`מהירות לתדלוק`, close: tr`G סוגר את הגלגלים`,
    best: (n) => tr`הכי טוב ${n}`, sink: (n) => tr`ירידה ${n} מ' בשנייה`
  };
  const kmh = (v) => v * 3.6, forward = vector(), to = vector(), seen = vector(), side = vector();

  // ---------- Where to ----------
  // Every place gives { kind, spot, far, name, state, ship }.
  const lines = [];                                                // every way to land: the point, and the direction of the flight
  for (const s of fleet.ships) for (const way of [1, -1]) lines.push({ ship: s, name: fleet.TEXT.name(s.n), way, high: fleet.SETTINGS.high, x: s.position.x + s.side * fleet.SETTINGS.middle, z: s.position.z + s.side * way * (fleet.SETTINGS.long - fleet.SETTINGS.touch), dir: -s.side * way, on: fleet.SETTINGS.wires - fleet.SETTINGS.touch, slope: [fleet.SETTINGS.slope, fleet.SETTINGS.good] });
  lines.push({ name: TEXT.airport, high: 0, x: airport.x, z: airport.north + SETTINGS.runway, dir: 1, on: 900, slope: SETTINGS.slope }, { name: TEXT.airport, high: 0, x: airport.x, z: airport.south - SETTINGS.runway, dir: -1, on: 900, slope: SETTINGS.slope });
  let now = null, air = SETTINGS.after, rolled = false, landed = false;

  // The best speed now, km/h: { best, lo, hi }.
  function speeds(far) {
    const { fastest } = LANDING.landing;
    if (fly.heli) return { best: 0, lo: -1, hi: fastest * 0.8 + Math.max(0, far - 60) * 0.25 };
    const falls = hangar.spec.sweep ? hangar.spec.sweep.stall[0] : hangar.spec.stall, best = Math.min(falls * SETTINGS.best, fastest * SETTINGS.safe[0]);
    return { best, lo: falls * SETTINGS.least, hi: Math.min(best * SETTINGS.most, fastest * SETTINGS.safe[1]) + Math.max(0, far - SETTINGS.ease[0]) * SETTINGS.ease[1] };
  }
  function places() {
    const list = [], p = plane.position, v = kmh(flight.speed);
    if (refuel.state && refuel.side >= 0) { const spot = vector(), { wide, on } = refuel.aimed(spot); list.push({ key: 'air', kind: 'air', spot, wide, on, far: refuel.far, name: refuel.TEXT.name, bonus: on ? 9 : 0 }); }
    const always = !!LANDING.gear.fixed, best = speeds(0).best;
    if (landing.gear < 1 || air < SETTINGS.after || p.y > 1500) return list;
    if (fly.heli) {
      if (v > 200 || p.y > 250) return list;
      const spots = fleet.ships.map((s) => ({ ship: s, name: fleet.TEXT.name(s.n), spot: vector(s.position.x + s.side * fleet.SETTINGS.middle, fleet.SETTINGS.high, clamp(p.z, s.position.z - 120, s.position.z + 120)) }));
      if (!airport.closed) spots.push({ name: TEXT.airport, spot: vector(airport.x, 0, clamp(p.z, airport.north + 60, airport.south - 60)) });
      for (const one of spots) { const far = one.spot.distanceTo(p); if (far < SETTINGS.heli) list.push({ key: one.name, kind: 'land', wide: 9, far, bonus: 0.6 * (1 - far / SETTINGS.heli), ...one }); }
      return list;
    }
    if (always && (p.y > SETTINGS.low || v > best * SETTINGS.slow)) return list;
    for (const line of lines) {
      if (airport.closed && !line.ship) continue;
      const back = (line.z - p.z) * line.dir, aside = Math.abs(p.x - line.x), far = Math.hypot(back, aside, p.y - line.high);
      if (back < -line.on || far > SETTINGS.far) continue;
      const over = back < 60, z = over ? clamp(p.z + line.dir * 120, Math.min(line.z, line.z + line.dir * line.on), Math.max(line.z, line.z + line.dir * line.on)) : line.z;
      if (over && (aside > 60 || p.y - line.high > 150)) continue;
      const angle = radToDeg(Math.atan2(p.y - line.high - LANDING.gear.rest, Math.max(back, 1))), off = angle - line.slope[0];
      const state = over || aside > 60 + back * 0.4 ? '' : Math.abs(off) < line.slope[1] + Math.max(0, 300 - back) * 0.012 ? 'good' : off > 0 ? 'high' : 'low';
      // The way that fits my flight wins: along the line and in front of me.
      list.push({ key: line.name + line.dir, kind: 'land', spot: vector(line.x, line.high, z), wide: 11, far, name: line.name, ship: line.ship, dir: line.dir, angle, over, state: line.ship ? state : '', bonus: forward.z * line.dir * 0.35 + (over ? 0.5 : 0) + 0.3 * (1 - far / SETTINGS.far) });
    }
    return list;
  }
  function choose() {
    let best = null, most = -Infinity;
    for (const one of places()) {
      const value = to.subVectors(one.spot, plane.position).normalize().dot(forward) + one.bonus + (now && now.key === one.key ? 0.25 : 0);
      if (value > most) { most = value; best = one; }
    }
    // A plane that cannot close its wheels is not always landing: only when it flies towards the place.
    if (best && best.kind === 'land' && LANDING.gear.fixed && best.far > 150 && to.subVectors(best.spot, plane.position).normalize().dot(forward) < 0.5) return null;
    return best;
  }

  // Do I really fly there to land? Else the speed for landing only disturbs.
  let meant = false, hold = 0;
  function meaning(dt) {
    const M = SETTINGS.meant, k = meant ? 1 : 0; let yes = true;
    if (now.kind === 'land') {
      const x = now.spot.x - plane.position.x, z = now.spot.z - plane.position.z, turned = (x * forward.x + z * forward.z) / Math.max(Math.hypot(x, z) * Math.hypot(forward.x, forward.z), 0.001);
      if (fly.heli) yes = now.far < 150 || (now.far < M.heli[k] && turned > M.turned[1]);
      else yes = forward.z * now.dir > M.along[k] && (now.over || (now.far < M.far[k] && turned > M.turned[k] && now.angle < M.steep[k]));
    }
    if (yes) { meant = true; hold = M.stay; } else if ((hold -= dt) <= 0) meant = false;
    return meant;
  }

  // ---------- On the screen ----------
  const box = document.getElementById('goal'), ring = box.querySelector('i'), arrow = box.querySelector('u'), label = box.querySelector('b');
  const gauge = document.getElementById('pace'), mine = gauge.querySelector('b'), want = gauge.querySelector('span'), bar = gauge.querySelector('div'), zone = bar.querySelector('i'), needle = bar.querySelector('u'), order = gauge.querySelector('p'), fall = gauge.querySelector('small'), title = gauge.querySelector('em'), tip = gauge.querySelector('h5');
  label.dir = gauge.dir = language.dir; bar.dir = 'ltr';
  const text = (e, words) => { if (e.textContent !== words) e.textContent = words; }, set = (e, name, value) => { if (e.dataset[name] !== value) e.dataset[name] = value; }, show = (e, on) => { if (e.hidden === on) e.hidden = !on; };
  const metres = (far) => (far < 1000 ? tr`${far < 100 ? Math.round(far) : Math.round(far / 10) * 10} מ'` : tr`${(far / 1000).toFixed(1)} ק"מ`);

  // On the ground after a landing: does the pilot have to brake?
  function rolling(keys) {
    const v = kmh(flight.speed);
    if (!landed || v < 8 || fly.heli || landing.launching || (flight.throttle > 0.25 && keys.gas)) { if (v < 8 || flight.throttle > 0.25) landed = false; return null; }
    const held = !!landing.wire;
    return { mine: `${Math.round(v)}`, best: 0, lo: 0, hi: 15, v, words: held ? TEXT.wire : TEXT.brake, key: held ? '' : '{S}', state: held || keys.brake ? 'good' : 'fast', bad: 1 };
  }
  function flying() {
    const v = kmh(flight.speed);
    if (now.kind === 'air') {
      const best = kmh(refuel.pace), hi = best + clamp((now.far - 20) * SETTINGS.chase[0], SETTINGS.chase[1], SETTINGS.chase[2]), lo = best - SETTINGS.behind, near = now.far < SETTINGS.near, by = Math.round(v - best);
      return { ...judge(v, best, lo, hi), mine: near ? `${by > 0 ? '+' : by < 0 ? '−' : ''}${Math.abs(by)}` : `${Math.round(v)}` };
    }
    const { best, lo, hi } = speeds(now.far), g = judge(v, best, lo, hi);
    if (fly.heli) { const down = Math.max(0, -copter.state.up); g.fall = down; g.hard = down > LANDING.landing.sink * 0.8; if (g.state === 'good' && g.hard && plane.position.y - now.spot.y < 25) { g.state = 'fast'; g.key = '{W}'; } else g.key = ''; }
    return { ...g, mine: `${Math.round(v)}` };
  }
  function judge(v, best, lo, hi) {
    const state = v > hi ? 'fast' : v < lo ? 'slow' : 'good', off = state === 'fast' ? (v - hi) / Math.max(hi, 60) : (lo - v) / Math.max(lo, 60);
    return { v, best, lo, hi, state, words: state === 'fast' ? TEXT.slow : state === 'slow' ? TEXT.quick : TEXT.good, key: state === 'fast' ? '{S}' : state === 'slow' ? '{W}' : '', bad: off < 0.12 ? 0 : off < 0.35 ? 1 : 2 };
  }
  let written = '', labelled = '';
  // It stands to the right of the middle, so that the crosshair and the runway stay free. r: the size of the basket's ring.
  function draw(g, r = 0) {
    show(gauge, !!g); if (!g) return;
    const wide = innerWidth, high = innerHeight, tall = gauge.offsetHeight || 100, w = gauge.offsetWidth || 190, left = Math.min(wide / 2 + Math.max(130, wide * 0.11, r + 24), Math.max(wide * 0.74 - w, wide / 2 + 60)), top = clamp(high * 0.42 - tall / 2, 90, Math.max(90, high * 0.6 - tall));
    const landingNow = !!now && now.kind === 'land'; show(title, !!now); if (now) text(title, landingNow ? TEXT.title : TEXT.fuel);
    show(tip, landingNow && !LANDING.gear.fixed); if (!tip.hidden) text(tip, TEXT.close);
    gauge.style.transform = `translate(${left.toFixed(0)}px, ${top.toFixed(0)}px)`;
    set(gauge, 'state', g.state); text(mine, tr`${g.mine} קמ"ש`); mine.dir = language.dir;
    text(want, g.best ? TEXT.best(Math.round(g.best / 5) * 5) : '');
    text(order, keyboard.text(g.key ? `${g.words} · ${g.key}` : g.words));
    show(fall, g.fall !== undefined); if (g.fall !== undefined) { text(fall, TEXT.sink(g.fall.toFixed(1))); set(fall, 'hard', String(g.hard)); }
    const rate = g.state === 'good' ? '' : `${SETTINGS.blink[g.bad]}s`; if (written !== rate) gauge.style.setProperty('--blink', written = rate);
    // The bar: from a little under the green part to a little over it.
    const wideZone = Math.max(g.hi - g.lo, 20), from = Math.max(0, g.lo - wideZone * 0.8), upto = g.hi + wideZone * 0.8, part = (n) => clamp((n - from) / (upto - from), 0, 1) * 100;
    zone.style.left = `${part(g.lo).toFixed(1)}%`; zone.style.width = `${(part(g.hi) - part(g.lo)).toFixed(1)}%`; needle.style.left = `${part(g.v).toFixed(1)}%`;
  }

  // keys: { brake, gas }
  function update(dt, keys) {
    if (landing.grounded) { if (!rolled) landed = air > 3; rolled = true; air = 0; } else { if (rolled) air = 0; rolled = false; air += dt; }
    if (flight.crashed) { now = null; landed = false; air = SETTINGS.after; show(box, false); draw(null); return; }
    if (landing.grounded) { now = null; show(box, false); meant = false; draw(rolling(keys)); return; }
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    now = choose();
    show(box, !!now); if (!now) { meant = false; draw(null); return; }
    seen.copy(now.spot).applyMatrix4(camera.matrixWorldInverse); side.copy(seen); const behind = seen.z > -1, deep = -seen.z; seen.applyMatrix4(camera.projectionMatrix);
    const inside = !behind && Math.abs(seen.x) < 0.95 && Math.abs(seen.y) < 0.92;
    let x = (seen.x + 1) / 2 * innerWidth, y = (1 - seen.y) / 2 * innerHeight, r = 26;
    set(box, 'kind', now.on ? 'full' : now.kind); set(box, 'edge', String(!inside));
    if (inside) {
      r = clamp(now.wide / deep * innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360), 24, innerHeight * (now.kind === 'air' ? 0.3 : 0.12));
      ring.style.cssText = `left:${(-r).toFixed(1)}px;top:${(-r).toFixed(1)}px;width:${(2 * r).toFixed(1)}px;height:${(2 * r).toFixed(1)}px`; label.style.top = `${(now.on || views.inside ? -r - 34 : r + 6).toFixed(0)}px`;
    } else {
      const a = behind ? Math.sign(side.x || 1) * Math.PI / 2 : Math.atan2(side.x, side.y);
      x = innerWidth * (0.5 + 0.3 * Math.sin(a)); y = innerHeight * (0.36 - 0.2 * Math.cos(a)); arrow.style.transform = `rotate(${a.toFixed(2)}rad)`; label.style.top = '24px';
    }
    box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const words = now.on ? refuel.part() : `${now.name} · ${metres(now.far)}${now.state && inside ? ` · ${fleet.TEXT[now.state]}` : ''}`;
    if (words !== labelled) label.textContent = labelled = words;
    set(label, 'state', inside && now.state || '');
    draw(meaning(dt) && !(inside && now.on) ? flying() : null, inside && now.kind === 'air' ? r : 0);
  }
  return { SETTINGS, TEXT, update, speeds, get now() { return now; }, get meant() { return meant; }, get ship() { return now && now.ship; }, get air() { return !!now && now.kind === 'air'; } };
};
