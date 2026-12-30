// The language of the game: Hebrew, English or French. All the texts are in words.js.
// tr`גל ${n}` gives the text in the chosen language. Another language starts the page again; the money and the planes stay.
{
  const PLACE = 'flight-simulator-language', LANGUAGES = { he: 'עברית', en: 'English', fr: 'Français' };
  let chosen = 'he';
  try { const saved = localStorage.getItem(PLACE); if (Object.hasOwn(LANGUAGES, saved)) chosen = saved; } catch { /* nothing saved */ }
  const column = Object.keys(LANGUAGES).indexOf(chosen), table = new Map(window.WORDS.map((row) => [row[0], row[column]])), HEBREW = /[\u0590-\u05ff]/;

  // Every text is cut into its pieces only once.
  const known = new WeakMap(), missing = new Set();
  function piecesOf(strings) {
    let key = strings[0]; for (let i = 1; i < strings.length; i++) key += `{${i - 1}}${strings[i]}`;
    const text = table.get(key);
    if (text === undefined) { missing.add(key); return [...strings].flatMap((s, i) => (i ? [{ at: i - 1 }, s] : [s])); }
    return text.split(/(\{\d(?:\|[^}]*)?\})/).map((piece) => {
      const [, at, , one, many] = piece.match(/^\{(\d)(\|([^|]*)\|([^}]*))?\}$/) || [];
      return at === undefined ? piece : { at: Number(at), one, many };
    });
  }
  window.tr = function tr(strings, ...values) {
    if (!column) return String.raw({ raw: strings }, ...values);
    let pieces = known.get(strings); if (!pieces) known.set(strings, pieces = piecesOf(strings));
    let text = '';
    for (const p of pieces) text += typeof p === 'string' ? p : p.many === undefined ? values[p.at] : Number(values[p.at]) === 1 || (chosen === 'fr' && Number(values[p.at]) === 0) ? p.one : p.many;
    return text;
  };

  // The texts that are written in the page itself.
  const word = (text) => { const t = text.trim(); if (!table.has(t)) missing.add(t); return text.replace(t, () => table.get(t) ?? t); };
  const root = document.documentElement;
  root.lang = chosen; root.classList.toggle('ltr', column > 0);
  if (column) {
    document.title = word(document.title);
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) if (HEBREW.test(walk.currentNode.data) && !['SCRIPT', 'STYLE'].includes(walk.currentNode.parentNode.nodeName)) nodes.push(walk.currentNode);
    for (const node of nodes) node.data = word(node.data);
    for (const e of document.body.querySelectorAll('*')) for (const a of [...e.attributes]) if (HEBREW.test(a.value)) a.value = word(a.value);
    for (const e of document.body.querySelectorAll('[dir=rtl]')) e.dir = 'ltr';
  }

  // Three small buttons: in the window of Escape, in the window of the friends, and on the screen before the take-off.
  function choose(one) {
    if (!Object.hasOwn(LANGUAGES, one) || one === chosen) return;
    try { localStorage.setItem(PLACE, one); } catch { return; }
    location.reload();
  }
  function buttons(box) {
    const row = document.createElement('div'); row.className = 'languages'; row.dir = 'ltr'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', window.tr`שפה`);
    for (const [id, name] of Object.entries(LANGUAGES)) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = name; button.lang = id; button.setAttribute('aria-pressed', id === chosen);
      button.addEventListener('click', () => { button.blur(); choose(id); }); row.append(button);
    }
    box.append(row); return row;
  }
  for (const id of ['pause', 'friends']) { const box = document.querySelector(`#${id} main`); if (box) buttons(box); }
  const corner = buttons(document.body); corner.id = 'language'; document.getElementById('hud').after(corner);   // behind the windows
  window.language = { id: chosen, dir: column ? 'ltr' : 'rtl', choose, missing, corner, names: LANGUAGES };
}
