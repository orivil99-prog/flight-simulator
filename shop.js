// The shop: money buys better missiles, turbo and radar. The game stands still while it is open.
window.createShop = function createShop(parts) {
  'use strict';
  const { missiles, turbo, radar, money, hangar, landing, restart } = parts;

  // ---------- All prices and levels ----------
  // levels: the first one is what every pilot starts with. prices: from each level to the next.
  // set: changes only the values in the settings of the missiles, the turbo or the radar.
  const carried = (n) => Math.round(n * hangar.spec.stock);          // every plane carries a different number
  const UPGRADES = [
    { id: 'ammo', name: tr`יותר טילים ברצף`, levels: [1, 2, 3, 4, 6], prices: [300, 600, 1000, 1600],
      say: (n) => (n > 1 ? tr`${n} טילים` : tr`טיל אחד`), set: (n) => { missiles.SETTINGS.ammo = Math.max(n, hangar.spec.ready || 0); } },
    { id: 'reload', name: tr`טעינה מהירה`, levels: [6, 4.5, 3.5, 2.5, 1.8], prices: [250, 500, 900, 1400],
      say: (s) => tr`${s} שניות לטיל`, set: (s) => { missiles.SETTINGS.reload = s * hangar.spec.reload; } },
    { id: 'turbo', name: tr`טורבו ארוך`, levels: [4, 5.5, 7, 9, 12], prices: [200, 400, 800, 1300],
      say: (s) => tr`${s} שניות`, set: (s) => { turbo.SETTINGS.lasts = s; } },
    { id: 'radar', name: tr`מכ"ם משופר`, prices: [250, 550, 1100],
      levels: [{ range: 4000, sweep: 2 }, { range: 6000, sweep: 1.6 }, { range: 8000, sweep: 1.25 }, { range: 12000, sweep: 1, heights: true }],
      say: ({ range, heights }) => tr`${range / 1000} ק"מ${heights ? tr` + גבהים` : ''}`, set: ({ range, sweep, heights = false }) => Object.assign(radar.SETTINGS, { range, sweep, heights }) },
    { id: 'stock', name: tr`מלאי טילים גדול`, levels: [8, 12, 16, 24, 36], prices: [250, 500, 900, 1500],
      say: (n) => (carried(n) ? tr`${carried(n)} טילים על המטוס` : tr`${n} טילים (לא במטוס הזה)`), set: (n) => { missiles.SETTINGS.stock = carried(n); } }
  ];
  const PLACE = 'flight-simulator-upgrades';

  // ---------- What I own, kept in the browser ----------
  const owned = {};
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(PLACE)) || {}; } catch { /* nothing saved, or saving is not allowed */ }
  for (const { id, levels } of UPGRADES) owned[id] = Number.isInteger(saved[id]) ? Math.min(Math.max(saved[id], 0), levels.length - 1) : 0;
  function apply() {
    for (const { id, levels, set } of UPGRADES) set(levels[owned[id]]);
    missiles.refresh();
    try { localStorage.setItem(PLACE, JSON.stringify(owned)); } catch { /* play without saving */ }
  }

  // ---------- The window ----------
  const dollars = (n) => '$' + n.toLocaleString('en-US');
  const box = document.getElementById('shop'), wallet = box.querySelector('#shop-money'), list = box.querySelector('#shop-cards'), again = box.querySelector('#shop-reset');
  const make = (tag, parent, name = '') => { const e = document.createElement(tag); e.className = name; parent.append(e); return e; };
  const cards = UPGRADES.map((upgrade, i) => {
    const card = make('section', list);
    make('h2', card).textContent = `${i + 1}. ${upgrade.name}`;
    const steps = make('div', card, 'steps');
    for (let k = 1; k < upgrade.levels.length; k++) make('b', steps);
    const now = make('p', card), next = make('p', card, 'next'), button = make('button', card);
    button.type = 'button';
    button.addEventListener('click', () => buy(i));
    return { card, steps, now, next, button };
  });
  function draw() {
    wallet.textContent = dollars(money.amount);
    UPGRADES.forEach((upgrade, i) => {
      const { steps, now, next, button } = cards[i], level = owned[upgrade.id], price = upgrade.prices[level], missing = price - money.amount;
      [...steps.children].forEach((step, k) => step.classList.toggle('have', k < level));
      now.textContent = tr`עכשיו: ${upgrade.say(upgrade.levels[level])}`;
      next.textContent = price === undefined ? tr`אין יותר טוב מזה` : tr`הבא: ${upgrade.say(upgrade.levels[level + 1])}`;
      button.disabled = price === undefined || missing > 0;
      button.textContent = price === undefined ? tr`מקסימום` : missing > 0 ? tr`${dollars(price)} (חסר ${dollars(missing)})` : tr`קנייה ב־${dollars(price)}`;
    });
    drawPlanes();
  }
  // ---------- The page of the planes ----------
  const pages = { upgrades: list, planes: box.querySelector('#shop-planes') }, tabs = { upgrades: box.querySelector('#tab-upgrades'), planes: box.querySelector('#tab-planes') }, hint = box.querySelector('#shop-hint');
  let page = 'upgrades';
  function turnTo(name) {
    page = name;
    for (const one in pages) { pages[one].hidden = one !== page; tabs[one].setAttribute('aria-pressed', one === page); }
    draw();
  }
  for (const one in tabs) tabs[one].addEventListener('click', () => turnTo(one));
  const hangarCards = hangar.IDS.map((id, i) => {
    const spec = PLANES[id], card = make('section', pages.planes), canvas = make('canvas', card);
    canvas.width = 420; canvas.height = 250;
    const g = canvas.getContext('2d'), { span, long } = hangar.SHAPES[id];
    g.translate(210, 125); g.rotate(-0.35); hangar.outline(id, g, Math.min(228 / Math.max(span, long), 21), false);
    make('h2', card).textContent = `${i + 1}. ${spec.name}`;
    make('p', card, 'next').textContent = spec.about;
    const bars = make('div', card, 'stats');
    [tr`מהירות`, tr`זריזות`, tr`טילים`].forEach((name, k) => { make('span', bars).textContent = name; make('i', make('b', bars)).style.width = `${spec.stats[k] * 100}%`; });
    const button = make('button', card); button.type = 'button'; button.addEventListener('click', () => take(i));
    return { card, button };
  });
  function drawPlanes() {
    const here = landing.parked;
    hint.textContent = page === 'upgrades' ? tr`קונים עם העכבר או עם המקשים 1 עד 5. Tab עובר למטוסים`
      : here ? tr`בוחרים עם העכבר או עם המקשים 1 עד 9 ו־0. Tab חוזר לשיפורים` : tr`קונים ומחליפים מטוס רק בעמידה בשדה התעופה`;
    hint.classList.toggle('stop', page === 'planes' && !here);
    hangar.IDS.forEach((id, i) => {
      const { card, button } = hangarCards[i], { price } = PLANES[id], mine = hangar.owned(id), now = hangar.id === id, missing = price - money.amount;
      card.classList.toggle('now', now);
      button.disabled = now || !here || (!mine && missing > 0);
      button.textContent = now ? tr`המטוס שלך עכשיו` : mine ? (here ? tr`לעלות על המטוס` : tr`שלך. מחליפים בשדה התעופה`) : missing > 0 ? tr`${dollars(price)} (חסר ${dollars(missing)})` : here ? tr`קנייה ב־${dollars(price)}` : tr`${dollars(price)}, רק בשדה התעופה`;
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
    const { ammo, stock } = missiles.SETTINGS;
    apply();
    missiles.add(missiles.SETTINGS.ammo - ammo, missiles.SETTINGS.stock - stock);   // new places come with missiles in them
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
      money.change(-money.amount);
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
    if (on) { ask(false); turnTo(page); } else if (document.activeElement) document.activeElement.blur(); // or Space would press the last button
  }
  box.querySelector('#shop-close').addEventListener('click', () => toggle(false));

  // Every key goes here first while the shop is open.
  function key(event) {
    const number = /^(?:Digit|Numpad)([0-9])$/.exec(event.code);
    if (event.repeat) return;
    if (event.code === 'KeyE' || event.code === 'Escape') toggle(false);
    else if (event.code === 'Tab') { event.preventDefault(); turnTo(page === 'planes' ? 'upgrades' : 'planes'); }
    else if (number) (page === 'planes' ? take : buy)((+number[1] + 9) % 10);
  }

  return { UPGRADES, apply, take, turnTo, get page() { return page; }, toggle, key, buy, owned, get open() { return open; } };
};
