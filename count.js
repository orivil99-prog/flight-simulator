// Who played: one short line for every visit, flight and failure, sent to the owner's private list (see database/who-played.sql).
// The key here may only add lines. Nobody can read, change or delete with it. If the counting fails, the game goes on and says nothing.
// Kept: the name that was written, a random sign of this browser, computer or phone, where the visit came from, and the flights. No address, mail or place.
{
  const SITE = 'orivil99-prog.github.io', URL_OF = 'https://jfrkikyxekzipihmcahv.supabase.co/rest/v1/hits', KEY = 'sb_publishable_dpRGYzGRcCEeGf62kWTKIA_bLU9hwhH';
  const SETTINGS = { leave: 5, wait: 8 };             // seconds: a shorter part of a flight is not reported when the page is hidden; after an error, how long the game may still come up
  const agent = navigator.userAgent, phone = matchMedia('(pointer: coarse)').matches, inapp = /FBAN|FBAV|FB_IAB|Instagram/.test(agent);
  const store = (key, make) => { try { let value = localStorage.getItem(key); if (!value && make) localStorage.setItem(key, value = make()); return value; } catch { return null; } };
  const query = new URLSearchParams(location.search), from = document.referrer || '';
  const first = !store('flight-simulator-seen'); store('flight-simulator-seen', () => '1');
  const pid = store('flight-simulator-browser', () => Math.random().toString(36).slice(2, 14));
  const source = (() => {
    const mark = (query.get('s') || '').toLowerCase(); if (['wa', 'fb', 'ig', 'tg', 'mail'].includes(mark)) return mark;
    let host = ''; try { host = new URL(from).hostname; } catch { /* came straight here */ }
    if (query.has('fbclid') || /(^|\.)(facebook\.com|fb\.me|fb\.com)$/.test(host)) return 'fb';
    if (/(^|\.)instagram\.com$/.test(host)) return 'ig';
    if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return 'wa';
    if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google';
    if (inapp) return /Instagram/.test(agent) ? 'ig' : 'fb';
    return host && host !== location.hostname ? 'other' : 'direct';
  })();
  // The mark was read: a friend who copies the address must not carry it on.
  if (query.has('s')) try { const url = new URL(location.href); url.searchParams.delete('s'); history.replaceState(null, '', url); } catch { /* a file on this computer */ }

  // Only from the real site. Not from this computer, not from tests, and not from a browser that the owner took out.
  const counts = () => location.hostname === SITE && !navigator.webdriver && !/Headless/.test(agent) && !query.has('nostat') && !store('flight-simulator-nostat');
  const whole = (n, most) => Math.min(most, Math.max(0, Math.round(n) || 0));
  function hit(ev, more = {}) {
    try {
      const name = (store('flight-simulator-name') || '').trim().slice(0, 12), row = { ev, first, dev: phone ? 'phone' : 'desk', src: source, app: inapp };
      if (pid) row.pid = pid.slice(0, 16); if (name) row.name = name; Object.assign(row, more);
      if (row.sec !== undefined) row.sec = Math.min(199999, Math.max(0, Math.round(row.sec * 10) / 10 || 0));
      if (Array.isArray(window.__stat)) { window.__stat.push(row); return; }      // a test looks at the lines instead of sending them
      if (!counts()) return;
      fetch(URL_OF, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) }).catch(() => {});
    } catch { /* the game is more important */ }
  }

  // ---------- The game did not come up ----------
  let up = false, wrong = '', hidden = document.hidden;
  const system = () => [/Windows NT [\d.]+|Mac OS X [\d_]+|Android [\d.]+|iPhone OS [\d_]+|CrOS \S+|Linux/, /(Edg|OPR|Firefox|Chrome|Version)\/[\d.]+/].map((one) => (agent.match(one) || [''])[0]).join(' ').trim().slice(0, 80);
  function failed(text) {
    if (up || wrong) return; wrong = String(text || 'error').split('\n')[0].replace(/(https?|file|blob):\S+/g, '').trim().slice(0, 240) || 'error';
    setTimeout(() => { if (!up) hit('fail', { sec: performance.now() / 1000, err: wrong, ua: system() }); }, SETTINGS.wait * 1000);
  }
  addEventListener('error', (event) => failed(event.target && event.target.src ? 'missing ' + event.target.src.split('/').pop().split('?')[0] : event.message), true);
  addEventListener('unhandledrejection', (event) => failed(event.reason && event.reason.message || event.reason));
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = true; });

  // ---------- The flights ----------
  // now(): { air, crashed, mode, team, wave, money }. A flight begins in the air and ends with a crash or a new flight. With friends the whole game is one flight.
  window.createCount = function createCount(now) {
    let on = false, team = false, mode = '', time = 0, told = 0, wave = 0, cash = 0, purse = 0;
    const report = (ev) => { hit(ev, { mode, sec: time, play: whole(time - told, 199999), cash: whole(cash, 99999999), ...(wave ? { score: whole(wave, 9999) } : null) }); told = time; };
    const end = () => { if (on) report('end'); on = false; };
    const leaving = () => { if (on && time - told >= SETTINGS.leave) report('leave'); };
    addEventListener('pagehide', leaving); document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); });
    requestAnimationFrame(() => {
      up = true; let again = false; try { again = !!sessionStorage.getItem('flight-simulator-visit'); sessionStorage.setItem('flight-simulator-visit', '1'); } catch { /* not saved */ }
      if (!again) hit('visit', hidden ? {} : { sec: performance.now() / 1000 });      // another language or a reload is not a new visit
    });
    return {
      again() { if (!team) end(); },                  // a new flight from the start
      update(dt) {
        const d = now();
        if (on && d.mode !== mode) end();
        if (!on) { if (!d.air) return; ({ mode, team } = d); on = true; time = told = wave = cash = 0; purse = d.money; hit('start', { mode }); }
        time += dt; wave = Math.max(wave, d.wave); if (d.money > purse) cash += d.money - purse; purse = d.money;      // what was bought is not a loss
        if (d.crashed && !team) end();
      }
    };
  };
}
