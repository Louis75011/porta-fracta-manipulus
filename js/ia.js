"use strict";

/*
 * Artificial intelligence: path following on the navigation graph, the squad, the enemies and the five bosses.
 * Runs after moteur.js (shared global scope).
 */

/* ---------- Distance fields and path following ---------- */

/* Node under a body, trying a little to each side when it hangs over an edge. */
function noeudProche(J, px, py) {
    for (const k of [0, -16, 16, -30, 30]) {
        const n = noeudDe(J.N, J.nav, px + k, py);
        if (n >= 0) return n;
    }
    return -1;
}

function champVers(J, cle, px, py, portes) {
    const c = J.champs[cle];
    const n = noeudProche(J, px, py);
    if (n < 0) return null;
    if (c && c.n === n && J.t - c.t < 0.6) return c.dist;
    const dist = champDistances(J.N, J.nav, [n], portes ? { portes: true } : undefined);
    J.champs[cle] = { n, t: J.t, dist };
    return dist;
}

/*
 * Moves an entity one step along the gradient of the field.
 * Returns { ok, porte } where porte is a closed door in the way (only with fields that allow doors).
 */
function suivreChamp(J, ent, dist, inp) {
    const N = J.N;
    const n = noeudProche(J, ent.x, ent.y);
    if (n < 0 || !dist) return { ok: false };
    const cur = dist[n];
    if (cur >= 1e8) return { ok: false };
    if (cur < 0.5) return { ok: true, arrive: true };
    const sort = J.nav.sortantes.get(n) || [];
    let best = null, bs = 1e9;
    for (const e of sort) {
        const sc = dist[e.b] + e.cout + (e.porte >= 0 && !N.doors[e.porte].ouverte ? 6 : 0);
        if (dist[e.b] < cur && sc < bs) { bs = sc; best = e; }
    }
    if (!best) return { ok: false };
    const tx = (best.b % N.W) * TS + TS / 2;
    const nx = (n % N.W) * TS + TS / 2;
    const dx = tx - ent.x;
    const porte = best.porte >= 0 && !N.doors[best.porte].ouverte ? N.doors[best.porte] : null;
    const aller = (x) => { const d = x - ent.x; if (Math.abs(d) > 3) inp.dx = d > 0 ? 1 : -1; };
    if (best.esc !== undefined) {
        if (Math.abs(ent.x - nx) > 10) aller(nx);
        else if (ent.sol) tenterEscalier(J, ent, best.sens > 0, best.sens < 0);
    } else if (best.saut) {
        if (ent.sol) {
            if (Math.abs(dx) < TS * 1.3) { inp.sautPresse = true; inp.sautTenu = true; }
            aller(Math.abs(dx) < 4 ? nx : tx);
        } else { inp.sautTenu = true; aller(tx); }
    } else if (best.drop === 2) {
        if (Math.abs(ent.x - nx) > 8) aller(nx);
        else if (ent.sol) { ent.dropT = 0.3; inp.dy = 1; }
    } else aller(tx);
    return { ok: true, porte };
}

/* ---------- Targets ---------- */

function cibleVisible(J, s) {
    let meilleur = null, sc = 1e9;
    const ex = s.x, ey = s.y - s.h * 0.62;
    for (const e of J.ennemis) {
        if (e.etat === 'mort') continue;
        const cx = e.x, cy = e.y - e.h * 0.5;
        const d = Math.hypot(cx - ex, cy - ey);
        if (d > s.st.portee * 0.95) continue;
        if (!ligneLibre(J, ex, ey, cx, cy, true)) continue;
        const v = d - (e.marque > 0 ? 160 : 0) - (e.boss ? 80 : 0);
        if (v < sc) { sc = v; meilleur = e; }
    }
    return meilleur;
}

function porteProche(J, lead, dir) {
    let best = null, bd = 1e9;
    for (const d of J.N.doors) {
        if (d.ouverte) continue;
        const cx = d.tx * TS + TS / 2, cy = (d.ty + 1) * TS;
        const dx = (cx - lead.x) * dir;
        if (dx < -30 || dx > 700) continue;
        if (Math.abs(cy - lead.y) > 90) continue;
        if (Math.abs(cx - lead.x) < bd) { bd = Math.abs(cx - lead.x); best = d; }
    }
    return best;
}

/* ---------- Squad AI ---------- */

