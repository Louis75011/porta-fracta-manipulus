"use strict";

/*
 * Simulation of a mission: physics, soldiers, combat, doors, objects, camera. No drawing here (rendu.js) and no
 * keyboard reading (entrees.js gives one input object per human player).
 */

const GRAV = 1500, VCHUTE = 950;
const W_SOLDAT = 20, H_SOLDAT = 52, H_ACCROUPI = 34;
const PORTEE_BRUIT = 560;

let jeu = null;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hasard = (a, b) => a + Math.random() * (b - a);
const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const signe = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
const entier = (a, b) => Math.floor(hasard(a, b + 1));

/* ---------- Mission set-up ---------- */

function creerMission(id, profil, opts) {
    const o = Object.assign({ joueurs: 1, diff: 'normal', assist: true, robot: false, escouade: null }, opts || {});
    const mission = missionParId(id);
    const N = construireNiveau(mission);
    const nav = construireNav(N);
    const J = {
        mission, N, nav, id, diffNom: o.diff, diff: DIFFICULTES[o.diff] || DIFFICULTES.normal, assist: o.assist, robot: o.robot,
        t: 0, tempsEcoule: 0, pause: false, ralenti: 0, tremble: 0, recoT: 0,
        soldats: [], ennemis: [], balles: [], bombes: [], charges: [], fx: [], objets: [], textes: [],
        humains: [], ordre: 'suivre', champs: {}, navSale: false, bakeSale: [],
        hpCaisse: new Map(), barSet: new Set(),
        stock: { soins: profil.stock.soins, charges: profil.stock.charges },
        stats: { tues: 0, portes: 0, captifs: 0, captifsTotal: 0, poupee: false, tombes: 0, deniers: 0, coffres: 0, replis: 0, depenseSoins: 0 },
        etat: 'jeu', finT: 0, bossActif: false, bossMort: false, bossRef: null, point: N.points[0], pointsAtteints: new Set([0]),
        indice: null, lastBruitT: 0, profil
    };
    jeu = J;
    N.barricades.forEach(b => J.barSet.add(b.y * N.W + b.x));
    for (let i = 0; i < N.tiles.length; i++) if (N.tiles[i] === T_CAISSE) J.hpCaisse.set(i, J.barSet.has(i) ? 120 : 22);
    N.doors.forEach(d => { d.ouverte = false; d.pv = d.type === 'bois' ? 1 : d.type === 'renf' ? 3 : 8; d.ouvertT = 0; d.coup = 0; d.lent = 0; });

    /* soldiers */
    const liste = o.escouade || profil.escouade.slice();
    liste.forEach((cl, i) => {
        const sd = profil.soldats[cl];
        if (!sd) return;
        const s = creerSoldat(J, sd, i);
        J.soldats.push(s);
    });
    /* humans: one or two, taking the first soldiers */
    const n = Math.min(o.joueurs, J.soldats.length);
    for (let i = 0; i < n; i++) {
        const pref = profil.options && profil.options.soldatJ2 && i === 1 ? J.soldats.find(s => s.cls === profil.options.soldatJ2) : null;
        const s = pref || J.soldats.filter(q => !J.humains.some(h => h.soldat === q))[0];
        J.humains.push({ slot: i, soldat: s });
        s.joueur = i;
    }
    if (o.robot) J.humains = [];

    /* enemies and objects */
    N.ennemis.forEach(e => J.ennemis.push(creerEnnemi(J, e)));
    N.objets.forEach(ob => {
        const it = { k: ob.k, x: ob.x * TS + TS / 2, y: ob.y * TS, room: ob.room, pris: false, t: Math.random() * 6 };
        if (ob.k === 'ton') { it.pv = 14; it.blocage = true; }
        if (ob.k === 'ot') { it.libre = false; J.stats.captifsTotal++; }
        if (ob.k === 'cof') it.ouvert = false;
        J.objets.push(it);
    });
    if (N.bossRoom) {
        const r = N.bossRoom;
        J.arene = { x0: r.x0 * TS, x1: (r.x1 + 1) * TS, y: r.floorRow * TS, top: (r.tall ? r.floorRow - 9 : r.ouvert ? r.floorRow - 14 : r.floorRow - 4) * TS, room: r.id };
        J.boss = creerBoss(J, N.bossRoom.boss);
        J.ennemis.push(J.boss);
        J.bossRef = J.boss;
    }
    J.cam = { x: N.depart.x - 480, y: N.depart.y - 400, zoom: 1, vx: 0 };
    majCamera(J, 1, true);
    J.baseXp = J.soldats.map(s => s.sd.xp);
    return J;
}

const NOMS_SOLDATS = {
    fusilier: 'Maximilien', eclaireur: 'Hugues', sapeur: 'Gaspard', aumonier: 'Frère Anselme'
};

function creerSoldat(J, sd, rang) {
    const st = statsDe(sd);
    const N = J.N;
    const cl = CLASSES[sd.classe];
    return {
        type: 'soldat', cls: sd.classe, sd, st, nom: NOMS_SOLDATS[sd.classe], tenue: sd.tenue || cl.tenue, rang,
        x: N.depart.x + rang * 22, y: N.depart.y, vx: 0, vy: 0, w: W_SOLDAT, h: H_SOLDAT, face: 1, sol: false, coyote: 0, tampon: 0, dropT: 0,
        pv: st.pv, pvMax: st.pv, mag: st.mag, rechT: 0, tirT: 0, coupT: 0, coupAnim: 0, specT: 0, specAnim: 0, flash: 0, recul: 0,
        etat: 'ok', saignee: 0, rezProg: 0, escalier: null, joueur: null, crouch: false, invul: 0, bouclierT: 0, chargeT: 0,
        hit: 0, soinT: 0, regenAcc: 0, marcheT: 0, angle: 0, vise: 0, openT: 0, openDoor: -1,
        kills: 0, xpGagne: 0, ia: { but: null, t: 0, cibleT: 0, ordreT: 0 }, tombes: 0
    };
}

function creerEnnemi(J, e) {
    const def = ENNEMIS[e.k];
    const d = J.diff;
    const h = def.h;
    return {
        type: 'ennemi', t: e.k, def, x: e.x * TS + TS / 2, y: e.y * TS, vx: 0, vy: 0, w: def.w, h, face: Math.random() < 0.5 ? -1 : 1,
        pv: Math.round(def.pv * d.pv), pvMax: Math.round(def.pv * d.pv), sol: false, etat: e.mural ? 'garde' : 'veille', room: e.room,
        home: { x: e.x * TS + TS / 2, y: e.y * TS }, alerteT: 0, vuT: 0, tirT: hasard(0.2, 1), stun: 0, atkT: 0, flash: 0, rafale: 0, marque: 0,
        visee: 0, mural: Boolean(e.mural), patrouille: Math.random() * 6, dropT: 0, bouclierBrise: 0, saut: 0, reaction: 0, lancerT: hasard(0.5, 2.5)
    };
}

/* ---------- Tiles and collisions ---------- */

function tuileEn(J, tx, ty) {
    const N = J.N;
    if (tx < 0 || ty < 0 || tx >= N.W || ty >= N.H) return T_SOL;
    return N.tiles[ty * N.W + tx];
}

function porteFermeeEn(J, tx, ty) {
    const N = J.N;
    if (tx < 0 || ty < 0 || tx >= N.W || ty >= N.H) return null;
    const id = N.doorAt[ty * N.W + tx];
    if (id < 0) return null;
    const d = N.doors[id];
    return d.ouverte ? null : d;
}

