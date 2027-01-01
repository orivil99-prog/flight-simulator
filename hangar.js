// The planes I can own, and changing from one to another at the airport. How they look is in models.js.

// ---------- All settings and prices ----------
// max, turbo, stall: km/h. pitch, roll, yaw: radians per second. turn: how strongly a banked plane turns.
// stock, reload: times the values of the missile upgrades. bullets: 0 = no gun. guns, missiles: where they leave the plane.
// size: how much further away the camera is. wide: how close a wall may come, metres. eye: the pilot's eyes.
// flames: turbo flames [x, y, z, size]. voice: how loud and high each part of the engine sound is.
// ground: replaces parts of LANDING (see landing.js). stats: the bars in the shop, 0 to 1.
// armor: how much of every hit it feels (1 = all). barrel: a stronger gun: bullets a second, how many normal ones each counts for,
// the same against friends, and how wide it reaches on the ground (metres). locks: how many targets one press of F takes.
// sweep: the wings fold between these speeds (km/h); pitch, roll, stall: with open and with folded wings.
// quiet: hunters see it only this near (metres), and for so many seconds after it shot. special: the weapon of the key Z (see arsenal.js).
window.PLANES = {
  jet: {
    name: tr`המטוס הראשון`, price: 0, about: tr`המטוס שאיתו התחלת. מאוזן ומתאים לכל דבר`, stats: [0.6, 0.5, 0.4],
    max: 900, turbo: 1400, turboPush: 0.8, stall: 162, push: 0.5, pitch: 0.8, roll: 1.6, yaw: 0.35, turn: 0.45,
    stock: 1, reload: 1, bullets: 500, guns: [1.5, -0.12, -1.5], missiles: [2.7, -0.75, 0.2],
    size: 1, wide: 2, eye: [0, 0.95, -1.75], cabin: { nose: 0xfcc800 }, dial: [1400, 200], flames: [[0, 0, 4.15, 1]], voice: {}, ground: {}
  },
  biplane: {
    name: tr`דו־כנפי`, price: 400, about: tr`קטן, איטי ונחמד. ממריא ונוחת כמעט בכל מקום בשדה. פעלולים משלמים פי 1.5`, stats: [0.2, 0.65, 0.2],
    max: 380, turbo: 480, turboPush: 0.6, stall: 76, push: 0.7, pitch: 1.1, roll: 1.9, yaw: 0.55, turn: 0.6,
    stock: 0.5, reload: 1, bullets: 400, guns: [0.4, 0.62, -2.4], missiles: [1.7, -0.75, -0.6], stunts: 1.5,
    size: 0.85, wide: 1.8, eye: [0, 1.0, 0.3], cabin: { nose: 0x1f4f8f, propeller: 2 }, dial: [600, 100], flames: [],
    voice: { roar: 0.3, whine: 0, hum: 5, pitch: 0.62, turbo: 0.35 },
    ground: {
      fuel: { minutes: 8 }, gear: { rest: 1.62, mainAt: -1.55, side: 0.95, fixed: true, drag: 0, tilt: 0.17 },
      landing: { fastest: 230, sink: 8, bank: 25 }, ground: { push: 6, brakes: 6, noseUp: 70, takeoff: 95 }, glide: { ratio: 9, at: 36 }
    }
  },
  stunt: {
    name: tr`מטוס פעלולים`, price: 1200, about: tr`מסתובב הכי מהר. פעלולים משלמים כפול, והטורבו משאיר שובל עשן צבעוני`, stats: [0.32, 1, 0.1],
    max: 520, turbo: 680, turboPush: 0.8, stall: 95, push: 0.9, pitch: 1.55, roll: 4.2, yaw: 0.6, turn: 0.5,
    stock: 0.25, reload: 1, bullets: 250, guns: [1.3, -0.12, -1.4], missiles: [1.5, -0.6, -0.4], stunts: 2, smoke: [0, 0.05, 3.9],
    size: 0.8, wide: 1.7, eye: [0, 0.75, 0.2], cabin: { nose: 0xd3202a, propeller: 3 }, dial: [800, 100], flames: [],
    voice: { roar: 0.35, whine: 0, hum: 5.5, pitch: 0.95, turbo: 0.4 },
    ground: {
      fuel: { minutes: 6 }, gear: { rest: 1.35, mainAt: -1.15, side: 0.95, fixed: true, drag: 0, tilt: 0.13 },
      landing: { fastest: 280, sink: 7 }, ground: { push: 9, brakes: 7, noseUp: 95, takeoff: 125 }, glide: { ratio: 10, at: 46 }
    }
  },
  airliner: {
    name: tr`מטוס נוסעים`, price: 2500, about: tr`גדול וכבד, בלי נשק. הנוסעים משלמים על טיסה מעל העיר ועל נחיתה רכה`, stats: [0.55, 0.15, 0],
    max: 850, turbo: 980, turboPush: 0.4, stall: 185, push: 0.32, pitch: 0.38, roll: 0.62, yaw: 0.18, turn: 0.42,
    stock: 0, reload: 1, bullets: 0, guns: [1, 0, 0], missiles: [1, 0, 0],
    passengers: { shortest: 3, longest: 30, each: 15, soft: 100, sink: 2.5, bank: 50 }, // km, km, dollars for each km, dollars, m/s, degrees
    size: 2.5, wide: 4, eye: [0, 1.15, -12.6], cabin: { nose: 0xf4f6f7, airliner: true }, dial: [1000, 200], flames: [],
    voice: { roar: 1.1, whine: 0.8, hum: 0.8, pitch: 0.7, turbo: 0.6 },
    ground: {
      fuel: { minutes: 12, turbo: 2 }, gear: { seconds: 3, fastest: 480, rest: 3.75, mainAt: 1.5, side: 2.5, belly: 3 },
      landing: { fastest: 360, sink: 6, bank: 12, nose: 18 }, ground: { push: 6.5, brakes: 7, steer: 0.4, noseUp: 195, takeoff: 235 }, glide: { ratio: 16, at: 95 }
    }
  },
  fighter: {
    name: tr`מטוס קרב`, price: 4800, about: tr`המהיר מכולם: שני מנועים, טורבו חזק, פי 1.5 טילים והרבה כדורים`, stats: [1, 0.75, 0.6],
    max: 1200, turbo: 1950, turboPush: 1, stall: 170, push: 0.6, pitch: 1.05, roll: 2.6, yaw: 0.42, turn: 0.52,
    stock: 1.5, reload: 0.75, bullets: 900, guns: [1.75, 0.02, -2.6], missiles: [2.6, -0.7, 0.6],
    size: 1.35, wide: 2.4, eye: [0, 1.05, -4.7], cabin: { nose: 0x434d57 }, dial: [2000, 400], flames: [[-0.74, 0, 7.15, 1.35], [0.74, 0, 7.15, 1.35]],
    voice: { roar: 1.35, whine: 1.1, hum: 1.2, pitch: 0.85, turbo: 1.3 },
    ground: {
      fuel: { minutes: 6 }, gear: { rest: 1.95, mainAt: 1.1, side: 1.75 },
      landing: { fastest: 420 }, ground: { push: 13, brakes: 10, noseUp: 180, takeoff: 225 }, glide: { ratio: 9, at: 85 }
    }
  },
  stealth: {
    name: tr`החמקן`, price: 7500, about: tr`כנף שחורה ענקית. פי 2.5 טילים וטעינה כפולה במהירות, אבל פונה לאט`, stats: [0.7, 0.3, 1],
    max: 1000, turbo: 1300, turboPush: 0.6, stall: 165, push: 0.42, pitch: 0.6, roll: 1.1, yaw: 0.28, turn: 0.45,
    stock: 2.5, reload: 0.5, bullets: 500, special: 'fleet', guns: [2.2, -0.05, -3.6], missiles: [1.6, -0.85, 0],
    size: 1.75, wide: 3, eye: [0, 1.15, -3.5], cabin: { nose: 0x24282d }, dial: [1400, 200], flames: [[-2.75, 0.2, 2.9, 0.75], [2.75, 0.2, 2.9, 0.75]],
    voice: { roar: 0.9, whine: 0.5, hum: 0.7, pitch: 0.6, turbo: 0.9 },
    ground: {
      fuel: { minutes: 9 }, gear: { rest: 2.1, mainAt: 0.9, side: 2.6 },
      landing: { fastest: 370, bank: 18 }, ground: { push: 7.5, noseUp: 175, takeoff: 215 }, glide: { ratio: 17, at: 80 }
    }
  },
  heli: {
    name: tr`מסוק`, price: 2000, about: tr`ממריא ישר למעלה, מרחף במקום, פונה חד וצולל. X עם חץ עושה סלטות ובורג`, stats: [0.15, 1, 0.2],
    max: 250, turbo: 380, turboPush: 1, stall: 0, push: 0.5, pitch: 0, roll: 0, yaw: 0, turn: 0,
    stock: 0.5, reload: 1, bullets: 700, help: 4.5, guns: [0.07, -1.05, -3.95], missiles: [1.7, -0.8, -0.8],
    // front, back, side, boost (turbo), up, down, fall (no fuel), bump (a wall is only touched), soft (last metre before landing): m/s. turn: radians per second.
    // push, brake, lift: how quickly the speed changes. lean, wind, tilt (most, degrees): how it leans. start, stop: seconds of the rotor. dust, wide, highest: metres.
    // climb, dive: up and down when it flies fast. carve: how much the sideways keys turn it then. hardest: the sharpest turn. slip: how much it slides in a turn (0 to 1).
    // tricks: seconds of every stunt. dash: speed to the side in a roll. loop: slowest speed in a loop. room: lowest height for a stunt.
    heli: { front: 70, back: 26, side: 36, boost: 105, up: 17, down: 13, climb: 38, dive: 62, fall: 6, bump: 7, soft: 1.3, turn: 2.3, carve: 1.5, hardest: 2.9, slip: 0.3, push: 1.1, brake: 1.7, lift: 2.8, lean: 0.0062, wind: 0.0016, tilt: 34,
      tricks: { roll: 0.95, flip: 1.15, loop: 2.4, spin: 0.75 }, dash: 42, loop: 45, room: 12, start: 1.6, stop: 3, dust: 16, wide: 3.4, highest: 2500 },
    size: 0.95, wide: 2.4, eye: [0, 0.55, -2.1], cabin: { nose: 0x27405c, heli: true }, dial: [500, 100], flames: [], stunts: 0.5,
    voice: { roar: 0.3, whine: 0.7, hum: 0.6, pitch: 1.5, turbo: 0.3, rotor: 1 },
    ground: { fuel: { minutes: 8, turbo: 2 }, gear: { rest: 1.8, mainAt: 0, fixed: true, drag: 0, side: 1.2 }, landing: { fastest: 45, sink: 5, bank: 12, bounce: 3 }, ground: { takeoff: 9999, noseUp: 9999 } }
  },
  tanker: {
    name: tr`מטוס כיבוי`, price: 1500, about: tr`ממלא מים בטיסה נמוכה מעל הים או הירקון ושופך אותם על שריפות. כל שריפה שכבתה משלמת. בלי נשק`, stats: [0.22, 0.4, 0],
    max: 420, turbo: 520, turboPush: 0.5, stall: 105, push: 0.5, pitch: 0.75, roll: 1.25, yaw: 0.4, turn: 0.6,
    stock: 0, reload: 1, bullets: 0, guns: [1, 0, 0], missiles: [1, 0, 0],
    // drop: seconds until a full tank is empty. least: a short press. fill, airport: seconds to fill it.
    // scoop: filling works this close to the water, soft: the air carries the plane, ring: the ring is shown below this, metres.
    // sink (m/s), bank, nose (degrees): the hardest touch on the water. level: most bank while filling, degrees.
    tank: { drop: 9, least: 0.5, fill: 5, airport: 4, scoop: 8, soft: 12, ring: 450, sink: 8, bank: 20, nose: 22, level: 32 },
    size: 1.75, wide: 3, eye: [0, 1.0, -5.2], cabin: { nose: 0xf6c500, airliner: true }, dial: [600, 100], flames: [],
    voice: { roar: 0.45, whine: 0.1, hum: 4.5, pitch: 0.7, turbo: 0.4 },
    ground: {
      fuel: { minutes: 10 }, gear: { rest: 2.45, mainAt: 0.9, side: 1.7, belly: 1.75, fastest: 400 },
      landing: { fastest: 270, sink: 8, bank: 16 }, ground: { push: 6, brakes: 7, noseUp: 95, takeoff: 125 }, glide: { ratio: 13, at: 50 }
    }
  },
  unicorn: {
    name: tr`חד־קרן`, price: 6000, about: tr`הטורבו שלו הוא קשת בענן, והקרן יורה כוכבים וניצוצות. דוהר על המסלול. פעלולים משלמים פי 1.5`, stats: [0.75, 0.85, 0.6],
    max: 1000, turbo: 1600, turboPush: 1, stall: 130, push: 0.65, pitch: 1.2, roll: 3, yaw: 0.5, turn: 0.52,
    stock: 1.5, reload: 0.75, bullets: 900, guns: [0, 2.3, -4.85], missiles: [0, 2.3, -5.2], stunts: 1.5,
    magic: true, rainbow: [0, 0.18, 2.25],                          // magic: stars and confetti, see rainbow.js. rainbow: where it comes out
    size: 1.12, wide: 2.2, eye: [0, 2.2, -0.35], cabin: { nose: 0xffffff, unicorn: true }, dial: [1600, 200], flames: [],
    voice: { roar: 0.12, whine: 0, hum: 0, pitch: 1, turbo: 0.35, magic: 1 },
    ground: {
      fuel: { minutes: 7 }, gear: { rest: 2, mainAt: 1.3, side: 0.4, belly: 1.1 },
      landing: { fastest: 380 }, ground: { push: 12, brakes: 10, noseUp: 140, takeoff: 175 }, glide: { ratio: 11, at: 65 }
    }
  },
  gunship: {
    name: tr`מסוק תקיפה`, price: 5500, about: tr`התותח מסתובב לבד אל המטרה. C יורה 8 רקטות, X משחרר נורים. חזק ומשוריין, פונה קצת לאט יותר`, stats: [0.25, 0.75, 0.8],
    max: 300, turbo: 460, turboPush: 1, stall: 0, push: 0.5, pitch: 0, roll: 0, yaw: 0, turn: 0,
    stock: 0.5, ready: 2, reload: 1.8, heavy: 110, bullets: 300, help: 4.5, guns: [0, -1.2, -5], missiles: [2.35, -0.85, -0.9], armor: 0.65,
    // The gun: bullets a second, how many normal bullets one counts for, where it turns, how long it is, and how far it turns to the sides, up and down (degrees).
    cannon: { rate: 6, power: 3, at: [0, -1.12, -3.45], barrel: 1.75, wide: 50, up: 18, down: 62 },
    // Salvos of rockets: how many in one, how many salvos, seconds between them, seconds to fill one, where they leave. power: from a boat. reach: metres.
    rockets: { count: 8, salvos: 4, reload: 6, fill: 1.5, at: [1.5, -0.88, -1.5], power: 16, reach: 11 }, flares: 12,
    heli: { front: 84, back: 24, side: 34, boost: 128, up: 16, down: 13, climb: 38, dive: 66, fall: 6, bump: 9, soft: 1.3, turn: 1.85, carve: 1.2, hardest: 2.35, slip: 0.34, push: 0.95, brake: 1.5, lift: 2.5, lean: 0.0062, wind: 0.0014, tilt: 32, wheels: true, flares: true,
      tricks: { roll: 1.1, flip: 1.3, loop: 2.6, spin: 0.9 }, dash: 40, loop: 50, room: 14, start: 1.8, stop: 3, dust: 18, wide: 3.8, highest: 2500 },
    size: 1.12, wide: 2.6, eye: [0, 0.98, -1.75], cabin: { nose: 0x5b6040, heli: true }, dial: [500, 100], flames: [], stunts: 0.5,
    voice: { roar: 0.42, whine: 0.75, hum: 0.8, pitch: 1.25, turbo: 0.35, rotor: 1.15, cannon: 1 },
    ground: { fuel: { minutes: 8, turbo: 2 }, gear: { rest: 2.05, mainAt: -1.1, fixed: true, drag: 0, side: 1.25 }, landing: { fastest: 45, sink: 5.5, bank: 12, bounce: 3 }, ground: { takeoff: 9999, noseUp: 9999 } }
  },
  // The four of jets.js.
  dart: {
    name: tr`מיירט קל`, price: 2800, about: tr`קטן וזריז מאוד, עם תותח חזק שמפיל ציידים מהר. מעט טילים, ונפגע בקלות`, stats: [0.8, 0.95, 0.2],
    max: 1050, turbo: 1550, turboPush: 1.1, stall: 150, push: 0.7, pitch: 1.4, roll: 3.6, yaw: 0.5, turn: 0.6,
    stock: 0.5, reload: 1, bullets: 420, special: 'long', armor: 1.3, barrel: { rate: 13, power: 2, foe: 2 }, guns: [0.42, -0.42, -3.6], missiles: [1.95, -0.5, 0.4],
    size: 1.05, wide: 2, eye: [0, 0.92, -3.35], cabin: { nose: 0x22384f }, dial: [1600, 200], flames: [[0, 0, 5.65, 1.1]],
    voice: { roar: 0.85, whine: 1.5, hum: 1.5, pitch: 1.35, turbo: 0.95, shot: 0.78 },
    ground: {
      fuel: { minutes: 5 }, gear: { rest: 1.72, mainAt: 1.1, side: 1.35 },
      landing: { fastest: 390 }, ground: { push: 13, brakes: 10, noseUp: 160, takeoff: 200 }, glide: { ratio: 9, at: 75 }
    }
  },
  tusk: {
    name: tr`מטוס תקיפה`, price: 4000, about: tr`איטי ומשוריין, עם תותח ענק באף. הטוב ביותר נגד סירות וקבוצות על החוף`, stats: [0.3, 0.4, 0.45],
    max: 650, turbo: 820, turboPush: 0.6, stall: 130, push: 0.5, pitch: 0.8, roll: 1.5, yaw: 0.4, turn: 0.55,
    stock: 1, reload: 1, bullets: 600, special: 'cluster', armor: 0.4, heavy: 90, barrel: { rate: 11, power: 4, foe: 2, reach: 8 }, guns: [0, -0.42, -8.2], missiles: [4.75, -0.8, -0.4],
    size: 1.5, wide: 2.6, eye: [0, 1.32, -4.7], cabin: { nose: 0x48523c }, dial: [900, 100], flames: [[-1.32, 1.32, 4.65, 0.7], [1.32, 1.32, 4.65, 0.7]],
    voice: { roar: 0.6, whine: 1.7, hum: 2.2, pitch: 0.55, turbo: 0.6, cannon: 1, shot: 1.12 },
    ground: {
      fuel: { minutes: 10 }, gear: { rest: 2.25, mainAt: 0.5, side: 2.05, belly: 1.2 },
      landing: { fastest: 330, sink: 9 }, ground: { push: 8, brakes: 9, noseUp: 115, takeoff: 150 }, glide: { ratio: 13, at: 60 }
    }
  },
  swing: {
    name: tr`מטוס קרב כבד`, price: 8800, about: tr`הכנפיים נפתחות ונסגרות לפי המהירות. ארבעה טילים מוכנים, ו־F יורה בבת אחת עד ארבע מטרות שונות`, stats: [0.95, 0.6, 0.8],
    max: 1150, turbo: 1850, turboPush: 0.9, stall: 185, push: 0.5, pitch: 0.95, roll: 1.8, yaw: 0.36, turn: 0.5,
    stock: 2, ready: 4, locks: 4, reload: 0.9, bullets: 600, special: 'salvo', armor: 0.85, guns: [0.5, -0.1, -6.2], missiles: [2.62, -0.8, -0.8],
    sweep: { from: 480, to: 900, pitch: [0.95, 0.68], roll: [1.8, 2.5], stall: [140, 185] },
    size: 1.6, wide: 2.8, eye: [0, 1.16, -6.1], cabin: { nose: 0x20272e }, dial: [2000, 400], flames: [[-1.42, -0.2, 8.0, 1.45], [1.42, -0.2, 8.0, 1.45]],
    voice: { roar: 1.6, whine: 0.7, hum: 1.0, pitch: 0.65, turbo: 1.5, shot: 0.9 },
    ground: {
      fuel: { minutes: 7 }, gear: { rest: 2.2, mainAt: 1.7, side: 2.15 },
      landing: { fastest: 390, sink: 7 }, ground: { push: 12, brakes: 10, noseUp: 165, takeoff: 205 }, glide: { ratio: 11, at: 75 }
    }
  },
  ghost: {
    name: tr`מטוס קרב חמקן`, price: 11500, about: tr`ציידים רואים אותו רק מקרוב, עד שהוא יורה. הטילים יוצאים מתוך הגוף`, stats: [0.88, 0.7, 0.4],
    max: 1100, turbo: 1700, turboPush: 0.9, stall: 165, push: 0.6, pitch: 1.0, roll: 2.4, yaw: 0.42, turn: 0.52,
    stock: 1, reload: 0.7, bullets: 450, quiet: { near: 420, after: 10 }, guns: [1.0, 0.3, -3.2], missiles: [0.32, -1.25, -0.6],
    size: 1.4, wide: 2.5, eye: [0, 1.0, -4.55], cabin: { nose: 0x42484f }, dial: [1800, 200], flames: [[-0.86, -0.06, 7.15, 1.05], [0.86, -0.06, 7.15, 1.05]],
    voice: { roar: 0.7, whine: 0.35, hum: 0.5, pitch: 0.8, turbo: 1.0, shot: 1.15 },
    ground: {
      fuel: { minutes: 7 }, gear: { rest: 2.0, mainAt: 1.3, side: 1.85, belly: 1.05 },
      landing: { fastest: 400 }, ground: { push: 12, brakes: 10, noseUp: 170, takeoff: 210 }, glide: { ratio: 11, at: 80 }
    }
  },
  falcon: {
    name: tr`בז המדבר`, price: 0, award: tr`פרס: מקבלים אותו כשמשמידים את בסיס הטילים במדבר`, about: tr`כנפיים שפונות קדימה: פונה חד יותר מכל מטוס, F יורה עד ארבעה טילים, וציידים רואים אותו רק מקרוב`, stats: [0.92, 1, 0.8],
    max: 1180, turbo: 1950, turboPush: 1, stall: 135, push: 0.75, pitch: 1.35, roll: 3.1, yaw: 0.52, turn: 0.66,
    stock: 2, ready: 4, locks: 4, reload: 0.7, bullets: 800, special: 'salvo', armor: 0.8, quiet: { near: 520, after: 10 }, guns: [0.55, -0.1, -5.8], missiles: [2.5, -0.55, 1.4],
    size: 1.45, wide: 2.6, eye: [0, 1.12, -4.8], cabin: { nose: 0x241a14 }, dial: [2000, 400], flames: [[-1.0, -0.22, 7.5, 1.3], [1.0, -0.22, 7.5, 1.3]],
    voice: { roar: 1.4, whine: 0.8, hum: 0.9, pitch: 0.95, turbo: 1.5, shot: 1.0 },
    ground: {
      fuel: { minutes: 10 }, gear: { rest: 2.1, mainAt: 1.4, side: 1.95 },
      landing: { fastest: 400, sink: 8.5 }, ground: { push: 13, brakes: 11, noseUp: 140, takeoff: 180 }, glide: { ratio: 12, at: 72 }
    }
  },
  phoenix: {
    name: tr`הפניקס`, price: 0, award: tr`פרס: מקבלים אותו כשמנצחים את ארץ האויב`, about: tr`המטוס של המנצחים: הכי מהיר, הכי זריז, ושני טילים בבת אחת`, stats: [1, 1, 0.8],
    max: 1300, turbo: 2100, turboPush: 1, stall: 150, push: 0.7, pitch: 1.2, roll: 2.8, yaw: 0.46, turn: 0.58,
    stock: 2, ready: 4, locks: 2, reload: 0.6, bullets: 700, special: 'salvo', armor: 0.75, guns: [0.55, -0.1, -5.4], missiles: [2.4, -0.55, 0.2],
    size: 1.45, wide: 2.6, eye: [0, 1.12, -4.4], cabin: { nose: 0xe8a81c }, dial: [2200, 400], flames: [[-0.95, -0.2, 7.5, 1.3], [0.95, -0.2, 7.5, 1.3]],
    voice: { roar: 1.5, whine: 0.6, hum: 0.9, pitch: 0.85, turbo: 1.5, shot: 1.0 },
    ground: {
      fuel: { minutes: 9 }, gear: { rest: 2.1, mainAt: 1.4, side: 1.9 },
      landing: { fastest: 400, sink: 8 }, ground: { push: 13, brakes: 11, noseUp: 150, takeoff: 190 }, glide: { ratio: 12, at: 75 }
    }
  }
};
// The army helicopter that waits on the ship for the commandos (see ops.js). Its gun turns much further to the sides: it can circle around the soldiers and shoot.
PLANES.storm = { ...PLANES.gunship, name: tr`מסוק סער`, price: 0, award: tr`מחכה על המשחתת בארץ האויב, למבצעי הלוחמים`, about: tr`מסוק צבאי ל־8 לוחמים. התותח מסתובב ומכוון לבד, C יורה רקטות`, stats: [0.27, 0.7, 0.8], max: 310, turbo: 470, armor: 0.55, bullets: 600,
  missiles: [2.4, -0.2, -0.8], guns: [0, -1.2, -4.9], cannon: { rate: 8, power: 3, at: [0, -1.18, -3.3], barrel: 1.65, wide: 115, up: 20, down: 78 }, rockets: { ...PLANES.gunship.rockets, at: [1.75, -0.36, -1.1] }, cabin: { nose: 0x424935, heli: true },
  ground: { ...PLANES.gunship.ground, gear: { ...PLANES.gunship.ground.gear, mainAt: -2.2, side: 1.45 } } };
