"use strict";

/* Save data: one profile in localStorage, a pasteable save code, and strict normalisation of whatever is loaded. */

const CLE_SAVE = 'arcade_porta_fracta_save';
const CLE_SON = 'arcade_porta_fracta_son';
const ID_MISSIONS = ['rue', 'entrepot', 'palais', 'fort', 'citadelle'];

function soldatNeuf(classe) {
    const cl = CLASSES[classe];
    return { classe, xp: 0, competences: [], arme: cl.arme0, armure: 'tunique', tenue: cl.tenue };
}

function profilNeuf() {
    const soldats = {};
    CLASSES_ORDRE.forEach(c => { soldats[c] = soldatNeuf(c); });
    const armes = {};
    CLASSES_ORDRE.forEach(c => { armes[c] = [CLASSES[c].arme0]; });
    return {
        v: 1, soldats, armes, armures: ['tunique'], deniers: 120, stock: { soins: 2, charges: 2 },
        escouade: ['fusilier', 'eclaireur', 'sapeur'],
        missions: {}, vu: { histoire: false, fin: false, abbe: [], camp: false }, poupees: [],
        options: { joueurs: 1, difficulte: 'normal', assist: true, soldatJ2: 'eclaireur' },
        stats: { tues: 0, portes: 0, tombes: 0, parties: 0, temps: 0 }
    };
}

function nbMissionsFaites(p) { return ID_MISSIONS.filter(id => p.missions[id] && p.missions[id].fait).length; }

function missionOuverte(p, id) {
    const i = ID_MISSIONS.indexOf(id);
    return i <= 0 || Boolean(p.missions[ID_MISSIONS[i - 1]] && p.missions[ID_MISSIONS[i - 1]].fait);
}

function tenueDebloquee(p, cle) {
    const t = TENUES[cle];
    return Boolean(t) && nbMissionsFaites(p) >= t.debloque;
}

function classeDisponible(p, classe) {
    return classe !== 'aumonier' || Boolean(p.missions.rue && p.missions.rue.fait);
}

const entierBorne = (v, a, b, def) => (Number.isFinite(Number(v)) ? Math.max(a, Math.min(b, Math.round(Number(v)))) : def);

function normaliserProfil(brut) {
    const p = profilNeuf();
    if (!brut || typeof brut !== 'object') return p;
    p.deniers = entierBorne(brut.deniers, 0, 999999, p.deniers);
    if (brut.stock) {
        p.stock.soins = entierBorne(brut.stock.soins, 0, 12, p.stock.soins);
        p.stock.charges = entierBorne(brut.stock.charges, 0, 12, p.stock.charges);
    }
    CLASSES_ORDRE.forEach(c => {
        const b = brut.soldats && brut.soldats[c];
        const s = p.soldats[c];
        if (b) {
            s.xp = entierBorne(b.xp, 0, 99999, 0);
            const ids = (COMPETENCES[c] || []).map(n => n.id);
            s.competences = Array.isArray(b.competences) ? b.competences.filter((id, i, a) => ids.includes(id) && a.indexOf(id) === i) : [];
            s.competences = s.competences.slice(0, Math.max(0, niveauPourXp(s.xp) - 1));
            if (ARMES[b.arme] && ARMES[b.arme].classe === c) s.arme = b.arme;
            if (ARMURES[b.armure]) s.armure = b.armure;
            if (TENUES[b.tenue]) s.tenue = b.tenue;
        }
        const possedees = brut.armes && Array.isArray(brut.armes[c]) ? brut.armes[c].filter(k => ARMES[k] && ARMES[k].classe === c) : [];
        p.armes[c] = Array.from(new Set([CLASSES[c].arme0].concat(possedees, [s.arme])));
    });
    p.armures = Array.from(new Set(['tunique'].concat(Array.isArray(brut.armures) ? brut.armures.filter(k => ARMURES[k]) : [])));
    CLASSES_ORDRE.forEach(c => { if (!p.armures.includes(p.soldats[c].armure)) p.armures.push(p.soldats[c].armure); });
    if (brut.missions && typeof brut.missions === 'object') {
        ID_MISSIONS.forEach(id => {
            const m = brut.missions[id];
            if (m && m.fait) p.missions[id] = { fait: true, etoiles: entierBorne(m.etoiles, 0, 3, 1), temps: entierBorne(m.temps, 0, 99999, 0), poupee: Boolean(m.poupee), tues: entierBorne(m.tues, 0, 999, 0), score: entierBorne(m.score, 0, 9999999, 0) };
        });
    }
    // a mission cannot be done before the one before it
    ID_MISSIONS.forEach((id, i) => { if (i > 0 && p.missions[id] && !p.missions[ID_MISSIONS[i - 1]]) delete p.missions[id]; });
    if (Array.isArray(brut.escouade)) {
        const e = Array.from(new Set(brut.escouade.filter(c => CLASSES[c] && classeDisponible(p, c)))).slice(0, MAX_ESCOUADE);
        if (e.length >= 2) p.escouade = e;
    }
    if (!p.escouade.length) p.escouade = ['fusilier', 'eclaireur', 'sapeur'];
    if (brut.vu) {
        p.vu.histoire = Boolean(brut.vu.histoire); p.vu.fin = Boolean(brut.vu.fin); p.vu.camp = Boolean(brut.vu.camp);
        p.vu.abbe = Array.isArray(brut.vu.abbe) ? brut.vu.abbe.filter(k => typeof k === 'string').slice(0, 12) : [];
    }
    p.poupees = Array.isArray(brut.poupees) ? brut.poupees.filter(id => ID_MISSIONS.includes(id)) : [];
    if (brut.options) {
        p.options.joueurs = brut.options.joueurs === 2 ? 2 : 1;
        p.options.difficulte = DIFFICULTES[brut.options.difficulte] ? brut.options.difficulte : 'normal';
        p.options.assist = brut.options.assist !== false;
        p.options.soldatJ2 = CLASSES[brut.options.soldatJ2] ? brut.options.soldatJ2 : 'eclaireur';
    }
    if (brut.stats) Object.keys(p.stats).forEach(k => { p.stats[k] = entierBorne(brut.stats[k], 0, 99999999, 0); });
    return p;
}

function chargerProfil() {
    try {
        const t = localStorage.getItem(CLE_SAVE);
        if (!t) return profilNeuf();
        return normaliserProfil(JSON.parse(t));
    } catch (e) { return profilNeuf(); }
}

function enregistrerProfil(p) {
    try { localStorage.setItem(CLE_SAVE, JSON.stringify(p)); } catch (e) { /* storage full or refused */ }
}

/* The save code: a short prefix, then the profile as base64 text. */
function exporterCode(p) {
    const json = JSON.stringify(p);
    return 'PF1-' + btoa(unescape(encodeURIComponent(json))).replace(/=+$/, '');
}

function importerCode(texte) {
    const t = String(texte || '').trim().replace(/\s+/g, '');
    if (!t.startsWith('PF1-')) return null;
    try {
        const json = decodeURIComponent(escape(atob(t.slice(4))));
        const brut = JSON.parse(json);
        if (!brut || typeof brut !== 'object' || !brut.soldats) return null;
        return normaliserProfil(brut);
    } catch (e) { return null; }
}

if (typeof module !== 'undefined') module.exports = { profilNeuf, normaliserProfil, exporterCode, importerCode };
