"use strict";

/* Screens (title, story, camp, briefing, results) and the main loop. The mission itself is drawn on the canvas. */

const App = {
    profil: null, ecran: 'titre', onglet: 'missions', soldatSel: 'fusilier', missionSel: 'rue', resultat: null,
    derniere: 0, replisMsg: 0, conseil: 0, theme: null, tFond: 0, guideOuvert: false
};

const $ = (s) => document.querySelector(s);
const TEMPS_CIBLE = { rue: 480, entrepot: 420, palais: 600, fort: 540, citadelle: 600 };
const ONGLETS = [['missions', 'Missions'], ['escouade', 'Escouade'], ['talents', 'Talents'], ['arsenal', 'Arsenal'], ['uniformes', 'Uniformes'], ['partie', 'Partie']];

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- Portraits (the soldier drawn on a small canvas) ---------- */
function previsualiser(cv, classe, tenue, armeCle) {
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    c.save();
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(0, cv.height - 10, cv.width, 10);
    const k = cv.height / 84;
    c.translate(cv.width / 2 - 4 * k, cv.height - 8); c.scale(k, k);
    const arme = ARMES[armeCle || CLASSES[classe].arme0];
    const fake = { etat: 'ok', x: 0, y: 0, face: 1, vx: 0, marcheT: 0, angle: -0.1, flash: 0, recul: 0, coupAnim: 0, chargeT: 0, hit: 0, invul: 0, bouclierT: 0, crouch: false, sol: true, cls: classe, tenue, st: { arme } };
    c.translate(-fake.x, -fake.y);
    const faux = { t: 0 };
    // dessinerSoldat draws at the soldier position
    dessinerSoldat(c, fake, faux);
    c.restore();
}

function dessinerPrevisualisations() {
    document.querySelectorAll('canvas[data-prev]').forEach(cv => {
        const [cl, te, ar] = cv.dataset.prev.split(':');
        previsualiser(cv, cl, te, ar || null);
    });
}

/* ---------- Overlay helpers ---------- */
function montrer(classe, html) {
    const e = $('#ecran');
    e.className = 'ecran ' + classe;
    e.innerHTML = html;
    e.hidden = false;
    document.body.classList.remove('en-mission');
    dessinerPrevisualisations();
    const premier = e.querySelector('[data-focus]') || e.querySelector('button:not([disabled])');
    if (premier) premier.focus({ preventScroll: true });
}
function cacher() { const e = $('#ecran'); e.hidden = true; e.innerHTML = ''; document.body.classList.add('en-mission'); }

function etoilesHtml(n) { return '<span class="etoiles" aria-label="' + n + ' étoile(s)">' + '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i></span>'; }

function barreXp(sd) {
    const niv = niveauPourXp(sd.xp);
    const a = XP_NIVEAUX[niv - 1], b = XP_NIVEAUX[niv] === undefined ? a : XP_NIVEAUX[niv];
    const k = b === a ? 1 : (sd.xp - a) / (b - a);
    return '<div class="barre"><i style="width:' + Math.round(k * 100) + '%"></i></div>';
}

function nomSoldat(c) { return CLASSES[c].prenom + ' ' + CLASSES[c].nom_famille; }
function ligneSoldat(sd) {
    const niv = niveauPourXp(sd.xp);
    return gradeDe(niv) + ', niveau ' + niv;
}

/* ---------- Title ---------- */
function ecranTitre() {
    App.ecran = 'titre'; App.theme = 'titre';
    audio.musique('titre');
    const p = App.profil;
    const a = nbMissionsFaites(p) > 0 || p.vu.histoire;
    montrer('titre',
        '<div class="logo"><div class="surtitre">Salle de jeux de Louis</div><h1>Porta Fracta</h1><h2>Manipulus Fortis</h2><p class="devise">' + DEVISE + '</p></div>' +
        '<div class="menu-titre">' +
        (a ? '<button data-act="continuer" data-focus>Continuer la campagne</button><button data-act="nouvelle">Nouvelle campagne</button>' : '<button data-act="nouvelle" data-focus>Commencer la campagne</button>') +
        '<button data-act="guide">Comment jouer</button>' +
        '<button data-act="reglages">Réglages et sauvegarde</button>' +
        '<button data-act="portail">Retour à la salle de jeux</button>' +
        '</div>' +
        '<p class="pied">Un jeu de Louis Rouanet, d’après l’esprit de Door Kickers. Les uniformes sont ceux de l’Europe catholique et patriote d’autrefois.</p>');
}

/* ---------- Story ---------- */
function ecranRecit(slides, suite, i) {
    i = i || 0;
    const s = slides[i];
    App.ecran = 'recit';
    montrer('recit',
        '<div class="carte-recit"><div class="num">' + (i + 1) + ' / ' + slides.length + '</div><h2>' + esc(s.titre) + '</h2><p>' + esc(s.texte) + '</p>' +
        '<div class="bas"><button data-act="recit-passer" data-retour>Passer</button><button data-act="recit-suite" data-focus data-i="' + i + '">' + (i + 1 < slides.length ? 'Suite' : 'Continuer') + '</button></div></div>');
    App.recitSuite = suite; App.recitSlides = slides;
}