// The prize for all the operations of the commandos: a black helicopter (see ops.js).
PLANES.owl = { ...PLANES.gunship, name: tr`הינשוף`, price: 0, award: tr`פרס: מקבלים אותו אחרי שלושת מבצעי הלוחמים`, about: tr`מסוק חמקן שאי אפשר לקנות: מהיר ומשוריין יותר ממסוק התקיפה`, stats: [0.32, 0.9, 0.9], max: 370, turbo: 570, armor: 0.5, bullets: 450,
  cannon: { ...PLANES.gunship.cannon, power: 4 }, heli: { ...PLANES.gunship.heli, front: 104, boost: 158, side: 40, push: 1.15, turn: 2.2, hardest: 2.8 }, cabin: { nose: 0x23282e, heli: true } };
// The pages of the shop.
window.PLANE_GROUPS = [
  { name: tr`מטוסים קלים`, ids: ['jet', 'biplane', 'stunt'] },
  { name: tr`מטוסי קרב`, ids: ['dart', 'fighter', 'swing', 'ghost'] },
  { name: tr`מפציצים`, ids: ['tusk', 'stealth'] },
  { name: tr`מסוקים`, ids: ['heli', 'gunship', 'storm', 'owl'] },
  { name: tr`מיוחדים`, ids: ['tanker', 'airliner', 'unicorn', 'phoenix', 'falcon'] }
];