function iaSoldat(J, s, dt) {
    const inp = { dx: 0, dy: 0, sautPresse: false, sautTenu: false, tir: false, coup: false, special: false, recharge: false, vise: 0, stick: null };
    const ia = s.ia;
    const N = J.N;
    ia.t = (ia.t || 0) + dt;
    const lead = chefDeFile(J);
    const cl = s.cls;
    // order changes
    if (ia.ordreVu !== J.ordre) {
        ia.ordreVu = J.ordre;
        ia.ancre = { x: s.x, y: s.y };
        ia.porte = null; ia.but = null;
        if (J.ordre === 'enfoncer' && lead && !(J.robot && J.ordreCible && !J.ordreCible.ouverte)) {
            const d = porteProche(J, lead, lead.face || 1);
            J.ordreCible = d;
            if (!d) { J.ordre = 'suivre'; popup(J, 'AUCUNE PORTE', lead.x, lead.y - 70, '#ff9c8a'); }
        }
    }
    const cible = cibleVisible(J, s);
    if (cible) { ia.vuT = (ia.vuT || 0) + dt; } else ia.vuT = 0;
    const tireur = cible && ia.vuT > 0.2;

    /* firing */
    if (tireur) {
        const ang = Math.atan2((cible.y - cible.h * 0.5) - (s.y - s.h * 0.62), cible.x - s.x);
        inp.stick = ang; inp.tir = true;
    } else if (s.mag < s.st.mag * 0.5) inp.recharge = true;
    if (s.mag <= 0) inp.recharge = true;

    /* specials */
    if (s.specT <= 0 && !s.escalier) {
        if (cl === 'fusilier' && cible && Math.abs(cible.x - s.x) < 100 && Math.abs(cible.y - s.y) < 40 && s.pv > s.pvMax * 0.4) inp.special = true;
        else if (cl === 'eclaireur' && !cible) {
            if (J.ennemis.some(e => e.etat !== 'mort' && e.marque <= 0 && Math.hypot(e.x - s.x, e.y - s.y) < 640)) inp.special = true;
        } else if (cl === 'sapeur' && cible && J.stock.charges > 2) {
            const proches = J.ennemis.filter(e => e.etat !== 'mort' && Math.hypot(e.x - cible.x, e.y - cible.y) < 130).length;
            const d = Math.abs(cible.x - s.x);
            if (proches >= 3 && d > 140 && d < 340 && !porteDevant(J, s, 40)) { inp.special = true; inp.stick = Math.atan2(-0.6, cible.x - s.x); }
        } else if (cl === 'aumonier') {
            const besoin = J.soldats.some(a => a !== s && ((a.etat === 'ok' && a.pv < a.pvMax * 0.5) || a.etat === 'tombe') && Math.hypot(a.x - s.x, a.y - s.y) < 280);
            if (besoin || s.pv < s.pvMax * 0.4) inp.special = true;
        }
    }

    /* movement */
    let dist = null, but = null, brecher = null;
    const tombe = J.soldats.filter(a => a.etat === 'tombe' && a !== s).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    const menace = J.ennemis.some(e => e.etat === 'alerte' && Math.hypot(e.x - s.x, e.y - s.y) < 180 && e.etat !== 'mort');
    if (J.robot && lead === s && !(J.ordre === 'enfoncer' && J.ordreCible && !J.ordreCible.ouverte)) {
        // balancing robot: the leader walks to the boss room
        if (!cible || Math.abs(cible.x - s.x) > 260) {
            const b = J.boss;
            const restants = J.robot === 'nettoyer' && !J.netFini ? J.ennemis.filter(e => !e.boss && e.etat !== 'mort' && e.def.genre !== 'tourelle') : [];
            if (restants.length) {
                // full clear: walk to the nearest living enemy, by path
                if (!J.champNet || J.t - J.champNet.t > 1) {
                    const noeuds = restants.map(e => noeudProche(J, e.x, e.y)).filter(n => n >= 0);
                    J.champNet = { t: J.t, dist: champDistances(J.N, J.nav, noeuds, { portes: true }) };
                }
                dist = J.champNet.dist;
                const nl = noeudProche(J, s.x, s.y);
                if (nl >= 0 && dist[nl] >= 1e8) J.netFini = true;   // what is left cannot be reached: go to the boss
            } else if (b) dist = champVers(J, 'but', b.x, b.y, true);
        }
    } else if (tombe && (cl === 'aumonier' || !menace) && Math.hypot(tombe.x - s.x, tombe.y - s.y) < 520 && J.ordre !== 'tenir') {
        dist = champVers(J, 'rez' + J.soldats.indexOf(tombe), tombe.x, tombe.y, false);
        but = tombe;
    } else if (J.ordre === 'enfoncer' && J.ordreCible && !J.ordreCible.ouverte) {
        const d = J.ordreCible;
        const pri = (q) => {
            if (q.etat !== 'ok' || q.joueur !== null) return -1;
            if (d.type === 'acier') return q.cls === 'sapeur' ? 3 : -1;
            if (d.type === 'renf') return q.cls === 'fusilier' ? 3 : q.cls === 'sapeur' ? 2 : 1;
            return 1 + (q.cls === 'fusilier' ? 1 : 0);
        };
        let top = null;
        J.soldats.forEach(q => { if (pri(q) > (top ? pri(top) : -1)) top = q; });
        if (top === s) {
            brecher = d;
            dist = champVers(J, 'porte' + d.id, d.tx * TS + TS / 2 - signe(d.tx * TS + 16 - s.x) * 22, (d.ty + 2) * TS, true);
        } else if (lead && lead !== s) dist = champVers(J, 'lead', lead.x, lead.y, true);
    } else if (ia.but && ia.but.t > 0) {
        ia.but.t -= dt;
        dist = champVers(J, 'but' + s.rang, ia.but.x, ia.but.y, true);
    } else if (J.ordre === 'tenir') {
        if (ia.ancre && (Math.abs(s.x - ia.ancre.x) > 22 || Math.abs(s.y - ia.ancre.y) > 40)) dist = champVers(J, 'ancre' + s.rang, ia.ancre.x, ia.ancre.y, true);
    } else if (lead && lead !== s) {
        const gap = 60 + s.rang * 34;
        const memeEtage = Math.abs(lead.y - s.y) < 48;
        if (!(memeEtage && Math.abs(lead.x - s.x) < gap) && !(tireur && Math.hypot(lead.x - s.x, lead.y - s.y) < 300)) dist = champVers(J, 'lead', lead.x, lead.y, true);
    }
    if (dist) {
        const r = suivreChamp(J, s, dist, inp);
        if (r.porte) {
            const p = r.porte;
            if (p.type === 'bois' && J.ordre !== 'enfoncer') { /* pushing quietly: commander does it */ }
            else if (J.robot && lead === s && J.ordre !== 'enfoncer') { J.ordre = 'enfoncer'; J.ordreCible = p; inp.dx = 0; }
            else if (J.ordre === 'enfoncer') brecher = p;
            else { inp.dx = 0; }
        }
    }
    if (brecher) {
        const cx = brecher.tx * TS + TS / 2;
        const memeEtage = Math.abs((brecher.ty + 2) * TS - s.y) < 48;
        const prox = Math.abs(cx - s.x) < 46 && memeEtage;
        if (memeEtage && Math.abs(cx - s.x) < 90) { s.face = signe(cx - s.x) || s.face; if (!prox) inp.dx = signe(cx - s.x); }
        if (prox) {
            s.face = signe(cx - s.x) || s.face;
            inp.dx = signe(cx - s.x);
            if (brecher.type === 'acier') { if (cl === 'sapeur' && s.specT <= 0) inp.special = true; }
            else if (brecher.type === 'renf') {
                if (cl === 'fusilier' && s.specT <= 0) inp.special = true;
                else if (cl === 'sapeur' && s.specT <= 0 && J.stock.charges > 1) inp.special = true;
                else inp.coup = true;
            } else inp.coup = true;
        }
    }
    // an order to breach ends when the door is open: the squad enters the room
    if (J.ordre === 'enfoncer' && J.ordreCible && J.ordreCible.ouverte) {
        const d = J.ordreCible;
        const cote = lead ? signe(d.tx * TS + 16 - lead.x) || 1 : 1;
        J.soldats.forEach(q => { q.ia.but = { x: d.tx * TS + 16 + cote * (90 + q.rang * 26), y: (d.ty + 2) * TS, t: 4 }; });
        J.ordre = 'suivre'; J.ordreCible = null;
        popup(J, 'ON ENTRE !', d.tx * TS, (d.ty) * TS - 20, '#cde6ff');
    }
    // jump over the edge of the stack when blocked by a crate: let the step logic handle it, otherwise hop
    if (s.bute && inp.dx && s.sol && !porteDevant(J, s, 40)) { inp.sautPresse = true; inp.sautTenu = true; }
    s.bute = false;
    commander(J, s, inp, dt);
}

