"use strict";

/* Sound: a small sequencer with ten original themes, and synthesized sound effects. Nothing is loaded from a file. */

const audio = (() => {
    let ctx = null, master = null, musGain = null, sfxGain = null, bruitBuf = null;
    let musVol = 0.6, sfxVol = 0.8, nom = null, intensite = 0, timer = null, prochain = 0, pas = 0, pause = false;
    const dernier = {};

    const MODES = {
        min: [0, 2, 3, 5, 7, 8, 10], maj: [0, 2, 4, 5, 7, 9, 11], dor: [0, 2, 3, 5, 7, 9, 10],
        phr: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], mix: [0, 2, 4, 5, 7, 9, 10]
    };

    /* Each theme: tempo, root note, mode, bass/chord degrees by bar, lead rhythm, drum pattern, timbres, seed. */
    const THEMES = {
        titre:     { bpm: 78,  root: 57, mode: 'min',  prog: [0, 5, 3, 4],       ryth: 'x...x.x.x...x...', drums: 'k.......k.......', lead: 'sawtooth', seed: 11, mode2: 'doux' },
        camp:      { bpm: 92,  root: 55, mode: 'dor',  prog: [0, 3, 4, 3],       ryth: 'x.x...x.x.x...x.', drums: 'k...s...k..ks...', lead: 'triangle', seed: 23, mode2: 'doux' },
        rue:       { bpm: 118, root: 52, mode: 'min',  prog: [0, 0, 5, 4],       ryth: 'x.xx.x..x.xx.x..', drums: 'k.h.s.hhk.h.s.hh', lead: 'sawtooth', seed: 31 },
        entrepot:  { bpm: 108, root: 50, mode: 'phr',  prog: [0, 1, 0, 6],       ryth: 'x..x..x.x..x..x.', drums: 'k..hs..hk..hs.kh', lead: 'square',   seed: 47 },
        palais:    { bpm: 100, root: 54, mode: 'harm', prog: [0, 5, 3, 4],       ryth: 'x.x.xx..x.x.xx..', drums: 'k...s...k...s.k.', lead: 'sawtooth', seed: 59 },
        fort:      { bpm: 112, root: 53, mode: 'mix',  prog: [0, 6, 3, 4],       ryth: 'x.x.x.xxx.x.x.x.', drums: 'k.h.s.hhk.hks.h.', lead: 'sawtooth', seed: 71 },
        citadelle: { bpm: 124, root: 51, mode: 'harm', prog: [0, 5, 6, 4],       ryth: 'xx.xx.x.xx.xx.x.', drums: 'k.hks.hhk.hks.hh', lead: 'square',   seed: 83 },
        boss:      { bpm: 138, root: 48, mode: 'phr',  prog: [0, 1, 0, 4],       ryth: 'xx.xxx.xxx.xxx.x', drums: 'kkhsk.hskkhskhhs', lead: 'sawtooth', seed: 97, dur: true },
        victoire:  { bpm: 104, root: 55, mode: 'maj',  prog: [0, 3, 4, 0],       ryth: 'x.x.xxx.x.x.xxx.', drums: 'k...s...k...s.k.', lead: 'sawtooth', seed: 101, mode2: 'doux' },
        defaite:   { bpm: 60,  root: 50, mode: 'min',  prog: [0, 5, 3, 4],       ryth: 'x.......x.......', drums: '................', lead: 'sine',     seed: 113, mode2: 'doux' }
    };

    function graine(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    const noteMidi = (th, deg) => th.root + 12 * Math.floor(deg / 7) + MODES[th.mode][((deg % 7) + 7) % 7];
    const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

    function composer(th) {
        if (th.pret) return;
        const r = graine(th.seed);
        th.lead_notes = [];
        const motif = [0, 2, 4, 2, 1, 3, 4, 6];
        let m = Math.floor(r() * 4);
        for (let bar = 0; bar < 4; bar++) {
            for (let s = 0; s < 16; s++) {
                if (th.ryth[s] !== 'x') { th.lead_notes.push(null); continue; }
                m = (m + (r() < 0.6 ? 1 : r() < 0.5 ? -1 : 2) + 8) % 8;
                th.lead_notes.push(th.prog[bar] + motif[m] + 7);
            }
        }
        th.pret = true;
    }

    function init() {
        if (ctx) return true;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        try { ctx = new AC(); } catch (e) { return false; }
        master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
        musGain = ctx.createGain(); musGain.gain.value = musVol * 0.5; musGain.connect(master);
        sfxGain = ctx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(master);
        const n = ctx.sampleRate * 1.2;
        bruitBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = bruitBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        return true;
    }

    function reveil() { if (init() && ctx.state === 'suspended') ctx.resume().catch(() => {}); }

    function volumes(m, s) {
        musVol = Math.max(0, Math.min(1, m)); sfxVol = Math.max(0, Math.min(1, s));
        if (ctx) { musGain.gain.value = musVol * 0.5; sfxGain.gain.value = sfxVol; }
    }

    /* ---------- Building blocks ---------- */
    function ton(f, d, type, vol, o) {
        if (!ctx || sfxVol <= 0) return;
        o = o || {};
        const t = ctx.currentTime + (o.delai || 0);
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(f, t);
        if (o.vers) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.vers), t + d);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + (o.attaque || 0.005));
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        osc.connect(g); g.connect(o.vers_bus || sfxGain);
        osc.start(t); osc.stop(t + d + 0.03);
    }

    function bruit(d, vol, f0, o) {
        if (!ctx || sfxVol <= 0) return;
        o = o || {};
        const t = ctx.currentTime + (o.delai || 0);
        const src = ctx.createBufferSource(); src.buffer = bruitBuf; src.loop = true;
        const fl = ctx.createBiquadFilter(); fl.type = o.filtre || 'lowpass'; fl.frequency.setValueAtTime(f0, t);
        if (o.vers) fl.frequency.exponentialRampToValueAtTime(Math.max(40, o.vers), t + d);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        src.connect(fl); fl.connect(g); g.connect(o.bus || sfxGain);
        src.start(t, Math.random() * 0.5); src.stop(t + d + 0.03);
    }

    const SFX = {
        tir: () => { bruit(0.16, 0.5, 3200, { vers: 400 }); ton(160, 0.1, 'square', 0.18, { vers: 60 }); },
        tir_ennemi: () => { bruit(0.12, 0.3, 2200, { vers: 300 }); ton(120, 0.08, 'square', 0.1, { vers: 50 }); },
        tromblon: () => { bruit(0.3, 0.7, 1800, { vers: 150 }); ton(90, 0.2, 'sawtooth', 0.3, { vers: 40 }); },
        arbalete: () => { ton(520, 0.1, 'triangle', 0.18, { vers: 180 }); bruit(0.06, 0.2, 4000, { filtre: 'highpass' }); },
        sniper: () => { bruit(0.4, 0.7, 4200, { vers: 200 }); ton(70, 0.3, 'sawtooth', 0.3, { vers: 30 }); },
        recharge: () => { ton(900, 0.04, 'square', 0.1); ton(600, 0.05, 'square', 0.1, { delai: 0.12 }); ton(1100, 0.04, 'square', 0.1, { delai: 0.3 }); },
        coup: () => { ton(110, 0.12, 'sine', 0.5, { vers: 50 }); bruit(0.08, 0.3, 900); },
        coup_vide: () => { bruit(0.1, 0.12, 1800, { vers: 500, filtre: 'bandpass' }); },
        coup_ennemi: () => { ton(130, 0.1, 'sawtooth', 0.25, { vers: 60 }); bruit(0.08, 0.25, 1200); },
        coup_porte: () => { ton(80, 0.18, 'sine', 0.6, { vers: 40 }); bruit(0.15, 0.4, 700, { vers: 200 }); },
        porte: () => { ton(70, 0.4, 'sine', 0.7, { vers: 30 }); bruit(0.5, 0.7, 1500, { vers: 120 }); bruit(0.15, 0.4, 3500, { filtre: 'highpass', delai: 0.05 }); },
        porte_douce: () => { ton(180, 0.35, 'sawtooth', 0.06, { vers: 120 }); bruit(0.3, 0.05, 900, { filtre: 'bandpass' }); },
        acier: () => { ton(420, 0.35, 'square', 0.18, { vers: 380 }); ton(633, 0.3, 'triangle', 0.15); bruit(0.05, 0.3, 5000, { filtre: 'highpass' }); },
        explosion: () => { bruit(0.9, 0.9, 1400, { vers: 60 }); ton(60, 0.6, 'sine', 0.8, { vers: 25 }); ton(120, 0.3, 'sawtooth', 0.2, { vers: 40 }); },
        verre: () => { bruit(0.35, 0.4, 7000, { filtre: 'highpass', vers: 3000 }); ton(2400, 0.12, 'triangle', 0.1, { vers: 1800 }); },
        caisse: () => { bruit(0.2, 0.5, 900, { vers: 150 }); ton(140, 0.1, 'square', 0.15, { vers: 70 }); },
        touche: () => { ton(240, 0.14, 'sawtooth', 0.3, { vers: 90 }); bruit(0.1, 0.25, 1000); },
        tombe: () => { ton(330, 0.5, 'triangle', 0.3, { vers: 90 }); },
        impact: () => { bruit(0.07, 0.25, 1600, { vers: 300 }); },
        mort: () => { ton(200, 0.3, 'sawtooth', 0.25, { vers: 50 }); bruit(0.2, 0.3, 900); },
        casse: () => { bruit(0.4, 0.6, 3000, { vers: 200 }); ton(300, 0.25, 'square', 0.2, { vers: 80 }); ton(1200, 0.1, 'triangle', 0.1, { vers: 400 }); },
        bouclier: () => { ton(900, 0.08, 'square', 0.12, { vers: 700 }); bruit(0.05, 0.2, 5000, { filtre: 'highpass' }); },
        piece: () => { ton(1318, 0.07, 'square', 0.12); ton(1760, 0.14, 'square', 0.12, { delai: 0.06 }); },
        ramasse: () => { ton(660, 0.08, 'triangle', 0.2); ton(990, 0.12, 'triangle', 0.2, { delai: 0.07 }); },
        soin: () => { ton(523, 0.12, 'sine', 0.25); ton(659, 0.12, 'sine', 0.25, { delai: 0.1 }); ton(784, 0.2, 'sine', 0.25, { delai: 0.2 }); },
        releve: () => { ton(392, 0.15, 'triangle', 0.3); ton(523, 0.15, 'triangle', 0.3, { delai: 0.12 }); ton(784, 0.3, 'triangle', 0.3, { delai: 0.24 }); },
        benediction: () => { [523, 659, 784, 1047].forEach((f, i) => ton(f, 1.0, 'sine', 0.2, { delai: i * 0.07, attaque: 0.05 })); ton(1568, 1.2, 'triangle', 0.08, { delai: 0.3 }); },
        charge: () => { bruit(0.4, 0.4, 600, { vers: 3000, filtre: 'bandpass' }); ton(100, 0.35, 'sawtooth', 0.25, { vers: 220 }); },
        reco: () => { ton(880, 0.3, 'sine', 0.18, { vers: 1760 }); ton(1760, 0.3, 'sine', 0.1, { vers: 880, delai: 0.2 }); },
        pose: () => { ton(180, 0.06, 'square', 0.2); ton(150, 0.06, 'square', 0.2, { delai: 0.1 }); },
        swap: () => { ton(600, 0.05, 'square', 0.12); ton(900, 0.07, 'square', 0.12, { delai: 0.05 }); },
        poste: () => { ton(523, 0.12, 'triangle', 0.22); ton(784, 0.25, 'triangle', 0.22, { delai: 0.1 }); },
        saut: () => { ton(240, 0.1, 'square', 0.06, { vers: 420 }); },
        pas: () => { bruit(0.06, 0.1, 600); },
        boss: () => { ton(55, 1.6, 'sawtooth', 0.45, { vers: 48, attaque: 0.2 }); ton(110, 1.6, 'square', 0.15, { vers: 96, attaque: 0.3 }); bruit(1.2, 0.3, 300, { vers: 80 }); },
        appel: () => { ton(220, 0.3, 'sawtooth', 0.25); ton(330, 0.5, 'sawtooth', 0.25, { delai: 0.25 }); },
        teleport: () => { ton(1400, 0.35, 'sine', 0.2, { vers: 200 }); bruit(0.3, 0.2, 5000, { filtre: 'highpass' }); },
        epee: () => { bruit(0.2, 0.4, 7000, { filtre: 'highpass', vers: 2500 }); ton(900, 0.15, 'triangle', 0.1, { vers: 400 }); },
        lance: () => { bruit(0.15, 0.2, 1500, { vers: 600, filtre: 'bandpass' }); },
        alerte: () => { ton(880, 0.12, 'square', 0.15); ton(880, 0.12, 'square', 0.15, { delai: 0.18 }); },
        rayon: () => { bruit(0.4, 0.5, 6000, { vers: 800 }); ton(300, 0.4, 'sawtooth', 0.3, { vers: 80 }); },
        pendule: () => { ton(196, 0.5, 'triangle', 0.4, { vers: 150 }); ton(98, 0.5, 'sine', 0.4); },
        ouvre: () => { ton(150, 0.6, 'triangle', 0.3, { vers: 300 }); bruit(0.5, 0.2, 2000, { filtre: 'bandpass' }); },
        fanfare_courte: () => { [523, 659, 784, 1047].forEach((f, i) => ton(f, 0.18, 'square', 0.14, { delai: i * 0.1 })); },
        coffre: () => { ton(300, 0.1, 'square', 0.2); ton(450, 0.1, 'square', 0.2, { delai: 0.08 }); ton(900, 0.25, 'triangle', 0.2, { delai: 0.18 }); },
        vide: () => { ton(160, 0.12, 'square', 0.15, { vers: 100 }); },
        menu: () => { ton(740, 0.03, 'square', 0.05); },
        valide: () => { ton(660, 0.06, 'square', 0.1); ton(990, 0.1, 'square', 0.1, { delai: 0.06 }); },
        retour: () => { ton(520, 0.06, 'square', 0.08); ton(390, 0.1, 'square', 0.08, { delai: 0.06 }); },
        niveau: () => { [392, 494, 587, 784].forEach((f, i) => ton(f, 0.2, 'triangle', 0.25, { delai: i * 0.09 })); },
        cloche: () => { [392, 523, 659].forEach((f, i) => ton(f, 2.2, 'sine', 0.22, { delai: i * 0.4, attaque: 0.02 })); }
    };

    function sfx(n) {
        if (!ctx || sfxVol <= 0) return;
        const f = SFX[n];
        if (!f) return;
        const t = ctx.currentTime;
        if (dernier[n] && t - dernier[n] < 0.045) return;
        dernier[n] = t;
        try { f(); } catch (e) { /* a sound must never stop the game */ }
    }

    /* ---------- Sequencer ---------- */
    function note(m, t, d, type, vol, bus, filtre) {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = type; osc.frequency.value = freq(m);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
        g.gain.setValueAtTime(vol, t + Math.max(0.02, d * 0.6));
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        let sortie = g;
        osc.connect(g);
        if (filtre) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filtre; g.connect(fl); sortie = fl; }
        sortie.connect(bus);
        osc.start(t); osc.stop(t + d + 0.05);
    }

    function batterie(c, t, vol) {
        if (c === 'k') {
            const osc = ctx.createOscillator(), g = ctx.createGain();
            osc.frequency.setValueAtTime(130, t); osc.frequency.exponentialRampToValueAtTime(40, t + 0.15);
            g.gain.setValueAtTime(vol * 1.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
            osc.connect(g); g.connect(musGain); osc.start(t); osc.stop(t + 0.2);
        } else if (c === 's' || c === 'h') {
            const src = ctx.createBufferSource(); src.buffer = bruitBuf;
            const fl = ctx.createBiquadFilter(); fl.type = c === 's' ? 'bandpass' : 'highpass'; fl.frequency.value = c === 's' ? 1800 : 7000;
            const g = ctx.createGain();
            const d = c === 's' ? 0.14 : 0.04;
            g.gain.setValueAtTime(vol * (c === 's' ? 1.1 : 0.5), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
            src.connect(fl); fl.connect(g); g.connect(musGain); src.start(t, Math.random() * 0.4); src.stop(t + d + 0.02);
        }
    }

    function programmer() {
        if (!ctx || !nom || pause) return;
        const th = THEMES[nom];
        const dur16 = 60 / th.bpm / 4;
        while (prochain < ctx.currentTime + 0.35) {
            const s = pas % 64, bar = Math.floor(s / 16), st = s % 16;
            const t = prochain;
            const doux = th.mode2 === 'doux';
            const deg = th.prog[bar];
            // pad on the first step of each bar
            if (st === 0) {
                [0, 2, 4].forEach(k => note(noteMidi(th, deg + k) + 12, t, dur16 * 16 * 0.95, 'sine', 0.05, musGain));
            }
            // bass on the beat
            if (st % 4 === 0 || (!doux && st % 4 === 2 && th.drums[st] !== '.')) note(noteMidi(th, deg) - 12, t, dur16 * (doux ? 3.5 : 1.8), 'triangle', doux ? 0.16 : 0.22, musGain);
            // lead
            const ln = th.lead_notes[s];
            if (ln !== null && ln !== undefined && (intensite > 0.2 || doux || nom === 'boss')) {
                let d = 1;
                while (d < 4 && th.lead_notes[(s + d) % 64] === null && th.ryth[(st + d) % 16] !== 'x') d++;
                note(noteMidi(th, ln), t, dur16 * d * 0.9, th.lead, doux ? 0.07 : 0.06, musGain, th.lead === 'sawtooth' ? 2200 : 0);
            }
            // drums
            const c = th.drums[st];
            if (c !== '.' && !doux && (intensite > 0.5 || nom === 'boss' || ['rue', 'entrepot', 'palais', 'fort', 'citadelle'].indexOf(nom) < 0)) batterie(c, t, 0.12);
            else if (c === 'k' && !doux) batterie('k', t, 0.06);
            prochain += dur16; pas++;
        }
    }

    function musique(n) {
        if (!THEMES[n]) n = null;
        if (n === nom) return;
        nom = n; pas = 0;
        if (!ctx) { return; }
        if (n) { composer(THEMES[n]); prochain = ctx.currentTime + 0.1; }
        if (!timer) timer = setInterval(programmer, 90);
    }

    function demarrer() { reveil(); if (nom && ctx) { composer(THEMES[nom]); prochain = ctx.currentTime + 0.1; if (!timer) timer = setInterval(programmer, 90); } }

    function arreter() { nom = null; if (timer) { clearInterval(timer); timer = null; } }
    function suspendre(p) { pause = p; if (ctx) { if (p) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); } }
    function fermer() { arreter(); if (ctx) { try { ctx.close(); } catch (e) { /* already closed */ } ctx = null; } }

    return {
        init, reveil, volumes, sfx, musique, demarrer, arreter, suspendre, fermer,
        intensite: (v) => { intensite = v; },
        noms: () => Object.keys(THEMES), courant: () => nom, pret: () => Boolean(ctx)
    };
})();
