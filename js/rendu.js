"use strict";

/* Drawing: the level is baked once on an offscreen canvas, everything else is drawn procedurally each frame. */

const VUE_W = 960, VUE_H = 540;

const PALETTES = {
    rue:       { ciel: ['#0e1630', '#33406b', '#8a6a7a'], loin: '#1c2444', loin2: '#2a2f55', sol: '#5b4b44', solHaut: '#7a6659', mortier: '#3d322d', mur: ['#8c7058', '#80664f'], lambris: '#5a4333', plat: '#7a5230', accent: '#d9b24c', lune: true },
    entrepot:  { ciel: ['#161018', '#3a2733', '#7a4a3c'], loin: '#241a22', loin2: '#33242c', sol: '#4f3b32', solHaut: '#6f5445', mortier: '#33261f', mur: ['#7a5a42', '#6c4f3a'], lambris: '#4a3122', plat: '#8a6a3a', accent: '#d98a3a', lune: false },
    palais:    { ciel: ['#1a1230', '#46336b', '#b08a7a'], loin: '#2a2144', loin2: '#3a2c5a', sol: '#7a7388', solHaut: '#a09ab0', mortier: '#4d4860', mur: ['#b9a98c', '#aa9a7e'], lambris: '#7a2a2f', plat: '#a9833a', accent: '#e9c46a', lune: true },
    fort:      { ciel: ['#10161e', '#34475a', '#8aa0ae'], loin: '#1e2a38', loin2: '#2b3a4c', sol: '#6a6f75', solHaut: '#8a9097', mortier: '#42464b', mur: ['#8f9399', '#7f848b'], lambris: '#4a4f57', plat: '#7a5230', accent: '#c9d3df', lune: false },
    citadelle: { ciel: ['#0b1224', '#1f3b5c', '#d9a85a'], loin: '#18243c', loin2: '#243556', sol: '#6b5a3a', solHaut: '#9a8450', mortier: '#3a2f1c', mur: ['#7d6b4a', '#6f5e40'], lambris: '#3a4f78', plat: '#b9923a', accent: '#f0c860', lune: true }
};

let vue = { cv: null, ctx: null, w: VUE_W, h: VUE_H };

function preparerVue(canvas) {
    vue.cv = canvas; vue.ctx = canvas.getContext('2d');
    canvas.width = VUE_W; canvas.height = VUE_H;
    vue.ctx.imageSmoothingEnabled = true;
}

/* ---------- Static layer ---------- */

function cuireNiveau(J, partiel) {
    const N = J.N, pal = PALETTES[J.mission.theme] || PALETTES.rue;
    if (!J.cuit) {
        const cv = document.createElement('canvas');
        cv.width = N.W * TS; cv.height = N.H * TS;
        J.cuit = { cv, ctx: cv.getContext('2d') };
        partiel = null;
    }
    const c = J.cuit.ctx;
    const dessinerTuile = (x, y) => {
        const px = x * TS, py = y * TS, i = y * N.W + x;
        c.clearRect(px, py, TS, TS);
        const t = N.tiles[i];
        const b = N.bg[i];
        if (b && t !== T_SOL) {
            const sa = pal.mur[(b - 1) % 2];
            c.fillStyle = sa; c.fillRect(px, py, TS, TS);
            c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(px + 15, py, 2, TS);
            // wainscot at the bottom of the room
            const sous = y + 1 < N.H && N.tiles[(y + 1) * N.W + x] !== T_AIR && N.tiles[(y + 1) * N.W + x] !== T_VERRE;
            if (sous) { c.fillStyle = pal.lambris; c.fillRect(px, py + 14, TS, TS - 14); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(px, py + 14, TS, 2); }
        }
        if (t === T_SOL) {
            c.fillStyle = pal.sol; c.fillRect(px, py, TS, TS);
            c.fillStyle = pal.mortier;
            c.fillRect(px, py + 15, TS, 2);
            c.fillRect(px + ((y + x) % 2 ? 10 : 22), py, 2, 15);
            c.fillRect(px + ((y + x) % 2 ? 24 : 8), py + 17, 2, 15);
            const haut = y > 0 ? N.tiles[(y - 1) * N.W + x] : T_SOL;
            if (haut !== T_SOL) { c.fillStyle = pal.solHaut; c.fillRect(px, py, TS, 4); }
        } else if (t === T_PLAT) {
            c.fillStyle = pal.plat; c.fillRect(px, py, TS, 7);
            c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(px, py, TS, 2);
            c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(px, py + 7, TS, 2);
            c.fillStyle = pal.mortier; c.fillRect(px + 4, py + 7, 3, 7); c.fillRect(px + TS - 7, py + 7, 3, 7);
        } else if (t === T_VERRE) {
            c.fillStyle = pal.mur[(b ? b - 1 : 0) % 2]; c.fillRect(px, py, TS, TS);
            c.fillStyle = 'rgba(160,210,235,0.55)'; c.fillRect(px + 3, py + 2, TS - 6, TS - 4);
            c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(px + 6, py + 4, 5, TS - 10);
            c.strokeStyle = pal.lambris; c.lineWidth = 3; c.strokeRect(px + 2, py + 1, TS - 4, TS - 2);
            c.beginPath(); c.moveTo(px + TS / 2, py + 1); c.lineTo(px + TS / 2, py + TS - 1); c.moveTo(px + 2, py + TS / 2); c.lineTo(px + TS - 2, py + TS / 2); c.stroke();
        } else if (t === T_CAISSE) {
            const bar = J.barSet.has(i);
            c.fillStyle = bar ? '#4a3524' : '#a8763e'; c.fillRect(px + 1, py + 1, TS - 2, TS - 2);
            c.strokeStyle = bar ? '#2a1d12' : '#6e4a24'; c.lineWidth = 3; c.strokeRect(px + 3, py + 3, TS - 6, TS - 6);
            c.beginPath(); c.moveTo(px + 4, py + 4); c.lineTo(px + TS - 4, py + TS - 4); c.moveTo(px + TS - 4, py + 4); c.lineTo(px + 4, py + TS - 4); c.stroke();
            if (bar) { c.fillStyle = '#7a5a3a'; c.fillRect(px, py + 8, TS, 5); c.fillRect(px, py + 20, TS, 5); }
        }
    };
    if (partiel) { partiel.forEach(([x, y]) => dessinerTuile(x, y)); return; }
    for (let y = 0; y < N.H; y++) for (let x = 0; x < N.W; x++) dessinerTuile(x, y);
    // room names and details
    N.rooms.forEach(r => {
        if (r.ouvert) return;
        c.fillStyle = 'rgba(255,240,200,0.5)'; c.font = '600 12px Georgia, serif'; c.textAlign = 'left';
        c.fillText(r.nom || '', r.x0 * TS + 8, (r.floorRow - (r.tall ? 8 : 3)) * TS - 2 + 6);
    });
    // a window light in each closed room
    N.rooms.forEach(r => {
        if (r.ouvert || r.w < 5) return;
        const lx = (r.x0 + r.x1 + 1) / 2 * TS;
        const g = c.createRadialGradient(lx, (r.floorRow - 3) * TS, 10, lx, (r.floorRow - 3) * TS, 150);
        g.addColorStop(0, 'rgba(255,225,150,0.22)'); g.addColorStop(1, 'rgba(255,225,150,0)');
        c.fillStyle = g; c.fillRect((r.x0) * TS, (r.floorRow - 4) * TS, r.w * TS, 4 * TS);
    });
}