/* ---------- Camp ---------- */
function abbeCle() { return Math.min(5, nbMissionsFaites(App.profil)); }

function appliquerDonAbbe() {
    const p = App.profil, n = abbeCle(), cle = 'n' + n;
    if (p.vu.abbe.includes(cle)) return null;
    p.vu.abbe.push(cle);
    const a = ABBE[n];
    if (a && a.don) {
        if (a.don.soins) p.stock.soins = Math.min(PROVISIONS.soins.max, p.stock.soins + a.don.soins);
        if (a.don.charges) p.stock.charges = Math.min(PROVISIONS.charges.max, p.stock.charges + a.don.charges);
    }
    enregistrerProfil(p);
    return a;
}

function ecranCamp(onglet) {
    const p = App.profil;
    App.ecran = 'camp'; App.theme = 'camp';
    if (onglet) App.onglet = onglet;
    audio.musique('camp');
    const nouveau = appliquerDonAbbe();
    if (nouveau) App.abbeNouveau = nouveau;
    const tabs = ONGLETS.map(([k, n]) => '<button class="onglet' + (k === App.onglet ? ' actif' : '') + '" data-act="onglet" data-k="' + k + '">' + n + '</button>').join('');
    let corps = '';
    if (App.onglet === 'missions') corps = htmlMissions();
    else if (App.onglet === 'escouade') corps = htmlEscouade();
    else if (App.onglet === 'talents') corps = htmlTalents();
    else if (App.onglet === 'arsenal') corps = htmlArsenal();
    else if (App.onglet === 'uniformes') corps = htmlUniformes();
    else corps = htmlPartie();
    montrer('camp',
        '<div class="entete"><div class="titre-camp">Le camp du manipule</div><div class="bourse">Deniers <b>' + p.deniers + '</b> · Trousses <b>' + p.stock.soins + '</b> · Charges <b>' + p.stock.charges + '</b></div></div>' +
        '<div class="onglets">' + tabs + '</div><div class="corps">' + corps + '</div>' +
        '<div class="pied-camp"><button data-act="titre" data-retour>Titre</button><button data-act="reglages">Réglages</button></div>');
    const actif = document.querySelector('.onglet.actif');
    if (actif && !document.activeElement.closest('.corps')) actif.focus({ preventScroll: true });
}

function htmlMissions() {
    const p = App.profil;
    let h = '';
    const a = ABBE[abbeCle()];
    if (a) h += '<div class="abbe"><b>Abbé Benoît</b><p>' + esc(a.texte) + '</p>' + (a.don && App.abbeNouveau === a ? '<p class="don">L’abbé vous laisse ' + Object.keys(a.don).map(k => a.don[k] + (k === 'soins' ? ' trousse' : ' charge')).join(' et ') + '.</p>' : '') + '</div>';
    h += '<div class="cartes">';
    MISSIONS.forEach(m => {
        const ouverte = missionOuverte(p, m.id);
        const f = p.missions[m.id];
        h += '<div class="carte' + (ouverte ? '' : ' fermee') + '"><div class="num">Mission ' + m.numero + '</div><h3>' + esc(m.titre) + '</h3><div class="sous">' + esc(m.sous) + '</div>' +
            '<p>' + esc(m.resume) + '</p>' +
            (f ? '<div class="resu">' + etoilesHtml(f.etoiles) + (p.poupees.includes(m.id) ? ' <span title="' + POUPEE.nom + '" class="poupee">♥</span>' : '') + ' <small>' + Math.floor(f.temps / 60) + ' min ' + (f.temps % 60) + ' s</small></div>' : '') +
            '<button data-act="briefing" data-id="' + m.id + '"' + (ouverte ? '' : ' disabled') + '>' + (ouverte ? (f ? 'Rejouer' : 'Briefing') : 'Fermée') + '</button></div>';
    });
    h += '</div>';
    h += '<p class="clin">' + esc(CLINS[(nbMissionsFaites(p) + App.conseil) % CLINS.length]) + '</p>';
    return h;
}

