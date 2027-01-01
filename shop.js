// The shop: money buys better missiles, turbo and radar. The game stands still while it is open.
window.createShop = function createShop(parts) {
  'use strict';
  const { night, ops, missiles, turbo, radar, money, hangar, landing, restart, gun, gunship, threat, arsenal } = parts;   // arsenal: a function

  // ---------- All prices and levels ----------
  // levels: the first one is what every pilot starts with. prices: from each level to the next.
  // set: changes only the values in the settings of the missiles, the turbo or the radar.
  const carried = (n) => Math.round(n * hangar.spec.stock);          // every plane carries a different number
  const UPGRADES = [
    { id: 'ammo', name: tr`יותר טילים ברצף`, levels: [1, 2, 3, 4, 6, 8], prices: [300, 600, 1000, 1900, 6000],
      say: (n) => (n > 1 ? tr`${n} טילים` : tr`טיל אחד`), set: (n) => { missiles.SETTINGS.ammo = Math.max(n, hangar.spec.ready || 0); } },
    { id: 'reload', name: tr`טעינה מהירה`, levels: [6, 4.5, 3.5, 2.5, 1.8, 1.3], prices: [250, 500, 900, 1700, 5500],
      say: (s) => tr`${s} שניות לטיל`, set: (s) => { missiles.SETTINGS.reload = s * hangar.spec.reload; } },
    { id: 'turbo', name: tr`טורבו ארוך`, levels: [4, 5.5, 7, 9, 12, 16], prices: [200, 400, 800, 1600, 5000],
      say: (s) => tr`${s} שניות`, set: (s) => { turbo.SETTINGS.lasts = s; } },
    { id: 'radar', name: tr`מכ"ם משופר`, prices: [250, 550, 1300],
      levels: [{ range: 4000, sweep: 2 }, { range: 6000, sweep: 1.6 }, { range: 8000, sweep: 1.25 }, { range: 12000, sweep: 1, heights: true }],
      say: ({ range, heights }) => tr`${range / 1000} ק"מ${heights ? tr` + גבהים` : ''}`, set: ({ range, sweep, heights = false }) => Object.assign(radar.SETTINGS, { range, sweep, heights }) },
    { id: 'stock', name: tr`מלאי טילים גדול`, levels: [8, 12, 16, 24, 36, 50], prices: [250, 500, 900, 1800, 5500],
      say: (n) => (carried(n) ? tr`${carried(n)} טילים על המטוס` : tr`${n} טילים (לא במטוס הזה)`), set: (n) => { missiles.SETTINGS.stock = carried(n); } },
    // hits: how much one bullet takes; rate: bullets a second (the same number of seconds to shoot: more bullets on the plane).
    { id: 'gun', name: tr`מקלע חזק`, about: tr`כל כדור פוגע חזק יותר, והירי מהיר יותר`, prices: [400, 800, 1400, 2600, 8000],
      levels: [{ power: 1, rate: 1 }, { power: 1.2, rate: 1.1 }, { power: 1.4, rate: 1.2 }, { power: 1.6, rate: 1.3 }, { power: 1.8, rate: 1.4, blast: true }, { power: 2.1, rate: 1.5, blast: true }],
      say: ({ power, rate, blast }) => (power === 1 ? tr`נזק רגיל` : tr`נזק ${percent(power)}, קצב ${percent(rate)}${blast ? tr`, וכדורים שמתפוצצים` : ''}`), set: ({ power, rate, blast = false }) => { Object.assign(hangar.load, { power, rate, blast }); hangar.tune(); } },
    { id: 'armor', name: tr`מיגון`, about: tr`פחות נזק מכל פגיעה. המטוס קצת כבד יותר ופונה טיפה לאט`, prices: [400, 800, 1300, 2400, 7500],
      levels: [{ armor: 1, weight: 1 }, { armor: 0.88, weight: 0.985 }, { armor: 0.76, weight: 0.97 }, { armor: 0.63, weight: 0.955 }, { armor: 0.5, weight: 0.94 }, { armor: 0.42, weight: 0.94 }],
      say: ({ armor, weight }) => (armor === 1 ? tr`בלי מיגון נוסף` : tr`${Math.round(100 - armor * 100)}% פחות נזק, פנייה איטית ב־${Math.round(100 - weight * 100)}%`), set: ({ armor, weight }) => { Object.assign(hangar.load, { armor, weight }); hangar.tune(); } },
    { id: 'camo', name: tr`הסוואה`, about: tr`ציידים וטילים מגלים אותך רק מקרוב. ירי מגלה אותך לכמה שניות`, prices: [500, 900, 1500, 2900], levels: [0, 1, 2, 3, 4],
      say: (k) => [tr`בלי הסוואה`, tr`צבעי ים, מתגלה מ־1.5 ק"מ`, tr`צבעי לילה, מתגלה מ־1.2 ק"מ`, tr`שחור מט, מתגלה מ־900 מ'`, tr`שחור מט, מתגלה מ־650 מ'`][k], set: (k) => { threat.camo = k; arsenal().colors(painted ? k : 0); } },
    { id: 'flares', name: tr`נורים`, about: tr`X משחרר אורות חמים, וטיל שרודף אחריך הולך אליהם`, prices: [300, 500, 800, 1400], levels: [0, 1, 2, 3, 4],
      say: (k) => { const old = gunship.level; gunship.level = k; const s = gunship.flaring(); gunship.level = old; return s ? tr`מוכנים כל ${s} שניות` : tr`אין נורים`; }, set: (k) => { gunship.level = k; } },
    { id: 'jam', name: tr`משבש מכ"ם`, about: tr`J: ל־8 שניות ציידים מאבדים אותך, וטילים שבדרך מתבלבלים`, prices: [300, 600, 1000, 1900, 5500], levels: [40, 35, 30, 25, 20, 15],
      say: (s) => tr`מוכן כל ${s} שניות`, set: (s) => { arsenal().jammed = s; } },
    { id: 'night', name: tr`ראיית לילה (Y)`, about: tr`רואים בחושך. כל דרגה בהירה ונקייה יותר, והאחרונה מראה אויבים זוהרים`, prices: [1500, 3500, 7000, 12000], levels: [0, 1, 2, 3, 4],
      say: (k) => night.TEXT.levels[k], set: (k) => { night.level = k; } }
  ];
  const percent = (n) => `+${Math.round(n * 100 - 100)}%`;
  // The two pages of upgrades, in the order of their numbers.
  const PAGES = { upgrades: ['turbo', 'radar', 'armor', 'camo', 'flares', 'jam', 'night'], weapons: ['ammo', 'reload', 'stock', 'gun'] }, at = (id) => UPGRADES.findIndex((one) => one.id === id), pageOf = (id) => (PAGES.weapons.includes(id) ? 'weapons' : 'upgrades');
  const ABOUT = { ammo: tr`כמה טילים מוכנים לירי בלי לחכות`, reload: tr`פחות זמן עד שהטיל הבא מוכן`, stock: tr`יותר טילים עד שצריך לנחות`, turbo: tr`רווח מחזיק מהירות גבוהה לזמן ארוך יותר`, radar: tr`המכ"ם רואה רחוק יותר ומתעדכן מהר יותר` };
  const PLACE = 'flight-simulator-upgrades';

  // ---------- What I own, kept in the browser ----------
  const owned = {};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(PLACE)) || {}; } catch { /* nothing saved, or saving is not allowed */ }
  let painted = saved.painted !== false;                             // the colors of the camouflage can be switched off
  for (const { id, levels } of UPGRADES) owned[id] = Number.isInteger(saved[id]) ? Math.min(Math.max(saved[id], 0), levels.length - 1) : 0;
  function apply() {
    for (const { id, levels, set } of UPGRADES) set(levels[owned[id]]);
    missiles.refresh();
    try { localStorage.setItem(PLACE, JSON.stringify({ ...owned, painted })); } catch { /* play without saving */ }
  }

  // ---------- The window ----------
  const dollars = (n) => '$' + n.toLocaleString('en-US');
  const box = document.getElementById('shop'), wallet = box.querySelector('#shop-money'), list = { upgrades: box.querySelector('#shop-cards'), weapons: box.querySelector('#shop-weapons') }, again = box.querySelector('#shop-reset');
  const make = (tag, parent, name = '') => { const e = document.createElement(tag); e.className = name; parent.append(e); return e; };
  const cards = UPGRADES.map((upgrade, i) => {
    const card = make('section', list[pageOf(upgrade.id)]), place = PAGES[pageOf(upgrade.id)].indexOf(upgrade.id); card.style.order = place;
    make('h2', card).textContent = `${place + 1}. ${upgrade.name}`; make('p', card, 'about').textContent = upgrade.about || ABOUT[upgrade.id];
    const steps = make('div', card, 'steps');
    for (let k = 1; k < upgrade.levels.length; k++) make('b', steps);
    const now = make('p', card), next = make('p', card, 'next'), button = make('button', card);
    button.type = 'button';
    button.addEventListener('click', () => buy(i));
    let color = null;
    if (upgrade.id === 'camo') { color = make('button', card, 'extra'); color.type = 'button'; color.addEventListener('click', () => { painted = !painted; apply(); draw(); }); }
    return { card, steps, now, next, button, color };
  });
  // The special weapon of the plane I fly now (see arsenal.js). Only the fleet missile costs money.
  const special = (() => { const card = make('section', list.weapons); card.style.order = 9; make('h2', card).textContent = `${PAGES.weapons.length + 1}. ${tr`נשק מיוחד (Z)`}`; const about = make('p', card, 'about'), now = make('p', card), next = make('p', card, 'next'), button = make('button', card); button.type = 'button'; button.addEventListener('click', () => load()); return { about, now, next, button }; })();
  function load() { const done = arsenal().buy(); if (done) ask(false); draw(); return done; }
  function drawSpecial() {
    const A = arsenal(), { about, now, next, button } = special, weapon = A.WEAPONS[A.kind], { price } = A.SETTINGS.fleet, fleet = A.kind === 'fleet', missing = price - money.amount;
    about.textContent = weapon ? weapon.about : tr`יש רק למיירט הקל, למטוס התקיפה, למטוס הקרב הכבד ולחמקן`;
    now.textContent = weapon ? tr`${weapon.name}: ${A.left} מתוך ${A.most}` : tr`למטוס הזה אין נשק מיוחד`;
    next.textContent = !weapon ? '' : fleet ? tr`טיל אחד בכל פעם. הוא נשאר שלך עד שיורים אותו` : tr`מתמלא בחינם בשדה התעופה`;
    button.hidden = !fleet; button.disabled = A.left > 0 || !landing.parked || missing > 0;
    button.textContent = A.left ? tr`הטיל על המטוס` : !landing.parked ? tr`${dollars(price)}, רק בשדה התעופה` : missing > 0 ? tr`${dollars(price)} (חסר ${dollars(missing)})` : tr`קנייה ב־${dollars(price)}`;
  }
  function draw() {
    wallet.textContent = dollars(money.amount);
    UPGRADES.forEach((upgrade, i) => {
      const { steps, now, next, button, color } = cards[i], level = owned[upgrade.id], price = upgrade.prices[level], missing = price - money.amount;
      [...steps.children].forEach((step, k) => step.classList.toggle('have', k < level));
      now.textContent = tr`עכשיו: ${upgrade.say(upgrade.levels[level])}`;
      next.textContent = price === undefined ? tr`אין יותר טוב מזה` : tr`הבא: ${upgrade.say(upgrade.levels[level + 1])}`;
      button.disabled = price === undefined || missing > 0;
      button.textContent = price === undefined ? tr`מקסימום` : missing > 0 ? tr`${dollars(price)} (חסר ${dollars(missing)})` : tr`קנייה ב־${dollars(price)}`;
      if (color) { color.hidden = !level; color.textContent = painted ? tr`צבע: הסוואה` : tr`צבע: מקורי`; }
    });
    drawSpecial(); drawPlanes(); drawPrizes();
  }
  // ---------- The page of the planes ----------
  const pages = { ...list, planes: box.querySelector('#shop-planes'), prizes: box.querySelector('#shop-prizes') }, tabs = { upgrades: box.querySelector('#tab-upgrades'), weapons: box.querySelector('#tab-weapons'), planes: box.querySelector('#tab-planes'), prizes: box.querySelector('#tab-prizes') }, hint = box.querySelector('#shop-hint');
  let page = 'upgrades';
  function turnTo(name) {
    page = name;
    for (const one in pages) { pages[one].hidden = one !== page; tabs[one].setAttribute('aria-pressed', one === page); }
    draw();
  }
  for (const one in tabs) tabs[one].addEventListener('click', () => turnTo(one));
  // The planes are in groups; the numbers count inside the group that is shown.
  const GROUPS = PLANE_GROUPS, numberOf = (id) => GROUPS.find(({ ids }) => ids.includes(id)).ids.indexOf(id) + 1, groups = make('div', pages.planes, 'groups');
  let group = 0;
  const groupButtons = GROUPS.map(({ name }, i) => { const b = make('button', groups); b.type = 'button'; b.textContent = name; b.addEventListener('click', () => showGroup(i)); return b; });
  function showGroup(i) { group = (i + GROUPS.length) % GROUPS.length; draw(); }
  const mine = () => { group = GROUPS.findIndex(({ ids }) => ids.includes(hangar.id)); };
  const hangarCards = hangar.IDS.map((id, i) => {
    const spec = PLANES[id], card = make('section', pages.planes), canvas = make('canvas', card);
    canvas.width = 420; canvas.height = 250;
    const g = canvas.getContext('2d'), { span, long } = hangar.SHAPES[id];
    g.translate(210, 125); g.rotate(-0.35); hangar.outline(id, g, Math.min(228 / Math.max(span, long), 21), false);
    make('h2', card).textContent = `${numberOf(id)}. ${spec.name}`;
    make('p', card, 'next').textContent = spec.about;
    const bars = make('div', card, 'stats');
    // Armour is counted from the real numbers: a plane without weapons is hit half as much (see threat.js).
    const stats = [...spec.stats, Math.min(1, 0.36 / ((spec.armor || 1) * (spec.stock ? 1 : 0.5)))];
    [tr`מהירות`, tr`זריזות`, tr`טילים`, tr`שריון`].forEach((name, k) => { make('span', bars).textContent = name; make('i', make('b', bars)).style.width = `${stats[k] * 100}%`; });
    const button = make('button', card); button.type = 'button'; button.addEventListener('click', () => take(i));
    card.style.order = numberOf(id);
    return { card, button };
  });
  // The prizes of the commandos: they cannot be bought (see ops.js).
  const prizeIds = Object.keys(ops.PRIZES), prizeCards = prizeIds.map((id, i) => {
    const { name, about } = ops.PRIZES[id], card = make('section', pages.prizes); make('h2', card).textContent = `${i + 1}. ${name}`; make('p', card, 'about').textContent = about;
    const next = make('p', card, 'next'), button = make('button', card); button.type = 'button'; button.addEventListener('click', () => usePrize(i)); return { card, next, button };
  });
  function usePrize(i) { const id = prizeIds[i]; if (!id || !ops.has(id)) return; if (id === 'owl') { mine(); group = GROUPS.findIndex(({ ids }) => ids.includes('owl')); turnTo('planes'); return; } ops.flip(id); draw(); }
  function drawPrizes() {
    prizeIds.forEach((id, i) => {
      const { card, next, button } = prizeCards[i], won = ops.has(id), site = ops.SITES.find((one) => one.prize === id); card.classList.toggle('now', won); card.classList.toggle('locked', !won);
      next.textContent = won ? tr`זכיתם בפרס הזה!` : site ? ops.TEXT.how(site.name) : ops.TEXT.all; button.disabled = !won; button.textContent = !won ? tr`נעול` : id === 'owl' ? tr`לעמוד המטוסים` : ops.works(id) ? ops.TEXT.on : ops.TEXT.off;
    });
  }
  function drawPlanes() {
    const here = landing.parked;
    hint.textContent = page === 'prizes' ? tr`פרסים לא קונים. זוכים בהם במבצעי לוחמים בארץ האויב (U על המשחתת)` : page !== 'planes' ? tr`קונים עם העכבר או עם המספרים. Tab עובר לעמוד הבא`
      : here ? tr`החצים מחליפים קבוצה, והמספרים בוחרים מטוס. Tab חוזר לשיפורים` : tr`קונים ומחליפים מטוס רק בעמידה בשדה התעופה`;
    hint.classList.toggle('stop', page === 'planes' && !here);
    groupButtons.forEach((b, i) => b.setAttribute('aria-pressed', i === group));
    hangar.IDS.forEach((id, i) => {
      const { card, button } = hangarCards[i], { price, award } = PLANES[id], mine = hangar.owned(id), now = hangar.id === id, missing = price - money.amount;
      card.hidden = !GROUPS[group].ids.includes(id);
      card.classList.toggle('now', now);
      button.disabled = now || !here || (!mine && (award || missing > 0));
      button.textContent = now ? tr`המטוס שלך עכשיו` : mine ? (here ? tr`לעלות על המטוס` : tr`שלך. מחליפים בשדה התעופה`) : award ? award : missing > 0 ? tr`${dollars(price)} (חסר ${dollars(missing)})` : here ? tr`קנייה ב־${dollars(price)}` : tr`${dollars(price)}, רק בשדה התעופה`;
    });
  }
  function take(i) {
    const id = hangar.IDS[i];
    if (!id) return false;
    ask(false);
    const done = hangar.owned(id) ? hangar.choose(id) : hangar.buy(id);
    draw();
    return done;
  }
  function buy(i) {
    const upgrade = UPGRADES[i], price = upgrade && upgrade.prices[owned[upgrade.id]];
    if (price === undefined || price > money.amount) return false;
    ask(false);
    money.change(-price);
    owned[upgrade.id]++;
    const { ammo, stock } = missiles.SETTINGS, bullets = gun.SETTINGS.ammo;
    apply();
    missiles.add(missiles.SETTINGS.ammo - ammo, missiles.SETTINGS.stock - stock); gun.ammo += Math.max(0, gun.SETTINGS.ammo - bullets);   // new places come with missiles in them
    draw();
    return true;
  }

  // Start over: asks first, inside the window.
  function ask(on) {
    again.textContent = '';
    const button = (text, action) => { const b = make('button', again); b.type = 'button'; b.textContent = text; b.addEventListener('click', action); };
    if (!on) { button(tr`התחלה מחדש`, () => ask(true)); return; }
    make('span', again).textContent = tr`למחוק את כל הכסף, השיפורים והמטוסים?`;
    button(tr`כן, להתחיל מחדש`, () => {
      money.change(-money.amount); painted = true; arsenal().clear(); ops.forget();
      for (const id in owned) owned[id] = 0;
      const changed = hangar.clear();
      apply(); ask(false);
      if (changed) restart();                                       // back to the yellow jet, on the runway
      draw();
    });
    button(tr`לא`, () => ask(false));
  }

  let open = false;
  function toggle(on = !open) {
    open = on; box.hidden = !on;
    if (on) { ask(false); mine(); turnTo(page); } else if (document.activeElement) document.activeElement.blur(); // or Space would press the last button
  }
  box.querySelector('#shop-close').addEventListener('click', () => toggle(false));

  // Every key goes here first while the shop is open.
  function key(event) {
    const number = /^(?:Digit|Numpad)([0-9])$/.exec(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyE' || event.code === 'Escape') toggle(false);
    else if (event.code === 'Tab') { event.preventDefault(); const all = Object.keys(tabs); turnTo(all[(all.indexOf(page) + (event.shiftKey ? all.length - 1 : 1)) % all.length]); }
    else if (page === 'planes' && (event.code === 'ArrowLeft' || event.code === 'ArrowRight')) { event.preventDefault(); showGroup(group + ((event.code === 'ArrowLeft') === (language.dir === 'rtl') ? 1 : -1)); }
    else if (number && page === 'planes') { const id = GROUPS[group].ids[+number[1] - 1]; if (id) take(hangar.IDS.indexOf(id)); }
    else if (number && page === 'prizes') usePrize(+number[1] - 1);
    else if (number) { const name = PAGES[page][+number[1] - 1]; if (name) buy(at(name)); else if (page === 'weapons' && +number[1] === PAGES.weapons.length + 1) load(); }
  }

  return { UPGRADES, PAGES, load, apply, take, turnTo, showGroup, get group() { return group; }, get page() { return page; }, toggle, key, buy, owned, get open() { return open; } };
};