/* ---------- Sky ---------- */

function dessinerCiel(c, J, cam) {
    const pal = PALETTES[J.mission.theme] || PALETTES.rue;
    const g = c.createLinearGradient(0, 0, 0, VUE_H);
    g.addColorStop(0, pal.ciel[0]); g.addColorStop(0.55, pal.ciel[1]); g.addColorStop(1, pal.ciel[2]);
    c.fillStyle = g; c.fillRect(0, 0, VUE_W, VUE_H);
    if (pal.lune) {
        c.fillStyle = 'rgba(255,248,220,0.9)'; c.beginPath(); c.arc(VUE_W - 150 - cam.x * 0.02, 80, 26, 0, 7); c.fill();
        c.fillStyle = pal.ciel[0]; c.beginPath(); c.arc(VUE_W - 140 - cam.x * 0.02, 74, 24, 0, 7); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 40; i++) { const x = (i * 211 + 37) % VUE_W, y = (i * 97 + 11) % 250; c.fillRect(x, y, 1.5, 1.5); }
    // two layers of far silhouettes
    const couche = (col, fac, base, haut, pas, graine) => {
        c.fillStyle = col; c.beginPath(); c.moveTo(0, VUE_H);
        const dec = (cam.x * fac) % (pas * 8);
        for (let x = -pas * 2; x <= VUE_W + pas * 2; x += pas) {
            const k = Math.floor((x + dec) / pas) + graine;
            const hh = haut * (0.5 + 0.5 * Math.abs(Math.sin(k * 12.9898) * 43758.5453 % 1));
            c.lineTo(x - (dec % pas), base - hh);
        }
        c.lineTo(VUE_W, VUE_H); c.closePath(); c.fill();
    };
    couche(pal.loin, 0.1, VUE_H - 60 - cam.y * 0.05, 120, 70, 3);
    couche(pal.loin2, 0.25, VUE_H - 20 - cam.y * 0.08, 90, 46, 9);
}

/* ---------- Characters ---------- */

function dessinerCoiffe(c, t, y, tc) {
    c.fillStyle = t.coiffeCoul;
    if (t.coiffe === 'kepi') { c.fillRect(-5, y - 4, 10, 5); c.fillStyle = t.bande; c.fillRect(-5, y + 0, 10, 1.5); c.fillStyle = '#1b1b1b'; c.fillRect(1, y + 0, 6, 1.5); }
    else if (t.coiffe === 'beret') { c.beginPath(); c.ellipse(-1, y - 2, 9, 4, -0.15, 0, 7); c.fill(); c.fillStyle = t.bande; c.fillRect(-1, y - 6, 1.5, 3); }
    else if (t.coiffe === 'colback') { c.fillRect(-5, y - 12, 10, 12); c.fillStyle = t.bande; c.fillRect(-1, y - 14, 2, 4); c.fillStyle = '#d9b24c'; c.fillRect(-5, y - 2, 10, 1.5); }
    else if (t.coiffe === 'adrian') { c.beginPath(); c.arc(0, y, 6, Math.PI, 0); c.fill(); c.fillRect(-6, y - 0.5, 12, 2); c.fillStyle = t.bande; c.fillRect(-1, y - 6, 2, 3); }
    else if (t.coiffe === 'casque') { c.beginPath(); c.arc(0, y, 6, Math.PI, 0); c.fill(); c.fillStyle = '#14171f'; c.fillRect(-7, y - 8, 3, 9); c.fillRect(-9, y - 3, 3, 8); c.fillStyle = t.bande; c.fillRect(-6, y - 1, 12, 1.5); }
    else if (t.coiffe === 'barrette') { c.beginPath(); c.ellipse(0, y - 1, 8, 3.5, 0.1, 0, 7); c.fill(); c.fillStyle = '#c0392b'; c.fillRect(-6, y - 8, 2, 7); c.fillStyle = '#f3efe0'; c.fillRect(-4, y - 7, 2, 6); }
}

