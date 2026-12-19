"use strict";

/* "Comment jouer": the bubbles shown by the common menu, according to the screen. */

function etapesGuide(ecran) {
    if (ecran === 'mission') {
        const deux = App.profil && App.profil.options.joueurs === 2;
        return [
            { title: 'Votre escouade', text: 'Vous dirigez le soldat marqué J1 ; ses camarades sont menés par l’ordinateur. Bouger : Z Q S D (ou les flèches), sauter : Z ou Espace, descendre d’une plateforme : S. Manette : stick et A.', at: '#jeu' },
            { title: 'Tirer et recharger', text: 'Tir : F (manette X ou RT), recharge : R, viser en haut ou en bas : T et V. Avec l’aide à la visée, le tir se tourne seul vers l’ennemi devant vous. La manette vise avec le stick droit.', at: '#jeu' },
            { title: 'Les portes', text: 'Poussez une porte de bois pour l’ouvrir en silence. Le coup de pied (G, manette B) l’enfonce et étourdit ceux qui sont derrière. Renforcée : trois coups, la charge du Fusilier ou une explosion. Acier : seule la charge du Sapeur.', at: '#jeu' },
            { title: 'Talents, ordres, équipe', text: 'Talent du soldat : H (manette Y). Ordres : 1 Suivre, 2 Tenir, 3 Enfoncer (ou Y, RB). Changer de soldat : E (LB). Un soldat à terre se relève si l’on reste près de lui, l’Aumônier deux fois plus vite.' + (deux ? ' À deux : joueur 2 aux flèches, K tir, L coup de pied, I talent, J recharge, P changer.' : ''), at: '#jeu' }
        ];
    }
    if (ecran === 'camp') {
        return [
            { title: 'Le camp', text: 'Entre deux missions, vous préparez le manipule : l’onglet Missions lance un briefing, Escouade choisit qui part, Talents et Arsenal rendent les soldats plus forts, Uniformes habille la troupe.', at: '.onglets' },
            { title: 'Expérience et deniers', text: 'Chaque victoire donne de l’expérience (un point de talent par niveau) et des deniers pour l’arsenal, les trousses de soins et les charges explosives.', at: '.corps' },
            { title: 'Plusieurs joueurs', text: 'L’onglet Partie permet de jouer à deux sur le même écran : le second joueur prend un autre soldat de l’escouade, aux flèches ou à la seconde manette.', at: '.corps' }
        ];
    }
    return [
        { title: 'Le principe', text: 'Un manipule de soldats en uniformes d’autrefois nettoie une cité étage par étage : on enfonce les portes, on monte les escaliers, on passe par les toits, et un chef attend à la fin de chaque mission.', at: '.logo' },
        { title: 'Cinq missions', text: 'La rue, l’entrepôt, le palais, le fort, la citadelle : environ une heure de campagne, avec une escouade de trois à quatre soldats qui progresse de mission en mission.', at: '.menu-titre' },
        { title: 'Commandes', text: 'Clavier : Z Q S D, F tir, G coup de pied, H talent. Manette : stick, A, X, B, Y. Écran tactile : croix et boutons. Le menu Pause (Échap ou Start) donne les réglages.', at: '.menu-titre' }
    ];
}
