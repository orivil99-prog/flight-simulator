// Defending the city together: all friends are one team against the reds.
// The browser of the host runs the attack (reds.js) and tells the others where everybody is; the others move it on by themselves in between.
// Everybody decides what his own bullets hit, and tells the host. All this travels with the messages about the planes (see mates.js),
// so it costs the server nothing more. If the host is gone, the next one carries on from what he sees.
window.createGuard = function createGuard(parts) {
  'use strict';
  const { net, room, mates, plane, flight, hangar, gun, missiles, sound, landing, money, reds, raid, tracers, settle, crash, restart } = parts;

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
    crashed: tr`התרסקת`, gaveUp: tr`ויתרת על המטוס`, won: tr`העיר ניצלה!`, lost: tr`האדומים השתלטו על העיר`, prize: tr`הגנתם על העיר`, host: tr`ההגנה ממשיכה`
  };
  const { clamp } = THREE.MathUtils, now = () => performance.now() / 1000;
  const ID = /^[a-z0-9]{6}$/, count = (n) => (Number.isInteger(n) && n >= 0 && n < 100000 ? n : 0);

  let on = false, round = 0, first = false, dead = 0, reason = '', asked = -1e6, greet = 0, toldAt = -1e6, ticked = 0, shots = 0, shotAt = -1e6, ended = null, host = false;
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
    raid.clear(); reds.busy = () => on && raid.busy;
    learn(old); for (const id of room.ids()) line(id);
    host = running();
    reds.share(host ? 'host' : 'guest', { extra: room.ids().length - 1, quiet: SETTINGS.quiet });
    if (host) reds.wait = SETTINGS.first;
    show();
  }
  const hello = () => { greet = 0.3; };
  // Who stopped what: the host counts, the others hear it from him.
  reds.watch = (event) => {
    if (on && host && event.kind === 'wave') raid.launch(event.wave, event.place.z, room.ids().length - 1);
    if (!on || !host || (event.kind !== 'sunk' && event.kind !== 'down')) return;
    line(event.by || room.id)[event.kind === 'sunk' ? 'boats' : 'people']++;
  };

  // I shot down a drone.
  function shot(drone) { if (on && raid.shot(drone, host) && host) line(room.id).drones++; }

  // ---------- My plane ----------
  function put() {
    const { start: [x, y, z], apart } = SETTINGS, boats = reds.targets, middle = boats.length ? boats.reduce((sum, b) => sum + b.position.z, 0) / boats.length : z;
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
    else if (now() - toldAt > SETTINGS.news) { toldAt = now(); say.s = reds.pack(); say.a = raid.pack(); say.k = packed(); }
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
    if (d.s && id === room.host && !host) { if (reds.unpack(d.s)) ticked = now(); raid.unpack(d.a); learn(d.k); }
  }
  // A friend fires a missile: here it is only drawn.
  function launched(target) {
    const m = missiles.flying.at(-1), short = (list) => list.map((n) => Math.round(n * 1000) / 1000);
    net.send('gm', { r: round, to: target && target.kind ? target.id : 0, a: short(m.position.toArray()), v: short(m.way.toArray()), s: Math.round(m.speed) });
  }
  const magic = (mate) => !!(mate.look && PLANES[mate.look.type].magic);
  net.on('gm', (d, id) => {
    const mate = mates.get(id), good = (list) => Array.isArray(list) && list.length === 3 && list.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6);
    if (!on || d.r !== round || !mate || !good(d.a) || !good(d.v)) return;
    const way = new THREE.Vector3().fromArray(d.v); if (way.length() < 0.5) return;
    missiles.show(new THREE.Vector3().fromArray(d.a), way.normalize(), clamp(+d.s || 200, 0, 900), reds.targets.find((b) => b.id === d.to) || raid.get(d.to), id, magic(mate));
    sound.play(magic(mate) ? 'star' : 'missile', { place: mate.position });
  });

  // ---------- Every frame ----------
  function step(dt) { for (let rest = Math.min(dt, 2); rest > 1e-6; rest -= 0.05) reds.update(Math.min(rest, 0.05)); raid.update(Math.min(dt, 2), host); }
  function lead() {                                                  // did the attack pass to me, or away from me?
    if (running() === host) return;
    host = !host; reds.share(host ? 'host' : 'guest'); toldAt = -1e6;
    if (host) landing.say(TEXT.host, 2);
  }
  function update(dt) {
    if (!on) return;
    lead(); ticked = now(); step(dt);
    if (greet > 0 && (greet -= dt) <= 0) landing.say(hangar.spec.stock ? TEXT.begin : TEXT.unarmed, 6);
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
    const { wave, running: attack, through } = reds.state;
    if (through >= SETTINGS.limit) finish(true, false); else if (wave >= SETTINGS.waves && !attack) finish(true, true);
  }
  function finish(tell, won) {
    if (!on) return;
    const { wave, through } = reds.state;
    won ??= ended ? ended.won : wave >= SETTINGS.waves && through < SETTINGS.limit;
    ended = { won, wave: ended?.wave ?? wave, through: ended?.through ?? through };
    if (tell) { mates.say(false); net.send('ge', { r: round, s: reds.pack(), a: raid.pack(), ...past() }); }
    settle(); on = false; raid.clear(); reds.share('alone');
    room.finish();
    if (won) money.pay(TEXT.prize, SETTINGS.win);
  }
  const past = () => ({ t: packed(), e: ended && [ended.won ? 1 : 0, ended.wave, ended.through] });
  function learnAll(d) {
    if (!d || typeof d !== 'object') return;
    learn(d.t); if (Array.isArray(d.e)) ended = { won: !!d.e[0], wave: count(d.e[1]), through: count(d.e[2]) };
  }
  net.on('ge', (d, id) => { if (on && d.r === round && id === room.host) { if (d.s && !host) { reds.unpack(d.s); raid.unpack(d.a); } learnAll(d); finish(false); } });
  function results() {
    if (!ended) return null;
    const list = [...tally].map(([id, one]) => ({ id, name: one.name || tr`טייס`, color: one.color, sum: (one.boats + one.drones) * 5 + one.people, words: tr`${one.boats} סירות · ${one.drones} כטב"מים · ${one.people} אנשים · נפל ${one.falls}` })).sort((a, b) => b.sum - a.sum);
    return { list, title: ended.won ? TEXT.won : TEXT.lost, note: tr`גל ${ended.wave} מתוך ${SETTINGS.waves} · נכנסו לעיר ${ended.through}` };
  }
  function stop() { if (on) { on = false; raid.clear(); reds.share('alone'); } show(); }
  const forget = () => { ended = null; tally = new Map(); };

  // ---------- On the screen ----------
  const box = document.getElementById('battle'), title = box.querySelector('b'), bar = box.querySelector('i'), words = box.querySelector('span'), message = document.getElementById('message');
  function show() {
    document.body.classList.toggle('guard', on);
    if (!on) return;                                                 // the dogfight uses the same box
    const { wave, through } = reds.state, safe = Math.max(0, 1 - through / SETTINGS.limit), a = tr`גל ${Math.max(1, wave)} מתוך ${SETTINGS.waves}`, b = tr`נכנסו לעיר ${through} מתוך ${SETTINGS.limit}`;
    box.hidden = false; box.classList.remove('late');
    if (title.textContent !== a) title.textContent = a; if (words.textContent !== b) words.textContent = b;
    bar.style.transform = `scaleX(${safe.toFixed(3)})`; box.dataset.state = safe < 0.35 ? 'low' : 'ok';
  }

  return {
    SETTINGS, TEXT, begin, shot, put, fell, again, launched, heard, news, update, finish, results, stop, forget, hello, learn: learnAll, past, sync() {},
    score: (id) => { const one = tally.get(id); return tr`${one ? one.boats + one.drones + one.people : 0} נעצרו`; },
    get on() { return on; }, get round() { return round; }, get left() { return 0; }, get dead() { return dead > 0; }, get host() { return host; }
  };
};