function htmlEscouade() {
    const p = App.profil;
    let h = '<p class="aide">Trois à quatre soldats partent en mission. Le Frère Anselme rejoint le camp après la première victoire.</p><div class="cartes soldats">';
    CLASSES_ORDRE.forEach(c => {
        const sd = p.soldats[c], cl = CLASSES[c], st = statsDe(sd);
        const dispo = classeDisponible(p, c), dedans = p.escouade.includes(c);
        const retirer = dedans && p.escouade.length > 3;
        const ajouter = !dedans && dispo && p.escouade.length < MAX_ESCOUADE;
        h += '<div class="carte soldat' + (dedans ? ' dedans' : '') + (dispo ? '' : ' fermee') + '"><canvas data-prev="' + c + ':' + sd.tenue + ':' + sd.arme + '" width="84" height="110"></canvas>' +
            '<div class="info"><h3>' + nomSoldat(c) + '</h3><div class="sous">' + cl.nom + ' · ' + ligneSoldat(sd) + '</div>' + barreXp(sd) +
            '<p>' + esc(cl.role) + '</p><p class="stat">Forces ' + st.pv + ' · Dégâts ' + Math.round(st.deg) + ' · Talent : ' + cl.specialNom + '</p>' +
            '<button data-act="escouade-bascule" data-c="' + c + '"' + ((retirer || ajouter) ? '' : ' disabled') + '>' + (!dispo ? 'Pas encore au camp' : dedans ? (retirer ? 'Laisser au camp' : 'Dans l’escouade (3 minimum)') : (ajouter ? 'Dans l’escouade' : 'Escouade complète')) + '</button></div></div>';
    });
    return h + '</div>';
}

function selecteurSoldat() {
    const p = App.profil;
    return '<div class="choix-soldat">' + CLASSES_ORDRE.filter(c => classeDisponible(p, c)).map(c => '<button class="' + (App.soldatSel === c ? 'actif' : '') + '" data-act="soldat" data-c="' + c + '">' + CLASSES[c].nom + ' ' + niveauPourXp(p.soldats[c].xp) + '</button>').join('') + '</div>';
}

function htmlTalents() {
    const p = App.profil;
    if (!classeDisponible(p, App.soldatSel)) App.soldatSel = 'fusilier';
    const c = App.soldatSel, sd = p.soldats[c], arbre = COMPETENCES[c];
    const pts = pointsCompetence(sd);
    let h = selecteurSoldat() + '<div class="entete-sol"><b>' + nomSoldat(c) + '</b> : ' + ligneSoldat(sd) + barreXp(sd) + '<span class="pts">Points à placer : <b>' + pts + '</b></span></div>';
    h += '<div class="arbre">';
    for (let b = 0; b < 3; b++) {
        h += '<div class="branche"><h4>' + esc(arbre[b * 3].branche) + '</h4>';
        for (let t = 0; t < 3; t++) {
            const n = arbre[b * 3 + t];
            const possede = sd.competences.includes(n.id), ok = competenceAchetable(sd, n);
            h += '<button class="noeud' + (possede ? ' possede' : ok ? ' dispo' : '') + '" data-act="talent" data-id="' + n.id + '"' + (ok ? '' : ' disabled') + '><b>' + esc(n.nom) + '</b><span>' + esc(descMods(n.mods)) + '</span><i>' + (possede ? 'Acquis' : ok ? 'Choisir' : (t > 0 && !sd.competences.includes(arbre[b * 3 + t - 1].id) ? 'Palier précédent requis' : 'Pas de point')) + '</i></button>';
        }
        h += '</div>';
    }
    return h + '</div><p class="aide">Chaque niveau gagné donne un point. Un palier demande le palier précédent de la même branche.</p>';
}

function htmlArsenal() {
    const p = App.profil;
    if (!classeDisponible(p, App.soldatSel)) App.soldatSel = 'fusilier';
    const c = App.soldatSel, sd = p.soldats[c];
    let h = selecteurSoldat() + '<div class="deux"><div><h4>Armes de ' + CLASSES[c].nom + '</h4>';
    ARMES_PAR_CLASSE[c].forEach(k => {
        const a = ARMES[k], possede = p.armes[c].includes(k), porte = sd.arme === k;
        h += '<div class="ligne' + (porte ? ' porte' : '') + '"><div><b>' + esc(a.nom) + '</b><small>' + esc(a.texte) + '</small><small>Dégâts ' + a.dmg + (a.nb > 1 ? ' x ' + a.nb : '') + ' · ' + a.cad + ' coups/s · portée ' + a.portee + ' · chargeur ' + a.mag + '</small></div>' +
            (porte ? '<span class="tag">Équipée</span>' : possede ? '<button data-act="equiper-arme" data-k="' + k + '">Équiper</button>' : '<button data-act="acheter-arme" data-k="' + k + '"' + (p.deniers >= a.prix ? '' : ' disabled') + '>' + a.prix + ' deniers</button>') + '</div>';
    });
    h += '</div><div><h4>Armures</h4>';
    ARMURES_ORDRE.forEach(k => {
        const a = ARMURES[k], possede = p.armures.includes(k), porte = sd.armure === k;
        h += '<div class="ligne' + (porte ? ' porte' : '') + '"><div><b>' + esc(a.nom) + '</b><small>' + esc(a.texte) + '</small><small>Forces +' + Math.round(a.pv * 100) + ' % · coups reçus -' + Math.round(a.red * 100) + ' %</small></div>' +
            (porte ? '<span class="tag">Portée</span>' : possede ? '<button data-act="equiper-armure" data-k="' + k + '">Revêtir</button>' : '<button data-act="acheter-armure" data-k="' + k + '"' + (p.deniers >= a.prix ? '' : ' disabled') + '>' + a.prix + ' deniers</button>') + '</div>';
    });
    h += '<h4>Infirmerie de Sœur Clara et poudrière</h4>';
    ['soins', 'charges'].forEach(k => {
        const v = PROVISIONS[k], n = p.stock[k];
        h += '<div class="ligne"><div><b>' + v.nom + '</b> <small>(' + n + ' / ' + v.max + ')</small><small>' + esc(v.texte) + '</small></div><button data-act="acheter-prov" data-k="' + k + '"' + (p.deniers >= v.prix && n < v.max ? '' : ' disabled') + '>' + v.prix + ' deniers</button></div>';
    });
    return h + '</div></div>';
}

