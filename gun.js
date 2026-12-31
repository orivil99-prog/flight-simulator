// The machine gun: hold Q. For close range. Bullets take time to arrive, and walls stop them.
window.createGun = function createGun(plane, parts) {
  'use strict';
  const { crates, drones, reds, explosion, hits, missiles, foes } = parts;           // foes: friends in a dogfight (see duel.js)

  // ---------- All settings ----------
  const SETTINGS = {
    ammo: 500,             // bullets on the plane
    fill: 6,               // seconds to fill an empty gun at the airport
    rate: 18,              // bullets a second
    speed: 850,            // m/s, added to the speed of the plane
    range: 1400,           // metres that a bullet flies
    health: 9,             // hits that bring a drone down
    touch: 6.5,            // this close to the drone counts as a hit, metres
    help: 2.8,             // degrees: aiming this near the right place, the bullets fly to it
    spread: 0.12,          // degrees
    meet: 700,             // the two streams meet this far ahead, metres
    near: 22,              // the best gun: metres around the target that a bullet reaches
    low: 100,              // a warning when this many are left
    from: [1.5, -0.12, -1.5] // the right gun; the left one is opposite (another place in every plane, see hangar.js)
  };
  const RATE = SETTINGS.rate;                                      // of every plane without a gun of its own
  const MOST = 48, DRAWN = 120;                                    // mine, and all that are drawn
  const vector = () => new THREE.Vector3();

  // ---------- Tracers, and the flash at the guns (the cards come from missiles.js) ----------
  const { cards, show, time } = missiles.drawing;
  const light = cards(DRAWN, {
    shape: 'float wide = max(0.16, vFar * 0.0042);',
    color: 'float cover = smoothstep(1.0, 0.45, r); vec3 color = mix(vec3(2.4, 0.42, 0.02), vec3(6.0, 3.0, 0.4), smoothstep(0.8, 0.15, r)); if (vSeed > 0.5) color = mix(fract(vSeed * 3.0) < 0.5 ? vec3(4.6, 0.3, 2.3) : vec3(4.6, 2.3, 0.2), vec3(7.0, 5.5, 6.0), smoothstep(0.7, 0.1, r));'
  }, THREE.OneMinusSrcAlphaFactor);                               // not only light: they must also be seen against bright haze
  show(light.mesh, 1005);
  const flash = cards(2, {
    shape: 'float wide = 0.45 + 0.4 * fract(vSeed);',
    color: 'float cover = pow(1.0 - r, 1.8); vec3 color = mix(vec3(6.0, 2.4, 0.5), vec3(12.0, 9.0, 5.0), smoothstep(0.6, 0.0, r)); if (vSeed > 1.0) color *= vec3(1.0, 0.45, 1.5);'
  }, THREE.OneFactor);
  show(flash.mesh, 1005);

  let flying = [], ammo = SETTINGS.ammo, wait = 0, side = 0, shots = 0, struck = 0, filling = 0, lit = 0;
  const forward = vector(), aim = vector(), place = vector(), now = vector(), step = vector(), spot = vector(), push = vector();
  const cross = document.getElementById('cross');

  function reset() { ammo = SETTINGS.ammo; flying = []; wait = struck = filling = lit = 0; draw(); }

  // Is there a wall between a bullet and the friend it reaches in this frame?
  function wall(from, to) {
    const pieces = Math.ceil(from.distanceTo(to) / 7);
    for (let i = 1; i < pieces; i++) if (hits(spot.lerpVectors(from, to, i / pieces), 0)) return true;
    return false;
  }
  // Where to shoot: straight ahead, or at the meeting point with a drone that is very near the line.
  function direction(speed) {
    let best = 1;                                                  // of the help that this target gets; hunters get more (see threat.js)
    spot.copy(forward).multiplyScalar(SETTINGS.meet).add(plane.position);
    for (const { position, velocity, bend, help = SETTINGS.help } of [...drones.list, ...reds.aims, ...foes.list, ...crates.aims()]) {
      if (position.distanceTo(plane.position) > SETTINGS.range * 0.95) continue;
      let wait = 0;
      for (let i = 0; i < 3; i++) { aim.copy(position).addScaledVector(velocity, wait); if (bend) aim.addScaledVector(bend, wait * wait / 2); wait = aim.distanceTo(place) / speed; }
      const off = THREE.MathUtils.radToDeg(step.subVectors(aim, plane.position).angleTo(forward));
      // The eye aims at the drone itself, so that counts as well.
      const seen = THREE.MathUtils.radToDeg(step.subVectors(position, plane.position).angleTo(forward));
      if (Math.min(off, seen) / help < best) { best = Math.min(off, seen) / help; spot.copy(aim); }
    }
    aim.subVectors(spot, place).normalize();
    const s = THREE.MathUtils.degToRad(SETTINGS.spread);
    return aim.set(aim.x + (Math.random() - 0.5) * 2 * s, aim.y + (Math.random() - 0.5) * 2 * s, aim.z + (Math.random() - 0.5) * 2 * s).normalize();
  }

  // A bullet of a friend: only a picture. His own browser decides what it hits.
  function showBullet(position, way, speed, magic = false) { if (flying.length < DRAWN) flying.push({ position: position.clone(), way: way.clone(), speed, far: 0, show: true, magic, hue: flying.length % 2 }); }

  // The best gun: a bullet bursts next to its target, and those who fly beside it feel it too.
  function splash(drone, b, down) {
    explosion.puff(drone.position, push.copy(drone.velocity), 0.45, 0.7, 1.3); if (shots % 4 === 0) explosion.burst(now, push.copy(drone.velocity), 'rocket');
    for (const one of [...drones.list]) {
      if (one === drone || one.position.distanceTo(drone.position) > SETTINGS.near) continue;
      one.hurt = (one.hurt || 0) + b.power / 2;
      if (one.hurt >= (one.bullets || SETTINGS.health)) { drones.remove(one); down.push(one); explosion.burst(one.position, push.copy(one.velocity), true); }
    }
  }
  // held = the key is down and the plane flies. Returns the drones that fell in this frame.
  function update(dt, held, planeSpeed) {
    const down = [], mine = flying.reduce((sum, b) => sum + (b.show ? 0 : 1), 0);
    let free = MOST - mine;
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    wait = Math.max(wait - dt, held ? -dt : 0);
    while (held && ammo > 0 && wait <= 0 && free-- > 0) {
      side = 1 - side; ammo--; shots++; lit = 0.035;
      const speed = SETTINGS.speed + planeSpeed, { turret } = SETTINGS;                  // turret: the gun turns by itself (see gunship.js)
      if (turret) turret.way(turret.mouth(place), aim);
      else { place.set((side * 2 - 1) * SETTINGS.from[0], SETTINGS.from[1], SETTINGS.from[2]).applyQuaternion(plane.quaternion).add(plane.position); direction(speed); }
      flying.push({ position: place.clone(), way: aim.clone(), speed, far: 0, power: SETTINGS.power || 1, foe: SETTINGS.foe, blast: SETTINGS.blast, reach: SETTINGS.reach, magic: SETTINGS.magic, hue: shots % 2 });
      wait += 1 / SETTINGS.rate;
    }
    struck -= dt; lit -= dt;

    for (const b of flying) {
      const long = b.speed * dt;
      now.copy(b.position).addScaledVector(b.way, long);
      const drone = b.show ? null : drones.near(b.position, now, SETTINGS.touch + (b.blast ? 4 : 0)), foe = b.show || drone ? null : foes.near(b.position, now, SETTINGS.touch);
      if (foe && !wall(b.position, foe.position)) {
        b.gone = true; struck = 0.12; for (let i = 0; i < (b.foe || b.power); i++) foes.struck(foe, false);
        explosion.chip(foe.position, push.copy(foe.velocity), true);
      } else if (drone) {
        b.gone = true; struck = 0.12;
        drone.hurt = (drone.hurt || 0) + b.power; if (b.blast) splash(drone, b, down);
        if (drone.hurt >= (drone.bullets || SETTINGS.health)) {
          drones.remove(drone); down.push(drone);
          explosion.burst(drone.position, push.copy(drone.velocity).addScaledVector(b.way, 12), true); if (b.magic) missiles.drawing.confetti?.(drone.position, drone.velocity);
        } else explosion.chip(drone.position, push.copy(drone.velocity), true);
      } else if (!b.show && crates.bullet(b.position, now, b.power)) { b.gone = true; struck = 0.12; // a crate or its parachute (see supply.js)
      } else {
        const pieces = Math.ceil(long / 7);
        step.subVectors(now, b.position).divideScalar(pieces); spot.copy(b.position);
        for (let i = 0; i < pieces && !b.gone; i++) {
          spot.add(step);
          if (spot.y < 0.2 || hits(spot, 0)) b.gone = true;
        }
        const red = b.show ? null : reds.bullet(b.position, spot, b.power);                       // a boat or a person on the way (see reds.js)
        if (red) { b.gone = true; struck = 0.12; explosion.chip(red.place, push.set(0, 3, 0), !!red.boat); }
        else if (b.gone) {
          if (!b.show && spot.y < 0.2 && reds.ground(spot, b.blast ? Math.max(8, b.reach || 0) : b.reach || (b.power > 2 ? 5.5 : undefined))) struck = 0.12;
          spot.sub(step); spot.y = Math.max(spot.y, 0.4); explosion.chip(spot, push.set(0, 5, 0), false);
        }
      }
      b.position.copy(now);
      if ((b.far += long) > SETTINGS.range) b.gone = true;
    }
    flying = flying.filter((b) => !b.gone);
    draw();
    return down;
  }

  function draw() {
    for (let i = 0; i < DRAWN; i++) {
      const b = flying[i];
      if (b) {
        b.position.toArray(light.data.center.array, i * 3);
        spot.copy(b.way).multiplyScalar(16).toArray(light.data.along.array, i * 3);
      }
      light.data.info.array.set([b ? time.value : -1e6, b && b.magic ? 1 + b.hue * 0.25 : 0], i * 2);
    }
    for (let i = 0; i < 2; i++) {
      if (SETTINGS.turret) SETTINGS.turret.mouth(place); else place.set((i * 2 - 1) * SETTINGS.from[0], SETTINGS.from[1], SETTINGS.from[2]).applyQuaternion(plane.quaternion).add(plane.position);
      place.toArray(flash.data.center.array, i * 3);
      spot.copy(forward).multiplyScalar(0.8).toArray(flash.data.along.array, i * 3);
      flash.data.info.array.set([lit > 0 && i === side ? time.value : -1e6, Math.random() + (SETTINGS.magic ? 1.001 : 0)], i * 2);
    }
    light.touch(); flash.touch();
    cross.classList.toggle('hit', struck > 0);
  }

  // Standing at the airport. True while there is something to fill.
  function rearm(dt) {
    if (ammo >= SETTINGS.ammo) { filling = 0; return false; }
    filling += dt * SETTINGS.ammo / SETTINGS.fill;
    const whole = Math.floor(filling);
    ammo = Math.min(SETTINGS.ammo, ammo + whole); filling -= whole;
    return true;
  }

  return { SETTINGS, RATE, reset, show: showBullet, update, rearm, get ammo() { return ammo; }, set ammo(n) { ammo = n; }, get shots() { return shots; }, get flying() { return flying; } };
};
