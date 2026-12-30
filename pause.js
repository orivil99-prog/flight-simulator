// Escape: everything stands still until Escape is pressed again.
window.createPause = function createPause(parts) {
  'use strict';
  const { sound, restart, keyboard, room, threat } = parts;
  const box = document.getElementById('pause'), find = (name) => box.querySelector(name);
  const mute = find('#pause-sound'), volume = find('#pause-volume'), roi = find('#pause-roi');
  const enemies = document.createElement('button'); enemies.id = 'pause-danger'; enemies.type = 'button'; roi.after(enemies); // see threat.js
  let open = false;
  function draw() {
    mute.textContent = sound.muted ? tr`הסאונד כבוי (M)` : tr`הסאונד פועל (M)`;
    roi.textContent = keyboard.swapped ? tr`מקלדת לרואי: פועלת (K)` : tr`מקלדת לרואי: כבויה (K)`;
    roi.setAttribute('aria-pressed', keyboard.swapped);
    enemies.textContent = `${threat.words} (O)`; enemies.dataset.mode = threat.mode;
    volume.value = Math.round(sound.volume * 100);
  }
  function toggle(on = !open) {
    open = on; box.hidden = !on;
    if (on) draw(); else if (document.activeElement) document.activeElement.blur(); // or Space would press the last button
  }
  const again = () => { toggle(false); restart(); };
  find('#pause-go').addEventListener('click', () => toggle(false));
  find('#pause-new').addEventListener('click', again);
  const friends = find('#pause-friends');                          // only on a page with rooms (see room.js)
  const meet = () => { toggle(false); room.toggle(true); };
  if (friends && room) friends.addEventListener('click', meet);
  mute.addEventListener('click', () => { sound.toggle(); draw(); });
  volume.addEventListener('input', () => { sound.volume = volume.value / 100; draw(); });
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