function htmlUniformes() {
    const p = App.profil;
    if (!classeDisponible(p, App.soldatSel)) App.soldatSel = 'fusilier';
    const c = App.soldatSel, sd = p.soldats[c];
    let h = selecteurSoldat() + '<div class="cartes uniformes">';
    TENUES_ORDRE.forEach(k => {
        const t = TENUES[k], ok = tenueDebloquee(p, k);
        h += '<div class="carte' + (sd.tenue === k ? ' dedans' : '') + (ok ? '' : ' fermee') + '"><canvas data-prev="' + c + ':' + k + ':' + sd.arme + '" width="84" height="110"></canvas><h3>' + esc(t.nom) + '</h3><p>' + esc(t.note) + '</p>' +
            '<button data-act="tenue" data-k="' + k + '"' + (ok && sd.tenue !== k ? '' : ' disabled') + '>' + (sd.tenue === k ? 'Portée' : ok ? 'Revêtir' : 'Après ' + t.debloque + ' missions') + '</button></div>';
    });
    return h + '</div><p class="aide">Les uniformes sont purement décoratifs : ceux de l’Europe d’autrefois, zouaves pontificaux, chasseurs alpins, grenadiers, poilus, cuirassiers et gardes suisses.</p>';
}

function htmlPartie() {
    const p = App.profil, o = p.options;
    const solde = p.escouade.map(c => '<option value="' + c + '"' + (o.soldatJ2 === c ? ' selected' : '') + '>' + CLASSES[c].nom + '</option>').join('');
    const solde1 = p.escouade.map(c => '<option value="' + c + '"' + ((o.soldatJ1 || p.escouade[0]) === c ? ' selected' : '') + '>' + CLASSES[c].nom + '</option>').join('');
    return '<div class="deux"><div><h4>Joueurs</h4><div class="choix-soldat"><button class="' + (o.joueurs === 1 ? 'actif' : '') + '" data-act="joueurs" data-n="1">1 joueur</button><button class="' + (o.joueurs === 2 ? 'actif' : '') + '" data-act="joueurs" data-n="2">2 joueurs (même écran)</button></div>' +
        '<label class="champ">Soldat du joueur 1 <select data-act-change="soldatJ1">' + solde1 + '</select></label>' +
        (o.joueurs === 2 ? '<label class="champ">Soldat du joueur 2 <select data-act-change="soldatJ2">' + solde + '</select></label>' : '') +
        '<h4>Visée</h4><div class="choix-soldat"><button class="' + (o.assist ? 'actif' : '') + '" data-act="assist" data-v="1">Aide à la visée</button><button class="' + (!o.assist ? 'actif' : '') + '" data-act="assist" data-v="0">Visée libre</button></div>' +
        '<p class="aide">La difficulté (Facile, Normal, Difficile) se règle dans Réglages : elle change la force des ennemis, les replis permis et le temps avant qu’un soldat à terre ne soit perdu.</p></div>' +
        '<div><h4>Campagne</h4><p>Missions terminées : <b>' + nbMissionsFaites(p) + ' / 5</b>. Poupées trouvées : <b>' + p.poupees.length + ' / 5</b>.</p><p>Ennemis vaincus : <b>' + p.stats.tues + '</b> · Portes enfoncées : <b>' + p.stats.portes + '</b>.</p>' +
        '<button data-act="guide">Comment jouer</button> <button data-act="reglages">Code de sauvegarde</button></div></div>';
}

