// Physical-Model Badminton Shuttlecock Acoustic Engine
export class BadmintonAudio {
  constructor() {
    this.ctx = null; this.muted = false; this.noiseBuf = null;
    this.master = null; this.dryBus = null; this.wetBus = null;
    this.reverbIn = null; this.hitBuffers = {};
    // 5-Track Lobby/Shop Random BGM Controller (auto-muted during matches)
    this.bgmEnabled = false;
    this.level = 1; // overall loudness, 0 to 1
    this.bgmVolume = 0.34;
    this.bgmAudio = null;
    this.bgmLastIdx = -1;
    this.bgmShouldPlay = false;
    this.bgmPendingUnlock = false;
    this.bgmTracks = (typeof window !== 'undefined' && Array.isArray(window.__INLINE_BGM_URLS__) && window.__INLINE_BGM_URLS__.length)
      ? window.__INLINE_BGM_URLS__.slice()
      : ['./audio/bgm_1.mp3', './audio/bgm_2.mp3', './audio/bgm_3.mp3', './audio/bgm_4.mp3', './audio/bgm_5.mp3'];
  }
  setLevel(level) {
    this.level = level;
    if (this.out) this.out.gain.value = level;
    if (this.bgmAudio) this.bgmAudio.volume = this.bgmVolume * level;
  }
  ensureBgmElement() {
    if (this.bgmAudio || typeof Audio === 'undefined') return this.bgmAudio;
    const el = new Audio();
    el.preload = 'none';
    el.loop = false;
    el.volume = this.bgmVolume * this.level;
    el.addEventListener('ended', () => {
      const hidden = (typeof document !== 'undefined' && document.hidden);
      if (this.bgmShouldPlay && this.bgmEnabled && !this.muted && !hidden) {
        this.playRandomBgm();
      }
    });
    el.addEventListener('error', () => {
      this.bgmPendingUnlock = true;
    });
    this.bgmAudio = el;
    return el;
  }
  pickNextBgmIndex() {
    const n = this.bgmTracks.length;
    if (n <= 1) return 0;
    let idx = Math.floor(Math.random() * n);
    if (idx === this.bgmLastIdx) idx = (idx + 1 + Math.floor(Math.random() * (n - 1))) % n;
    return idx;
  }
  playRandomBgm() {
    if (!this.bgmTracks.length) return;
    const el = this.ensureBgmElement();
    if (!el) return;
    const idx = this.pickNextBgmIndex();
    this.bgmLastIdx = idx;
    el.src = this.bgmTracks[idx];
    try { el.currentTime = 0; } catch (_) {}
    el.volume = this.bgmVolume * this.level;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { this.bgmPendingUnlock = false; }).catch(() => { this.bgmPendingUnlock = true; });
    }
  }
  syncBgm(shouldPlay) {
    const nextShould = Boolean(shouldPlay);
    const hidden = (typeof document !== 'undefined' && document.hidden);
    const allow = nextShould && this.bgmEnabled && !this.muted && !hidden;
    // Zero-overhead per-frame fast path
    if (nextShould === this.bgmShouldPlay) {
      if (!allow && (!this.bgmAudio || this.bgmAudio.paused)) return;
      if (allow && this.bgmAudio && !this.bgmAudio.paused && !this.bgmAudio.ended) return;
    }
    this.bgmShouldPlay = nextShould;
    if (!allow) {
      if (this.bgmAudio && !this.bgmAudio.paused) {
        try { this.bgmAudio.pause(); } catch (_) {}
      }
      return;
    }
    if (!this.bgmAudio || !this.bgmAudio.src) {
      if (!this.bgmPendingUnlock) this.playRandomBgm();
      return;
    }
    if (this.bgmAudio.ended) {
      if (!this.bgmPendingUnlock) this.playRandomBgm();
      return;
    }
    if (this.bgmAudio.paused && !this.bgmPendingUnlock) {
      this.bgmAudio.volume = this.bgmVolume * this.level;
      const p = this.bgmAudio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { this.bgmPendingUnlock = false; }).catch(() => { this.bgmPendingUnlock = true; });
      }
    }
  }
  setBgmEnabled(enabled) {
    this.bgmEnabled = Boolean(enabled);
    this.bgmPendingUnlock = false;
    this.syncBgm(this.bgmShouldPlay);
  }
  unlockBgm() {
    if (!this.bgmShouldPlay || !this.bgmEnabled || this.muted) return;
    if (this.bgmPendingUnlock || !this.bgmAudio || this.bgmAudio.paused) {
      this.bgmPendingUnlock = false;
      this.syncBgm(true);
    }
  }
  buildPhysicalHitBuffer(sr, opts) {
    const len = Math.floor(sr * opts.duration);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const d1 = Math.max(12, Math.round(sr / opts.fMain));
    const d2 = Math.max(12, Math.round(sr / opts.fCross));
    const ring1 = new Float32Array(d1), ring2 = new Float32Array(d2);
    const exciteLen = Math.floor(sr * opts.corkMs * 0.001);
    for (let i = 0; i < d1; i++) ring1[i] = (Math.random() * 2 - 1) * (i < exciteLen ? Math.sin((i / exciteLen) * Math.PI) : 0) * opts.stringDrive;
    for (let i = 0; i < d2; i++) ring2[i] = (Math.random() * 2 - 1) * (i < exciteLen ? Math.sin((i / exciteLen) * Math.PI) : 0) * opts.stringDrive * 0.85;

    let p1 = 0, p2 = 0, lpNoise = 0, prev1 = 0, prev2 = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const s1 = ring1[p1]; const n1 = 0.5 * (s1 + prev1) * opts.stringDecay; prev1 = s1; ring1[p1] = n1; p1 = (p1 + 1) % d1;
      const s2 = ring2[p2]; const n2 = 0.5 * (s2 + prev2) * (opts.stringDecay * 0.992); prev2 = s2; ring2[p2] = n2; p2 = (p2 + 1) % d2;
      // 1) Explosive ultra-fast cork-on-string WHIP-CRACK ('짝! / 빵!', 0.2ms attack -> 6ms crisp snap!)
      let corkCrack = 0;
      if (t < 0.012) {
        const attack = Math.min(1, t / 0.00022);
        const envFast = Math.exp(-t * 620) * attack;
        const envMid  = Math.exp(-t * 240) * attack;
        const rawN = Math.random() * 2 - 1;
        // High-passed crisp snap (eliminates muddy rumble, gives authentic dry badminton crack!)
        const hpSnap = rawN - lpNoise * 0.72;
        lpNoise = lpNoise * 0.45 + rawN * 0.55;
        corkCrack = (hpSnap * envFast * 1.15 + lpNoise * envMid * 0.45) * opts.corkSnap;
      }
      // 2) Ultra-short, tight cork compression pop (no musical 'beep' sine tail!)
      const corkPop = Math.sin(2 * Math.PI * opts.fFrame * t * (1 + 0.35 * Math.exp(-t * 320))) * Math.exp(-t * 210) * opts.frameGain;
      // 3) Tight Karplus-Strong orthogonal stringbed snap (short 25~45ms realistic decay, zero laser beep!)
      const stringMix = (s1 * 0.56 + s2 * 0.44) * Math.exp(-t * (opts.pingDecay || 68));
      out[i] = Math.tanh((stringMix + corkCrack + corkPop) * opts.saturation) * opts.gain;
    }
    return buf;
  }
  ensure() {
    if (this.muted) return null;
    if (this.ctx && this.ctx.state === 'running') return this.ctx;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -9; comp.knee.value = 10; comp.ratio.value = 5.5;
      comp.attack.value = 0.0015; comp.release.value = 0.11;
      this.out = this.ctx.createGain(); this.out.gain.value = this.level;
      comp.connect(this.out); this.out.connect(this.ctx.destination); this.master = comp;

      this.dryBus = this.ctx.createGain(); this.dryBus.gain.value = 0.94; this.dryBus.connect(this.master);
      const sr = this.ctx.sampleRate;
      const irLen = Math.floor(sr * 0.56);
      const irBuf = this.ctx.createBuffer(2, irLen, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = irBuf.getChannelData(ch);
        [0.009, 0.017, 0.029, 0.045, 0.066, 0.092].forEach((sec, idx) => {
          const pos = Math.floor((sec + ch * 0.0021) * sr);
          if (pos < irLen) d[pos] += (0.58 / (idx + 1)) * (idx % 2 === 0 ? 1 : -1);
        });
        let lp = 0;
        for (let i = 0; i < irLen; i++) {
          const w = (Math.random() * 2 - 1) * Math.exp(-(i / sr) * 6.8);
          lp = lp * 0.60 + w * 0.40; d[i] += lp * 0.34;
        }
      }
      const conv = this.ctx.createConvolver(); conv.buffer = irBuf;
      this.wetBus = this.ctx.createGain(); this.wetBus.gain.value = 0.30;
      conv.connect(this.wetBus); this.wetBus.connect(this.master); this.reverbIn = conv;

      this.noiseBuf = this.ctx.createBuffer(1, sr, sr);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

      // Authentic Indoor-Gym Badminton Acoustics: dry whip-crack smash ('짝!!/빵!!'), ringing clear ('통!'), tight drive ('탁!'), soft hairpin ('톡')
      this.hitBuffers = {
        jumpSmash: this.buildPhysicalHitBuffer(sr, { duration: 0.095, fMain: 1240, fCross: 1340, fFrame: 680, corkMs: 1.5, corkSnap: 2.95, stringDrive: 1.65, stringDecay: 0.915, pingDecay: 58, frameGain: 0.52, saturation: 2.15, gain: 1.00 }),
        smash:     this.buildPhysicalHitBuffer(sr, { duration: 0.090, fMain: 1200, fCross: 1295, fFrame: 640, corkMs: 1.7, corkSnap: 2.55, stringDrive: 1.48, stringDecay: 0.912, pingDecay: 62, frameGain: 0.46, saturation: 1.90, gain: 0.96 }),
        drive:     this.buildPhysicalHitBuffer(sr, { duration: 0.065, fMain: 1180, fCross: 1265, fFrame: 580, corkMs: 1.5, corkSnap: 1.95, stringDrive: 1.25, stringDecay: 0.895, pingDecay: 78, frameGain: 0.34, saturation: 1.60, gain: 0.88 }),
        clear:     this.buildPhysicalHitBuffer(sr, { duration: 0.105, fMain: 1120, fCross: 1200, fFrame: 520, corkMs: 2.0, corkSnap: 1.65, stringDrive: 1.32, stringDecay: 0.932, pingDecay: 46, frameGain: 0.42, saturation: 1.48, gain: 0.88 }),
        under:     this.buildPhysicalHitBuffer(sr, { duration: 0.095, fMain: 1060, fCross: 1140, fFrame: 470, corkMs: 2.2, corkSnap: 1.35, stringDrive: 1.15, stringDecay: 0.922, pingDecay: 52, frameGain: 0.38, saturation: 1.32, gain: 0.82 }),
        drop:      this.buildPhysicalHitBuffer(sr, { duration: 0.060, fMain: 1110, fCross: 1185, fFrame: 440, corkMs: 1.8, corkSnap: 0.88, stringDrive: 0.80, stringDecay: 0.885, pingDecay: 86, frameGain: 0.22, saturation: 1.15, gain: 0.66 }),
        hairpin:   this.buildPhysicalHitBuffer(sr, { duration: 0.048, fMain: 1090, fCross: 1160, fFrame: 410, corkMs: 1.5, corkSnap: 0.62, stringDrive: 0.60, stringDecay: 0.870, pingDecay: 96, frameGain: 0.16, saturation: 1.05, gain: 0.54 }),
        serve:     this.buildPhysicalHitBuffer(sr, { duration: 0.068, fMain: 1100, fCross: 1175, fFrame: 460, corkMs: 1.7, corkSnap: 1.05, stringDrive: 0.92, stringDecay: 0.900, pingDecay: 72, frameGain: 0.26, saturation: 1.22, gain: 0.74 }),
        badHit:    this.buildPhysicalHitBuffer(sr, { duration: 0.070, fMain: 620,  fCross: 690,  fFrame: 310, corkMs: 3.5, corkSnap: 0.48, stringDrive: 0.48, stringDecay: 0.840, pingDecay: 95, frameGain: 0.48, saturation: 1.05, gain: 0.62 }),
      };
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  route(node, wetScale = 1.0) {
    node.connect(this.dryBus);
    if (this.reverbIn && wetScale > 0) {
      const s = this.ctx.createGain(); s.gain.value = wetScale; node.connect(s); s.connect(this.reverbIn);
    }
  }
  // Low body under a hard smash; power 0..1
  playSmashBoom(power) {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, t); osc.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.75 * power, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g); this.route(g, 0.6); osc.start(t); osc.stop(t + 0.26);
  }
  playShuttleHit(shotType, grade = 'good') {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const key = grade === 'bad' ? 'badHit' : (this.hitBuffers[shotType] ? shotType : 'clear');
    const src = ctx.createBufferSource(); src.buffer = this.hitBuffers[key];
    src.playbackRate.value = (0.975 + Math.random() * 0.05) * (grade === 'perfect' ? 1.055 : (grade === 'bad' ? 0.88 : 1.0));
    const g = ctx.createGain(); g.gain.value = grade === 'perfect' ? 1.18 : (grade === 'bad' ? 0.72 : 0.95);
    src.connect(g);
    this.route(g, (shotType === 'jumpSmash' || shotType === 'smash') ? 1.35 : (shotType === 'hairpin' ? 0.5 : 0.95));
    src.start(t);

    // Pro 28-lb High-Tension String Metallic "PPANG!" Harmonic Snap on Smashes / Drives / Perfect Hits
    if (grade !== 'bad' && (shotType === 'jumpSmash' || shotType === 'smash' || shotType === 'drive' || grade === 'perfect')) {
      const isHeavy = shotType === 'jumpSmash' || shotType === 'smash';
      const ping = ctx.createOscillator();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime(isHeavy ? 1580 : 1280, t);
      ping.frequency.exponentialRampToValueAtTime(isHeavy ? 460 : 520, t + 0.055);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.001, t);
      pg.gain.linearRampToValueAtTime(isHeavy ? 0.28 : 0.14, t + 0.004);
      pg.gain.exponentialRampToValueAtTime(0.0008, t + 0.068);
      ping.connect(pg);
      this.route(pg, isHeavy ? 1.1 : 0.65);
      ping.start(t);
      ping.stop(t + 0.072);
    }

    if (grade !== 'bad' && shotType !== 'hairpin') {
      const isP = shotType === 'jumpSmash' || shotType === 'smash' || shotType === 'drive';
      const wh = ctx.createBufferSource(); wh.buffer = this.noiseBuf;
      const wf = ctx.createBiquadFilter(); wf.type = 'bandpass';
      wf.frequency.setValueAtTime(isP ? 5800 : 4200, t + 0.005);
      wf.frequency.exponentialRampToValueAtTime(1400, t + (isP ? 0.11 : 0.07)); wf.Q.value = 1.6;
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.0008, t); wg.gain.linearRampToValueAtTime(isP ? 0.24 : 0.12, t + 0.011);
      wg.gain.exponentialRampToValueAtTime(0.0008, t + (isP ? 0.115 : 0.075));
      wh.connect(wf).connect(wg); this.route(wg, 0.45); wh.start(t); wh.stop(t + 0.12);
    }
    // Cut Drop & Hairpin realistic string-slice brush ('쉭-틱!' feather/string friction)
    if ((shotType === 'drop' || shotType === 'hairpin' || shotType === 'feint') && grade !== 'bad') {
      const sl = ctx.createBufferSource(); sl.buffer = this.noiseBuf;
      const sf = ctx.createBiquadFilter(); sf.type = 'highpass'; sf.frequency.value = 4600;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t);
      sg.gain.linearRampToValueAtTime(shotType === 'drop' ? 0.18 : 0.10, t + 0.006);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      sl.connect(sf).connect(sg); this.route(sg, 0.35); sl.start(t); sl.stop(t + 0.048);
    }
    if ((grade === 'perfect' || grade === 'great') && (shotType === 'jumpSmash' || shotType === 'smash')) {
      // Authentic Pro Sweet-Spot Whip-Crack ('짝!!') — crisp high-mid burst echoing in the gym hall (NO fake 808 bass kick!)
      const cr = ctx.createBufferSource(); cr.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.setValueAtTime(grade === 'perfect' ? 2650 : 2250, t);
      bp.Q.value = 1.4;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(grade === 'perfect' ? 0.62 : 0.42, t + 0.0012);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.026);
      cr.connect(bp).connect(cg);
      this.route(cg, 1.55); // Strong crisp gymnasium wall echo!
      cr.start(t); cr.stop(t + 0.032);
    }
  }
  playShoeSqueak(intensity = 0.8) {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const base = 2250 + Math.random() * 620;
    const dur = 0.088 + Math.random() * 0.035;
    // 1) Crisp rubber-on-maple friction chirp tuned for mobile speakers!
    const osc = ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + dur * 0.36);
    osc.frequency.exponentialRampToValueAtTime(base * 0.86, t + dur);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(base * 1.1, t); bp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22 * intensity, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    osc.connect(bp).connect(g); this.route(g, 0.65);
    osc.start(t); osc.stop(t + dur + 0.01);
    // 2) Rubber-sole grit friction layer
    if (this.noiseBuf) {
      const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
      const nbp = ctx.createBiquadFilter(); nbp.type = 'bandpass';
      nbp.frequency.setValueAtTime(base * 1.15, t); nbp.Q.value = 3.8;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, t);
      ng.gain.linearRampToValueAtTime(0.14 * intensity, t + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.0008, t + dur * 0.92);
      n.connect(nbp).connect(ng); this.route(ng, 0.55);
      n.start(t); n.stop(t + dur + 0.01);
    }
  }
  playFootstep() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(185 + Math.random() * 30, t);
    osc.frequency.exponentialRampToValueAtTime(92, t + 0.052);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.17, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
    osc.connect(g); this.route(g, 0.45); osc.start(t); osc.stop(t + 0.062);
  }
  playWhiff() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, t); bp.frequency.exponentialRampToValueAtTime(420, t + 0.11);
    bp.Q.value = 1.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    n.connect(bp).connect(g); this.route(g, 0.35); n.start(t); n.stop(t + 0.13);
  }
  playNet() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 540; bp.Q.value = 2.6;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(bp).connect(g); this.route(g, 0.5); n.start(t); n.stop(t + 0.1);
  }
  playScore(isP1) {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    (isP1 ? [587.3, 880] : [493.8, 369.9]).forEach((f, i) => {
      const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = f;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.14, t + i * 0.085); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.085 + 0.2);
      osc.connect(g); this.route(g, 0.7); osc.start(t + i * 0.085); osc.stop(t + i * 0.085 + 0.21);
    });
  }
  playCrowdCheer(intensity = 0.8) {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.85 + intensity * 0.45;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1020, t); bp.frequency.linearRampToValueAtTime(1650, t + dur * 0.36);
    bp.frequency.linearRampToValueAtTime(880, t + dur); bp.Q.value = 1.05;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24 * intensity, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp).connect(g); this.route(g, 0.95);
    src.start(t); src.stop(t + dur + 0.05);
    const claps = intensity >= 1.0 ? 8 : 5;
    for (let i = 0; i < claps; i++) {
      const ct = t + 0.05 + i * 0.085 + Math.random() * 0.025;
      const cs = ctx.createBufferSource(); cs.buffer = this.noiseBuf;
      const cbp = ctx.createBiquadFilter(); cbp.type = 'bandpass';
      cbp.frequency.value = 1550 + Math.random() * 850; cbp.Q.value = 1.9;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, ct);
      cg.gain.linearRampToValueAtTime(0.14 * intensity, ct + 0.007);
      cg.gain.exponentialRampToValueAtTime(0.0008, ct + 0.075);
      cs.connect(cbp).connect(cg); this.route(cg, 0.80);
      cs.start(ct); cs.stop(ct + 0.085);
    }
  }
  playRallyTensionSwell(rallyCount = 4) {
    const ctx = this.ensure(); if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime;
    const hype = Math.min(1.45, 0.72 + Math.max(0, rallyCount - 4) * 0.08);
    // Clear, warm dual-formant arena crowd "Ooooh!" swell audible on mobile speakers!
    [660, 1380].forEach((freq, idx) => {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq * 0.90, t);
      bp.frequency.linearRampToValueAtTime(freq * 1.16, t + 0.28);
      bp.frequency.linearRampToValueAtTime(freq * 0.94, t + 0.72);
      bp.Q.value = idx === 0 ? 2.0 : 1.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.18 : 0.13) * hype, t + 0.20);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      src.connect(bp).connect(g); this.route(g, 1.0);
      src.start(t); src.stop(t + 0.78);
    });
  }
  playShuttleFloorBounce() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(290, t); osc.frequency.exponentialRampToValueAtTime(115, t + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g); this.route(g, 0.4); osc.start(t); osc.stop(t + 0.06);
  }
  playCrowdGasp() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t); bp.frequency.linearRampToValueAtTime(980, t + 0.16);
    bp.frequency.linearRampToValueAtTime(520, t + 0.45); bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.13, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    src.connect(bp).connect(g); this.route(g, 0.8); src.start(t); src.stop(t + 0.5);
  }
  playEmotePop() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t); osc.frequency.exponentialRampToValueAtTime(980, t + 0.075);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g); this.route(g, 0.3); osc.start(t); osc.stop(t + 0.1);
  }
  playWin() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator(); osc.type = 'triangle'; osc.frequency.value = f;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t + i * 0.095); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.095 + 0.34);
      osc.connect(g); this.route(g, 0.9); osc.start(t + i * 0.095); osc.stop(t + i * 0.095 + 0.36);
    });
  }
  playMachineFeed() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t); osc.frequency.exponentialRampToValueAtTime(520, t + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(g); this.route(g, 0.35); osc.start(t); osc.stop(t + 0.09);
  }
  playChanceChime() {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    [880, 1318.5].forEach((f, i) => {
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t + i * 0.055);
      g.gain.linearRampToValueAtTime(0.075, t + i * 0.055 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.16);
      osc.connect(g); this.route(g, 0.45); osc.start(t + i * 0.055); osc.stop(t + i * 0.055 + 0.18);
    });
  }
  updateAmbience(phase, isTension, dt) {
    // Play 5-track random MP3 BGM ONLY outside matches (menu/lobby/shop/locker)
    this.syncBgm(phase === 'menu');
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (!isTension || phase !== 'rally') return;
    const t = this.ctx.currentTime;
    this._bgmAccum = (this._bgmAccum || 0) + dt;
    if (this._bgmAccum >= 0.42) {
      this._bgmAccum = 0;
      this._bgmStep = ((this._bgmStep || 0) + 1) % 16;
      if (this._bgmStep % 2 === 0) {
        // Subtle heartbeat tension pulse on DEUCE / SET POINT / MATCH POINT!
        const o = this.ctx.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.036, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
        o.connect(g); this.dryBus && g.connect(this.dryBus); o.start(t); o.stop(t + 0.12);
      }
    }
  }
  playChargeReady(isFeint = false) {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isFeint ? 880 : 740, t);
    osc.frequency.exponentialRampToValueAtTime(isFeint ? 1320 : 1180, t + 0.048);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
    osc.connect(g);
    this.route(g, 0.25);
    osc.start(t);
    osc.stop(t + 0.07);
  }
  playUiClick(kind = 'tap') {
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime;
    if (kind === 'back') {
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(520, t);
      o.frequency.exponentialRampToValueAtTime(280, t + 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
      o.connect(g); this.route(g, 0.12); o.start(t); o.stop(t + 0.07);
      return;
    }
    if (kind === 'confirm') {
      [660, 990].forEach((f, i) => {
        const st = t + i * 0.036;
        const o = ctx.createOscillator(); o.type = 'triangle';
        o.frequency.setValueAtTime(f, st);
        o.frequency.exponentialRampToValueAtTime(f * 1.12, st + 0.045);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.12, st + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, st + 0.065);
        o.connect(g); this.route(g, 0.18); o.start(st); o.stop(st + 0.072);
      });
      return;
    }
    // Crisp tactile arcade pop ('톡!')
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(780, t);
    o.frequency.exponentialRampToValueAtTime(460, t + 0.038);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.105, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.048);
    o.connect(g); this.route(g, 0.14); o.start(t); o.stop(t + 0.052);
  }
}