/* ---------- Enemies ---------- */

function voirSoldat(J, e, large) {
    const def = e.def;
    let best = null, bd = 1e9;
    const ex = e.x, ey = e.y - e.h * 0.8;
    for (const s of J.soldats) {
        if (s.etat !== 'ok') continue;
        const cy = s.y - s.h * 0.6;
        const d = Math.hypot(s.x - ex, cy - ey);
        if (d > def.vue) continue;
        if (!large && !e.mural && (s.x - ex) * e.face <= 0 && d > 110) continue;
        if (!ligneLibre(J, ex, ey, s.x, cy)) continue;
        if (d < bd) { bd = d; best = s; }
    }
    return best;
}

function plusProcheSoldat(J, e) {
    let best = null, bd = 1e9;
    J.soldats.forEach(s => { if (s.etat !== 'ok') return; const d = Math.abs(s.x - e.x) + Math.abs(s.y - e.y) * 2; if (d < bd) { bd = d; best = s; } });
    return best;
}

function mouvEnnemi(J, e, inp, vit, dt) {
    const cible = inp.dx * vit;
    const acc = e.sol ? 2400 : 900;
    e.vx += clamp(cible - e.vx, -acc * dt, acc * dt);
    if (inp.sautPresse && e.sol) { e.vy = -540; e.sol = false; }
    if (inp.dy > 0) e.dropT = Math.max(e.dropT, 0.28);
    if (inp.dx && !e.noFace) e.face = inp.dx;
    if (Math.abs(e.vx) > 20 && e.sol) e.marcheT = (e.marcheT || 0) + dt * Math.abs(e.vx) / 18;
    deplacer(J, e, dt);
}

function poursuite(J, e, cible, vit, dt, rien) {
    const inp = { dx: 0, dy: 0, sautPresse: false, sautTenu: false };
    const idx = J.soldats.indexOf(cible);
    const dist = champVers(J, 'e' + idx, cible.x, cible.y, false);
    const r = dist ? suivreChamp(J, e, dist, inp) : { ok: false };
    if (!r.ok) inp.dx = 0;
    if (e.bute && inp.dx && e.sol) inp.sautPresse = true;
    e.bute = false;
    mouvEnnemi(J, e, inp, vit, dt);
    return r.ok;
}

function projectileEnnemi(J, e, x, y, ang, vit, deg, o) {
    o = o || {};
    const prec = J.diffNom === 'facile' ? 0.14 : J.diffNom === 'difficile' ? 0.045 : 0.085;
    const a = ang + (o.exact ? 0 : (Math.random() - 0.5) * 2 * prec);
    J.balles.push({
        x, y, vx: Math.cos(a) * vit, vy: Math.sin(a) * vit, deg: deg * J.diff.deg, ami: false, src: e,
        vie: o.vie || 2.4, longueur: o.longueur || 9, trait: Boolean(o.trait), g: o.g || 0, gros: o.gros || 0, couleur: o.couleur || null
    });
}

function lancerBombe(J, e, tx, ty, T, rayon, deg, fuse) {
    const x0 = e.x + e.face * 12, y0 = e.y - e.h * 0.8;
    const g = 1100;
    const vx = (tx - x0) / T;
    const vy = ((ty - y0) - 0.5 * g * T * T) / T;
    J.bombes.push({ x: x0, y: y0, vx: clamp(vx, -700, 700), vy: clamp(vy, -900, 300), t: fuse || (T + 0.5), par: e, ami: false, rayon, deg, rebond: 0 });
    sonJeu('lance');
}