/* ---------- Briefing ---------- */
function ecranBriefing(id) {
    const m = missionParId(id), p = App.profil;
    App.ecran = 'briefing'; App.missionSel = id;
    const N = construireNiveau(m);
    const squad = p.escouade.map(c => '<div class="mini"><canvas data-prev="' + c + ':' + p.soldats[c].tenue + ':' + p.soldats[c].arme + '" width="56" height="74"></canvas><b>' + CLASSES[c].prenom + '</b><small>' + CLASSES[c].nom + '</small></div>').join('');
    const plus = N.doors.filter(d => d.type !== 'bois').length;
    montrer('briefing',
        '<div class="carte-recit large"><div class="num">Mission ' + m.numero + '</div><h2>' + esc(m.titre) + '</h2><div class="sous">' + esc(m.sous) + '</div><p>' + esc(m.resume) + '</p><p><b>Objectif :</b> ' + esc(m.objectif) + '</p>' +
        '<p class="stat">' + N.rooms.length + ' salles · ' + N.doors.length + ' portes dont ' + plus + ' renforcées ou d’acier · ' + N.ennemis.length + ' ennemis · récompense ' + m.recompense + ' deniers</p>' +
        '<div class="mini-liste">' + squad + '</div><p class="clin">' + esc(CONSEILS[(m.numero + App.conseil) % CONSEILS.length]) + '</p>' +
        '<div class="bas"><button data-act="camp" data-retour>Retour au camp</button><button data-act="partir" data-id="' + id + '" data-focus>Partir en mission</button></div></div>');
}

/* ---------- Mission ---------- */
function lancerMission(id) {
    const p = App.profil, o = p.options;
    const diff = typeof Salle !== 'undefined' ? Salle.difficulty() : 'normal';
    if (o.soldatJ1 && p.escouade.includes(o.soldatJ1)) p.escouade = [o.soldatJ1].concat(p.escouade.filter(c => c !== o.soldatJ1));
    creerMission(id, p, { joueurs: o.joueurs, diff, assist: o.assist });
    jeu.vue = { w: VUE_W, h: VUE_H };
    jeu.indiceVu = {};
    App.ecran = 'mission'; App.theme = jeu.mission.theme;
    cacher();
    audio.musique(jeu.mission.theme);
    audio.demarrer();
    if (id === 'rue' && typeof Salle !== 'undefined') setTimeout(() => { Salle.firstGuide('mission', etapesGuide('mission')).catch(() => {}); }, 1200);
}

function suiviMission(dt) {
    const J = jeu;
    if (J.indice) { J.indice.t -= dt; if (J.indice.t <= 0) J.indice = null; }
    const lead = chefDeFile(J);
    if (lead && !J.indice) {
        const d = porteProche(J, lead, lead.face || 1);
        if (d && Math.abs(d.tx * TS + 16 - lead.x) < 70 && Math.abs((d.ty + 1) * TS - lead.y) < 40 && !J.indiceVu[d.type]) {
            J.indiceVu[d.type] = true;
            const txt = { bois: 'Porte de bois : poussez-la pour l’ouvrir en silence, ou donnez un coup de pied.', renf: 'Porte renforcée : trois coups de pied, la charge du Fusilier ou une explosion.', acier: 'Porte d’acier : seule la charge du Sapeur en vient à bout.' }[d.type];
            J.indice = { txt, t: 5 };
        }
    }
    // music: the theme follows the situation
    const alerte = J.ennemis.some(e => e.etat === 'alerte' && !e.mural && Math.hypot(e.x - (lead ? lead.x : 0), e.y - (lead ? lead.y : 0)) < 520);
    audio.intensite(alerte || J.bossActif ? 1 : 0.2);
    if (J.bossMort) { if (audio.courant() !== 'victoire') audio.musique('victoire'); }
    else if (J.bossActif) { if (audio.courant() !== 'boss') audio.musique('boss'); }
    else if (audio.courant() !== J.mission.theme && J.etat === 'jeu') audio.musique(J.mission.theme);
    if (J.etat === 'victoire' && J.finT > 2.8) finMission(true);
    else if (J.etat === 'tousTombes' && J.finT > 2.0) {
        if (J.stats.replis < J.diff.replis) replier(J);
        else finMission(false);
    }
    J.soldats.forEach(s => { if (s.etat === 'ok' && s.pv <= 0) { s.pv = 0.5; degatsSoldat(J, s, 1, null); } });
}

function replier(J) {
    J.stats.replis++;
    J.etat = 'jeu'; J.finT = 0;
    const p = J.point;
    J.soldats.forEach((s, i) => {
        s.etat = 'ok'; s.pv = Math.round(s.pvMax * 0.7); s.x = p.x + (i - 1) * 24; s.y = p.y; s.vx = 0; s.vy = 0; s.escalier = null; s.invul = 2.5; s.rezProg = 0;
        s.mag = s.st.mag; s.rechT = 0;
    });
    J.balles.length = 0; J.bombes.length = 0; J.charges.length = 0;
    J.ennemis.forEach(e => { if (e.etat === 'alerte' && !e.boss) { e.etat = 'veille'; e.home = { x: e.x, y: e.y }; } });
    popup(J, 'REPLI AU POSTE (' + (J.diff.replis > 50 ? 'illimité' : J.diff.replis - J.stats.replis + ' restant(s)') + ')', p.x, p.y - 80, '#cde6ff');
    majCamera(J, 1, true);
    audio.sfx('poste');
}