function dessinerSoldat(c, s, J) {
    const t = TENUES[s.tenue] || TENUES.zouave;
    const cl = CLASSES[s.cls];
    const x = Math.round(s.x), y = Math.round(s.y);
    c.save();
    c.translate(x, y);
    if (s.etat === 'tombe' || s.etat === 'out') {
        c.rotate(-Math.PI / 2 * s.face * 0.98); c.translate(0, -2);
    }
    if (s.invul > 0 && Math.floor(J.t * 20) % 2 && s.etat === 'ok' && s.chargeT <= 0) c.globalAlpha = 0.55;
    if (s.bouclierT > 0) { c.strokeStyle = 'rgba(255,240,170,0.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, -26, 17, 30, 0, 0, 7); c.stroke(); }
    const crouch = s.crouch ? 1 : 0;
    const marche = Math.abs(s.vx) > 30 && s.sol ? Math.sin(s.marcheT) : 0;
    const bob = crouch ? 18 : 0;
    c.scale(s.face >= 0 ? 1 : -1, 1);
    if (s.etat !== 'ok') c.scale(s.face >= 0 ? 1 : -1, 1);
    // legs
    const hy = -22 + bob * 0.4;
    c.fillStyle = t.pantalon;
    c.fillRect(-5 + marche * 3, hy, 4, 22 - bob * 0.4); c.fillRect(1 - marche * 3, hy, 4, 22 - bob * 0.4);
    c.fillStyle = t.guetres;
    c.fillRect(-5 + marche * 3, -8, 4, 8); c.fillRect(1 - marche * 3, -8, 4, 8);
    c.fillStyle = '#14100e';
    c.fillRect(-6 + marche * 3, -3, 6, 3); c.fillRect(0 - marche * 3, -3, 6, 3);
    // coat tails
    if (t.pan) { c.fillStyle = t.pan; c.fillRect(-7, hy - 2, 14, 8 - bob * 0.15); }
    // torso
    const ty = -42 + bob * 0.55;
    c.fillStyle = t.veste; c.fillRect(-7, ty, 14, 21);
    if (t.rayee) { c.fillStyle = t.pan; for (let i = -7; i < 7; i += 6) c.fillRect(i, ty, 2.5, 21); c.fillStyle = '#e9c46a'; for (let i = -4; i < 7; i += 6) c.fillRect(i, ty, 2.5, 21); }
    if (t.cuirasse) { c.fillStyle = t.cuirasse; c.fillRect(-7, ty, 14, 14); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(-5, ty + 1, 3, 12); c.fillStyle = '#9aa8b8'; c.fillRect(-7, ty + 13, 14, 1.5); }
    c.fillStyle = t.ceinture; c.fillRect(-7, ty + 15, 14, 3);
    c.fillStyle = t.ganse; for (let i = 0; i < 3; i++) c.fillRect(2, ty + 2 + i * 4, 1.6, 1.6);
    if (s.tenue === 'grenadier') { c.fillStyle = '#f3efe0'; c.fillRect(-7, ty, 3, 18); c.fillRect(4, ty, 3, 18); }
    if (s.tenue === 'zouave') { c.fillStyle = '#e9c46a'; c.fillRect(-7, ty, 14, 1.5); }
    // class ribbon
    c.fillStyle = cl.couleur; c.fillRect(-8, ty + 1, 3, 7);
    // head
    c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(0, ty - 5, 5.2, 0, 7); c.fill();
    c.fillStyle = '#2a1b12'; c.fillRect(2, ty - 6, 1.5, 1.5);
    dessinerCoiffe(c, t, ty - 8, J);
    if (s.cls === 'aumonier') { c.fillStyle = '#f3efe0'; c.fillRect(-2, ty + 1, 4, 2); c.fillStyle = '#b91c1c'; c.fillRect(-0.7, ty + 3, 1.4, 7); c.fillRect(-2.5, ty + 5, 5, 1.4); }
    if (s.cls === 'eclaireur') { c.fillStyle = '#d9b24c'; c.fillRect(3, ty + 4, 2, 8); }
    // arm and weapon
    c.restore();
    c.save();
    c.translate(x, y - 33 + (s.crouch ? 11 : 0));
    const ang = s.etat === 'ok' ? s.angle : 0;
    c.rotate(ang - (s.recul > 0 ? Math.sign(Math.cos(ang) || 1) * 0.04 : 0));
    if (Math.cos(ang) < 0) c.scale(1, -1);
    const arme = s.st.arme;
    const long = arme.nb > 1 ? 20 : arme.portee > 500 ? 28 : 15;
    c.fillStyle = t.veste; c.fillRect(0, -2, 10, 4);
    c.fillStyle = '#e0b48a'; c.fillRect(9, -2, 3, 4);
    c.fillStyle = '#3a2a1e'; c.fillRect(6, -2.5, long * 0.55, 5);
    c.fillStyle = '#23262c'; c.fillRect(6 + long * 0.45, -2, long * 0.62, 3.2);
    if (arme.nb > 1) { c.fillRect(6 + long, -4, 5, 8); }
    if (s.flash > 0) { c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(10 + long, 0, 6, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(10 + long, 0, 3, 0, 7); c.fill(); }
    c.restore();
    // melee kick
    if (s.coupAnim > 0) {
        c.save(); c.translate(x, y - 14); c.scale(s.face, 1);
        c.fillStyle = t.pantalon; c.fillRect(2, -3, 22, 5); c.fillStyle = '#14100e'; c.fillRect(20, -4, 8, 7);
        c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2; c.beginPath(); c.arc(8, 0, 22, -0.6, 0.6); c.stroke();
        c.restore();
    }
    if (s.chargeT > 0) {
        c.save(); c.globalAlpha = 0.4; c.fillStyle = '#fff';
        for (let i = 1; i <= 3; i++) c.fillRect(x - s.face * i * 16 - 6, y - 50, 10, 48);
        c.restore();
    }
    if (s.hit > 0) { c.save(); c.globalAlpha = 0.5; c.fillStyle = '#ff3b2b'; c.fillRect(x - 8, y - 52, 16, 50); c.restore(); }
}

function dessinerEnnemi(c, e, J) {
    const x = Math.round(e.x), y = Math.round(e.y);
    if (e.invisible) return;
    c.save();
    c.translate(x, y);
    if (e.etat === 'mort') {
        const k = Math.min(1, e.mortT / 0.35);
        c.globalAlpha = Math.max(0, 1 - Math.max(0, e.mortT - 3) / 1.5);
        c.rotate(e.face * 1.3 * k); c.translate(0, k * 2);
    }
    if (e.flash > 0) c.filter = 'brightness(2.2)';
    c.scale(e.face >= 0 ? 1 : -1, 1);
    const marche = Math.abs(e.vx) > 20 ? Math.sin((e.marcheT || 0)) : 0;
    const k = e.t;
    const atk = e.atkT > 0 ? 1 : 0;
    if (e.boss) { dessinerBoss(c, e, J); c.restore(); return; }
    if (k === 'bl' || k === 'bt' || k === 'ar' || k === 'me' || k === 'la' || k === 'to' || k === 'lo') {
        const couleur = { bl: '#6e4a2c', bt: '#5a4a38', ar: '#3f5a3a', me: '#2f3944', la: '#5a3a2c', to: '#3a4a3a', lo: '#4a4f58' }[k];
        c.fillStyle = '#2a2a2f'; c.fillRect(-5 + marche * 3, -22, 4, 22); c.fillRect(1 - marche * 3, -22, 4, 22);
        c.fillStyle = '#14100e'; c.fillRect(-6 + marche * 3, -3, 6, 3); c.fillRect(0 - marche * 3, -3, 6, 3);
        c.fillStyle = couleur; c.fillRect(-7, -43, 14, 22);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-7, -27, 14, 3);
        c.fillStyle = '#d9b08a'; c.beginPath(); c.arc(0, -48, 5.2, 0, 7); c.fill();
        if (k === 'bl' || k === 'bt') { c.fillStyle = '#b02a2a'; c.fillRect(-5, -53, 10, 3); c.fillRect(-7, -51, 3, 5); }
        if (k === 'ar') { c.fillStyle = '#2d3a2a'; c.beginPath(); c.arc(0, -49, 6, Math.PI, 0); c.fill(); c.fillRect(-6, -49, 12, 2); }
        if (k === 'me' || k === 'lo') { c.fillStyle = '#8a929c'; c.beginPath(); c.arc(0, -49, 6, Math.PI, 0); c.fill(); c.fillRect(-6, -49, 12, 2); c.fillRect(4, -49, 3, 6); }
        if (k === 'la') { c.fillStyle = '#7a5a2c'; c.fillRect(-9, -38, 5, 12); c.fillStyle = '#c0b080'; c.fillRect(-1, -51, 6, 3); }
        if (k === 'to') { c.fillStyle = '#26301f'; c.beginPath(); c.arc(0, -49, 6.4, Math.PI, 0); c.lineTo(5, -44); c.lineTo(-6, -44); c.fill(); }
        // weapon
        c.save(); c.translate(0, -35);
        if (k === 'bl') { c.rotate(atk ? -1.8 : -0.5 + marche * 0.1); c.fillStyle = '#c8ccd2'; c.fillRect(6, -2, 20, 3); c.fillStyle = '#5a3a1a'; c.fillRect(2, -2, 5, 3); }
        else if (k === 'lo') {
            c.rotate(atk ? -1.5 : -0.2); c.fillStyle = '#c8ccd2'; c.fillRect(6, -2, 18, 3);
            c.restore(); c.save(); c.translate(0, -30);
            c.fillStyle = e.bouclierBrise > 0 ? '#6a6f78' : '#8a929c'; c.fillRect(8, -22, 9, 40); c.fillStyle = '#b91c1c'; c.fillRect(10, -12, 5, 20);
            c.restore(); c.save(); c.translate(0, -35);
        } else if (k === 'ar') { c.fillStyle = '#5a3a1a'; c.fillRect(4, -2, 16, 4); c.fillRect(14, -7, 3, 14); }
        else if (k === 'to') { c.rotate(e.laser ? Math.atan2(e.laser.y - (e.y - 36), (e.laser.x - e.x) * e.face) : 0); c.fillStyle = '#2a2a2a'; c.fillRect(3, -2, 34, 3); c.fillStyle = '#6a4a2a'; c.fillRect(3, -2, 12, 4); }
        else if (k === 'la') { c.rotate(-0.8 + (J.t * 6 % 1) * 0.2); c.fillStyle = '#222'; c.beginPath(); c.arc(10, -6, 5, 0, 7); c.fill(); c.fillStyle = '#ff9a2a'; c.fillRect(9, -13, 2, 4); }
        else { c.fillStyle = '#2a2a2f'; c.fillRect(4, -2, 20, 4); c.fillStyle = '#5a3a1a'; c.fillRect(4, -2, 8, 5); }
        c.restore();
    } else if (k === 'au') {
        c.fillStyle = '#5a4a1c'; c.fillRect(-9 + marche * 3, -20, 7, 20); c.fillRect(2 - marche * 3, -20, 7, 20);
        c.fillStyle = '#c9a14a'; c.fillRect(-12, -46, 24, 28);
        c.fillStyle = '#8a6a2a'; c.fillRect(-12, -32, 24, 3);
        c.strokeStyle = '#6a4a14'; c.lineWidth = 2; c.beginPath(); c.arc(0, -34, 7, 0, 7); c.stroke();
        c.save(); c.translate(0, -34); c.rotate(J.t * 3); c.fillStyle = '#6a4a14'; for (let i = 0; i < 6; i++) { c.rotate(1.047); c.fillRect(6, -1, 4, 2); } c.restore();
        c.fillStyle = '#c9a14a'; c.fillRect(-7, -56, 14, 10); c.fillStyle = '#ff6a2a'; c.fillRect(1, -53, 4, 3);
        c.fillStyle = '#8a6a2a'; c.fillRect(10, -42 + (atk ? -14 : 0), 5, 22);
    } else if (k === 'se') {
        c.fillStyle = '#7a5a1c'; c.fillRect(-4, -4, 8, 4);
        c.fillStyle = '#c9a14a'; c.beginPath(); c.arc(0, -13, 11, 0, 7); c.fill();
        c.fillStyle = '#6a4a14'; c.beginPath(); c.arc(0, -13, 6, 0, 7); c.fill();
        c.save(); c.translate(0, -13); c.rotate((e.visee || 0) * (e.face >= 0 ? 1 : -1) + (e.face < 0 ? Math.PI * 0 : 0)); c.fillStyle = '#4a3a10'; c.fillRect(2, -2, 20, 4); c.restore();
        c.fillStyle = e.etat === 'alerte' ? '#ff3a2a' : '#44cc66'; c.fillRect(-1.5, -15, 3, 3);
    } else if (k === 'ch') {
        c.fillStyle = '#7a5a1c'; c.fillRect(-14 + marche * 3, -10, 4, 10); c.fillRect(-4 - marche * 3, -10, 4, 10); c.fillRect(6 + marche * 3, -10, 4, 10); c.fillRect(11 - marche * 3, -10, 4, 10);
        c.fillStyle = '#c9a14a'; c.fillRect(-15, -20, 28, 12);
        c.fillRect(11, -26, 11, 10); c.fillStyle = '#ff5a2a'; c.fillRect(17, -23, 3, 3);
        c.fillStyle = '#e8e0c0'; c.fillRect(19, -17, 5, 2);
        c.strokeStyle = '#6a4a14'; c.lineWidth = 2; c.beginPath(); c.moveTo(-15, -18); c.lineTo(-22, -26 + Math.sin(J.t * 12) * 2); c.stroke();
    }
    c.filter = 'none';
    c.restore();
    // laser sight of snipers
    if (e.laser && e.etat === 'alerte' && k === 'to') {
        c.save(); c.strokeStyle = 'rgba(255,60,40,' + (0.3 + 0.5 * Math.min(1, (e.lasT || 0))) + ')'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(e.x, e.y - 40); c.lineTo(e.laser.x, e.laser.y); c.stroke(); c.restore();
    }
    // melee warning and stun stars
    if (e.atkT > 0) { c.fillStyle = '#ff3a2a'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText('!', x, y - e.h - 6); }
    if (e.stun > 0 && e.etat !== 'mort') { c.fillStyle = '#ffe08a'; for (let i = 0; i < 3; i++) { const a = J.t * 6 + i * 2.1; c.fillRect(x + Math.cos(a) * 10, y - e.h - 6 + Math.sin(a) * 3, 3, 3); } }
    if (e.etat === 'alerte' && e.reaction > 0) { c.fillStyle = '#ffd84a'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText('!', x, y - e.h - 6); }
    if (e.marque > 0 && e.etat !== 'mort') { c.fillStyle = '#ff5a3a'; c.beginPath(); c.moveTo(x - 6, y - e.h - 14); c.lineTo(x + 6, y - e.h - 14); c.lineTo(x, y - e.h - 5); c.fill(); }
    if (e.etat !== 'mort' && e.pv < e.pvMax) { c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x - 12, y - e.h - 9, 24, 3); c.fillStyle = '#e04a3a'; c.fillRect(x - 12, y - e.h - 9, 24 * Math.max(0, e.pv / e.pvMax), 3); }
}

