// Flying with friends: the room, its code, who is in it, and the window for all this. The other planes are drawn in mates.js.
// One player is the host: he opened the room and starts the flight. If he leaves, the one with the smallest id takes over,
// and because every browser works this out by itself, all of them agree.
window.createRoom = function createRoom(parts) {
  'use strict';
  const { net, plane, fly, leave: left, heard, gone, tell, prepare, battle } = parts;    // battle: the game that was chosen, see duel.js and guard.js

  // ---------- All settings ----------
  const SETTINGS = {
    most: 4,                       // players in a room
    beat: 1.6, beatFlying: 3,      // seconds between "I am here"
    quiet: 6.5,                    // without a word for so long: out of the list before the flight
    deaf: 5,                       // the host is silent for so long during the flight: somebody else takes over
    gone: 20,                      // the same during the flight
    find: 4,                       // seconds to look for a room, after the server answered
    server: 12,                    // seconds to look for the server
    back: 600,                     // seconds: a page that was loaded again returns to its room
    site: 'https://orivil99-prog.github.io/flight-simulator/',   // where friends find the game, for a link from a file on this computer
    colors: ['#ffd21a', '#4fc8ff', '#ff86dc', '#86f58c']
  };
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', NAME = 'flight-simulator-name', ROOM = 'flight-simulator-room';
  const TEXT = {
    code: tr`קוד של חדר הוא ארבע אותיות באנגלית`, none: (code) => tr`לא נמצא חדר ${code}. כדאי לבדוק את הקוד, ושהחלון של מי שפתח את החדר עדיין פתוח`,
    full: tr`החדר מלא: יש בו כבר ארבעה שחקנים`, wire: tr`הדפדפן הזה לא תומך במשחק עם חברים. כדאי לנסות Chrome או Edge`,
    off: tr`אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב`, connecting: tr`מתחבר לשרת...`, broken: tr`החיבור נותק. מתחברים שוב...`, back: tr`החיבור חזר`,
    invite: (code, link) => tr`בואו לטוס איתי מעל תל אביב! ✈️\nקוד החדר: ${code}\n${link}\n(צריך מחשב עם מקלדת)`,
    looking: tr`מחפש את החדר...`, here: (name) => tr`${name} בחדר`, away: (name) => tr`${name} יצא מהחדר`
  };
  const now = () => performance.now() / 1000;
  const random = (length, letters) => Array.from({ length }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  const clean = (name) => String(name ?? '').replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12);
  const keep = (store, key, value) => { try { if (value === undefined) return store().getItem(key); store().setItem(key, value); } catch { /* not saved */ } return null; };
  const tab = () => sessionStorage, always = () => localStorage;

  // ---------- Who is here ----------
  // state: out, joining (looking for the room), lobby (waiting), flying.
  let state = 'out', id = '', code = '', host = '', game = 'duel', term = 0, since = 0, beatAt = 0, names = '';
  const players = new Map();                                        // the others: { name, plane, seen, born, flying }
  const ids = () => [id, ...players.keys()].sort();
  const color = (who) => SETTINGS.colors[Math.max(0, ids().indexOf(who)) % SETTINGS.colors.length];
  // Two players with the same name get a number.
  function nameOf(who) {
    const base = (one) => (one === id ? myName() : players.get(one)?.name) || tr`טייס`, name = base(who);
    const same = ids().filter((one) => base(one) === name);
    return same.length > 1 ? `${name} ${same.indexOf(who) + 1}` : name;
  }
  function beat(ask = 0) {
    beatAt = now();
    net.send('me', { n: myName(), m: plane(), h: host, g: game, y: term, s: state === 'flying' ? 1 : 0, q: ask, i: host === id ? ids() : 0, o: over, z: host === id && over && state === 'lobby' ? battle().past() : 0, l: host === id && state === 'flying' ? Math.round(battle().left) : 0 });
  }

  // again: this page was loaded again. If nobody is left in the room, it is opened again.
  let again = false, reached = false;
  function enter(theCode, open, back = false) {
    if (state !== 'out') leave();
    code = theCode; id = id || keep(tab, 'flight-simulator-id') || '';
    if (!/^[a-z0-9]{6}$/.test(id)) id = random(6, 'abcdefghijkmnpqrstuvwxyz23456789');
    keep(tab, 'flight-simulator-id', id);
    if (!net.join(code, id)) { warn(TEXT.wire); return; }
    battle().forget(); over = 0; term = 0;
    again = back; reached = false;
    players.clear(); state = open ? 'lobby' : 'joining'; host = open ? id : ''; since = now();
    warn(net.ready ? (open ? '' : TEXT.looking) : TEXT.connecting); beat(1); draw(); remember();
  }
  // Loading the page again must not lose the room.
  function remember() {
    keep(tab, ROOM, code ? JSON.stringify([code, Date.now()]) : '');
    try { const url = new URL(location.href); if (code) url.searchParams.set('room', code); else url.searchParams.delete('room'); history.replaceState(null, '', url); } catch { /* a file on this computer */ }
  }
  net.opened = () => {
    const first = !reached; reached = true;
    if (state === 'joining') since = now();
    if (first) warn(state === 'joining' ? TEXT.looking : ''); else { warn(''); if (state === 'flying') tell(TEXT.back, 2); }
    for (const one of players.values()) one.seen = now();           // they were not silent, I did not hear
    beat(1); draw();
  };
  net.closed = (was) => { if (was) { warn(TEXT.broken); if (state === 'flying') tell(TEXT.broken, 6); } draw(); };
  function leave(why = '', stay = false) {
    if (state === 'out') return;
    const flew = state === 'flying';
    net.send('bye'); net.leave();
    state = 'out'; players.clear(); host = code = '';
    if (flew) left();
    if (!stay) remember();
    warn(why); draw();
  }
  // The host chooses the game: a dogfight, defending the city together, or attacking the enemy land together.
  const GAMES = { duel: [tr`קרב אוויר`, tr`כל אחד לעצמו: ראשון ל־10 הפלות, או מי שמוביל אחרי 8 דקות`, tr`להתחיל קרב`, tr`קרב נוסף`], guard: [tr`הגנה משותפת`, tr`קבוצה אחת נגד האדומים: לעצור 5 גלים של סירות וכטב"מים, לפני ש־40 נכנסים לעיר. כטב"ם שמגיע נחשב כמו 3`, tr`להתחיל להגן`, tr`להגן שוב`],
    attack: [tr`תקיפה משותפת`, tr`קבוצה אחת נגד ארץ האויב: ממריאים מהמשחתת ומשמידים יחד את היעדים שפתוחים אצל מי שפתח את החדר`, tr`להתחיל תקיפה`, tr`לתקוף שוב`],
    desert: [tr`בסיס הטילים`, tr`תקיפה משותפת במדבר: שישה יעדים, קניון, ובסוף בסיס טילים שצריך לעצור לפני השיגור`, tr`להתחיל תקיפה`, tr`לתקוף שוב`] };
  function choose(wanted, mine = true) {
    if (!Object.hasOwn(GAMES, wanted) || wanted === game || state === 'flying' || (mine && host !== id)) return;
    if (mine && parts.locked?.(wanted)) { warn(parts.locked(wanted)); return; } if (mine) warn('');
    battle().forget(); game = wanted; battle().forget(); over = 0;
    if (mine) beat(); draw();
  }
  function start() {
    if (state !== 'lobby' || host !== id || !net.ready) return;
    if (parts.locked?.(game)) { warn(parts.locked(game)); return; }
    const news = { i: ids(), g: game, y: term, r: Math.floor(Date.now() / 1000), l: battle().SETTINGS.minutes * 60 };
    net.send('start', news); take(news);
  }
  function take(news) { state = 'flying'; toggle(false); fly(news); beat(); draw(); }
  // The battle is over: everybody is back in the room, and sees the results.
  let over = 0;
  function finish() {
    if (state !== 'flying') return;
    over = battle().round; state = 'lobby'; since = now(); left(); beat(); toggle(true);
  }
  function forget(who) {
    const name = nameOf(who);
    players.delete(who); gone(who);
    if (state === 'flying') tell(TEXT.away(name), 3);
    draw();
  }

  net.clash = () => {                                               // a copied window has the same id: the newer one takes another
    if (state !== 'joining') { beat(); return; }
    id = ''; keep(tab, 'flight-simulator-id', ''); const wanted = code; state = 'out'; net.leave(); enter(wanted, false);
  };
  net.on('me', (d, from) => {
    let one = players.get(from);
    if (!one) {
      if (players.size + 1 >= SETTINGS.most) { if (host === id) net.send('full', { to: from }); return; }
      players.set(from, one = { born: now() });
      if (state === 'flying') setTimeout(() => players.has(from) && tell(TEXT.here(nameOf(from)), 3), 0);
    }
    one.name = clean(d.n); one.plane = Object.hasOwn(PLANES, d.m) ? d.m : 'jet'; one.seen = now(); one.flying = !!d.s; one.leads = d.h === from;
    if (state === 'joining') { state = 'lobby'; since = now(); host = typeof d.h === 'string' ? d.h : from; warn(''); }
    if (from === host && d.l > 0 && state === 'flying') battle().sync(d.l);
    if (d.h === from && host !== from) {                            // somebody says that he is the host
      const his = Number.isInteger(d.y) ? d.y : 0;                  // the later one is right: he took over while the other was silent
      if (his > term || (his === term && (from < host || (host !== id && !players.get(host)?.leads)))) { host = from; term = his; } else if (host === id) beat();
    }
    if (from === host) { if (state === 'lobby' && d.g) choose(d.g, false); if (d.y > term && d.y < 1e6) term = d.y; }
    if (from === host && Array.isArray(d.i)) for (const who of [...players.keys()]) if (!d.i.includes(who) && now() - players.get(who).born > 4) forget(who);
    if (state === 'lobby') prepare([...players.values()].map((other) => other.plane));
    if (state === 'flying' && from === host && !d.s && d.o && d.o === battle().round) { battle().learn(d.z); battle().finish(false); }    // I did not hear the end
    if (d.q) beat();
    if (host === id && state === 'flying' && !d.s) net.send('start', { i: ids(), to: from, g: game, y: term, r: battle().round, l: battle().left, z: battle().past() });   // he came late, or did not hear the start
    draw();
  });
  net.on('start', (d, from) => { if (state === 'lobby' && from === host && (!d.to || d.to === id) && Number.isInteger(d.r) && d.r !== over) { choose(d.g, false); take(d); } });
  net.on('full', (d) => { if (d.to === id && state !== 'flying' && now() - since < 8) leave(TEXT.full); });
  net.on('bye', (d, from) => { if (players.has(from)) forget(from); });
  net.on('p', (d, from) => {
    const one = players.get(from);
    if (!one) { if (state === 'flying' && now() - beatAt > 1) beat(1); return; } // I do not know him yet: who is here?
    one.seen = now(); one.flying = true;
    if (state === 'flying' || state === 'lobby') heard(d, from);
  });

  setInterval(() => {
    if (state === 'out') return;
    const t = now();
    if (!reached && t - since > SETTINGS.server) { leave(TEXT.off); return; }
    if (!net.ready) return;                                          // connecting: nobody is silent, I just do not hear
    if (state === 'joining') { if (t - since > SETTINGS.find) { const wanted = code; if (again) enter(wanted, true); else leave(TEXT.none(wanted)); } else if (t - beatAt > 1) beat(1); return; }
    for (const [who, one] of [...players]) if (t - one.seen > (state === 'flying' ? SETTINGS.gone : SETTINGS.quiet)) forget(who);
    // The host is silent: the next one takes over (in the attack on the city everybody waits for him).
    const silent = (who) => who !== id && t - (players.get(who)?.seen ?? -1e6) > SETTINGS.deaf;
    if (host !== id && t - since > 2 && (!players.has(host) || (state === 'flying' && silent(host)))) { host = ids().filter((who) => !silent(who))[0]; if (host === id) { term++; beat(); } draw(); }
    if (t - beatAt > (state === 'flying' ? SETTINGS.beatFlying : SETTINGS.beat)) beat();
  }, 400);
  addEventListener('pagehide', () => { if (code) keep(tab, ROOM, JSON.stringify([code, Date.now()])); leave('', true); });

  // ---------- The window ----------
  const box = document.getElementById('friends'), find = (name) => box.querySelector('#friends-' + name);
  const [door, inside, nameBox, codeBox, warning, bigCode, list, startButton, waiting, copy] = ['door', 'inside', 'name', 'code', 'warning', 'big', 'list', 'start', 'waiting', 'copy'].map(find);
  const crew = document.getElementById('crew');
  let open = false;
  nameBox.value = clean(keep(tab, NAME) || keep(always, NAME));
  const myName = () => clean(nameBox.value);
  const warn = (words) => { warning.textContent = words; warning.hidden = !words; };
  const link = () => { const url = new URL(location.protocol === 'file:' && !net.local ? SETTINGS.site : location.href); url.search = `?room=${code}${net.local ? '&local' : ''}`; url.hash = ''; return url.href; };
  // A row for every player: a dot in his color, his name, and what he does.
  function rows(parent, more) {
    parent.replaceChildren(...ids().map((who) => {
      const row = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('b'), words = document.createElement('span');
      row.dataset.who = who; dot.style.background = color(who); name.textContent = nameOf(who); words.textContent = more(who);
      row.append(dot, name, words); return row;
    }));
  }
  function draw() {
    const out = state === 'out' || state === 'joining', mine = host === id;
    door.hidden = !out; inside.hidden = out; crew.hidden = out;
    if (out) { names = ''; return; }
    bigCode.textContent = code; find('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(TEXT.invite(code, link() + '&s=wa'));
    rows(list, (who) => [PLANES[who === id ? plane() : players.get(who).plane].name, who === host && tr`פתח את החדר`, who === id && tr`אני`].filter(Boolean).join(' · '));
    const result = state === 'lobby' ? battle().results() : null, table = find('results');
    table.hidden = !result; if (result) score(table, result);
    startButton.textContent = GAMES[game][result ? 3 : 2];
    for (const button of find('games').children) { button.setAttribute('aria-pressed', button.dataset.game === game); button.disabled = !mine || state !== 'lobby'; }
    find('about').textContent = GAMES[game][1];
    startButton.hidden = state !== 'lobby' || !mine; startButton.disabled = !players.size || !net.ready;
    waiting.textContent = state === 'flying' ? tr`המשחק מתנהל עכשיו` : !mine ? tr`מחכים שמי שפתח את החדר יתחיל` : players.size ? '' : tr`מחכים לחברים. שולחים להם את הקוד או את הקישור`;
    waiting.hidden = !waiting.textContent;
    find('back').textContent = state === 'flying' ? tr`חזרה לטיסה (Esc)` : tr`לטוס לבד בינתיים (Esc)`;
    crewList(parts.status);
  }
  function score(table, { title, note, list: places }) {
    const more = document.createElement('p'); more.className = 'small'; more.textContent = note || ''; more.hidden = !note;
    const head = document.createElement('h2'), lines = document.createElement('ol');
    head.textContent = title;
    lines.replaceChildren(...places.map((one) => {
      const row = document.createElement('li'), dot = document.createElement('i'), name = document.createElement('b'), words = document.createElement('span');
      dot.style.background = one.color; name.textContent = one.name; words.textContent = one.words;
      row.append(dot, name, words); return row;
    }));
    table.replaceChildren(head, more, lines);
  }
  // The small list on the screen. status(who): a word about somebody, for example that he stopped.
  function crewList(status) {
    if (state !== 'lobby' && state !== 'flying') return;
    const words = JSON.stringify(ids().map((who) => [who, nameOf(who), status(who)]));
    if (words === names) return;
    names = words; const title = document.createElement('p'), items = document.createElement('ul');
    title.textContent = tr`חדר ${code}`; rows(items, status); crew.replaceChildren(title, items);
  }
  function toggle(on = !open) {
    open = on; box.hidden = !on;
    if (on) { draw(); if (state === 'out') (nameBox.value ? codeBox : nameBox).focus(); } else if (document.activeElement) document.activeElement.blur();
  }
  const saveName = () => { keep(tab, NAME, myName()); keep(always, NAME, myName()); };
  nameBox.addEventListener('change', saveName);
  function join() {
    const wanted = codeBox.value.trim().toUpperCase(); saveName();
    if (wanted.length === 4 && [...wanted].every((letter) => LETTERS.includes(letter))) enter(wanted, false); else warn(TEXT.code);
  }
  find('open').addEventListener('click', () => { saveName(); enter(random(4, LETTERS), true); });
  find('join').addEventListener('click', join);
  codeBox.addEventListener('keydown', (event) => { if (event.key === 'Enter') join(); });
  nameBox.addEventListener('keydown', (event) => { if (event.key === 'Enter' && codeBox.value) join(); });
  for (const button of find('games').children) button.addEventListener('click', () => choose(button.dataset.game));
  startButton.addEventListener('click', start);
  find('out').addEventListener('click', () => leave());
  find('back').addEventListener('click', () => toggle(false));
  find('close').addEventListener('click', () => toggle(false));
  copy.addEventListener('click', async () => {
    const url = link(), field = find('link');
    try { await navigator.clipboard.writeText(url); copy.textContent = tr`הקישור הועתק`; } catch { field.hidden = false; field.value = url; field.select(); }
    setTimeout(() => { copy.textContent = tr`העתקת קישור`; }, 2000);
  });
  function key(event) { if (event.code === 'Escape' && !event.repeat) { event.preventDefault(); toggle(false); } }

  // Loaded again in the middle: straight back into the room.
  let saved = null; try { saved = JSON.parse(keep(tab, ROOM) || 'null'); } catch { /* nothing saved */ }
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload' && Array.isArray(saved) && /^[A-Z]{4}$/.test(saved[0]) && Date.now() - saved[1] < SETTINGS.back * 1000;
  if (reload) setTimeout(() => { toggle(true); enter(saved[0], false, true); }, 0);
  // An invitation: the code is already written.
  const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 4);
  if (invited && !reload) { codeBox.value = invited; door.classList.add('invited'); setTimeout(() => toggle(true), 0); }

  return {
    SETTINGS, clean, choose, draw, finish, toggle, key, enter, leave, start, ids, color, nameOf, crewList, players,
    get open() { return open; }, get state() { return state; }, get flying() { return state === 'flying'; }, get id() { return id; }, get host() { return host; }, get code() { return code; }, get game() { return game; }, get term() { return term; },
    get place() { return Math.max(0, ids().indexOf(id)); }          // my place on the runway
  };
};