function melee(J, e, cible, dt, portee, windup, deg, repos) {
    if (e.coolT > 0) e.coolT -= dt;
    if (e.atkT > 0) {
        e.atkT -= dt; e.vx *= 0.6;
        if (e.atkT <= 0) {
            const dx = (cible.x - e.x) * e.face;
            if (dx > -10 && dx < portee + e.w / 2 && Math.abs(cible.y - e.y) < 46 && cible.etat === 'ok') {
                degatsSoldat(J, cible, deg * J.diff.deg, e);
                cible.vx += e.face * 120;
                sonJeu('coup_ennemi');
            }
            e.coolT = repos;
        }
        return true;
    }
    const dx = Math.abs(cible.x - e.x);
    if (e.coolT <= 0 && dx < portee * 0.8 + e.w / 2 && Math.abs(cible.y - e.y) < 44) { e.atkT = windup; e.face = signe(cible.x - e.x) || e.face; return true; }
    return false;
}

function majEnnemi(J, e, dt) {
    if (e.etat === 'mort') { e.mortT += dt; return; }
    e.flash = Math.max(0, e.flash - dt);
    e.marque = Math.max(0, e.marque - dt);
    e.bouclierBrise = Math.max(0, e.bouclierBrise - dt);
    if (e.boss) { majBoss(J, e, dt); return; }
    const def = e.def;
    const fixe = def.vit === 0;
    if (e.escalier) { majEscalierSoldat(J, e, dt); return; }
    if (e.stun > 0) {
        e.stun -= dt; e.vx *= 0.9; e.atkT = 0;
        if (!fixe) deplacer(J, e, dt);
        return;
    }
    if (e.etat === 'veille' || e.etat === 'garde') {
        const s = voirSoldat(J, e, false);
        if (s) { e.vuT += dt; if (e.vuT > 0.3 * J.diff.reac) { e.vuT = 0; alerter(J, e, s, 0); } } else e.vuT = Math.max(0, e.vuT - dt);
        if (!fixe && e.etat === 'veille') {
            // small patrol around home
            e.patrouille -= dt;
            const inp = { dx: 0, dy: 0 };
            if (e.patrouille < 0) { e.patrouille = hasard(2, 5); e.dirPat = Math.random() < 0.3 ? 0 : (Math.random() < 0.5 ? -1 : 1); }
            if (e.dirPat && Math.abs(e.x - e.home.x) < 90) inp.dx = e.dirPat; else if (Math.abs(e.x - e.home.x) > 60) inp.dx = signe(e.home.x - e.x);
            mouvEnnemi(J, e, inp, def.vit * 0.35, dt);
        } else if (!fixe) { e.vx *= 0.8; deplacer(J, e, dt); }
        return;
    }
    // alerted
    if (e.reaction > 0) { e.reaction -= dt; if (!fixe) { e.vx *= 0.85; deplacer(J, e, dt); } return; }
    let cible = voirSoldat(J, e, true);
    if (cible) { e.cible = cible; e.perdu = 0; }
    else {
        e.perdu = (e.perdu || 0) + dt;
        if (!e.cible || e.cible.etat !== 'ok') e.cible = plusProcheSoldat(J, e);
        if (e.perdu > 8 && !fixe) { e.etat = 'veille'; e.home = { x: e.x, y: e.y }; e.cible = null; return; }
    }
    const cb = e.cible;
    if (!cb) { if (!fixe) { e.vx *= 0.8; deplacer(J, e, dt); } return; }
    const vit = def.vit * (e.t === 'ch' ? 1 : 1);
    const dx = cb.x - e.x;
    const oeilX = e.x + signe(dx) * 12, oeilY = e.y - e.h * 0.62;
    const cx = cb.x, cy = cb.y - cb.h * 0.6;
    const dist = Math.hypot(cx - oeilX, cy - oeilY);
    if (cible) e.face = signe(dx) || e.face;
    switch (def.genre) {
        case 'melee':
        case 'bouclier':
        case 'automate':
        case 'chien': {
            const portee = def.genre === 'chien' ? 28 : def.genre === 'automate' ? 46 : 30;
            const windup = def.genre === 'chien' ? 0.18 : def.genre === 'automate' ? 0.6 : 0.35;
            const repos = def.genre === 'chien' ? 0.55 : def.genre === 'automate' ? 1.3 : 0.8;
            if (!melee(J, e, cb, dt, portee, windup, def.deg, repos)) {
                if (!poursuite(J, e, cb, vit, dt) && !fixe) { e.vx *= 0.8; deplacer(J, e, dt); }
                if (def.genre === 'bouclier') e.face = signe(dx) || e.face;
            } else deplacer(J, e, dt);
            break;
        }
        case 'tireur':
        case 'rafale': {
            const libre = cible && dist < def.portee;
            e.tirT -= dt;
            if (libre) {
                const inp = { dx: 0, dy: 0 };
                if (dist < 140) inp.dx = -signe(dx);
                e.noFace = true;
                mouvEnnemi(J, e, inp, def.vit * 0.8, dt);
                e.noFace = false;
                e.face = signe(dx) || e.face;
                if (e.rafale > 0) {
                    if (e.tirT <= 0) { e.rafale--; e.tirT = 0.11; projectileEnnemi(J, e, oeilX, oeilY, Math.atan2(cy - oeilY, cx - oeilX), def.vit_balle, def.deg); sonJeu('tir_ennemi'); if (!e.rafale) e.tirT = 1 / def.cad * hasard(0.9, 1.3) * J.diff.reac; }
                } else if (e.tirT <= 0) {
                    if (def.genre === 'rafale') { e.rafale = 3; e.tirT = 0; }
                    else {
                        projectileEnnemi(J, e, oeilX, oeilY, Math.atan2(cy - oeilY, cx - oeilX), def.vit_balle, def.deg, { trait: def.trait, longueur: def.trait ? 16 : 9 });
                        sonJeu(def.trait ? 'arbalete' : 'tir_ennemi');
                        e.tirT = 1 / def.cad * hasard(0.9, 1.3) * J.diff.reac;
                    }
                }
            } else {
                if (!poursuite(J, e, cb, def.vit, dt)) { e.vx *= 0.8; deplacer(J, e, dt); }
            }
            break;
        }
        case 'lanceur': {
            e.lancerT -= dt;
            if (cible && dist > 110 && dist < def.portee) {
                e.noFace = true; mouvEnnemi(J, e, { dx: 0, dy: 0 }, 0, dt); e.noFace = false;
                if (e.lancerT <= 0) {
                    lancerBombe(J, e, cb.x, cb.y - cb.h * 0.4, clamp(dist / 480, 0.55, 1.05), 66, def.deg, 1.6);
                    e.lancerT = 1 / def.cad * hasard(0.9, 1.3) * J.diff.reac;
                }
            } else if (cible && dist <= 110) { mouvEnnemi(J, e, { dx: -signe(dx), dy: 0 }, def.vit, dt); }
            else if (!poursuite(J, e, cb, def.vit, dt)) { e.vx *= 0.8; deplacer(J, e, dt); }
            break;
        }
        case 'tourelle': {
            e.tirT -= dt;
            if (cible && dist < def.portee) {
                e.visee = Math.atan2(cy - e.y + e.h / 2, cx - e.x);
                if (e.tirT <= 0) {
                    projectileEnnemi(J, e, e.x + Math.cos(e.visee) * 16, e.y - e.h / 2 + Math.sin(e.visee) * 16, e.visee, def.vit_balle, def.deg);
                    sonJeu('tir_ennemi');
                    e.tirT = 1 / def.cad * hasard(0.9, 1.2) * J.diff.reac;
                }
            }
            break;
        }
        case 'sniper': {
            e.tirT -= dt;
            if (cible && dist < def.portee) {
                e.laser = { x: cx, y: cy };
                e.lasT = (e.lasT || 0) + dt;
                if (e.lasT > 1.05 * J.diff.reac && e.tirT <= 0) {
                    projectileEnnemi(J, e, oeilX, oeilY, Math.atan2(e.laser.y - oeilY, e.laser.x - oeilX), def.vit_balle, def.deg, { exact: true, vie: 1.2, longueur: 26, couleur: '#ffdf7a' });
                    sonJeu('sniper');
                    e.lasT = 0; e.tirT = 1 / def.cad * J.diff.reac;
                } else if (e.lasT < 0.8 * J.diff.reac) e.laser = { x: cx, y: cy };
            } else { e.lasT = 0; e.laser = null; }
            break;
        }
    }
    if (def.genre === 'tourelle' || def.genre === 'sniper') e.vx = 0;
}