function bloqueTuile(J, tx, ty) {
    const t = tuileEn(J, tx, ty);
    if (t === T_SOL || t === T_VERRE || t === T_CAISSE) return true;
    return Boolean(porteFermeeEn(J, tx, ty));
}

/* True when the rectangle touches no solid, glass, crate or closed door. */
function rectLibre(J, x0, y0, x1, y1) {
    const tx0 = Math.floor(x0 / TS), tx1 = Math.floor((x1 - 0.001) / TS);
    const ty0 = Math.floor(y0 / TS), ty1 = Math.floor((y1 - 0.001) / TS);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (bloqueTuile(J, tx, ty)) return false;
    return true;
}

function deplacer(J, c, dt) {
    const hw = c.w / 2;
    /* horizontal */
    const nx = c.x + c.vx * dt;
    if (Math.abs(c.vx) > 0.01) {
        if (rectLibre(J, nx - hw, c.y - c.h + 0.01, nx + hw, c.y - 0.01)) c.x = nx;
        else {
            let monte = false;
            if (c.sol && !c.sansMarche) {
                for (let lift = 4; lift <= TS + 3; lift += 4) {
                    if (rectLibre(J, nx - hw, c.y - lift - c.h + 0.01, nx + hw, c.y - lift - 0.01)) { c.y -= lift; c.x = nx; monte = true; break; }
                }
            }
            if (!monte) { c.vx = 0; c.bute = true; }
        }
    }
    /* vertical */
    c.vy = Math.min(VCHUTE, c.vy + GRAV * dt * (c.gravite === undefined ? 1 : c.gravite));
    const ny = c.y + c.vy * dt;
    const surSol = c.sol;
    c.sol = false;
    if (c.vy >= 0) {
        const tx0 = Math.floor((c.x - hw) / TS), tx1 = Math.floor((c.x + hw - 0.001) / TS);
        const r0 = Math.floor((c.y - 0.001) / TS), r1 = Math.floor(ny / TS);
        let top = null;
        for (let r = Math.max(r0, 0); r <= r1 && top === null; r++) {
            const hautTuile = r * TS;
            if (hautTuile < c.y - 0.6) continue;
            for (let tx = tx0; tx <= tx1; tx++) {
                const t = tuileEn(J, tx, r);
                if (t === T_SOL || t === T_VERRE || t === T_CAISSE || (t === T_PLAT && c.dropT <= 0)) { top = hautTuile; break; }
            }
        }
        if (top !== null && ny >= top - 0.001) { c.y = top; c.vy = 0; c.sol = true; }
        else c.y = ny;
    } else {
        if (rectLibre(J, c.x - hw, ny - c.h, c.x + hw, c.y - c.h + 0.01)) c.y = ny;
        else c.vy = 0;
    }
    if (c.dropT > 0) c.dropT -= dt;
    if (surSol && !c.sol && c.vy >= 0) c.coyote = 0.09;
    if (c.y > J.N.H * TS + 200) { c.y = J.N.H * TS - 100; c.pv = 0; }
}

/* Line of sight between two points: walls, crates and closed doors block, glass does not. */
function ligneLibre(J, x1, y1, x2, y2, caisses) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.ceil(d / 10));
    for (let i = 1; i < n; i++) {
        const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
        const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
        const t = tuileEn(J, tx, ty);
        if (t === T_SOL) return false;
        if (t === T_CAISSE && !(caisses && !J.barSet.has(ty * J.N.W + tx))) return false;
        if (porteFermeeEn(J, tx, ty)) return false;
    }
    return true;
}

/* Counts what stands between two points: walls and closed doors. */
function obstacles(J, x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(1, Math.ceil(d / 12));
    let murs = 0, portes = 0, lastDoor = -2;
    for (let i = 1; i < n; i++) {
        const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n;
        const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
        const t = tuileEn(J, tx, ty);
        const door = porteFermeeEn(J, tx, ty);
        if (door) { if (lastDoor !== door.id) portes++; lastDoor = door.id; } else if (t === T_SOL) murs++;
    }
    return { murs, portes };
}

function salleIdx(J, px, py) {
    const N = J.N;
    const tx = Math.floor(px / TS), ty = Math.floor((py - 4) / TS);
    if (tx >= 0 && ty >= 0 && tx < N.W && ty < N.H) {
        const b = N.bg[ty * N.W + tx];
        if (b) return b - 1;
    }
    for (const r of N.rooms) {
        if ((r.ouvert || r.roof) && tx >= r.x0 && tx <= r.x1 && ty <= r.floorRow && ty >= r.floorRow - 14) return r.id;
    }
    return -1;
}

function casserTuile(J, tx, ty) {
    const N = J.N;
    if (tx < 0 || ty < 0 || tx >= N.W || ty >= N.H) return;
    const i = ty * N.W + tx;
    const t = N.tiles[i];
    if (t !== T_VERRE && t !== T_CAISSE) return;
    N.tiles[i] = T_AIR;
    J.hpCaisse.delete(i);
    J.barSet.delete(i);
    J.bakeSale.push([tx, ty]);
    J.navSale = true;
    const px = tx * TS + TS / 2, py = ty * TS + TS / 2;
    if (t === T_VERRE) { fxEclats(J, px, py, '#bfe3f2', 10); sonJeu('verre'); } else { fxEclats(J, px, py, '#9b6a3a', 8); sonJeu('caisse'); }
}

/* ---------- Effects ---------- */

function fxEclats(J, x, y, couleur, n, force) {
    const f = force || 160;
    for (let i = 0; i < n; i++) {
        J.fx.push({ k: 'eclat', x, y, vx: hasard(-f, f), vy: hasard(-f * 1.2, -20), t: hasard(0.3, 0.7), t0: 0.7, c: couleur, g: 700, s: hasard(2, 4) });
    }
}
function fxAnneau(J, x, y, r, couleur, duree) { J.fx.push({ k: 'anneau', x, y, r, t: duree || 0.4, t0: duree || 0.4, c: couleur }); }
function popup(J, texte, x, y, couleur) { J.textes.push({ txt: texte, x, y, c: couleur || '#fff6cf', t: 1.1, t0: 1.1 }); }
function secousse(J, v) { J.tremble = Math.max(J.tremble, v); }
function sonJeu(nom, a, b) { if (typeof audio !== 'undefined' && audio.sfx) audio.sfx(nom, a, b); }

/* ---------- Soldiers ---------- */

function vivants(J) { return J.soldats.filter(s => s.etat === 'ok'); }
function ennemisVivants(J) { return J.ennemis.filter(e => e.etat !== 'mort'); }

function majEscalierSoldat(J, s, dt) {
    const e = s.escalier;
    const esc = J.N.escaliers[e.id];
    e.t += dt / 0.62;
    const a = e.sens > 0 ? { x: esc.xb, y: esc.yb } : { x: esc.xt, y: esc.yt };
    const b = e.sens > 0 ? { x: esc.xt, y: esc.yt } : { x: esc.xb, y: esc.yb };
    const k = clamp(e.t, 0, 1);
    s.x = (a.x + (b.x - a.x) * k) * TS + TS / 2;
    s.y = (a.y + (b.y - a.y) * k) * TS;
    s.vx = 0; s.vy = 0; s.sol = true;
    s.face = signe((esc.xt - esc.xb) * e.sens) || s.face;
    s.marcheT += dt * 8;
    if (e.t >= 1) { s.escalier = null; s.invul = Math.max(s.invul, 0.1); }
}