function dessinerBoss(c, e, J) {
    const k = e.bossK;
    const marche = Math.abs(e.vx) > 20 ? Math.sin(J.t * 12) : 0;
    const etourdi = e.mode === 'etourdi';
    if (k === 'gorgo') {
        c.fillStyle = '#2a2a2f'; c.fillRect(-9 + marche * 4, -26, 8, 26); c.fillRect(1 - marche * 4, -26, 8, 26);
        c.fillStyle = '#7a1c1c'; c.fillRect(-14, -54, 28, 32); c.fillStyle = '#4a0f0f'; c.fillRect(-14, -26, 28, 6);
        c.fillStyle = '#c9a14a'; for (let i = 0; i < 4; i++) c.fillRect(-12 + i * 6, -46, 3, 3);
        c.strokeStyle = '#9aa0a8'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, -48); c.quadraticCurveTo(-4, -28, 14, -46); c.stroke();
        c.fillStyle = '#d9b08a'; c.beginPath(); c.arc(0, -62, 8, 0, 7); c.fill();
        c.fillStyle = '#2a1b12'; c.fillRect(-8, -66, 16, 4); c.fillRect(-7, -58, 14, 4);
        c.fillStyle = '#7a1c1c'; c.fillRect(-9, -72, 18, 6);
        c.fillStyle = '#3a2a1e'; c.fillRect(8, -48, 30, 6); c.fillStyle = '#23262c'; c.fillRect(24, -48, 22, 4);
        if (etourdi) { c.fillStyle = '#ffe08a'; for (let i = 0; i < 4; i++) { const a = J.t * 6 + i * 1.6; c.fillRect(Math.cos(a) * 14, -82 + Math.sin(a) * 3, 3, 3); } }
    } else if (k === 'taurus') {
        c.fillStyle = '#2a2420'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-34 + i * 23, -10, 11, 0, 7); c.fill(); c.fillStyle = '#7a6a4a'; c.beginPath(); c.arc(-34 + i * 23, -10, 4, 0, 7); c.fill(); c.fillStyle = '#2a2420'; }
        c.fillStyle = '#5a4a38'; c.fillRect(-48, -46, 96, 34);
        c.fillStyle = '#7a6448'; c.fillRect(-48, -46, 96, 6);
        c.fillStyle = '#9a8a66'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-40 + i * 16, -30, 2, 0, 7); c.fill(); }
        c.fillStyle = '#3a3026'; c.fillRect(-30, -66, 40, 22);
        c.fillStyle = '#c9a14a'; c.fillRect(-26, -60, 14, 8);
        c.fillStyle = '#4a4a4f'; c.fillRect(14, -80, 10, 38);
        c.fillStyle = 'rgba(230,230,230,' + (0.35 + 0.2 * Math.sin(J.t * 5)) + ')'; c.beginPath(); c.arc(19 + Math.sin(J.t * 3) * 3, -88 - (J.t * 30 % 18), 8, 0, 7); c.fill();
        c.fillStyle = '#4a4a4f'; c.fillRect(40, -44, 20, 8);
        c.fillStyle = '#b8bcc4'; c.fillRect(46, -52, 5, 34); // armoured front plate
        if (etourdi) { c.fillStyle = '#ffe08a'; for (let i = 0; i < 5; i++) { const a = J.t * 6 + i * 1.3; c.fillRect(Math.cos(a) * 30, -92 + Math.sin(a) * 4, 3, 3); } }
    } else if (k === 'sabotator') {
        c.fillStyle = '#2a1c3a'; c.fillRect(-6 + marche * 3, -22, 5, 22); c.fillRect(1 - marche * 3, -22, 5, 22);
        c.fillStyle = '#4a2a6a'; c.beginPath(); c.moveTo(-11, -24); c.lineTo(11, -24); c.lineTo(8, -50); c.lineTo(-8, -50); c.closePath(); c.fill();
        c.fillStyle = '#c9a14a'; c.fillRect(-8, -40, 16, 2);
        c.fillStyle = '#d9b08a'; c.beginPath(); c.arc(0, -56, 5.4, 0, 7); c.fill();
        c.fillStyle = '#1b1226'; c.fillRect(-7, -60, 14, 3); c.fillRect(-5, -72, 10, 13);
        c.fillStyle = '#c27cff'; c.fillRect(-5, -63, 10, 2);
        c.fillStyle = '#ffdf7a'; c.beginPath(); c.arc(-3, -56, 2.6, 0, 7); c.stroke(); // monocle
        c.save(); c.translate(10, -42); c.rotate(-0.4 + Math.sin(J.t * 3) * 0.1); c.fillStyle = 'rgba(160,255,160,0.8)'; c.fillRect(0, -6, 7, 11); c.fillStyle = '#c9a14a'; c.fillRect(1, -9, 5, 4); c.restore();
    } else if (k === 'ferreus') {
        c.fillStyle = '#4a4f58'; c.fillRect(-9 + marche * 4, -28, 8, 28); c.fillRect(1 - marche * 4, -28, 8, 28);
        c.fillStyle = '#b8bcc4'; c.fillRect(-14, -58, 28, 32);
        c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-10, -56, 5, 28);
        c.fillStyle = '#7a1c1c'; c.fillRect(-14, -30, 28, 5);
        c.fillStyle = '#9aa0a8'; c.beginPath(); c.arc(0, -66, 9, 0, 7); c.fill(); c.fillRect(-9, -66, 18, 5);
        c.fillStyle = '#1b1b1b'; c.fillRect(0, -68, 9, 2);
        c.fillStyle = '#c0392b'; c.fillRect(-2, -80, 4, 9);
        // shield
        c.fillStyle = e.mode === 'garde' ? '#8a929c' : '#6a7078'; c.fillRect(12, -64, 12, 48); c.fillStyle = '#b91c1c'; c.fillRect(15, -50, 6, 20);
        // sword
        c.save(); c.translate(6, -46); c.rotate(e.atkT > 0 || e.mode === 'fente' ? -1.1 : -0.3); c.fillStyle = '#dfe7f2'; c.fillRect(0, -2, 44, 3); c.fillStyle = '#c9a14a'; c.fillRect(-2, -4, 4, 7); c.restore();
        if (etourdi) { c.fillStyle = '#ffe08a'; for (let i = 0; i < 4; i++) { const a = J.t * 6 + i * 1.6; c.fillRect(Math.cos(a) * 14, -88 + Math.sin(a) * 3, 3, 3); } }
    } else if (k === 'horologe') {
        c.fillStyle = '#4a3a14'; c.fillRect(-55, -20, 110, 20);
        c.fillStyle = '#7a5a1c'; c.fillRect(-48, -118, 96, 100);
        c.strokeStyle = '#c9a14a'; c.lineWidth = 4; c.strokeRect(-48, -118, 96, 100);
        c.fillStyle = '#efe6c8'; c.beginPath(); c.arc(0, -68, 36, 0, 7); c.fill();
        c.strokeStyle = '#3a2a10'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(a) * 30, -68 + Math.sin(a) * 30); c.lineTo(Math.cos(a) * 35, -68 + Math.sin(a) * 35); c.stroke(); }
        const heure = J.t * 0.6;
        c.lineWidth = 3; c.beginPath(); c.moveTo(0, -68); c.lineTo(Math.cos(heure) * 22, -68 + Math.sin(heure) * 22); c.stroke();
        c.lineWidth = 2; c.beginPath(); c.moveTo(0, -68); c.lineTo(Math.cos(heure * 12) * 30, -68 + Math.sin(heure * 12) * 30); c.stroke();
        if (e.ouvert) {
            c.fillStyle = '#1b1208'; c.fillRect(-18, -92, 36, 48);
            const g = 0.6 + 0.4 * Math.sin(J.t * 8);
            c.fillStyle = 'rgba(255,' + Math.floor(120 + 80 * g) + ',60,' + g + ')'; c.beginPath(); c.arc(0, -68, 12 + g * 3, 0, 7); c.fill();
        }
        c.save(); c.translate(-38, -100); c.rotate(J.t * 1.5); c.fillStyle = '#c9a14a'; for (let i = 0; i < 8; i++) { c.rotate(0.785); c.fillRect(8, -2, 6, 4); } c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.restore();
        c.save(); c.translate(38, -100); c.rotate(-J.t * 1.5); c.fillStyle = '#c9a14a'; for (let i = 0; i < 8; i++) { c.rotate(0.785); c.fillRect(8, -2, 6, 4); } c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.restore();
        c.fillStyle = '#c9a14a'; c.fillRect(-12, -130, 24, 12);
    }
}