function finMission(victoire) {
    const J = jeu, p = App.profil;
    if (!J || App.ecran !== 'mission') return;
    App.ecran = 'resultat';
    const m = J.mission, num = m.numero;
    const bonus = victoire ? 40 * num : 0;
    const gains = [];
    J.soldats.forEach(s => {
        const sd = p.soldats[s.cls];
        const avant = niveauPourXp(sd.xp);
        let xp = s.xpGagne + bonus;
        if (!victoire) xp = Math.round(xp * 0.5);
        sd.xp += xp;
        gains.push({ cls: s.cls, xp, avant, apres: niveauPourXp(sd.xp), tombes: s.tombes, tues: s.kills });
    });
    const deniers = Math.round(J.stats.deniers * (victoire ? 1 : 0.5)) + (victoire ? m.recompense : 0);
    p.deniers += deniers;
    p.stock.soins = Math.max(0, Math.min(PROVISIONS.soins.max, J.stock.soins));
    p.stock.charges = Math.max(0, Math.min(PROVISIONS.charges.max, J.stock.charges));
    p.stats.tues += J.stats.tues; p.stats.portes += J.stats.portes; p.stats.tombes += J.stats.tombes; p.stats.parties++; p.stats.temps += Math.round(J.tempsEcoule);
    const temps = Math.round(J.tempsEcoule);
    let etoiles = 0, score = 0, record = false;
    if (victoire) {
        etoiles = 1;
        if (J.stats.replis === 0 && !(J.stats.hors > 0)) etoiles++;
        if (temps <= (TEMPS_CIBLE[m.id] || 600)) etoiles++;
        score = J.stats.tues * 10 + J.stats.portes * 25 + J.stats.captifs * 60 + J.stats.deniers + etoiles * 300 + (J.stats.poupee ? 200 : 0) - Math.round(temps / 2);
        score = Math.max(0, score);
        const ancien = p.missions[m.id];
        p.missions[m.id] = {
            fait: true, etoiles: Math.max(etoiles, ancien ? ancien.etoiles : 0), temps: ancien && ancien.temps ? Math.min(ancien.temps, temps) : temps,
            poupee: J.stats.poupee || Boolean(ancien && ancien.poupee), tues: Math.max(J.stats.tues, ancien ? ancien.tues : 0), score: Math.max(score, ancien ? ancien.score : 0)
        };
        if (J.stats.poupee && !p.poupees.includes(m.id)) p.poupees.push(m.id);
        if (typeof Salle !== 'undefined') {
            Salle.add('victoires');
            record = Salle.best('score_' + m.id, score, 'max');
            Salle.best('temps_' + m.id, temps, 'min');
        }
    }
    if (typeof Salle !== 'undefined') { Salle.add('ennemis_vaincus', J.stats.tues); Salle.add('portes_enfoncees', J.stats.portes); }
    enregistrerProfil(p);
    App.resultat = { victoire, m, gains, deniers, etoiles, temps, score, record, stats: J.stats, replis: J.stats.replis };
    audio.musique(victoire ? 'victoire' : 'defaite');
    if (victoire) audio.sfx('fanfare_courte');
    ecranResultat();
}

function ecranResultat() {
    const r = App.resultat, p = App.profil;
    const lignes = r.gains.map(g => '<div class="mini"><canvas data-prev="' + g.cls + ':' + p.soldats[g.cls].tenue + ':' + p.soldats[g.cls].arme + '" width="56" height="74"></canvas><b>' + CLASSES[g.cls].prenom + '</b><small>+' + g.xp + ' xp</small>' +
        (g.apres > g.avant ? '<em>' + gradeDe(g.apres) + ', niveau ' + g.apres + ' !</em>' : '') + '</div>').join('');
    const fini = r.victoire && r.m.id === 'citadelle';
    const sortie = fini && !p.vu.fin ? '<button data-act="fin-recit" data-focus>Épilogue</button>' : '<button data-act="camp" data-focus>Retour au camp</button>';
    montrer('resultat',
        '<div class="carte-recit large"><div class="num">' + (r.victoire ? 'Mission accomplie' : 'Mission perdue') + '</div><h2>' + esc(r.m.titre) + '</h2>' +
        (r.victoire ? '<p>' + esc(r.m.apres) + '</p><div class="resu">' + etoilesHtml(r.etoiles) + (r.stats.poupee ? ' <span class="poupee" title="' + POUPEE.nom + '">♥ ' + POUPEE.nom + '</span>' : '') + '</div>' : '<p>Le manipule a dû se replier. Le butin est réduit de moitié, mais l’expérience acquise reste : revenez plus fort.</p>') +
        '<p class="stat">Ennemis vaincus ' + r.stats.tues + ' · portes enfoncées ' + r.stats.portes + ' · otages libérés ' + r.stats.captifs + '/' + r.stats.captifsTotal + ' · à terre ' + r.stats.tombes + ' fois · replis ' + r.replis + ' · temps ' + Math.floor(r.temps / 60) + ' min ' + (r.temps % 60) + ' s</p>' +
        '<p><b>+' + r.deniers + ' deniers</b>' + (r.victoire ? ' · score ' + r.score + (r.record ? ' (nouveau record)' : '') : '') + '</p><div class="mini-liste">' + lignes + '</div>' +
        '<div class="bas">' + (r.victoire ? '' : '<button data-act="partir" data-id="' + r.m.id + '">Réessayer</button>') + sortie + '</div></div>');
}