/* A soldier near the foot (up) or top (down) of a stair takes it. */
function tenterEscalier(J, s, haut, bas) {
    if (s.escalier || !s.sol) return false;
    for (const esc of J.N.escaliers) {
        const pb = { x: esc.xb * TS + TS / 2, y: esc.yb * TS }, pt = { x: esc.xt * TS + TS / 2, y: esc.yt * TS };
        if (haut && Math.abs(s.x - pb.x) < 22 && Math.abs(s.y - pb.y) < 6) { s.escalier = { id: esc.id, t: 0, sens: 1 }; sonJeu('pas'); return true; }
        if (bas && Math.abs(s.x - pt.x) < 22 && Math.abs(s.y - pt.y) < 6) { s.escalier = { id: esc.id, t: 0, sens: -1 }; sonJeu('pas'); return true; }
    }
    return false;
}

/* Quick aim assist: the best visible enemy in front of the soldier. */
function cibleAssist(J, s, base) {
    let meilleur = null, score = 1e9;
    const ex = s.x, ey = s.y - s.h * 0.62;
    J.ennemis.forEach(e => {
        if (e.etat === 'mort' || e.mural && false) return;
        const cx = e.x, cy = e.y - e.h * 0.5;
        const d = Math.hypot(cx - ex, cy - ey);
        if (d > s.st.portee) return;
        const a = Math.atan2(cy - ey, cx - ex);
        let diff = Math.abs(Math.atan2(Math.sin(a - base), Math.cos(a - base)));
        if (diff > 0.75) return;
        if (!ligneLibre(J, ex, ey, cx, cy)) return;
        const sc = d * 0.01 + diff * 6;
        if (sc < score) { score = sc; meilleur = { a, e }; }
    });
    return meilleur;
}

function angleDeTir(J, s, inp) {
    const f = s.face >= 0 ? 0 : Math.PI;
    if (inp.stick) { s.face = Math.cos(inp.stick) >= 0 ? 1 : -1; return inp.stick; }
    if (inp.vise < 0) return s.face > 0 ? (inp.dx ? -Math.PI / 4 : -Math.PI / 2) : (inp.dx ? -3 * Math.PI / 4 : -Math.PI / 2);
    if (inp.vise > 0) return s.face > 0 ? (s.sol ? Math.PI / 4 : Math.PI / 2) : (s.sol ? 3 * Math.PI / 4 : Math.PI / 2);
    if (J.assist || inp.assist) {
        const c = cibleAssist(J, s, f);
        if (c) { s.face = Math.cos(c.a) >= 0 ? 1 : -1; return c.a; }
    }
    return f;
}

function tirerSoldat(J, s, angle) {
    const st = s.st, arme = st.arme;
    if (s.rechT > 0 || s.tirT > 0 || s.etat !== 'ok') return false;
    if (s.mag <= 0) { recharger(J, s); return false; }
    s.mag--;
    s.tirT = 1 / st.cad;
    s.flash = 0.06; s.recul = 0.08;
    s.angle = angle;
    const mx = s.x + Math.cos(angle) * 16, my = s.y - s.h * 0.62 + Math.sin(angle) * 16;
    for (let i = 0; i < arme.nb; i++) {
        const a = angle + (Math.random() - 0.5) * 2 * st.disp;
        const crit = Math.random() < st.crit ? 2 : 1;
        J.balles.push({
            x: mx, y: my, vx: Math.cos(a) * arme.vit, vy: Math.sin(a) * arme.vit, deg: st.deg * crit, ami: true, src: s,
            vie: st.portee / arme.vit, longueur: 10, crit: crit > 1, pierce: 0
        });
    }
    sonJeu(arme.nb > 1 ? 'tromblon' : 'tir');
    bruit(J, s.x, s.y - 20, PORTEE_BRUIT, s);
    if (s.mag <= 0) recharger(J, s);
    return true;
}

function recharger(J, s) {
    if (s.rechT > 0 || s.mag >= s.st.mag) return;
    s.rechT = s.st.rech;
    sonJeu('recharge');
}

/* Noise wakes enemies. */
function bruit(J, x, y, r, source) {
    J.ennemis.forEach(e => {
        if (e.etat === 'mort' || e.etat === 'garde' && false) return;
        if (e.etat !== 'veille') return;
        const d = Math.hypot(e.x - x, (e.y - 20) - y);
        if (d > r) return;
        const ob = obstacles(J, x, y, e.x, e.y - 20);
        let eff = d;
        if (ob.murs > 0) eff = d * 4; else if (ob.portes > 0) eff = d * 2.2;
        if (eff < r) alerter(J, e, source, 0.25 + eff / r * 0.6);
    });
}

function alerter(J, e, source, delai) {
    if (e.etat === 'mort') return;
    if (e.etat === 'veille' || e.etat === 'garde') {
        e.etat = 'alerte';
        e.reaction = (delai || 0.3) * J.diff.reac;
        e.cible = source && source.type === 'soldat' ? source : null;
        // the whole room wakes up with him
        J.ennemis.forEach(q => {
            if (q !== e && q.room === e.room && (q.etat === 'veille' || q.etat === 'garde')) { q.etat = 'alerte'; q.reaction = (delai || 0.3) * J.diff.reac + hasard(0, 0.4); q.cible = e.cible; }
        });
    }
}

/* ---------- Kick, charge and the specials ---------- */

function porteDevant(J, s, portee) {
    const N = J.N;
    const tx = Math.floor((s.x + s.face * (portee || 26)) / TS);
    const ty0 = Math.floor((s.y - 8) / TS), ty1 = Math.floor((s.y - s.h + 4) / TS);
    for (let ty = ty1; ty <= ty0; ty++) {
        const d = porteFermeeEn(J, tx, ty);
        if (d) return d;
    }
    // also the tile right at the body
    const tx2 = Math.floor((s.x + s.face * (W_SOLDAT / 2 + 4)) / TS);
    for (let ty = ty1; ty <= ty0; ty++) { const d = porteFermeeEn(J, tx2, ty); if (d) return d; }
    return null;
}

function ouvrirPorte(J, d, mode, par) {
    if (d.ouverte) return;
    d.ouverte = true; d.ouvertT = 0.01;
    const cx = d.tx * TS + TS / 2, cy = (d.ty + 1) * TS;
    d.cote = par ? signe(d.tx * TS + TS / 2 - par.x) || 1 : 1;
    if (mode === 'doux') { sonJeu('porte_douce'); return; }
    sonJeu(mode === 'explosif' ? 'explosion' : 'porte');
    fxEclats(J, cx, cy - 20, '#8a5a2b', 14, 220);
    secousse(J, mode === 'explosif' ? 9 : 5);
    if (par && par.type === 'soldat') {
        J.stats.portes++;
        J.ralenti = Math.max(J.ralenti, 0.35);
        popup(J, 'ENFONCÉE !', cx, cy - 60, '#ffd479');
    }
    // the breach stuns everyone close to the door
    J.ennemis.forEach(e => {
        if (e.etat === 'mort') return;
        if (Math.abs(e.x - cx) < 120 && Math.abs((e.y - 20) - (cy - 30)) < 70) {
            e.stun = Math.max(e.stun, mode === 'explosif' ? 2.2 : 1.7);
            e.vx += signe(e.x - (par ? par.x : cx)) * 160;
            if (e.etat === 'veille' || e.etat === 'garde') { e.etat = 'alerte'; e.cible = par && par.type === 'soldat' ? par : null; e.reaction = 0; }
            if (par && par.type === 'soldat') popup(J, 'ÉTOURDI', e.x, e.y - e.h - 6, '#ffe08a');
        }
    });
    bruit(J, cx, cy - 30, 520, par);
    J.navSale = true;
}

