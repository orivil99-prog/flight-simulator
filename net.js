// The wire between friends in one room. It knows nothing about the game: it carries short messages { t: kind, d: content, f: who }.
// The server is Supabase Realtime: it only passes on what one says to everybody else in the room, and keeps nothing.
// If the connection breaks, it connects again by itself. With ?local in the address: windows of one browser, without a server (for tests).
window.createNet = function createNet() {
  'use strict';
  // The publishable key is meant to be seen in a page. A secret key must never be written here.
  const SERVER = 'wss://jfrkikyxekzipihmcahv.supabase.co/realtime/v1/websocket', KEY = 'sb_publishable_dpRGYzGRcCEeGf62kWTKIA_bLU9hwhH';
  const SETTINGS = { pulse: 20, deaf: 8, slow: 8, again: [0.4, 1, 2, 4, 6] };     // seconds: a sign of life, how long to wait for its answer, and for a connection, and before trying again
  const local = new URLSearchParams(location.search).has('local');
  const page = Math.random().toString(36).slice(2, 10);            // this window, also when two windows have the same id
  const handlers = new Map();
  let wire = null, id = '', topic = '', sent = 0, tries = 0, ready = false, timer = 0, number = 0;
  // clash: somebody else here has my id. opened, closed: the connection began or broke.
  const net = { clash() {}, opened() {}, closed() {} };

  function got(message) {
    if (!message || typeof message.t !== 'string' || typeof message.f !== 'string' || !/^[a-z0-9]{6}$/.test(message.f)) return;
    if (message.f === id) { if (message.k !== page) net.clash(); return; }
    const handler = handlers.get(message.t);
    if (handler) handler(message.d && typeof message.d === 'object' ? message.d : {}, message.f);
  }
  function leave() {
    clearTimeout(timer); topic = ''; ready = false; tries = 0;
    const old = wire; wire = null;
    if (old) { clearInterval(old.pulse); old.close(); }
  }
  function join(code, me) {
    leave(); id = me; topic = 'flight-simulator-room-' + code;
    if (!local) { if (!window.WebSocket) return false; connect(); return true; }
    if (!window.BroadcastChannel) return false;
    const mine = wire = new BroadcastChannel(topic);
    mine.onmessage = (event) => { if (wire === mine) got(event.data); };
    ready = true; setTimeout(() => { if (wire === mine) net.opened(); }, 0);
    return true;
  }

  // ---------- The server (its language: https://supabase.com/docs/guides/realtime/protocol) ----------
  function connect() {
    clearTimeout(timer);
    const mine = new WebSocket(`${SERVER}?apikey=${KEY}&vsn=1.0.0`), channel = 'realtime:' + topic, joined = String(++number);
    const say = (where, event, payload, ref = String(++number)) => mine.send(JSON.stringify({ topic: where, event, payload, ref, join_ref: joined }));
    let heard = 0, over = false;
    wire = mine; mine.say = (content) => say(channel, 'broadcast', { type: 'broadcast', event: 'm', payload: content });
    function broken() {
      if (over) return;
      over = true; clearInterval(mine.pulse); clearTimeout(late); try { mine.close(); } catch { /* it is closed */ }
      if (wire !== mine) return;
      wire = null; const was = ready; ready = false;
      timer = setTimeout(connect, 1000 * SETTINGS.again[Math.min(tries++, SETTINGS.again.length - 1)] * (0.8 + 0.4 * Math.random()));
      net.closed(was);
    }
    const late = setTimeout(broken, SETTINGS.slow * 1000);
    mine.onopen = () => say(channel, 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } }, joined);
    mine.onmessage = (event) => {
      if (wire !== mine) return;
      heard = performance.now();
      let message; try { message = JSON.parse(event.data); } catch { return; }
      if (message.topic === channel && message.event === 'broadcast') { if (message.payload?.event === 'm') got(message.payload.payload); return; }
      if (message.topic === channel && message.event === 'phx_reply' && message.ref === joined) {
        if (message.payload?.status !== 'ok') { broken(); return; }
        clearTimeout(late); ready = true; tries = 0;
        mine.pulse = setInterval(() => {
          if (mine.readyState !== 1) { broken(); return; }
          const at = performance.now(); say('phoenix', 'heartbeat', {});
          setTimeout(() => { if (wire === mine && heard < at) broken(); }, SETTINGS.deaf * 1000);
        }, SETTINGS.pulse * 1000);
        net.opened();
      } else if (message.topic === channel && (message.event === 'phx_error' || message.event === 'phx_close')) broken();
    };
    mine.onclose = mine.onerror = broken;
  }
  // The computer is on the network again: do not wait. Off the network: do not wait for the silence either.
  addEventListener('online', () => { if (!local && topic && !wire) { tries = 0; connect(); } });
  addEventListener('offline', () => { if (!local && wire && wire.onclose) wire.onclose(); });

  function send(kind, content = {}) {
    if (!ready || !wire || (!local && wire.readyState !== 1)) return;
    const message = { t: kind, d: content, f: id, k: page };
    if (local) wire.postMessage(message); else wire.say(message);
    sent++;
  }
  Object.assign(net, { on: (kind, handler) => handlers.set(kind, handler), join, leave, send, local });
  Object.defineProperties(net, { sent: { get: () => sent }, ready: { get: () => ready }, wire: { get: () => wire } });   // sent, wire: for tests
  return net;
};
