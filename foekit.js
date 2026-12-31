// Small tools that the missions, the bosses and the targets of the enemy land share: parts that every weapon can hit,
// simple shapes, signs on the screen and a row of explosions.
window.createFoeKit = function createFoeKit(parts) {
  'use strict';
  const { scene, materials, city, explosion } = parts, { combine } = city.build, vector = (...at) => new THREE.Vector3(...at), between = THREE.MathUtils.randFloat;

  // A part that can be locked and hit (see reds.js). side: who looks after it, with harm(part, amount).
  const part = (id, side, more) => ({ id, side, base: true, kind: 'part', shown: 1, health: 1, heading: 0, position: vector(), before: vector(), velocity: vector(), ...more, full: more.health || 1 });
  // Moves a part; the box follows. low and high are counted from the middle.
  function move(p, x, y, z, heading, dt) {
    p.before.copy(p.position); p.position.set(x, y, z); p.heading = heading; p.box.low = y - (p.box.down ?? p.box.tall / 2); p.box.high = y + (p.box.up ?? p.box.tall / 2);
    if (p.fresh !== false) { p.fresh = false; p.before.copy(p.position); } else if (dt > 0) p.velocity.subVectors(p.position, p.before).divideScalar(dt);
    if (p.velocity.length() > 700) p.velocity.set(0, 0, 0);
  }

  // ---------- Shapes ----------
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const tube = (front, back, long, x = 0, y = 0, z = 0, n = 16) => new THREE.CylinderGeometry(front, back, long, n).rotateX(-Math.PI / 2).translate(x, y, z);       // lies along the plane, front = -z
  const pole = (top, low, high, x = 0, y = 0, z = 0, n = 12) => new THREE.CylinderGeometry(top, low, high, n).translate(x, y + high / 2, z);
  const flat = (points, thick, y = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))), { depth: thick, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + thick / 2, 0);   // seen from above: x, z
  const fin = (points, thick, x = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y))), { depth: thick, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + thick / 2, 0, 0);   // seen from the side: z, y
  const mirror = (points) => points.map(([x, z]) => [-x, z]);
  const steel = materials.solid('foe', { vertexColors: true, side: THREE.DoubleSide }), burnt = materials.solid('foe-burnt', { vertexColors: true, color: 0x353030, side: THREE.DoubleSide });
  const mesh = (list, to = scene, material = steel) => { const one = new THREE.Mesh(combine(list), material); one.receiveShadow = true; to.add(one); return one; };
  // Above the clouds it must be drawn after them (see clouds.js).
  const above = (group, y) => { const order = y > 1110 ? 1002 : 0; if (group.userData.order !== order) { group.userData.order = order; group.traverse((one) => { one.renderOrder = order; }); } };

  // ---------- Explosions one after the other ----------
  let later = []; const push = vector();
  const boom = (wait, place, size = false) => later.push({ wait, place: place.clone(), size });
  const around = (place, r, h = r) => vector(place.x + between(-r, r), place.y + between(-h, h), place.z + between(-r, r));
  function booms(dt) { for (const one of later) if ((one.wait -= dt) <= 0) explosion.burst(one.place, push.set(0, 8, 0), one.size); later = later.filter((one) => one.wait > 0); }

  // ---------- Signs on the screen ----------
  const holder = document.getElementById('marks'), seen = vector();
  const metres = (far) => (far < 1000 ? tr`${Math.round(far / 10) * 10} מ'` : tr`${(far / 1000).toFixed(1)} ק"מ`);
  // edge: when it is not in the picture, it waits at the edge with an arrow.
  function sign(cls, edge = false) {
    const e = document.createElement('div'); e.className = cls; e.hidden = true; e.innerHTML = `<i></i><span dir="${language.dir}"></span>`; holder.append(e);
    const arrow = e.firstChild, text = e.lastChild; let words = '';
    return {
      hide() { if (!e.hidden) e.hidden = true; },
      show(camera, at, name, most = Infinity) {
        const far = at.distanceTo(camera.position); if (far > most) { this.hide(); return; }
        seen.copy(at).applyMatrix4(camera.matrixWorldInverse); const behind = seen.z > -1, side = seen.x, up = seen.y; seen.applyMatrix4(camera.projectionMatrix);
        const inside = !behind && Math.abs(seen.x) < 0.94 && Math.abs(seen.y) < 0.9; if (!inside && !edge) { this.hide(); return; }
        let x = (seen.x + 1) / 2 * innerWidth, y = (1 - seen.y) / 2 * innerHeight, turn = Math.PI;
        if (!inside) { const a = behind ? Math.sign(side || 1) * Math.PI / 2 : Math.atan2(side, up); x = innerWidth * (0.5 + 0.34 * Math.sin(a)); y = innerHeight * (0.42 - 0.26 * Math.cos(a)); turn = a; }
        const next = name ? `${name} · ${metres(far)}` : ''; if (next !== words) { text.textContent = words = next; text.hidden = !next; }
        if (e.hidden) e.hidden = false; const kind = inside ? cls : `${cls} edge`; if (e.className !== kind) e.className = kind;
        e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; arrow.style.transform = `rotate(${turn.toFixed(2)}rad)`;
      }
    };
  }
  return { part, move, box, tube, pole, flat, fin, mirror, steel, burnt, mesh, above, combine, boom, booms, around, sign, metres, vector, between, clear() { later = []; } };
};
