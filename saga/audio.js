'use strict';
/* =====================================================================
   SOM DA SAGA — tudo sintetizado na hora (Web Audio), sem arquivos.
   Trilhas originais em estilo chiptune. O "tema do sete" (mi ré dó ré mi…)
   aparece em quase todas as músicas, em versões diferentes.
   M liga/desliga o som.
   ===================================================================== */

const Snd = (() => {
  let ac = null, master, musicBus, sfxBus, delay, noiseBuf, muted = false;
  const pulse = {};

  function unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.8;
    master.connect(comp); comp.connect(ac.destination);
    musicBus = ac.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
    // eco suave: dá o ar de "sala grande" pras melodias
    delay = ac.createDelay(1); delay.delayTime.value = 0.33;
    const fb = ac.createGain(); fb.gain.value = 0.32;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    const wet = ac.createGain(); wet.gain.value = 0.35;
    delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet); wet.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const duty of [0.125, 0.25]) {               // ondas de pulso, o timbre clássico de videogame
      const n = 32, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      pulse[duty] = ac.createPeriodicWave(re, im);
    }
    setInterval(tick, 25);
  }
  addEventListener('keydown', e => { unlock(); if (e.key === 'm' || e.key === 'M') toggleMute(); }, true);
  addEventListener('pointerdown', unlock, true);

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ac.currentTime, 0.05);
  }

  /* ---------- vozes ---------- */
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const midi = s => { const m = /^([A-G][#b]?)(\d)$/.exec(s); return m ? NOTE[m[1]] + 12 * (+m[2] + 1) : null; };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function tone(out, { f, t, dur, type = 'square', vol = 0.1, a = 0.005, r = 0.08, f2 = null, vib = 0, echo = 0 }) {
    const o = ac.createOscillator(), g = ac.createGain();
    if (pulse[type]) o.setPeriodicWave(pulse[type]); else o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    if (vib) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * vib, t + Math.min(0.35, dur));
      l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + r + 0.05);
    }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol, t + Math.max(a, dur - 0.01)); g.gain.linearRampToValueAtTime(0, t + dur + r);
    o.connect(g); g.connect(out); if (echo) { const e = ac.createGain(); e.gain.value = echo; g.connect(e); e.connect(delay); }
    o.start(t); o.stop(t + dur + r + 0.05);
  }
  function noise(out, { t, dur, vol = 0.1, fType = 'highpass', freq = 5000, f2 = null, q = 0.7 }) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = fType; fl.frequency.setValueAtTime(freq, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  /* ---------- acordes ---------- */
  function chord(name) {                       // 'Am', 'F', 'G#', 'Cm', 'E7'...
    const m = /^([A-G][#b]?)(m?)(7?)$/.exec(name), root = NOTE[m[1]];
    const iv = m[2] ? [0, 3, 7] : [0, 4, 7]; if (m[3]) iv.push(10);
    return { root, iv };
  }
  const chordNotes = (c, oct) => c.iv.map(i => 12 * (oct + 1) + c.root + i);

  /* ---------- trilhas (8 colcheias por compasso, um acorde por compasso) ---------- */
  const L = s => s.replace(/\|/g, ' ').trim().split(/\s+/);
  const TRACKS = {
    /* tema do sete: lento, de caixinha de música */
    title: { bpm: 72, chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G'], arp: 'arp', arpOct: 4, bass: 'root', drums: null, leadType: 0.25, leadVol: 0.07,
      lead: L('E5 - - D5 C5 - D5 E5 | D5 - - - B4 - . . | C5 - - B4 A4 - B4 C5 | A4 - - - - - . . | E5 - G5 - E5 D5 C5 D5 | D5 - - G5 - - B4 . | C5 - A4 - C5 - F5 - | E5 - - - D5 - - -') },
    /* superfície: andando na chuva, saudade */
    surface: { bpm: 96, chords: ['F', 'C', 'Am', 'G', 'F', 'C', 'Dm', 'G'], arp: 'arp', arpOct: 4, bass: 'walk', drums: 'soft', leadType: 0.125, leadVol: 0.06,
      lead: L('A4 - C5 - F5 - E5 - | E5 - - - C5 - . . | C5 - E5 - A5 - G5 - | G5 - - - D5 - . . | A4 - C5 - F5 - E5 - | E5 - G5 - E5 - C5 - | D5 - - C5 A4 - - - | B4 - - - - - . .') },
    /* a queda: só ar e acordes descendo */
    fall: { bpm: 64, chords: ['Dm', 'Bb', 'F', 'C'], arp: 'down', arpOct: 5, bass: 'root', drums: null, leadType: 'triangle', leadVol: 0.07,
      lead: L('. . . . . . . . | . . . . . . . . | E5 - - D5 C5 - - - | D5 - - - - - . .') },
    /* caverna: o tema do sete em menor, teimoso */
    cave: { bpm: 104, chords: ['Am', 'F', 'C', 'E', 'Am', 'F', 'Dm', 'E'], arp: 'arp', arpOct: 4, bass: 'walk', drums: 'soft', leadType: 0.25, leadVol: 0.06,
      lead: L('. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | E5 - - D5 C5 - D5 E5 | F5 - - - C5 - . . | D5 - F5 - A5 - G#5 - | B5 - - - G#5 - . .') },
    /* o vazio: quase nada, um sino distante */
    void: { bpm: 58, chords: ['Am', 'Am', 'F', 'F', 'Dm', 'Dm', 'E', 'E'], arp: 'pad', arpOct: 3, bass: null, drums: null, leadType: 'sine', leadVol: 0.09,
      lead: L('A5 . . . . . . . | . . E5 . . . . . | C5 . . . . . . . | . . A4 . . . . . | D5 . . . . . F5 . | . . . . . . . . | E5 - - - - - - - | G#4 - - - - - - -') },
    /* ENTÃO VEM CÁ */
    boss: { bpm: 150, chords: ['Am', 'F', 'G', 'E', 'Am', 'F', 'G', 'E7'], arp: 'stab', arpOct: 4, bass: 'eighth', drums: 'drive', leadType: 0.25, leadVol: 0.065,
      lead: L('A5 - E5 - A5 - B5 C6 | A5 - - - F5 - - - | G5 - D5 - G5 - A5 B5 | G#5 - - - E5 - - - | E6 - - D6 C6 - D6 E6 | F6 - - - C6 - A5 - | B5 - - - D6 - B5 - | G#5 - - - - - . .') },
    /* dentro da calculadora */
    calc: { bpm: 168, chords: ['Cm', 'Ab', 'Bb', 'G', 'Cm', 'Ab', 'Fm', 'G7'], arp: 'arp', arpOct: 5, bass: 'eighth', drums: 'drive', leadType: 0.125, leadVol: 0.06,
      lead: L('Eb5 - D5 C5 D5 - Eb5 G5 | Ab5 - - - Eb5 - C5 - | D5 - F5 - Bb5 - Ab5 G5 | G5 - - - B4 - D5 - | Eb6 - D6 C6 D6 - Eb6 G6 | Ab6 - - - G6 - Eb6 - | F6 - Eb6 - D6 - C6 - | B5 - - - D6 - G5 -') },
    /* a conta fechou: o tema do sete inteiro, em paz */
    end: { bpm: 70, chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'], arp: 'arp', arpOct: 4, bass: 'root', drums: null, leadType: 'triangle', leadVol: 0.11,
      lead: L('E5 - - D5 C5 - D5 E5 | D5 - - - B4 - . . | B4 - - A4 G4 - A4 B4 | C5 - - - - - . . | A5 - G5 - E5 D5 C5 D5 | D5 - - G5 - - B4 . | C5 - - - - - - - | . . . . . . . .') },
    /* Tom caiu */
    over: { bpm: 70, once: true, chords: ['Am', 'F', 'Am'], arp: 'pad', arpOct: 4, bass: 'root', drums: null, leadType: 'triangle', leadVol: 0.09,
      lead: L('E5 - D5 - C5 - - - | A4 - - - - - - - | . . . . . . . .') },
  };

  let cur = null, curName = null, step = 0, nextT = 0, rate = 1;

  function play(name) {
    if (name === curName) return;
    curName = name;
    if (!ac) return;
    if (cur) { const g = cur.gain; g.gain.setTargetAtTime(0, ac.currentTime, 0.35); setTimeout(() => g.disconnect(), 2500); }
    cur = null;
    const tr = TRACKS[name]; if (!tr) return;
    const g = ac.createGain(); g.gain.value = 0; g.connect(musicBus); g.gain.setTargetAtTime(1, ac.currentTime + 0.1, 0.3);
    cur = { tr, gain: g, done: false }; step = 0; nextT = ac.currentTime + 0.15;
  }
  function setRate(r) { rate = r; }

  function tick() {
    if (!ac) return;
    if (curName && !cur && TRACKS[curName]) { const n = curName; curName = null; play(n); }
    if (!cur || cur.done) return;
    const tr = cur.tr, out = cur.gain;
    while (nextT < ac.currentTime + 0.15) {
      const spb = 60 / (tr.bpm * rate) / 2;              // segundos por colcheia
      const bar = Math.floor(step / 8), pos = step % 8, total = tr.chords.length * 8;
      if (tr.once && step >= total) { cur.done = true; return; }
      const c = chord(tr.chords[bar % tr.chords.length]), t = nextT;
      // acompanhamento
      const ns = chordNotes(c, tr.arpOct);
      if (tr.arp === 'arp') { const seq = [0, 1, 2, 1, 0, 1, 2, 1].map(i => ns[i] + (pos >= 4 && i === 0 ? 12 : 0)); tone(out, { f: hz(seq[pos]), t, dur: spb * 0.9, type: 'triangle', vol: 0.045, r: 0.15 }); }
      if (tr.arp === 'down') { const seq = [2, 1, 0, 2, 1, 0, 2, 1]; tone(out, { f: hz(ns[seq[pos]]), t, dur: spb * 1.5, type: 'sine', vol: 0.05, r: 0.4, echo: 0.6 }); }
      if (tr.arp === 'stab' && pos % 2 === 1) for (const n of ns) tone(out, { f: hz(n), t, dur: spb * 0.45, type: 0.25, vol: 0.022, r: 0.03 });
      if (tr.arp === 'pad' && pos === 0) for (const n of ns) tone(out, { f: hz(n), t, dur: spb * 7.5, type: 'sine', vol: 0.035, a: 0.6, r: 0.8, echo: 0.4 });
      // baixo
      const b = 12 * 3 + c.root;
      if (tr.bass === 'root' && pos === 0) tone(out, { f: hz(b), t, dur: spb * 7, type: 'triangle', vol: 0.14, a: 0.02, r: 0.2 });
      if (tr.bass === 'walk' && pos % 2 === 0) tone(out, { f: hz(b + [0, 7, 12, 7][pos / 2]), t, dur: spb * 1.7, type: 'triangle', vol: 0.13, r: 0.05 });
      if (tr.bass === 'eighth') tone(out, { f: hz(b + (pos % 2 ? 12 : 0)), t, dur: spb * 0.8, type: 'triangle', vol: 0.16, r: 0.02 });
      // bateria
      if (tr.drums === 'soft') {
        if (pos === 0 || pos === 5) tone(out, { f: 140, f2: 45, t, dur: 0.12, type: 'sine', vol: 0.25, r: 0.02 });
        if (pos % 2 === 1) noise(out, { t, dur: 0.04, vol: 0.025 });
      }
      if (tr.drums === 'drive') {
        if (pos === 0 || pos === 3 || pos === 4) tone(out, { f: 150, f2: 40, t, dur: 0.13, type: 'sine', vol: 0.32, r: 0.02 });
        if (pos === 2 || pos === 6) noise(out, { t, dur: 0.14, vol: 0.12, fType: 'bandpass', freq: 1800, q: 0.6 });
        noise(out, { t, dur: 0.03, vol: pos % 2 ? 0.03 : 0.018 });
      }
      // melodia
      const tok = tr.lead[step % tr.lead.length];
      if (tok !== '.' && tok !== '-') {
        let len = 1; while (tr.lead[(step + len) % tr.lead.length] === '-' && len < tr.lead.length) len++;
        tone(out, { f: hz(midi(tok)), t, dur: spb * len * 0.95, type: tr.leadType, vol: tr.leadVol, a: 0.01, r: 0.12, vib: len > 2 ? 0.006 : 0, echo: 0.5 });
      }
      step++; nextT += spb;
    }
  }

  /* ---------- efeitos ---------- */
  const voices = { giant: 70, head: 640, tom: 330, man: 180, portal: 120 };
  function fx(name, arg) {
    if (!ac || muted) return;
    const t = ac.currentTime, o = sfxBus;
    switch (name) {
      case 'blip': {      // a "voz" de quem fala: cada um tem seu tom
        const base = voices[arg] || 240 + ((String(arg).length * 47) % 260);
        tone(o, { f: base * (1 + Math.random() * 0.12), t, dur: 0.035, type: arg === 'giant' ? 'sawtooth' : 0.25, vol: arg === 'giant' ? 0.07 : 0.045, r: 0.02 }); break;
      }
      case 'move': tone(o, { f: 880, t, dur: 0.03, type: 0.125, vol: 0.05, r: 0.02 }); break;
      case 'select': tone(o, { f: 660, t, dur: 0.05, type: 0.25, vol: 0.06 }); tone(o, { f: 990, t: t + 0.05, dur: 0.07, type: 0.25, vol: 0.06 }); break;
      case 'jump': tone(o, { f: 260, f2: 620, t, dur: 0.11, type: 0.25, vol: 0.05, r: 0.03 }); break;
      case 'dash': noise(o, { t, dur: 0.2, vol: 0.12, fType: 'bandpass', freq: 600, f2: 4000, q: 1.2 }); break;
      case 'magic': [1047, 1319, 1568].forEach((f, i) => tone(o, { f, t: t + i * 0.025, dur: 0.05, type: 0.125, vol: 0.035, r: 0.05, echo: 0.3 })); break;
      case 'knife': noise(o, { t, dur: 0.12, vol: 0.09, fType: 'highpass', freq: 3000 }); tone(o, { f: 1800, f2: 1200, t, dur: 0.08, type: 'triangle', vol: 0.04 }); break;
      case 'throw': tone(o, { f: 200, f2: 120, t, dur: 0.1, type: 'triangle', vol: 0.12 }); noise(o, { t, dur: 0.1, vol: 0.05, fType: 'lowpass', freq: 900 }); break;
      case 'hit': noise(o, { t, dur: 0.1, vol: 0.12, fType: 'lowpass', freq: 2500 }); tone(o, { f: 300, f2: 90, t, dur: 0.09, type: 0.25, vol: 0.06 }); break;
      case 'batDie': tone(o, { f: 1400, f2: 300, t, dur: 0.22, type: 0.125, vol: 0.05 }); break;
      case 'hurt': tone(o, { f: 420, f2: 90, t, dur: 0.28, type: 'sawtooth', vol: 0.09 }); noise(o, { t, dur: 0.18, vol: 0.1, fType: 'lowpass', freq: 1500 }); break;
      case 'pickup': [523, 659, 784, 1047].forEach((f, i) => tone(o, { f, t: t + i * 0.06, dur: 0.07, type: 0.25, vol: 0.05, echo: 0.4 })); break;
      case 'heal': [392, 523, 659, 784, 1047].forEach((f, i) => tone(o, { f, t: t + i * 0.09, dur: 0.25, type: 'triangle', vol: 0.08, r: 0.3, echo: 0.6 })); break;
      case 'toast': tone(o, { f: 1568, t, dur: 0.05, type: 'sine', vol: 0.04, r: 0.4, echo: 0.5 }); break;
      case 'bossHit': noise(o, { t, dur: 0.18, vol: 0.18, fType: 'lowpass', freq: 1200, f2: 200 }); tone(o, { f: 120, f2: 50, t, dur: 0.16, type: 'sine', vol: 0.3 }); break;
      case 'slam': tone(o, { f: 90, f2: 30, t, dur: 0.5, type: 'sine', vol: 0.45 }); noise(o, { t, dur: 0.5, vol: 0.25, fType: 'lowpass', freq: 600, f2: 80 }); break;
      case 'wreck': noise(o, { t, dur: 0.8, vol: 0.28, fType: 'lowpass', freq: 3000, f2: 150 }); tone(o, { f: 70, f2: 30, t, dur: 0.6, type: 'sine', vol: 0.4 }); break;
      case 'digit': tone(o, { f: hz(72 + (+arg || 0)), t, dur: 0.07, type: 0.25, vol: 0.06, echo: 0.3 }); break;
      case 'eq': [523, 659, 784, 1047, 1319].forEach(f => tone(o, { f, t, dur: 0.4, type: 0.25, vol: 0.035, r: 0.4, echo: 0.6 })); noise(o, { t, dur: 0.3, vol: 0.1 }); break;
      case 'error': tone(o, { f: 160, t, dur: 0.18, type: 'sawtooth', vol: 0.07 }); break;
      case 'face': noise(o, { t, dur: 1.2, vol: 0.12, fType: 'bandpass', freq: 300, f2: 3000, q: 2 }); tone(o, { f: 55, t, dur: 1.4, type: 'sine', vol: 0.3, a: 0.4, r: 0.6 }); break;
      case 'grab': tone(o, { f: 200, f2: 40, t, dur: 1.4, type: 'sawtooth', vol: 0.12, a: 0.1 }); noise(o, { t, dur: 1.5, vol: 0.2, fType: 'lowpass', freq: 800, f2: 60 }); break;
      case 'whoosh': noise(o, { t, dur: 1.0, vol: 0.18, fType: 'bandpass', freq: 3000, f2: 200, q: 1 }); break;
      case 'shake': tone(o, { f: 60, f2: 40, t, dur: 0.3, type: 'sine', vol: 0.25 }); break;
      case 'start': [523, 784, 1047].forEach((f, i) => tone(o, { f, t: t + i * 0.08, dur: 0.3, type: 'triangle', vol: 0.08, r: 0.3, echo: 0.6 })); break;
    }
  }

  /* chuva / vento de fundo */
  let amb = null, ambName = null;
  function ambience(name) {
    if (!ac || name === ambName) return;
    ambName = name;
    if (amb) { const g = amb; g.gain.setTargetAtTime(0, ac.currentTime, 0.4); setTimeout(() => g.disconnect(), 2500); amb = null; }
    if (!name) return;
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true;
    if (name === 'rain') { fl.type = 'bandpass'; fl.frequency.value = 2200; fl.Q.value = 0.4; }
    else { fl.type = 'lowpass'; fl.frequency.value = 500; }
    g.gain.value = 0; g.gain.setTargetAtTime(name === 'rain' ? 0.06 : 0.12, ac.currentTime, 0.6);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(); amb = g;
  }

  return { unlock, play, setRate, fx, ambience, get on() { return !!ac; } };
})();
