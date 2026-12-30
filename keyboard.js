// "Keyboard for Roi": the arrow keys and the letters W, A, S, D change places. Also the names of the keys in every text.
window.createKeyboard = function createKeyboard() {
  'use strict';
  const PLACE = 'flight-simulator-keyboard';
  const PAIRS = [['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown'], ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']];
  const OTHER = Object.fromEntries(PAIRS.flatMap(([a, b]) => [[a, b], [b, a]]));
  // In the texts the keys are written as {W}, {S}, {down}, {arrows}, {turns}. Left: normal, right: for Roi.
  const NAMES = {
    W: ['W', tr`חץ למעלה`], S: ['S', tr`חץ למטה`],
    down: [tr`חץ למטה`, 'S'], arrows: [tr`חצים`, 'W A S D'], turns: [tr`A ו־D`, tr`חץ שמאלה וחץ ימינה`]
  };
  let swapped = false;
  try { swapped = localStorage.getItem(PLACE) === 'roi'; } catch { /* not saved */ }

  const rows = [...document.querySelectorAll('#help b[data-roi]')].map((row) => [row, row.textContent, row.dataset.roi]);
  const draw = () => { for (const [row, normal, roi] of rows) row.textContent = swapped ? roi : normal; };
  draw();

  return {
    key: (code) => (swapped && OTHER[code]) || code,               // what a pressed key means now
    text: (text) => text.replace(/\{(\w+)\}/g, (all, name) => (NAMES[name] ? NAMES[name][swapped ? 1 : 0] : all)),
    toggle() {
      swapped = !swapped; draw();
      try { localStorage.setItem(PLACE, swapped ? 'roi' : 'normal'); } catch { /* play without saving */ }
      return swapped;
    },
    get swapped() { return swapped; }
  };
};
