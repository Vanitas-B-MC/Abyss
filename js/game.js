/*
 * Gameplay : sous-marin, oxygène, coque et pression, récolte, station, améliorations,
 * prédateurs (léviathans, baudroies, poissons-lanternes), pieuvre géante, petits poissons, sauvegarde.
 */
window.W = window.W || {};
(function (W) {
  'use strict';
  const SAVE = 'abysse-sauvegarde';

  // ---------- améliorations (niveau 0 à 4) ----------
  W.UPGRADES = [
    { id: 'coque', name: 'Coque renforcée', icon: '🛡', unit: 'm', values: [150, 350, 600, 900, 1300], desc: 'Profondeur maximale sans dégâts' },
    { id: 'o2', name: 'Réservoirs d’oxygène', icon: '🫧', unit: 's', values: [150, 230, 320, 430, 560], desc: 'Durée de plongée' },
    { id: 'lights', name: 'Projecteurs', icon: '🔦', unit: 'm', values: [38, 50, 64, 80, 98], desc: 'Portée de la lumière' },
    { id: 'engine', name: 'Moteurs', icon: '⚙', unit: 'm/s', values: [11, 14, 17, 21, 26], desc: 'Vitesse maximale' },
    { id: 'sonar', name: 'Sonar', icon: '📡', unit: 'm', values: [0, 110, 160, 220, 300], desc: 'Révèle ressources et prédateurs [R]' },
  ];
  W.COSTS = [{ corail: 5 }, { corail: 6, cristal: 4 }, { cristal: 6, nodule: 4 }, { nodule: 6, perle: 4 }];
  W.stat = (g, id) => W.UPGRADES.find((u) => u.id === id).values[g.save.up[id]];

  const freshSave = () => ({ up: { coque: 0, o2: 0, lights: 0, engine: 0, sonar: 0 }, bank: { corail: 0, cristal: 0, nodule: 0, perle: 0 }, deepest: 0, deaths: 0, won: false, titanSeen: false, time: 0 });

  W.loadSave = () => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE));
      if (s && s.up) { const f = freshSave(); return { ...f, ...s, up: { ...f.up, ...s.up }, bank: { ...f.bank, ...s.bank } }; }
    } catch (e) { /* sauvegarde illisible */ }
    return freshSave();
  };
  W.store = (g) => { try { localStorage.setItem(SAVE, JSON.stringify(g.save)); } catch (e) { /* rien */ } };
  W.resetSave = () => { try { localStorage.removeItem(SAVE); } catch (e) { /* rien */ } };

  W.canBuy = (g, id) => {
    const lv = g.save.up[id];
    if (lv >= 4) return false;
    return Object.entries(W.COSTS[lv]).every(([k, n]) => g.save.bank[k] >= n);
  };
  W.buy = (g, id) => {
    if (!W.canBuy(g, id)) return false;
    const lv = g.save.up[id];
    for (const [k, n] of Object.entries(W.COSTS[lv])) g.save.bank[k] -= n;
    g.save.up[id]++;
    if (id === 'o2') g.sub.o2 = W.stat(g, 'o2');
    W.store(g);
    g.events.push({ type: 'upgrade' });
    return true;
  };

  // ---------- création de partie ----------
  const spawnPoint = () => ({ x: 0, y: -5, z: 24 }); // à côté de la station

  W.newGame = (save) => {
    const s = spawnPoint();
    const g = {
      t: 0, save, events: [], message: null, zone: null,
      sub: { ...s, vel: [0, 0, 0], yaw: 0, pitch: 0, o2: 0, hull: 100, lights: true, sonarT: 0, prop: 0, hurt: 0 },
      cargo: { corail: 0, cristal: 0, nodule: 0, perle: 0 },
      resources: W.makeResources(),
      ping: null,
      atStation: true,
      won: false,
    };
    g.sub.o2 = W.stat(g, 'o2');
    g.leviathans = [makeLeviathan(0), makeLeviathan(Math.PI)];
    g.anglers = [[-640, 1.2, 55], [-780, 4.1, 48], [-920, 2.4, 40], [-1060, 5.3, 30], [-1120, 0.3, 45]].map(([y, a, r]) => makeAngler(y, a, r * W.SC));
    g.jellies = Array.from({ length: 140 }, (_, i) => makeJelly(i));
    g.fish = makeFish();
    g.lanterns = makeLanterns();
    g.octopus = makeOctopus();
    g.ink = [];
    g.schools = Array.from({ length: 10 }, (_, i) => ({ x: Math.cos(i * 2.1) * (40 + i * 9), z: Math.sin(i * 2.1) * (40 + i * 9), y: -7 - (i % 4) * 3, a: i * 1.3, r: 9 + (i % 3) * 5, speed: 0.3 + (i % 2) * 0.15, n: 10, col: [[1, 0.7, 0.3], [0.4, 0.8, 1], [1, 0.5, 0.6]][i % 3] }));
    g.giants = [0, 2.1, 4.2].map((a, i) => makeGiant(a, i));
    g.titan = makeTitan();
    return g;
  };

  const CAN = W.BIOMES.canyons, FOS = W.BIOMES.fosse;
  function makeLeviathan(a) {
    const x = CAN.x + Math.cos(a) * 190, z = CAN.z + Math.sin(a) * 190, y = -200;
    const seg = [];
    for (let i = 0; i < 18; i++) seg.push([x, y + i * 2.6, z]);
    return { x, y, z, heading: 0, pitch: 0, a, state: 'patrol', t: a * 10, cool: 0, seg, chaseT: 0 };
  }
  function makeAngler(y, a, r) {
    const p = [FOS.x + Math.cos(a) * r, y, FOS.z + Math.sin(a) * r];
    return { home: p, x: p[0], y: p[1], z: p[2], a, state: 'wait', t: 0, cool: 0, face: a + Math.PI };
  }
  function makeJelly(i) {
    const a = i * 2.39, r = (60 + ((i * 53) % 480)) * (W.SAFE / 560);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const floor = W.height(x, z);
    const y = Math.max(floor + 8, Math.min(-25, floor + 10 + ((i * 17) % 60)));
    return { x, y, z, t: i, col: [[1, 0.45, 0.8], [0.4, 0.9, 1], [0.7, 0.5, 1]][i % 3], s: 0.8 + (i % 4) * 0.35 };
  }
  // Le Titan : monstre secret de la Zone morte, environ 10 fois la taille d'un Colosse (~2,3 km)
  const TITAN_N = 105, TITAN_SP = 20;
  W.TITAN_N = TITAN_N;
  // rayon du corps selon la position (épais derrière la tête, très fin au bout de la queue)
  W.titanR = (i) => 15 + 85 * Math.pow(Math.sin(Math.PI * Math.min(1, (i / TITAN_N) * 0.85 + 0.18)), 0.7);
  function makeTitan() {
    const R0 = W.DEAD + 520, a0 = 3.9, y = -900;
    const seg = [];
    for (let k = 1; k <= TITAN_N; k++) {
      const a = a0 + (k * TITAN_SP) / R0;
      seg.push([Math.cos(a) * R0, y + Math.sin(k * 0.08) * 60, Math.sin(a) * R0]);
    }
    return { x: Math.cos(a0) * R0, y, z: Math.sin(a0) * R0, heading: a0, pitch: 0, t: 0, seg, state: 'roam', prey: null, rest: 20, bite: 0 };
  }
  // Les Colosses de la Zone morte : immenses créatures qui tournent autour du monde
  function makeGiant(a, i) {
    const r = W.DEAD + 170 + i * 60;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = -250 - i * 80;
    const seg = [];
    for (let k = 0; k < 34; k++) seg.push([x, y, z + k * 6]);
    return { x, y, z, a, r, heading: 0, pitch: 0, t: i * 7, seg, state: 'patrol', dir: i % 2 ? 1 : -1, size: 1 + i * 0.12, glow: [[0.35, 0.8, 1], [0.75, 0.4, 1], [0.3, 1, 0.7]][i] };
  }

  function respawnGiant(G, T) {
    G.a = Math.atan2(T.z, T.x) + Math.PI;
    G.x = Math.cos(G.a) * G.r; G.z = Math.sin(G.a) * G.r; G.y = -300;
    G.seg.forEach((p, k) => { p[0] = G.x; p[1] = G.y; p[2] = G.z + (k + 1) * 6 * G.size; });
    G.state = 'patrol';
  }

  W.say = (g, text, t = 3.5) => { g.message = { text, t }; };

  W.forward = (s) => [Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), -Math.cos(s.yaw) * Math.cos(s.pitch)];

  // ---------- mise à jour ----------
  W.update = (g, dt, input) => {
    g.t += dt;
    g.save.time += dt;
    const s = g.sub;
    if (g.message) { g.message.t -= dt; if (g.message.t <= 0) g.message = null; }
    if (g.dead) return;

    // orientation
    s.yaw += input.dyaw;
    s.pitch = Math.max(-1.3, Math.min(1.3, s.pitch + input.dpitch));
    const f = W.forward(s), r = [Math.cos(s.yaw), 0, Math.sin(s.yaw)];
    const max = W.stat(g, 'engine');
    const thrust = [0, 0, 0];
    const add = (v, k) => { thrust[0] += v[0] * k; thrust[1] += v[1] * k; thrust[2] += v[2] * k; };
    if (input.forward) add(f, 1);
    if (input.back) add(f, -0.6);
    if (input.right) add(r, 0.7);
    if (input.left) add(r, -0.7);
    if (input.up) add([0, 1, 0], 0.8);
    if (input.down) add([0, 1, 0], -0.8);
    const acc = max * 1.8;
    for (let i = 0; i < 3; i++) s.vel[i] = (s.vel[i] + thrust[i] * acc * dt) * Math.exp(-1.6 * dt);
    s.x += s.vel[0] * dt; s.y += s.vel[1] * dt; s.z += s.vel[2] * dt;
    const impact = W.collide(s, 2.4, s.vel);
    if (impact > 7) { damage(g, (impact - 7) * 2.5, 'choc'); g.events.push({ type: 'bump' }); }
    const speed = Math.hypot(...s.vel);
    s.prop += dt * (2 + speed * 2);
    s.hurt = Math.max(0, s.hurt - dt);

    const depth = -s.y;
    g.save.deepest = Math.max(g.save.deepest, depth);

    // biome
    const bi = W.biomeAt(s.x, s.z, s.y);
    if (!g.zone || bi !== g.zone.id) { g.zone = { id: bi, name: W.BIOME_NAMES[bi] }; g.zoneShow = 4; }
    g.zoneShow = Math.max(0, (g.zoneShow || 0) - dt);

    // station en surface : oxygène, réparations, dépôt de la cargaison
    g.atStation = depth < 8 && Math.hypot(s.x, s.z) < 30;
    if (depth < 2.5 && !g.atStation) s.o2 = Math.min(W.stat(g, 'o2'), s.o2 + dt * 25); // on peut respirer en surface partout
    if (g.atStation) {
      s.o2 = Math.min(W.stat(g, 'o2'), s.o2 + dt * 40);
      s.hull = Math.min(100, s.hull + dt * 30);
      const total = Object.values(g.cargo).reduce((a, b) => a + b, 0);
      if (total > 0) {
        for (const k of Object.keys(g.cargo)) { g.save.bank[k] += g.cargo[k]; g.cargo[k] = 0; }
        W.say(g, `Cargaison déposée à la station (${total}). Ouvre l’atelier avec [E].`);
        g.events.push({ type: 'deposit' });
        W.store(g);
      }
    } else if (depth >= 2.5) {
      s.o2 = Math.max(0, s.o2 - dt);
      if (s.o2 <= 0) damage(g, dt * 9, 'o2');
    }

    // pression
    const maxDepth = W.stat(g, 'coque');
    g.pressure = depth > maxDepth ? (depth - maxDepth) : 0;
    if (g.pressure > 0) {
      damage(g, dt * (4 + g.pressure * 0.12), 'pression');
      g.creakT = (g.creakT || 0) - dt;
      if (g.creakT <= 0) { g.creakT = 1.4 + Math.random(); g.events.push({ type: 'creak' }); }
    }

    // récolte (on aspire les ressources en passant à côté)
    for (const res of g.resources) {
      res.t += dt;
      if (res.taken > 0) { res.taken -= dt; continue; }
      const d = Math.hypot(res.x - s.x, res.y - s.y, res.z - s.z);
      if (d < 4.2) {
        const n = 2 + Math.floor(Math.random() * 2);
        g.cargo[res.type] += n;
        res.taken = 150; // repousse au bout de 2 min 30
        W.say(g, `+${n} ${W.RES[res.type].name}`, 2);
        g.events.push({ type: 'collect' });
      }
    }

    // sonar
    s.sonarT = Math.max(0, s.sonarT - dt);
    if (input.sonar && s.sonarT <= 0) {
      const range = W.stat(g, 'sonar');
      if (range > 0) { g.ping = { t: 0, range, x: s.x, y: s.y, z: s.z }; s.sonarT = 6; g.events.push({ type: 'sonar' }); }
      else W.say(g, 'Pas de sonar : améliore-le à la station.');
    }
    if (g.ping) { g.ping.t += dt; if (g.ping.t > 5) g.ping = null; }

    updateOctopus(g, dt);
    g.levDist = Infinity;
    for (const L of g.leviathans) updateLeviathan(g, L, dt);
    updateAnglers(g, dt);
    updateLanterns(g, dt);
    updateFish(g, dt);
    updateGiants(g, dt);
    updateTitan(g, dt);
    for (const j of g.jellies) { j.t += dt; j.y += Math.sin(j.t * 0.6) * dt * 0.6; }

    // victoire
    const h = W.heart;
    if (!g.won && Math.hypot(h.x - s.x, h.y - s.y, h.z - s.z) < 26) {
      g.won = true;
      g.save.won = true;
      W.store(g);
      g.events.push({ type: 'win' });
    }
  };

  function damage(g, amount, cause) {
    const s = g.sub;
    if (g.dead) return;
    s.hull -= amount;
    if (amount > 4) s.hurt = 0.5;
    if (s.hull <= 0) {
      s.hull = 0;
      g.dead = cause;
      g.save.deaths++;
      W.store(g);
      g.events.push({ type: 'dead', cause });
    }
  }

  W.respawn = (g) => {
    const p = spawnPoint();
    Object.assign(g.sub, p, { vel: [0, 0, 0], hull: 100, o2: W.stat(g, 'o2'), pitch: 0 });
    for (const k of Object.keys(g.cargo)) g.cargo[k] = 0;
    g.dead = null;
    for (const L of g.leviathans) L.state = 'patrol';
  };

  // ---------- léviathan : patrouille dans la zone de minuit, attiré par la lumière ----------
  const LEV_TOP = -110, LEV_BOT = -420;
  const SC = W.SC;
  function updateLeviathan(g, L, dt) {
    const s = g.sub, O = g.octopus;
    L.t += dt;
    L.cool = Math.max(0, L.cool - dt);
    const d = Math.hypot(s.x - L.x, s.y - L.y, s.z - L.z);
    const inZone = s.y < LEV_TOP + 10 && Math.hypot(s.x - CAN.x, s.z - CAN.z) < 230 * SC;
    const sense = s.lights ? 75 : 26;
    // la pieuvre géante leur fait peur : ils fuient dès qu'elle est trop près
    const dO = Math.hypot(O.x - L.x, O.y - L.y, O.z - L.z);
    if (dO < 140 && L.state !== 'flee') {
      L.state = 'flee'; L.fleeT = 0;
      if (d < 160) { W.say(g, 'Le léviathan fuit devant la pieuvre géante !', 3.5); g.events.push({ type: 'levFlee' }); }
    }
    let tx, ty, tz, speed;
    if (L.state === 'flee') {
      L.fleeT += dt;
      const k = 220 / (dO || 1);
      tx = L.x + (L.x - O.x) * k; ty = L.y + (L.y - O.y) * k * 0.3; tz = L.z + (L.z - O.z) * k;
      speed = 15;
      if (dO > 280 || L.fleeT > 25) { L.state = 'patrol'; L.cool = 6; }
    } else if (L.state === 'patrol') {
      L.a += dt * 0.07 / SC;
      const px = CAN.x + Math.cos(L.a) * 110 * SC, pz = CAN.z + Math.sin(L.a) * 110 * SC;
      [tx, ty, tz] = [px, Math.max(W.height(px, pz) + 25, -260 + Math.sin(L.t * 0.05) * 60), pz]; speed = 8;
      if (inZone && d < sense && L.cool <= 0) { L.state = 'chase'; L.chaseT = 0; g.events.push({ type: 'roar' }); W.say(g, 'Quelque chose d’énorme t’a repéré… Éteins tes projecteurs [F] !', 4); }
    } else if (L.state === 'chase') {
      L.chaseT += dt;
      [tx, ty, tz] = [s.x, s.y, s.z]; speed = 12.5;
      if (!inZone || L.chaseT > 14 || (!s.lights && d > 30)) { L.state = 'patrol'; L.cool = 8; }
      if (d < 6.5) {
        damage(g, 32, 'leviathan');
        g.events.push({ type: 'bite' });
        L.state = 'retreat'; L.cool = 10; L.t2 = 0;
        const k = 8 / (d || 1);
        s.vel[0] += (s.x - L.x) * k; s.vel[1] += (s.y - L.y) * k; s.vel[2] += (s.z - L.z) * k;
      }
    } else {
      L.t2 += dt;
      const ax = CAN.x + Math.cos(L.a + 2) * 120 * SC, az = CAN.z + Math.sin(L.a + 2) * 120 * SC;
      [tx, ty, tz] = [ax, W.height(ax, az) + 30, az]; speed = 11;
      if (L.t2 > 7) L.state = 'patrol';
    }
    ty = Math.max(LEV_BOT, Math.min(LEV_TOP, ty));
    // il ne quitte pas les canyons
    const lx = tx - CAN.x, lz = tz - CAN.z, ll = Math.hypot(lx, lz);
    if (ll > 220 * SC) { tx = CAN.x + (lx / ll) * 220 * SC; tz = CAN.z + (lz / ll) * 220 * SC; }
    const dx = tx - L.x, dy = ty - L.y, dz = tz - L.z, dl = Math.hypot(dx, dy, dz) || 1;
    // virage progressif (il ondule au lieu de pivoter d'un coup)
    const wantH = Math.atan2(dx, -dz), wantP = Math.asin(Math.max(-1, Math.min(1, dy / dl)));
    let dh = wantH - L.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    L.heading += Math.max(-1.6 * dt, Math.min(1.6 * dt, dh)) + Math.sin(L.t * 2.2) * 0.4 * dt;
    L.pitch += (wantP - L.pitch) * Math.min(1, dt * 1.5);
    L.x += Math.sin(L.heading) * Math.cos(L.pitch) * speed * dt;
    L.y += Math.sin(L.pitch) * speed * dt;
    L.z += -Math.cos(L.heading) * Math.cos(L.pitch) * speed * dt;
    W.collide(L, 8);
    // le corps suit la tête
    let prev = [L.x, L.y, L.z];
    for (const p of L.seg) {
      const vx = p[0] - prev[0], vy = p[1] - prev[1], vz = p[2] - prev[2], vl = Math.hypot(vx, vy, vz) || 1;
      if (vl > 2.6) { p[0] = prev[0] + (vx / vl) * 2.6; p[1] = prev[1] + (vy / vl) * 2.6; p[2] = prev[2] + (vz / vl) * 2.6; }
      prev = p;
    }
    g.levDist = Math.min(g.levDist, d);
  }

  // ---------- les Colosses de la Zone morte ----------
  function updateGiants(g, dt) {
    const s = g.sub;
    const pd = Math.hypot(s.x, s.z);
    const inDead = pd > W.DEAD;
    g.deadT = inDead ? (g.deadT || 0) + dt : 0;
    const inVoid = pd > W.SAFE + 40 && !inDead;
    if (inVoid && !g.voidWarned) { g.voidWarned = true; W.say(g, 'Le fond disparaît… Tu entres dans le Grand Vide. Plus loin, c’est la Zone morte.', 5); }
    if (pd < W.SAFE) g.voidWarned = false;
    if (inDead && !g.deadWarned) { g.deadWarned = true; W.say(g, 'Tu entres dans la Zone morte… Quelque chose d’immense t’a entendu. Fais demi-tour !', 5); g.events.push({ type: 'giant' }); }
    if (!inDead && pd < W.DEAD - 40) g.deadWarned = false;
    // grondements lointains quand on traverse le Grand Vide
    g.giantRoarT = (g.giantRoarT || 6) - dt;
    if (pd > W.SAFE + 60 && g.giantRoarT <= 0) { g.giantRoarT = 10 + Math.random() * 8; g.events.push({ type: 'giantFar' }); }
    let nearest = Infinity;
    const T = g.titan;
    for (const G of g.giants) {
      if (G.eaten > 0) {
        G.eaten -= dt;
        if (G.eaten <= 0) respawnGiant(G, T);
        continue;
      }
      G.t += dt;
      const d = Math.hypot(s.x - G.x, s.y - G.y, s.z - G.z);
      nearest = Math.min(nearest, d);
      let tx, ty, tz, speed;
      const dT = Math.hypot(G.x - T.x, G.y - T.y, G.z - T.z);
      if (T.prey === G && dT < 420) {
        // il fuit le Titan
        G.state = 'flee';
        const k = 300 / (dT || 1);
        tx = G.x + (G.x - T.x) * k; ty = G.y + (G.y - T.y) * k * 0.5; tz = G.z + (G.z - T.z) * k;
        speed = 40;
      } else if (inDead && g.deadT > 2.5 && !g.dead) {
        G.state = 'hunt';
        [tx, ty, tz] = [s.x, s.y, s.z]; speed = 36;
        if (d < 18 * G.size) {
          damage(g, 65, 'colosse');
          g.events.push({ type: 'giantBite' });
          // il recrache le sous-marin vers le centre du monde
          const k = 30 / (pd || 1);
          s.vel[0] -= s.x * k; s.vel[2] -= s.z * k; s.vel[1] += 6;
          G.state = 'patrol';
          g.deadT = 0;
        }
      } else {
        G.state = 'patrol';
        G.a += (dt * 22 * G.dir) / G.r;
        tx = Math.cos(G.a) * G.r; tz = Math.sin(G.a) * G.r;
        ty = -260 + Math.sin(G.t * 0.03 + G.a) * 200;
        speed = 20;
      }
      // les Colosses ne viennent jamais dans les eaux « sûres »
      const gx = tx, gz = tz, gl = Math.hypot(gx, gz);
      if (gl < W.DEAD + 25) { tx = (gx / (gl || 1)) * (W.DEAD + 25); tz = (gz / (gl || 1)) * (W.DEAD + 25); }
      const dx = tx - G.x, dy = ty - G.y, dz = tz - G.z, dl = Math.hypot(dx, dy, dz) || 1;
      const wantH = Math.atan2(dx, -dz), wantP = Math.asin(Math.max(-1, Math.min(1, dy / dl)));
      let dh = wantH - G.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
      G.heading += Math.max(-0.9 * dt, Math.min(0.9 * dt, dh)) + Math.sin(G.t * 0.9) * 0.15 * dt;
      G.pitch += (wantP - G.pitch) * Math.min(1, dt);
      G.x += Math.sin(G.heading) * Math.cos(G.pitch) * speed * dt;
      G.y += Math.sin(G.pitch) * speed * dt;
      G.z += -Math.cos(G.heading) * Math.cos(G.pitch) * speed * dt;
      G.y = Math.min(-40, Math.max(-900, G.y));
      let prev = [G.x, G.y, G.z];
      const sp = 6 * G.size;
      for (const p of G.seg) {
        const vx = p[0] - prev[0], vy = p[1] - prev[1], vz = p[2] - prev[2], vl = Math.hypot(vx, vy, vz) || 1;
        if (vl > sp) { p[0] = prev[0] + (vx / vl) * sp; p[1] = prev[1] + (vy / vl) * sp; p[2] = prev[2] + (vz / vl) * sp; }
        prev = p;
      }
    }
    g.giantDist = nearest;
  }

  // ---------- le Titan ----------
  // Il n'attaque pas le joueur : il chasse les Colosses. Mais s'approcher de sa gueule, c'est se faire avaler.
  function updateTitan(g, dt) {
    const T = g.titan, s = g.sub;
    T.t += dt;
    T.rest = Math.max(0, T.rest - dt);
    T.bite = Math.max(0, T.bite - dt);
    // proie : le Colosse vivant le plus proche
    let prey = null, pdmin = Infinity;
    if (T.rest <= 0) for (const G of g.giants) {
      if (G.eaten > 0) continue;
      const d = Math.hypot(G.x - T.x, G.y - T.y, G.z - T.z);
      if (d < pdmin) { pdmin = d; prey = G; }
    }
    if (prey && (pdmin > 1600 || Math.hypot(prey.x, prey.z) < W.DEAD + 140)) prey = null; // il ne s'approche pas du centre
    const dPlayerHead = Math.hypot(s.x - T.x, s.y - T.y, s.z - T.z);
    if (prey && T.state !== 'hunt' && dPlayerHead < 1300) g.events.push({ type: 'titanWake' });
    T.prey = prey;
    let tx, ty, tz, speed, turn;
    if (prey) {
      T.state = 'hunt'; speed = 54; turn = 0.55;
      const lead = Math.min(3, pdmin / 54);
      tx = prey.x + Math.sin(prey.heading) * 30 * lead;
      tz = prey.z - Math.cos(prey.heading) * 30 * lead;
      ty = prey.y;
      if (pdmin < 125) {
        // il engloutit le Colosse, qui réapparaîtra plus tard de l'autre côté du monde
        prey.eaten = 150;
        T.rest = 35; T.bite = 2.5;
        if (dPlayerHead < 1200) { W.say(g, 'Le Titan vient de dévorer un Colosse…', 4.5); g.events.push({ type: 'titanEat' }); }
      }
    } else {
      // il rôde lentement autour du monde, en changeant de profondeur
      T.state = 'roam'; speed = 24; turn = 0.3;
      const a = Math.atan2(T.z, T.x) - 0.25;
      tx = Math.cos(a) * (W.DEAD + 520); tz = Math.sin(a) * (W.DEAD + 520);
      ty = -950 + Math.sin(T.t * 0.015) * 650;
    }
    // il reste dans la Zone morte (son corps ne doit pas déborder dans les eaux sûres)
    const gl = Math.hypot(tx, tz), minR = W.DEAD + 260;
    if (gl < minR) { tx = (tx / (gl || 1)) * minR; tz = (tz / (gl || 1)) * minR; }
    if (gl > W.EDGE + 300) { tx = (tx / gl) * (W.EDGE + 300); tz = (tz / gl) * (W.EDGE + 300); }
    ty = Math.max(-1800, Math.min(-230, ty));
    const dx = tx - T.x, dy = ty - T.y, dz = tz - T.z, dl = Math.hypot(dx, dy, dz) || 1;
    const wantH = Math.atan2(dx, -dz), wantP = Math.asin(Math.max(-0.6, Math.min(0.6, dy / dl)));
    let dh = wantH - T.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    T.heading += Math.max(-turn * dt, Math.min(turn * dt, dh)) + Math.sin(T.t * 0.4) * 0.05 * dt;
    T.pitch += (wantP - T.pitch) * Math.min(1, dt * 0.5);
    T.x += Math.sin(T.heading) * Math.cos(T.pitch) * speed * dt;
    T.y += Math.sin(T.pitch) * speed * dt;
    T.z += -Math.cos(T.heading) * Math.cos(T.pitch) * speed * dt;
    T.y = Math.min(-200, Math.max(-1850, T.y));
    const hr = Math.hypot(T.x, T.z);
    if (hr < W.DEAD + 200) { T.x *= (W.DEAD + 200) / hr; T.z *= (W.DEAD + 200) / hr; }
    let prev = [T.x, T.y, T.z];
    for (const p of T.seg) {
      const vx = p[0] - prev[0], vy = p[1] - prev[1], vz = p[2] - prev[2], vl = Math.hypot(vx, vy, vz) || 1;
      if (vl > TITAN_SP) { p[0] = prev[0] + (vx / vl) * TITAN_SP; p[1] = prev[1] + (vy / vl) * TITAN_SP; p[2] = prev[2] + (vz / vl) * TITAN_SP; }
      prev = p;
    }

    // ---- le joueur ----
    const f = [Math.sin(T.heading) * Math.cos(T.pitch), Math.sin(T.pitch), -Math.cos(T.heading) * Math.cos(T.pitch)];
    const mouth = [T.x + f[0] * 150, T.y + f[1] * 150 - 15, T.z + f[2] * 150];
    if (!g.dead && Math.hypot(s.x - mouth[0], s.y - mouth[1], s.z - mouth[2]) < 75) {
      T.bite = 2.5;
      damage(g, 999, 'titan');
      g.events.push({ type: 'titanEat' });
    }
    // le corps est une muraille : on rebondit dessus (sans dégâts)
    let dmin = dPlayerHead - 90;
    const push = (cx, cy, cz, r) => {
      const vx = s.x - cx, vy = s.y - cy, vz = s.z - cz, vl = Math.hypot(vx, vy, vz) || 1;
      dmin = Math.min(dmin, vl - r);
      if (vl < r + 3) {
        const k = (r + 3 - vl) / vl;
        s.x += vx * k; s.y += vy * k; s.z += vz * k;
        const vn = (s.vel[0] * vx + s.vel[1] * vy + s.vel[2] * vz) / vl;
        if (vn < 0) { s.vel[0] -= (vx / vl) * vn; s.vel[1] -= (vy / vl) * vn; s.vel[2] -= (vz / vl) * vn; }
      }
    };
    push(T.x, T.y, T.z, 90);
    T.seg.forEach((p, i) => {
      if (Math.abs(p[0] - s.x) < 140 && Math.abs(p[2] - s.z) < 140 && Math.abs(p[1] - s.y) < 140) push(p[0], p[1], p[2], W.titanR(i) * 0.9);
      else dmin = Math.min(dmin, Math.hypot(p[0] - s.x, p[1] - s.y, p[2] - s.z) - 100);
    });
    if (dmin < 450 && !g.save.titanSeen && !g.dead) {
      g.save.titanSeen = true;
      W.store(g);
      W.say(g, 'Le Titan… Il ne te remarque même pas. Ne t’approche surtout pas de sa gueule.', 6);
      g.events.push({ type: 'titan' });
    }
    g.titanDist = dmin;
  }

  // ---------- petits poissons : bancs de plusieurs espèces selon le biome et la profondeur ----------
  W.FISH = {
    sardine: { name: 'Sardines', col: [0.72, 0.82, 0.95], belly: [0.95, 0.97, 1], em: 0.15, len: 0.9, w: 0.22, n: 16, r: 5, speed: 1.4, biomes: ['lagon', 'plaines'], y: [-70, -6] },
    clown: { name: 'Poissons-clowns', col: [1, 0.45, 0.1], belly: [1, 1, 1], em: 0.25, len: 0.6, w: 0.25, n: 7, r: 3, speed: 1.1, biomes: ['lagon'], y: [-30, -8], floor: 3 },
    bleu: { name: 'Chirurgiens bleus', col: [0.2, 0.45, 1], belly: [1, 0.85, 0.2], em: 0.3, len: 0.8, w: 0.35, n: 9, r: 4, speed: 1, biomes: ['lagon', 'plaines'], y: [-45, -8], floor: 4 },
    lumi: { name: 'Lucioles des profondeurs', col: [0.25, 1, 0.75], belly: [0.7, 1, 0.9], em: 1.4, len: 0.6, w: 0.18, n: 14, r: 4, speed: 1.6, biomes: ['foret'], y: [-150, -60], floor: 6 },
    raie: { name: 'Raies', col: [0.42, 0.38, 0.55], belly: [0.8, 0.8, 0.9], em: 0.1, len: 2, w: 1.6, n: 4, r: 8, speed: 0.5, biomes: ['plaines', 'cristal', 'lagon'], y: [-320, -10], floor: 2.5, flat: true },
    thon: { name: 'Thons argentés', col: [0.35, 0.42, 0.55], belly: [0.85, 0.88, 0.92], em: 0.1, len: 2.4, w: 0.55, n: 6, r: 9, speed: 0.9, biomes: ['plaines', 'foret'], y: [-110, -15] },
    hachette: { name: 'Poissons-hachettes', col: [0.75, 0.8, 0.92], belly: [0.4, 0.6, 1], em: 0.9, len: 0.55, w: 0.3, n: 12, r: 4, speed: 1.3, biomes: ['cristal', 'canyons', 'fosse'], y: [-480, -170] },
    anguille: { name: 'Anguilles rouges', col: [0.75, 0.15, 0.12], belly: [1, 0.5, 0.3], em: 0.5, len: 2.2, w: 0.14, n: 5, r: 5, speed: 0.8, biomes: ['canyons'], y: [-380, -150], floor: 5 },
  };
  function makeFish() {
    let sd = 77;
    const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const out = [];
    for (let tries = 0; out.length < 110 && tries < 5000; tries++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * (W.SAFE - 40);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr, floor = W.height(x, z);
      const bi = W.biomeAt(x, z, floor + 20);
      const opts = Object.entries(W.FISH).filter(([, f]) => f.biomes.includes(bi));
      if (!opts.length) continue;
      const [sp, f] = opts[Math.floor(rnd() * opts.length)];
      const lo = Math.max(f.y[0], floor + (f.floor || 8)), hi = f.y[1];
      if (lo > hi) continue;
      const y = f.floor ? lo + rnd() * Math.min(6, hi - lo) : lo + rnd() * (hi - lo);
      out.push({ sp, x, y, z, home: [x, y, z], tx: x, ty: y, tz: z, t: rnd() * 100, flee: 0,
        fish: Array.from({ length: f.n }, (_, k) => ({ ph: rnd() * Math.PI * 2, rr: f.r * (0.4 + rnd() * 0.8), dy: (rnd() - 0.5) * f.r * 0.5, sp: 0.8 + rnd() * 0.4 })) });
    }
    return out;
  }
  function updateFish(g, dt) {
    const s = g.sub;
    for (const S of g.fish) {
      if (Math.abs(S.x - s.x) > 400 || Math.abs(S.z - s.z) > 400) continue;
      const f = W.FISH[S.sp];
      S.t += dt;
      S.flee = Math.max(0, S.flee - dt);
      const d = Math.hypot(S.x - s.x, S.y - s.y, S.z - s.z);
      if (d < f.r + 9 && S.flee <= 0) {
        // le banc s'éparpille et file loin du sous-marin
        S.flee = 3;
        const k = 35 / (d || 1);
        S.tx = S.x + (S.x - s.x) * k; S.ty = S.y + (S.y - s.y) * k * 0.3; S.tz = S.z + (S.z - s.z) * k;
      }
      const dx = S.tx - S.x, dy = S.ty - S.y, dz = S.tz - S.z, dl = Math.hypot(dx, dy, dz);
      if (dl < 2 && S.flee <= 0) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 40;
        S.tx = S.home[0] + Math.cos(a) * r; S.tz = S.home[2] + Math.sin(a) * r; S.ty = S.home[1] + (Math.random() - 0.5) * 4;
      } else if (dl > 0.01) {
        const v = (S.flee > 0 ? 9 : 2.2) * dt / dl;
        S.x += dx * Math.min(1, v); S.y += dy * Math.min(1, v); S.z += dz * Math.min(1, v);
        S.dir = Math.atan2(dx, -dz);
      }
      const floor = W.height(S.x, S.z) + (f.floor || 3);
      if (S.y < floor) S.y = floor;
      if (S.y > -2) S.y = -2;
    }
  }

  // ---------- poissons-lanternes : dérivent dans le noir, leur lampe pend devant une gueule immense ----------
  // Ils ne poursuivent personne… mais si l'on s'approche de la lampe, ils mordent.
  function makeLanterns() {
    // toujours dans les eaux sombres : on ne voit que la lampe
    const C = W.BIOMES.cristal, F = W.BIOMES.fosse;
    const spots = [[CAN, -300, 80], [CAN, -280, 220], [CAN, -320, 180], [C, -330, 60], [C, -300, 110], [F, -480, 130],
      [F, -420, 90], [F, -560, 160], [F, -700, 60], [F, -380, 220], [CAN, -260, 140], [C, -340, 120]];
    return spots.map(([b, y, r], i) => {
      const a = i * 2.3;
      let x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r;
      // on cherche un endroit assez profond (vallée, fosse) pour qu'il flotte dans le noir
      for (let k = 0; k < 60 && (W.height(x, z) > y - 45 || Math.hypot(x, z) > W.SAFE - 80); k++) { const aa = a + k * 0.7, rr = r * (0.5 + (k % 5) * 0.25); x = b.x + Math.cos(aa) * rr; z = b.z + Math.sin(aa) * rr; }
      const yy = Math.max(W.height(x, z) + 35, y);
      return { home: [x, yy, z], x, y: yy, z, heading: a, t: i * 5, snap: 0, cool: 0, wobble: i };
    });
  }
  W.lanternLure = (Ln) => {
    const f = [Math.sin(Ln.heading), 0, -Math.cos(Ln.heading)];
    const sway = Math.sin(Ln.t * 0.9) * 0.8;
    return [Ln.x + f[0] * 11 + Math.cos(Ln.heading) * sway, Ln.y - 2.5 + Math.sin(Ln.t * 1.3) * 0.5, Ln.z + f[2] * 11 + Math.sin(Ln.heading) * sway];
  };
  function updateLanterns(g, dt) {
    const s = g.sub;
    let nearest = Infinity;
    for (const Ln of g.lanterns) {
      Ln.t += dt;
      Ln.snap = Math.max(0, Ln.snap - dt);
      Ln.cool = Math.max(0, Ln.cool - dt);
      // dérive lente autour de son coin
      const hx = Ln.home[0] + Math.cos(Ln.t * 0.03 + Ln.wobble) * 30 - Ln.x, hz = Ln.home[2] + Math.sin(Ln.t * 0.03 + Ln.wobble) * 30 - Ln.z;
      const want = Math.atan2(hx, -hz);
      let dh = want - Ln.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
      Ln.heading += Math.max(-0.15 * dt, Math.min(0.15 * dt, dh));
      Ln.x += Math.sin(Ln.heading) * 1.3 * dt; Ln.z -= Math.cos(Ln.heading) * 1.3 * dt;
      Ln.y = Ln.home[1] + Math.sin(Ln.t * 0.2) * 3;
      const lure = W.lanternLure(Ln);
      const dl = Math.hypot(s.x - lure[0], s.y - lure[1], s.z - lure[2]);
      const dm = Math.hypot(s.x - (Ln.x + Math.sin(Ln.heading) * 6), s.y - Ln.y, s.z - (Ln.z - Math.cos(Ln.heading) * 6));
      nearest = Math.min(nearest, dl);
      if ((dl < 5.5 || dm < 6) && Ln.cool <= 0 && !g.dead) {
        Ln.snap = 1.2; Ln.cool = 6;
        damage(g, 80, 'lanterne');
        g.events.push({ type: 'snap' });
        // il recrache le sous-marin
        const k = 14 / (dm || 1);
        s.vel[0] += (s.x - Ln.x) * k; s.vel[1] += 4; s.vel[2] += (s.z - Ln.z) * k;
      }
    }
    g.lanternDist = nearest;
  }

  // ---------- la pieuvre géante des canyons : inoffensive, mais les léviathans la craignent ----------
  function makeOctopus() {
    const x = CAN.x - 60, z = CAN.z + 90, y = W.height(x, z) + 18;
    return { x, y, z, heading: 0, t: 0, tx: x, ty: y, tz: z, jet: 0, inkCool: 0, next: 0, vel: [0, 0, 0] };
  }
  function updateOctopus(g, dt) {
    const O = g.octopus, s = g.sub;
    O.t += dt; O.next -= dt; O.jet = Math.max(0, O.jet - dt); O.inkCool = Math.max(0, O.inkCool - dt);
    const d = Math.hypot(s.x - O.x, s.y - O.y, s.z - O.z);
    if (d < 15 && O.inkCool <= 0 && !g.dead) {
      // trop près : nuage d'encre et propulsion à l'opposé
      O.jet = 2.5; O.inkCool = 12;
      for (let i = 0; i < 26; i++) g.ink.push({ x: O.x + (Math.random() - 0.5) * 6, y: O.y + (Math.random() - 0.5) * 6, z: O.z + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.3) * 2, vz: (Math.random() - 0.5) * 3, life: 6 + Math.random() * 3, s: 1.5 + Math.random() * 2 });
      g.events.push({ type: 'ink' });
      const k = 60 / (d || 1);
      O.tx = O.x + (O.x - s.x) * k; O.tz = O.z + (O.z - s.z) * k; O.ty = W.height(O.tx, O.tz) + 20;
      O.next = 25;
    }
    if (O.next <= 0) {
      // il choisit un nouveau coin des canyons où se poser
      const a = Math.random() * Math.PI * 2, r = Math.random() * 260;
      O.tx = CAN.x + Math.cos(a) * r; O.tz = CAN.z + Math.sin(a) * r; O.ty = W.height(O.tx, O.tz) + 14;
      O.next = 30 + Math.random() * 30;
    }
    const dx = O.tx - O.x, dy = O.ty - O.y, dz = O.tz - O.z, dl = Math.hypot(dx, dy, dz);
    if (dl > 1) {
      const sp = O.jet > 0 ? 20 : 3.2 + Math.max(0, Math.sin(O.t * 1.4)) * 3; // il avance par à-coups
      O.x += (dx / dl) * sp * dt; O.y += (dy / dl) * sp * dt; O.z += (dz / dl) * sp * dt;
      let dh = Math.atan2(dx, -dz) - O.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
      O.heading += Math.max(-0.5 * dt, Math.min(0.5 * dt, dh));
    }
    const floor = W.height(O.x, O.z) + 8;
    if (O.y < floor) O.y = floor;
    // son corps repousse le sous-marin (sans dégâts)
    if (d < 9) { const k = (9 - d) / (d || 1); s.x += (s.x - O.x) * k; s.y += (s.y - O.y) * k; s.z += (s.z - O.z) * k; }
    for (const p of g.ink) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.97; p.vy *= 0.97; p.vz *= 0.97; p.s += dt * 1.2; }
    g.ink = g.ink.filter((p) => p.life > 0);
    g.octoDist = d;
  }

  // ---------- baudroies : immobiles dans le noir, leurre lumineux, bondissent si on s'approche ----------
  function updateAnglers(g, dt) {
    const s = g.sub;
    let nearest = Infinity;
    for (const A of g.anglers) {
      A.t += dt;
      A.cool = Math.max(0, A.cool - dt);
      const d = Math.hypot(s.x - A.x, s.y - A.y, s.z - A.z);
      nearest = Math.min(nearest, d);
      if (A.state === 'wait') {
        A.face += (Math.atan2(s.x - A.x, -(s.z - A.z)) - A.face) * Math.min(1, dt * 0.5);
        if (d < 21 && A.cool <= 0) { A.state = 'lunge'; A.lt = 0; g.events.push({ type: 'roar' }); }
      } else if (A.state === 'lunge') {
        A.lt += dt;
        const k = 22 * dt / (d || 1);
        A.x += (s.x - A.x) * k; A.y += (s.y - A.y) * k; A.z += (s.z - A.z) * k;
        A.face = Math.atan2(s.x - A.x, -(s.z - A.z));
        if (d < 5) { damage(g, 40, 'baudroie'); g.events.push({ type: 'bite' }); A.state = 'back'; A.cool = 8; }
        else if (A.lt > 1.6) { A.state = 'back'; A.cool = 4; }
      } else {
        const hx = A.home[0] - A.x, hy = A.home[1] - A.y, hz = A.home[2] - A.z, hd = Math.hypot(hx, hy, hz);
        if (hd < 0.5) A.state = 'wait';
        else { const k = Math.min(1, 5 * dt / hd); A.x += hx * k; A.y += hy * k; A.z += hz * k; }
      }
    }
    g.anglerDist = nearest;
  }
})(window.W);
