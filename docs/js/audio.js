// Âm thanh tổng hợp bằng WebAudio: không cần file, nhẹ cho mobile.
(function () {
  'use strict';
  const SCD = window.SCD;

  const A = (SCD.audio = {
    ctx: null,
    master: null,
    musicGain: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    mood: 'calm',
  });

  A.unlock = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.55;
      A.master.connect(A.ctx.destination);
      A.musicGain = A.ctx.createGain();
      A.musicGain.gain.value = 0.16;
      A.musicGain.connect(A.master);
    } catch (e) {
      A.ctx = null;
    }
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (A.master) A.master.gain.value = m ? 0 : 0.55;
  };

  function tone(freq, dur, type, vol, slide, dest) {
    if (!A.ctx || A.muted) return;
    const t = A.ctx.currentTime;
    const o = A.ctx.createOscillator();
    const g = A.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || A.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, filterFreq) {
    if (!A.ctx || A.muted) return;
    const t = A.ctx.currentTime;
    const len = Math.floor(A.ctx.sampleRate * dur);
    const buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = A.ctx.createBufferSource();
    src.buffer = buf;
    const f = A.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq || 1800;
    const g = A.ctx.createGain();
    g.gain.value = vol || 0.3;
    src.connect(f);
    f.connect(g);
    g.connect(A.master);
    src.start(t);
  }

  const SFX = {
    jump: () => tone(520, 0.14, 'triangle', 0.18, 1.6),
    land: () => noise(0.06, 0.12, 900),
    cut: () => {
      noise(0.12, 0.35, 5000);
      tone(1400, 0.08, 'square', 0.06, 0.5);
    },
    yank: () => {
      tone(220, 0.22, 'sawtooth', 0.08, 2.4);
      tone(660, 0.18, 'triangle', 0.12, 1.5);
    },
    hurt: () => {
      tone(300, 0.25, 'square', 0.1, 0.4);
      noise(0.15, 0.2, 1200);
    },
    respawn: () => tone(440, 0.3, 'sine', 0.15, 1.5),
    paddle: () => noise(0.18, 0.25, 700),
    sync: () => {
      tone(784, 0.18, 'triangle', 0.14);
      setTimeout(() => tone(1046, 0.25, 'triangle', 0.14), 70);
    },
    star: () => tone(1320, 0.15, 'sine', 0.12, 1.3),
    slam: () => {
      tone(90, 0.5, 'sine', 0.4, 0.5);
      noise(0.35, 0.4, 500);
    },
    hit: () => {
      tone(180, 0.3, 'sawtooth', 0.15, 0.5);
      tone(880, 0.2, 'triangle', 0.15, 1.2);
    },
    tighten: () => {
      tone(392, 0.12, 'triangle', 0.15);
      setTimeout(() => tone(523, 0.12, 'triangle', 0.15), 60);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.15), 120);
    },
    plate: () => tone(660, 0.1, 'square', 0.07, 1.2),
    blip: () => tone(900, 0.03, 'square', 0.025),
    click: () => tone(700, 0.06, 'triangle', 0.1, 1.4),
    win: () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.14), i * 110));
    },
    pull: () => tone(330 + Math.random() * 60, 0.07, 'triangle', 0.08, 1.2),
    golden: () => tone(1175, 0.2, 'sine', 0.16, 1.5),
  };

  A.play = function (name) {
    if (SFX[name]) SFX[name]();
  };

  // Nhạc nền: arpeggio ngũ cung nhẹ nhàng, đổi tâm trạng theo cảnh.
  const MOODS = {
    calm: { bpm: 84, notes: [0, 4, 7, 11, 14, 11, 7, 4], root: 220, wave: 'sine' },
    play: { bpm: 112, notes: [0, 7, 12, 7, 3, 7, 10, 7], root: 196, wave: 'triangle' },
    boss: { bpm: 132, notes: [0, 3, 7, 3, 1, 3, 8, 3], root: 147, wave: 'triangle' },
    sad: { bpm: 70, notes: [0, 3, 7, 10, 12, 10, 7, 3], root: 196, wave: 'sine' },
  };

  A.music = function (mood) {
    A.mood = mood;
    if (A.musicTimer) clearInterval(A.musicTimer);
    A.musicTimer = null;
    if (!mood || !MOODS[mood]) return;
    const m = MOODS[mood];
    A.musicStep = 0;
    A.musicTimer = setInterval(
      () => {
        if (!A.ctx || A.muted || document.hidden) return;
        const n = m.notes[A.musicStep % m.notes.length];
        const f = m.root * Math.pow(2, n / 12);
        tone(f, (60 / m.bpm) * 1.6, m.wave, 0.22, null, A.musicGain);
        if (A.musicStep % 8 === 0) tone(m.root / 2, (60 / m.bpm) * 6, 'sine', 0.28, null, A.musicGain);
        A.musicStep++;
      },
      ((60 / m.bpm) * 1000) / 2,
    );
  };
})();
