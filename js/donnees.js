"use strict";

/*
 * Porta Fracta : Manipulus Fortis. Static data: classes, uniforms, weapons, armour, skill trees,
 * enemies, ranks. Nothing here touches the page, so the checks can read it from Node as well.
 */

const TS = 32;                       // tile size in pixels
const T_AIR = 0, T_SOL = 1, T_PLAT = 2, T_VERRE = 3, T_CAISSE = 4;

const MAX_ESCOUADE = 4;
const DEVISE = 'Sub umbra alarum tuarum';

/* ---------- Uniforms (cosmetic): old, elegant dress of the Catholic and patriotic Europe ---------- */
const TENUES = {
    zouave: {
        nom: 'Zouave pontifical', note: 'Veste grise, ceinture rouge, képi rouge et guêtres blanches.',
        veste: '#4b5563', pan: '#374151', pantalon: '#1f2937', ceinture: '#b91c1c', ganse: '#e9c46a', guetres: '#f3efe0',
        coiffe: 'kepi', coiffeCoul: '#b91c1c', bande: '#e9c46a', debloque: 0
    },
    chasseur: {
        nom: 'Chasseur alpin', note: 'Large béret bleu sombre, vareuse gris-bleu, cor de chasse doré.',
        veste: '#4a5d7a', pan: '#3a4a64', pantalon: '#55657f', ceinture: '#5a3e24', ganse: '#e9c46a', guetres: '#6b5a3a',
        coiffe: 'beret', coiffeCoul: '#1e2a52', bande: '#e9c46a', debloque: 0
    },
    grenadier: {
        nom: 'Grenadier', note: 'Bonnet à poil et plumet rouge, habit bleu roi, buffleteries blanches.',
        veste: '#1d3f9a', pan: '#16327c', pantalon: '#f3efe0', ceinture: '#f3efe0', ganse: '#f3efe0', guetres: '#14171f',
        coiffe: 'colback', coiffeCoul: '#15121a', bande: '#c0392b', debloque: 0
    },
    horizon: {
        nom: 'Bleu horizon', note: 'Casque Adrian, capote bleu horizon, cuir fauve, bandes molletières.',
        veste: '#8fa6c4', pan: '#7a92b3', pantalon: '#8fa6c4', ceinture: '#6b4a2a', ganse: '#6b4a2a', guetres: '#7a6a45',
        coiffe: 'adrian', coiffeCoul: '#8fa6c4', bande: '#d9b24c', debloque: 0
    },
    cuirassier: {
        nom: 'Cuirassier', note: 'Cuirasse d’acier, casque à crinière noire, culotte blanche, hautes bottes.',
        veste: '#1b2a55', pan: '#14204a', pantalon: '#f3efe0', ceinture: '#d9b24c', ganse: '#d9b24c', guetres: '#14171f',
        coiffe: 'casque', coiffeCoul: '#c9d3df', bande: '#14171f', cuirasse: '#d5dde8', debloque: 3
    },
    suisse: {
        nom: 'Garde suisse', note: 'Habit rayé rouge, jaune et bleu, collerette blanche, béret noir à plume.',
        veste: '#b91c1c', pan: '#1d4ed8', pantalon: '#e9c46a', ceinture: '#14171f', ganse: '#e9c46a', guetres: '#b91c1c',
        coiffe: 'barrette', coiffeCoul: '#14171f', bande: '#f3efe0', rayee: true, debloque: 2
    }
};
const TENUES_ORDRE = ['zouave', 'chasseur', 'grenadier', 'horizon', 'cuirassier', 'suisse'];

