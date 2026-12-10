/*
 * Boucle, contrôles, interface (HUD, atelier, menus).
 */
(function (W, SND) {
  'use strict';
  const $ = (s) => document.querySelector(s);
  let g = null;
  let screen = 'title'; // title | play | pause | station | over
  const keys = {};
  let mdx = 0, mdy = 0, locked = false, wantLock = false, unlockedAt = 0;
  const SENS = 0.0022;

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== id));
    $('#hud').classList.toggle('hidden', !g || id === 'title');
  }
  function lock() {
    wantLock = true;
    try { const r = $('#view').requestPointerLock && $('#view').requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* rien */ }
  }
  function unlock() { wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }

  function start() {
    SND.start();
    g = W.newGame(W.loadSave());
    W.resetCamera();
    screen = 'play';
    show(null);
    lock();
    W.say(g, g.save.deepest > 10 ? `Record de profondeur : ${Math.round(g.save.deepest)} m. Bonne plongée.` : 'Plonge, récolte les ressources lumineuses et remonte les déposer à la station.', 5);
  }
  function setPause(on) {
    if (!g) return;
    if (on && screen === 'play') { screen = 'pause'; show('pause'); SND.pause(true); unlock(); }
    else if (!on && screen === 'pause') { screen = 'play'; show(null); SND.pause(false); lock(); }
  }

  // ---------- atelier de la station ----------
  const RES_ORDER = ['corail', 'cristal', 'nodule', 'perle', 'fibre', 'spore', 'magma', 'fragment'];
  const chip = (k, n, ok) => `<span class="res ${ok === false ? 'missing' : ''}" style="--c:rgb(${W.RES[k].color.map((v) => Math.round(v * 255)).join(',')})">${n} ${W.RES[k].name}</span>`;
  function openStation() {
    if (!g || !g.atStation || screen !== 'play') return;
    screen = 'station';
    unlock();
    renderStation();
    show('station');
  }
  function closeStation() { if (screen !== 'station') return; screen = 'play'; show(null); lock(); }
  function renderStation() {
    $('#bank').innerHTML = RES_ORDER.map((k) => chip(k, g.save.bank[k] || 0)).join('');
    const box = $('#upgrades');
    box.innerHTML = '';
    for (const u of W.UPGRADES) {
      const lv = g.save.up[u.id];
      const cur = u.values[lv], next = u.values[lv + 1];
      const card = document.createElement('div');
      card.className = 'up-card';
      const cost = lv < 4 ? Object.entries(W.costOf(u.id, lv)).map(([k, n]) => chip(k, n, (g.save.bank[k] || 0) >= n)).join('') : '';
      const valTxt = (v) => (u.id === 'sonar' && v === 0 ? 'aucun' : `${v} ${u.unit}`);
      card.innerHTML = `
        <div class="up-head"><span class="icon">${u.icon}</span><div><b>${u.name}</b><small>${u.desc}</small></div></div>
        <div class="pips">${[1, 2, 3, 4].map((i) => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</div>
        <div class="val">${valTxt(cur)}${next != null ? ` → <b>${valTxt(next)}</b>` : ''}</div>
        <div class="cost">${cost}</div>`;
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = lv >= 4 ? 'Niveau maximum' : 'Améliorer';
      btn.disabled = !W.canBuy(g, u.id);
      btn.addEventListener('click', () => { if (W.buy(g, u.id)) { flushEvents(); renderStation(); } });
      card.append(btn);
      box.append(card);
    }
  }

  // ---------- HUD ----------
  function hud() {
    const s = W.me(g), diving = W.diving(g);
    const depth = Math.max(0, -s.y);
    $('#depth').textContent = `${Math.round(depth)} m`;
    const maxD = diving ? W.stat(g, 'scaph') : W.stat(g, 'coque');
    $('#maxDepth').textContent = diving ? `Scaphandre : ${maxD} m max` : `Coque : ${maxD} m max`;
    $('#hullLabel').textContent = diving ? 'Santé' : 'Coque';
    const over = g.pressure > 0;
    $('#depthBox').classList.toggle('danger', over);
    const pd = Math.hypot(s.x, s.z);
    $('#warn').textContent = pd > W.DEAD ? '⚠ ZONE MORTE — FAIS DEMI-TOUR !' : over ? '⚠ PRESSION CRITIQUE — REMONTE !' : s.o2 < 20 && depth > 2.5 ? '⚠ OXYGÈNE FAIBLE' : pd > W.DEAD - 80 ? 'Bord de la Zone morte…' : pd > W.SAFE + 30 ? 'Le Grand Vide' : '';
    const o2max = diving ? W.DIVER.o2(g.save.up.scaph) : W.stat(g, 'o2');
    $('#o2').style.width = `${(s.o2 / o2max) * 100}%`;
    $('#o2Text').textContent = `${Math.ceil(s.o2)} s`;
    $('#hull').style.width = `${s.hull}%`;
    $('#hullText').textContent = `${Math.ceil(s.hull)} %`;
    $('#cargo').innerHTML = RES_ORDER.filter((k) => g.cargo[k]).map((k) => chip(k, g.cargo[k])).join('') || '<span class="muted">Soute vide</span>';
    $('#lightsInd').textContent = diving ? (s.lights ? '🔦 Lampe frontale [F]' : '🌑 Lampe éteinte [F]') : s.lights ? '🔦 Projecteurs [F]' : '🌑 Projecteurs éteints [F]';
    $('#lightsInd').classList.toggle('off', !s.lights);
    const sonar = W.stat(g, 'sonar');
    $('#sonarInd').textContent = diving ? '🤿 Plongée hors du sous-marin' : sonar ? (s.sonarT > 0 ? `📡 Sonar ${Math.ceil(s.sonarT)} s` : '📡 Sonar prêt [R]') : '';
    $('#zone').textContent = g.zone ? g.zone.name : '';
    $('#zone').style.opacity = Math.min(1, g.zoneShow);
    $('#message').textContent = g.message ? g.message.text : '';
    $('#message').style.opacity = g.message ? Math.min(1, g.message.t) : 0;
    let prompt = '';
    if (screen === 'play' && !g.dead) {
      if (g.atStation) prompt = '[E] Atelier de la station';
      else if (diving) prompt = W.nearSub(g) ? '[E] Remonter à bord' : '';
      else if (depth > 1.5 && Math.hypot(...g.sub.vel) < 3) prompt = '[E] Sortir du sous-marin';
    }
    $('#prompt').textContent = prompt;
    $('#hurt').style.opacity = s.hurt > 0 ? s.hurt * 1.4 : s.hull < 25 ? 0.25 + Math.sin(g.t * 5) * 0.1 : 0;
    // jauge de profondeur sur le côté
    $('#gaugeSub').style.top = `${Math.min(100, (depth / 1250) * 100)}%`;
    $('#gaugeMax').style.top = `${Math.min(100, (maxD / 1250) * 100)}%`;
    drawMinimap();
  }

  // ---------- minicarte ----------
  let mapBase = null;
  function drawMinimap() {
    const cv = $('#minimap');
    const c = cv.getContext('2d');
    const S = cv.width;
    if (!mapBase) mapBase = W.mapImage(S);
    c.drawImage(mapBase, 0, 0);
    const toMap = (x, z) => [((x + W.EDGE) / (2 * W.EDGE)) * S, ((z + W.EDGE) / (2 * W.EDGE)) * S];
    // frontière de la zone morte
    c.strokeStyle = 'rgba(120,170,220,0.45)'; c.lineWidth = 1; c.setLineDash([2, 3]);
    c.beginPath(); c.arc(S / 2, S / 2, (W.SAFE / (2 * W.EDGE)) * S, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(255,70,60,0.8)'; c.lineWidth = 1.5; c.setLineDash([4, 3]);
    c.beginPath(); c.arc(S / 2, S / 2, (W.DEAD / (2 * W.EDGE)) * S, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    // station
    const [sx, sz] = toMap(0, 0);
    c.fillStyle = '#ffd34d'; c.fillRect(sx - 3, sz - 3, 6, 6);
    // le Cœur, une fois la fosse découverte
    if (g.save.deepest > 600) { const [hx, hz] = toMap(W.heart.x, W.heart.z); c.fillStyle = '#bff4ff'; c.beginPath(); c.arc(hx, hz, 3, 0, Math.PI * 2); c.fill(); }
    // échos du sonar
    if (g.ping) {
      c.fillStyle = '#ff4b3e';
      for (const t of [...g.leviathans, ...g.lanterns, ...g.anglers, ...g.sharks, ...g.serpents, ...g.giants, g.titan]) if (!(t.eaten > 0) && Math.hypot(t.x - g.ping.x, t.z - g.ping.z) < g.ping.range * 1.6) { const [tx, tz] = toMap(t.x, t.z); c.fillRect(tx - 2, tz - 2, 4, 4); }
    }
    // le sous-marin garé
    if (W.diving(g)) { const [qx, qz] = toMap(g.sub.x, g.sub.z); c.fillStyle = '#ffb84d'; c.beginPath(); c.arc(qx, qz, 3, 0, Math.PI * 2); c.fill(); }
    // l'épave, une fois aperçue
    if (W.wreck && g.save.deepest > 40) { const [wx, wz] = toMap(W.wreck.x, W.wreck.z); c.strokeStyle = '#d9c48a'; c.lineWidth = 1.5; c.strokeRect(wx - 3, wz - 3, 6, 6); }
    // sous-marin ou plongeur (flèche orientée)
    const s = W.me(g), [px, pz] = toMap(s.x, s.z);
    c.save(); c.translate(px, pz); c.rotate(s.yaw);
    c.fillStyle = '#5ee7ff'; c.beginPath(); c.moveTo(0, -7); c.lineTo(5, 5); c.lineTo(0, 2); c.lineTo(-5, 5); c.closePath(); c.fill();
    c.restore();
  }

  function flushEvents() {
    for (const e of g.events) {
      SND.play(e.type);
      if (e.type === 'dead') setTimeout(() => showDead(e.cause), 900);
      if (e.type === 'win') setTimeout(showWin, 1500);
    }
    g.events.length = 0;
  }
  function showDead(cause) {
    screen = 'over';
    unlock();
    const diverWhy = { pression: 'La pression a écrasé ton scaphandre.', o2: 'Ton plongeur a manqué d’oxygène.', choc: 'Ton plongeur s’est blessé contre la roche.' };
    const why = (g.deadDiver && diverWhy[cause]) || { pression: 'La pression a broyé la coque.', requin: 'Un requin des kelps t’a attrapé.', serpent: 'Un serpent de lave a jailli de sa cheminée.', o2: 'Tu as manqué d’oxygène.', leviathan: 'Le léviathan des canyons t’a eu.', baudroie: 'Une baudroie géante t’a happé.', lanterne: 'Tu t’es approché de la lampe d’un poisson-lanterne. Sa gueule t’attendait juste derrière.', choc: 'La coque s’est brisée contre la roche.', colosse: 'Un Colosse de la Zone morte t’a broyé.', titan: 'Tu t’es approché de la gueule du Titan. Il t’a avalé sans même s’en rendre compte.' }[cause] || 'La coque a cédé.';
    $('#deadWhy').textContent = `${why} Ta cargaison est perdue, mais tes améliorations sont gardées.`;
    $('#deadTitle').textContent = g.deadDiver ? 'Plongeur perdu' : 'Naufrage';
    show('dead');
  }
  function showWin() {
    screen = 'over';
    unlock();
    const t = g.save.time;
    $('#winStats').innerHTML = `<li>Temps total : ${Math.floor(t / 60)} min ${String(Math.floor(t % 60)).padStart(2, '0')} s</li><li>Naufrages : ${g.save.deaths}</li>`;
    show('win');
  }

  // ---------- boucle ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (g) {
      if (screen === 'play') {
        const turn = ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * 1.8 * dt;
        const tilt = ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * 1.2 * dt;
        W.update(g, dt, {
          forward: keys.KeyW, back: keys.KeyS, left: keys.KeyA, right: keys.KeyD,
          up: keys.Space, down: keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft || keys.KeyC,
          sonar: keys.KeyR,
          dyaw: mdx * SENS + turn, dpitch: -mdy * SENS + tilt,
        });
        mdx = mdy = 0;
        flushEvents();
        const me = W.me(g);
        const danger = g.pressure > 0 || (me.o2 < 20 && !g.atStation) || me.hull < 25;
        SND.update(dt, -me.y, Math.hypot(...me.vel), danger && !g.dead);
      }
      W.render(g, screen === 'play' ? dt : 0);
      hud();
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', () => {
    try {
      W.initRender($('#view'));
    } catch (e) {
      $('#title .box').innerHTML = `<h1>ABYSSE</h1><p>${e.message}</p><p>Essaie avec un navigateur récent.</p>`;
      return;
    }
    const sv = W.loadSave();
    if (sv.deepest > 5) $('#startBtn').textContent = 'Reprendre la plongée';
    $('#titleRecord').textContent = sv.deepest > 5 ? `Record : ${Math.round(sv.deepest)} m${sv.won ? ' · Fond atteint ✦' : ''}${sv.titanSeen ? ' · Titan aperçu ☠' : ''}` : '';
    show('title');
    $('#startBtn').addEventListener('click', start);
    $('#resumeBtn').addEventListener('click', () => setPause(false));
    $('#quitBtn').addEventListener('click', () => { if (g) W.store(g); g = null; screen = 'title'; SND.pause(true); show('title'); });
    $('#resetBtn').addEventListener('click', () => {
      if (!confirm('Effacer toute la progression (améliorations, ressources, record) ?')) return;
      W.resetSave(); g = W.newGame(W.loadSave()); W.resetCamera(); setPause(false);
    });
    $('#stationClose').addEventListener('click', closeStation);
    $('#retryBtn').addEventListener('click', () => { W.respawn(g); W.resetCamera(); screen = 'play'; show(null); lock(); });
    $('#continueBtn').addEventListener('click', () => { screen = 'play'; show(null); lock(); });
    $('#view').addEventListener('click', () => { if (screen === 'play' && !locked) lock(); });

    document.addEventListener('pointerlockchange', () => {
      locked = !!document.pointerLockElement;
      if (!locked && wantLock && screen === 'play') { unlockedAt = performance.now(); setPause(true); }
    });
    document.addEventListener('mousemove', (e) => { if (locked) { mdx += e.movementX; mdy += e.movementY; } });
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyF' && screen === 'play' && g && !g.dead) { const me = W.me(g); me.lights = !me.lights; SND.play('lights'); }
      if (e.code === 'KeyE') {
        if (screen === 'station') closeStation();
        else if (g && screen === 'play' && g.atStation) openStation();
        else if (g && screen === 'play') { W.toggleDive(g); flushEvents(); W.resetCamera(); }
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (performance.now() - unlockedAt < 400) return;
        if (screen === 'station') closeStation();
        else if (screen === 'pause') setPause(false);
        else if (screen === 'play') setPause(true);
      }
      if (e.code === 'Enter' && screen === 'title') start();
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('blur', () => { Object.keys(keys).forEach((k) => { keys[k] = false; }); });
    window.addEventListener('beforeunload', () => { if (g) W.store(g); });

    requestAnimationFrame(frame);
  });

  W.debug = () => g;
})(window.W, window.SND);
