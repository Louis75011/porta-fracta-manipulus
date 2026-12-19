"use strict";

/* Inputs: keyboard (by key position), gamepads (first pad is player 1, second is player 2) and the on-screen touch buttons. */

const entrees = (() => {
    const tenues = new Set();
    const coups = new Set();
    const pads = [];                      // [{ id, a: axes, b: buttons[], p: previous buttons[] }]
    let derniereManette = 0;

    const J1 = { gauche: 'KeyA', droite: 'KeyD', haut: 'KeyW', bas: 'KeyS', tir: 'KeyF', coup: 'KeyG', special: 'KeyH', recharge: 'KeyR', viseH: 'KeyT', viseB: 'KeyV', swap: 'KeyE' };
    const J2 = { gauche: 'ArrowLeft', droite: 'ArrowRight', haut: 'ArrowUp', bas: 'ArrowDown', tir: 'KeyK', coup: 'KeyL', special: 'KeyI', recharge: 'KeyJ', viseH: 'KeyU', viseB: 'KeyN', swap: 'KeyP' };
    const TOUCHES_JEU = new Set(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', ...Object.values(J1), ...Object.values(J2), 'Digit1', 'Digit2', 'Digit3', 'KeyY']);

    window.addEventListener('keydown', (e) => {
        if (e.repeat) { if (typeof jeu !== 'undefined' && jeu && TOUCHES_JEU.has(e.code) && !surChamp(e)) e.preventDefault(); return; }
        if (!tenues.has(e.code)) coups.add(e.code);
        tenues.add(e.code);
        if (typeof jeu !== 'undefined' && jeu && TOUCHES_JEU.has(e.code) && !surChamp(e) && !(typeof Salle !== 'undefined' && Salle.isOpen())) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { tenues.delete(e.code); });
    window.addEventListener('blur', () => { tenues.clear(); });
    function surChamp(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'); }

    const tenue = (c) => tenues.has(c);
    const coup = (c) => coups.has(c);

    /* ---------- Gamepads ---------- */
    function sonder() {
        const liste = (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []).filter(p => p && p.connected);
        liste.sort((x, y) => x.index - y.index);
        liste.forEach((p, i) => {
            if (!pads[i] || pads[i].index !== p.index) pads[i] = { index: p.index, id: p.id, a: [0, 0, 0, 0], b: [], p: [] };
            const q = pads[i];
            q.p = q.b;
            q.a = Array.from(p.axes || []);
            q.b = Array.from(p.buttons || []).map(b => (typeof b === 'object' ? (b.pressed || b.value > 0.5) : Boolean(b)));
            if (q.b.some((v, k) => v && !q.p[k])) derniereManette = performance.now();
        });
        pads.length = liste.length;
    }
    const padTenu = (i, k) => Boolean(pads[i] && pads[i].b[k]);
    const padCoup = (i, k) => Boolean(pads[i] && pads[i].b[k] && !pads[i].p[k]);
    const axe = (i, k) => (pads[i] && Math.abs(pads[i].a[k] || 0) > 0.3 ? pads[i].a[k] : 0);

    function nbManettes() { return pads.length; }
    function manetteRecente() { return performance.now() - derniereManette < 4000; }

    /* ---------- One player ---------- */
    function lire(slot, nbJoueurs) {
        const solo = nbJoueurs <= 1;
        const jeuxTouches = solo ? [J1, J2] : [slot === 0 ? J1 : J2];
        const padI = solo ? 0 : slot;
        const enSolo = solo && pads.length > 1 ? [0, 1] : [padI];
        let dx = 0, dy = 0, saut = false, sautTenu = false, tir = false, coupP = false, special = false, recharge = false, vise = 0, swap = false, stick = null;
        jeuxTouches.forEach(k => {
            if (tenue(k.gauche)) dx -= 1;
            if (tenue(k.droite)) dx += 1;
            if (tenue(k.bas)) dy = 1;
            if (coup(k.haut)) saut = true;
            if (tenue(k.haut)) sautTenu = true;
            if (tenue(k.tir)) tir = true;
            if (coup(k.coup)) coupP = true;
            if (coup(k.special)) special = true;
            if (coup(k.recharge)) recharge = true;
            if (tenue(k.viseH)) vise = -1;
            if (tenue(k.viseB)) vise = 1;
            if (coup(k.swap)) swap = true;
        });
        if (solo) {
            if (coup('Space')) saut = true;
            if (tenue('Space')) sautTenu = true;
        }
        enSolo.forEach(i => {
            if (!pads[i]) return;
            const ax = axe(i, 0), ay = axe(i, 1);
            if (ax) dx += ax > 0 ? 1 : -1;
            if (padTenu(i, 14)) dx -= 1;
            if (padTenu(i, 15)) dx += 1;
            if (ay > 0.6 || padTenu(i, 13)) dy = 1;
            if (padCoup(i, 0)) saut = true;
            if (padTenu(i, 0)) sautTenu = true;
            if (padTenu(i, 2) || padTenu(i, 7)) tir = true;
            if (padCoup(i, 1)) coupP = true;
            if (padCoup(i, 3)) special = true;
            if (padCoup(i, 8) || padCoup(i, 6)) recharge = true;
            if (padCoup(i, 4)) swap = true;
            const rx = axe(i, 2), ry = axe(i, 3);
            if (Math.hypot(rx, ry) > 0.5) stick = Math.atan2(ry, rx);
            if (padTenu(i, 12) && !stick) dy = dy;          // d-pad up is kept free: the jump is on A
        });
        dx = Math.max(-1, Math.min(1, dx));
        const sol = { dx, dy, sautPresse: saut, sautTenu, tir, coup: coupP, special, recharge, vise, swap, stick, ordre: null, ordreSuivant: false };
        if (slot === 0) {
            if (coup('Digit1')) sol.ordre = 'suivre';
            if (coup('Digit2')) sol.ordre = 'tenir';
            if (coup('Digit3')) sol.ordre = 'enfoncer';
            if (coup('KeyY') || coup('Tab')) sol.ordreSuivant = true;
            enSolo.forEach(i => { if (padCoup(i, 5)) sol.ordreSuivant = true; });
        }
        return sol;
    }

    /* Menu navigation: edges of the first pad, plus the keys. */
    function menu() {
        const r = { haut: false, bas: false, gauche: false, droite: false, ok: false, retour: false, onglet: 0 };
        for (let i = 0; i < pads.length; i++) {
            const ay = axe(i, 1), ax = axe(i, 0);
            const h = padCoup(i, 12) || (ay < -0.6 && !(pads[i].lastAy < -0.6));
            const b = padCoup(i, 13) || (ay > 0.6 && !(pads[i].lastAy > 0.6));
            const g = padCoup(i, 14) || (ax < -0.6 && !(pads[i].lastAx < -0.6));
            const d = padCoup(i, 15) || (ax > 0.6 && !(pads[i].lastAx > 0.6));
            pads[i].lastAy = ay; pads[i].lastAx = ax;
            r.haut = r.haut || h; r.bas = r.bas || b; r.gauche = r.gauche || g; r.droite = r.droite || d;
            if (padCoup(i, 0)) r.ok = true;
            if (padCoup(i, 1)) r.retour = true;
            if (padCoup(i, 4)) r.onglet = -1;
            if (padCoup(i, 5)) r.onglet = 1;
        }
        return r;
    }

    function fin() { coups.clear(); }

    return { lire, menu, sonder, fin, tenue, coup, nbManettes, manetteRecente, padTenu, padCoup };
})();

function lireJoueur(slot, nb) { return entrees.lire(slot, nb); }