/* ---------- Bosses ---------- */

function creerBoss(J, cle) {
    const def = BOSS[cle];
    const r = J.N.bossRoom;
    const x = (r.x1 - (cle === 'horologe' ? 5 : 4)) * TS;
    return {
        type: 'ennemi', t: 'boss', bossK: cle, boss: true, def, x, y: r.floorRow * TS, vx: 0, vy: 0, w: def.w, h: def.h, face: -1,
        pv: Math.round(def.pv * J.diff.pv), pvMax: Math.round(def.pv * J.diff.pv), sol: false, etat: 'veille', room: r.id,
        home: { x, y: r.floorRow * TS }, flash: 0, stun: 0, marque: 0, mode: 'attente', modeT: 0, phase: 1, compteur: 0, atkT: 0, rafale: 0,
        vuT: 0, reaction: 0, bouclierBrise: 0, dropT: 0, tirT: 0, coolT: 0, patrouille: 0, visee: 0, lancerT: 0, mural: false, touches: new Set(),
        invoque: false, ouvert: false, vagues: []
    };
}

function dmgBoss(J, e, dmg, o, src) {
    if (!J.bossActif) return dmg * 0.5;
    const vientDe = o.dirX !== undefined ? o.dirX : (src ? signe(src.x - e.x) : 0);
    const devant = vientDe === e.face;
    const rupture = o.kick || o.charge || o.explosion;
    switch (e.bossK) {
        case 'gorgo': return e.mode === 'etourdi' ? dmg * 1.6 : dmg * 0.85;
        case 'taurus':
            if (o.explosion) return dmg * 1.1;
            if (e.mode === 'etourdi') return dmg * 1.5;
            return devant ? dmg * 0.28 : dmg * 1.1;
        case 'sabotator': return e.mode === 'teleport' ? 0 : dmg;
        case 'ferreus':
            if (e.mode === 'etourdi') return dmg * 1.5;
            if (e.mode === 'garde' && devant) {
                if (rupture) { e.mode = 'etourdi'; e.modeT = 2.4; popup(J, 'GARDE BRISÉE', e.x, e.y - e.h - 12, '#ffe08a'); sonJeu('casse'); return dmg; }
                sonJeu('bouclier');
                return dmg * 0.12;
            }
            return dmg;
        case 'horologe':
            return e.ouvert ? dmg * 1.15 : dmg * 0.22;
    }
    return dmg;
}

function fenteArene(J, e) { return { a: J.arene.x0 + e.w / 2 + 10, b: J.arene.x1 - e.w / 2 - 10 }; }

function cibleBoss(J, e) {
    let best = null, bd = 1e9;
    J.soldats.forEach(s => { if (s.etat !== 'ok') return; const d = Math.abs(s.x - e.x) + Math.abs(s.y - e.y) * 0.5; if (d < bd) { bd = d; best = s; } });
    return best;
}

