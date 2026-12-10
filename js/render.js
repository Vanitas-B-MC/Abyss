/*
 * Rendu : caméra à la troisième personne, sous-marin, créatures, ressources, particules, lumières.
 */
window.W = window.W || {};
(function (W, GX) {
  'use strict';
  let R, world, M = {};
  const cam = { x: 0, y: -3, z: 12, init: false };
  const SNOW = 900, SNOW_BOX = 44;
  const snow = new Float32Array(SNOW * 3);
  let bubbles = [];

  W.initRender = (canvas) => {
    R = new GX.Renderer(canvas);
    world = W.build(R);
    M.ico = R.shape(GX.Shape.ico());
    M.box = R.shape(GX.Shape.box());
    M.cone = R.shape(GX.Shape.cyl(7, 0, 0.5), [0, 0.3, 0]);
    M.cyl = R.shape(GX.Shape.cyl(8), [0, 0.5, 0]);
    { // dôme d'eau autour de la caméra (faces tournées vers l'intérieur)
      const d = [];
      GX.append(d, GX.Shape.ico(), [1, 1, 1], 0, { inward: [0, 0, 0] });
      M.dome = R.mesh(d);
    }
    for (let i = 0; i < SNOW * 3; i++) snow[i] = (Math.random() - 0.5) * SNOW_BOX;
  };

  // ---------- repère du sous-marin ----------
  function frame(yaw, pitch) {
    const f = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    const r = [Math.cos(yaw), 0, Math.sin(yaw)];
    const u = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)];
    return { f, r, u };
  }
  // pièce placée dans le repère d'un objet (local : x droite, y haut, z arrière)
  function part(mesh, o, B, ox, oy, oz, opt) {
    R.draw(mesh, {
      ...opt,
      x: o.x + B.r[0] * ox + B.u[0] * oy - B.f[0] * oz,
      y: o.y + B.r[1] * ox + B.u[1] * oy - B.f[1] * oz,
      z: o.z + B.r[2] * ox + B.u[2] * oy - B.f[2] * oz,
      ry: -o.yaw, rx: o.pitch + (opt.rx || 0), rz: opt.rz || 0, // opt.rx : rotation ajoutée à l'inclinaison
    });
  }

  function drawSub(g) {
    const s = g.sub;
    if (g.dead && !g.deadDiver) return;
    const B = frame(s.yaw, s.pitch);
    const o = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch };
    const hull = s.hurt > 0 && Math.floor(g.t * 20) % 2 ? [1, 0.3, 0.2] : [1, 0.78, 0.2];
    part(M.ico, o, B, 0, 0, 0, { sx: 1.25, sy: 1.05, sz: 2.4, color: hull, em: 0.18 });
    part(M.ico, o, B, 0, 0.35, -1.45, { sx: 0.75, sy: 0.6, sz: 0.85, color: [0.4, 0.9, 1], em: 0.7 });
    part(M.box, o, B, 0, 1.05, 0.4, { sx: 0.18, sy: 0.6, sz: 1.2, color: [0.85, 0.6, 0.15] });
    part(M.box, o, B, 1.15, -0.1, 0.9, { sx: 0.9, sy: 0.12, sz: 0.7, color: [0.85, 0.6, 0.15] });
    part(M.box, o, B, -1.15, -0.1, 0.9, { sx: 0.9, sy: 0.12, sz: 0.7, color: [0.85, 0.6, 0.15] });
    part(M.cyl, o, B, 0, 0, 2.35, { sx: 0.5, sy: 0.5, sz: 0.5, rx: Math.PI / 2, color: [0.3, 0.3, 0.32] });
    part(M.box, o, B, 0, 0, 2.75, { sx: 1.5, sy: 0.16, sz: 0.06, rz: s.prop, color: [0.55, 0.55, 0.6] });
    part(M.box, o, B, 0, 0, 2.75, { sx: 1.5, sy: 0.16, sz: 0.06, rz: s.prop + Math.PI / 2, color: [0.55, 0.55, 0.6] });
    const lamp = s.lights && g.mode !== 'diver' ? 2 : 0;
    part(M.box, o, B, 0.75, -0.45, -1.95, { s: 0.28, color: [0.9, 0.95, 1], em: lamp });
    part(M.box, o, B, -0.75, -0.45, -1.95, { s: 0.28, color: [0.9, 0.95, 1], em: lamp });
    // feu de position qui clignote
    part(M.ico, o, B, 0, 1.4, 0.6, { s: 0.12, color: [1, 0.2, 0.15], em: Math.sin(g.t * 4) > 0.6 ? 2 : 0.2 });
  }

  function drawLeviathan(g, L) {
    if (Math.hypot(L.x - W.me(g).x, L.y - W.me(g).y, L.z - W.me(g).z) > 260) return;
    const n = L.seg.length;
    L.seg.forEach((p, i) => {
      const k = 1 - i / n;
      const s = 1.2 + 2.2 * Math.sin(Math.PI * (0.15 + k * 0.85)) * (0.5 + k * 0.5);
      R.draw(M.ico, { x: p[0], y: p[1], z: p[2], s, sy: s * 0.9, ry: i, color: [0.13, 0.16, 0.2] });
      if (i % 2 === 0) R.draw(M.ico, { x: p[0], y: p[1] + s * 0.85, z: p[2], s: 0.35, color: [0.3, 0.9, 1], em: 1.6 + Math.sin(g.t * 3 + i) * 0.5 });
    });
    const B = frame(L.heading, L.pitch);
    const o = { x: L.x, y: L.y, z: L.z, yaw: L.heading, pitch: L.pitch };
    const jaw = L.state === 'chase' ? 0.5 + Math.sin(g.t * 8) * 0.3 : 0.15;
    part(M.ico, o, B, 0, 0, 0, { sx: 3, sy: 2.4, sz: 4, color: [0.14, 0.17, 0.22] });
    part(M.ico, o, B, 0, -1.2 - jaw, -2.6, { sx: 2.2, sy: 0.7, sz: 2.8, color: [0.12, 0.14, 0.18] });
    for (let i = -2; i <= 2; i++) part(M.cone, o, B, i * 0.7, -0.8, -4.3, { s: 0.35, sy: 0.9, rx: Math.PI, color: [0.95, 0.95, 0.9] });
    const eye = L.state === 'chase' ? [1, 0.25, 0.15] : [1, 0.85, 0.3];
    part(M.ico, o, B, 1.5, 0.7, -2.4, { s: 0.42, color: eye, em: 2.2 });
    part(M.ico, o, B, -1.5, 0.7, -2.4, { s: 0.42, color: eye, em: 2.2 });
  }

  // Les Colosses : créatures fantômes translucides (on voit leur squelette lumineux à travers le corps)
  function drawGiants(g) {
    const s = W.me(g);
    for (const G of g.giants) {
      if (G.eaten > 0) continue;
      if (Math.hypot(G.x - s.x, G.y - s.y, G.z - s.z) > 560 && !W.view) continue;
      const n = G.seg.length, gl = G.glow;
      const skin = gl.map((v) => v * 0.55 + 0.1);
      G.seg.forEach((p, i) => {
        const k = 1 - i / n;
        const r = (4 + 6.5 * Math.sin(Math.PI * (0.12 + k * 0.88))) * G.size;
        const pulse = 1 + Math.sin(g.t * 2 - i * 0.45) * 0.5;
        const nxt = G.seg[i + 1] || p;
        const yaw = Math.atan2(nxt[0] - p[0], nxt[2] - p[2]);
        // enveloppe translucide
        R.draw(M.ico, { x: p[0], y: p[1], z: p[2], s: r, sy: r * 0.85, ry: i * 0.7, color: skin, em: 0.1, rim: 1.5, alpha: 0.2 });
        // colonne vertébrale lumineuse à l'intérieur
        R.draw(M.ico, { x: p[0], y: p[1] + r * 0.15, z: p[2], s: r * 0.22, color: gl, em: 1.2 * pulse, alpha: 0.6 });
        // côtes
        if (i % 2 === 0 && i < n - 4) {
          R.draw(M.box, { x: p[0], y: p[1], z: p[2], ry: yaw, sx: r * 1.6, sy: r * 0.08, sz: r * 0.08, color: gl, em: 0.9 * pulse, alpha: 0.7 });
          R.draw(M.box, { x: p[0], y: p[1] - r * 0.35, z: p[2], ry: yaw, sx: r * 1.3, sy: r * 0.07, sz: r * 0.07, color: gl, em: 0.7 * pulse, alpha: 0.6 });
        }
        // organes qui pulsent dans le ventre
        if (i % 5 === 2) R.draw(M.ico, { x: p[0], y: p[1] - r * 0.3, z: p[2], s: r * 0.35, color: [1, 0.45, 0.8], em: 1.1 * pulse, alpha: 0.55 });
        // nageoires en voile
        if (i % 4 === 1) R.draw(M.cone, { x: p[0], y: p[1] + r * 0.75, z: p[2], sx: r * 0.35, sy: r * 1.5, sz: r * 0.08, ry: yaw, color: skin, em: 0.3, rim: 1, alpha: 0.35 });
      });
      const B = frame(G.heading, G.pitch);
      const o = { x: G.x, y: G.y, z: G.z, yaw: G.heading, pitch: G.pitch };
      const S = G.size;
      part(M.ico, o, B, 0, 0, 0, { sx: 9 * S, sy: 7 * S, sz: 13 * S, color: skin, em: 0.15, rim: 1.8, alpha: 0.35 });
      part(M.ico, o, B, 0, 0.6 * S, -1 * S, { sx: 4.5 * S, sy: 3.2 * S, sz: 7 * S, color: gl, em: 1.1, alpha: 0.5 }); // crâne lumineux
      const eye = G.state === 'hunt' ? [1, 0.3, 0.25] : [0.9, 1, 1];
      for (const [ex, ey] of [[3.6, 2.4], [-3.6, 2.4], [5.2, 0.4], [-5.2, 0.4]]) part(M.ico, o, B, ex * S, ey * S, -9 * S, { s: 0.9 * S, color: eye, em: 2.6 });
      const open = G.state === 'hunt' ? 0.35 + Math.sin(g.t * 6) * 0.2 : 0.1;
      part(M.cone, o, B, 4 * S, -2 * S, -11 * S, { sx: 1.4 * S, sy: 9 * S, sz: 1.4 * S, rx: -Math.PI / 2 + open, color: skin, em: 0.6, rim: 1, alpha: 0.6 });
      part(M.cone, o, B, -4 * S, -2 * S, -11 * S, { sx: 1.4 * S, sy: 9 * S, sz: 1.4 * S, rx: -Math.PI / 2 + open, color: skin, em: 0.6, rim: 1, alpha: 0.6 });
      for (let k = -2; k <= 2; k++) part(M.box, o, B, k * 2.2 * S, -7 * S, -2 * S, { sx: 0.25 * S, sy: 10 * S, sz: 0.25 * S, rz: Math.sin(g.t * 1.3 + k) * 0.25, color: gl, em: 1.2, alpha: 0.7 });
    }
  }

  // Le Titan : le monstre secret de la Zone morte (~2,3 km). Corps opaque bleu nuit, marques rouges,
  // rangées de lumières qui ondulent le long du corps, tentacules lumineux autour de la tête.
  function drawTitan(g) {
    const T = g.titan, s = W.me(g);
    const ref = W.view ? W.view.eye : [s.x, s.y, s.z];
    const far = W.view && W.view.zfar ? 1e9 : 1500;
    const skin = [0.05, 0.06, 0.17], skin2 = [0.08, 0.07, 0.2], red = [0.95, 0.16, 0.08], dot = [0.75, 0.92, 1], tip = [1, 0.55, 0.85];
    const n = T.seg.length;
    T.seg.forEach((p, i) => {
      const dd = Math.hypot(p[0] - ref[0], p[1] - ref[1], p[2] - ref[2]);
      if (dd > far) return;
      const r = W.titanR(i);
      const nxt = T.seg[i + 1] || p, prv = T.seg[i - 1] || [T.x, T.y, T.z];
      const yaw = Math.atan2(nxt[0] - prv[0], nxt[2] - prv[2]);
      const lx = Math.cos(yaw), lz = -Math.sin(yaw); // vecteur latéral
      R.draw(M.ico, { x: p[0], y: p[1], z: p[2], s: r, sy: r * 0.82, ry: i * 0.6, color: i % 2 ? skin : skin2, em: 0.02, rim: 0.35 });
      // vague de lumière qui parcourt le corps de la tête à la queue
      const wave = 0.6 + Math.max(0, Math.sin(g.t * 1.6 - i * 0.22)) * 1.8;
      const ds = Math.max(2.2, r * 0.065);
      for (const sd of [-1, 1]) {
        R.draw(M.ico, { x: p[0] + lx * r * 0.93 * sd, y: p[1] + r * 0.28, z: p[2] + lz * r * 0.93 * sd, s: ds, color: dot, em: wave });
        R.draw(M.ico, { x: p[0] + lx * r * 0.7 * sd, y: p[1] - r * 0.5, z: p[2] + lz * r * 0.7 * sd, s: ds * 0.8, color: [0.45, 0.6, 1], em: wave * 0.8 });
        if (i % 2 === 0) R.draw(M.box, { x: p[0] + lx * r * 0.88 * sd, y: p[1] - r * 0.05, z: p[2] + lz * r * 0.88 * sd, ry: yaw + sd * 0.5, rz: sd * 0.4, sx: r * 0.12, sy: r * 0.1, sz: r * 0.55, color: red, em: 0.7 });
      }
      R.draw(M.ico, { x: p[0], y: p[1] + r * 0.8, z: p[2], s: ds * 1.1, color: dot, em: wave * 1.1 });
      // épines fines terminées par une lumière rose
      if (i % 3 === 1 && dd < 1100) {
        for (const sd of [-1, 1]) {
          const ex = p[0] + lx * r * 0.6 * sd, ez = p[2] + lz * r * 0.6 * sd;
          R.draw(M.cone, { x: ex + lx * sd * r * 0.4, y: p[1] + r * 1.05, z: ez + lz * sd * r * 0.4, ry: yaw, rz: -sd * 0.6, sx: r * 0.05, sy: r * 0.9, sz: r * 0.05, color: skin2, em: 0.05 });
          R.draw(M.ico, { x: ex + lx * sd * r * 0.9, y: p[1] + r * 1.45, z: ez + lz * sd * r * 0.9, s: ds * 0.9, color: tip, em: 2 });
        }
      }
    });
    if (Math.hypot(T.x - ref[0], T.y - ref[1], T.z - ref[2]) > far + 300) return;
    const B = frame(T.heading, T.pitch);
    const o = { x: T.x, y: T.y, z: T.z, yaw: T.heading, pitch: T.pitch };
    // tête : crâne massif, long museau, mâchoire qui s'ouvre
    const open = T.bite > 0 ? 0.55 * Math.abs(Math.sin(T.bite * 4)) : (T.state === 'hunt' ? 0.3 + Math.sin(g.t * 2) * 0.1 : 0.1 + Math.sin(g.t * 0.5) * 0.05);
    part(M.ico, o, B, 0, 0, 0, { sx: 80, sy: 58, sz: 110, color: skin, em: 0.03, rim: 0.4 });
    part(M.ico, o, B, 0, 22, -40, { sx: 62, sy: 30, sz: 90, color: skin2, em: 0.03, rim: 0.4 });
    part(M.ico, o, B, 0, 4, -130, { sx: 48, sy: 22, sz: 85, color: skin, em: 0.03, rim: 0.4 }); // museau
    part(M.ico, o, B, 0, -30 - open * 40, -115, { sx: 44, sy: 15, sz: 80, rx: open * 0.5, color: skin2, em: 0.03, rim: 0.4 }); // mâchoire
    part(M.ico, o, B, 0, -14 - open * 20, -120, { sx: 36, sy: 6 + open * 18, sz: 60, color: [0.5, 0.04, 0.05], em: 0.5 }); // gorge rouge
    for (let k = 0; k < 9; k++) {
      const zz = -60 - k * 17, w = 40 - k * 2.6;
      for (const sd of [-1, 1]) {
        part(M.cone, o, B, sd * w, -14, zz, { sx: 3.5, sy: 15, sz: 3.5, rx: Math.PI, color: [0.92, 0.9, 0.85], em: 0.35 });
        part(M.cone, o, B, sd * (w - 4), -36 - open * 55, zz + 6, { sx: 3, sy: 13, sz: 3, color: [0.92, 0.9, 0.85], em: 0.35 });
        part(M.ico, o, B, sd * (w + 8), 6, zz, { s: 2.6, color: dot, em: 1.6 }); // lumières le long de la gueule
      }
    }
    // yeux : grappes jaunes, un œil rouge
    for (const sd of [-1, 1]) {
      for (let k = 0; k < 4; k++) part(M.ico, o, B, sd * (44 - k * 3), 30 - k * 5, -70 - k * 9, { s: 4.2 - k * 0.6, color: [1, 0.82, 0.15], em: 3 });
      part(M.ico, o, B, sd * 52, 18, -45, { s: 5, color: [1, 0.15, 0.1], em: 3 });
    }
    // crête de cornes
    for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) part(M.cone, o, B, sd * (20 + k * 6), 52 - k * 4, 20 + k * 22, { sx: 5, sy: 60 - k * 6, sz: 5, rx: 0.9, rz: -sd * 0.35, color: skin2, em: 0.05, rim: 0.4 });
    // tentacules : 8 bras segmentés, ponctués de lumières, qui ondulent vers l'arrière
    for (let t = 0; t < 8; t++) {
      const a0 = (t / 8) * Math.PI * 2 + 0.2;
      for (let j = 0; j < 18; j++) {
        const a = a0 + Math.sin(g.t * 0.35 + j * 0.22 + t) * 0.35 + j * 0.04;
        const rad = 70 + j * 16 * (1 + 0.35 * Math.sin(g.t * 0.5 + t * 1.7 + j * 0.15));
        const zz = 40 + j * 26 + Math.sin(g.t * 0.6 + j * 0.3 + t) * 20;
        const lxp = Math.cos(a) * rad, lyp = Math.sin(a) * rad * 0.8;
        const sz = Math.max(2.5, 11 - j * 0.5);
        part(M.ico, o, B, lxp, lyp, zz, { s: sz, sz: sz * 1.6, color: j % 2 ? skin : skin2, em: 0.03, rim: 0.4 });
        part(M.ico, o, B, lxp, lyp + sz * 0.9, zz, { s: Math.max(1.4, sz * 0.25), color: j === 17 ? tip : dot, em: j === 17 ? 2.5 : 1.6 });
      }
    }
  }

  // ---------- le plongeur ----------
  function drawDiver(g) {
    const d = g.diver;
    if (!d || g.dead) return;
    const B = frame(d.yaw, d.pitch), o = { x: d.x, y: d.y, z: d.z, yaw: d.yaw, pitch: d.pitch };
    const suit = d.hurt > 0 && Math.floor(g.t * 20) % 2 ? [1, 0.3, 0.2] : [1, 0.55, 0.15];
    const dark = [0.12, 0.15, 0.22], kick = Math.sin(d.prop * 2.2) * 0.45;
    part(M.ico, o, B, 0, 0, 0, { sx: 0.42, sy: 0.33, sz: 0.72, color: suit, em: 0.12 });
    part(M.ico, o, B, 0, 0.38, 0.05, { sx: 0.24, sy: 0.2, sz: 0.55, color: [0.7, 0.72, 0.75] }); // bouteille
    part(M.ico, o, B, 0, 0.14, -0.85, { s: 0.32, color: [0.88, 0.88, 0.92], em: 0.05 }); // casque
    part(M.ico, o, B, 0, 0.1, -1.08, { sx: 0.24, sy: 0.18, sz: 0.12, color: [0.35, 0.85, 1], em: 0.7 }); // visière
    part(M.box, o, B, 0, 0.44, -0.98, { s: 0.12, color: [0.95, 1, 1], em: d.lights ? 2.5 : 0.1 }); // lampe frontale
    for (const sd of [-1, 1]) {
      const stroke = Math.sin(d.prop * 1.1 + (sd > 0 ? 0 : Math.PI)) * 0.3;
      part(M.box, o, B, sd * 0.48, -0.05, -0.55, { sx: 0.13, sy: 0.13, sz: 0.62, rx: stroke, color: suit });
      part(M.box, o, B, sd * 0.17, -0.06, 0.95, { sx: 0.16, sy: 0.16, sz: 0.8, rx: sd * kick * 0.5, color: dark });
      part(M.box, o, B, sd * 0.19, -0.06 + sd * kick * 0.25, 1.55, { sx: 0.3, sy: 0.04, sz: 0.55, rx: sd * kick, color: [0.15, 0.35, 0.9] });
    }
  }

  // ---------- caisses de l'épave ----------
  function drawCrates(g) {
    const me = W.me(g);
    for (const c of g.crates) {
      if (Math.abs(c.x - me.x) > 150 || Math.abs(c.z - me.z) > 150) continue;
      R.draw(M.box, { x: c.x, y: c.y, z: c.z, s: 1.6, ry: c.ry, color: [0.5, 0.36, 0.2], em: 0.04 });
      if (!c.open) R.draw(M.box, { x: c.x, y: c.y + 0.85, z: c.z, sx: 1.2, sy: 0.12, sz: 0.3, ry: c.ry, color: [1, 0.85, 0.4], em: 1.2 + Math.sin(g.t * 3 + c.i) * 0.5 });
      else R.draw(M.box, { x: c.x + 0.6, y: c.y + 1.2, z: c.z, sx: 1.6, sy: 0.12, sz: 1.6, ry: c.ry, rz: 1.1, color: [0.42, 0.3, 0.17] });
    }
  }

  // ---------- baleine-récif ----------
  const reef = (() => { let sd = 31; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    return Array.from({ length: 34 }, () => ({ x: (rnd() - 0.5) * 11, z: (rnd() - 0.5) * 44, h: 1 + rnd() * 3.5, c: [[1, 0.45, 0.5], [1, 0.7, 0.3], [0.6, 0.4, 1], [0.3, 0.95, 0.8], [0.9, 0.9, 0.4]][Math.floor(rnd() * 5)], glow: rnd() < 0.35 })); })();
  function drawWhale(g, H) {
    const me = W.me(g);
    if (Math.hypot(H.x - me.x, H.y - me.y, H.z - me.z) > 520) return;
    const B = frame(H.heading, 0), o = { x: H.x, y: H.y, z: H.z, yaw: H.heading, pitch: 0 };
    const skin = [0.3, 0.36, 0.45], belly = [0.6, 0.62, 0.62];
    const sw = Math.sin(H.t * 0.5);
    part(M.ico, o, B, 0, 0, 0, { sx: 10, sy: 8.5, sz: 30, color: skin, em: 0.03 });
    part(M.ico, o, B, 0, -2.5, -4, { sx: 8.5, sy: 6, sz: 24, color: belly });
    part(M.ico, o, B, 0, 0.5, -26, { sx: 7.5, sy: 6.5, sz: 9, color: skin }); // tête
    part(M.box, o, B, 0, -3.4, -30, { sx: 9, sy: 0.4, sz: 7, color: [0.15, 0.15, 0.18] }); // bouche
    for (const sd of [-1, 1]) {
      part(M.ico, o, B, sd * 6.6, 1.5, -28, { s: 0.7, color: [0.9, 0.95, 1], em: 0.8 }); // yeux
      part(M.box, o, B, sd * 11, -3, -10, { sx: 9, sy: 0.6, sz: 4, rz: sd * (0.3 + sw * 0.15), color: skin }); // nageoires
    }
    part(M.box, o, B, 0, 0, 33 + 0, { sx: 4, sy: 3, sz: 8, rx: sw * 0.2, color: skin });
    part(M.box, o, B, 0, sw * 1.5, 39, { sx: 16, sy: 0.6, sz: 5, rx: sw * 0.35, color: skin }); // queue
    // le récif qui pousse sur son dos
    for (const c of reef) {
      const y = 7.4 * Math.sqrt(Math.max(0, 1 - Math.pow(c.x / 10, 2) - Math.pow(c.z / 30, 2)));
      part(M.cone, o, B, c.x, y + c.h * 0.35, c.z, { sx: 0.9, sy: c.h, sz: 0.9, color: c.c, em: c.glow ? 1 : 0.2 });
    }
  }

  // ---------- requin des kelps ----------
  function drawShark(g, K) {
    const me = W.me(g);
    if (Math.hypot(K.x - me.x, K.y - me.y, K.z - me.z) > 160) return;
    const B = frame(K.heading, K.pitch), o = { x: K.x, y: K.y, z: K.z, yaw: K.heading, pitch: K.pitch };
    const skin = [0.32, 0.38, 0.36], belly = [0.75, 0.75, 0.7], wag = Math.sin(K.t * (K.state === 'chase' ? 9 : 4)) * 0.35;
    part(M.ico, o, B, 0, 0, 0, { sx: 0.85, sy: 1, sz: 3, color: skin });
    part(M.ico, o, B, 0, -0.35, -0.6, { sx: 0.7, sy: 0.6, sz: 2.3, color: belly });
    part(M.cone, o, B, 0, 0.9, 0.2, { sx: 0.25, sy: 1.5, sz: 1.2, rx: 0.4, color: skin });
    part(M.box, o, B, 0, 0, 3.6, { sx: 0.12, sy: 2.4, sz: 1.2, rz: wag, rx: 0.2, color: skin });
    for (const sd of [-1, 1]) {
      part(M.box, o, B, sd * 1.2, -0.5, -0.4, { sx: 1.4, sy: 0.1, sz: 0.7, rz: sd * 0.35, color: skin });
      part(M.ico, o, B, sd * 0.5, 0.25, -2.4, { s: 0.14, color: [1, 0.9, 0.3], em: 1.5 });
    }
    const open = K.state === 'chase' ? 0.35 : 0.05;
    part(M.box, o, B, 0, -0.55 - open * 0.5, -2.6, { sx: 0.8, sy: 0.15 + open, sz: 0.7, color: [0.6, 0.1, 0.12], em: 0.3 });
  }

  // ---------- serpent de lave ----------
  function drawSerpent(g, Sp) {
    const me = W.me(g);
    if (Math.hypot(Sp.x - me.x, Sp.y - me.y, Sp.z - me.z) > 180) return;
    const n = Sp.seg.length, angry = Sp.state === 'chase';
    Sp.seg.forEach((p, i) => {
      const r = 0.75 * (1 - i / n) + 0.2;
      R.draw(M.ico, { x: p[0], y: p[1], z: p[2], s: r, ry: i, color: i % 2 ? [0.12, 0.08, 0.08] : [0.2, 0.1, 0.08] });
      R.draw(M.ico, { x: p[0], y: p[1] + r * 0.6, z: p[2], s: r * 0.35, color: [1, 0.45, 0.08], em: 1.4 + Math.sin(g.t * 4 - i * 0.6) * 0.8 + (angry ? 1 : 0) });
    });
    const B = frame(Sp.heading, Sp.pitch), o = { x: Sp.x, y: Sp.y, z: Sp.z, yaw: Sp.heading, pitch: Sp.pitch };
    part(M.ico, o, B, 0, 0, -0.3, { sx: 0.8, sy: 0.6, sz: 1.3, color: [0.18, 0.09, 0.07] });
    for (const sd of [-1, 1]) part(M.ico, o, B, sd * 0.45, 0.3, -0.9, { s: 0.18, color: [1, 0.85, 0.2], em: 3 });
    part(M.box, o, B, 0, -0.25, -1.3, { sx: 0.6, sy: angry ? 0.35 : 0.08, sz: 0.5, color: [1, 0.35, 0.05], em: 1.5 });
  }

  // ---------- mantas et tortues ----------
  function drawGlider(g, G) {
    const me = W.me(g);
    if (Math.hypot(G.x - me.x, G.y - me.y, G.z - me.z) > 220) return;
    const B = frame(G.heading, G.pitch), o = { x: G.x, y: G.y, z: G.z, yaw: G.heading, pitch: G.pitch };
    if (G.type === 'manta') {
      const flap = Math.sin(G.t * 1.3) * 0.45;
      part(M.ico, o, B, 0, 0, 0, { sx: 1.8, sy: 0.55, sz: 2.6, color: [0.14, 0.16, 0.22] });
      for (const sd of [-1, 1]) {
        part(M.box, o, B, sd * 3.2, sd * 0 + flap * 1.3, 0.2, { sx: 3.6, sy: 0.18, sz: 2.4, rz: sd * flap, color: [0.14, 0.16, 0.22] });
        part(M.box, o, B, sd * 0.9, -0.2, -2.6, { sx: 0.3, sy: 0.15, sz: 1.1, rx: 0.3, color: [0.2, 0.22, 0.28] });
        part(M.ico, o, B, sd * 1.3, -0.4, 0.4, { s: 0.35, color: [0.9, 0.92, 0.95], em: 0.4 });
      }
      part(M.box, o, B, 0, 0, 4.5, { sx: 0.08, sy: 0.08, sz: 4, color: [0.14, 0.16, 0.22] });
    } else {
      const pad = Math.sin(G.t * 1.1) * 0.5;
      part(M.ico, o, B, 0, 0.3, 0, { sx: 1.7, sy: 0.85, sz: 2.1, color: [0.35, 0.4, 0.2] });
      part(M.ico, o, B, 0, -0.15, 0, { sx: 1.5, sy: 0.4, sz: 1.9, color: [0.75, 0.68, 0.45] });
      part(M.ico, o, B, 0, 0.1, -2.3, { sx: 0.5, sy: 0.45, sz: 0.7, color: [0.5, 0.55, 0.35] });
      for (const sd of [-1, 1]) {
        part(M.box, o, B, sd * 1.9, -0.1, -0.9, { sx: 1.8, sy: 0.12, sz: 0.6, rz: sd * pad, ry: sd * 0.3, color: [0.5, 0.55, 0.35] });
        part(M.box, o, B, sd * 1.2, -0.1, 1.6, { sx: 0.9, sy: 0.12, sz: 0.5, rz: -sd * pad * 0.6, color: [0.5, 0.55, 0.35] });
      }
    }
  }

  // ---------- petits poissons ----------
  function drawFish(g) {
    const ref = W.view ? W.view.eye : [W.me(g).x, W.me(g).y, W.me(g).z];
    for (const S of g.fish) {
      if (Math.abs(S.x - ref[0]) > 120 || Math.abs(S.z - ref[2]) > 120 || Math.abs(S.y - ref[1]) > 90) continue;
      const f = W.FISH[S.sp];
      const spread = S.flee > 0 ? 1 + S.flee * 0.7 : 1;
      for (const F of S.fish) {
        const a = S.t * f.speed * F.sp + F.ph;
        const x = S.x + Math.cos(a) * F.rr * spread, z = S.z + Math.sin(a) * F.rr * spread;
        const y = S.y + F.dy + Math.sin(a * 2 + F.ph) * 0.3 * f.len;
        const yaw = S.flee > 0 && S.dir !== undefined ? S.dir + Math.sin(a * 3) * 0.3 : a + Math.PI;
        const B = frame(yaw, 0), o = { x, y, z, yaw, pitch: 0 };
        const wig = Math.sin(g.t * 12 * F.sp + F.ph) * 0.35;
        if (f.flat) {
          const flap = Math.sin(g.t * 2.2 + F.ph) * 0.25;
          part(M.ico, o, B, 0, 0, 0, { sx: f.w, sy: f.w * 0.14, sz: f.len * 0.5, rz: flap, color: f.col, em: f.em });
          part(M.box, o, B, 0, 0, f.len * 0.75, { sx: 0.05, sy: 0.05, sz: f.len * 0.6, color: f.col });
        } else {
          part(M.ico, o, B, 0, 0, 0, { sx: f.w * 0.55, sy: f.w, sz: f.len * 0.5, color: f.col, em: f.em });
          part(M.ico, o, B, 0, -f.w * 0.35, -f.len * 0.05, { sx: f.w * 0.4, sy: f.w * 0.5, sz: f.len * 0.38, color: f.belly, em: f.em * 0.8 });
          part(M.box, o, B, 0, 0, f.len * 0.55, { sx: 0.03, sy: f.w * 1.3, sz: f.len * 0.28, rz: 0, rx: wig * 0.2, color: f.col, em: f.em });
        }
      }
    }
  }

  // ---------- poisson-lanterne ----------
  function drawLantern(g, Ln) {
    const ref = W.view ? W.view.eye : [W.me(g).x, W.me(g).y, W.me(g).z];
    const lure = W.lanternLure(Ln);
    const far = Math.hypot(Ln.x - ref[0], Ln.y - ref[1], Ln.z - ref[2]);
    if (far > 600) return;
    // la lampe se voit de très loin
    const pulse = 1 + Math.sin(Ln.t * 2.3) * 0.15;
    R.draw(M.ico, { x: lure[0], y: lure[1], z: lure[2], s: 0.65 * pulse, color: [0.85, 1, 0.5], em: 3 });
    R.draw(M.ico, { x: lure[0], y: lure[1], z: lure[2], s: 1.6 * pulse, color: [0.55, 0.8, 0.3], em: 1, alpha: 0.25 });
    if (far > 160) return;
    const B = frame(Ln.heading, 0), o = { x: Ln.x, y: Ln.y, z: Ln.z, yaw: Ln.heading, pitch: 0 };
    const dark = [0.09, 0.075, 0.08], dark2 = [0.12, 0.09, 0.1];
    const open = Ln.snap > 0 ? Math.max(0, 1 - Math.sin(Math.min(1, (1.2 - Ln.snap) * 4) * Math.PI / 2)) * 0.9 : 0.9 + Math.sin(Ln.t * 0.7) * 0.08;
    part(M.ico, o, B, 0, 0, 1.5, { sx: 2.6, sy: 3, sz: 5.5, color: dark });
    part(M.ico, o, B, 0, 0.4, -3.2, { sx: 3.3, sy: 3.4, sz: 3.4, color: dark2 });
    part(M.ico, o, B, 0, -0.9 - open * 0.9, -5.4, { sx: 2.6, sy: 0.5 + open * 1.1, sz: 1.8, color: [0.4, 0.05, 0.07], em: 0.35 }); // gueule
    part(M.ico, o, B, 0, -1.9 - open * 1.9, -5, { sx: 3, sy: 0.9, sz: 3, rx: open * 0.35, color: dark }); // mâchoire
    for (let i = -3; i <= 3; i++) {
      part(M.cone, o, B, i * 0.6, -0.5, -6.6 + Math.abs(i) * 0.25, { sx: 0.14, sy: 1.6, sz: 0.14, rx: Math.PI, color: [0.92, 0.9, 0.82], em: 0.35 });
      part(M.cone, o, B, i * 0.55, -2.2 - open * 1.9, -6.3 + Math.abs(i) * 0.25, { sx: 0.13, sy: 1.4, sz: 0.13, color: [0.92, 0.9, 0.82], em: 0.35 });
    }
    for (const sd of [-1, 1]) part(M.ico, o, B, sd * 1.7, 1.3, -4.6, { s: 0.3, color: [0.75, 0.9, 0.7], em: 1.2 });
    part(M.box, o, B, 0, 0, 7.5, { sx: 0.15, sy: 3.4, sz: 2.4, rx: Math.sin(Ln.t * 1.5) * 0.15, color: dark2 }); // queue
    part(M.box, o, B, 0, 2.9, 1.5, { sx: 0.12, sy: 1.4, sz: 3, color: dark2 }); // nageoire dorsale
    // tige de la lampe (courbe depuis le front)
    const base = [Ln.x + B.u[0] * 3.2 + B.f[0] * 3.6, Ln.y + B.u[1] * 3.2, Ln.z + B.u[2] * 3.2 + B.f[2] * 3.6];
    const ctrl = [base[0] + B.f[0] * 4, base[1] + 5, base[2] + B.f[2] * 4];
    for (let k = 1; k < 10; k++) {
      const t = k / 10, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      R.draw(M.ico, { x: a * base[0] + b * ctrl[0] + c * lure[0], y: a * base[1] + b * ctrl[1] + c * lure[1], z: a * base[2] + b * ctrl[2] + c * lure[2], s: 0.17, color: dark2 });
    }
  }

  // ---------- pieuvre géante ----------
  function drawOctopus(g) {
    const O = g.octopus;
    const ref = W.view ? W.view.eye : [W.me(g).x, W.me(g).y, W.me(g).z];
    if (Math.hypot(O.x - ref[0], O.y - ref[1], O.z - ref[2]) > 260) return;
    const B = frame(O.heading, 0), o = { x: O.x, y: O.y, z: O.z, yaw: O.heading, pitch: 0 };
    const skin = [0.55, 0.16, 0.2], skin2 = [0.68, 0.24, 0.26], spot = [1, 0.45, 0.65];
    const breathe = 1 + Math.sin(O.t * 1.2) * 0.06;
    const jet = Math.min(1, O.jet);
    part(M.ico, o, B, 0, 3.5 + jet * 1, 4 + jet * 2, { sx: 4.2 * breathe, sy: 4.6 * breathe, sz: 7.5, rx: -0.6 - jet * 0.6, color: skin }); // manteau
    part(M.ico, o, B, 0, 0, 0, { sx: 4, sy: 3.2, sz: 3.6, color: skin2 }); // tête
    for (const sd of [-1, 1]) {
      part(M.ico, o, B, sd * 2.9, 0.9, -1.2, { s: 1.05, color: [1, 0.85, 0.35], em: 0.9 });
      part(M.box, o, B, sd * 3.6, 0.9, -1.4, { sx: 0.1, sy: 0.35, sz: 1.1, color: [0.05, 0.03, 0.03] });
    }
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2;
      for (let j = 0; j < 14; j++) {
        const a = a0 + Math.sin(O.t * 0.7 + k + j * 0.3) * 0.35;
        // au repos : bras étalés et enroulés ; en fuite : bras serrés vers l'arrière
        const rad = 2.5 + j * 1.55 * (1 - jet * 0.85);
        const lx = Math.cos(a) * rad, lz0 = Math.sin(a) * rad;
        const ly = -2.2 - j * 0.25 + Math.sin(O.t * 1.5 + j * 0.5 + k) * j * 0.22;
        const lz = lz0 * (1 - jet) + (3 + j * 1.6) * jet;
        const sz = Math.max(0.35, 1.25 - j * 0.07);
        part(M.ico, o, B, lx, ly * (1 - jet * 0.6), lz, { s: sz, sy: sz * 0.8, color: j % 2 ? skin : skin2 });
        if (j % 2 === 0) part(M.ico, o, B, lx, ly * (1 - jet * 0.6) - sz * 0.6, lz, { s: Math.max(0.15, sz * 0.28), color: spot, em: 1.3 + Math.sin(O.t * 2 + j + k) * 0.5 });
      }
    }
    for (const p of g.ink) R.draw(M.ico, { x: p.x, y: p.y, z: p.z, s: p.s, ry: p.life, color: [0.02, 0.02, 0.035] });
  }

  function drawAngler(g, A) {
    if (Math.hypot(A.x - W.me(g).x, A.y - W.me(g).y, A.z - W.me(g).z) > 200) return;
    const B = frame(A.face, 0);
    const o = { x: A.x, y: A.y, z: A.z, yaw: A.face, pitch: 0 };
    const open = A.state === 'lunge' ? 1.2 : 0.2 + Math.sin(A.t) * 0.1;
    part(M.ico, o, B, 0, 0, 0, { sx: 3.2, sy: 2.7, sz: 3.6, color: [0.12, 0.09, 0.11] });
    part(M.ico, o, B, 0, -1.6 - open, -1.6, { sx: 2.8, sy: 0.9, sz: 2.6, color: [0.1, 0.07, 0.09] });
    for (let i = -3; i <= 3; i++) {
      part(M.cone, o, B, i * 0.55, -0.9, -3.3, { s: 0.3, sy: 0.8, rx: Math.PI, color: [0.95, 0.92, 0.85] });
      part(M.cone, o, B, i * 0.55, -1.7 - open, -3.1, { s: 0.28, sy: 0.7, color: [0.95, 0.92, 0.85] });
    }
    part(M.ico, o, B, 1.4, 0.8, -2.6, { s: 0.3, color: [0.9, 0.95, 0.8], em: 1.2 });
    part(M.ico, o, B, -1.4, 0.8, -2.6, { s: 0.3, color: [0.9, 0.95, 0.8], em: 1.2 });
    // tige et leurre lumineux
    part(M.box, o, B, 0, 3.2, -2.2, { sx: 0.12, sy: 0.12, sz: 3.2, color: [0.15, 0.12, 0.14] });
    part(M.ico, o, B, 0, 3.2, -4.2, { s: 0.45 + Math.sin(A.t * 2.5) * 0.08, color: [0.85, 1, 0.55], em: 2.5 });
    part(M.ico, o, B, 0, -2, 2.8, { sx: 1.2, sy: 1.6, sz: 1.4, color: [0.1, 0.08, 0.1] });
  }

  function drawFauna(g) {
    const s = W.me(g);
    for (const j of g.jellies) {
      if (Math.hypot(j.x - s.x, j.y - s.y, j.z - s.z) > 150) continue;
      const pulse = 1 + Math.sin(j.t * 2) * 0.12;
      R.draw(M.ico, { x: j.x, y: j.y, z: j.z, sx: j.s * pulse, sy: j.s * 0.55, sz: j.s * pulse, color: j.col, em: 0.9 });
      for (let k = 0; k < 5; k++) {
        const a = k * 1.256;
        R.draw(M.box, { x: j.x + Math.cos(a) * j.s * 0.5, y: j.y - j.s * 1.2, z: j.z + Math.sin(a) * j.s * 0.5, sx: 0.05, sy: j.s * 2.2, sz: 0.05, rz: Math.sin(j.t * 1.7 + k) * 0.25, color: j.col, em: 0.6 });
      }
    }
    if (s.y > -110) {
      for (const sc of g.schools) {
        if (Math.hypot(sc.x - s.x, sc.z - s.z) > 160) continue;
        const cx = sc.x, cz = sc.z;
        for (let i = 0; i < sc.n; i++) {
          const a = g.t * sc.speed + i * 0.24 + sc.a;
          const rr = sc.r + Math.sin(i * 1.7) * 2;
          const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, y = sc.y + Math.sin(i * 2.3 + g.t) * 1.2;
          R.draw(M.cone, { x, y, z, ry: -a - Math.PI, rx: -Math.PI / 2, sx: 0.35, sy: 0.9, sz: 0.2, color: sc.col, em: 0.25 });
        }
      }
    }
  }

  function drawResources(g) {
    const s = W.me(g);
    for (const r of g.resources) {
      if (r.taken > 0 || Math.abs(r.x - s.x) > 170 || Math.abs(r.z - s.z) > 170 || Math.abs(r.y - s.y) > 170) continue;
      const c = W.RES[r.type].color;
      const pulse = 1 + Math.sin(r.t * 3) * 0.15;
      R.draw(M.ico, { x: r.x, y: r.y, z: r.z, s: 0.75 * pulse, ry: r.t, rx: r.t * 0.7, color: c, em: 1.6 });
      R.draw(M.ico, { x: r.x, y: r.y, z: r.z, s: 1.2, ry: -r.t * 0.5, color: c.map((v) => v * 0.35), em: 0.6 });
    }
    // échos du sonar : ressources et prédateurs mis en évidence
    if (g.ping) {
      const p = g.ping, rad = Math.min(p.range, p.t * 60), blink = Math.sin(p.t * 10) > 0;
      for (const r of g.resources) {
        if (r.taken > 0) continue;
        const d = Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z);
        if (d < rad) R.draw(M.ico, { x: r.x, y: r.y, z: r.z, s: blink ? 1.6 : 1.3, color: W.RES[r.type].color, em: 3 });
      }
      const threats = [...g.leviathans, ...g.lanterns, ...g.anglers, ...g.giants.filter((G) => !(G.eaten > 0)), g.titan];
      for (const t of threats) {
        if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < rad) R.draw(M.ico, { x: t.x, y: t.y + 5, z: t.z, s: blink ? 1.8 : 1.4, color: [1, 0.15, 0.1], em: 3 });
      }
    }
  }

  // Lumières ponctuelles les plus utiles autour du joueur (8 au maximum)
  function lights(g) {
    const s = W.me(g);
    const cand = [];
    // (les lumières sont choisies autour de l'entité contrôlée)
    const add = (x, y, z, r, col) => { const d = Math.hypot(x - s.x, y - s.y, z - s.z); if (d < r + 30) cand.push({ x, y, z, r, col, d }); };
    for (const gl of W.glows) if (Math.abs(gl.x - s.x) < 60 && Math.abs(gl.z - s.z) < 60 && Math.abs(gl.y - s.y) < 60) add(gl.x, gl.y, gl.z, gl.r, gl.col);
    for (const A of g.anglers) {
      const B = frame(A.face, 0);
      add(A.x + B.u[0] * 3.2 + B.f[0] * 4.2, A.y + 3.2, A.z + B.u[2] * 3.2 + B.f[2] * 4.2, 16, [0.7, 0.85, 0.35]);
    }
    for (const j of g.jellies) add(j.x, j.y, j.z, 8, j.col.map((v) => v * 0.6));
    for (const r of g.resources) if (!(r.taken > 0)) add(r.x, r.y, r.z, 7, W.RES[r.type].color.map((v) => v * 0.7));
    for (const L of g.leviathans) add(L.x, L.y, L.z, 14, [0.15, 0.5, 0.6]);
    for (const Ln of g.lanterns) { const p = W.lanternLure(Ln); add(p[0], p[1], p[2], 26, [0.55, 0.75, 0.25]); }
    add(g.octopus.x, g.octopus.y, g.octopus.z, 30, [0.45, 0.2, 0.4]);
    for (const Sp of g.serpents) add(Sp.x, Sp.y, Sp.z, 16, [1, 0.4, 0.08]);
    for (const H of g.whales) add(H.x, H.y + 9, H.z, 40, [0.4, 0.55, 0.6]);
    for (const c of g.crates) if (!c.open) add(c.x, c.y + 1, c.z, 9, [1, 0.8, 0.4]);
    if (W.diving(g)) add(g.sub.x, g.sub.y + 1.5, g.sub.z, 14, [1, 0.75, 0.3]); // balise du sous-marin garé
    const h = W.heart;
    add(h.x, h.y + 6, h.z, 80, [0.5 + Math.sin(g.t) * 0.1, 0.8, 1].map((v) => v * 1.3));
    for (const G of g.giants) if (!(G.eaten > 0)) add(G.x, G.y, G.z, 70 * G.size, G.glow.map((v) => v * 0.8));
    add(g.titan.x, g.titan.y, g.titan.z, 260, [0.9, 0.7, 0.3]);
    { // lumière du segment du Titan le plus proche
      let best = null, bd = Infinity;
      for (const p of g.titan.seg) { const d = Math.abs(p[0] - s.x) + Math.abs(p[1] - s.y) + Math.abs(p[2] - s.z); if (d < bd) { bd = d; best = p; } }
      if (best) add(best[0], best[1], best[2], 220, [0.35, 0.5, 0.9]);
    }
    if (s.y > -60 && Math.hypot(s.x, s.z) < 80) add(0, -3, 0, 40, [1, 0.85, 0.5]);
    cand.sort((a, b) => a.d / a.r - b.d / b.r);
    return cand.slice(0, 8);
  }

  // Clarté de l'eau selon la zone : claire au Lagon, très sombre dans la Zone morte
  const WATER = {
    lagon: { far: 210, col: [0.06, 0.27, 0.33], amb: 1 },
    plaines: { far: 160, col: [0.05, 0.23, 0.29], amb: 0.92 },
    epave: { far: 140, col: [0.05, 0.21, 0.25], amb: 0.85 },
    kelp: { far: 125, col: [0.06, 0.23, 0.15], amb: 0.9, tint: [0.9, 1.05, 0.8] },
    foret: { far: 110, col: [0.03, 0.19, 0.2], amb: 0.72 },
    champi: { far: 90, col: [0.08, 0.05, 0.16], amb: 0.6, tint: [1, 0.8, 1.1] },
    cristal: { far: 95, col: [0.05, 0.06, 0.17], amb: 0.55 },
    canyons: { far: 80, col: [0.09, 0.04, 0.04], amb: 0.5, tint: [1.15, 0.85, 0.8] },
    lave: { far: 140, col: [0.17, 0.05, 0.02], amb: 1.2, tint: [1.6, 0.7, 0.4], glow: 0.75 }, // la lave éclaire elle-même la zone
    fosse: { far: 55, col: [0.02, 0.03, 0.06], amb: 0.35 },
    vide: { far: 40, col: [0.008, 0.016, 0.03], amb: 0.22 },
    dead: { far: 24, col: [0.018, 0.0, 0.007], amb: 0.1, tint: [1.3, 0.6, 0.6] },
  };
  const water = { far: 210, col: [0.06, 0.27, 0.33], amb: 1, tint: [1, 1, 1], glow: 0, init: false };
  let embers = [];

  W.render = (g, dt) => {
    const s = W.me(g);
    const diving = W.diving(g);
    const B = frame(s.yaw, s.pitch);
    // caméra derrière le sous-marin (ou plus près, derrière le plongeur)
    const back = diving ? 4.2 : 9, up = diving ? 1.1 : 2.6;
    const want = { x: s.x - B.f[0] * back + B.u[0] * up, y: s.y - B.f[1] * back + B.u[1] * up, z: s.z - B.f[2] * back + B.u[2] * up };
    if (!cam.init) { Object.assign(cam, want); cam.init = true; }
    const k = 1 - Math.exp(-6 * dt);
    cam.x += (want.x - cam.x) * k; cam.y += (want.y - cam.y) * k; cam.z += (want.z - cam.z) * k;
    W.collide(cam, diving ? 0.6 : 1.5);
    const ov = W.view; // vue libre (outil de captures et de débogage : W.view = { eye, target, far })

    // l'eau change doucement de couleur et de clarté selon la zone
    const depth = -s.y;
    const t = Math.min(1, depth / 350);
    const zone = WATER[W.biomeAt(s.x, s.z, s.y)] || WATER.plaines;
    const kw = water.init ? 1 - Math.exp(-1.2 * dt) : 1;
    water.init = true;
    water.far += (zone.far - water.far) * kw;
    water.amb += (zone.amb - water.amb) * kw;
    water.glow += ((zone.glow || 0) - water.glow) * kw;
    for (let i = 0; i < 3; i++) { water.col[i] += (zone.col[i] - water.col[i]) * kw; water.tint[i] += ((zone.tint || [1, 1, 1])[i] - water.tint[i]) * kw; }
    const td = t * (1 - water.glow); // profondeur « ressentie » (une zone qui brille reste éclairée)
    const dark = 1 - 0.86 * td;
    const fog = water.col.map((v, i) => v * dark + [0.002, 0.004, 0.01][i]);
    const amb = [0.45, 0.57, 0.66].map((v, i) => v * water.amb * water.tint[i] * (1 - 0.84 * td) + [0.03, 0.035, 0.05][i]);
    const lightsOn = s.lights && !g.dead;
    const range = diving ? W.DIVER.lamp + g.save.up.lights * 5 : W.stat(g, 'lights');
    const shake = s.hurt > 0 ? (Math.random() - 0.5) * 0.4 : 0;
    const fogFar = ov && ov.far ? ov.far : Math.max(18, water.far * (1 - 0.45 * td));
    // couleur des rayons du projecteur : plus visibles dans l'eau sombre
    const beam = [0.55, 0.68, 0.75].map((v) => v * (0.1 + 0.9 * Math.max(0, 1 - water.amb * (1 - td))));
    // en eau claire et lumineuse, les projecteurs comptent moins ; dans le noir, ils sont à pleine puissance
    const spotPower = Math.max(0.15, Math.min(1, 1.1 - water.amb * (1 - td) * 0.95));
    const spotPos = diving ? [s.x + B.u[0] * 0.45 + B.f[0] * 1.1, s.y + B.u[1] * 0.45 + B.f[1] * 1.1, s.z + B.u[2] * 0.45 + B.f[2] * 1.1] : [s.x + B.f[0] * 2.2, s.y + B.f[1] * 2.2, s.z + B.f[2] * 2.2];
    R.begin({
      eye: ov ? ov.eye : [cam.x + shake, cam.y + shake, cam.z],
      target: ov ? ov.target : diving ? [s.x + B.f[0] * 3, s.y + B.f[1] * 3 + 0.4, s.z + B.f[2] * 3] : [s.x + B.f[0] * 4, s.y + B.f[1] * 4 + 0.6, s.z + B.f[2] * 4],
      fov: 1.15,
      ambient: amb,
      fog,
      fogNear: 3,
      zfar: ov && ov.zfar,
      fogFar,
      beam,
      spot: { pos: spotPos, dir: B.f, range, on: lightsOn ? spotPower : 0 },
      lights: lights(g),
    });
    // l'eau autour de la caméra (pour voir les rayons du projecteur dans le vide)
    const eye0 = ov ? ov.eye : [cam.x, cam.y, cam.z];
    if (lightsOn && !(ov && ov.zfar)) R.background(M.dome, eye0, 1200);
    // tuiles du fond et du décor autour de la caméra
    const eye = ov ? ov.eye : [cam.x, cam.y, cam.z];
    const reach = ov ? 1e9 : Math.max(340, fogFar * 2.4, range * 1.4) + 150;
    for (const c of world.cells) {
      if (Math.hypot(c.x - eye[0], c.z - eye[2]) > reach) continue;
      if (c.terrain) R.draw(c.terrain);
      if (c.deco) R.draw(c.deco);
    }
    const h = W.heart;
    if (Math.hypot(h.x - s.x, h.y - s.y, h.z - s.z) < 450) R.draw(world.heart, { em: Math.sin(g.t * 1.5) * 0.25 });
    if (s.y > -90) R.draw(world.surface);
    if (Math.hypot(s.x, s.z) < 260 && s.y > -140) R.draw(world.station);
    drawResources(g);
    drawFauna(g);
    for (const L of g.leviathans) drawLeviathan(g, L);
    drawFish(g);
    for (const Ln of g.lanterns) drawLantern(g, Ln);
    drawOctopus(g);
    for (const A of g.anglers) drawAngler(g, A);
    drawSub(g);
    drawDiver(g);
    drawCrates(g);
    for (const H of g.whales) drawWhale(g, H);
    for (const K of g.sharks) drawShark(g, K);
    for (const Sp of g.serpents) drawSerpent(g, Sp);
    for (const G of g.gliders) drawGlider(g, G);
    drawTitan(g);
    // créatures translucides en dernier (mélange additif)
    drawGiants(g);

    // neige marine (particules qui suivent la caméra en boucle)
    const half = SNOW_BOX / 2;
    const out = new Float32Array(SNOW * 3);
    for (let i = 0; i < SNOW; i++) {
      snow[i * 3 + 1] -= dt * 0.25;
      const wrap = (v, c) => ((((v - c + half) % SNOW_BOX) + SNOW_BOX) % SNOW_BOX) - half + c;
      out[i * 3] = wrap(snow[i * 3] + Math.sin(g.t * 0.3 + i) * 0.3, cam.x);
      out[i * 3 + 1] = wrap(snow[i * 3 + 1], cam.y);
      out[i * 3 + 2] = wrap(snow[i * 3 + 2], cam.z);
    }
    const sc = 0.35 + 0.25 * (1 - t);
    R.points(out, [sc * 0.8, sc * 0.95, sc], 9);

    // bulles derrière l'hélice
    const speed = Math.hypot(...s.vel);
    if (!g.dead && !diving && Math.random() < speed * dt * 3) bubbles.push({ x: s.x - B.f[0] * 3, y: s.y - B.f[1] * 3, z: s.z - B.f[2] * 3, life: 2.5 });
    bubbles.forEach((b) => { b.y += dt * 2.2; b.x += Math.sin(b.life * 7) * dt * 0.4; b.life -= dt; });
    bubbles = bubbles.filter((b) => b.life > 0).slice(-120);
    // le plongeur respire : bulles qui remontent du casque
    if (diving && !g.dead && Math.random() < dt * 2.2) for (let i = 0; i < 4; i++) bubbles.push({ x: s.x + B.u[0] * 0.5 + (Math.random() - 0.5) * 0.2, y: s.y + 0.5 + i * 0.15, z: s.z + B.u[2] * 0.5, life: 2 });
    if (bubbles.length) R.points(new Float32Array(bubbles.flatMap((b) => [b.x, b.y, b.z])), [0.5, 0.75, 0.85], 16);
    // braises qui s'échappent des cheminées volcaniques
    for (const v of W.vents) {
      if (Math.abs(v.x - s.x) > 140 || Math.abs(v.z - s.z) > 140) continue;
      if (Math.random() < dt * 6) embers.push({ x: v.x + (Math.random() - 0.5), y: v.y + 0.5, z: v.z + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, life: 4 + Math.random() * 3 });
    }
    if (W.volcano && Math.hypot(W.volcano.x - s.x, W.volcano.z - s.z) < 260 && Math.random() < dt * 14) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 40;
      embers.push({ x: W.volcano.x + Math.cos(a) * r, y: W.volcano.y + 1, z: W.volcano.z + Math.sin(a) * r, vx: 0, vz: 0, life: 6 });
    }
    embers.forEach((e) => { e.y += dt * 3.2; e.x += e.vx * dt; e.z += e.vz * dt; e.life -= dt; });
    embers = embers.filter((e) => e.life > 0).slice(-400);
    if (embers.length) R.points(new Float32Array(embers.flatMap((e) => [e.x, e.y, e.z])), [1, 0.45, 0.1], 14);
  };

  W.resetCamera = () => { cam.init = false; };
})(window.W, window.GX);
