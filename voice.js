// The intercom between friends in one room, like in a tank:
// N held down = I talk. Nothing pressed = I hear everybody and nobody hears me. L pressed once = my microphone stays open, once more = closed.
// The voice goes straight from one browser to the other (WebRTC). The room (net.js) only carries the first few words that connect them.
// A STUN server tells a browser its address on the internet; it does not hear anything. Some networks do not allow a straight connection, and then it is said on the screen.
window.createVoice = function createVoice(parts) {
  'use strict';
  const { net, room, sound } = parts;
  const SETTINGS = {
    servers: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'],
    hello: 2, gather: 3, slow: 12, lost: 5,            // seconds: to ask again, to look for my addresses, to connect, and without a connection before a new one
    tries: 3, later: 30,                               // after so many tries it is said on the screen, and the next try is later
    loud: 0.012, hang: 0.7,                            // from this loudness somebody is talking, and so many seconds after it
    duck: 0.42, engines: 0.22,                         // the sounds of the game while somebody is talking, and how much of that is left of engines and rotors
    boost: 2.4,                                        // how much louder the voices are than they arrive; a limiter keeps them from being distorted
    note: 6, long: 20000                               // seconds of a message; the longest description that is accepted
  };
  const TEXT = {
    listen: tr`קשר: מאזינים. N לדבר, L פתוח`, talk: tr`משדרים. כולם שומעים`, open: tr`המיקרופון פתוח. L לסגירה`, off: tr`הקשר כבוי. מדליקים בתפריט Esc`,
    ask: tr`מאשרים לדפדפן להשתמש במיקרופון`, ready: tr`המיקרופון מוכן. מחזיקים N ומדברים`,
    none: tr`אין גישה למיקרופון. שומעים את כולם, אבל לא שומעים אותך`, blocked: (name) => tr`אין קשר קולי עם ${name}. הרשת חוסמת`,
    button: (on) => (on ? tr`קשר פנים: פועל` : tr`קשר פנים: כבוי`)
  };
  const PLACE = 'flight-simulator-voice', now = () => performance.now() / 1000;
  const nonce = () => Math.random().toString(36).slice(2, 10);
  let on = true; try { on = localStorage.getItem(PLACE) !== 'off'; } catch { /* not saved */ }
  let held = false, open = false, mic = null, asking = 0, note = '', noteUntil = 0, ducked = false;
  const peers = new Map();                             // who -> { pc, n, sender, audio, tries, next, born, bad, heardAt }
  const here = () => room.state === 'lobby' || room.state === 'flying';
  const talking = () => !!mic && on && here() && (held || open);
  const tell = (words) => { note = words; noteUntil = now() + SETTINGS.note; draw(); };

  // ---------- My microphone ----------
  // It is asked for only when somebody presses N or L, and it is given back when I leave the room.
  function apply() { if (mic) mic.enabled = talking(); draw(); }
  function drop() { asking = 0; held = open = false; if (mic) { mic.onended = null; mic.stop(); mic = null; } for (const one of peers.values()) give(one); }
  const give = (one) => { if (one.sender) one.sender.replaceTrack(mic).catch(() => {}); };
  async function ask(stay) {
    if (asking) return; const mine = asking = Math.random(); draw(); let stream = null;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { /* not allowed, or there is no microphone */ }
    if (asking !== mine || !here()) { stream?.getTracks().forEach((track) => track.stop()); return; }     // I left in the meantime
    asking = 0; const track = stream && stream.getAudioTracks()[0]; if (!track) { held = false; tell(TEXT.none); return; }
    mic = track; mic.enabled = false; mic.onended = () => { drop(); tell(TEXT.none); }; for (const one of peers.values()) give(one);
    if (stay) open = true; else if (!held) tell(TEXT.ready); apply();
  }
  const typing = (event) => event.target instanceof Element && event.target.matches('input:not([type=range]), textarea');
  addEventListener('keydown', (event) => {
    if ((event.code !== 'KeyN' && event.code !== 'KeyL') || event.ctrlKey || event.metaKey || event.altKey || !here() || typing(event)) return;
    event.preventDefault(); if (event.repeat) return; if (!on) { tell(TEXT.off); return; }
    if (event.code === 'KeyN') held = true; else if (mic) open = !open;
    note = ''; if (mic) apply(); else ask(event.code === 'KeyL');
  });
  addEventListener('keyup', (event) => { if (event.code === 'KeyN' && held) { held = false; apply(); } });
  addEventListener('blur', () => { if (held) { held = false; apply(); } });

  // ---------- The connections ----------
  // Between two players the one with the bigger id says hello, and the other one makes the offer. So they never do it both at once.
  const calls = (who) => room.id > who;
  function shut(one) { if (one.pc) { one.pc.ontrack = null; one.pc.close(); one.pc = null; } if (one.strong) { one.strong.forEach((node) => node.disconnect()); one.strong = null; } if (one.audio) { one.audio.pause(); one.audio.srcObject = null; one.audio = null; } one.sender = null; one.live = false; one.bad = 0; one.heardAt = -9; }
  function fresh(who, one, n) {
    shut(one); one.n = n; one.born = now(); const pc = one.pc = new RTCPeerConnection({ iceServers: [{ urls: SETTINGS.servers }] });
    pc.ontrack = (event) => {
      if (event.track.kind !== 'audio' || one.pc !== pc) return; const audio = one.audio = new Audio(); audio.srcObject = new MediaStream([event.track]); audio.muted = !on; louder(one); audio.play().catch(() => { /* after the next key, see below */ });
    };
    return pc;
  }
  async function gathered(pc) {
    if (pc.iceGatheringState === 'complete') return;
    await new Promise((done) => { const end = setTimeout(done, SETTINGS.gather * 1000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(end); done(); } }); });
  }
  const good = (d, from) => d.to === room.id && peers.has(from) && typeof d.n === 'string' && /^[a-z0-9]{4,12}$/.test(d.n);
  const written = (d) => typeof d.s === 'string' && d.s.length < SETTINGS.long && /^m=audio /m.test(d.s) && !/^m=(?!audio )/m.test(d.s);      // sound only
  const say = (kind, who, one) => net.send(kind, { to: who, n: one.n, s: one.pc.localDescription.sdp });
  net.on('vh', async (d, from) => {
    if (!here() || !good(d, from) || calls(from)) return; const one = peers.get(from);
    if (one.pc && one.n === d.n) { if (one.said && !one.live && now() - one.said > 4) { one.said = now(); say('vo', from, one); } return; }
    if (now() - (one.made ?? -9) < 1) return; one.made = now(); one.tries++; one.said = 0;
    const pc = fresh(from, one, d.n);
    try { one.sender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; give(one); await pc.setLocalDescription(); await gathered(pc); if (one.pc !== pc) return; one.said = now(); say('vo', from, one); } catch { if (one.pc === pc) shut(one); }
  });
  net.on('vo', async (d, from) => {
    if (!here() || !good(d, from) || !written(d) || !calls(from)) return; const one = peers.get(from); if (d.n !== one.n) return;
    if (one.pc) { if (one.said) say('va', from, one); return; }
    const pc = fresh(from, one, d.n); one.said = 0;
    try {
      await pc.setRemoteDescription({ type: 'offer', sdp: d.s }); const line = pc.getTransceivers()[0]; line.direction = 'sendrecv'; one.sender = line.sender; give(one);
      await pc.setLocalDescription(); await gathered(pc); if (one.pc !== pc) return; one.said = now(); say('va', from, one);
    } catch { if (one.pc === pc) again(one); }
  });
  net.on('va', async (d, from) => {
    if (!here() || !good(d, from) || !written(d) || calls(from)) return; const one = peers.get(from);
    if (d.n !== one.n || !one.pc || one.pc.signalingState !== 'have-local-offer') return;
    try { await one.pc.setRemoteDescription({ type: 'answer', sdp: d.s }); } catch { /* the other side starts again */ }
  });
  function again(one) { shut(one); one.n = nonce(); one.tries++; one.next = now() + (one.tries >= SETTINGS.tries ? SETTINGS.later : 0.5); }

  function tick() {
    const t = now(), all = here() ? [...room.players.keys()] : [];
    if (!all.length && !here() && (mic || asking || held || open)) { drop(); note = ''; }
    for (const [who, one] of peers) if (!all.includes(who)) { shut(one); peers.delete(who); }
    for (const who of window.RTCPeerConnection ? all : []) {
      let one = peers.get(who); if (!one) peers.set(who, one = { pc: null, n: nonce(), tries: 0, next: 0, heardAt: -9, bad: 0 });
      const state = one.pc && one.pc.connectionState;
      if (state === 'connected') { one.live = true; one.tries = 0; one.bad = 0; one.told = false; } else if (one.live) { one.bad ||= t; if (state === 'failed' || state === 'closed' || t - one.bad > SETTINGS.lost) one.live = false; }
      if (calls(who) && net.ready) {
        if (one.pc && !one.live && (state === 'failed' || t - one.born > SETTINGS.slow)) again(one);
        if (!one.pc && t >= one.next) { one.next = t + SETTINGS.hello; net.send('vh', { to: who, n: one.n }); }
      }
      if (!one.live && one.tries >= SETTINGS.tries && !one.told) { one.told = true; tell(TEXT.blocked(room.nameOf(who))); }
      if (one.live) louder(one);
      const loud = one.live && on ? Math.max(0, ...one.pc.getReceivers().flatMap((r) => r.getSynchronizationSources()).map((s) => s.audioLevel || 0)) : 0; if (loud > SETTINGS.loud) one.heardAt = t;
    }
    const busy = [...peers.values()].some((one) => t - one.heardAt < SETTINGS.hang) || (held && !!mic); if (busy !== ducked) { ducked = busy; if (busy) sound.duck(SETTINGS.duck, SETTINGS.engines); else sound.duck(1); }
    draw();
  }
  setInterval(tick, 120);
  // The browser may refuse to play before a real key or click.
  // The voice gets stronger in a sound machine of its own: the one of the game stops while a window is open. Without it the browser plays it as it is.
  let machine = null;
  function louder(one) {
    if (!one.audio || one.strong) return; if (!machine || machine.state !== 'running') return; const context = machine;
    try {
      const from = context.createMediaStreamSource(one.audio.srcObject), up = context.createGain(), limit = context.createDynamicsCompressor(); up.gain.value = on ? SETTINGS.boost : 0;
      limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.15;
      from.connect(up); up.connect(limit); limit.connect(context.destination); one.strong = [from, up, limit]; one.audio.muted = true;   // it still has to play, silently, or Chrome gives no sound to the machine
    } catch { one.strong = null; one.audio.muted = !on; }
  }
  const wake = (event) => {
    if (event.isTrusted && peers.size && window.AudioContext) try { machine ||= new AudioContext({ latencyHint: 'interactive' }); if (machine.state === 'suspended') machine.resume(); } catch { /* no sound card */ }
    for (const one of peers.values()) if (one.audio && one.audio.paused) one.audio.play().catch(() => {});
  };
  addEventListener('keydown', wake); addEventListener('pointerdown', wake);

  // ---------- On the screen ----------
  const pill = document.createElement('div'); pill.id = 'voice'; pill.dir = language.dir; pill.hidden = true; pill.append(document.createElement('i'), document.createElement('span')); document.body.append(pill);
  const button = document.createElement('button'); button.type = 'button'; button.id = 'pause-voice'; document.getElementById('pause-friends').after(button);
  button.addEventListener('click', () => toggle());
  function toggle(yes = !on) {
    on = yes; try { localStorage.setItem(PLACE, on ? 'on' : 'off'); } catch { /* not saved */ }
    if (!on) held = open = false; for (const one of peers.values()) if (one.strong) one.strong[1].gain.value = on ? SETTINGS.boost : 0; else if (one.audio) one.audio.muted = !on; note = ''; apply();
  }
  function draw() {
    const show = here(), state = !on ? 'off' : asking ? 'ask' : talking() ? (open ? 'open' : 'talk') : 'listen', words = note && now() < noteUntil && state === 'listen' ? note : TEXT[state];
    if (pill.hidden === show) pill.hidden = !show; if (button.hidden === show) button.hidden = !show; const label = TEXT.button(on); if (button.textContent !== label) button.textContent = label; if (!show) return;
    const inside = room.open, list = document.getElementById('friends-list'); if (inside !== (pill.nextSibling === list)) { if (inside) list.before(pill); else document.body.append(pill); }     // in the window of the room it stands above the names
    if (pill.dataset.state !== state) pill.dataset.state = state; if (pill.lastChild.textContent !== words) pill.lastChild.textContent = words;
    for (const row of document.querySelectorAll('#crew li, #friends-list li')) { const who = row.dataset.who, one = peers.get(who); row.classList.toggle('talking', who === room.id ? talking() : !!one && now() - one.heardAt < SETTINGS.hang); }
  }
  return { SETTINGS, TEXT, toggle, peers, tick, get on() { return on; }, get mic() { return mic; }, get state() { return pill.dataset.state; }, get talking() { return talking(); } };
};
