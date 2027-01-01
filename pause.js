// Escape: everything stands still until Escape is pressed again.
window.createPause = function createPause(parts) {
  'use strict';
  const { sound, restart, keyboard, room, threat } = parts;
  const box = document.getElementById('pause'), find = (name) => box.querySelector(name);
  const mute = find('#pause-sound'), volume = find('#pause-volume'), roi = find('#pause-roi');
  const enemies = document.createElement('button'); enemies.id = 'pause-danger'; enemies.type = 'button'; roi.after(enemies); // see threat.js
  const waves = document.createElement('button'), color = document.createElement('button'), { bosses } = parts; for (const one of [color, waves]) { one.type = 'button'; enemies.after(one); }   // see bosses.js
  const { enemy, guard } = parts, trip = document.createElement('button'); trip.type = 'button'; trip.id = 'pause-land'; const dunes = document.createElement('button'); dunes.type = 'button'; dunes.id = 'pause-desert'; find('#pause-new').after(trip, dunes);   // to the enemy land and back (see enemy.js)
  const { night } = parts, hour = document.createElement('button'); hour.type = 'button'; hour.id = 'pause-hour'; roi.after(hour); hour.addEventListener('click', () => { night.choose(); draw(); });   // day and night (see night.js)
  let open = false, sure = false;
  function draw() {
    mute.textContent = sound.muted ? tr`הסאונד כבוי (M)` : tr`הסאונד פועל (M)`;
    roi.textContent = keyboard.swapped ? tr`מקלדת לרואי: פועלת (K)` : tr`מקלדת לרואי: כבויה (K)`;
    roi.setAttribute('aria-pressed', keyboard.swapped);
    enemies.textContent = `${threat.words} (O)`; enemies.dataset.mode = threat.mode;
    waves.hidden = !!(room && room.flying) || !bosses.save.wave; waves.textContent = sure ? bosses.TEXT.sure : `${bosses.TEXT.resume(bosses.save.wave + 1)} · ${bosses.TEXT.first}`;
    color.hidden = !bosses.save.paints; color.textContent = bosses.TEXT.paint(bosses.TEXT.paints[bosses.save.paint]);
    const lead = !!guard && guard.attack && guard.host;                 // with friends the host can end the attack
    trip.hidden = !enemy.alone && !lead; trip.disabled = !enemy.on && !enemy.allowed; trip.textContent = lead ? guard.TEXT.attack.stop : enemy.on ? enemy.TEXT.defend : enemy.allowed ? enemy.TEXT.attack : enemy.TEXT.later;
    dunes.hidden = !enemy.alone || enemy.on; dunes.disabled = !enemy.allow('desert'); dunes.textContent = enemy.allow('desert') ? enemy.TEXT.desert.attack : enemy.TEXT.desert.later;
    hour.textContent = night.words(); hour.disabled = night.follows;
    volume.value = Math.round(sound.volume * 100);
  }
  function toggle(on = !open) {
    open = on; box.hidden = !on;
    sure = false; if (on) draw(); else if (document.activeElement) document.activeElement.blur(); // or Space would press the last button
  }
  const again = () => { toggle(false); restart(); };
  find('#pause-go').addEventListener('click', () => toggle(false));
  find('#pause-new').addEventListener('click', again);
  const friends = find('#pause-friends');                          // only on a page with rooms (see room.js)
  const meet = () => { toggle(false); room.toggle(true); };
  if (friends && room) friends.addEventListener('click', meet);
  trip.addEventListener('click', () => { toggle(false); if (guard && guard.attack) guard.finish(true, false); else enemy.go(!enemy.on); });
  dunes.addEventListener('click', () => { toggle(false); enemy.go(true, false, 'desert'); });
  mute.addEventListener('click', () => { sound.toggle(); draw(); });
  volume.addEventListener('input', () => { sound.volume = volume.value / 100; draw(); });
  waves.addEventListener('click', () => { if (sure) { bosses.fromStart(); sure = false; } else sure = true; draw(); });
  color.addEventListener('click', () => { bosses.repaint(); draw(); });
  const pick = () => { threat.choose(); draw(); };
  enemies.addEventListener('click', pick);
  roi.addEventListener('click', () => { keyboard.toggle(); draw(); });
  // Every key goes here first while the game is stopped.
  function key(event) {
    if (event.repeat) return;
    if (event.code === 'Escape') toggle(false);
    else if (event.code === 'KeyR') again();
    else if (event.code === 'KeyP' && room) { event.preventDefault(); meet(); }
    else if (event.code === 'KeyM') { sound.toggle(); draw(); }
    else if (event.code === 'KeyO') pick();
    else if (event.code === 'KeyK') { keyboard.toggle(); draw(); }
  }
  return { toggle, key, get open() { return open; } };
};
