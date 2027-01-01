// The dogfight between friends: health, hits, who brought down whom, coming back, the clock and the results.
// The one who shoots decides that he hit. Nothing is sent for each bullet: every message about my place (see mates.js) also carries
// how much I hit everybody and who brought me down, counted from the start of the battle. So a lost message repairs itself,
// and every browser counts the same score.
window.createDuel = function createDuel(parts) {
  'use strict';
  const { net, room, mates, plane, flight, hangar, gun, missiles, explosion, sound, landing, airport, money, speed: motion, crash, restart } = parts;

  // ---------- All settings ----------
  const SETTINGS = {
    kills: 10, minutes: 8,             // the battle ends with the first of these
    health: 100, bullet: 4, missile: 60,
    back: 4,                           // seconds until somebody who fell comes back
    shield: 5,                         // seconds that he cannot be hit then; shooting ends it
    credit: 8,                         // a crash so many seconds after a hit counts for the one who hit
    repair: 20,                        // health a second, standing at the airport
    turn: 0.62,                        // missiles turn less sharply after players than after drones, radians per second: a hard turn can shake them off
    touch: 4.5,                        // two planes this close crash, metres
    middle: [500, 520, 900], ring: 2300, // new planes come from a circle around this place, metres
    prize: 150, win: 300               // dollars
  };
  const TEXT = {
    begin: tr`קרב! ראשון ל־10 הפלות מנצח`, unarmed: tr`במטוס הזה אין נשק. אפשר רק לברוח, או לנחות ולהחליף מטוס`, missile: tr`טיל בדרך אליך! לפנות חזק`, flares: tr`טיל בדרך אליך! X משחרר נורים`, repaired: tr`המטוס תוקן`,
    twice: tr`ללחוץ R שוב כדי לוותר ולחזור לקרב`, fell: (who) => tr`${who} הפיל אותך`, crashed: tr`התרסקת`, gaveUp: tr`ויתרת`, hit: tr`התנגשת במטוס`,
    down: (a, b) => tr`${a} הפיל את ${b}`, alone: (who) => tr`${who} התרסק`, prize: (who) => tr`הפלת את ${who}`, won: tr`ניצחת בקרב`, winner: (who) => tr`${who} ניצח!`, me: tr`ניצחת!`, even: tr`תיקו!`
  };
  const vector = () => new THREE.Vector3(), now = () => performance.now() / 1000;
  const { clamp } = THREE.MathUtils;

  let on = false, round = 0, endAt = 0, first = false, ended = -1e6, health = 0, shield = 0, dead = 0, reason = '', last = null, dealt = {}, asked = -1e6, shots = 0, shotAt = -1e6, firing = false, hurtAt = -1e6, paid = true, healed = false;
  let scores = new Map();                                            // id -> { name, color, killed: { who: times }, deaths }
  const taken = new Map();                                           // id -> [bullets, missiles] that already hurt me
  const mine = () => record(room.id);
  function record(id) {
    if (!scores.has(id)) scores.set(id, { killed: {}, deaths: 0 });
    const one = scores.get(id);
    if (room.ids().includes(id)) { one.name = room.nameOf(id); one.color = room.color(id); }
    return one;
  }
  const kills = (id) => { let sum = 0; for (const { killed } of scores.values()) sum += killed[id] || 0; return sum; };

  const left = () => Math.max(0, endAt - now());                   // by the clock: Escape does not stop a battle
  // old: the score so far, for somebody who comes late or comes back.
  function begin(theRound, seconds, old) {
    on = first = true; round = theRound; endAt = now() + clamp(+seconds || SETTINGS.minutes * 60, 1, SETTINGS.minutes * 60); scores = new Map(); taken.clear(); dealt = {}; paid = false;
    for (const [id, one] of Object.entries(old && typeof old === 'object' ? old : {}).slice(0, 16)) if (ID.test(id) && one && typeof one === 'object') scores.set(id, { name: room.clean(one.n), color: '#b8c6d2', killed: numbers(one.k), deaths: count(one.x) });
    for (const id of room.ids()) record(id);
    fresh(); show();
  }
  let greet = 0;
  const hello = () => { greet = 0.3; };
  const greeting = () => landing.say(hangar.spec.stock ? TEXT.begin : TEXT.unarmed, 6);
  // What I missed while I was not connected: the higher numbers are the newer ones.
  function learn(list) {
    for (const [id, one] of Object.entries(list && typeof list === 'object' ? list : {}).slice(0, 16)) {
      const mineToo = scores.get(id); if (!mineToo || !one || typeof one !== 'object') continue;
      mineToo.deaths = Math.max(mineToo.deaths, count(one.x));
      for (const [who, n] of Object.entries(numbers(one.k))) mineToo.killed[who] = Math.max(mineToo.killed[who] || 0, n);
    }
  }
  const past = () => Object.fromEntries([...scores].map(([id, { name, killed, deaths }]) => [id, { n: name, k: killed, x: deaths }]));
  // Whatever comes from another computer is checked before it is used.
  const ID = /^[a-z0-9]{6}$/, count = (n) => (Number.isInteger(n) && n >= 0 && n < 10000 ? n : 0);
  const numbers = (list) => Object.fromEntries(Object.entries(list && typeof list === 'object' ? list : {}).slice(0, 16).filter(([id]) => ID.test(id)).map(([id, n]) => [id, count(n)]));
  function fresh() { health = SETTINGS.health; shield = SETTINGS.shield; dead = 0; last = null; shots = gun.shots; firing = false; }
  // Where a new plane comes from: at the start every player has his own side, later as far as possible from the others.
  const place = vector();
  function put() {
    const spot = (i) => { const a = i * Math.PI / 4; return place.set(SETTINGS.middle[0] + Math.sin(a) * SETTINGS.ring, SETTINGS.middle[1], SETTINGS.middle[2] - Math.cos(a) * SETTINGS.ring); };
    const others = mates.list.filter((mate) => !mate.crashed);
    let best = room.place * 2, most = -1;
    if (!first) for (let i = 0; i < 8; i++) { const near = Math.min(1e5, ...others.map((mate) => mate.position.distanceTo(spot(i)))); if (near > most + 1) { most = near; best = i; } }
    if (dead > 0 || flight.crashed) fresh();
    first = false; plane.position.copy(spot(best)); plane.rotation.set(0, Math.PI - best * Math.PI / 4, 0);
  }

  // ---------- Being hit ----------
  function hurt(points, from) {
    if (!on || dead > 0 || shield > 0 || flight.crashed || points <= 0) return;
    points *= hangar.fairArmor;                                      // bought armour counts half here, see hangar.js
    health -= points; last = { from, at: now() }; hurtAt = now(); healed = false;
    explosion.chip(plane.position, vector().copy(mates.speed), true); motion.jolt(points > 20 ? 0.9 : 0.25);
    if (health <= 0) { health = 0; crash(true, TEXT.fell(room.nameOf(from))); }
    show();
  }
  // My plane is gone, for any reason (see crash in game.js).
  function fell(why) {
    const me = mine(), by = last && now() - last.at < SETTINGS.credit && room.ids().includes(last.from) ? last.from : '';
    me.deaths++; if (by) me.killed[by] = (me.killed[by] || 0) + 1;
    dead = SETTINGS.back; health = 0; reason = why || TEXT.crashed; asked = -1e6;
    if (by && why !== TEXT.fell(room.nameOf(by))) reason += tr`. ההפלה של ${room.nameOf(by)}`;
    told(); mates.say(false); show();
  }
  const told = () => { message.textContent = tr`${reason}. חוזרים לקרב בעוד ${Math.max(1, Math.ceil(dead))}`; };
  // The key R: in a battle there is no free new start.
  function again() {
    if (dead > 0) return;
    if (now() - asked < 3) crash(true, TEXT.gaveUp); else { asked = now(); landing.say(TEXT.twice, 3); }
  }

  // ---------- Hitting: the friends as targets for the gun and the missiles (the same questions as in drones.js) ----------
  const from = vector(), step = vector(), open = (mate) => !mate.crashed && !mate.shield && !mate.lost;
  const foes = {
    get list() { return on ? mates.list.filter(open) : []; },
    near(before, after, distance) {
      return foes.list.find((mate) => {
        from.subVectors(before, mate.before); step.subVectors(after, mate.position).sub(from);
        const t = clamp(-from.dot(step) / Math.max(step.lengthSq(), 1e-9), 0, 1);
        return from.addScaledVector(step, t).length() < distance * (0.95 + 0.3 * PLANES[mate.look.type].size);
      });
    },
    touched: (before, after, distance) => foes.near(before, after, distance) || null,
    turn: SETTINGS.turn, struck
  };
  function struck({ id }, missile) {
    const sum = dealt[id] ||= [0, 0];
    sum[missile ? 1 : 0]++;
    if (missile) mates.say(false);
  }
  function launched(target) {
    const m = missiles.flying.at(-1), short = (list) => list.map((n) => Math.round(n * 1000) / 1000);
    shield = 0;
    net.send('m', { r: round, to: target ? target.id : '', a: short(m.position.toArray()), v: short(m.way.toArray()), s: Math.round(m.speed), ...(m.mark ? { u: m.mark } : null) });
  }
  const self = { position: plane.position, velocity: mates.speed, get gone() { return dead > 0; } };
  const magic = (mate) => !!(mate.look && PLANES[mate.look.type].magic);
  net.on('m', (d, id) => {
    const mate = mates.get(id), good = (list) => Array.isArray(list) && list.length === 3 && list.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6);
    if (!on || d.r !== round || !mate || !good(d.a) || !good(d.v)) return;
    const way = vector().fromArray(d.v); if (way.length() < 0.5) return;
    const target = d.to === room.id ? self : mates.get(d.to) || null;
    mate.doors = 0.9; missiles.show(vector().fromArray(d.a), way.normalize(), clamp(+d.s || 200, 0, 900), target, id, magic(mate), d.u === 'long' ? parts.arsenal().look('long') : null);
    sound.play(magic(mate) ? 'star' : 'missile', { place: mate.position });
  });

  // ---------- What a friend tells about the battle (it comes with his place) ----------
  function heard(d, id) {
    if (d.r !== round || (!on && now() - ended > 2)) return;
    if (id === room.host) parts.night.unpack(d.n);
    const one = record(id), before = { deaths: one.deaths, killed: one.killed };
    one.deaths = Math.max(one.deaths, count(d.x)); one.killed = numbers(d.k);
    for (const who in one.killed) one.killed[who] = Math.max(one.killed[who], before.killed[who] || 0);
    for (const who in before.killed) one.killed[who] ??= before.killed[who];
    if (one.deaths > before.deaths) {
      const by = Object.keys(one.killed).find((who) => one.killed[who] > (before.killed[who] || 0));
      if (by === room.id) money.pay(TEXT.prize(one.name), SETTINGS.prize);
      else if (on) landing.say(by ? TEXT.down(record(by).name || tr`טייס`, one.name) : TEXT.alone(one.name), 3);
      show();
    }
    const mate = mates.get(id);
    if (!on || !mate) return;
    mate.health = clamp(+d.l || 0, 0, SETTINGS.health); mate.shield = !!d.b; mate.firing = !!d.f;
    const hits = d.h && Array.isArray(d.h[room.id]) ? d.h[room.id].map(count) : [0, 0], old = taken.get(id) || hits;                 // the first news is only the start of the count
    taken.set(id, [hits[0], hits[1] || 0]);
    if ((hits[1] || 0) > (old[1] || 0)) for (const m of missiles.flying) if (m.show && m.from === id && m.target === self) { m.gone = true; explosion.burst(plane.position, vector().copy(mates.speed), true); if (m.magic) missiles.drawing.confetti?.(plane.position, mates.speed); break; }
    hurt(Math.max(0, hits[0] - old[0]) * SETTINGS.bullet + Math.max(0, (hits[1] || 0) - (old[1] || 0)) * SETTINGS.missile, id);
  }
  // What I tell.
  const news = () => (on ? { r: round, l: Math.ceil(health), b: shield > 0 ? 1 : 0, f: firing ? 1 : 0, h: dealt, k: mine().killed, x: mine().deaths, ...(room.host === room.id ? { n: parts.night.pack() } : null) } : null);

  // ---------- Every frame ----------
  // His bullets are only drawn here: his own browser decides what they hit.
  function tracers(dt) {
    for (const mate of mates.list) {
      if (mate.crashed || mate.lost || !mate.look) { mate.firing = false; continue; }
      if (!mate.firing) continue;
      const { guns, cannon, barrel, voice } = PLANES[mate.look.type];
      mate.wait = Math.max((mate.wait || 0) - dt, -dt);
      nose.set(0, 0, -1).applyQuaternion(mate.quaternion);
      while (mate.wait <= 0) {
        mate.wait += 1 / (cannon || barrel || { rate: gun.RATE }).rate; mate.side = -(mate.side || 1); mate.bang = ((mate.bang || 0) + 1) % 2;
        if (cannon) parts.gunship.friend(mate, gunAt, nose); else gunAt.set(mate.side * guns[0], guns[1], guns[2]).applyQuaternion(mate.quaternion).add(mate.position);
        gun.show(gunAt, nose, gun.SETTINGS.speed + mate.velocity.length(), magic(mate));
        if (!mate.bang || cannon) sound.play(magic(mate) ? 'zap' : cannon || voice.cannon ? 'cannon' : 'shot', { place: mate.position, rate: (0.94 + Math.random() * 0.12) * (voice.shot || 1) });
      }
    }
  }
  let smoke = 0;
  const nose = vector(), gunAt = vector(), push = vector();
  function update(dt) {
    if (!on) return;
    shield = Math.max(0, shield - dt);
    if (greet > 0 && (greet -= dt) <= 0) greeting();
    if (dead > 0) {
      dead -= dt;
      told();
      if (dead <= 0) { restart(); mates.say(false); }
    }
    if (gun.shots !== shots) { shots = gun.shots; shotAt = now(); shield = 0; }
    const shooting = now() - shotAt < 0.12;
    if (shooting !== firing) { firing = shooting; mates.say(false); }
    if (landing.grounded && flight.speed < 0.5 && landing.under() && health < SETTINGS.health && !(dead > 0)) { health = Math.min(SETTINGS.health, health + SETTINGS.repair * dt); if (health === SETTINGS.health && !healed) { healed = true; landing.say(TEXT.repaired, 3); } }

    tracers(dt);
    for (const mate of mates.list) {
      if (mate.crashed || mate.lost || !mate.look) continue;
      if (mate.health < 40 && (mate.smoke = (mate.smoke || 0) - dt) <= 0) { mate.smoke = 0.07; explosion.puff(mate.position, push.copy(mate.velocity).multiplyScalar(0.3), 0.12, 1.1, 0.55); }
    }
    if (health < 40 && !flight.crashed && (smoke -= dt) <= 0) { smoke = 0.07; explosion.puff(plane.position, push.copy(mates.speed).multiplyScalar(0.3), 0.12, 1.1, 0.55); }
    // Two planes that touch.
    if (!flight.crashed && !shield && !landing.grounded) for (const mate of mates.list) if (open(mate) && !mate.news.ground && mate.position.distanceTo(plane.position) < SETTINGS.touch) { net.send('bump', { r: round, to: mate.id }); crash(true, TEXT.hit); break; }
    show();
    if (left() <= 0 || room.ids().some((id) => kills(id) >= SETTINGS.kills)) finish(true);
  }

  // He saw that we touched: then both of us fall.
  net.on('bump', (d, id) => { const mate = mates.get(id); if (on && d.r === round && d.to === room.id && mate && !flight.crashed && !(dead > 0) && !shield && mate.position.distanceTo(plane.position) < 150) crash(true, TEXT.hit); });

  // ---------- The end ----------
  function finish(tell) {
    if (!on) return;
    mates.say(false); on = false; ended = now();
    if (tell) net.send('end', { r: round });
    room.finish();
    setTimeout(() => { if (paid) return; paid = true; const { list, winner } = results(); if (winner === room.id && list.length > 1) money.pay(TEXT.won, SETTINGS.win); room.draw(); }, 1200);
  }
  net.on('end', (d) => { if (d.r === round) finish(false); });
  function results() {
    const list = [...scores].map(([id, { name, color, deaths }]) => ({ id, name: name || tr`טייס`, color, kills: kills(id), deaths, words: tr`${kills(id)} הפלות · נפל ${deaths}` })).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    if (!list.length) return null;
    const even = list.length > 1 && list[0].kills === list[1].kills && list[0].deaths === list[1].deaths;
    return { list, winner: even ? '' : list[0].id, title: even ? TEXT.even : list[0].id === room.id ? TEXT.me : TEXT.winner(list[0].name) };
  }
  function stop() { on = false; show(); }                            // I left the battle
  const forget = () => { scores = new Map(); };                      // another room

  // ---------- On the screen ----------
  const box = document.getElementById('battle'), clock = box.querySelector('b'), bar = box.querySelector('i'), words = box.querySelector('span'), warning = document.getElementById('danger'), red = document.getElementById('hurt'), message = document.getElementById('message');
  let written = '', beep = 0;
  function show() {
    box.hidden = !on; warning.hidden = true; red.style.opacity = on ? Math.max(0, 0.5 * (1 - (now() - hurtAt) / 0.6)) : 0;
    if (!on) return;
    const seconds = Math.max(0, Math.ceil(left())), text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (text !== written) { written = text; clock.textContent = text; }
    box.classList.toggle('late', seconds <= 30);
    bar.style.transform = `scaleX(${(health / SETTINGS.health).toFixed(3)})`; box.dataset.state = shield > 0 && !dead ? 'shield' : health <= 30 ? 'low' : 'ok';
    const say = shield > 0 && !dead ? tr`מוגן` : tr`חיים`; if (words.textContent !== say) words.textContent = say;
    const chased = !dead && missiles.flying.some((m) => m.show && m.target === self && !m.gone);
    warning.hidden = !chased; if (chased) { const words = parts.gunship.flaring() ? TEXT.flares : TEXT.missile; if (warning.textContent !== words) warning.textContent = words; }
    if (chased && now() > beep) { beep = now() + 0.45; sound.play('warn', { onScreen: true, loud: 0.8 }); }
  }

  return {
    SETTINGS, TEXT, foes, self, begin, fresh, put, fell, again, struck, launched, heard, news, update, finish, results, tracers, score: (id) => tr`${kills(id)} הפלות`, stop, forget, hello, past, learn, kills, hurt, get deaths() { return mine().deaths; },
    sync(seconds) { if (on && Number.isFinite(seconds) && Math.abs(seconds - left()) > 1.5) endAt = now() + clamp(seconds, 0, SETTINGS.minutes * 60); },
    get on() { return on; }, get round() { return round; }, get left() { return left(); }, get health() { return health; }, heal() { if (!(dead > 0)) health = SETTINGS.health; }, get shield() { return shield; }, get dead() { return dead > 0; }
  };
};