/* ---------- Doors and objects ---------- */

function dessinerPorte(c, d, J) {
    const px = d.tx * TS, py = d.ty * TS, h = TS * 2;
    const col = { bois: ['#7a4e24', '#5a3818'], renf: ['#4a3322', '#7a7f88'], acier: ['#7f8a96', '#4a525c'] }[d.type];
    if (d.ouverte) {
        const k = Math.min(1, d.ouvertT || 1);
        const cote = d.cote || 1;
        if (d.type === 'bois' && d.ouvertT > 0 && d.ouvertT < 1 && false) return;
        c.save();
        c.fillStyle = col[0]; c.globalAlpha = 0.9;
        c.fillRect(px + (cote > 0 ? TS - 5 : 0), py + 6 + k * 4, 5, h - 6 - k * 4);
        c.restore();
        return;
    }
    c.save();
    const sec = d.coup > 0 ? Math.sin(J.t * 80) * 2 : 0;
    c.translate(px + sec, py);
    c.fillStyle = col[0]; c.fillRect(2, 0, TS - 4, h);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 1; i < 4; i++) c.fillRect(2 + i * 7, 0, 1.5, h);
    c.fillStyle = col[1];
    if (d.type === 'bois') { c.fillRect(2, 8, TS - 4, 4); c.fillRect(2, h - 14, TS - 4, 4); }
    else { c.fillRect(2, 6, TS - 4, 6); c.fillRect(2, h - 16, TS - 4, 6); c.fillRect(2, h / 2 - 3, TS - 4, 6); c.fillStyle = '#d9d9d9'; for (let i = 0; i < 4; i++) { c.fillRect(5 + i * 7, 8, 2, 2); c.fillRect(5 + i * 7, h - 14, 2, 2); } }
    if (d.type === 'acier') { c.strokeStyle = '#d0d8e0'; c.lineWidth = 3; c.beginPath(); c.arc(TS / 2, h / 2, 7, 0, 7); c.moveTo(TS / 2 - 8, h / 2); c.lineTo(TS / 2 + 8, h / 2); c.moveTo(TS / 2, h / 2 - 8); c.lineTo(TS / 2, h / 2 + 8); c.stroke(); }
    c.fillStyle = '#e9c46a'; c.fillRect(TS - 9, h / 2 + 2, 4, 4);
    c.fillStyle = '#14100e'; c.fillRect(0, 0, 2, h); c.fillRect(TS - 2, 0, 2, h);
    c.restore();
    // door health for reinforced doors under attack
    if (d.type === 'renf' && d.pv < 3 && d.pv > 0) {
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(px + 4, py - 8, TS - 8, 4); c.fillStyle = '#e9c46a'; c.fillRect(px + 4, py - 8, (TS - 8) * d.pv / 3, 4);
    }
}