/* ---------- Classes ---------- */
const CLASSES = {
    fusilier: {
        nom: 'Fusilier', sigle: 'FUS', couleur: '#d94f3d', pv: 130, vit: 150, saut: 520,
        special: 'charge', specialNom: 'Charge', cd: 5,
        role: 'Le pilier de l’escouade : tir précis et charge qui défonce les portes renforcées.',
        specialTexte: 'Charge d’épaule : brise une porte renforcée, renverse les adversaires et protège un instant.',
        arme0: 'chassepot', tenue: 'zouave', prenom: 'Maximilien', nom_famille: 'Delaroche'
    },
    eclaireur: {
        nom: 'Éclaireur', sigle: 'ECL', couleur: '#e0b53a', pv: 95, vit: 178, saut: 575,
        special: 'reco', specialNom: 'Repérage', cd: 11,
        role: 'Rapide et agile : bondit sur les rebords et voit à travers les murs.',
        specialTexte: 'Coup d’œil : révèle les adversaires à travers les murs et les marque (dégâts accrus).',
        arme0: 'ordonnance', tenue: 'chasseur', prenom: 'Hugues', nom_famille: 'de Brantôme'
    },
    sapeur: {
        nom: 'Sapeur', sigle: 'SAP', couleur: '#4f7fd6', pv: 150, vit: 138, saut: 500,
        special: 'explosif', specialNom: 'Explosif', cd: 3,
        role: 'Solide, tromblon au poing : fait sauter les portes d’acier et les barricades.',
        specialTexte: 'Pose une charge sur la porte la plus proche (sinon la lance) : souffle et étourdit tout autour.',
        arme0: 'tromblon', tenue: 'grenadier', prenom: 'Gaspard', nom_famille: 'Tonnelier'
    },
    aumonier: {
        nom: 'Aumônier-infirmier', sigle: 'AUM', couleur: '#8a5bd0', pv: 105, vit: 150, saut: 520,
        special: 'benediction', specialNom: 'Bénédiction', cd: 14,
        role: 'Soigne, relève les blessés et bénit l’escouade.',
        specialTexte: 'Bénédiction : rend des forces à tous les proches et réduit les coups reçus un moment.',
        arme0: 'browning', tenue: 'horizon', prenom: 'Frère', nom_famille: 'Anselme'
    }
};
const CLASSES_ORDRE = ['fusilier', 'eclaireur', 'sapeur', 'aumonier'];

/* ---------- Weapons: dmg per bullet, cad = shots per second, mag = magazine, rech = reload in seconds ---------- */
const ARMES = {
    chassepot:   { classe: 'fusilier',  nom: 'Chassepot',            prix: 0,   dmg: 22, cad: 1.9, vit: 780, portee: 560, mag: 6,  rech: 1.7, nb: 1, disp: 0.012, texte: 'Fusil à aiguille, fiable.' },
    lebel:       { classe: 'fusilier',  nom: 'Lebel',                prix: 260, dmg: 24, cad: 3.0, vit: 820, portee: 600, mag: 8,  rech: 1.6, nb: 1, disp: 0.014, texte: 'Magasin tubulaire, tir soutenu.' },
    carabine:    { classe: 'fusilier',  nom: 'Carabine de Vincennes', prix: 640, dmg: 38, cad: 2.2, vit: 900, portee: 780, mag: 5,  rech: 1.5, nb: 1, disp: 0.006, texte: 'Rayée, lourde, très précise.' },
    ordonnance:  { classe: 'eclaireur', nom: 'Pistolet d’ordonnance', prix: 0,   dmg: 12, cad: 4.0, vit: 700, portee: 400, mag: 8,  rech: 1.1, nb: 1, disp: 0.03,  texte: 'Léger, rapide.' },
    lefaucheux:  { classe: 'eclaireur', nom: 'Revolver Lefaucheux',   prix: 240, dmg: 18, cad: 3.3, vit: 740, portee: 450, mag: 6,  rech: 1.4, nb: 1, disp: 0.02,  texte: 'Six coups, bon calibre.' },
    mousqueton:  { classe: 'eclaireur', nom: 'Mousqueton à tambour',  prix: 620, dmg: 16, cad: 5.6, vit: 760, portee: 480, mag: 14, rech: 1.3, nb: 1, disp: 0.035, texte: 'Rafales courtes, grand chargeur.' },
    tromblon:    { classe: 'sapeur',    nom: 'Tromblon',              prix: 0,   dmg: 7,  cad: 1.0, vit: 640, portee: 240, mag: 2,  rech: 1.7, nb: 6, disp: 0.2,   texte: 'Gerbe de plomb à courte portée.' },
    canon_scie:  { classe: 'sapeur',    nom: 'Fusil à canon scié',    prix: 280, dmg: 8,  cad: 1.5, vit: 660, portee: 260, mag: 4,  rech: 2.0, nb: 7, disp: 0.19,  texte: 'Quatre cartouches, large gerbe.' },
    tromblon_t:  { classe: 'sapeur',    nom: 'Tromblon à tambour',    prix: 650, dmg: 9,  cad: 2.0, vit: 680, portee: 280, mag: 6,  rech: 2.2, nb: 8, disp: 0.18,  texte: 'Six cartouches, la tempête.' },
    browning:    { classe: 'aumonier',  nom: 'Browning d’aumônerie',  prix: 0,   dmg: 10, cad: 3.5, vit: 700, portee: 380, mag: 10, rech: 1.2, nb: 1, disp: 0.03,  texte: 'Discret, pour les cas de force majeure.' },
    revolver_s:  { classe: 'aumonier',  nom: 'Revolver d’ordonnance', prix: 230, dmg: 15, cad: 3.0, vit: 720, portee: 420, mag: 6,  rech: 1.5, nb: 1, disp: 0.022, texte: 'Sobre et sûr.' },
    mauser:      { classe: 'aumonier',  nom: 'Mauser béni',           prix: 600, dmg: 20, cad: 3.8, vit: 780, portee: 500, mag: 10, rech: 1.3, nb: 1, disp: 0.02,  texte: 'Béni par l’abbé Benoît.' }
};
const ARMES_PAR_CLASSE = {};
CLASSES_ORDRE.forEach(c => { ARMES_PAR_CLASSE[c] = Object.keys(ARMES).filter(k => ARMES[k].classe === c); });