/* ---------- Actions ---------- */
function agir(act, d, cible) {
    const p = App.profil;
    const sauve = () => enregistrerProfil(p);
    audio.reveil();
    switch (act) {
        case 'nouvelle':
            if (nbMissionsFaites(p) > 0) { Salle.confirm('Effacer la campagne en cours et recommencer ?', {}).then(ok => { if (ok) { App.profil = profilNeuf(); enregistrerProfil(App.profil); ecranRecit(RECIT_DEBUT, () => { App.profil.vu.histoire = true; enregistrerProfil(App.profil); ecranCamp('missions'); }); } }); }
            else ecranRecit(RECIT_DEBUT, () => { p.vu.histoire = true; sauve(); ecranCamp('missions'); });
            break;
        case 'continuer': ecranCamp('missions'); break;
        case 'recit-suite': {
            const i = Number(d.i) + 1;
            if (i < App.recitSlides.length) ecranRecit(App.recitSlides, App.recitSuite, i); else App.recitSuite();
            break;
        }
        case 'recit-passer': App.recitSuite(); break;
        case 'guide': Salle.guide(etapesGuide(App.ecran)).catch(() => {}); break;
        case 'reglages': Salle.open(); break;
        case 'portail': Salle.goPortal(); break;
        case 'titre': ecranTitre(); break;
        case 'camp': ecranCamp(); break;
        case 'onglet': App.onglet = d.k; ecranCamp(d.k); break;
        case 'briefing': ecranBriefing(d.id); break;
        case 'partir': lancerMission(d.id); break;
        case 'soldat': App.soldatSel = d.c; ecranCamp(); break;
        case 'escouade-bascule': {
            const c = d.c;
            if (p.escouade.includes(c)) { if (p.escouade.length > 3) p.escouade = p.escouade.filter(x => x !== c); }
            else if (p.escouade.length < MAX_ESCOUADE && classeDisponible(p, c)) p.escouade.push(c);
            sauve(); ecranCamp(); break;
        }
        case 'talent': {
            const sd = p.soldats[App.soldatSel];
            const n = COMPETENCES[App.soldatSel].find(q => q.id === d.id);
            if (n && competenceAchetable(sd, n)) { sd.competences.push(n.id); audio.sfx('niveau'); sauve(); }
            ecranCamp(); break;
        }
        case 'equiper-arme': p.soldats[App.soldatSel].arme = d.k; audio.sfx('valide'); sauve(); ecranCamp(); break;
        case 'acheter-arme': {
            const a = ARMES[d.k];
            if (p.deniers >= a.prix && !p.armes[App.soldatSel].includes(d.k)) { p.deniers -= a.prix; p.armes[App.soldatSel].push(d.k); p.soldats[App.soldatSel].arme = d.k; audio.sfx('piece'); sauve(); }
            ecranCamp(); break;
        }
        case 'equiper-armure': p.soldats[App.soldatSel].armure = d.k; audio.sfx('valide'); sauve(); ecranCamp(); break;
        case 'acheter-armure': {
            const a = ARMURES[d.k];
            if (p.deniers >= a.prix && !p.armures.includes(d.k)) { p.deniers -= a.prix; p.armures.push(d.k); p.soldats[App.soldatSel].armure = d.k; audio.sfx('piece'); sauve(); }
            ecranCamp(); break;
        }
        case 'acheter-prov': {
            const v = PROVISIONS[d.k];
            if (p.deniers >= v.prix && p.stock[d.k] < v.max) { p.deniers -= v.prix; p.stock[d.k]++; audio.sfx('piece'); sauve(); }
            ecranCamp(); break;
        }
        case 'tenue': p.soldats[App.soldatSel].tenue = d.k; audio.sfx('valide'); sauve(); ecranCamp(); break;
        case 'joueurs': p.options.joueurs = Number(d.n) === 2 ? 2 : 1; sauve(); ecranCamp(); break;
        case 'assist': p.options.assist = d.v === '1'; sauve(); ecranCamp(); break;
        case 'fin-recit':
            ecranRecit(RECIT_FIN, () => { p.vu.fin = true; sauve(); ecranCamp('missions'); });
            audio.musique('victoire'); audio.sfx('cloche');
            break;
    }
}

