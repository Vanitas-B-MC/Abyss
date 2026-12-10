/*
 * Sons générés (Web Audio API) : grondement des profondeurs, sonar, récolte, créatures, coque qui craque…
 */
window.SND = window.SND || {};
(function (S) {
  'use strict';
  let ctx = null, master = null, noiseBuf = null, drone = [], water = null, alarmT = 0;

  function env(g, t, a, peak, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
  }
  function tone(freq, { type = 'sine', peak = 0.2, a = 0.01, rel = 0.4, slide = 0, delay = 0 } = {}) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + a + rel);
    const g = ctx.createGain();
    env(g, t, a, peak, rel);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + a + rel + 0.05);
  }
  function noise({ freq = 600, type = 'lowpass', q = 1, peak = 0.2, a = 0.01, rel = 0.3, rate = 1 }) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t, a, peak, rel);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random()); src.stop(t + a + rel + 0.05);
  }

  S.start = () => {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // nappe grave qui descend avec la profondeur
    for (const [f, v] of [[48, 0.05], [48.4, 0.04], [72, 0.012]]) {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = v;
      o.connect(g).connect(master); o.start();
      drone.push(o);
    }
    // bruit de l'eau
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
    water = ctx.createGain(); water.gain.value = 0.05;
    src.connect(f).connect(water).connect(master); src.start();
    water.filter = f;
  };
  S.pause = (on) => { if (ctx) (on ? ctx.suspend() : ctx.resume()); };

  S.update = (dt, depth, speed, danger) => {
    if (!ctx) return;
    const k = Math.min(1, depth / 1500);
    drone[0].frequency.setTargetAtTime(48 - k * 18, ctx.currentTime, 0.5);
    drone[1].frequency.setTargetAtTime(48.4 - k * 18, ctx.currentTime, 0.5);
    water.gain.setTargetAtTime(0.03 + Math.min(0.12, speed * 0.008), ctx.currentTime, 0.2);
    water.filter.frequency.setTargetAtTime(200 + speed * 30, ctx.currentTime, 0.2);
    if (danger) {
      alarmT -= dt;
      if (alarmT <= 0) { alarmT = 1.1; tone(880, { type: 'square', peak: 0.04, rel: 0.12 }); tone(660, { type: 'square', peak: 0.04, rel: 0.12, delay: 0.16 }); }
    }
  };

  S.play = (type) => {
    if (!ctx) return;
    switch (type) {
      case 'sonar': tone(1250, { peak: 0.18, a: 0.005, rel: 1.4 }); tone(1250, { peak: 0.06, a: 0.005, rel: 1.2, delay: 0.7 }); tone(1250, { peak: 0.025, a: 0.005, rel: 1, delay: 1.4 }); break;
      case 'collect': tone(880, { peak: 0.1, rel: 0.25 }); tone(1320, { peak: 0.08, rel: 0.35, delay: 0.07 }); noise({ freq: 1500, type: 'bandpass', peak: 0.06, rel: 0.2 }); break;
      case 'deposit': [523, 659, 784].forEach((f, i) => tone(f, { peak: 0.08, rel: 0.4, delay: i * 0.1 })); break;
      case 'upgrade': [392, 523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', peak: 0.1, rel: 0.5, delay: i * 0.08 })); break;
      case 'roar': tone(65, { type: 'sawtooth', peak: 0.35, a: 0.3, rel: 2.2, slide: 0.55 }); tone(98, { type: 'sawtooth', peak: 0.15, a: 0.4, rel: 2, slide: 0.6 }); noise({ freq: 250, peak: 0.2, a: 0.3, rel: 2 }); break;
      case 'giant': tone(38, { type: 'sawtooth', peak: 0.55, a: 0.6, rel: 4, slide: 0.6 }); tone(57, { type: 'sawtooth', peak: 0.3, a: 0.8, rel: 3.5, slide: 0.7 }); tone(29, { type: 'sine', peak: 0.6, a: 0.5, rel: 4.5 }); noise({ freq: 160, peak: 0.35, a: 0.6, rel: 4 }); break;
      case 'titanWake': tone(24, { type: 'sine', peak: 0.7, a: 2, rel: 6, slide: 1.3 }); tone(36, { type: 'sawtooth', peak: 0.15, a: 2.5, rel: 5, slide: 1.2 }); break;
      case 'snap': tone(90, { type: 'square', peak: 0.35, a: 0.005, rel: 0.25, slide: 0.4 }); noise({ freq: 900, peak: 0.5, a: 0.005, rel: 0.3 }); tone(55, { type: 'sawtooth', peak: 0.3, a: 0.02, rel: 0.8, slide: 0.6 }); break;
      case 'ink': noise({ freq: 400, peak: 0.35, a: 0.05, rel: 1.2 }); tone(140, { peak: 0.15, a: 0.02, rel: 0.6, slide: 0.5 }); break;
      case 'levFlee': tone(180, { type: 'sawtooth', peak: 0.25, a: 0.1, rel: 1.5, slide: 1.8 }); tone(120, { peak: 0.2, a: 0.1, rel: 1.2, slide: 1.6 }); break;
      case 'hatch': noise({ freq: 600, peak: 0.25, a: 0.01, rel: 0.5 }); tone(220, { type: 'square', peak: 0.12, a: 0.01, rel: 0.15 }); tone(160, { type: 'square', peak: 0.1, a: 0.12, rel: 0.2 }); break;
      case 'whale': tone(110, { peak: 0.22, a: 1.2, rel: 3, slide: 1.6 }); tone(165, { peak: 0.12, a: 1.5, rel: 2.5, slide: 0.7 }); tone(82, { peak: 0.15, a: 2, rel: 3 }); break;
      case 'shark': noise({ freq: 700, peak: 0.3, a: 0.02, rel: 0.4 }); tone(70, { type: 'sawtooth', peak: 0.3, a: 0.02, rel: 0.9, slide: 0.6 }); break;
      case 'hiss': noise({ freq: 2500, peak: 0.35, a: 0.05, rel: 0.8 }); tone(300, { type: 'sawtooth', peak: 0.1, a: 0.05, rel: 0.6, slide: 0.5 }); break;
      case 'crate': tone(330, { peak: 0.2, a: 0.01, rel: 0.3 }); tone(495, { peak: 0.18, a: 0.08, rel: 0.4 }); tone(660, { peak: 0.15, a: 0.16, rel: 0.6 }); break;
      case 'titanEat': tone(28, { type: 'sawtooth', peak: 0.7, a: 0.05, rel: 3, slide: 0.4 }); tone(55, { type: 'square', peak: 0.25, a: 0.02, rel: 1.5, slide: 0.3 }); noise({ freq: 300, peak: 0.6, a: 0.02, rel: 2 }); noise({ freq: 90, peak: 0.5, a: 0.3, rel: 4 }); break;
      case 'titan': tone(30, { type: 'sawtooth', peak: 0.6, a: 0.4, rel: 6, slide: 0.5 }); tone(45, { type: 'sawtooth', peak: 0.4, a: 0.5, rel: 5.5, slide: 0.55 }); tone(61, { type: 'square', peak: 0.12, a: 0.6, rel: 5, slide: 0.5 }); tone(22, { peak: 0.8, a: 0.3, rel: 6.5 }); noise({ freq: 120, peak: 0.45, a: 0.5, rel: 6 }); break;
      case 'giantFar': tone(33, { type: 'sine', peak: 0.35, a: 1.2, rel: 3.5, slide: 0.8 }); tone(44, { type: 'sawtooth', peak: 0.08, a: 1.2, rel: 3, slide: 0.75 }); break;
      case 'giantBite': tone(45, { type: 'square', peak: 0.55, rel: 0.8, slide: 0.4 }); noise({ freq: 900, peak: 0.5, rel: 0.8 }); break;
      case 'bite': tone(70, { type: 'square', peak: 0.4, rel: 0.4, slide: 0.4 }); noise({ freq: 1800, peak: 0.35, rel: 0.4 }); break;
      case 'bump': tone(55, { peak: 0.35, rel: 0.3 }); noise({ freq: 400, peak: 0.2, rel: 0.25 }); break;
      case 'creak': { const f = 120 + Math.random() * 80; tone(f, { type: 'sawtooth', peak: 0.06, a: 0.2, rel: 0.9, slide: 0.8 }); break; }
      case 'lights': tone(2000, { type: 'square', peak: 0.03, rel: 0.04 }); break;
      case 'dead': tone(90, { type: 'sawtooth', peak: 0.35, a: 0.05, rel: 2.5, slide: 0.3 }); noise({ freq: 500, peak: 0.35, a: 0.05, rel: 2.2 }); break;
      case 'win': [262, 330, 392, 523, 659].forEach((f, i) => tone(f, { peak: 0.12, rel: 2, delay: i * 0.3 })); break;
      default:
    }
  };
})(window.SND);