/* ---------- Armour (worn by one soldier) ---------- */
const ARMURES = {
    tunique: { nom: 'Tunique de drap', prix: 0,    pv: 0,    red: 0,    texte: 'L’uniforme, rien de plus.' },
    cuir:    { nom: 'Plastron de cuir', prix: 200,  pv: 0.2,  red: 0.04, texte: 'Cuir bouilli sous la vareuse.' },
    acier:   { nom: 'Cuirasse d’acier', prix: 520,  pv: 0.4,  red: 0.1,  texte: 'Lourde et bien forgée.' },
    beni:    { nom: 'Cuirasse bénie',   prix: 1100, pv: 0.6,  red: 0.18, texte: 'Gravée de saints, elle repousse les coups.' }
};
const ARMURES_ORDRE = ['tunique', 'cuir', 'acier', 'beni'];

/* ---------- Team supplies, bought at the arsenal ---------- */
const PROVISIONS = {
    soins:   { nom: 'Trousse de soins', prix: 70,  max: 8, texte: 'Utilisée seule sous 35 % de forces : rend la moitié des forces.' },
    charges: { nom: 'Charge explosive', prix: 110, max: 8, texte: 'Pour le Sapeur : portes d’acier, barricades et ennemis blindés.' }
};

/* ---------- Skill trees: three branches of three tiers per class. mods are added together ---------- */
const COMPETENCES = {
    fusilier: [
        { id: 'f1', branche: 'Feu', nom: 'Tir ajusté', mods: { deg: 0.12 } },
        { id: 'f2', branche: 'Feu', nom: 'Cadence soutenue', mods: { cad: 0.14 } },
        { id: 'f3', branche: 'Feu', nom: 'Salve de sainte Barbe', mods: { mag: 3, deg: 0.1 } },
        { id: 'f4', branche: 'Choc', nom: 'Épaule solide', mods: { coup: 0.4 } },
        { id: 'f5', branche: 'Choc', nom: 'Charge brisante', mods: { cd: 0.25 } },
        { id: 'f6', branche: 'Choc', nom: 'Rouleau de saint Michel', mods: { choc: 0.6 } },
        { id: 'f7', branche: 'Bastion', nom: 'Cuir tanné', mods: { pv: 0.12 } },
        { id: 'f8', branche: 'Bastion', nom: 'Gaillard', mods: { red: 0.08 } },
        { id: 'f9', branche: 'Bastion', nom: 'Fermeté', mods: { regen: 1.2, pv: 0.1 } }
    ],
    eclaireur: [
        { id: 'e1', branche: 'Œil', nom: 'Lunette de poche', mods: { reco: 0.3 } },
        { id: 'e2', branche: 'Œil', nom: 'Cible désignée', mods: { marque: 0.25 } },
        { id: 'e3', branche: 'Œil', nom: 'Guet permanent', mods: { cd: 0.3, reco: 0.3 } },
        { id: 'e4', branche: 'Vif', nom: 'Jarret de chamois', mods: { saut: 0.08, vit: 0.06 } },
        { id: 'e5', branche: 'Vif', nom: 'Course alpine', mods: { vit: 0.1 } },
        { id: 'e6', branche: 'Vif', nom: 'Insaisissable', mods: { esquive: 0.12, vit: 0.05 } },
        { id: 'e7', branche: 'Précision', nom: 'Main sûre', mods: { disp: -0.4, deg: 0.08 } },
        { id: 'e8', branche: 'Précision', nom: 'Œil de faucon', mods: { portee: 0.2, crit: 0.1 } },
        { id: 'e9', branche: 'Précision', nom: 'Coup au but', mods: { crit: 0.15, deg: 0.1 } }
    ],
    sapeur: [
        { id: 's1', branche: 'Explosifs', nom: 'Poudre fine', mods: { rayon: 0.2 } },
        { id: 's2', branche: 'Explosifs', nom: 'Mèche courte', mods: { cd: 0.3 } },
        { id: 's3', branche: 'Explosifs', nom: 'Charge double', mods: { rayon: 0.2, boum: 0.5 } },
        { id: 's4', branche: 'Mêlée', nom: 'Crosse ferrée', mods: { coup: 0.4 } },
        { id: 's5', branche: 'Mêlée', nom: 'Gerbe élargie', mods: { deg: 0.12 } },
        { id: 's6', branche: 'Mêlée', nom: 'Rechargement vif', mods: { rech: 0.25 } },
        { id: 's7', branche: 'Rempart', nom: 'Tablier de cuir', mods: { pv: 0.15 } },
        { id: 's8', branche: 'Rempart', nom: 'Dos large', mods: { red: 0.1 } },
        { id: 's9', branche: 'Rempart', nom: 'Increvable', mods: { regen: 1.5, pv: 0.12 } }
    ],
    aumonier: [
        { id: 'a1', branche: 'Soin', nom: 'Mains douces', mods: { soin: 0.25 } },
        { id: 'a2', branche: 'Soin', nom: 'Onction', mods: { cd: 0.25 } },
        { id: 'a3', branche: 'Soin', nom: 'Miracle de Lourdes', mods: { soin: 0.4, regenAllies: 1.5 } },
        { id: 'a4', branche: 'Foi', nom: 'Relever vite', mods: { rez: 0.35 } },
        { id: 'a5', branche: 'Foi', nom: 'Bouclier de la Foi', mods: { bouclier: 0.15 } },
        { id: 'a6', branche: 'Foi', nom: 'Sous le manteau', mods: { rez: 0.3, red: 0.06 } },
        { id: 'a7', branche: 'Défense', nom: 'Tir de dissuasion', mods: { deg: 0.2 } },
        { id: 'a8', branche: 'Défense', nom: 'Chargeur béni', mods: { rech: 0.2, mag: 3 } },
        { id: 'a9', branche: 'Défense', nom: 'Sainte colère', mods: { cad: 0.15, deg: 0.15 } }
    ]
};
const MOD_NOMS = {
    pv: ['forces', '%'], deg: ['dégâts', '%'], cad: ['cadence', '%'], vit: ['vitesse', '%'], saut: ['saut', '%'], rech: ['rechargement plus rapide', '%'],
    coup: ['coup de pied', '%'], red: ['coups reçus en moins', '%'], cd: ['attente du talent en moins', '%'], soin: ['soins', '%'], rez: ['relève plus rapide', '%'],
    rayon: ['rayon du souffle', '%'], boum: ['dégâts d’explosion', '%'], mag: ['cartouches de plus', ''], regen: ['forces rendues par seconde', ''], portee: ['portée', '%'],
    crit: ['chance de coup double', '%'], disp: ['dispersion', '%'], reco: ['durée du repérage', '%'], marque: ['dégâts sur cibles marquées', '%'], esquive: ['esquive', '%'],
    choc: ['dégâts de la charge', '%'], bouclier: ['durée de la bénédiction', '%'], regenAllies: ['forces rendues par seconde aux proches', '']
};
function descMods(mods) {
    return Object.keys(mods).map(k => {
        const [nom, unite] = MOD_NOMS[k] || [k, ''];
        const v = unite === '%' ? Math.round(Math.abs(mods[k]) * 100) : mods[k];
        const signe = mods[k] < 0 ? '-' : '+';
        return `${signe}${v}${unite === '%' ? ' %' : ''} ${nom}`;
    }).join(', ');
}