window.createHangar = function createHangar(parts) {
  'use strict';
  const { plane, jet, dress, flight, landing, missiles, gun, turbo, views, sound, money, explosion, fly, LANDING, airport, copter, tanker, fires, newJet } = parts;
  const PLACE = 'flight-simulator-planes', IDS = Object.keys(PLANES), { damp } = THREE.MathUtils;
  const TEXT = {
    unarmed: tr`במטוס הנוסעים אין נשק`, boarded: tr`הנוסעים עלו. טיסה רגועה ונחיתה רכה משלמות יותר`, wild: tr`הנוסעים מבקשים לטוס רגוע`,
    enough: tr`הנוסעים ראו את כל העיר. אפשר לחזור ולנחות`, paid: tr`הנוסעים נחתו`, short: tr`הטיסה הייתה קצרה מדי, והנוסעים לא שילמו`
  };
  const models = createModels(plane.userData.workshop);

  // ---------- What I own, kept in the browser ----------
  let owned = new Set(['jet']), id = 'jet';
  try {
    const saved = JSON.parse(localStorage.getItem(PLACE));
    for (const one of saved.owned) if (PLANES[one]) owned.add(one);
    if (owned.has(saved.now)) id = saved.now;
  } catch { /* nothing saved, or saving is not allowed */ }
  const save = () => { try { localStorage.setItem(PLACE, JSON.stringify({ owned: [...owned], now: id })); } catch { /* play without saving */ } };

  // ---------- Changing the plane ----------
  const plain = JSON.parse(JSON.stringify(LANDING)), built = { jet };
  const { help } = gun.SETTINGS, lines = [...document.querySelectorAll('#help span')].map((line) => [line, line.textContent, line.dataset]);
  let shop = null, current = jet, spin = 0, tilt = 0, moved = 0, open = 0;   // moved: the wings that fold, or the doors of the missiles; open: seconds that the doors stay open
  function mount(next) {
    id = next;
    const spec = PLANES[id];
    for (const group in plain) if (typeof plain[group] === 'object') { for (const key in LANDING[group]) delete LANDING[group][key]; Object.assign(LANDING[group], plain[group], spec.ground[group]); }
    if (!built[id]) { built[id] = models.build(id, createGear, LANDING.gear); dress(built[id].group); }
    plane.remove(current.group); current = built[id]; plane.add(current.group);
    Object.assign(fly, { max: spec.max / 3.6, stall: spec.stall / 3.6, push: spec.push, yaw: spec.yaw, wide: spec.wide, tank: spec.tank });
    turbo.SETTINGS.speed = spec.turbo / 3.6; turbo.SETTINGS.push = spec.turboPush; turbo.place(spec.flames);
    missiles.SETTINGS.from = spec.missiles; gun.SETTINGS.from = spec.guns; gun.SETTINGS.help = spec.help || help; tune(); gun.SETTINGS.turret = spec.cannon ? parts.turret() : null; gun.SETTINGS.magic = missiles.SETTINGS.magic = !!spec.magic;
    money.SETTINGS.stunts = spec.stunts || 1;
    explosion.suit(...(id === 'jet' ? [0xd8d8d4, 0xe6ad00] : models.SHAPES[id].colors));
    views.suit(spec); sound.voice(spec.voice);
    // The soft shadow under the plane: the jet has its own, the others use their outline.
    const { span, long } = models.SHAPES[id], metres = Math.max(span, long) * 1.2;
    landing.silhouette(id === 'jet' ? null : (g, size) => models.outline(id, g, size / metres, true), metres);
    document.body.classList.toggle('heli', !!spec.heli); document.body.classList.toggle('gunship', !!spec.rockets);
    document.body.classList.toggle('unarmed', !spec.stock); document.body.classList.toggle('wet', !!spec.tank);
    for (const [line, normal, other] of lines) line.textContent = spec.heli && other.heli || spec.tank && other.tank || normal;   // the same keys do other things
    tilt = 0; trip = null; moved = 0; open = 0; if (current.act) current.act(0); parts.arsenal()?.wear(current.group);
  }
  // What the shop adds to every plane. weight: how quickly it still turns with the armour. rate, power, blast: the gun.
  const load = { cannon: 1, warhead: 1, armor: 1, weight: 1, rate: 1, power: 1, blast: false };
  function tune() {
    const spec = PLANES[id], w = load.weight, strong = spec.cannon || spec.barrel || { rate: gun.RATE, power: 1 };
    Object.assign(fly, { pitch: spec.pitch * w, roll: spec.roll * w, turn: spec.turn * w, heli: spec.heli && (w === 1 ? spec.heli : { ...spec.heli, turn: spec.heli.turn * w, carve: spec.heli.carve * w, hardest: spec.heli.hardest * w }) });
    missiles.SETTINGS.power = load.warhead > 1 ? (spec.heavy || 50) * load.warhead : spec.heavy;       // a prize (see ops.js)
    // A quicker gun carries more bullets, so it can shoot as long as before. Friends feel every bullet as always.
    Object.assign(gun.SETTINGS, { rate: strong.rate * load.rate, power: strong.power * load.power * load.cannon, foe: strong.foe || strong.power, reach: strong.reach, blast: load.blast || load.cannon > 1, ammo: Math.round(spec.bullets * load.rate / 10) * 10 });
  }
  // One more plane of some kind, for a friend (see mates.js).
  function twin(kind) {
    const size = { ...plain.gear, ...PLANES[kind].ground.gear };
    if (kind !== 'jet') return models.build(kind, createGear, size);
    const group = newJet();
    return { group, gear: createGear(group, size) };
  }
  // Only a plane that stands still at the airport can be changed. lend: also one that is not mine, for one flight.
  const lend = (next) => choose(next, true);
  function choose(next, lent = false) {
    if ((!owned.has(next) && !lent) || !landing.parked || next === id) return false;
    mount(next); shop.apply();
    // A helicopter can stand on the grass, a plane cannot start from there: it waits on the runway.
    if (!PLANES[next].heli && airport.under(plane.position.x, plane.position.z) === 'grass') { plane.position.set(airport.x, 0, airport.north + LANDING.start.from); landing.park(LANDING.start.toward); }
    missiles.reset(); gun.reset(); turbo.reset(); sound.reset(); views.reset(); landing.changed(); copter.reset(); tanker.reset();
    if (!lent || owned.has(next)) save();
    return true;
  }
  function buy(next) {
    const { price, award } = PLANES[next];
    if (award || owned.has(next) || !landing.parked || price > money.amount) return false;
    money.change(-price); owned.add(next); save();
    return choose(next);
  }
  // A prize that cannot be bought.
  function give(next) { owned.add(next); save(); }
  // Everything starts over. Returns true if the plane had to be changed.
  function clear() { const other = id !== 'jet'; owned = new Set(['jet']); if (other) mount('jet'); fires.clear(); save(); return other; }

  // ---------- Colored smoke of the stunt plane ----------
  const PUFFS = 2600, GAP = 1.5, { cards, show, time } = missiles.drawing;
  const smoke = cards(PUFFS, {
    shape: 'float wide = max(0.4 + 0.7 * (1.0 - exp(-age * 9.0)) + 2.2 * (1.0 - exp(-age * 0.6)), vFar * 0.0016);',
    color: `
      vec2 at = vAt * vec2(0.3, 0.2) + fract(vSeed * 37.0) * vec2(7.3, 3.1);
      float n = texture2D(noise, at).r * 0.65 + texture2D(noise, at * 2.6).r * 0.35;
      float cover = smoothstep(1.0, 0.45, r + (0.5 - n) * 0.7) * 0.85 * (1.0 - smoothstep(0.3, 1.0, vAge)) * smoothstep(1.5, 8.0, vFar);
      vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (vSeed + vec3(0.0, 0.33, 0.67)));
      vec3 color = mix(vec3(0.25), rainbow * rainbow * 1.6 + 0.04, 0.9) * (0.65 + 0.7 * n);`
  }, THREE.OneMinusSrcAlphaFactor);
  smoke.mesh.material.uniforms.life = { value: 14 };
  show(smoke.mesh, 1003);
  const rainbow = createRainbow(missiles.drawing), ahead = new THREE.Vector3();
  smoke.mesh.visible = false; let last = -1e6;                    // drawn only while there is smoke
  const tail = new THREE.Vector3(), before = new THREE.Vector3(), way = new THREE.Vector3(), spot = new THREE.Vector3();
  let next = 0, gap = 0, hue = 0, smoking = false;
  function trail(dt, place) {
    tail.set(...place).applyQuaternion(plane.quaternion).add(plane.position);
    if (!smoking) { before.copy(tail); gap = 0; smoking = true; }
    const long = before.distanceTo(tail);
    if (long > 0) way.subVectors(tail, before).divideScalar(long);
    for (; gap < long; gap += GAP) {
      const { center, along, info } = smoke.data;
      spot.lerpVectors(before, tail, gap / long).toArray(center.array, next * 3);
      along.array.set([way.x * GAP * 2.5, way.y * GAP * 2.5, way.z * GAP * 2.5], next * 3);
      hue = (hue + 0.0045) % 1;
      info.array.set([time.value - dt * (1 - gap / long), hue], next * 2);
      next = (next + 1) % PUFFS;
    }
    gap -= long; before.copy(tail); smoke.touch(); last = time.value;
  }

  // ---------- Passengers ----------
  let trip = null;
  const up = new THREE.Vector3();
  function carry(dt, rule) {
    if (flight.crashed) { trip = null; return; }
    if (!landing.grounded) {
      if (!trip) { trip = { km: 0, calm: 1, told: false, warned: 0 }; landing.say(TEXT.boarded, 4); }
      trip.km += flight.speed * dt / 1000; trip.warned -= dt;
      up.set(0, 1, 0).applyQuaternion(plane.quaternion);
      if (up.y < Math.cos(rule.bank * Math.PI / 180)) {
        trip.calm = Math.max(0.3, trip.calm - 0.08 * dt);
        if (trip.warned <= 0) { trip.warned = 12; landing.say(TEXT.wild, 3); }
      }
      if (!trip.told && trip.km >= rule.longest) { trip.told = true; landing.say(TEXT.enough, 5); }
    } else if (trip && landing.parked) {
      if (trip.km < rule.shortest) landing.say(TEXT.short, 4);
      else {
        money.pay(TEXT.paid, Math.round(Math.min(trip.km, rule.longest) * rule.each * trip.calm));
        if (landing.sink <= rule.sink) money.pay(tr`בונוס נחיתה רכה`, rule.soft);
      }
      trip = null;
    }
  }

  // ---------- Every frame ----------
  function reset() { rainbow.reset(); smoking = false; smoke.data.info.array.fill(-1e6); smoke.touch(); last = -1e6; trip = null; tilt = 0; open = 0; }
  // How far the part that moves should be: by the speed (m/s), or because a missile leaves.
  const folded = (spec, speed) => { const k = THREE.MathUtils.clamp((speed * 3.6 - spec.sweep.from) / (spec.sweep.to - spec.sweep.from), 0, 1); return k * k * (3 - 2 * k); };
  function pose(model, spec, speed, seconds, old, dt) {
    if (!model.act) return 0;
    const wish = spec.sweep ? folded(spec, speed) : seconds > 0 ? 1 : 0, now = damp(old, wish, spec.sweep ? 2.2 : wish ? 14 : 5, dt), near = Math.abs(now - wish) < 0.002 ? wish : now;
    if (near !== old) model.act(near);
    return near;
  }
  const fired = () => { open = 0.9; };
  function update(dt) {
    const spec = PLANES[id], { gear } = LANDING, group = current.group;
    spin = damp(spin, flight.crashed || landing.fuel <= 0 ? 0 : 16 + 60 * flight.throttle + (landing.grounded && !flight.throttle ? -4 : 0), 1.5, dt);
    if (current.spin) current.spin(dt, spin);
    moved = pose(current, spec, flight.speed, open -= dt, moved, dt);
    if (spec.sweep) for (const key of ['pitch', 'roll', 'stall']) fly[key] = (spec.sweep[key][0] + (spec.sweep[key][1] - spec.sweep[key][0]) * moved) * (key === 'stall' ? 1 / 3.6 : load.weight);
    views.spin(dt, spin);
    if (gear.tilt) { // on the ground the tail wheel comes down when the plane is slow
      tilt = damp(tilt, landing.grounded && flight.speed < 18 ? gear.tilt : 0, landing.grounded ? 3 : 6, dt);
      const y = -gear.rest, z = gear.mainAt, c = Math.cos(tilt), s = Math.sin(tilt);
      group.rotation.x = tilt; group.position.set(0, y - (y * c - z * s), z - (y * s + z * c));
    }
    if (spec.smoke && turbo.active && !flight.crashed) trail(dt, spec.smoke); else smoking = false;
    if (spec.rainbow) rainbow.follow('me', tail.set(...spec.rainbow).applyQuaternion(plane.quaternion).add(plane.position), ahead.set(0, 0, -1).applyQuaternion(plane.quaternion), turbo.active && !flight.crashed, dt);
    rainbow.update();
    smoke.mesh.visible = time.value - last < 14;
    if (spec.passengers) carry(dt, spec.passengers);
  }

  return {
    TEXT, pose, fired, load, tune, get armor() { return (PLANES[id].armor || 1) * load.armor; }, get fairArmor() { return (PLANES[id].armor || 1) * (1 + load.armor) / 2; }, get moved() { return moved; }, owned: (one) => owned.has(one), choose, lend, buy, give, clear, reset, update, twin, melt: models.melt, model3d: (kind) => models.build(kind), outline: models.outline, SHAPES: models.SHAPES, IDS, rainbow,
    gear: { pose: (...pose) => current.gear.pose(...pose) },
    start(theShop) { shop = theShop; mount(id); shop.apply(); },
    get id() { return id; }, get spec() { return PLANES[id]; }, get trip() { return trip; }, get model() { return current.group; }, get current() { return current; }
  };
};