function coupSurPorte(J, s, d, force) {
    if (d.type === 'acier' && !force) { sonJeu('acier'); popup(J, 'ACIER', d.tx * TS, (d.ty) * TS - 6, '#c9d3df'); return; }
    d.pv -= (force || 1) * s.st.coup;
    d.coup = 0.25;
    if (d.pv <= 0.05 || d.type === 'bois') { ouvrirPorte(J, d, 'coup', s); return; }
    sonJeu('coup_porte');
    secousse(J, 2);
    popup(J, d.pv > 1.5 ? 'ÇA CÈDE…' : 'ENCORE !', d.tx * TS, d.ty * TS - 6, '#ffe08a');
}

function coupDePied(J, s) {
    if (s.coupT > 0 || s.etat !== 'ok' || s.escalier) return;
    s.coupT = 0.46; s.coupAnim = 0.22;
    const d = porteDevant(J, s, 30);
    if (d) { coupSurPorte(J, s, d); return; }
    // enemies in front
    let touche = false;
    J.ennemis.forEach(e => {
        if (e.etat === 'mort') return;
        const dx = (e.x - s.x) * s.face;
        if (dx < -4 || dx > 38 + e.w / 2) return;
        if (Math.abs(e.y - s.y) > 46) return;
        touche = true;
        const deg = 16 * s.st.coup;
        degatsEnnemi(J, e, deg, s, { kick: true, knock: 220 * s.face, stun: 0.9 });
    });
    // crates, glass and barrels
    const tx = Math.floor((s.x + s.face * 24) / TS);
    for (let ty = Math.floor((s.y - 40) / TS); ty <= Math.floor((s.y - 4) / TS); ty++) {
        const t = tuileEn(J, tx, ty);
        if (t === T_VERRE) { casserTuile(J, tx, ty); touche = true; }
        else if (t === T_CAISSE && !J.barSet.has(ty * J.N.W + tx)) {
            const i = ty * J.N.W + tx;
            const hp = (J.hpCaisse.get(i) || 22) - 14 * s.st.coup;
            if (hp <= 0) casserTuile(J, tx, ty); else J.hpCaisse.set(i, hp);
            touche = true;
        }
    }
    J.objets.forEach(o => { if (o.k === 'ton' && !o.pris && Math.abs(o.x - s.x - s.face * 20) < 24 && Math.abs(o.y - s.y) < 40) { o.pv = 0; touche = true; } });
    sonJeu(touche ? 'coup' : 'coup_vide');
}

function chargeSoldat(J, s) {
    s.chargeT = 0.4; s.invul = Math.max(s.invul, 0.5); s.specT = s.st.cd; s.specAnim = 0.4; s.chargeTouches = new Set();
    sonJeu('charge');
}

function reperage(J, s) {
    s.specT = s.st.cd; s.specAnim = 0.5;
    J.recoT = 5 * s.st.reco;
    J.ennemis.forEach(e => {
        if (e.etat === 'mort') return;
        if (Math.hypot(e.x - s.x, e.y - s.y) < 760) { e.marque = 6 * s.st.reco; e.vu = 6 * s.st.reco; }
    });
    fxAnneau(J, s.x, s.y - 28, 220, '#ffe08a', 0.6);
    sonJeu('reco');
    popup(J, 'REPÉRAGE', s.x, s.y - 70, '#ffe08a');
}

function explosifSapeur(J, s) {
    if (J.stock.charges <= 0) { popup(J, 'PLUS DE CHARGES', s.x, s.y - 66, '#ff9c8a'); sonJeu('vide'); return false; }
    const d = porteDevant(J, s, 40);
    J.stock.charges--;
    s.specT = s.st.cd; s.specAnim = 0.4;
    if (d) {
        J.charges.push({ x: d.tx * TS + TS / 2 - s.face * 6, y: (d.ty + 1) * TS - 10, t: 1.1, door: d, par: s, rayon: 100 * s.st.rayon, deg: 70 * s.st.boum });
        popup(J, 'CHARGE POSÉE', s.x, s.y - 66, '#ffd479');
    } else {
        J.bombes.push({ x: s.x + s.face * 12, y: s.y - 36, vx: s.face * 270 + s.vx * 0.3, vy: -320, t: 1.2, par: s, ami: true, rayon: 90 * s.st.rayon, deg: 60 * s.st.boum, rebond: 0 });
    }
    sonJeu('pose');
    return true;
}

function benediction(J, s) {
    s.specT = s.st.cd; s.specAnim = 0.6;
    const r = 300;
    J.soldats.forEach(a => {
        if (a.etat === 'out') return;
        if (Math.hypot(a.x - s.x, a.y - s.y) > r) return;
        if (a.etat === 'tombe') { relever(J, a, s, 0.4); return; }
        a.pv = Math.min(a.pvMax, a.pv + a.pvMax * 0.35 * s.st.soin);
        a.bouclierT = 5 * s.st.bouclier;
        a.regenAllies = s.st.regenAllies;
        popup(J, '+' + Math.round(a.pvMax * 0.35 * s.st.soin), a.x, a.y - a.h - 8, '#a6ffb0');
    });
    fxAnneau(J, s.x, s.y - 26, r, '#f7e08a', 0.7);
    sonJeu('benediction');
}

function relever(J, a, par, ratio) {
    a.etat = 'ok'; a.pv = Math.max(1, Math.round(a.pvMax * (ratio || 0.35))); a.saignee = 0; a.rezProg = 0; a.invul = 1.2;
    popup(J, 'DEBOUT !', a.x, a.y - a.h - 8, '#a6ffb0');
    sonJeu('releve');
}

function utiliserSpecial(J, s) {
    if (s.specT > 0 || s.etat !== 'ok' || s.escalier) return;
    const sp = CLASSES[s.cls].special;
    if (sp === 'charge') chargeSoldat(J, s);
    else if (sp === 'reco') reperage(J, s);
    else if (sp === 'explosif') explosifSapeur(J, s);
    else if (sp === 'benediction') benediction(J, s);
}

/* ---------- Damage ---------- */

function degatsSoldat(J, s, d, src) {
    if (s.etat !== 'ok' || s.invul > 0) return;
    if (s.esquive === undefined) s.esquive = 0;
    if (s.st.esquive && Math.random() < s.st.esquive) { popup(J, 'ESQUIVE', s.x, s.y - s.h - 6, '#cde6ff'); return; }
    let dmg = d * (1 - s.st.red);
    if (s.bouclierT > 0) dmg *= 0.72;
    s.pv -= dmg; s.hit = 0.18;
    if (dmg >= 1) popup(J, String(Math.round(dmg)), s.x, s.y - s.h - 4, '#ffb4a8');
    sonJeu('touche');
    if (s.pv <= 0) {
        s.pv = 0; s.etat = 'tombe'; s.saignee = J.diff.saignee || 0; s.rezProg = 0; s.vx = 0; s.escalier = null;
        s.chargeT = 0; s.tombes++; J.stats.tombes++;
        popup(J, 'À TERRE', s.x, s.y - s.h - 10, '#ff8a7a');
        sonJeu('tombe');
        if (J.soldats.every(q => q.etat !== 'ok')) J.etat = J.etat === 'jeu' ? 'tousTombes' : J.etat;
    }
}