/* ---------- Ranks and experience ---------- */
const XP_NIVEAUX = [0, 60, 150, 280, 450, 680, 960, 1300, 1700, 2200];     // total xp for level 1..10
const NIVEAU_MAX = XP_NIVEAUX.length;
const GRADES = ['Soldat', 'Soldat', 'Caporal', 'Caporal', 'Sergent', 'Sergent', 'Adjudant', 'Lieutenant', 'Lieutenant', 'Capitaine'];
function niveauPourXp(xp) {
    let n = 1;
    for (let i = 0; i < XP_NIVEAUX.length; i++) if (xp >= XP_NIVEAUX[i]) n = i + 1;
    return n;
}
function gradeDe(niveau) { return GRADES[Math.min(GRADES.length, Math.max(1, niveau)) - 1]; }

/* ---------- Enemies (invented: brigands, mercenaries, machines) ---------- */
const ENNEMIS = {
    bl: { nom: 'Brigand à la lame', pv: 34, vit: 118, deg: 14, genre: 'melee', xp: 8, den: [4, 9], w: 20, h: 52, vue: 380 },
    bt: { nom: 'Brigand tireur', pv: 28, vit: 70, deg: 9, genre: 'tireur', portee: 360, cad: 0.9, vit_balle: 540, xp: 8, den: [4, 10], w: 20, h: 52, vue: 420 },
    ar: { nom: 'Arbalétrier', pv: 26, vit: 62, deg: 22, genre: 'tireur', portee: 520, cad: 0.5, vit_balle: 560, xp: 10, den: [6, 12], w: 20, h: 52, vue: 520, trait: true },
    me: { nom: 'Mercenaire', pv: 52, vit: 84, deg: 11, genre: 'rafale', portee: 470, cad: 0.45, vit_balle: 620, xp: 14, den: [8, 16], w: 20, h: 52, vue: 480 },
    lo: { nom: 'Mercenaire cuirassé', pv: 105, vit: 66, deg: 18, genre: 'bouclier', xp: 22, den: [14, 26], w: 26, h: 54, vue: 380 },
    au: { nom: 'Automate à ressorts', pv: 86, vit: 60, deg: 20, genre: 'automate', xp: 18, den: [10, 20], w: 26, h: 54, vue: 340 },
    se: { nom: 'Sentinelle de laiton', pv: 40, vit: 0, deg: 8, genre: 'tourelle', portee: 520, cad: 0.7, vit_balle: 600, xp: 12, den: [8, 14], w: 26, h: 26, vue: 560 },
    ch: { nom: 'Chien mécanique', pv: 24, vit: 205, deg: 10, genre: 'chien', xp: 9, den: [3, 8], w: 34, h: 24, vue: 400 },
    la: { nom: 'Lanceur de bombes', pv: 32, vit: 76, deg: 28, genre: 'lanceur', portee: 400, cad: 0.32, xp: 14, den: [8, 16], w: 20, h: 52, vue: 440 },
    to: { nom: 'Tireur d’élite', pv: 24, vit: 0, deg: 30, genre: 'sniper', portee: 820, cad: 0.28, vit_balle: 1000, xp: 14, den: [10, 18], w: 20, h: 52, vue: 820 }
};