function dessinerObjet(c, o, J) {
    const x = Math.round(o.x), y = Math.round(o.y);
    const t = o.t || 0;
    if (o.k === 'cof') {
        c.fillStyle = '#6a3f1a'; c.fillRect(x - 11, y - 14, 22, 14);
        c.fillStyle = o.ouvert ? '#2a1a0a' : '#8a5a2a'; c.fillRect(x - 11, y - (o.ouvert ? 20 : 20), 22, 7);
        c.fillStyle = '#e9c46a'; c.fillRect(x - 2, y - 12, 4, 5); c.fillRect(x - 11, y - 9, 22, 2);
        if (!o.ouvert) { c.fillStyle = 'rgba(255,230,140,' + (0.4 + 0.3 * Math.sin(t * 4)) + ')'; c.fillRect(x - 1, y - 28 - Math.sin(t * 4) * 2, 2, 5); }
    } else if (o.k === 'ot') {
        c.fillStyle = o.libre ? '#7a8a9a' : '#6a6a72';
        c.fillRect(x - 6, y - 30, 12, 20); c.fillRect(x - 5, y - 10, 4, 10); c.fillRect(x + 1, y - 10, 4, 10);
        c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(x, y - 36, 5, 0, 7); c.fill();
        if (!o.libre) { c.strokeStyle = '#4a3a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 8, y - 28); c.lineTo(x + 8, y - 24); c.stroke(); c.fillStyle = '#ffe08a'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('À l’aide', x, y - 48 - Math.sin(t * 4) * 2); }
        else { c.fillStyle = '#a6ffb0'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('Merci !', x, y - 46); }
    } else if (o.k === 'soin') {
        c.fillStyle = '#f3efe0'; c.fillRect(x - 8, y - 14 - Math.sin(t * 4) * 1.5, 16, 12); c.fillStyle = '#c0392b'; c.fillRect(x - 2, y - 13 - Math.sin(t * 4) * 1.5, 4, 10); c.fillRect(x - 6, y - 9 - Math.sin(t * 4) * 1.5, 12, 3);
    } else if (o.k === 'cha') {
        c.fillStyle = '#5a4a38'; c.fillRect(x - 7, y - 14, 14, 12); c.fillStyle = '#c0392b'; c.fillRect(x - 7, y - 10, 14, 3); c.fillStyle = '#ffd84a'; c.fillRect(x - 1, y - 18, 2, 4);
    } else if (o.k === 'den' || o.k === 'piece') {
        const f = Math.abs(Math.cos(t * 4));
        c.fillStyle = '#e9c46a'; c.beginPath(); c.ellipse(x, y - 8 - (o.k === 'den' ? Math.sin(t * 4) * 2 : 0), 5 * f + 1, 5, 0, 0, 7); c.fill();
        c.fillStyle = '#fff3b0'; c.fillRect(x - 1, y - 11, 1.5, 4);
    } else if (o.k === 'pou') {
        c.fillStyle = '#e8d9b0'; c.fillRect(x - 5, y - 16, 10, 12); c.fillStyle = '#e0b48a'; c.beginPath(); c.arc(x, y - 20, 5, 0, 7); c.fill();
        c.fillStyle = '#d9304a'; c.beginPath(); c.arc(x, y - 27 - Math.sin(t * 5), 3.4, 0, 7); c.fill();
        c.fillStyle = '#2a1b12'; c.fillRect(x - 2, y - 21, 1.5, 1.5); c.fillRect(x + 1, y - 21, 1.5, 1.5);
        c.fillStyle = 'rgba(255,230,160,' + (0.2 + 0.2 * Math.sin(t * 5)) + ')'; c.beginPath(); c.arc(x, y - 18, 14, 0, 7); c.fill();
    } else if (o.k === 'ton') {
        c.fillStyle = '#7a3a1a'; c.fillRect(x - 9, y - 26, 18, 26); c.fillStyle = '#4a4f58'; c.fillRect(x - 9, y - 22, 18, 3); c.fillRect(x - 9, y - 8, 18, 3);
        c.fillStyle = '#ffd84a'; c.fillRect(x - 3, y - 18, 6, 6); c.fillStyle = '#c0392b'; c.fillRect(x - 1, y - 17, 2, 4);
    }
}

function dessinerMonde(c, J) {
    const N = J.N;
    const z = J.cam.zoom;
    c.save();
    c.scale(z, z);
    const shake = J.tremble > 0 ? (Math.random() - 0.5) * J.tremble * 0.6 : 0;
    c.translate(-Math.round(J.cam.x) + shake, -Math.round(J.cam.y) + shake);
    if (J.bakeSale.length) { cuireNiveau(J, J.bakeSale.splice(0)); }
    c.drawImage(J.cuit.cv, 0, 0);
    N.doors.forEach(d => dessinerPorte(c, d, J));
    J.objets.forEach(o => dessinerObjet(c, o, J));
    // stairs
    N.escaliers.forEach(esc => {
        const x0 = esc.xb * TS + TS / 2, y0 = esc.yb * TS, x1 = esc.xt * TS + TS / 2, y1 = esc.yt * TS;
        c.strokeStyle = 'rgba(80,60,40,0.9)'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1 - 2); c.stroke();
        c.strokeStyle = 'rgba(200,170,110,0.9)'; c.lineWidth = 2;
        for (let i = 0; i <= 8; i++) { const u = i / 8; const sx = x0 + (x1 - x0) * u, sy = y0 + (y1 - y0) * u; c.beginPath(); c.moveTo(sx - 5, sy - 1); c.lineTo(sx + 5, sy - 1); c.stroke(); }
        c.fillStyle = '#f3efe0'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
        c.fillText(esc.xt > esc.xb ? '↗' : '↖', x0, y0 - 40);
    });
    // charges
    J.charges.forEach(ch => { c.fillStyle = '#5a4a38'; c.fillRect(ch.x - 6, ch.y - 10, 12, 10); c.fillStyle = Math.floor(J.t * 8) % 2 ? '#ff3a2a' : '#7a1c1c'; c.fillRect(ch.x - 2, ch.y - 14, 4, 4); });
    J.bombes.forEach(b => { c.fillStyle = '#222'; c.beginPath(); c.arc(b.x, b.y, 5, 0, 7); c.fill(); c.fillStyle = Math.floor(J.t * 10) % 2 ? '#ff9a2a' : '#ffd84a'; c.fillRect(b.x - 1, b.y - 9, 2, 4); });
    // fallen soldiers first, then the living
    J.ennemis.filter(e => e.etat === 'mort').forEach(e => dessinerEnnemi(c, e, J));
    J.ennemis.filter(e => e.etat !== 'mort').forEach(e => dessinerEnnemi(c, e, J));
    // x-ray: marked enemies seen through the walls
    if (J.recoT > 0) {
        c.save(); c.globalAlpha = 0.6;
        J.ennemis.forEach(e => {
            if (e.etat === 'mort' || e.marque <= 0) return;
            c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; c.strokeRect(e.x - e.w / 2 - 2, e.y - e.h - 2, e.w + 4, e.h + 4);
        });
        c.restore();
    }
    J.soldats.forEach(s => { if (s.etat !== 'out') dessinerSoldat(c, s, J); });
    J.soldats.forEach(s => {
        if (s.etat === 'tombe') {
            c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(s.x - 16, s.y - 38, 32, 5);
            c.fillStyle = '#a6ffb0'; c.fillRect(s.x - 16, s.y - 38, 32 * s.rezProg, 5);
            c.fillStyle = '#ffd1c8'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText(J.diff.saignee > 0 ? Math.ceil(Math.max(0, s.saignee)) + ' s' : 'À terre', s.x, s.y - 44);
        }
        if (s.joueur !== null && s.etat === 'ok') {
            c.fillStyle = s.joueur === 0 ? '#ffe08a' : '#8ad8ff'; c.beginPath(); c.moveTo(s.x - 6, s.y - s.h - 16); c.lineTo(s.x + 6, s.y - s.h - 16); c.lineTo(s.x, s.y - s.h - 8); c.fill();
            c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('J' + (s.joueur + 1), s.x, s.y - s.h - 20);
        }
    });
    // projectiles
    J.balles.forEach(b => {
        const a = Math.atan2(b.vy, b.vx);
        c.save(); c.translate(b.x, b.y); c.rotate(a);
        if (b.gros) { c.fillStyle = b.couleur || '#e9c46a'; c.fillRect(-8, -12, 16, 14); c.fillStyle = '#fff6cf'; c.fillRect(-3, -9, 6, 8); }
        else { c.fillStyle = b.ami ? (b.crit ? '#fff08a' : '#ffe9a0') : (b.couleur || '#ff8a5a'); c.fillRect(-b.longueur / 2, -1.2, b.longueur, 2.4); if (b.trait) { c.fillStyle = '#d0d0d0'; c.fillRect(b.longueur / 2 - 3, -2.5, 3, 5); } }
        c.restore();
    });
    // effects
    J.fx.forEach(f => {
        if (f.k === 'eclat') { c.globalAlpha = Math.max(0, f.t / f.t0); c.fillStyle = f.c; c.fillRect(f.x, f.y, f.s, f.s); c.globalAlpha = 1; }
        else if (f.k === 'anneau') { const u = 1 - f.t / f.t0; c.globalAlpha = 1 - u; c.strokeStyle = f.c; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, f.r * u, 0, 7); c.stroke(); c.globalAlpha = 1; }
        else if (f.k === 'boum') {
            const u = 1 - f.t / f.t0; c.globalAlpha = Math.max(0, 1 - u);
            const g = c.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r * (0.4 + u * 0.7));
            g.addColorStop(0, '#fff4c0'); g.addColorStop(0.4, '#ffa43a'); g.addColorStop(1, 'rgba(120,30,10,0)');
            c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, f.r * (0.4 + u * 0.7), 0, 7); c.fill(); c.globalAlpha = 1;
        }
    });
    // boss attack telegraphs
    if (J.boss && J.boss.vagues) {
        J.boss.vagues.forEach(v => {
            const a = J.arene;
            c.fillStyle = v.tir ? 'rgba(255,240,170,0.85)' : 'rgba(255,80,60,' + (0.15 + 0.3 * (1 - Math.max(0, v.t) / 0.9)) + ')';
            c.fillRect(v.x - (v.tir ? 22 : 3), a.y - 420, v.tir ? 44 : 6, 420);
        });
    }
    // floating text
    J.textes.forEach(t => { c.globalAlpha = Math.max(0, Math.min(1, t.t / (t.t0 * 0.5))); c.fillStyle = '#14100e'; c.font = 'bold 13px Georgia, serif'; c.textAlign = 'center'; c.fillText(t.txt, t.x + 1, t.y + 1); c.fillStyle = t.c; c.fillText(t.txt, t.x, t.y); c.globalAlpha = 1; });
    c.restore();
}