function changer(nom, valeur) {
    const p = App.profil;
    if (nom === 'soldatJ1') { p.options.soldatJ1 = valeur; if (p.options.soldatJ2 === valeur) p.options.soldatJ2 = p.escouade.find(c => c !== valeur) || valeur; }
    if (nom === 'soldatJ2') { p.options.soldatJ2 = valeur; if (p.options.soldatJ1 === valeur) p.options.soldatJ1 = p.escouade.find(c => c !== valeur) || valeur; }
    enregistrerProfil(p);
}

/* ---------- Pad and keyboard navigation inside the overlay ---------- */
function naviguerOverlay() {
    const e = $('#ecran');
    if (e.hidden || (typeof Salle !== 'undefined' && Salle.isOpen())) return;
    const m = entrees.menu();
    const boutons = Array.from(e.querySelectorAll('button:not([disabled]), select'));
    if (!boutons.length) return;
    let i = boutons.indexOf(document.activeElement);
    const aller = (k) => { i = i < 0 ? 0 : (i + k + boutons.length) % boutons.length; boutons[i].focus({ preventScroll: true }); boutons[i].scrollIntoView({ block: 'nearest' }); audio.sfx('menu'); };
    if (m.haut || m.gauche) aller(-1);
    else if (m.bas || m.droite) aller(1);
    if (m.ok && document.activeElement && document.activeElement.click) { document.activeElement.click(); }
    if (m.retour) { const r = e.querySelector('[data-retour]'); if (r) r.click(); }
    if (m.onglet && App.ecran === 'camp') {
        const k = ONGLETS.map(o => o[0]);
        const j = (k.indexOf(App.onglet) + m.onglet + k.length) % k.length;
        App.onglet = k[j]; ecranCamp(k[j]);
    }
}

/* ---------- Backdrop of non-mission screens ---------- */
function dessinerFond(dt) {
    const c = vue.ctx;
    App.tFond += dt;
    const theme = { titre: 'citadelle', camp: 'rue' }[App.theme] || (App.theme in PALETTES ? App.theme : 'rue');
    const faux = { mission: { theme }, t: App.tFond };
    dessinerCiel(c, faux, { x: App.tFond * 18, y: 0 });
    c.fillStyle = '#14100e'; c.fillRect(0, 440, VUE_W, 100);
    c.fillStyle = '#2a2420'; c.fillRect(0, 440, VUE_W, 6);
    // the squad in line, breathing
    const p = App.profil;
    const lignes = p.escouade;
    lignes.forEach((cl, i) => {
        const sd = p.soldats[cl];
        const fake = { etat: 'ok', x: 330 + i * 110, y: 440, face: 1, vx: 0, marcheT: 0, angle: -0.1 + Math.sin(App.tFond * 0.8 + i) * 0.03, flash: 0, recul: 0, coupAnim: 0, chargeT: 0, hit: 0, invul: 0, bouclierT: 0, crouch: false, sol: true, cls: cl, tenue: sd.tenue, st: { arme: ARMES[sd.arme] } };
        c.save(); c.translate(0, -Math.abs(Math.sin(App.tFond * 1.2 + i)) * 0); c.scale(1.5, 1.5);
        const f2 = Object.assign({}, fake, { x: fake.x / 1.5, y: fake.y / 1.5 });
        dessinerSoldat(c, f2, faux);
        c.restore();
    });
    c.fillStyle = 'rgba(0,0,0,0.38)'; c.fillRect(0, 0, VUE_W, VUE_H);
}

/* ---------- Main loop ---------- */
function boucle(ts) {
    const dt = Math.min(0.05, App.derniere ? (ts - App.derniere) / 1000 : 0.016);
    App.derniere = ts;
    entrees.sonder();
    if (App.ecran === 'mission' && jeu) {
        if (!jeu.pause) { majJeu(dt); suiviMission(dt); }
        dessinerJeu();
    } else {
        dessinerFond(dt);
        naviguerOverlay();
    }
    entrees.fin();
    requestAnimationFrame(boucle);
}

function demarrerApp() {
    App.profil = chargerProfil();
    preparerVue($('#jeu'));
    document.body.classList.remove('en-mission');
    const e = $('#ecran');
    e.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-act]');
        if (b && !b.disabled) { audio.sfx('valide'); agir(b.dataset.act, b.dataset, b); }
    });
    e.addEventListener('change', (ev) => {
        const s = ev.target.closest('[data-act-change]');
        if (s) changer(s.dataset.actChange, s.value);
    });
    window.addEventListener('pointerdown', () => audio.reveil(), { once: false });
    window.addEventListener('keydown', () => audio.reveil());
    window.addEventListener('pagehide', () => audio.fermer());
    ecranTitre();
    requestAnimationFrame(boucle);
}