/* Bosses: one per mission. pv is for the normal difficulty. */
const BOSS = {
    gorgo:   { nom: 'Gorgo Ferrarius, chef de bande', pv: 420, w: 34, h: 66, xp: 150, den: 160, vue: 900 },
    taurus:  { nom: 'Taurus Vapor, blindé à chaudière', pv: 640, w: 96, h: 70, xp: 190, den: 220, vue: 1000 },
    sabotator: { nom: 'Sabotator Cinis, l’alchimiste', pv: 470, w: 28, h: 60, xp: 220, den: 260, vue: 1000 },
    ferreus: { nom: 'Capitaine Ferreus, le capitaine de fer', pv: 700, w: 40, h: 72, xp: 260, den: 320, vue: 1000 },
    horologe: { nom: 'Horologiarius, maître des automates', pv: 880, w: 110, h: 118, xp: 400, den: 520, vue: 1100 }
};

/* Difficulty: enemy strength, enemy damage, reaction, retreats allowed (the squad falling back to a checkpoint). */
const DIFFICULTES = {
    facile:    { pv: 0.75, deg: 0.7,  reac: 1.35, replis: 99, saignee: 0 },
    normal:    { pv: 1,    deg: 1,    reac: 1,    replis: 3,  saignee: 24 },
    difficile: { pv: 1.3,  deg: 1.25, reac: 0.75, replis: 1,  saignee: 14 }
};