function appelerRenforts(J, liste) {
    const a = J.arene;
    liste.forEach((k, i) => {
        const x = clamp((a.x0 + a.x1) / 2 + (i - (liste.length - 1) / 2) * 90 + hasard(-20, 20), a.x0 + 60, a.x1 - 60);
        const en = creerEnnemi(J, { k, x: Math.floor(x / TS), y: Math.floor(a.y / TS), room: a.room });
        en.x = x; en.y = a.y; en.etat = 'alerte'; en.reaction = 0.4;
        J.ennemis.push(en);
        fxAnneau(J, x, a.y - 20, 40, '#ffd479', 0.4);
    });
    sonJeu('appel');
}

function contactBoss(J, e, deg, force) {
    J.soldats.forEach(s => {
        if (s.etat !== 'ok' || e.touches.has(s)) return;
        if (Math.abs(s.x - e.x) < e.w / 2 + s.w / 2 && s.y > e.y - e.h && s.y - s.h < e.y) {
            e.touches.add(s);
            degatsSoldat(J, s, deg * J.diff.deg, e);
            s.vx += signe(s.x - e.x) * force; s.vy = -240;
        }
    });
}

function majBossGlobal(J, dt) {
    const b = J.boss;
    if (!b) return;
    if (J.banniere) { J.banniere.t -= dt; if (J.banniere.t <= 0) J.banniere = null; }
    if (!J.bossActif && b.etat !== 'mort') {
        const a = J.arene;
        const dedans = J.soldats.some(s => s.etat === 'ok' && s.x > a.x0 + 30 && s.x < a.x1 && salleIdx(J, s.x, s.y) === a.room);
        if (dedans || b.pv < b.pvMax) {
            J.bossActif = true; b.etat = 'alerte'; b.mode = 'intro'; b.modeT = 1.8;
            J.banniere = { txt: b.def.nom, t: 3.4 };
            sonJeu('boss');
            // checkpoint: the arena
            J.pointsAtteints.add(-1);
        }
    }
}

function majBoss(J, e, dt) {
    const a = J.arene;
    if (!J.bossActif) { deplacer(J, e, dt); return; }
    const f = fenteArene(J, e);
    const cib = cibleBoss(J, e);
    e.modeT -= dt;
    if (e.coolT > 0) e.coolT -= dt;
    if (cib && e.mode !== 'ruee' && e.mode !== 'charge' && e.mode !== 'fente') e.face = (e.bossK === 'taurus' ? e.face : signe(cib.x - e.x) || e.face);
    const lent = J.diffNom === 'facile' ? 1.2 : J.diffNom === 'difficile' ? 0.8 : 1;
    switch (e.bossK) {
        case 'gorgo': bossGorgo(J, e, dt, cib, lent); break;
        case 'taurus': bossTaurus(J, e, dt, cib, lent); break;
        case 'sabotator': bossSabotator(J, e, dt, cib, lent); break;
        case 'ferreus': bossFerreus(J, e, dt, cib, lent); break;
        case 'horologe': bossHorologe(J, e, dt, cib, lent); break;
    }
    e.x = clamp(e.x, f.a, f.b);
    if (e.mode !== 'charge' && e.mode !== 'ruee' && e.mode !== 'fente' && e.mode !== 'roule') e.touches.clear();
}

function allerA(J, e, mode, t) { e.mode = mode; e.modeT = t; e.tirT = 0; e.compteur = 0; e.touches.clear(); }

function bossGorgo(J, e, dt, cib, lent) {
    const f = fenteArene(J, e);
    const h = e.pv / e.pvMax;
    if (e.mode === 'intro') { e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'tir', 2.4); return; }
    if (!e.invoque && h < 0.5) { e.invoque = true; allerA(J, e, 'invoque', 1.4); appelerRenforts(J, ['bl', 'bl', 'bt']); }
    switch (e.mode) {
        case 'tir': {
            e.vx = clamp(e.vx, -60, 60);
            if (cib) e.vx += clamp((signe(Math.abs(cib.x - e.x) < 200 ? e.x - cib.x : cib.x - e.x) * 90 - e.vx), -600 * dt, 600 * dt);
            e.tirT -= dt;
            if (e.tirT <= 0 && cib) {
                e.tirT = 0.7 * lent;
                const a0 = Math.atan2((cib.y - cib.h * 0.5) - (e.y - 40), cib.x - e.x);
                for (let i = -2; i <= 2; i++) projectileEnnemi(J, e, e.x + e.face * 26, e.y - 40, a0 + i * 0.09, 560, 8, { vie: 1.1, exact: true });
                sonJeu('tromblon');
            }
            if (e.modeT <= 0) allerA(J, e, 'charge_pre', 0.85 * lent);
            deplacer(J, e, dt);
            break;
        }
        case 'invoque': e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'tir', 2.4); break;
        case 'charge_pre': e.vx = 0; e.dirCharge = cib ? signe(cib.x - e.x) || 1 : 1; e.face = e.dirCharge; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'charge', 1.5); break;
        case 'charge': {
            e.vx = e.dirCharge * 430 * (h < 0.5 ? 1.15 : 1);
            deplacer(J, e, dt);
            contactBoss(J, e, 26, 330);
            if (e.bute || e.x <= f.a + 2 || e.x >= f.b - 2 || e.modeT <= 0) {
                e.bute = false;
                if (e.x <= f.a + 2 || e.x >= f.b - 2 || e.modeT > 0) { secousse(J, 9); sonJeu('casse'); popup(J, 'ÉTOURDI', e.x, e.y - e.h - 8, '#ffe08a'); allerA(J, e, 'etourdi', 2.6); }
                else allerA(J, e, 'tir', 2.4);
            }
            break;
        }
        case 'etourdi': e.vx *= 0.8; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'tir', 2.4); break;
        default: allerA(J, e, 'tir', 2.4);
    }
}