/* ---------- HUD ---------- */

function cadre(c, x, y, w, h, fond) {
    c.fillStyle = fond || 'rgba(14,12,20,0.72)'; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(233,196,106,0.55)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function dessinerHud(c, J) {
    c.textAlign = 'left';
    // squad cards
    J.soldats.forEach((s, i) => {
        const x = 54 + i * 116, y = 8, cl = CLASSES[s.cls];
        cadre(c, x, y, 112, 42, s.joueur !== null && s.etat === 'ok' ? 'rgba(40,34,10,0.82)' : null);
        c.fillStyle = cl.couleur; c.fillRect(x + 4, y + 4, 22, 16);
        c.fillStyle = '#14100e'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText(cl.sigle, x + 15, y + 16);
        c.fillStyle = '#f3efe0'; c.font = '11px Georgia, serif'; c.textAlign = 'left'; c.fillText(s.nom, x + 30, y + 15);
        c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x + 4, y + 24, 104, 6);
        const k = Math.max(0, s.pv / s.pvMax);
        c.fillStyle = s.etat !== 'ok' ? '#6a2a2a' : k > 0.5 ? '#6fcf6a' : k > 0.25 ? '#e0b53a' : '#e05a3a'; c.fillRect(x + 4, y + 24, 104 * k, 6);
        c.fillStyle = '#d6cfae'; c.font = '10px sans-serif';
        const rech = s.rechT > 0 ? 'rech.' : s.mag + '/' + s.st.mag;
        c.fillText(rech, x + 4, y + 39);
        // special readiness
        const prete = s.specT <= 0;
        c.fillStyle = prete ? '#ffe08a' : '#6a6a72'; c.fillRect(x + 54, y + 33, 54 * (prete ? 1 : 1 - s.specT / s.st.cd), 5);
        c.fillStyle = '#14100e'; c.fillRect(x + 54, y + 33, 54, 0);
        if (s.joueur !== null) { c.fillStyle = s.joueur === 0 ? '#ffe08a' : '#8ad8ff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'right'; c.fillText('J' + (s.joueur + 1), x + 108, y + 15); c.textAlign = 'left'; }
        if (s.etat === 'tombe') { c.fillStyle = 'rgba(120,20,20,0.55)'; c.fillRect(x, y, 112, 42); c.fillStyle = '#ffd1c8'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('À TERRE', x + 56, y + 27); c.textAlign = 'left'; }
        if (s.etat === 'out') { c.fillStyle = 'rgba(0,0,0,0.65)'; c.fillRect(x, y, 112, 42); c.fillStyle = '#9a9a9a'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('HORS DE COMBAT', x + 56, y + 27); c.textAlign = 'left'; }
    });
    // order and supplies
    const ord = ORDRES[J.ordre];
    cadre(c, VUE_W - 190, 8, 182, 42);
    c.fillStyle = '#e9c46a'; c.font = 'bold 12px Georgia, serif'; c.textAlign = 'left'; c.fillText('Ordre : ' + ord.nom, VUE_W - 184, 24);
    c.fillStyle = '#d6cfae'; c.font = '11px sans-serif';
    c.fillText('Trousses ' + J.stock.soins + '   Charges ' + J.stock.charges, VUE_W - 184, 38);
    c.fillText('Deniers ' + (J.profil.deniers + J.stats.deniers), VUE_W - 184, 48);
    // minimap
    const N = J.N, mw = 168, mh = Math.max(34, Math.round(N.H / N.W * mw * 1.0));
    const mx = VUE_W - mw - 10, my = 56, ex = mw / (N.W * TS), ey = mh / (N.H * TS);
    cadre(c, mx - 3, my - 3, mw + 6, mh + 6, 'rgba(14,12,20,0.6)');
    N.rooms.forEach(r => {
        const vivants = J.ennemis.some(e => e.etat !== 'mort' && e.room === r.id);
        const top = r.ouvert ? (r.floorRow - 6) : r.topRow;
        c.fillStyle = vivants ? 'rgba(200,90,70,0.55)' : 'rgba(110,170,120,0.5)';
        c.fillRect(mx + r.x0 * TS * ex, my + top * TS * ey, r.w * TS * ex - 0.5, (r.floorRow - top) * TS * ey - 0.5);
    });
    N.doors.forEach(d => { c.fillStyle = d.ouverte ? 'rgba(255,255,255,0.25)' : d.type === 'acier' ? '#9fb4c8' : d.type === 'renf' ? '#c98a3a' : '#a06a30'; c.fillRect(mx + d.tx * TS * ex, my + d.ty * TS * ey, Math.max(1.5, TS * ex), Math.max(2, 2 * TS * ey)); });
    J.soldats.forEach(s => { if (s.etat === 'ok') { c.fillStyle = s.joueur !== null ? '#ffe08a' : '#6fb7ff'; c.fillRect(mx + s.x * ex - 1.5, my + (s.y - 20) * ey - 1.5, 3, 3); } });
    if (J.boss && J.boss.etat !== 'mort') { c.fillStyle = '#ff3a2a'; c.fillRect(mx + J.boss.x * ex - 2, my + (J.boss.y - 20) * ey - 2, 4, 4); }
    // boss bar
    if (J.bossActif && J.boss && J.boss.etat !== 'mort') {
        const b = J.boss, w = 460, x = (VUE_W - w) / 2, y = VUE_H - 38;
        cadre(c, x - 6, y - 20, w + 12, 36);
        c.fillStyle = '#ffd1c8'; c.font = 'bold 13px Georgia, serif'; c.textAlign = 'center'; c.fillText(b.def.nom, VUE_W / 2, y - 6);
        c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(x, y, w, 9);
        c.fillStyle = b.mode === 'etourdi' || b.ouvert ? '#ffe08a' : '#c0392b'; c.fillRect(x, y, w * Math.max(0, b.pv / b.pvMax), 9);
        c.textAlign = 'left';
    }
    // mission title
    if (J.t < 4.5) {
        const a = J.t < 3.5 ? 1 : (4.5 - J.t);
        c.globalAlpha = a;
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(0, 190, VUE_W, 96);
        c.fillStyle = '#e9c46a'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.fillText(J.mission.titre, VUE_W / 2, 238);
        c.fillStyle = '#f3efe0'; c.font = 'italic 17px Georgia, serif'; c.fillText(J.mission.sous + ' : ' + J.mission.objectif, VUE_W / 2, 268);
        c.globalAlpha = 1;
    }
    if (J.banniere) {
        const a = Math.min(1, J.banniere.t / 0.6);
        c.globalAlpha = a; c.fillStyle = 'rgba(40,0,0,0.6)'; c.fillRect(0, 150, VUE_W, 74);
        c.fillStyle = '#ff9c8a'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText(J.banniere.txt, VUE_W / 2, 198);
        c.globalAlpha = 1;
    }
    if (J.indice && J.indice.t > 0) {
        c.fillStyle = 'rgba(14,12,20,0.78)'; c.fillRect(VUE_W / 2 - 250, VUE_H - 96, 500, 28);
        c.fillStyle = '#f3efe0'; c.font = '14px Georgia, serif'; c.textAlign = 'center'; c.fillText(J.indice.txt, VUE_W / 2, VUE_H - 77);
    }
    if (J.etat === 'tousTombes') {
        c.fillStyle = 'rgba(80,0,0,' + Math.min(0.5, J.finT * 0.4) + ')'; c.fillRect(0, 0, VUE_W, VUE_H);
    }
    c.textAlign = 'left';
}

function dessinerJeu() {
    const c = vue.ctx;
    if (!jeu) { c.fillStyle = '#10121c'; c.fillRect(0, 0, VUE_W, VUE_H); return; }
    jeu.vue = { w: VUE_W, h: VUE_H };
    if (!jeu.cuit) cuireNiveau(jeu);
    dessinerCiel(c, jeu, jeu.cam);
    dessinerMonde(c, jeu);
    dessinerHud(c, jeu);
}