const ORDRES = {
    suivre:   { nom: 'Suivre',   court: 'SUIV.', texte: 'L’escouade vous suit et tire sur ce qu’elle voit.' },
    tenir:    { nom: 'Tenir',    court: 'TENIR', texte: 'L’escouade garde sa position et couvre les environs.' },
    enfoncer: { nom: 'Enfoncer', court: 'ENFO.', texte: 'L’escouade enfonce la porte la plus proche devant vous, puis entre.' }
};
const ORDRES_ORDRE = ['suivre', 'tenir', 'enfoncer'];

/* Collectible: a small doll with a red pompom, one hidden in every mission (a wink to the moogles). */
const POUPEE = { nom: 'Poupée au pompon rouge', den: 200 };

/* ---------- Derived statistics of a soldier (persistent record sd, see sauvegarde.js) ---------- */
function modsDe(sd) {
    const sum = {};
    (sd.competences || []).forEach(id => {
        const node = (COMPETENCES[sd.classe] || []).find(n => n.id === id);
        if (!node) return;
        Object.keys(node.mods).forEach(k => { sum[k] = (sum[k] || 0) + node.mods[k]; });
    });
    return sum;
}

function statsDe(sd) {
    const cl = CLASSES[sd.classe];
    const arme = ARMES[sd.arme] || ARMES[cl.arme0];
    const armure = ARMURES[sd.armure] || ARMURES.tunique;
    const m = modsDe(sd);
    const niv = niveauPourXp(sd.xp || 0);
    const g = (k) => m[k] || 0;
    return {
        niveau: niv,
        pv: Math.round(cl.pv * (1 + 0.06 * (niv - 1)) * (1 + armure.pv + g('pv'))),
        vit: cl.vit * (1 + g('vit')),
        saut: cl.saut * (1 + g('saut')),
        arme,
        deg: arme.dmg * (1 + 0.03 * (niv - 1) + g('deg')),
        cad: arme.cad * (1 + g('cad')),
        mag: arme.mag + g('mag'),
        rech: arme.rech * (1 - Math.min(0.6, g('rech'))),
        portee: arme.portee * (1 + g('portee')),
        disp: arme.disp * (1 + Math.max(-0.9, g('disp'))),
        red: Math.min(0.7, armure.red + g('red')),
        coup: 1 + g('coup'),
        cd: cl.cd * (1 - Math.min(0.6, g('cd'))),
        soin: 1 + g('soin'),
        rez: 1 + g('rez'),
        rayon: 1 + g('rayon'),
        boum: 1 + g('boum'),
        regen: g('regen'),
        regenAllies: g('regenAllies'),
        crit: g('crit'),
        esquive: g('esquive'),
        reco: 1 + g('reco'),
        marque: 1 + g('marque'),
        choc: 1 + g('choc'),
        bouclier: 1 + g('bouclier')
    };
}

function pointsCompetence(sd) {
    const niv = niveauPourXp(sd.xp || 0);
    return Math.max(0, niv - 1 - (sd.competences || []).length);
}

/* A node can be bought when the tier before it, in the same branch, is owned. */
function competenceAchetable(sd, node) {
    const tree = COMPETENCES[sd.classe];
    if ((sd.competences || []).includes(node.id)) return false;
    if (pointsCompetence(sd) < 1) return false;
    const i = tree.indexOf(node);
    return i % 3 === 0 || (sd.competences || []).includes(tree[i - 1].id);
}

/* Experience curve check helper for the tools. */
function xpPourNiveau(n) { return XP_NIVEAUX[Math.min(XP_NIVEAUX.length, Math.max(1, n)) - 1]; }

if (typeof module !== 'undefined') module.exports = { TS, CLASSES, ARMES, ENNEMIS, BOSS };
