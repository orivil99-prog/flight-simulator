// The radar, bottom right. My plane is in the middle and always flies up; the world turns around it.
// A line sweeps around. When it passes a drone, that drone's dot is updated and lights up.
window.createRadar = function createRadar(airport) {
  'use strict';

  // ---------- All settings ----------
  const SETTINGS = {
    range: 4000,       // metres from the middle to the edge
    sweep: 2,          // seconds for one turn of the line
    apart: 100,        // an arrow shows when a drone is this much higher or lower, metres
    heights: false,    // write the height of the drones, in metres
    dim: 0.35,         // how bright a dot is just before the line returns
    turning: 14        // how quickly the picture follows the nose
  };
  const RED = '255, 72, 60', LINES = 'rgba(150, 205, 235, 0.38)', TEXT = 'rgba(205, 230, 245, 0.85)', TURN = Math.PI * 2;
  const canvas = document.getElementById('radar'), g = canvas.getContext('2d');
  const wrap = (a) => ((a % TURN) + TURN) % TURN;

  let heading = 0, line = 0, started = false, seen = new Map();
  let noise = 0;                                                    // 1 while I jam: the picture shakes (see arsenal.js)
  const me = { x: 0, y: 0, z: 0 };
  const reset = () => { seen = new Map(); line = 0; started = false; };

  let size = 0, sharp = 1;
  function fit() {
    sharp = Math.min(devicePixelRatio, 2); size = canvas.clientWidth;
    canvas.width = canvas.height = Math.round(size * sharp);
  }
  addEventListener('resize', fit);
  fit();

  // Direction (0 = ahead, clockwise) and distance of a place, seen from my plane.
  const bearing = (x, z) => wrap(Math.atan2(x - me.x, me.z - z) - heading);
  const distance = (x, z) => Math.hypot(x - me.x, z - me.z);

  function update(dt, position, nose, drones, fires = [], reds = null, mates = [], station = null, ships = [], crates = [], armada = [], skyline = null, gold = [], land = null) {
    me.x = position.x; me.y = position.y; me.z = position.z;
    // Only the direction over the ground counts, so rolling and climbing change nothing.
    // Straight up or down there is no such direction: the last good one stays.
    if (Math.hypot(nose.x, nose.z) > 0.15) {
      const wanted = Math.atan2(nose.x, -nose.z);
      let turn = wrap(wanted - heading); if (turn > Math.PI) turn -= TURN;
      heading = wrap(heading + (started ? turn * (1 - Math.exp(-SETTINGS.turning * dt)) : turn));
      started = true;
    }
    line = wrap(line + TURN * dt / SETTINGS.sweep);

    for (const drone of drones) {
      const p = drone.position, behind = wrap(line - bearing(p.x, p.z));   // how far the line is past the drone
      let spot = seen.get(drone);
      if (!spot) seen.set(drone, spot = { behind, age: Infinity });
      if (spot.behind - behind > Math.PI || spot.age > SETTINGS.sweep * 1.3 && spot.age < Infinity) {
        spot.x = p.x; spot.z = p.z; spot.up = p.y - me.y; spot.height = p.y; spot.age = 0;
      }
      spot.behind = behind; spot.hunter = !!drone.hunter;
      if (drone.hunter) { spot.x = p.x; spot.z = p.z; spot.up = p.y - me.y; spot.height = p.y; spot.age = 0; }   // those who chase me are always seen (see threat.js)
    }
    for (const [drone, spot] of seen) {
      spot.age += dt;
      if (spot.age > SETTINGS.sweep && !drones.includes(drone)) seen.delete(drone);
    }
    draw(fires, reds, mates, station, ships, crates, armada, skyline, gold, land);
  }

  // ---------- Drawing ----------
  function draw(fires, reds, mates, station, ships, crates, armada, skyline, gold, land) {
    const c = size / 2, R = c - 13, { range } = SETTINGS, km = (m) => String(+(m / 1000).toFixed(1));
    g.setTransform(sharp, 0, 0, sharp, 0, 0);
    g.clearRect(0, 0, size, size);
    g.translate(c, c); if (noise) g.translate(Math.random() * 3 - 1.5, Math.random() * 3 - 1.5);
    const circle = (r) => { g.beginPath(); g.arc(0, 0, r, 0, TURN); };

    circle(c - 0.5); g.fillStyle = 'rgba(10, 25, 40, 0.68)'; g.fill();
    g.lineWidth = 1; g.strokeStyle = LINES;
    circle(R); g.stroke(); circle(R / 2); g.stroke();

    // The sweeping line and its fading trail.
    const parts = 14, wide = 0.9;
    for (let i = 0; i < parts; i++) {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, line - Math.PI / 2 - wide * (i + 1) / parts, line - Math.PI / 2 - wide * i / parts); g.closePath();
      g.fillStyle = `rgba(110, 220, 190, ${(0.2 * (1 - i / parts) ** 1.6).toFixed(3)})`; g.fill();
    }
    g.strokeStyle = 'rgba(150, 245, 215, 0.75)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(line) * R, -Math.cos(line) * R); g.stroke();

    // The coast is the line x = 0; here it is a straight cut through the circle.
    if (land) {                                                     // another country: its own small map (see land.js)
      const { chart, box } = land, k = R / range; g.save(); circle(R); g.clip(); g.rotate(heading); g.drawImage(chart, (box.x - me.x) * k, (box.z - me.z) * k, box.wide * k, box.deep * k); g.restore();
    } else if (Math.abs(me.x) < range) {
      const across = -me.x / range * R, along = Math.sqrt(R * R - across * across), cos = Math.cos(heading), sin = Math.sin(heading);
      g.strokeStyle = 'rgba(240, 214, 150, 0.7)'; g.lineWidth = 1.2; g.beginPath();
      for (const [end, go] of [[-along, 'moveTo'], [along, 'lineTo']]) g[go](across * cos + end * sin, -across * sin + end * cos);
      g.stroke();
    }

    g.font = '10px Consolas, monospace'; g.textBaseline = 'middle'; g.fillStyle = TEXT; g.textAlign = 'left';
    g.fillText(km(range / 2), R / 2 * 0.72 + 3, R / 2 * 0.72 + 3);
    g.textAlign = 'right';
    g.direction = language.dir; g.fillText(tr`${km(range)} ק"מ`, R * 0.72 - 2, R * 0.72 - 5); g.direction = 'ltr';
    g.textAlign = 'center'; g.font = 'bold 12px Consolas, monospace';
    g.fillStyle = '#fff'; g.fillText(tr`צ`, -Math.sin(heading) * (R + 6), -Math.cos(heading) * (R + 6));

    // The airport: a small runway in its real direction, or a mark on the edge, always with the distance.
    if (!land) {
      const a = bearing(airport.x, airport.z), d = distance(airport.x, airport.z), out = d > range, r = Math.min(d / range, 1) * R, x = Math.sin(a) * r, y = -Math.cos(a) * r;
      g.save(); g.translate(x, y); g.rotate(out ? a : -heading);
      g.fillStyle = '#7fe0ff'; g.strokeStyle = 'rgba(0, 0, 0, 0.6)'; g.lineWidth = 1; g.beginPath();
      if (out) { g.moveTo(0, -5); g.lineTo(6, 5); g.lineTo(-6, 5); g.closePath(); } else g.rect(-2, -Math.max(6, 900 / range * R), 4, 2 * Math.max(6, 900 / range * R));
      g.fill(); g.stroke(); g.restore();
      const k = out ? 1 - 17 / R : 1;
      g.font = 'bold 10px Consolas, monospace'; g.textAlign = out ? 'center' : x > 0 ? 'right' : 'left';
      g.strokeStyle = 'rgba(0, 0, 0, 0.7)'; g.lineWidth = 2.5; g.fillStyle = '#b9efff';
      const at = [x * k + (out ? 0 : x > 0 ? -8 : 8), y * k];
      g.strokeText((d / 1000).toFixed(1), ...at); g.fillText((d / 1000).toFixed(1), ...at);
    }

    // Fires: small orange flames that are always seen, or a mark on the edge.
    for (const { position: p, size: strong } of fires) {
      const a = bearing(p.x, p.z), d = distance(p.x, p.z), out = d > range, r = Math.min(d / range, 1) * R, s = (out ? 0.8 : 1) * (0.85 + 0.45 * strong);
      g.save(); g.translate(Math.sin(a) * r, -Math.cos(a) * r); if (out) g.rotate(a); g.scale(s, s);
      g.fillStyle = '#ff9a1f'; g.strokeStyle = 'rgba(0, 0, 0, 0.65)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, -7); g.quadraticCurveTo(6, 0, 3.5, 4); g.quadraticCurveTo(0, 7, -3.5, 4); g.quadraticCurveTo(-6, 0, 0, -7); g.fill(); g.stroke();
      g.restore();
    }

    // The reds: every boat has the shape of a boat, in its real direction; people are small dots.
    if (reds) {
      // Around those who landed a ring opens again and again; far away it is a mark on the edge.
      const beat = performance.now() / 900 % 1, places = new Map();
      for (const p of reds.people) if (p.state !== 'aboard' && p.state !== 'hit') { const g = places.get(p.zone) || [0, 0, 0]; g[0] += p.position.x; g[1] += p.position.z; g[2]++; places.set(p.zone, g); }
      for (const [x, z, n] of places.values()) {
        const a = bearing(x / n, z / n), d = distance(x / n, z / n), r = Math.min(d / range, 1) * R;
        g.strokeStyle = `rgba(255, 235, 60, ${(1 - beat).toFixed(2)})`; g.lineWidth = 2; g.beginPath(); g.arc(Math.sin(a) * r, -Math.cos(a) * r, 4 + 12 * beat, 0, TURN); g.stroke();
        if (d > range) { g.fillStyle = '#ffeb3c'; g.beginPath(); g.arc(Math.sin(a) * r, -Math.cos(a) * r, 3.5, 0, TURN); g.fill(); }
      }
      g.fillStyle = '#ffeb3c';
      for (const { position: p, state } of reds.people) {
        const d = distance(p.x, p.z); if (d > range || state === 'aboard' || state === 'hit') continue;
        const a = bearing(p.x, p.z), r = d / range * R; g.fillRect(Math.sin(a) * r - 1.25, -Math.cos(a) * r - 1.25, 2.5, 2.5);
      }
      for (const b of reds.targets) {
        if (b.base) continue;
        const { x: u, z: v } = b.position, a = bearing(u, v), d = distance(u, v), out = d > range, r = Math.min(d / range, 1) * R, [w, l] = { raft: [2.4, 5], boat: [3.2, 7], ship: [4.6, 12] }[b.kind], k = out ? 0.7 : 1;
        g.save(); g.translate(Math.sin(a) * r, -Math.cos(a) * r); g.rotate(-b.heading - heading); g.scale(k, k);
        g.fillStyle = '#ff4a3c'; g.strokeStyle = 'rgba(255, 255, 255, 0.9)'; g.lineWidth = 1; g.globalAlpha = out ? 0.75 : 1;
        g.beginPath(); g.moveTo(0, -l); g.quadraticCurveTo(w, -l * 0.4, w, l * 0.1); g.lineTo(w * 0.85, l * 0.8); g.lineTo(-w * 0.85, l * 0.8); g.lineTo(-w, l * 0.1); g.quadraticCurveTo(-w, -l * 0.4, 0, -l); g.fill(); g.stroke();
        g.restore();
      }
    }

    // My friends: small planes in their own colors, always seen.
    for (const { position: p, heading: to, color, crashed } of mates) {
      if (crashed) continue;
      const a = bearing(p.x, p.z), d = distance(p.x, p.z), out = d > range, r = Math.min(d / range, 1) * R, s = out ? 0.75 : 1;
      g.save(); g.translate(Math.sin(a) * r, -Math.cos(a) * r); g.rotate(to - heading); g.scale(s, s);
      g.fillStyle = color; g.strokeStyle = 'rgba(0, 0, 0, 0.75)'; g.lineWidth = 1.2; g.beginPath();
      for (const [i, [x, y]] of [[0, -8], [1.6, -2], [7, 2], [7, 4], [1.6, 2.5], [1.4, 5], [3.4, 7], [-3.4, 7], [-1.4, 5], [-1.6, 2.5], [-7, 4], [-7, 2], [-1.6, -2]].entries()) g[i ? 'lineTo' : 'moveTo'](x, y);
      g.closePath(); g.stroke(); g.fill(); g.restore();
    }

    // Crates under a parachute, in the color of what is inside (see supply.js).
    for (const { position: p, color } of crates) {
      const a = bearing(p.x, p.z), d = distance(p.x, p.z), r = Math.min(d / range, 1) * R, k = d > range ? 0.85 : 1;
      g.save(); g.translate(Math.sin(a) * r, -Math.cos(a) * r); g.scale(k, k); g.fillStyle = color; g.strokeStyle = '#000'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(0, -2, 6.5, Math.PI, 0); g.closePath(); g.stroke(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, -2); g.lineTo(0, 5); g.lineTo(6, -2); g.stroke(); g.fillRect(-2.5, 3, 5, 5); g.restore();
    }

    // The friendly ships: long, in cyan, in their real direction; far away a small one at the edge with the distance.
    for (const s of ships) {
      const { x: u, z: v } = s.position, a = bearing(u, v), d = distance(u, v), out = d > range, r = Math.min(d / range, 1) * R, k = out ? 0.75 : 1, x = Math.sin(a) * r, y = -Math.cos(a) * r;
      g.save(); g.translate(x, y); g.rotate(-s.heading - heading); g.scale(k, k);
      g.fillStyle = '#2ff3e0'; g.strokeStyle = 'rgba(0, 0, 0, 0.8)'; g.lineWidth = 1.2; g.beginPath();
      g.moveTo(0, -13); g.lineTo(4, -7); g.lineTo(4, 11); g.lineTo(-4, 11); g.lineTo(-4, -7); g.closePath(); g.stroke(); g.fill();
      g.fillStyle = '#0b2b30'; g.fillRect(1, -2, 2, 5); g.restore();
      if (out) { const at = [x * (1 - 20 / R), y * (1 - 20 / R)]; g.font = 'bold 10px Consolas, monospace'; g.textAlign = 'center'; g.strokeStyle = 'rgba(0, 0, 0, 0.75)'; g.lineWidth = 2.5; g.fillStyle = '#9ffbf0'; g.strokeText((d / 1000).toFixed(1), ...at); g.fillText((d / 1000).toFixed(1), ...at); }
    }

    // The refuelling plane: a big plane in cyan, always seen, with the distance.
    if (station) {
      const { position: p, heading: to } = station, a = bearing(p.x, p.z), d = distance(p.x, p.z), out = d > range, r = Math.min(d / range, 1) * R, x = Math.sin(a) * r, y = -Math.cos(a) * r, s = out ? 0.8 : 1;
      g.save(); g.translate(x, y); g.rotate(to - heading); g.scale(s, s);
      g.fillStyle = '#2ff3e0'; g.strokeStyle = 'rgba(0, 0, 0, 0.8)'; g.lineWidth = 1.2; g.beginPath();
      for (const [i, [u, v]] of [[0, -9], [1.8, -3], [9.5, 2], [9.5, 4], [1.8, 2.5], [1.5, 6], [4, 8.5], [-4, 8.5], [-1.5, 6], [-1.8, 2.5], [-9.5, 4], [-9.5, 2], [-1.8, -3]].entries()) g[i ? 'lineTo' : 'moveTo'](u, v);
      g.closePath(); g.stroke(); g.fill(); g.restore();
      const k = Math.max(0, 1 - (out ? 20 : 17) / Math.max(r, 1)), at = r > 30 ? [x * k, y * k] : [x, y + 16];
      g.font = 'bold 10px Consolas, monospace'; g.textAlign = 'center'; g.strokeStyle = 'rgba(0, 0, 0, 0.75)'; g.lineWidth = 2.5; g.fillStyle = '#9ffbf0';
      g.strokeText((d / 1000).toFixed(1), ...at); g.fillText((d / 1000).toFixed(1), ...at);
    }

    // The big enemies: the same shapes in red with a white edge, much bigger than a hunter (see armada.js).
    for (const { kind, position: p, heading: to } of armada) {
      const a = bearing(p.x, p.z), d = distance(p.x, p.z), out = d > range, r = Math.min(d / range, 1) * R, x = Math.sin(a) * r, y = -Math.cos(a) * r, s = out ? 0.8 : 1.1;
      g.save(); g.translate(x, y); g.rotate(kind === 'ship' ? -to - heading : to - heading); g.scale(s, s); g.fillStyle = '#ff2f1f'; g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath();
      if (kind === 'ship') { g.moveTo(0, -14); g.lineTo(4.5, -6); g.lineTo(4.5, 11); g.lineTo(-4.5, 11); g.lineTo(-4.5, -6); }
      else for (const [i, [u, v]] of [[0, -9], [1.8, -3], [9.5, 2], [9.5, 4], [1.8, 2.5], [1.5, 6], [4, 8.5], [-4, 8.5], [-1.5, 6], [-1.8, 2.5], [-9.5, 4], [-9.5, 2], [-1.8, -3]].entries()) g[i ? 'lineTo' : 'moveTo'](u, v);
      g.closePath(); g.stroke(); g.fill(); g.restore();
      if (out) { const at = [x * (1 - 20 / R), y * (1 - 20 / R)]; g.font = 'bold 10px Consolas, monospace'; g.textAlign = 'center'; g.strokeStyle = 'rgba(0, 0, 0, 0.75)'; g.lineWidth = 2.5; g.fillStyle = '#ffb3a8'; g.strokeText((d / 1000).toFixed(1), ...at); g.fillText((d / 1000).toFixed(1), ...at); }
    }

    // The tall towers: small grey squares, and a warning when one is straight ahead (see towers.js).
    if (skyline) {
      g.fillStyle = 'rgba(225, 232, 238, 0.6)';
      for (const t of skyline.list) { const a = bearing(t.x, t.z), d = distance(t.x, t.z); if (d < range) g.fillRect(Math.sin(a) * d / range * R - 1.5, -Math.cos(a) * d / range * R - 1.5, 3, 3); }
      if (skyline.ahead) { g.save(); g.direction = language.dir; g.font = 'bold 14px Arial, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(60, 0, 0, 0.9)'; g.fillStyle = '#ffd84a'; g.strokeText(skyline.TEXT.ahead, 0, -R * 0.55); g.fillText(skyline.TEXT.ahead, 0, -R * 0.55); g.beginPath(); g.arc(0, 0, R, -Math.PI / 2 - 0.35, -Math.PI / 2 + 0.35); g.lineWidth = 6; g.strokeStyle = '#ff4a2a'; g.stroke(); g.restore(); }
    }

    // The targets of the missions: golden diamonds (see missions.js).
    for (const one of gold) {
      const a = bearing(one.position.x, one.position.z), d = distance(one.position.x, one.position.z), r = Math.min(d / range, 1) * R, x = Math.sin(a) * r, y = -Math.cos(a) * r, s = (d > range ? 4.5 : 6) * (one.boss ? 1.7 : 1);
      g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.lineWidth = 2; g.strokeStyle = one.friend ? '#2ff3e0' : 'rgba(60, 30, 0, 0.9)'; g.fillStyle = one.boss ? '#ff2a4d' : one.op ? '#3dff86' : '#ffd21a'; g.stroke(); g.fill();
    }

    const written = []; // drones that fly together share one number
    for (const spot of seen.values()) {
      if (spot.age === Infinity) continue;
      const a = bearing(spot.x, spot.z), d = distance(spot.x, spot.z), sin = Math.sin(a), cos = Math.cos(a);
      const bright = Math.max(SETTINGS.dim, 1 - (1 - SETTINGS.dim) * spot.age / SETTINGS.sweep);
      if (d > range) { // out of range: a faint mark on the edge
        g.save(); g.rotate(a); g.fillStyle = `rgba(${RED}, ${(0.3 + 0.25 * bright).toFixed(2)})`;
        g.fillRect(-4, -R - 1.5, 8, 3); g.restore();
        continue;
      }
      const x = sin * d / range * R, y = -cos * d / range * R;
      if (spot.hunter) {
        const lit = performance.now() % 500 < 260; g.fillStyle = lit ? '#ffb02e' : '#ff3a22'; g.beginPath(); g.arc(x, y, lit ? 5 : 3.6, 0, TURN); g.fill();
        continue;
      }
      if (spot.age < 0.5) { g.fillStyle = `rgba(${RED}, ${(0.35 * (1 - spot.age * 2)).toFixed(2)})`; g.beginPath(); g.arc(x, y, 8, 0, TURN); g.fill(); }
      g.fillStyle = `rgba(${RED}, ${bright.toFixed(2)})`;
      g.beginPath(); g.arc(x, y, 3.2, 0, TURN); g.fill();
      if (Math.abs(spot.up) > SETTINGS.apart) {
        const s = spot.up > 0 ? -1 : 1, side = x > R * 0.75 ? -8 : 8;      // up or down
        g.beginPath(); g.moveTo(x + side, y + 4 * s); g.lineTo(x + side - 3, y - 2 * s); g.lineTo(x + side + 3, y - 2 * s); g.closePath(); g.fill();
      }
      if (SETTINGS.heights && !written.some(([u, v]) => Math.abs(u - x) < 22 && Math.abs(v - y) < 10)) {
        written.push([x, y]);
        g.font = '9px Consolas, monospace'; g.textAlign = 'center'; g.fillStyle = `rgba(255, 205, 200, ${Math.max(0.6, bright).toFixed(2)})`;
        g.fillText(Math.round(spot.height), x, y + (y > R * 0.75 ? -9 : 10));
      }
    }

    g.fillStyle = '#ffd21a'; g.strokeStyle = 'rgba(0, 0, 0, 0.6)'; g.lineWidth = 1;   // my plane
    g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke();
    if (noise) {
      const t = performance.now();
      for (let i = 0; i < 9; i++) { const y = (Math.random() * 2 - 1) * R, w = Math.sqrt(R * R - y * y); g.fillStyle = `rgba(90, 180, 255, ${(0.1 + Math.random() * 0.3).toFixed(2)})`; g.fillRect(-w, y, w * 2, 1 + Math.random() * 3); }
      g.strokeStyle = `rgba(110, 200, 255, ${(1 - t / 700 % 1).toFixed(2)})`; g.lineWidth = 2; circle(R * (t / 700 % 1)); g.stroke();
    }
  }

  return { SETTINGS, reset, update, get noise() { return noise; }, set noise(n) { noise = n; }, get spots() { return [...seen.entries()].map(([drone, spot]) => ({ drone, ...spot, bearing: bearing(spot.x, spot.z), distance: distance(spot.x, spot.z) })); }, get heading() { return heading; } };
};