function bossTaurus(J, e, dt, cib, lent) {
    const f = fenteArene(J, e);
    const h = e.pv / e.pvMax;
    if (e.mode === 'intro') { e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'roule', 3.2); return; }
    switch (e.mode) {
        case 'roule': {
            if (cib) {
                const d = signe(cib.x - e.x);
                // turning is slow: the back stays exposed for a moment
                if (d && d !== e.face) { e.tourne = (e.tourne || 0) + dt; if (e.tourne > 1.3 * lent) { e.face = d; e.tourne = 0; } }
                else e.tourne = 0;
                e.vx += clamp(e.face * 70 - e.vx, -300 * dt, 300 * dt);
            }
            deplacer(J, e, dt);
            contactBoss(J, e, 18, 260);
            if (e.modeT <= 0) allerA(J, e, h < 0.5 && e.compteur % 2 ? 'canon' : (Math.random() < 0.5 ? 'canon' : 'ruee_pre'), 2.2);
            if (e.mode === 'ruee_pre') e.modeT = 1.1 * lent;
            break;
        }
        case 'canon': {
            e.vx *= 0.85; e.tirT -= dt;
            if (e.tirT <= 0 && e.compteur < (h < 0.5 ? 3 : 2) && cib) {
                e.compteur++; e.tirT = 0.9 * lent;
                lancerBombe(J, e, cib.x + hasard(-40, 40), cib.y - 10, 0.9, 82, 24, 1.6);
                secousse(J, 3);
            }
            deplacer(J, e, dt);
            if (e.modeT <= 0) allerA(J, e, 'roule', 3);
            break;
        }
        case 'ruee_pre': e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'ruee', 1.8); break;
        case 'ruee': {
            e.vx += clamp(e.face * (h < 0.5 ? 470 : 400) - e.vx, -900 * dt, 900 * dt);
            deplacer(J, e, dt);
            contactBoss(J, e, 30, 420);
            if (e.bute || e.x <= f.a + 2 || e.x >= f.b - 2) {
                e.bute = false; secousse(J, 12); sonJeu('explosion'); popup(J, 'ÉTOURDI', e.x, e.y - e.h - 8, '#ffe08a');
                fxEclats(J, e.x + e.face * 40, e.y - 30, '#c9a14a', 16, 260);
                allerA(J, e, 'etourdi', 3);
            } else if (e.modeT <= 0) allerA(J, e, 'roule', 3);
            break;
        }
        case 'etourdi': e.vx *= 0.85; deplacer(J, e, dt); if (e.modeT <= 0) { e.face = -e.face; allerA(J, e, 'roule', 3); } break;
        default: allerA(J, e, 'roule', 3);
    }
}

function bossSabotator(J, e, dt, cib, lent) {
    const a = J.arene;
    const h = e.pv / e.pvMax;
    if (e.mode === 'intro') { e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'lance', 2.3); return; }
    if (!e.invoque && h < 0.5) { e.invoque = true; allerA(J, e, 'invoque', 1.2); appelerRenforts(J, ['au', 'ch', 'ch']); }
    switch (e.mode) {
        case 'lance': {
            e.vx *= 0.8; e.tirT -= dt;
            if (e.tirT <= 0 && e.compteur < 3 && cib) {
                e.compteur++; e.tirT = 0.5 * lent;
                lancerBombe(J, e, cib.x + hasard(-90, 90), cib.y - 10, hasard(0.7, 1.0), 74, 26, 1.7);
            }
            deplacer(J, e, dt);
            if (e.modeT <= 0) allerA(J, e, 'teleport_out', 0.45);
            break;
        }
        case 'invoque': e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'lance', 2.3); break;
        case 'teleport_out': e.mode = 'teleport'; e.modeT = 0.5; fxEclats(J, e.x, e.y - 30, '#c27cff', 12, 180); sonJeu('teleport'); break;
        case 'teleport': {
            e.invisible = true;
            if (e.modeT <= 0) {
                let x = e.x;
                for (let k = 0; k < 12; k++) {
                    const c = clamp(hasard(a.x0 + 70, a.x1 - 70), a.x0 + 60, a.x1 - 60);
                    if (J.soldats.every(s => s.etat !== 'ok' || Math.abs(s.x - c) > 200)) { x = c; break; }
                    x = c;
                }
                e.x = x; e.y = a.y; e.vy = 0; e.invisible = false;
                fxEclats(J, e.x, e.y - 30, '#c27cff', 12, 180);
                allerA(J, e, 'lance', h < 0.5 ? 1.9 : 2.3);
            }
            break;
        }
        default: allerA(J, e, 'lance', 2.3);
    }
}