function degatsEnnemi(J, e, d, src, o) {
    if (e.etat === 'mort') return;
    o = o || {};
    let dmg = d;
    if (e.marque > 0) dmg *= 1 + 0.25 * (src && src.st ? src.st.marque : 1);
    // shield: frontal hits are almost stopped
    if (e.t === 'lo' && e.bouclierBrise <= 0 && e.stun <= 0 && !o.explosion && !o.charge) {
        const vientDe = o.dirX !== undefined ? o.dirX : (src ? signe(src.x - e.x) : 0);
        if (vientDe === e.face && !o.kick) { dmg *= 0.12; e.flash = 0.05; sonJeu('bouclier'); }
        else if (o.kick) { e.bouclierBrise = 1.2; e.stun = Math.max(e.stun, 1.3); popup(J, 'GARDE BRISÉE', e.x, e.y - e.h - 8, '#ffe08a'); }
    }
    if (e.t === 'boss' || e.boss) dmg = dmgBoss(J, e, dmg, o, src);
    e.pv -= dmg; e.flash = 0.1;
    if (o.knock) e.vx += o.knock * (e.boss ? 0.08 : e.t === 'au' ? 0.3 : 1);
    if (o.stun && !e.boss) e.stun = Math.max(e.stun, o.stun * (e.t === 'au' ? 0.4 : 1));
    if (dmg >= 1 && !o.silencieux) popup(J, String(Math.round(dmg)), e.x + hasard(-6, 6), e.y - e.h - 2, o.crit ? '#ffd479' : '#ffffff');
    if (e.etat === 'veille' || e.etat === 'garde') {
        e.etat = 'alerte'; e.cible = src && src.type === 'soldat' ? src : null; e.reaction = 0.15 * J.diff.reac;
        J.ennemis.forEach(q => { if (q !== e && q.room === e.room && (q.etat === 'veille' || q.etat === 'garde')) { q.etat = 'alerte'; q.reaction = hasard(0.1, 0.5); q.cible = e.cible; } });
    }
    if (e.pv <= 0) mortEnnemi(J, e, src);
}

function mortEnnemi(J, e, src) {
    if (e.etat === 'mort') return;
    e.etat = 'mort'; e.mortT = 0; e.pv = 0;
    J.stats.tues++;
    sonJeu(e.t === 'au' || e.t === 'se' || e.t === 'ch' || e.boss ? 'casse' : 'mort');
    const def = e.def;
    const xp = def.xp || 8;
    const tueur = src && src.type === 'soldat' ? src : null;
    J.soldats.forEach(s => {
        if (s.etat === 'out') return;
        const part = s === tueur ? xp : Math.round(xp * 0.35);
        s.xpGagne += part;
    });
    if (tueur) tueur.kills++;
    const den = Array.isArray(def.den) ? entier(def.den[0], def.den[1]) : def.den;
    const n = e.boss ? 14 : Math.max(1, Math.round(den / 6));
    for (let i = 0; i < n; i++) J.objets.push({ k: 'piece', x: e.x + hasard(-14, 14), y: e.y - 10, vx: hasard(-90, 90), vy: hasard(-260, -120), val: Math.max(1, Math.round(den / n)), pris: false, t: 0, vie: 20 });
    if (!e.boss && Math.random() < 0.07) J.objets.push({ k: 'soin', x: e.x, y: e.y, pris: false, t: 0 });
    if (e.boss) { J.bossMort = true; J.ralenti = 1.2; secousse(J, 12); }
    if (e.t === 'se' || e.t === 'au' || e.t === 'ch') fxEclats(J, e.x, e.y - e.h / 2, '#d6a93a', 14, 200);
    else fxEclats(J, e.x, e.y - e.h / 2, '#a43b32', 8, 120);
}

/* ---------- Explosions ---------- */

function explosion(J, x, y, rayon, deg, par, o) {
    o = o || {};
    secousse(J, 8);
    J.fx.push({ k: 'boum', x, y, r: rayon, t: 0.45, t0: 0.45 });
    fxEclats(J, x, y, '#f4a23a', 16, 260);
    sonJeu('explosion');
    bruit(J, x, y, 700, par);
    J.ennemis.forEach(e => {
        if (e.etat === 'mort') return;
        const d = Math.hypot(e.x - x, (e.y - e.h / 2) - y);
        if (d > rayon + e.w / 2) return;
        const f = 1 - clamp(d / (rayon + e.w), 0, 0.85);
        degatsEnnemi(J, e, deg * (0.45 + 0.55 * f) * (e.boss && e.explosifX ? e.explosifX : 1), par, { explosion: true, knock: signe(e.x - x) * 300 * f, stun: 1.6 * f + 0.4, dirX: 0 });
    });
    if (o.ennemiDegats) {
        J.soldats.forEach(s => {
            if (s.etat !== 'ok') return;
            const d = Math.hypot(s.x - x, (s.y - s.h / 2) - y);
            if (d > rayon) return;
            degatsSoldat(J, s, o.ennemiDegats * (1 - d / rayon * 0.6), null);
            s.vx += signe(s.x - x) * 260; s.vy = Math.min(s.vy, -180);
        });
    }
    // tiles and doors
    const N = J.N;
    const tr = Math.ceil(rayon / TS) + 1;
    const cx = Math.floor(x / TS), cy = Math.floor(y / TS);
    for (let ty = cy - tr; ty <= cy + tr; ty++) for (let tx = cx - tr; tx <= cx + tr; tx++) {
        const t = tuileEn(J, tx, ty);
        const px = tx * TS + TS / 2, py = ty * TS + TS / 2;
        if (Math.hypot(px - x, py - y) > rayon) continue;
        if (t === T_VERRE) casserTuile(J, tx, ty);
        else if (t === T_CAISSE) {
            const i = ty * N.W + tx;
            const hp = (J.hpCaisse.get(i) || 22) - deg * 0.9;
            if (hp <= 0) casserTuile(J, tx, ty); else J.hpCaisse.set(i, hp);
        }
        const d = porteFermeeEn(J, tx, ty);
        if (d && (o.portes || d.type !== 'acier')) ouvrirPorte(J, d, 'explosif', par);
    }
    J.objets.forEach(ob => {
        if (ob.k === 'ton' && !ob.pris && Math.hypot(ob.x - x, ob.y - 14 - y) < rayon) ob.pv = 0;
    });
}

/* ---------- Bullets, bombs, charges ---------- */

