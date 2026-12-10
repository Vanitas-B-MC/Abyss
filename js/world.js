/*
 * Le monde : un océan ouvert d'environ 2,8 km de large avec un fond marin en relief.
 * Biomes : Lagon (centre), Plaines, Forêt lumineuse, Canyons rouges, Champs de cristal,
 * Grande Fosse (jusqu'à 1 200 m), Forêt de kelp, Récif aux champignons, Champs de lave,
 * et l'Épave de l'Argonaute. Tout autour : le Grand Vide (300 m d'eau sans fond),
 * puis la Zone morte, territoire des Colosses et du Titan.
 * Tout est calculé par des formules : aucun fichier de niveau.
 */
window.W = window.W || {};
(function (W, GX) {
  'use strict';

  const SC = 1.75;       // échelle de la carte (les biomes sont 1,75 fois plus grands qu'avant)
  W.SC = SC;
  W.SAFE = 1400;         // fin du fond marin : au-delà commence le Grand Vide
  W.DEAD = 1700;         // après 300 m de vide : la vraie Zone morte
  W.EDGE = 2400;         // limite absolue du monde
  // positions d'origine (avant agrandissement), utilisées par les formules du relief
  const B0 = {
    lagon: { name: 'Le Lagon', x: 0, z: 0, r: 170 },
    foret: { name: 'La Forêt Lumineuse', x: 300, z: -260, r: 170 },
    canyons: { name: 'Les Canyons Rouges', x: -330, z: 10, r: 190 },
    cristal: { name: 'Les Champs de Cristal', x: -40, z: 350, r: 170 },
    fosse: { name: 'La Grande Fosse', x: 320, z: 290, r: 150 },
    kelp: { name: 'La Forêt de Kelp', x: -200, z: -571, r: 150 },
    champi: { name: 'Le Récif aux Champignons', x: -520, z: 330, r: 150 },
    lave: { name: 'Les Champs de Lave', x: 600, z: -40, r: 160 },
    epave: { name: 'L’Épave de l’Argonaute', x: -150, z: -190, r: 40 },
  };
  W.BIOMES = Object.fromEntries(Object.entries(B0).map(([k, b]) => [k, { ...b, x: b.x * SC, z: b.z * SC, r: b.r * SC }]));
  const B = W.BIOMES;

  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x, z, b) => Math.hypot(x - b.x, z - b.z);

  // ---------- hauteur du fond marin ----------
  W.height = (x, z) => {
    const dReal = Math.hypot(x, z);
    // ondulations (à l'échelle réelle : le détail garde la même taille)
    const wav = 11 * Math.sin(x * 0.013 + z * 0.007) + 8 * Math.sin(-x * 0.021 + z * 0.017) + 5 * Math.sin(x * 0.05) * Math.sin(z * 0.043) + 2 * Math.sin(x * 0.17 + z * 0.13);
    // les grandes formes sont calculées dans les coordonnées d'origine, puis agrandies
    const rx = x, rz = z;
    x /= SC; z /= SC;
    const d = Math.hypot(x, z);
    // pente générale : peu profond au centre, plus profond vers l'extérieur
    let h = -18 - Math.pow(Math.min(d, 800) / 520, 1.6) * 170;
    h += wav;
    // lagon : fond de sable presque plat
    const kl = 1 - smooth(110, 170, dist(x, z, B0.lagon));
    h = lerp(h, -22 + 4 * Math.sin(rx * 0.04) * Math.sin(rz * 0.035), kl);
    // forêt lumineuse : plateau vers -100 m
    const kf = 1 - smooth(110, 175, dist(x, z, B0.foret));
    h = lerp(h, -100 + 6 * Math.sin(rx * 0.03 + rz * 0.02), kf);
    // canyons : vallées profondes et crêtes
    const kc = 1 - smooth(120, 200, dist(x, z, B0.canyons));
    if (kc > 0) {
      const ridge = Math.abs(Math.sin(x * 0.018 + Math.sin(z * 0.012) * 2.2));
      h = lerp(h, -150 - (1 - ridge) * 230 + Math.sin(z * 0.03) * 15, kc);
    }
    // champs de cristal : grand plateau vers -280 m
    const kx = 1 - smooth(110, 175, dist(x, z, B0.cristal));
    h = lerp(h, -280 + 8 * Math.sin(rx * 0.05 + rz * 0.04), kx);
    // forêt de kelp : fond de sable clair, peu profond (-72 m), où le kelp monte jusqu'à la surface
    const kk = 1 - smooth(100, 165, dist(x, z, B0.kelp));
    h = lerp(h, -72 + 5 * Math.sin(rx * 0.05 + rz * 0.03) + 3 * Math.sin(rz * 0.09), kk);
    // récif aux champignons : collines vers -165 m
    const km = 1 - smooth(100, 165, dist(x, z, B0.champi));
    h = lerp(h, -165 + 9 * Math.sin(rx * 0.04) * Math.cos(rz * 0.05), km);
    // champs de lave : cuvette à -390 m avec un volcan au centre (cratère à -310 m)
    const kv = 1 - smooth(110, 180, dist(x, z, B0.lave));
    if (kv > 0) {
      const dv = Math.hypot(rx - B0.lave.x * SC, rz - B0.lave.z * SC);
      const volc = 150 * (1 - smooth(35, 175, dv)) - 85 * (1 - smooth(22, 36, dv)); // cône + cratère à fond plat
      h = lerp(h, -390 + volc + 6 * Math.sin(rx * 0.07) * Math.sin(rz * 0.06), kv);
    }
    // l'épave : un petit plateau de sable plat
    const ke = 1 - smooth(22, 45, dist(x, z, B0.epave));
    h = lerp(h, -62, ke);
    // grande fosse : fond à -1 200 m, parois abruptes
    const df = dist(x, z, B0.fosse);
    const kp = 1 - smooth(70, 145, df);
    h = lerp(h, -1200 + 10 * Math.sin(rx * 0.06) * Math.sin(rz * 0.05), kp * kp * (3 - 2 * kp));
    // le Grand Vide : le fond plonge d'un coup
    h = lerp(h, -2300, smooth(W.SAFE, W.SAFE + 90, dReal));
    return h;
  };

  W.biomeAt = (x, z, y = 0) => {
    const d = Math.hypot(x, z);
    if (d > W.DEAD) return 'dead';
    if (d > W.SAFE) return 'vide';
    if (dist(x, z, B.fosse) < 150 * SC && y < -250) return 'fosse';
    let best = 'plaines', bd = Infinity;
    for (const [k, b] of Object.entries(B)) {
      if (k === 'fosse') continue;
      const dd = dist(x, z, b) / b.r;
      if (dd < 1 && dd < bd) { bd = dd; best = k; }
    }
    if (best === 'plaines' && dist(x, z, B.fosse) < 160 * SC) return 'fosse';
    return best;
  };
  W.BIOME_NAMES = { ...Object.fromEntries(Object.entries(B).map(([k, b]) => [k, b.name])), plaines: 'Les Plaines', vide: 'Le Grand Vide', dead: 'La Zone Morte' };

  const SOIL = {
    kelp: [0.58, 0.54, 0.38], champi: [0.38, 0.24, 0.42], lave: [0.2, 0.16, 0.16], epave: [0.5, 0.5, 0.4],
    lagon: [0.72, 0.66, 0.5], plaines: [0.38, 0.44, 0.34], foret: [0.22, 0.34, 0.3], canyons: [0.5, 0.24, 0.18],
    cristal: [0.32, 0.33, 0.48], fosse: [0.16, 0.13, 0.18], vide: [0.07, 0.08, 0.1], dead: [0.06, 0.06, 0.08],
  };

  // Garde un objet au-dessus du fond, sous la surface et dans le monde ; renvoie la force d'impact
  W.collide = (o, margin, vel) => {
    let impact = 0;
    if (o.y > -0.8) { o.y = -0.8; if (vel && vel[1] > 0) vel[1] = 0; }
    const lim = W.EDGE - 5;
    if (Math.abs(o.x) > lim) { o.x = Math.sign(o.x) * lim; if (vel) vel[0] = 0; }
    if (Math.abs(o.z) > lim) { o.z = Math.sign(o.z) * lim; if (vel) vel[2] = 0; }
    const h = W.height(o.x, o.z) + margin;
    if (o.y < h) {
      if (vel) {
        impact = Math.max(0, -vel[1]);
        // pente : on repousse aussi sur le côté, dans le sens de la descente du terrain
        const gx = W.height(o.x + 1, o.z) - W.height(o.x - 1, o.z), gz = W.height(o.x, o.z + 1) - W.height(o.x, o.z - 1);
        const slope = Math.hypot(gx, gz);
        if (slope > 1.5) {
          const hv = vel[0] * (-gx / slope) + vel[2] * (-gz / slope);
          impact = Math.max(impact, -hv);
          o.x -= (gx / slope) * 0.4; o.z -= (gz / slope) * 0.4;
        }
        if (vel[1] < 0) vel[1] = 0;
      }
      o.y = h;
    }
    return impact;
  };

  // ---------- génération du maillage ----------
  let seed = 4321;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  function basis(d) {
    const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let t1 = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]];
    const l = Math.hypot(...t1); t1 = t1.map((v) => v / l);
    const t2 = [d[1] * t1[2] - d[2] * t1[1], d[2] * t1[0] - d[0] * t1[2], d[0] * t1[1] - d[1] * t1[0]];
    return (o, s) => (p) => [o[0] + (p[0] * t1[0] + p[1] * d[0] + p[2] * t2[0]) * s[0], o[1] + (p[0] * t1[1] + p[1] * d[1] + p[2] * t2[1]) * s[1], o[2] + (p[0] * t1[2] + p[1] * d[2] + p[2] * t2[2]) * s[2]];
  }
  const groundAt = (x, z) => [x, W.height(x, z), z];

  // Le décor et le fond sont découpés en tuiles de 200 m : on ne dessine que celles autour du joueur
  const CELL = 200;
  const cellKey = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  // petit relief aléatoire mais identique pour un même point (sinon des fissures apparaissent entre les carreaux)
  const hash = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

  W.build = (R) => {
    seed = 4321;
    W.glows = [];
    W.vents = [];
    const terrainCells = new Map(), decoCells = new Map();
    const cellOf = (map, x, z) => { const k = cellKey(x, z); if (!map.has(k)) map.set(k, []); return map.get(k); };

    // fond marin : grille de 10 m jusqu'au bord du Grand Vide (au-delà, rien à voir : le vide)
    const STEP = 10, E = W.SAFE + 160;
    const jit = (px, pz) => [px, W.height(px, pz) + (hash(px, pz) - 0.5) * 1.2, pz];
    const soil = (p) => {
      const bi = W.biomeAt(p[0], p[2], p[1]);
      const k = 0.85 + 0.3 * Math.abs(Math.sin(p[0] * 0.31 + p[2] * 0.27));
      const deep = Math.max(0.35, 1 - (-p[1] - 200) / 1600);
      return SOIL[bi].map((v) => v * k * deep);
    };
    for (let x = -E; x < E; x += STEP) {
      for (let z = -E; z < E; z += STEP) {
        if (Math.hypot(x + STEP / 2, z + STEP / 2) > E) continue;
        const a = jit(x, z), b = jit(x + STEP, z), c = jit(x, z + STEP), d = jit(x + STEP, z + STEP);
        GX.append(cellOf(terrainCells, x, z), [a, c, b, b, c, d], soil, 0, { center: (p) => [p[0], p[1] - 50, p[2]] });
      }
    }

    // décor par biome
    const rock = [1, 2, 3, 4].map((i) => GX.Shape.ico(0.5, i * 57));
    const crystal = GX.Shape.ico(0.08, 5);
    const cone = GX.Shape.cyl(5, 0, 0.5);
    const stem = GX.Shape.cyl(5, 0.35, 0.5);
    const bulb = GX.Shape.ico(0.2, 9);
    const addRock = (p, s, col) => GX.append(cellOf(decoCells, p[0], p[2]), rock[Math.floor(rnd() * 4)], col, 0, { tf: (q) => [p[0] + q[0] * s, p[1] + q[1] * s * 0.65, p[2] + q[2] * s], center: p });
    const addGlow = (p, col, r = 16) => W.glows.push({ x: p[0], y: p[1], z: p[2], col, r });

    const N = 34000;
    let deco;
    for (let i = 0; i < N; i++) {
      const x = (rnd() * 2 - 1) * (W.SAFE + 40), z = (rnd() * 2 - 1) * (W.SAFE + 40);
      if (Math.hypot(x, z) > W.SAFE + 20) continue;
      const g = groundAt(x, z);
      deco = cellOf(decoCells, x, z);
      const bi = W.biomeAt(x, z, g[1]);
      const r = rnd();
      if (r < 0.22) { addRock(g, 1.5 + rnd() * 5, SOIL[bi].map((v) => v * 1.2)); continue; }
      switch (bi) {
        case 'lagon': {
          const col = [[1, 0.45, 0.5], [1, 0.65, 0.3], [0.6, 0.4, 1], [1, 0.9, 0.5], [0.3, 0.9, 0.8]][Math.floor(rnd() * 5)];
          for (let k = 0; k < 5; k++) {
            let d = [(rnd() - 0.5) * 0.9, 1, (rnd() - 0.5) * 0.9]; const l = Math.hypot(...d); d = d.map((v) => v / l);
            GX.append(deco, GX.Shape.cyl(4, 0.15, 0.35), col, 0.12, { tf: basis(d)(g, [1, 1.5 + rnd() * 2.5, 1]), center: g });
          }
          break;
        }
        case 'plaines': {
          for (let k = 0; k < 6; k++) {
            const o = [g[0] + (rnd() - 0.5) * 3, g[1], g[2] + (rnd() - 0.5) * 3];
            GX.append(deco, cone, [0.35, 0.55, 0.3], 0.05, { tf: basis([0, 1, 0])(o, [0.25, 1.2 + rnd() * 1.5, 0.25]), center: o });
          }
          if (rnd() < 0.25) { const top = [g[0], g[1] + 1, g[2]]; GX.append(deco, bulb, [1, 0.7, 0.3], 1.3, { tf: (q) => [top[0] + q[0] * 0.6, top[1] + q[1] * 0.6, top[2] + q[2] * 0.6], center: top }); if (rnd() < 0.4) addGlow(top, [0.6, 0.4, 0.15], 12); }
          break;
        }
        case 'foret': {
          // grandes tiges lumineuses (jusqu'à 45 m)
          const hgt = 18 + rnd() * 27;
          let d = [(rnd() - 0.5) * 0.15, 1, (rnd() - 0.5) * 0.15]; const l = Math.hypot(...d); d = d.map((v) => v / l);
          GX.append(deco, stem, [0.18, 0.45, 0.32], 0.15, { tf: basis(d)(g, [0.9, hgt, 0.9]), center: g });
          const col = rnd() < 0.5 ? [0.3, 1, 0.7] : [0.5, 0.9, 1];
          for (let k = 1; k <= 4; k++) {
            const t = (k / 4) * hgt;
            const p = [g[0] + d[0] * t + (rnd() - 0.5) * 2, g[1] + d[1] * t, g[2] + d[2] * t + (rnd() - 0.5) * 2];
            GX.append(deco, bulb, col, 1.3, { tf: (q) => [p[0] + q[0] * 0.9, p[1] + q[1] * 1.3, p[2] + q[2] * 0.9], center: p });
            if (k === 4 && rnd() < 0.5) addGlow(p, col.map((v) => v * 0.8), 20);
          }
          break;
        }
        case 'canyons': {
          if (rnd() < 0.35) {
            // cheminées hydrothermales qui rougeoient
            const hgt = 4 + rnd() * 8;
            GX.append(deco, GX.Shape.cyl(6, 0.6, 1.4), [0.25, 0.12, 0.1], 0, { tf: basis([0, 1, 0])(g, [1, hgt, 1]), center: g });
            const top = [g[0], g[1] + hgt, g[2]];
            GX.append(deco, bulb, [1, 0.4, 0.15], 1.8, { tf: (q) => [top[0] + q[0] * 0.8, top[1] + q[1] * 0.4, top[2] + q[2] * 0.8], center: top });
            addGlow([top[0], top[1] + 2, top[2]], [1, 0.35, 0.1], 22);
          } else addRock(g, 4 + rnd() * 9, [0.42, 0.2, 0.15]);
          break;
        }
        case 'cristal': {
          const n = 2 + Math.floor(rnd() * 4);
          const col = rnd() < 0.5 ? [0.55, 0.5, 1] : [0.4, 0.85, 1];
          for (let k = 0; k < n; k++) {
            let d = [(rnd() - 0.5) * 1.1, 1, (rnd() - 0.5) * 1.1]; const l = Math.hypot(...d); d = d.map((v) => v / l);
            const len = 3 + rnd() * 12, w = 0.6 + rnd() * 1.4;
            const c = [g[0] + d[0] * len * 0.5, g[1] + d[1] * len * 0.5, g[2] + d[2] * len * 0.5];
            GX.append(deco, crystal, col, 0.9, { tf: basis(d)(c, [w, len * 0.5, w]), center: c });
          }
          if (rnd() < 0.3) addGlow([g[0], g[1] + 5, g[2]], col.map((v) => v * 0.8), 22);
          break;
        }
        case 'fosse': {
          // plantes lumineuses accrochées aux parois de la fosse
          const col = [[0.3, 1, 0.5], [0.9, 0.3, 1], [1, 0.35, 0.3], [0.3, 0.9, 1]][Math.floor(rnd() * 4)];
          for (let k = 0; k < 3; k++) {
            let d = [(rnd() - 0.5), 1, (rnd() - 0.5)]; const l = Math.hypot(...d); d = d.map((v) => v / l);
            const len = 2 + rnd() * 4;
            GX.append(deco, cone, col.map((v) => v * 0.6), 0.6, { tf: basis(d)(g, [0.3, len, 0.3]), center: g });
            const tip = [g[0] + d[0] * len, g[1] + d[1] * len, g[2] + d[2] * len];
            GX.append(deco, bulb, col, 1.5, { tf: (q) => [tip[0] + q[0] * 0.45, tip[1] + q[1] * 0.45, tip[2] + q[2] * 0.45], center: tip });
          }
          if (rnd() < 0.45) addGlow([g[0], g[1] + 3, g[2]], col.map((v) => v * 0.9), 18);
          break;
        }
        case 'kelp': {
          // longues lanières de kelp qui montent vers la lumière, avec des flotteurs dorés
          if (rnd() < 0.55) {
            const hgt = Math.min(-g[1] - 3, 22 + rnd() * 45);
            const lean = [(rnd() - 0.5) * 0.12, 1, (rnd() - 0.5) * 0.12];
            const l = Math.hypot(...lean), d = lean.map((v) => v / l);
            const col = rnd() < 0.5 ? [0.36, 0.42, 0.14] : [0.45, 0.38, 0.12];
            GX.append(deco, GX.Shape.cyl(4, 0.18, 0.3), col, 0.03, { tf: basis(d)(g, [1, hgt, 1]), center: g });
            for (let k = 1; k < 7; k++) {
              const t = (k / 7) * hgt, side = k % 2 ? 1 : -1;
              const p = [g[0] + d[0] * t, g[1] + d[1] * t, g[2] + d[2] * t];
              const a = rnd() * Math.PI * 2;
              const dir = [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8];
              const dl = Math.hypot(...dir), dd = dir.map((v) => v / dl);
              GX.append(deco, GX.Shape.box(), col.map((v) => v * 1.15), 0.05, { tf: basis(dd)([p[0] + dd[0] * 1.6 * side, p[1] + dd[1] * 1.6, p[2] + dd[2] * 1.6 * side], [1.3, 3.4, 0.08]), center: p });
              if (k % 2 === 0) GX.append(deco, bulb, [1, 0.8, 0.3], 0.5, { tf: (q) => [p[0] + q[0] * 0.45, p[1] + q[1] * 0.6, p[2] + q[2] * 0.45], center: p });
            }
          } else {
            for (let k = 0; k < 5; k++) {
              const o = [g[0] + (rnd() - 0.5) * 3, g[1], g[2] + (rnd() - 0.5) * 3];
              GX.append(deco, cone, [0.4, 0.5, 0.2], 0.05, { tf: basis([0, 1, 0])(o, [0.3, 1.5 + rnd() * 2, 0.3]), center: o });
            }
          }
          break;
        }
        case 'champi': {
          // champignons géants : pied clair, chapeau sombre, lamelles lumineuses dessous
          const big = rnd() < 0.35;
          const hgt = big ? 10 + rnd() * 18 : 1.5 + rnd() * 4, cap = big ? hgt * (0.45 + rnd() * 0.25) : hgt * 0.7;
          const col = [[0.95, 0.4, 1], [0.4, 0.8, 1], [1, 0.45, 0.6], [0.6, 1, 0.75]][Math.floor(rnd() * 4)];
          const lean = [(rnd() - 0.5) * 0.4, 1, (rnd() - 0.5) * 0.4];
          const l = Math.hypot(...lean), d = lean.map((v) => v / l);
          GX.append(deco, GX.Shape.cyl(6, 0.3, 0.42), [0.75, 0.68, 0.72], 0.08, { tf: basis(d)(g, [hgt * 0.13 + 0.3, hgt, hgt * 0.13 + 0.3]), center: g });
          const top = [g[0] + d[0] * hgt, g[1] + d[1] * hgt, g[2] + d[2] * hgt];
          GX.append(deco, GX.Shape.ico(0.15, 3), [0.32, 0.16, 0.36], 0.1, { tf: (q) => [top[0] + q[0] * cap, top[1] + Math.max(q[1], -0.2) * cap * 0.45, top[2] + q[2] * cap], center: top });
          GX.append(deco, GX.Shape.ico(0.1, 4), col, 1.3, { tf: (q) => [top[0] + q[0] * cap * 0.93, top[1] - cap * 0.04 + q[1] * cap * 0.14, top[2] + q[2] * cap * 0.93], center: top });
          if (big && rnd() < 0.7) addGlow([top[0], top[1] - 2, top[2]], col.map((v) => v * 0.9), 10 + cap * 1.5);
          break;
        }
        case 'lave': {
          const dv = Math.hypot(x - B.lave.x, z - B.lave.z);
          if (rnd() < 0.18) {
            // mares de lave qui rougeoient au sol, entourées d'une croûte noire
            const rr = 1.5 + rnd() * 3.5;
            GX.append(deco, GX.Shape.ico(0.25, 7), [0.12, 0.09, 0.09], 0, { tf: (q) => [g[0] + q[0] * rr * 1.25, g[1] + q[1] * 0.7, g[2] + q[2] * rr * 1.25], center: g });
            GX.append(deco, GX.Shape.ico(0.2, 8), [1, 0.42, 0.07], 1.7, { tf: (q) => [g[0] + q[0] * rr, g[1] + 0.35 + q[1] * 0.5, g[2] + q[2] * rr], center: g });
            if (rnd() < 0.5) addGlow([g[0], g[1] + 3, g[2]], [1, 0.35, 0.08], 14 + rr * 3);
          } else if (rnd() < 0.5) {
            // orgues de basalte
            const n = 3 + Math.floor(rnd() * 5);
            for (let k = 0; k < n; k++) {
              const o = [g[0] + (rnd() - 0.5) * 4, g[1] - 0.5, g[2] + (rnd() - 0.5) * 4];
              GX.append(deco, GX.Shape.cyl(6, 0.5, 0.5), [0.16, 0.15, 0.17], 0, { tf: basis([0, 1, 0])(o, [1.8, 3 + rnd() * 9, 1.8]), center: [o[0], o[1] + 2, o[2]] });
            }
          } else if (dv > 60 && rnd() < 0.25) {
            // cheminée volcanique qui crache des braises (les particules sont ajoutées par le rendu)
            const hgt = 5 + rnd() * 6;
            GX.append(deco, GX.Shape.cyl(6, 0.7, 2), [0.18, 0.12, 0.1], 0, { tf: basis([0, 1, 0])(g, [1, hgt, 1]), center: g });
            const top = [g[0], g[1] + hgt, g[2]];
            GX.append(deco, bulb, [1, 0.5, 0.1], 2.4, { tf: (q) => [top[0] + q[0] * 0.9, top[1] + q[1] * 0.3, top[2] + q[2] * 0.9], center: top });
            W.vents.push({ x: top[0], y: top[1], z: top[2] });
            addGlow([top[0], top[1] + 3, top[2]], [1, 0.45, 0.1], 26);
          } else addRock(g, 2 + rnd() * 6, [0.13, 0.11, 0.12]);
          break;
        }
        default:
      }
    }
    // le cratère du volcan : un lac de lave
    {
      const c = [B.lave.x, W.height(B.lave.x, B.lave.z) + 1, B.lave.z];
      deco = cellOf(decoCells, c[0], c[2]);
      GX.append(deco, GX.Shape.cyl(14, 1, 1), [1, 0.4, 0.06], 2.2, { tf: (q) => [c[0] + q[0] * 30, c[1] - 1 + q[1] * 1.5, c[2] + q[2] * 30], center: [c[0], c[1] - 5, c[2]] });
      addGlow([c[0], c[1] + 10, c[2]], [1, 0.4, 0.1], 90);
      W.volcano = { x: c[0], y: c[1], z: c[2] };
    }
    // l'Épave de l'Argonaute : un vieux navire couché sur le sable, ouvert sur le côté
    {
      const E0 = B.epave, gy = W.height(E0.x, E0.z);
      deco = cellOf(decoCells, E0.x, E0.z);
      const ang = 0.5, ca = Math.cos(ang), sa = Math.sin(ang), tilt = 0.28;
      // repère du navire : x = travers, y = haut, z = longueur
      const P = (lx, ly, lz) => { const y2 = ly * Math.cos(tilt) - lx * Math.sin(tilt), x2 = lx * Math.cos(tilt) + ly * Math.sin(tilt); return [E0.x + x2 * ca - lz * sa, gy + 4 + y2, E0.z + x2 * sa + lz * ca]; };
      const hullCol = [0.32, 0.27, 0.22], rust = [0.45, 0.24, 0.12];
      const hull = [];
      const N2 = 14, L2 = 60;
      for (let i = 0; i < N2; i++) {
        const z0 = -L2 / 2 + (i / N2) * L2, z1 = -L2 / 2 + ((i + 1) / N2) * L2;
        const w0 = 7.5 * Math.sqrt(1 - Math.pow((z0 + 4) / 36, 2)), w1 = 7.5 * Math.sqrt(1 - Math.pow((z1 + 4) / 36, 2));
        // coque en U (ouverte en haut), avec un grand trou sur bâbord au milieu
        const ring = [[-1, 1.6], [-1, -0.4], [-0.6, -1], [0, -1.2], [0.6, -1], [1, -0.4], [1, 1.6]];
        for (let k = 0; k < ring.length - 1; k++) {
          if (k === 0 && i > 4 && i < 9) continue; // brèche
          const a = ring[k], b = ring[k + 1];
          const q = [P(a[0] * w0, a[1] * 5, z0), P(b[0] * w0, b[1] * 5, z0), P(b[0] * w1, b[1] * 5, z1), P(a[0] * w1, a[1] * 5, z1)];
          const col = (i + k) % 3 === 0 ? rust : hullCol;
          hull.push(q);
          GX.append(deco, [q[0], q[1], q[2], q[0], q[2], q[3]], col, 0, { center: P(0, 2, (z0 + z1) / 2) });
          GX.append(deco, [q[0], q[1], q[2], q[0], q[2], q[3]], col.map((v) => v * 0.6), 0, { inward: P(0, 2, (z0 + z1) / 2) });
        }
      }
      // pont arrière et cabine, mât couché, hublots encore allumés
      GX.append(deco, GX.Shape.box(), hullCol, 0, { tf: (q) => P(q[0] * 13, 6.5 + q[1] * 0.6, 20 + q[2] * 12), center: P(0, 4, 20) });
      GX.append(deco, GX.Shape.box(), [0.38, 0.33, 0.27], 0, { tf: (q) => P(q[0] * 8, 10 + q[1] * 6, 21 + q[2] * 8), center: P(0, 10, 21) });
      for (let k = -1; k <= 1; k++) GX.append(deco, bulb, [1, 0.85, 0.5], 1.6, { tf: (q) => { const p = P(4.1, 10.5, 21 + k * 2.6); return [p[0] + q[0] * 0.5, p[1] + q[1] * 0.5, p[2] + q[2] * 0.5]; }, center: P(4.1, 10.5, 21) });
      GX.append(deco, GX.Shape.cyl(6, 0.35, 0.45), [0.3, 0.24, 0.18], 0, { tf: (q) => { const p = [q[0] * 1.3, q[1] * 34, q[2] * 1.3]; return [E0.x + 10 + p[1] * 0.9 + p[0], gy + 1 + p[2] + p[1] * 0.08, E0.z - 18 + p[1] * 0.4 + p[0]]; }, center: [E0.x + 25, gy - 3, E0.z - 10] });
      addGlow(P(4, 10, 21), [1, 0.8, 0.45], 22);
      // caisses à fouiller (seulement en sortant du sous-marin)
      W.crates = [[-0.3, -0.5, -12], [0.3, -0.5, -4], [-0.2, -0.5, 4], [0.4, -0.5, 10], [0, 4.5, 21], [-0.5, -0.5, -18]].map(([lx, ly, lz], i) => {
        const p = P(lx * 6, ly * 5, lz);
        return { x: p[0], y: p[1] + 0.8, z: p[2], i, ry: ang + i };
      });
      W.wreck = { x: E0.x, y: gy + 4, z: E0.z };
    }
    // plantes en plus sur les parois de la fosse (zone la plus profonde)
    for (let i = 0; i < 1600; i++) {
      const a = rnd() * Math.PI * 2, rr = (72 + rnd() * 70) * SC;
      const x = B.fosse.x + Math.cos(a) * rr, z = B.fosse.z + Math.sin(a) * rr;
      const g = groundAt(x, z);
      deco = cellOf(decoCells, x, z);
      const col = [[0.3, 1, 0.5], [0.9, 0.3, 1], [0.3, 0.9, 1]][i % 3];
      GX.append(deco, bulb, col, 1.5, { tf: (q) => [g[0] + q[0] * 0.6, g[1] + 0.8 + q[1] * 0.6, g[2] + q[2] * 0.6], center: [g[0], g[1] + 0.8, g[2]] });
      if (i % 4 === 0) addGlow([g[0], g[1] + 3, g[2]], col.map((v) => v * 0.9), 18);
    }

    // Le Cœur, au fond de la Grande Fosse
    const hc = [B.fosse.x, W.height(B.fosse.x, B.fosse.z), B.fosse.z];
    W.heart = { x: hc[0], y: hc[1] + 8, z: hc[2] };
    const heart = [];
    for (let i = 0; i < 30; i++) {
      const a = rnd() * Math.PI * 2, tilt = rnd() * 0.7;
      const d = [Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)];
      const len = 8 + rnd() * 18, w = 1.2 + rnd() * 2;
      const o = [hc[0] + Math.cos(a) * rnd() * 7, hc[1] - 1, hc[2] + Math.sin(a) * rnd() * 7];
      const c = [o[0] + d[0] * len * 0.5, o[1] + d[1] * len * 0.5, o[2] + d[2] * len * 0.5];
      GX.append(heart, crystal, rnd() < 0.5 ? [0.6, 0.95, 1] : [0.85, 0.8, 1], 1.1, { tf: basis(d)(c, [w, len * 0.5, w]), center: c });
    }

    // surface de l'eau vue d'en dessous
    const surf = [];
    const S2 = W.EDGE;
    surf.push([-S2, 0, -S2], [S2, 0, -S2], [S2, 0, S2], [-S2, 0, -S2], [S2, 0, S2], [-S2, 0, S2]);
    const surface = [];
    GX.append(surface, surf, [0.35, 0.75, 0.8], 0.9, { center: [0, 10, 0] });

    // la station flottante (vue d'en dessous) : un ponton et des projecteurs
    const st = [];
    GX.append(st, GX.Shape.cyl(10, 7, 7), [0.55, 0.58, 0.62], 0.05, { tf: (p) => [p[0] * 1.1, p[1] * 2.2 - 1.8, p[2] * 1.1], center: [0, -1, 0] });
    GX.append(st, GX.Shape.cyl(8, 1, 1), [0.4, 0.42, 0.45], 0, { tf: (p) => [p[0] * 1.2, p[1] * 12 - 14, p[2] * 1.2], center: [0, -8, 0] });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, p = [Math.cos(a) * 7.5, -2, Math.sin(a) * 7.5];
      GX.append(st, GX.Shape.ico(0, 1), [1, 0.85, 0.4], 2, { tf: (q) => [p[0] + q[0] * 0.5, p[1] + q[1] * 0.5, p[2] + q[2] * 0.5], center: p });
    }

    const cells = [];
    for (const [k, arr] of terrainCells) { const [i, j] = k.split(',').map(Number); cells.push({ x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, terrain: R.mesh(arr), deco: null }); }
    for (const [k, arr] of decoCells) {
      const [i, j] = k.split(',').map(Number);
      let c = cells.find((q) => q.x === (i + 0.5) * CELL && q.z === (j + 0.5) * CELL);
      if (!c) { c = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, terrain: null, deco: null }; cells.push(c); }
      c.deco = R.mesh(arr);
    }
    return { cells, heart: R.mesh(heart), surface: R.mesh(surface), station: R.mesh(st) };
  };

  // ---------- ressources (posées sur le fond, selon le biome) ----------
  W.RES = {
    corail: { name: 'Corail lumineux', color: [1, 0.42, 0.62], ok: (b, y) => (b === 'lagon' || b === 'plaines') && y > -80 },
    cristal: { name: 'Cristal bleu', color: [0.35, 0.9, 1], ok: (b, y) => (b === 'foret' || b === 'plaines') && y < -70 && y > -230 },
    nodule: { name: 'Nodule violet', color: [0.72, 0.42, 1], ok: (b, y) => (b === 'canyons' || b === 'cristal') && y < -180 },
    perle: { name: 'Perle des abysses', color: [1, 0.95, 0.7], ok: (b, y) => b === 'fosse' && y < -450 },
    fibre: { name: 'Fibre de kelp', color: [0.6, 0.9, 0.3], ok: (b) => b === 'kelp' },
    spore: { name: 'Spores lumineuses', color: [0.95, 0.5, 1], ok: (b) => b === 'champi' },
    magma: { name: 'Pierre de magma', color: [1, 0.5, 0.12], ok: (b) => b === 'lave' },
    fragment: { name: 'Fragments de l’épave', color: [0.9, 0.85, 0.7], crate: true },
  };
  W.makeResources = () => {
    seed = 999;
    const out = [];
    for (const [type, r] of Object.entries(W.RES)) {
      if (r.crate) continue; // on ne les trouve que dans les caisses de l'épave
      let n = 0;
      for (let tries = 0; tries < 80000 && n < 80; tries++) {
        let x, z;
        if (type === 'perle') { const a = rnd() * Math.PI * 2, rr = rnd() * 130 * SC; x = B.fosse.x + Math.cos(a) * rr; z = B.fosse.z + Math.sin(a) * rr; }
        else { x = (rnd() * 2 - 1) * W.SAFE; z = (rnd() * 2 - 1) * W.SAFE; }
        const y = W.height(x, z);
        if (!r.ok(W.biomeAt(x, z, y), y)) continue;
        out.push({ type, x, y: y + 2.2, z, t: rnd() * 10, taken: 0 });
        n++;
      }
    }
    return out;
  };

  // ---------- carte (image de la minicarte) ----------
  W.mapImage = (size) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const img = c.createImageData(size, size);
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const x = (i / size) * 2 * W.EDGE - W.EDGE, z = (j / size) * 2 * W.EDGE - W.EDGE;
        const y = W.height(x, z), bi = W.biomeAt(x, z, y);
        const k = Math.max(0.12, 1 - (-y) / 1300);
        const col = (bi === 'dead' ? [0.25, 0.03, 0.05] : bi === 'vide' ? [0.03, 0.05, 0.09] : SOIL[bi]).map((v) => Math.min(255, v * 255 * (0.4 + k * 0.9)));
        const o = (j * size + i) * 4;
        img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    return cv;
  };
})(window.W, window.GX);