function bossFerreus(J, e, dt, cib, lent) {
    const f = fenteArene(J, e);
    const h = e.pv / e.pvMax;
    const vite = h < 0.5 ? 1.25 : 1;
    if (e.mode === 'intro') { e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'garde', 2.6); return; }
    if (!e.invoque && h < 0.5) { e.invoque = true; allerA(J, e, 'invoque', 1.2); appelerRenforts(J, ['bl', 'bl', 'lo']); }
    switch (e.mode) {
        case 'garde': {
            if (cib) e.vx += clamp(signe(cib.x - e.x) * 90 * vite - e.vx, -500 * dt, 500 * dt);
            deplacer(J, e, dt);
            if (e.modeT <= 0) allerA(J, e, 'fente_pre', 0.55 * lent);
            break;
        }
        case 'invoque': e.vx = 0; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'garde', 2.2); break;
        case 'fente_pre': e.vx = 0; e.dirCharge = cib ? signe(cib.x - e.x) || e.face : e.face; e.face = e.dirCharge; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'fente', 0.38); break;
        case 'fente': {
            e.vx = e.dirCharge * 560 * vite;
            deplacer(J, e, dt);
            contactBoss(J, e, 30, 360);
            if (e.modeT <= 0) allerA(J, e, 'combo', 1.5 / vite);
            break;
        }
        case 'combo': {
            e.vx *= 0.7; e.tirT -= dt;
            if (e.tirT <= 0 && e.compteur < 3) {
                e.compteur++; e.tirT = 0.5 / vite;
                if (cib) e.face = signe(cib.x - e.x) || e.face;
                e.atkT = 0.2; e.touches.clear();
                // a wide sword cut in front of the boss
                J.soldats.forEach(s => {
                    if (s.etat !== 'ok') return;
                    const dx = (s.x - e.x) * e.face;
                    if (dx > -10 && dx < 74 && Math.abs(s.y - e.y) < 60) { degatsSoldat(J, s, 20 * J.diff.deg, e); s.vx += e.face * 200; }
                });
                fxEclats(J, e.x + e.face * 46, e.y - 40, '#dfe7f2', 6, 200);
                sonJeu('epee');
            }
            deplacer(J, e, dt);
            if (e.modeT <= 0) allerA(J, e, 'garde', 2.4);
            break;
        }
        case 'etourdi': e.vx *= 0.8; deplacer(J, e, dt); if (e.modeT <= 0) allerA(J, e, 'combo', 1.5 / vite); break;
        default: allerA(J, e, 'garde', 2.4);
    }
}

function bossHorologe(J, e, dt, cib, lent) {
    const a = J.arene;
    const h = e.pv / e.pvMax;
    const p2 = h < 0.5;
    e.vx = 0;
    e.ouvert = e.mode === 'ouvre' || e.mode === 'etourdi';
    deplacer(J, e, dt);
    if (e.mode === 'intro') { if (e.modeT <= 0) allerA(J, e, 'obus', 3); return; }
    const suite = () => {
        e.cycle = ((e.cycle || 0) + 1);
        const prog = p2 ? ['obus', 'pendule', 'rayon', 'ouvre', 'pendule', 'obus', 'ouvre'] : ['obus', 'rayon', 'ouvre', 'obus', 'rayon', 'ouvre'];
        const m = prog[e.cycle % prog.length];
        const t = { obus: 3, rayon: 4.2, ouvre: p2 ? 3 : 3.8, pendule: 3.2 }[m];
        allerA(J, e, m, t);
        if (m === 'ouvre') { sonJeu('ouvre'); popup(J, 'LE CŒUR S’OUVRE', e.x, e.y - e.h - 10, '#ffe08a'); }
        if (J.t - (e.dernierAppel || -99) > 24 && (p2 || e.cycle > 2)) { e.dernierAppel = J.t; appelerRenforts(J, p2 ? ['ch', 'ch', 'au'] : ['ch', 'ch']); }
    };
    switch (e.mode) {
        case 'obus': {
            e.tirT -= dt;
            if (e.tirT <= 0 && e.compteur < (p2 ? 5 : 3)) {
                e.compteur++; e.tirT = (p2 ? 0.5 : 0.75) * lent;
                const vivant = J.soldats.filter(s => s.etat === 'ok');
                const c = vivant.length ? vivant[Math.floor(Math.random() * vivant.length)] : cib;
                if (c) lancerBombe(J, { x: e.x, y: e.y - e.h * 0.4, face: signe(c.x - e.x) || -1, h: e.h }, c.x + hasard(-30, 30), c.y - 10, 1.0, 84, 28, 1.7);
            }
            if (e.modeT <= 0) suite();
            break;
        }
        case 'rayon': {
            if (e.compteur === 0 || (e.compteur < (p2 ? 4 : 3) && e.tirT <= -0.55)) {
                const c = cib;
                if (c && (e.compteur === 0 || e.tirT <= -0.55)) {
                    e.compteur++; e.tirT = 0.9 * lent;
                    e.vagues.push({ x: c.x, t: 0.9 * lent, tir: false });
                    sonJeu('alerte');
                }
            }
            e.tirT -= dt;
            for (let i = e.vagues.length - 1; i >= 0; i--) {
                const v = e.vagues[i];
                v.t -= dt;
                if (v.t <= 0 && !v.tir) {
                    v.tir = true; v.fin = 0.35;
                    sonJeu('rayon'); secousse(J, 4);
                    J.soldats.forEach(s => { if (s.etat === 'ok' && Math.abs(s.x - v.x) < 22) degatsSoldat(J, s, 34 * J.diff.deg, e); });
                    J.ennemis.forEach(q => { if (q !== e && q.etat !== 'mort' && Math.abs(q.x - v.x) < 22) { /* does not harm its own */ } });
                }
                if (v.tir) { v.fin -= dt; if (v.fin <= 0) e.vagues.splice(i, 1); }
            }
            if (e.modeT <= 0) { e.vagues.length = 0; suite(); }
            break;
        }
        case 'pendule': {
            e.tirT -= dt;
            if (e.tirT <= 0 && e.compteur < 4) {
                e.compteur++; e.tirT = 0.85 * lent;
                const dir = e.compteur % 2 ? -1 : 1;
                projectileEnnemi(J, e, e.x + dir * (e.w / 2 + 6), a.y - 12, dir > 0 ? 0 : Math.PI, 330, 24, { exact: true, vie: 4.5, longueur: 30, gros: 1, couleur: '#e9c46a' });
                sonJeu('pendule');
            }
            if (e.modeT <= 0) suite();
            break;
        }
        case 'ouvre': if (e.modeT <= 0) suite(); break;
        case 'etourdi': if (e.modeT <= 0) suite(); break;
        default: allerA(J, e, 'obus', 3);
    }
}