function majBalles(J, dt) {
    const N = J.N;
    for (let i = J.balles.length - 1; i >= 0; i--) {
        const b = J.balles[i];
        let fin = false;
        const pas = 2;
        for (let k = 0; k < pas && !fin; k++) {
            b.x += b.vx * dt / pas; b.y += b.vy * dt / pas;
            if (b.g) b.vy += b.g * dt / pas;
            const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
            const t = tuileEn(J, tx, ty);
            if (t === T_SOL) { fin = true; fxEclats(J, b.x, b.y, '#d9c7a0', 3, 70); }
            else if (t === T_VERRE) { casserTuile(J, tx, ty); if (!b.perce) fin = true; }
            else if (t === T_CAISSE) {
                const ix = ty * N.W + tx;
                if (!J.barSet.has(ix)) { const hp = (J.hpCaisse.get(ix) || 22) - b.deg; if (hp <= 0) casserTuile(J, tx, ty); else J.hpCaisse.set(ix, hp); }
                fin = true; fxEclats(J, b.x, b.y, '#9b6a3a', 3, 70);
            } else if (porteFermeeEn(J, tx, ty)) { fin = true; fxEclats(J, b.x, b.y, '#8a5a2b', 3, 70); }
            if (fin) break;
            if (b.ami) {
                for (const e of J.ennemis) {
                    if (e.etat === 'mort' || b.touches && b.touches.has(e)) continue;
                    const dx = Math.abs(b.x - e.x), dy = b.y - (e.y - e.h);
                    if (dx < e.w / 2 + 3 && dy > -4 && dy < e.h + 4) {
                        degatsEnnemi(J, e, b.deg, b.src, { crit: b.crit, dirX: signe(-b.vx), knock: signe(b.vx) * 30 });
                        fxEclats(J, b.x, b.y, '#c0392b', 3, 80);
                        sonJeu('impact');
                        if (b.pierce > 0) { (b.touches = b.touches || new Set()).add(e); b.pierce--; } else fin = true;
                        break;
                    }
                }
                if (!fin) {
                    for (const o of J.objets) {
                        if (o.k === 'ton' && !o.pris && Math.abs(b.x - o.x) < 11 && b.y > o.y - 30 && b.y < o.y) { o.pv -= b.deg; fin = true; break; }
                    }
                }
            } else {
                for (const s of J.soldats) {
                    if (s.etat !== 'ok') continue;
                    const dx = Math.abs(b.x - s.x), dy = b.y - (s.y - s.h);
                    if (dx < s.w / 2 + 3 && dy > -2 && dy < s.h + 2) { degatsSoldat(J, s, b.deg, b.src); fin = true; break; }
                }
            }
        }
        b.vie -= dt;
        if (fin || b.vie <= 0 || b.x < 0 || b.y < 0 || b.x > N.W * TS || b.y > N.H * TS) J.balles.splice(i, 1);
    }
}

function majBombes(J, dt) {
    for (let i = J.bombes.length - 1; i >= 0; i--) {
        const b = J.bombes[i];
        b.vy += 1100 * dt;
        let nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
        if (bloqueTuile(J, Math.floor(nx / TS), Math.floor(b.y / TS))) { b.vx *= -0.35; nx = b.x; }
        if (bloqueTuile(J, Math.floor(b.x / TS), Math.floor(ny / TS)) || tuileEn(J, Math.floor(b.x / TS), Math.floor(ny / TS)) === T_PLAT && b.vy > 0) {
            if (b.vy > 0) { b.vy *= -0.3; b.vx *= 0.6; ny = b.y; if (Math.abs(b.vy) < 40) b.vy = 0; } else { b.vy = 0; ny = b.y; }
        }
        b.x = nx; b.y = ny; b.t -= dt;
        const cible = b.ami ? J.ennemis.some(e => e.etat !== 'mort' && Math.abs(e.x - b.x) < e.w / 2 + 6 && Math.abs((e.y - e.h / 2) - b.y) < e.h / 2 + 6) : J.soldats.some(s => s.etat === 'ok' && Math.abs(s.x - b.x) < 16 && Math.abs((s.y - s.h / 2) - b.y) < 30);
        if (b.t <= 0 || (cible && b.t < 1.0)) {
            J.bombes.splice(i, 1);
            if (b.ami) explosion(J, b.x, b.y, b.rayon, b.deg, b.par, { portes: true });
            else explosion(J, b.x, b.y, b.rayon, 0, null, { ennemiDegats: b.deg * J.diff.deg });
        }
    }
    for (let i = J.charges.length - 1; i >= 0; i--) {
        const c = J.charges[i];
        c.t -= dt;
        if (c.t <= 0) {
            J.charges.splice(i, 1);
            explosion(J, c.x, c.y - 10, c.rayon, c.deg, c.par, { portes: true });
            if (c.door && !c.door.ouverte) ouvrirPorte(J, c.door, 'explosif', c.par);
        }
    }
}

/* ---------- Doors, objects ---------- */

function majPortes(J, dt) {
    J.N.doors.forEach(d => {
        if (d.coup > 0) d.coup -= dt;
        if (d.ouverte && d.ouvertT > 0 && d.ouvertT < 1) d.ouvertT = Math.min(1, d.ouvertT + dt * 5);
    });
}

function ramasser(J, s, o) {
    const N = J.N;
    if (o.k === 'cof') {
        if (o.ouvert) return;
        o.ouvert = true; J.stats.coffres++;
        const v = entier(40, 80) + (N.mission.numero - 1) * 25;
        J.stats.deniers += v;
        popup(J, '+' + v + ' deniers', o.x, o.y - 40, '#ffd479');
        sonJeu('coffre');
        if (Math.random() < 0.5) J.objets.push({ k: Math.random() < 0.5 ? 'soin' : 'cha', x: o.x + 10, y: o.y, pris: false, t: 0 });
        return;
    }
    if (o.k === 'ot') {
        if (o.libre) return;
        o.libre = true; J.stats.captifs++;
        const v = 40 + N.mission.numero * 10;
        J.stats.deniers += v;
        J.soldats.forEach(q => { q.xpGagne += 25; });
        popup(J, 'LIBÉRÉ ! +' + v, o.x, o.y - 60, '#a6ffb0');
        sonJeu('releve');
        return;
    }
    if (o.pris) return;
    o.pris = true;
    if (o.k === 'soin') { J.stock.soins = Math.min(PROVISIONS.soins.max + 2, J.stock.soins + 1); popup(J, '+1 trousse', o.x, o.y - 30, '#a6ffb0'); sonJeu('ramasse'); }
    else if (o.k === 'cha') { J.stock.charges = Math.min(PROVISIONS.charges.max + 2, J.stock.charges + 1); popup(J, '+1 charge', o.x, o.y - 30, '#ffd479'); sonJeu('ramasse'); }
    else if (o.k === 'den') { const v = entier(15, 35) + N.mission.numero * 5; J.stats.deniers += v; popup(J, '+' + v, o.x, o.y - 30, '#ffd479'); sonJeu('piece'); }
    else if (o.k === 'piece') { J.stats.deniers += o.val; sonJeu('piece'); }
    else if (o.k === 'pou') { J.stats.deniers += POUPEE.den; J.stats.poupee = true; popup(J, POUPEE.nom + ' ! +' + POUPEE.den, o.x, o.y - 40, '#ff9aa8'); sonJeu('fanfare_courte'); }
}

