"use strict";

/* Common Pause menu of the hall, touch controls, service worker, version and start-up. */

const GAME_VERSION = '1.2.0';

const CONTROLS = [
    ['Bouger', 'Z Q S D ou flèches', 'Stick gauche'],
    ['Sauter', 'Z ou Espace', 'A'],
    ['Descendre d’une plateforme, s’accroupir', 'S', 'Stick vers le bas'],
    ['Tirer', 'F', 'X ou RT'],
    ['Recharger', 'R', 'Retour ou LT'],
    ['Viser haut ou bas', 'T et V', 'Stick droit'],
    ['Coup de pied, enfoncer une porte', 'G', 'B'],
    ['Talent du soldat', 'H', 'Y'],
    ['Ordres Suivre, Tenir, Enfoncer', '1, 2, 3 ou Y', 'RB'],
    ['Changer de soldat', 'E', 'LB'],
    ['Joueur 2 : bouger, tirer, coup, talent', 'Flèches, K, L, I', 'Seconde manette'],
    ['Pause et réglages', 'Échap', 'Start']
];

function afficherRecords() {
    const p = App.profil;
    const rows = [
        ['Missions terminées', nbMissionsFaites(p) + ' / 5'],
        ['Poupées au pompon rouge', p.poupees.length + ' / 5'],
        ['Ennemis vaincus', Salle.stat('ennemis_vaincus', 0)],
        ['Portes enfoncées', Salle.stat('portes_enfoncees', 0)],
        ['Victoires', Salle.stat('victoires', 0)]
    ];
    ID_MISSIONS.forEach(id => {
        const sc = Salle.stat('score_' + id, null), t = Salle.stat('temps_' + id, null);
        rows.push([missionParId(id).titre, sc === null ? 'pas encore' : sc + ' points, ' + Math.floor(t / 60) + ' min ' + (t % 60) + ' s']);
    });
    return rows;
}

Salle.init({
    id: 'porta-fracta-manipulus',
    music: true,
    sfx: true,
    onVolume: ({ music, sfx }) => { audio.volumes(music, sfx); },
    difficulty: true,
    onDifficulty: () => { if (App.ecran === 'mission') popup(jeu, 'La difficulté changera à la prochaine mission', jeu.cam.x + 300, jeu.cam.y + 80, '#cde6ff'); },
    toggles: [
        { label: 'Aide à la visée', get: () => App.profil.options.assist, set: (v) => { App.profil.options.assist = v; if (jeu) jeu.assist = v; enregistrerProfil(App.profil); } }
    ],
    controls: CONTROLS,
    onPause: () => { if (jeu) jeu.pause = true; },
    onResume: () => { if (jeu) jeu.pause = false; },
    onTitle: () => { if (jeu) { enregistrerProfil(App.profil); } jeu = null; ecranTitre(); },
    canTitle: () => App.ecran !== 'titre',
    onLeave: () => { enregistrerProfil(App.profil); audio.fermer(); },
    leaveWarning: 'La campagne est sauvegardée. La mission en cours sera perdue.',
    button: { top: '8px', left: '8px' },
    saveKeys: [CLE_SAVE, CLE_SON],
    records: afficherRecords,
    guide: () => etapesGuide(App.ecran)
});

window.Tactile.init({
    keys: { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS' },
    cols: 3,
    buttons: [
        { id: 'a', label: 'ORDRE', code: 'KeyY', at: '1/1' },
        { id: 'b', label: 'ÉQUIPE', code: 'KeyE', at: '1/2' },
        { id: 'c', label: 'RECH.', code: 'KeyR', at: '1/3' },
        { id: 'd', label: 'COUP', code: 'KeyG', at: '2/1' },
        { id: 'e', label: 'TALENT', code: 'KeyH', at: '2/2' },
        { id: 'f', label: 'TIR', code: 'KeyF', at: '2/3' }
    ],
    active: () => App.ecran === 'mission' && jeu && !jeu.pause,
    hud: () => (App.ecran === 'mission' && jeu ? 'Ordre : ' + ORDRES[jeu.ordre].nom : '')
});

window.addEventListener('pagehide', () => { enregistrerProfil(App.profil); audio.fermer(); });

document.getElementById('app-version').textContent = 'Porta Fracta : Manipulus Fortis v' + GAME_VERSION;

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
}

demarrerApp();
