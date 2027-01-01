// Defending the city together: all friends are one team against the reds.
// The browser of the host runs the attack (reds.js) and tells the others where everybody is; the others move it on by themselves in between.
// Everybody decides what his own bullets hit, and tells the host. All this travels with the messages about the planes (see mates.js),
// so it costs the server nothing more. If the host is gone, the next one carries on from what he sees.
// The attack on the enemy land (see enemy.js) is the same team, with other rules: attack is true.
window.createGuard = function createGuard(parts) {
  'use strict';
  const { chances, ops, net, room, mates, plane, flight, hangar, gun, missiles, sound, landing, money, reds, raid, armada, missions, tracers, settle, crash, restart, enemy } = parts;

  // ---------- All settings ----------
  const SETTINGS = {
    waves: 5, limit: 40,               // stop so many waves, before so many got into the city (a drone counts as more, see raid.js)
    first: 15, quiet: 20,              // seconds before the first wave, and between waves
    back: 6,                           // seconds until somebody who crashed comes back
    news: 0.4,                         // seconds between two reports of the host
    start: [650, 400, -3000], apart: 160, // where the planes start: above the city, looking at the sea, metres
    win: 500                           // dollars for everybody
  };
  const TEXT = {
    begin: tr`מגינים ביחד! לא לתת לאדומים להיכנס לעיר`, unarmed: tr`במטוס הזה אין נשק. אפשר לנחות ולהחליף מטוס`, twice: tr`ללחוץ R שוב כדי לוותר על המטוס ולקבל חדש`,
    crashed: tr`התרסקת`, gaveUp: tr`ויתרת על המטוס`, won: tr`העיר ניצלה!`, lost: tr`האדומים השתלטו על העיר`, prize: tr`הגנתם על העיר`, host: tr`ההגנה ממשיכה`,
    attack: { begin: tr`תוקפים ביחד! בוחרים יעד לפי הסימנים. חוזרים למשחתת לתדלק ולהתחמש`, won: tr`ניצחתם את ארץ האויב!`, over: tr`התקיפה נגמרה`, host: tr`התקיפה ממשיכה`, title: tr`ארץ האויב`, stop: tr`לסיים את התקיפה`, count: (n) => tr`${n} מתוך 6 יעדים הושמדו` }
  };
  const { clamp } = THREE.MathUtils, now = () => performance.now() / 1000;
  const ID = /^[a-z0-9]{6}$/, count = (n) => (Number.isInteger(n) && n >= 0 && n < 100000 ? n : 0);

  let on = false, round = 0, first = false, dead = 0, reason = '', asked = -1e6, greet = 0, toldAt = -1e6, ticked = 0, shots = 0, shotAt = -1e6, ended = null, host = false;
  let attack = false, done = 0;                                      // the attack on the enemy land; seconds since nothing is left there
  let fell5 = false;                                                 // the boss after the last wave was called
  let tally = new Map();                                             // id -> { name, color, boats, drones, people, falls }
  let seen = new Map();                                              // id -> what he said that he hit, so that nothing counts twice
  const line = (id) => {
    if (!tally.has(id)) tally.set(id, { boats: 0, drones: 0, people: 0, falls: 0 });
    const one = tally.get(id);
    if (room.ids().includes(id)) { one.name = room.nameOf(id); one.color = room.color(id); }
    return one;
  };
  const running = () => room.host === room.id;

  function begin(theRound, _, old) {
    on = first = true; round = theRound; ended = null; dead = 0; tally = new Map(); seen = new Map(); toldAt = -1e6; ticked = now(); shots = gun.shots; shotAt = -1e6;
    fell5 = false; attack = room.game === 'attack' || room.game === 'desert'; done = now(); reds.jump(0); raid.clear(); reds.busy = () => on && !attack && raid.busy;
    learn(old && old.t); for (const id of room.ids()) line(id);
    host = running();
    reds.share(host ? 'host' : 'guest', { extra: room.ids().length - 1, quiet: SETTINGS.quiet });
    if (host) reds.wait = SETTINGS.first;
    if (attack) { enemy.begin(host, room.ids().length - 1, room.game === 'desert' ? 'desert' : 'beirut'); if (old && old.h) enemy.unpack(old.h); }
    show();
  }
  const hello = () => { greet = 0.3; };
  // Who stopped what: the host counts, the others hear it from him.
  reds.watch = (event) => {
    if (on && host && !attack && event.kind === 'wave') raid.launch(event.wave, event.place.z, room.ids().length - 1);
    if (!on || !host || (event.kind !== 'sunk' && event.kind !== 'down')) return;
    line(event.by || room.id)[event.kind === 'sunk' ? 'boats' : 'people']++;
  };

  // I shot down a drone.
  function shot(drone) { if (on && raid.shot(drone, host) && host) line(room.id).drones++; }

  // A part of a target fell in the enemy land (only the host counts).
  function scored(who) { line(who || room.id).boats++; }

  // ---------- My plane ----------
  function put() {
    if (attack) { first = false; dead = 0; reason = ''; return; }     // on the ship (see enemy.deck)
    const { start: [x, y, z], apart } = SETTINGS, boats = reds.targets.filter((b) => !b.base), middle = boats.length ? boats.reduce((sum, b) => sum + b.position.z, 0) / boats.length : z;
    first = false; dead = 0; reason = '';
    plane.position.set(x, y, clamp(middle, -3600, 2900) + (room.place - 1.5) * apart); plane.rotation.set(0, Math.PI / 2, 0);
  }
  const told = () => { message.textContent = tr`${reason}. מטוס חדש בעוד ${Math.max(1, Math.ceil(dead))}`; };
  function fell(why) { line(room.id).falls++; dead = SETTINGS.back; reason = why || TEXT.crashed; asked = -1e6; told(); mates.say(false); }
  function again() {
    if (dead > 0) return;
    if (now() - asked < 3) crash(false, TEXT.gaveUp); else { asked = now(); landing.say(TEXT.twice, 3); }
  }

  // ---------- News ----------
  const packed = () => Object.fromEntries([...tally].map(([id, one]) => [id, [one.boats, one.people, one.falls, one.name || '', one.drones]]));
  function learn(list) {
    if (!list || typeof list !== 'object') return;
    for (const [id, one] of Object.entries(list).slice(0, 16)) {
      if (!ID.test(id) || !Array.isArray(one)) continue;
      const mineToo = line(id);
      mineToo.boats = Math.max(mineToo.boats, count(one[0])); mineToo.drones = Math.max(mineToo.drones, count(one[4])); mineToo.people = Math.max(mineToo.people, count(one[1])); mineToo.falls = Math.max(mineToo.falls, count(one[2]));
      mineToo.name ||= room.clean(one[3]); mineToo.color ||= '#b8c6d2';
    }
  }
  function news() {
    if (!on) return null;
    const say = { r: round, f: now() - shotAt < 0.35 ? 1 : 0, x: line(room.id).falls };
    if (!host) say.u = { ...reds.claims(), d: raid.claims() };
    else if (now() - toldAt > SETTINGS.news) { toldAt = now(); if (attack) { say.h = enemy.pack(); say.cv = chances.pack(); say.op = ops.pack(); } else { say.s = reds.pack(); say.a = raid.pack(); say.w = armada.pack(); say.m = missions.pack(); say.bo = parts.beach.pack(); } say.e = parts.bosses().pack(); say.n = parts.night.pack(); say.k = packed(); }
    return say;
  }
  function heard(d, id) {
    if (!on || d.r !== round) return;
    const mate = mates.get(id), one = line(id); if (mate) mate.firing = !!d.f;
    one.falls = Math.max(one.falls, count(d.x));
    if (d.u) {
      // Everybody remembers what was already said, so that a new host does not count it again.
      const before = seen.get(id) || { b: {}, p: new Set() }, hits = d.u.b && typeof d.u.b === 'object' ? Object.entries(d.u.b).slice(0, 40) : [], people = Array.isArray(d.u.p) ? d.u.p.slice(0, 80) : [];
      for (const [boat, sum] of hits) {
        if (!Number.isFinite(sum) || sum < 0 || sum > 1e4) continue;
        const old = before.b[boat] || 0, more = sum < old ? sum : sum - old; before.b[boat] = sum;   // less than before: he loaded the page again
        if (more > 0 && host) reds.struck(+boat, more, id);
      }
      for (const who of people) if (Number.isInteger(who) && !before.p.has(who)) { before.p.add(who); if (host) reds.stopped(who, id); }
      seen.set(id, before);
      if (host && Array.isArray(d.u.d)) for (const drone of d.u.d.slice(0, 20)) if (raid.stopped(drone)) one.drones++;
    }
    if (id === room.host && !host) parts.night.unpack(d.n);
    if (attack && d.h && id === room.host && !host) { ticked = now(); enemy.unpack(d.h); chances.unpack(d.cv); ops.unpack(d.op); parts.bosses().unpack(d.e); learn(d.k); }
    if (d.s && !attack && id === room.host && !host) { if (reds.unpack(d.s)) ticked = now(); raid.unpack(d.a); armada.unpack(d.w); missions.unpack(d.m); parts.beach.unpack(d.bo); parts.bosses().unpack(d.e); learn(d.k); }
  }
  // A friend fires a missile: here it is only drawn.
  function launched(target) {
    const m = missiles.flying.at(-1), short = (list) => list.map((n) => Math.round(n * 1000) / 1000);
    net.send('gm', { r: round, to: target && target.kind ? target.id : 0, a: short(m.position.toArray()), v: short(m.way.toArray()), s: Math.round(m.speed), ...(m.mark ? { u: m.mark } : null) });
  }
  const magic = (mate) => !!(mate.look && PLANES[mate.look.type].magic);
  net.on('gm', (d, id) => {
    const mate = mates.get(id), good = (list) => Array.isArray(list) && list.length === 3 && list.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6);
    if (!on || d.r !== round || !mate || !good(d.a) || !good(d.v)) return;
    const way = new THREE.Vector3().fromArray(d.v); if (way.length() < 0.5) return;
    mate.doors = 0.9; missiles.show(new THREE.Vector3().fromArray(d.a), way.normalize(), clamp(+d.s || 200, 0, 900), reds.targets.find((b) => b.id === d.to) || raid.get(d.to), id, magic(mate), parts.arsenal().look(d.u));
    sound.play(magic(mate) ? 'star' : 'missile', { place: mate.position });
  });

  // ---------- Every frame ----------
  function step(dt) {
    if (attack) { const d = Math.min(dt, 2); parts.bosses().update(d); enemy.update(d); chances.update(d); ops.update(d); return; }
    for (let rest = Math.min(dt, 2); rest > 1e-6; rest -= 0.05) reds.update(Math.min(rest, 0.05)); raid.update(Math.min(dt, 2), host); if (!parts.bosses().on || !host) armada.update(Math.min(dt, 2)); parts.bosses().update(Math.min(dt, 2)); missions.update(Math.min(dt, 2));
  }
  function lead() {                                                  // did the attack pass to me, or away from me?
    if (running() === host) return;
    host = !host; reds.share(host ? 'host' : 'guest'); toldAt = -1e6;
    if (host) landing.say(attack ? TEXT.attack.host : TEXT.host, 2);
  }
  function update(dt) {
    if (!on) return;
    lead(); ticked = now(); step(dt); if (parts.bosses().on) fell5 = true;
    if (greet > 0 && (greet -= dt) <= 0) landing.say(!hangar.spec.stock ? TEXT.unarmed : attack ? TEXT.attack.begin : TEXT.begin, 6);
    if (dead > 0) { dead -= dt; told(); if (dead <= 0) { restart(); mates.say(false); } }
    if (gun.shots !== shots) { shots = gun.shots; shotAt = now(); }
    tracers(dt);
    show(); judge();
  }
  // The host stopped his game or covered his window: the attack does not wait.
  setInterval(() => {
    if (!on) return;
    lead();
    if (host && now() - ticked > 0.3) { const dt = now() - ticked; ticked = now(); step(dt); judge(); }
  }, 200);

  // ---------- The end ----------
  function judge() {
    if (!on || !host) return;
    if (attack) { if (beaten()) { if (now() - done > 7) finish(true, true); } else if (!enemy.idle) done = now(); else if (now() - done > 5) finish(true, false); return; }
    const { wave, running: coming, through } = reds.state;
    if (through >= SETTINGS.limit) finish(true, false); else if (fell5 && parts.bosses().won) finish(true, true);
    else if (wave >= SETTINGS.waves && !coming && !parts.bosses().on) { fell5 = true; parts.bosses().warn(parts.bosses().save.together % 4); }   // after the last wave: the boss
  }
  const beaten = () => attack && enemy.crowned;                               // the last boss fell: time to see the medal
  function finish(tell, won) {
    if (!on) return;
    if (parts.bosses().on) parts.bosses().end(!!(won ?? parts.bosses().state === 'fight') && !(ended && !ended.won));
    const { wave, through } = reds.state;
    if (attack) { won ??= !!ended?.won; const fallen = won || beaten() ? 6 : Math.max(enemy.fallen, ended?.wave || 0); won ||= beaten(); if (parts.bosses().on) parts.bosses().end(won); ended = { won, wave: fallen, through: 0, attack }; if (tell) { mates.say(false); net.send('ge', { r: round, ...past() }); } on = false; enemy.leave(); reds.share('alone'); room.finish(); return; }
    won ??= ended ? ended.won : wave >= SETTINGS.waves && through < SETTINGS.limit;
    ended = { won, wave: ended?.wave ?? wave, through: ended?.through ?? through };
    if (tell) { mates.say(false); net.send('ge', { r: round, s: reds.pack(), a: raid.pack(), ...past() }); }
    settle(); on = false; raid.clear(); reds.share('alone');
    room.finish();
    if (won) money.pay(TEXT.prize, SETTINGS.win);
  }
  const past = () => ({ t: packed(), e: ended && [ended.won ? 1 : 0, ended.wave, ended.through], ...(on && attack ? { h: enemy.pack() } : null) });
  function learnAll(d) {
    if (!d || typeof d !== 'object') return;
    learn(d.t); if (Array.isArray(d.e)) ended = { won: !!d.e[0], wave: count(d.e[1]), through: count(d.e[2]), attack: room.game !== 'guard' };
  }
  net.on('ge', (d, id) => { if (on && d.r === round && id === room.host) { if (d.s && !host) { reds.unpack(d.s); raid.unpack(d.a); } learnAll(d); finish(false); } });
  function results() {
    if (!ended) return null;
    if (ended.attack) return { list: [...tally].map(([id, one]) => ({ id, name: one.name || tr`טייס`, color: one.color, sum: one.boats, words: tr`${one.boats} פגיעות · נפל ${one.falls}` })).sort((a, b) => b.sum - a.sum), title: ended.won ? TEXT.attack.won : TEXT.attack.over, note: TEXT.attack.count(ended.wave) };
    const list = [...tally].map(([id, one]) => ({ id, name: one.name || tr`טייס`, color: one.color, sum: (one.boats + one.drones) * 5 + one.people, words: tr`${one.boats} סירות · ${one.drones} כטב"מים · ${one.people} אנשים · נפל ${one.falls}` })).sort((a, b) => b.sum - a.sum);
    return { list, title: ended.won ? TEXT.won : TEXT.lost, note: tr`גל ${ended.wave} מתוך ${SETTINGS.waves} · נכנסו לעיר ${ended.through}` };
  }
  function stop() { if (on) { parts.bosses().end(false); on = false; raid.clear(); reds.share('alone'); } enemy.leave(); show(); }
  const forget = () => { ended = null; tally = new Map(); };

  // ---------- On the screen ----------
  const box = document.getElementById('battle'), title = box.querySelector('b'), bar = box.querySelector('i'), words = box.querySelector('span'), message = document.getElementById('message');
  function show() {
    document.body.classList.toggle('guard', on && !attack); document.body.classList.toggle('attack', on && attack);
    if (!on) return;                                                 // the dogfight uses the same box
    if (attack) { const n = beaten() ? 6 : enemy.fallen, words2 = TEXT.attack.count(n); box.hidden = false; box.classList.remove('late'); if (title.textContent !== TEXT.attack.title) title.textContent = TEXT.attack.title; if (words.textContent !== words2) words.textContent = words2; bar.style.transform = `scaleX(${(n / 6).toFixed(3)})`; box.dataset.state = 'ok'; return; }
    const { wave, through } = reds.state, safe = Math.max(0, 1 - through / SETTINGS.limit), a = tr`גל ${Math.max(1, wave)} מתוך ${SETTINGS.waves}`, b = tr`נכנסו לעיר ${through} מתוך ${SETTINGS.limit}`;
    box.hidden = false; box.classList.remove('late');
    if (title.textContent !== a) title.textContent = a; if (words.textContent !== b) words.textContent = b;
    bar.style.transform = `scaleX(${safe.toFixed(3)})`; box.dataset.state = safe < 0.35 ? 'low' : 'ok';
  }

  return {
    SETTINGS, TEXT, begin, scored, shot, put, fell, again, launched, heard, news, update, finish, results, stop, forget, hello, learn: learnAll, past, sync() {},
    score: (id) => { const one = tally.get(id); return attack ? tr`${one ? one.boats : 0} פגיעות` : tr`${one ? one.boats + one.drones + one.people : 0} נעצרו`; },
    get on() { return on; }, get attack() { return on && attack; }, get round() { return round; }, get left() { return 0; }, get dead() { return dead > 0; }, get host() { return host; }
  };
};