function majObjets(J, dt) {
    for (let i = J.objets.length - 1; i >= 0; i--) {
        const o = J.objets[i];
        o.t += dt;
        if (o.k === 'ton') {
            if (!o.pris && o.pv <= 0) { o.pris = true; explosion(J, o.x, o.y - 16, 84, 55, null, { ennemiDegats: 30 * J.diff.deg, portes: false }); }
        }
        if (o.k === 'piece') {
            o.vy += 900 * dt;
            let nx = o.x + o.vx * dt, ny = o.y + o.vy * dt;
            if (bloqueTuile(J, Math.floor(nx / TS), Math.floor((o.y - 4) / TS))) { o.vx *= -0.4; nx = o.x; }
            const t = tuileEn(J, Math.floor(o.x / TS), Math.floor(ny / TS));
            if (o.vy > 0 && (t === T_SOL || t === T_PLAT || t === T_CAISSE || t === T_VERRE)) { ny = Math.floor(ny / TS) * TS; o.vy *= -0.3; o.vx *= 0.7; if (Math.abs(o.vy) < 30) o.vy = 0; }
            o.x = nx; o.y = ny;
            o.vie -= dt;
        }
        if (o.pris && o.k !== 'ton' && o.k !== 'cof' && o.k !== 'ot') { J.objets.splice(i, 1); continue; }
        if (o.k === 'ton' && o.pris) { J.objets.splice(i, 1); continue; }
        if (o.k === 'piece' && o.vie < 0) { J.objets.splice(i, 1); continue; }
        if (['ton'].includes(o.k)) continue;
        // pick-up by a soldier standing close
        for (const s of J.soldats) {
            if (s.etat !== 'ok') continue;
            const portee = o.k === 'piece' ? 40 : 26;
            if (Math.abs(s.x - o.x) < portee && o.y - s.y < 16 && s.y - o.y < s.h + 8) { ramasser(J, s, o); break; }
        }
    }
}

/* ---------- One soldier ---------- */

function commander(J, s, inp, dt) {
    const st = s.st;
    if (s.etat !== 'ok') { s.vx *= 0.8; return; }
    if (s.escalier) return;
    const sol = s.sol || s.coyote > 0;

    // crouching
    const veutBas = inp.dy > 0 && s.sol && s.chargeT <= 0;
    if (veutBas && !s.crouch) { s.crouch = true; s.h = H_ACCROUPI; }
    else if (!veutBas && s.crouch && rectLibre(J, s.x - s.w / 2, s.y - H_SOLDAT, s.x + s.w / 2, s.y - 0.01)) { s.crouch = false; s.h = H_SOLDAT; }
    if (s.crouch && inp.sautPresse && s.sol) { s.dropT = 0.28; s.crouch = false; s.h = H_SOLDAT; s.y += 1; }

    // walking
    let cible = inp.dx * st.vit * (s.crouch ? 0.45 : 1) * (s.rechT > 0 ? 0.92 : 1);
    let accel = s.sol ? 2600 : 1500;
    if (s.chargeT > 0) { cible = s.face * 430; accel = 6000; }
    if (inp.dx && s.chargeT <= 0) s.face = inp.dx;
    s.vx += clamp(cible - s.vx, -accel * dt, accel * dt);
    if (Math.abs(s.vx) > 20 && s.sol) s.marcheT += dt * Math.abs(s.vx) / 18;

    // stairs
    if (inp.sautPresse && s.sol && tenterEscalier(J, s, true, false)) { inp.sautPresse = false; return; }
    if (inp.dy > 0 && s.sol && tenterEscalier(J, s, false, true)) return;

    // jump
    if (inp.sautPresse) s.tampon = 0.12;
    if (s.tampon > 0 && (s.sol || s.coyote > 0) && !s.crouch) {
        s.vy = -st.saut; s.sol = false; s.coyote = 0; s.tampon = 0; sonJeu('saut');
    }
    if (!inp.sautTenu && s.vy < -160) s.vy = Math.max(s.vy, -160 + (s.vy + 160) * 0.2) * 1;

    // quietly pushing a wooden door
    const porte = inp.dx && s.sol ? porteDevant(J, s, 20) : null;
    if (porte && porte.type === 'bois' && Math.sign(inp.dx) === s.face) {
        if (s.openDoor !== porte.id) { s.openDoor = porte.id; s.openT = 0; }
        s.openT += dt;
        if (s.openT > 0.4) { ouvrirPorte(J, porte, 'doux', s); s.openT = 0; }
    } else { s.openT = 0; s.openDoor = -1; }

    // actions
    if (inp.coup) coupDePied(J, s);
    if (inp.special) utiliserSpecial(J, s);
    const angle = angleDeTir(J, s, inp);
    s.angle = angle;
    if (inp.tir && s.chargeT <= 0) tirerSoldat(J, s, angle);
    if (inp.recharge) recharger(J, s);
}

function majSoldat(J, s, dt) {
    s.tirT = Math.max(0, s.tirT - dt);
    s.coupT = Math.max(0, s.coupT - dt);
    s.coupAnim = Math.max(0, s.coupAnim - dt);
    s.specAnim = Math.max(0, s.specAnim - dt);
    s.specT = Math.max(0, s.specT - dt);
    s.flash = Math.max(0, s.flash - dt);
    s.recul = Math.max(0, s.recul - dt);
    s.hit = Math.max(0, s.hit - dt);
    s.invul = Math.max(0, s.invul - dt);
    s.bouclierT = Math.max(0, s.bouclierT - dt);
    s.soinT = Math.max(0, s.soinT - dt);
    s.coyote = Math.max(0, s.coyote - dt);
    s.tampon = Math.max(0, s.tampon - dt);
    if (s.rechT > 0) { s.rechT -= dt; if (s.rechT <= 0) { s.rechT = 0; s.mag = s.st.mag; } }
    if (s.etat === 'ok') {
        if (s.st.regen > 0 && s.pv < s.pvMax) s.pv = Math.min(s.pvMax, s.pv + s.st.regen * dt);
        if (s.regenAllies > 0 && s.pv < s.pvMax) s.pv = Math.min(s.pvMax, s.pv + s.regenAllies * dt);
        if (s.bouclierT <= 0) s.regenAllies = 0;
        // emergency kit
        if (s.pv / s.pvMax < 0.35 && s.soinT <= 0 && J.stock.soins > 0) {
            J.stock.soins--; s.soinT = 7; J.stats.depenseSoins++;
            s.pv = Math.min(s.pvMax, s.pv + s.pvMax * 0.5);
            popup(J, 'TROUSSE +' + Math.round(s.pvMax * 0.5), s.x, s.y - s.h - 8, '#a6ffb0');
            sonJeu('soin');
        }
    }
    if (s.etat === 'tombe' && J.diff.saignee > 0) {
        s.saignee -= dt;
        if (s.saignee <= 0) { s.etat = 'out'; J.stats.hors = (J.stats.hors || 0) + 1; popup(J, 'HORS DE COMBAT', s.x, s.y - 30, '#ff8a7a'); }
    }
    if (s.escalier) { majEscalierSoldat(J, s, dt); return; }
    if (s.chargeT > 0) {
        s.chargeT -= dt;
        // the charge breaks what it meets
        const p = porteDevant(J, s, 18);
        if (p && p.type !== 'acier') { coupSurPorte(J, s, p, 5); }
        else if (p) { s.chargeT = 0; s.vx = -s.face * 60; coupSurPorte(J, s, p, 0.5); }
        J.ennemis.forEach(e => {
            if (e.etat === 'mort' || s.chargeTouches.has(e)) return;
            if (Math.abs(e.x - s.x) < e.w / 2 + 16 && Math.abs(e.y - s.y) < 40) {
                s.chargeTouches.add(e);
                degatsEnnemi(J, e, 34 * s.st.choc, s, { charge: true, knock: s.face * 420, stun: 1.8 });
                s.chargeT = Math.max(0, s.chargeT - 0.05);
            }
        });
        for (let k = 0; k < 2; k++) {
            const tx = Math.floor((s.x + s.face * 16) / TS);
            for (let ty = Math.floor((s.y - 40) / TS); ty <= Math.floor((s.y - 4) / TS); ty++) {
                const t = tuileEn(J, tx, ty);
                if (t === T_VERRE || (t === T_CAISSE && !J.barSet.has(ty * J.N.W + tx))) casserTuile(J, tx, ty);
            }
        }
    }
    deplacer(J, s, dt);
    if (s.sol) s.coyote = 0.09;
    if (s.etat === 'tombe') s.vx *= 0.85;
}

