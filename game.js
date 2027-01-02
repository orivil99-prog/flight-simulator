// Basic flight simulator.
// Units are metres and seconds. North is -Z, east is +X, up is +Y.
// The coast runs along x = 0: sea to the west, land to the east.
(() => {
  'use strict';

  // ---------- Renderer, scene, light ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder
    || (a.object.userData.distance || 0) - (b.object.userData.distance || 0) || a.id - b.id);
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(60, 1, 2, 100000);

  const atmosphere = createAtmosphere(renderer, scene);         // sky, sun, haze, shadows
  const clouds = createClouds(renderer, atmosphere);            // volumetric clouds and their shadows
  scene.add(clouds.overlay);
  const materials = createMaterials(renderer, atmosphere);      // what every surface is made of

  // ---------- Tel Aviv (see city.js) ----------
  const city = createCity(scene, materials);

  const airport = createAirport(scene, materials, city);         // runway in the north (see airport.js)

  const water = createWater(renderer, scene, atmosphere, materials, city); // sea, marina, river

  const land = joinLands({ beirut: createLand({ scene, materials, city, water, clouds }), desert: () => createDesert({ scene, materials, city, water, clouds }) });   // the two enemy lands (see land.js, desert.js)
  const fleet = createFleet({ scene, materials, city });          // friendly ships to land on (see fleet.js)

  // ---------- Plane (see plane.js; the nose points to -Z) ----------
  const jet = createPlane(materials), jetGear = createGear(jet, LANDING.gear);   // wheels (see gear.js)
  const plane = new THREE.Group();                              // holds the plane I fly now (see hangar.js)
  plane.add(jet); plane.userData = jet.userData;
  plane.traverse((part) => { part.receiveShadow = true; });
  clouds.wrapPlane(plane);
  scene.add(plane);

  // ---------- Enemy drones (see drones.js) ----------
  const drones = createDrones(scene, materials, plane.userData.workshop);

  // ---------- Boats and people from the sea (see reds.js, redsview.js) ----------
  let beach = null;                                               // the battle on the beach (see beach.js)
  let ops = null;                                                 // the commandos (see ops.js)
  let chances = null;                                             // targets that come and go there (see chances.js)
  let enemy = null;                                               // the attack on the enemy land (see enemy.js, which is made later)
  let count = null;                                               // who played, for the owner (see count.js)
  const reds = createReds({ city, fewer: () => !!enemy && enemy.fewer });

  // ---------- Controls ----------
  // event.code is the physical key, so this also works with a Hebrew layout.
  const keyboard = createKeyboard();                               // the arrows and W, A, S, D can change places (see keyboard.js)
  const keys = new Set();
  const USED_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyB', 'KeyT', 'KeyF', 'KeyE', 'KeyG', 'KeyV', 'KeyQ', 'KeyM', 'KeyK', 'KeyP', 'KeyX', 'KeyC', 'KeyZ', 'KeyJ', 'KeyH', 'KeyU', 'KeyY', 'Escape', 'Space'];
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (room && room.open) { room.key(event); return; }            // the window of the friends (see room.js)
    if (pause.open) { pause.key(event); return; }                  // stopped with Escape (see pause.js)
    if (enemy.busy) { if (['Space', 'Enter', 'Escape'].includes(event.code)) { event.preventDefault(); enemy.skip(); } return; }   // on the way
    if (shop.open) { shop.key(event); return; }                    // the game stands still (see shop.js)
    if (!USED_KEYS.includes(event.code)) return;
    event.preventDefault();
    keys.add(keyboard.key(event.code));
    if (event.code === 'KeyR' && !(event.repeat && match() && match().on)) newFlight();
    if (event.repeat) return;                                      // holding a key counts once
    if (event.code === 'Escape') { keys.clear(); pause.toggle(true); return; }
    if (event.code === 'KeyK') { keys.clear(); landing.say(keyboard.toggle() ? tr`מקלדת לרואי פועלת: האותיות והחצים התחלפו` : tr`מקלדת לרואי כבויה: המקשים חזרו לרגיל`, 4); }
    if (event.code === 'KeyP' && room) { event.preventDefault(); keys.clear(); room.toggle(true); return; }
    if (event.code === 'KeyM') landing.say(sound.toggle() ? tr`הסאונד כבוי` : tr`הסאונד פועל`, 1.5);
    if (event.code === 'KeyH') refuel.call();                      // the refuelling plane, in the enemy land (see refuel.js)
    if (event.code === 'KeyU') { if (enemy.on) ops.press(); else beach.press(); }   // the commandos, in the enemy land and at home (see ops.js, beach.js)
    if (event.code === 'KeyY') night.press();                      // the night glasses (see night.js)
    if (event.code === 'KeyJ') arsenal.jam();                      // jamming (see arsenal.js)
    if (event.code === 'KeyZ') arsenal.choose();                   // the special weapon
    const unarmed = !hangar.spec.stock;
    if (unarmed && (event.code === 'KeyQ' || event.code === 'KeyF')) { // the firefighting plane drops water with F (see tanker.js)
      if (flight.crashed) return;
      if (fly.tank && event.code === 'KeyF') tanker.press(); else landing.say(fly.tank ? tanker.TEXT.noGun : hangar.TEXT.unarmed);
      return;
    }
    if (event.code === 'KeyQ' && !flight.crashed) {
      if (landing.grounded) landing.say(landing.TEXT.noFire);
      else if (!aim.on) aim.toggle();                              // without the crosshair it is hard to aim
      if (!gun.ammo) { sound.play('click'); landing.say(landing.TEXT.bulletsEmpty, 4); }
    }
    if (event.code === 'KeyB') speed.toggleBlur();
    if (event.code === 'KeyV') landing.say(views.next(), 1.5);
    if (event.code === 'KeyE') { keys.clear(); shop.toggle(true); }
    if (event.code === 'KeyT') aim.toggle();
    if (event.code === 'KeyX' && !fly.heli && !flight.crashed) { if (gunship.flaring()) gunship.flare(); else landing.say(tr`X משחרר נורים נגד טילים. קונים אותם בחנות (E)`, 3); }
    if (event.code === 'KeyC') gunship.press();                    // rockets (see gunship.js)
    if (event.code === 'KeyG' && !flight.crashed) landing.toggleGear();
    if (event.code === 'KeyF' && !flight.crashed) {
      if (landing.grounded) landing.say(landing.TEXT.noFire);
      else if (arsenal.on) { if (arsenal.fire()) aim.fired(); }
      else {
        const target = aim.locked, others = target ? [...aim.more] : [], shot = missiles.fire(target, flight.speed);
        sound.play(!shot ? 'click' : hangar.spec.magic ? 'star' : 'missile');
        const tell = (one) => { if (match() && match().on) match().launched(one && one.id ? one : null); };
        if (shot) { tell(target); hangar.fired(); threat.expose(); }
        if (shot) others.forEach((one, i) => { if (missiles.fire(one, flight.speed, i + 1)) tell(one); });      // up to four at once (the heavy fighter)
        if (shot && target) aim.fired();                         // on to the next drone
        if (!missiles.stock) landing.say(landing.TEXT.stockEmpty, 4); else if (shot && missiles.stock === 2) landing.say(landing.TEXT.stockLow);
      }
    }
  });
  addEventListener('keyup', (event) => keys.delete(keyboard.key(event.code)));
  addEventListener('blur', () => keys.clear());
  const axis = (positive, negative) => (keys.has(positive) ? 1 : 0) - (keys.has(negative) ? 1 : 0);

  // ---------- Flight ----------
  const NORMAL_SPEED = 900 / 3.6;  // 900 km/h in m/s: at this speed the blur and the shake are full
  // max, stall (m/s; slower than that the plane sinks), pitch, roll, yaw (radians per second), turn, push, wide: of the plane I fly now
  const fly = {};
  const UP = new THREE.Vector3(0, 1, 0);

  const flight = { throttle: 0.4, speed: 0, pitch: 0, roll: 0, yaw: 0, turbo: 0, crashed: false };
  const cameraRotation = new THREE.Quaternion();
  const halfway = new THREE.Vector3(), planeBefore = new THREE.Vector3(), crashView = new THREE.Quaternion();
  const forward = new THREE.Vector3(), right = new THREE.Vector3();
  const turn = new THREE.Quaternion(), euler = new THREE.Euler();
  const messageElement = document.getElementById('message');

  // The game with friends that was chosen in the room, or null.
  const match = () => (net ? (room.game === 'duel' ? duel : guard) : null);

  // A new flight starts on the runway. inAir: over the sea, for tests.
  function restart(inAir = false) {
    if (count) count.again();
    plane.position.set(-500, 300, 2200);
    plane.rotation.set(0, -0.35, 0);
    const battle = !!match() && match().on;                        // with friends everybody starts in the air (see duel.js, guard.js)
    if (battle) { match().put(); inAir = !match().attack; }        // the attack on the enemy land starts on a ship
    landing.reset();
    if (!inAir && enemy && enemy.on) enemy.deck(); else if (!inAir) { plane.position.set(airport.x, 0, airport.north + LANDING.start.from + (room && room.flying ? room.place * mates.SETTINGS.apart : 0)); landing.park(LANDING.start.toward); }
    const power = battle ? 0.7 : 0.4;
    Object.assign(flight, { throttle: inAir ? power : 0, speed: inAir ? power * fly.max : 0, pitch: 0, roll: 0, yaw: 0, turbo: 0, crashed: false });
    plane.visible = true;
    planeBefore.copy(plane.position);
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    if (inAir) drones.reset(plane.position); else drones.reset(plane.position, 1, 4600); // they cross in front of me after take-off
    if (room && room.flying) drones.list.length = 0;                // with friends there are only friends
    if (mates) mates.reset();
    radar.reset();
    aim.reset();
    missiles.reset();
    money.reset();
    turbo.reset();
    gun.reset();
    hangar.reset();
    if (fly.heli) copter.reset();
    gunship.reset();
    arsenal.reset();
    threat.reset();
    skyline.reset();
    refuel.reset();
    tanker.reset();                                               // the fires stay
    if (!battle) reds.restart();                                               // the attack goes on too
    sound.reset();
    views.reset();
    explosion.clear();
    cameraRotation.copy(plane.quaternion);
    messageElement.textContent = '';
    clouds.restart();
    speed.reset(flight.speed);
    speed.forget();
  }

  // A drone fell. In the defence it belongs to the whole team (see guard.js).
  const shotDown = (drone) => { missions.kill(); if (threat.shot(drone)) return; if (guard && guard.on) guard.shot(drone); else money.earn('drone'); };
  // The key R and the button: in a dogfight it is not free.
  const newFlight = () => { if (match() && match().on) match().again(); else restart(); };

  const kmhNow = () => flight.speed * 3.6;
  function updateFlight(dt) {
    if (!fly.heli) flight.throttle = THREE.MathUtils.clamp(flight.throttle + axis('KeyW', 'KeyS') * 0.35 * dt, 0, 1);
    const boosted = turbo.update(dt, keys.has('Space'), landing.fuel > 0 && !landing.grounded);     // see turbo.js
    flight.turbo = turbo.strength;
    landing.burn(dt, boosted);
    if (fly.heli) { flyHelicopter(dt, boosted); return; }
    if (landing.grounded) { rollOnGround(dt); return; }
    flight.speed = landing.airSpeed(dt, boosted);                  // the engine, the open gear, or gliding (see landing.js)

    // Smooth the keys so the plane eases into and out of each movement.
    flight.pitch = THREE.MathUtils.damp(flight.pitch, axis('ArrowDown', 'ArrowUp') * fly.pitch, 5, dt);
    flight.roll = THREE.MathUtils.damp(flight.roll, axis('ArrowLeft', 'ArrowRight') * fly.roll, 5, dt);
    flight.yaw = THREE.MathUtils.damp(flight.yaw, axis('KeyA', 'KeyD') * fly.yaw, 5, dt);
    turn.setFromEuler(euler.set(flight.pitch * dt, flight.yaw * dt, flight.roll * dt));
    plane.quaternion.multiply(turn);
    // Close to a ship with open wheels: a little help to the middle of the deck, when no key turns the plane.
    if (landing.gear === 1 && !turbo.active && kmhNow() < LANDING.landing.fastest) fleet.line_up(dt, plane, !axis('ArrowLeft', 'ArrowRight') && !axis('KeyA', 'KeyD'));

    // A banked plane turns towards its lower wing.
    right.set(1, 0, 0).applyQuaternion(plane.quaternion);
    plane.quaternion.premultiply(turn.setFromAxisAngle(UP, right.y * fly.turn * dt)).normalize();

    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    planeBefore.copy(plane.position);
    plane.position.addScaledVector(forward, flight.speed * dt);
    plane.position.y -= Math.max(0, fly.stall - flight.speed) * 0.7 * dt;

    // At turbo speed one frame is a long way: also look half-way, so no wall is skipped.
    const looks = Math.max(2, Math.ceil(flight.speed * dt / 10));
    for (let i = 1; i < looks; i++) {
      halfway.copy(plane.position).addScaledVector(forward, -flight.speed * dt * (1 - i / looks));
      if (city.hits(halfway, fly.wide)) { plane.position.copy(halfway); break; }
    }
    landing.cushion(planeBefore, dt);
    tanker.cushion(planeBefore, dt);
    if (city.hits(plane.position, fly.wide) || fleet.inside(plane.position)) crash(false, fleet.beside(plane.position) ? fleet.TEXT.hit : '');
    else if (plane.position.y < landing.floor()) {
      const wrong = (landing.level ? null : tanker.touch(planeBefore, dt)) ?? landing.touch(planeBefore, dt);   // the firefighting plane can glide on the sea
      if (wrong) crash(false, wrong);
    }
  }
  // The helicopter flies in another way (see heli.js). The keys stay the same.
  function flyHelicopter(dt, boosted) {
    const wrong = copter.update(dt, { up: axis('KeyW', 'KeyS'), front: axis('ArrowUp', 'ArrowDown'), side: axis('ArrowRight', 'ArrowLeft'), turn: axis('KeyA', 'KeyD'), trick: keys.has('KeyX') }, boosted);
    if (wrong) crash(false, wrong === ' ' && fleet.beside(plane.position) ? fleet.TEXT.hit : wrong);
  }
  function rollOnGround(dt) {
    planeBefore.copy(plane.position);
    const wrong = landing.roll(dt, { brake: keys.has('KeyS'), steer: axis('KeyA', 'KeyD'), lift: keys.has('ArrowDown'), gas: keys.has('KeyW') });
    forward.set(0, 0, -1).applyQuaternion(plane.quaternion);
    if (wrong || city.hits(plane.position, landing.level ? 2 : 3)) crash(false, wrong || (landing.level ? fleet.TEXT.hit : ''));
  }
  function crash(withDrone, why = '') {
    plane.position.y = Math.max(plane.position.y, 1.5);
    flight.crashed = true;
    money.reset();                                                // an unfinished stunt pays nothing
    flight.turbo = 0;
    plane.visible = false;
    explosion.start(plane.position, forward, flight.speed, withDrone);      // see explosion.js
    crashView.setFromEuler(euler.set(-0.24, Math.atan2(-forward.x, -forward.z), 0, 'YXZ'));
    euler.order = 'XYZ';
    messageElement.textContent = tr`${withDrone ? tr`התנגשת בכטב"ם` : why.trim() || tr`התרסקת`}. R מתחיל טיסה חדשה`;
    if (match() && match().on) match().fell(why.trim());
  }

  // ---------- Camera behind the plane ----------
  const speed = createSpeed(renderer, scene, camera, { sun: atmosphere.sun, plane, maxSpeed: NORMAL_SPEED, hits: city.hits });
  const views = createViews(renderer, camera, plane, atmosphere.uniforms.sunDirection.value, speed.SETTINGS.camera, atmosphere.uniforms.daylight, { glasses: () => speed.uniforms.glass.value }); // behind, cockpit, wide (see views.js)
  const turbo = createTurbo(plane, plane.userData.tail, speed.hideBehindWorld);
  const sound = createSound(camera);                              // all made in code (see sound.js)
  const radar = createRadar(airport);                                     // bottom right (see radar.js)
  const explosion = createExplosion(scene, atmosphere, speed, city.hits, sound.heard);
  const aim = createAim(camera, plane, city.hits);                 // crosshair and lock (see aim.js)
  // Friends as targets, only in a dogfight (see duel.js).
  const foes = { get list() { return duel ? duel.foes.list : []; }, near: (...way) => (duel ? duel.foes.near(...way) : null), touched: (...way) => (duel ? duel.foes.touched(...way) : null), struck: (...hit) => duel.foes.struck(...hit), get turn() { return duel ? duel.foes.turn : 1; } };
  // The crates under parachutes, for the weapons (see supply.js, which is made later).
  const crates = { aims: () => supply.aims(), bullet: (...way) => supply.bullet(...way), missile: (...way) => supply.missile(...way), blow: (...where) => supply.blow(...where) };
  const missiles = createMissiles(scene, plane, { crates, drones, reds, foes, explosion, speed, solidAt: city.solidAt, burn: (place, solid) => { if (!solid.iron && (!room || !room.flying)) fires.hit(place, solid); } });
  const gun = createGun(plane, { crates, drones, reds, foes, explosion, hits: city.hits, missiles }); // hold Q (see gun.js)
  const money = createMoney(plane);                               // prizes for hits and stunts (see money.js)
  const gear = { pose: (...pose) => hangar.gear.pose(...pose) };   // the wheels of the plane I fly now
  const landing = createLanding({ field: (x, z) => (ops && ops.padUnder(x, z)) || (beach && beach.padUnder(x, z)), hint: () => refuel.hint, fleet, sound: () => sound, plane, flight, airport, turbo, missiles, gun, explosion, gear, speed, scene, sun: atmosphere.uniforms.sunDirection.value, fly, keyboard, SETTINGS: LANDING, water: { rearm: (dt) => tanker.rearm(dt), get amount() { return tanker.amount; } } }); // fuel and landing (see landing.js)
  const dress = (model) => { model.traverse((part) => { part.receiveShadow = true; }); clouds.wrapPlane(model); speed.wrap(model); };
  const copter = createHelicopter({ plane, flight, forward, before: planeBefore, landing, turbo, explosion, city, airport, settings: () => fly.heli, flare: () => gunship.flare(), flares: () => gunship.flaring() > 0 });
  const fires = createFires({ scene, city, missiles, explosion, speed, money, landing, clouds });        // burning buildings (see fires.js)
  const tanker = createTanker({ plane, flight, landing, missiles, explosion, fires, sound, city, camera, settings: () => fly.tank }); // water (see tanker.js)
  const redsView = createRedsView({ others: () => drones.list.filter((drone) => (guard && guard.on) || drone.hunter), scene, materials, city, water, reds, explosion, sound, money, landing, sun: atmosphere.uniforms.sunDirection.value });
  const world = { clear() { fires.clear(); reds.clear(); redsView.clear(); armada.clear(); missions.clear(); bosses.clear(); bosses.load(); beach.reset(); } };                            // a full start over
  const hangar = createHangar({ plane, jet: { group: jet, gear: jetGear }, dress, flight, landing, missiles, gun, turbo, views, sound, money, explosion, fly, LANDING, airport, copter, tanker, fires: world, arsenal: () => arsenal, turret: () => gunship.turret, newJet: () => createPlane(materials) }); // all the planes (see hangar.js)
  const threat = createThreat({ ops: () => ops, enemy: () => enemy, armada: () => armada, gunship: () => gunship, arsenal: () => arsenal, fleet, aim: () => aim, plane, flight, fly, landing, airport, city, drones, reds, missiles, explosion, sound, money, hangar, speed, camera, crash, room: () => room, mates: () => mates, guard: () => guard }); // the enemies shoot back (see threat.js)
  const armada = createArmada({ thirsty: () => !!enemy && enemy.thirsty, scene, materials, city, reds, threat: () => threat, explosion, sound, money, landing, plane }); reds.sides.push(armada); // their destroyer and their tanker (see armada.js)
  const skyline = createSkyline({ scene, city, plane, money, landing, sound });    // the tall towers (see towers.js)
  const refuel = createRefuel({ scene, materials, clouds, speed, hangar, plane, flight, fly, before: planeBefore, landing, copter, views, camera, sound, turbo, crash, guide: () => guide, away: () => !!enemy && enemy.on, room: () => room, mates: () => mates }); // fuel in the air (see refuel.js)
  const guide = createGuide({ plane, flight, fly, landing, fleet, airport, refuel, camera, hangar, keyboard, copter, views, LANDING }); // the target and the speed for landing (see guide.js)
  const gunship = createGunship({ threat: () => threat, plane, flight, landing, missiles, gun, aim, drones, reds, foes, explosion, sound, camera, hangar, duel: () => duel, mates: () => (room && room.flying ? mates : null) }); // the attack helicopter (see gunship.js)
  const supply = createSupply({ arsenal: () => arsenal, scene, materials, city, water, fleet, airport, plane, flight, fly, hangar, landing, missiles, gun, gunship, tanker, turbo, threat, reds, drones, explosion, sound, money, crash, shotDown, room: () => room, mates: () => mates, duel: () => duel }); // crates under parachutes (see supply.js)
  const kit = createFoeKit({ scene, materials, city, explosion });                  // tools for the missions and the bosses (see foekit.js)
  const missions = createMissions({ mates: () => mates, beach: () => beach, night: () => night, kit, scene, reds, threat, explosion, sound, money, landing, plane, flight, fly, hangar, refuel, fleet, supply, skyline, drones, forward, room: () => room }); reds.sides.push(missions); // (see missions.js)
  const bosses = createBosses({ kit, scene, reds, threat, missions, armada, drones, missiles, explosion, sound, money, landing, plane, flight, fly, hangar, city, speed, away: () => enemy.on, done: () => enemy.crown(), room: () => room, mates: () => mates, guard: () => guard }); reds.sides.push(bosses); // (see bosses.js)
  enemy = createEnemy({ ops: () => ops, chances: () => chances, refuel, land, kit, scene, bosses, threat, reds, drones, missions, armada, fires, supply, missiles, explosion, sound, money, landing, plane, flight, fly, hangar, fleet, airport, skyline, room: () => room, guard: () => guard, restart }); reds.sides.push(enemy);
  chances = createChances({ ops: () => ops, land, kit, scene, explosion, sound, money, landing, plane, flight, threat, enemy, bosses, room: () => room, guard: () => guard }); reds.sides.push(chances); // convoys and boats there (see chances.js)
  ops = createOps({ gunship, land, kit, scene, explosion, sound, money, landing, plane, flight, fly, threat, enemy, hangar, fleet, room: () => room, guard: () => guard, mates: () => mates, net: () => net }); reds.sides.push(ops);
  beach = createBeach({ ops, reds, kit, scene, explosion, sound, money, landing, plane, flight, fly, hangar, fleet, enemy, bosses, room: () => room, guard: () => guard, net: () => net, mates: () => mates });
  const night = createNight({ atmosphere, renderer, scene, camera, speed, plane, flight, hangar, landing, sound, room: () => room, lead: () => !room || !room.flying || room.host === room.id,
    targets: () => [...drones.list, ...reds.targets, ...foes.list] });   // the hour, and the night glasses (see night.js)
  const shop = createShop({ night, ops, missiles, turbo, radar, money, hangar, landing, restart, gun, gunship, threat, arsenal: () => arsenal });     // upgrades (see shop.js)
  // ---------- Flying with friends (see net.js, room.js, mates.js, duel.js, guard.js) ----------
  // Only on a page that has the window for it. Without a room nothing here changes the game.
  function together(on, news) {
    shop.toggle(false); pause.toggle(false); keys.clear(); if (on && enemy.on) enemy.go(false, true);
    document.body.classList.toggle('together', on);
    world.clear(); mates.clear(); threat.clear(); supply.clear();
    if (on) night.begin(); if (on) match().begin(news.r, news.l, news.z); else { duel.stop(); guard.stop(); }
    restart();
    if (on) match().hello();
  }
  const net = document.getElementById('friends') && createNet();
  const room = net && createRoom({ locked: (game) => (game === 'attack' && !enemy.can('beirut') ? enemy.TEXT.later : game === 'desert' && !enemy.can('desert') ? enemy.TEXT.desert.later : ''), net, plane: () => hangar.id, battle: () => match(), fly: (news) => together(true, news), leave: () => together(false), heard: (...news) => { if (room.flying) mates.hear(...news); match().heard(...news); }, gone: (id) => mates.remove(id), prepare: (types) => mates.prepare(types), status: (id) => mates.status(id), tell: (...words) => landing.say(...words) });
  const voice = net && createVoice({ net, room, sound });            // talking with the friends: N and L (see voice.js)
  const mates = net && createMates({ scene, materials, camera, hangar, explosion, room, net, duel: () => match(), plane, flight, turbo, landing, city, dress, speed, gunship, threat, refuel, supply });
  const duel = net && createDuel({ night, arsenal: () => arsenal, net, room, mates, plane, flight, hangar, gun, missiles, explosion, sound, landing, airport, money, speed, crash, restart, gunship });
  const raid = net && createRaid({ drones, city, reds, explosion, landing, money });   // drones in the waves (see raid.js)
  const guard = net && createGuard({ beach, night, enemy, chances, ops, arsenal: () => arsenal, armada, bosses: () => bosses, missions, raid, net, room, mates, plane, flight, hangar, gun, missiles, sound, landing, money, reds, tracers: (dt) => duel.tracers(dt), settle: () => redsView.settle(), crash, restart }); // together against the reds
  if (net) { ops.listen(); beach.listen(); }
  const arsenal = createArsenal({ scene, city, plane, flight, landing, hangar, missiles, gunship, aim, drones, reds, threat, explosion, speed, sound, camera, radar, money, net, room, mates, duel, guard, tell: (one) => { if (match() && match().on) match().launched(one && one.id ? one : null); } }); // special weapons and jamming (see arsenal.js)
  const pause = createPause({ night, guard, enemy, bosses, threat, sound, restart: newFlight, keyboard, room });                  // Escape (see pause.js)
  // Who played, for the owner only (see count.js). Only on the page that has it.
  const MODES = { attack: 'attack', desert: 'raid' };
  const counted = () => { const on = !!match() && match().on; return { air: !landing.grounded && !flight.crashed && !enemy.busy, crashed: flight.crashed, team: on, mode: on ? MODES[room.game] || room.game : !enemy.on ? 'city' : enemy.country, wave: enemy.on || (on && room.game !== 'guard') ? 0 : reds.state.wave, money: money.amount }; };
  count = window.createCount ? createCount(counted) : null;
  const calm = {};
  function updateCamera(dt) {
    cameraRotation.slerp(flight.crashed ? crashView : fly.heli ? copter.view : plane.quaternion, 1 - Math.exp((fly.heli ? -6 : -4) * dt));
    views.update(dt, flight, { fuel: landing.fuel, charge: turbo.charge, boosting: turbo.strength, gear: landing.gearState(), axisPitch: axis('ArrowDown', 'ArrowUp'), axisRoll: axis('ArrowLeft', 'ArrowRight') });
    // A helicopter uses much power also when it stands still: the camera must not think that it speeds up.
    speed.placeCamera(dt, cameraRotation, fly.heli ? Object.assign(calm, flight, { throttle: 0 }) : flight, views.look, views.SETTINGS.eye, views.SETTINGS.arc); // distance, width of the view, shake (see speed.js)
  }

  // ---------- Screen text ----------
  const hudElement = document.getElementById('hud');
  const [speedText, heightText, throttleText, gearText, gunText, fpsText] = [tr`מהירות`, tr`גובה`, tr`מנוע`, tr`גלגלים`, tr`מקלע`, 'FPS'].map((name) => {
    const label = document.createElement('span'), value = document.createElement('b');
    label.textContent = name; hudElement.append(label, value);
    return value;
  });
  let fps = 0, frames = 0, fpsStart = performance.now();
  function updateHud(now) {
    frames++;
    if (now - fpsStart < 250) return;
    fps = frames * 1000 / (now - fpsStart);
    frames = 0;
    fpsStart = now;
    speedText.textContent = tr`${Math.round(flight.crashed ? 0 : flight.speed * 3.6)} קמ"ש`;
    heightText.textContent = tr`${Math.round(plane.position.y)} מ'`;
    throttleText.textContent = `${Math.round(flight.throttle * 100)}%`;
    gearText.textContent = landing.TEXT.gear[fly.heli && !fly.heli.wheels ? 'skids' : LANDING.gear.fixed ? 'fixed' : landing.gearState()];
    gunText.textContent = !gun.SETTINGS.ammo ? tr`אין` : gun.ammo ? tr`${gun.ammo} כדורים` : tr`ריק`;
    fpsText.textContent = Math.round(fps);
  }

  // ---------- Keeping 60 FPS ----------
  // If the graphics card cannot keep up, draw slightly fewer pixels (never below 55 %).
  // Sometimes the browser or the screen itself is limited (50 a second, for example). Then fewer
  // pixels do not help: after two tries the picture gets its sharpness back.
  let sharpness = 1, slowTime = 0, watched = 0, tries = 0, sharpBefore = 1, timeBefore = 0, waitUntil = 0;
  function watchSpeed(milliseconds) {
    if (document.hidden || milliseconds > 100) { slowTime = watched = 0; return; } // paused, not slow
    slowTime += milliseconds;
    if (++watched < 90) return;
    const time = slowTime / watched, now = performance.now();
    if (tries >= 2) {
      if (time > timeBefore * 0.93) { sharpness = sharpBefore; waitUntil = now + 60000; resize(); }
      tries = 0;
    } else if (time > 18.5 && sharpness > 0.55 && now > waitUntil) {
      if (!tries) { sharpBefore = sharpness; timeBefore = time; }
      tries++;
      sharpness = Math.max(0.55, sharpness - 0.1);
      resize();
    } else tries = 0;
    slowTime = watched = 0;
  }

  // ---------- Main loop ----------
  let resized = false, clock = 0;
  function resize() {
    resized = true;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * sharpness);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  hangar.start(shop);                                             // the plane I flew last time
  bosses.load(); restart();

  let last = performance.now();
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    const still = shop.open || pause.open || !!room && room.open, friends = !!room && room.flying;
    sound.hold(still);
    if (still) { // nothing moves and no time passes; a new window size needs a new picture
      if (resized) { speed.render(0); views.draw(); night.draw(); }
      resized = false; last = fpsStart = now; frames = slowTime = watched = 0;
      return;
    }
    resized = false;
    clock += (now - last) / 1000;
    watchSpeed(now - last);
    const dt = Math.min((now - last) / 1000, 0.05); // no big jump after a pause
    last = now;
    if (enemy.busy) enemy.voyage(dt); else if (!flight.crashed) updateFlight(dt);
    refuel.update(dt, { steer: Math.abs(axis('ArrowLeft', 'ArrowRight')) + Math.abs(axis('KeyA', 'KeyD')) + (keys.has('ArrowDown') ? 1 : 0) + (!fly.heli && keys.has('ArrowUp') ? 1 : 0) + (fly.heli && axis('KeyW', 'KeyS') ? 1 : 0) + (keys.has('KeyX') && fly.heli ? 1 : 0), brake: !fly.heli && keys.has('KeyS') });
    landing.update(dt);
    if (friends) drones.tick(dt); else drones.update(dt, plane.position);
    const rammed = !flight.crashed && drones.touched(planeBefore, plane.position, drones.SETTINGS.touch + (fly.wide - 2) * 2);
    if (rammed) { if (rammed.hunter) threat.shot(rammed, false); else if (friends) shotDown(rammed); crash(true, tr`התנגשת בכטב"ם`); }
    if (!friends) { reds.update(dt); if (!bosses.on && !enemy.on) armada.update(dt); missions.update(dt); bosses.update(dt); enemy.update(dt); chances.update(dt); ops.update(dt); } else { mates.report(dt); mates.update(dt); }
    if (enemy.on && !enemy.busy) ops.pilot(dt); beach.update(dt); land.gentle = !!fly.heli;
    kit.booms(dt);
    const boat = !flight.crashed && (plane.position.y < 60 || armada.fuelHere || missions.targets.length || bosses.on || enemy.on) && reds.hits(planeBefore, plane.position);
    if (boat && (boat.boat.side !== bosses || bosses.touched(boat.boat))) crash(false, boat.boat.side === bosses ? bosses.TEXT.crash : boat.boat.side === enemy ? enemy.TEXT.crash : boat.boat.side ? tr`התנגשת במטרה של האויב` : boat.boat.base ? boat.boat.kind === 'fuel' ? tr`התנגשת במטוס התדלוק של האויב` : tr`התנגשת במשחתת האויב` : boat.boat.kind === 'ship' ? tr`התנגשת באונייה` : tr`התנגשת בסירה`);
    threat.update(dt);
    if (friends && landing.parked) fleet.apart(dt, plane.position, mates.list.filter((mate) => mate.news && mate.news.ground), room.id);
    supply.update(dt);
    gunship.update(dt);
    arsenal.update(dt);
    for (const drone of missiles.update(dt)) shotDown(drone);
    const bullets = gun.ammo;
    for (const drone of gun.update(dt, keys.has('KeyQ') && !flight.crashed && !landing.grounded, flight.speed)) shotDown(drone);
    if (gun.ammo < bullets) threat.expose();
    const { low } = gun.SETTINGS;
    if (bullets && !gun.ammo) landing.say(landing.TEXT.bulletsEmpty, 4); else if (bullets > low && gun.ammo <= low) landing.say(landing.TEXT.bulletsLow(gun.ammo));
    if (friends) match().update(dt);
    tanker.update(dt, keys.has('KeyF'));
    if (!enemy.on) fires.update(dt, camera);
    money.update(dt, !flight.crashed);
    hangar.update(dt);
    updateCamera(dt);
    night.update(dt);
    redsView.update(dt, camera, renderer.domElement.height, clock);
    camera.updateMatrixWorld();
    redsView.mark(camera, flight.crashed);
    if (!enemy.on) skyline.update(dt, clock, camera, !flight.crashed && !landing.grounded, flight.speed, forward);
    armada.draw(dt, clock); armada.mark(camera, flight.crashed); missions.mark(camera, flight.crashed); bosses.draw(dt); bosses.mark(camera, flight.crashed); bosses.paint(); enemy.draw(dt); enemy.mark(camera, flight.crashed || ops.focus); chances.mark(camera, flight.crashed); beach.draw(dt); beach.mark(camera, flight.crashed); ops.draw(dt); ops.mark(camera, flight.crashed);
    if (friends) mates.mark();
    guide.update(dt, { brake: keys.has('KeyS'), gas: keys.has('KeyW') });
    refuel.draw(dt, clock);
    fleet.update(dt, clock, camera, renderer.domElement.height, plane.position, threat, drones, explosion, sound);
    fleet.mark(camera, flight.crashed || landing.grounded, guide.ship);
    supply.mark(camera, flight.crashed);
    gunship.mark();
    arsenal.mark();
    threat.mark();
    const corner = !landing.grounded || flight.speed > 3 || !!(room && room.flying); if (language.corner.hidden !== corner) language.corner.hidden = corner;
    drones.draw(camera, renderer.domElement.height);
    if (!enemy.on) airport.update(camera, renderer.domElement.height, plane.position);
    aim.many = hangar.spec.locks || 1;
    aim.update(dt, forward, [...drones.list, ...reds.targets, ...foes.list.filter(arsenal.locks)], flight.crashed, missiles.flying);
    radar.update(dt, plane.position, forward, drones.list, fires.list, reds, friends ? mates.list.map((one) => Object.assign(one, { color: room.color(one.id) })) : [], refuel.station, fleet.ships, supply.dots, armada.dots, enemy.on ? null : skyline, [...missions.dots, ...bosses.dots, ...enemy.dots, ...beach.dots, ...chances.dots, ...ops.dots], enemy.on ? land : null);
    const redrawShadows = atmosphere.update(plane.position);
    city.update(camera, renderer.domElement.height, redrawShadows);
    water.update(camera, clock, clouds.inside(camera.position));
    clouds.update(camera, dt);
    explosion.update(dt, camera);
    speed.render(dt);
    views.draw(); night.draw();
    sound.update(dt, { flight, speed: flight.speed, fuel: landing.fuel, grounded: landing.grounded, gear: landing.gearState(), boosting: turbo.strength, held: turbo.active, shots: gun.shots, money: money.amount, aim: aim.state, inside: views.inside, boats: redsView.engines(dt, camera) });
    updateHud(now);
    if (count) count.update(dt);
  });

  // For testing from the browser console.
  window.sim = { beach, night, ops, voice, land, chances, enemy, bosses, kit, missions, skyline, armada, arsenal, guide, supply, fleet, refuel, landing, threat, gunship, scene, camera, renderer, plane, flight, city, atmosphere, water, clouds, speed, turbo, explosion, drones, radar, aim, missiles, gun, sound, pause, keyboard, money, hangar, copter, fires, tanker, reds, redsView, room, mates, duel, guard, raid, net, shop, airport, landing, views, restart };
})();