/* Revive: any soldier close to a downed friend, the chaplain much faster. */
function majRelevement(J, dt) {
    J.soldats.forEach(a => {
        if (a.etat !== 'tombe') return;
        let aide = null;
        J.soldats.forEach(s => {
            if (s.etat !== 'ok' || s.escalier) return;
            if (Math.abs(s.x - a.x) < 34 && Math.abs(s.y - a.y) < 30) aide = s;
        });
        if (aide) {
            const duree = 2.6 / (aide.cls === 'aumonier' ? 1.8 * aide.st.rez : aide.st.rez * 0.6 + 0.4);
            a.rezProg += dt / duree;
            a.relevePar = aide;
            if (a.rezProg >= 1) relever(J, a, aide, aide.cls === 'aumonier' ? 0.5 : 0.35);
        } else a.rezProg = Math.max(0, a.rezProg - dt * 0.5);
    });
}

/* ---------- Camera ---------- */

function majCamera(J, dt, force) {
    const cibles = J.humains.length ? J.humains.map(h => h.soldat).filter(s => s.etat !== 'out') : [];
    let pts = cibles.length ? cibles : vivants(J).slice(0, 1);
    if (!pts.length) pts = J.soldats.slice(0, 1);
    if (!pts.length) return;
    let cx = 0, cy = 0;
    pts.forEach(p => { cx += p.x; cy += p.y - 30; });
    cx /= pts.length; cy /= pts.length;
    let zoom = 1;
    const vw = jeu.vue ? jeu.vue.w : 960, vh = jeu.vue ? jeu.vue.h : 540;
    if (pts.length > 1) {
        const dx = Math.abs(pts[0].x - pts[1].x) + 160, dy = Math.abs(pts[0].y - pts[1].y) + 220;
        zoom = clamp(Math.min(vw / dx, vh / dy), 0.62, 1);
    }
    J.cam.zoom += (zoom - J.cam.zoom) * Math.min(1, dt * 4);
    const z = J.cam.zoom;
    const w = vw / z, h = vh / z;
    const N = J.N;
    let tx = cx - w / 2 + (pts[0] ? pts[0].face * 40 : 0), ty = cy - h * 0.55;
    tx = clamp(tx, -16, Math.max(-16, N.W * TS - w + 16));
    ty = clamp(ty, 0, Math.max(0, N.H * TS - h));
    const k = force ? 1 : Math.min(1, dt * 5);
    J.cam.x += (tx - J.cam.x) * k;
    J.cam.y += (ty - J.cam.y) * k;
}

/* ---------- Main step ---------- */

function majJeu(dt) {
    const J = jeu;
    if (!J || J.pause) return;
    dt = Math.min(dt, 1 / 30);
    if (J.ralenti > 0) { J.ralenti -= dt; dt *= 0.35; }
    J.t += dt;
    if (J.etat === 'jeu' || J.etat === 'tousTombes' || J.etat === 'victoire') J.tempsEcoule += dt;
    J.tremble = Math.max(0, J.tremble - dt * 30);
    J.recoT = Math.max(0, J.recoT - dt);

    // humans
    J.humains.forEach(h => {
        const s = h.soldat;
        if (!s || s.etat === 'out') { rattacher(J, h); return; }
        const inp = typeof lireJoueur === 'function' ? lireJoueur(h.slot, J.humains.length) : { dx: 0, dy: 0 };
        if (inp.swap) changerSoldat(J, h);
        if (inp.ordre && h.slot === 0) J.ordre = inp.ordre;
        if (inp.ordreSuivant && h.slot === 0) J.ordre = ORDRES_ORDRE[(ORDRES_ORDRE.indexOf(J.ordre) + 1) % ORDRES_ORDRE.length];
        commander(J, h.soldat, inp, dt);
    });
    // the AI soldiers
    J.soldats.forEach(s => {
        if (s.joueur === null || !J.humains.some(h => h.soldat === s)) { s.joueur = null; if (s.etat === 'ok' && !s.escalier) iaSoldat(J, s, dt); }
    });
    J.soldats.forEach(s => majSoldat(J, s, dt));
    majRelevement(J, dt);

    J.ennemis.forEach(e => majEnnemi(J, e, dt));
    majBalles(J, dt);
    majBombes(J, dt);
    majPortes(J, dt);
    majObjets(J, dt);
    majBossGlobal(J, dt);

    // effects
    for (let i = J.fx.length - 1; i >= 0; i--) {
        const f = J.fx[i];
        f.t -= dt;
        if (f.k === 'eclat') { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
        if (f.t <= 0) J.fx.splice(i, 1);
    }
    for (let i = J.textes.length - 1; i >= 0; i--) { const t = J.textes[i]; t.t -= dt; t.y -= 24 * dt; if (t.t <= 0) J.textes.splice(i, 1); }
    if (J.fx.length > 300) J.fx.splice(0, J.fx.length - 300);

    // checkpoints
    const lead = chefDeFile(J);
    if (lead) {
        J.N.points.forEach((p, i) => {
            if (!J.pointsAtteints.has(i) && Math.abs(lead.x - p.x) < 60 && Math.abs(lead.y - p.y) < 40) { J.pointsAtteints.add(i); J.point = p; popup(J, 'POSTE ATTEINT', p.x, p.y - 70, '#cde6ff'); sonJeu('poste'); }
        });
    }

    // nav graph refresh after something broke
    if (J.navSale) { J.navSale = false; J.nav = construireNav(J.N); J.champs = {}; }

    // outcome
    if (J.etat === 'jeu' && J.bossMort) { J.etat = 'victoire'; J.finT = 0; }
    else if (J.etat === 'jeu' && J.soldats.every(q => q.etat !== 'ok')) { J.etat = 'tousTombes'; J.finT = 0; }
    if (J.etat === 'victoire') J.finT += dt;
    if (J.etat === 'tousTombes') J.finT += dt;
    majCamera(J, dt);
}

/* The soldier a human controls became useless: take another. */
function rattacher(J, h) {
    const libres = J.soldats.filter(s => s.etat === 'ok' && !J.humains.some(q => q !== h && q.soldat === s));
    if (libres.length) { h.soldat = libres[0]; h.soldat.joueur = h.slot; }
}

function changerSoldat(J, h) {
    const candidats = J.soldats.filter(s => s.etat === 'ok' && !J.humains.some(q => q !== h && q.soldat === s));
    if (candidats.length < 2) return;
    const i = candidats.indexOf(h.soldat);
    const suivant = candidats[(i + 1) % candidats.length];
    h.soldat.joueur = null;
    h.soldat = suivant; suivant.joueur = h.slot;
    popup(J, suivant.nom, suivant.x, suivant.y - suivant.h - 20, '#cde6ff');
    sonJeu('swap');
}

function chefDeFile(J) {
    if (J.humains.length && J.humains[0].soldat && J.humains[0].soldat.etat === 'ok') return J.humains[0].soldat;
    return vivants(J)[0] || null;
}
