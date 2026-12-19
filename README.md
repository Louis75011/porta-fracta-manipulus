# Porta Fracta : Manipulus Fortis

Quinzième jeu de la [salle de jeux](https://salle-de-jeux-louis.vercel.app). Un jeu d'action tactique en vue de côté, d'après l'esprit de Door Kickers : un manipule de trois ou quatre soldats en uniformes d'autrefois monte une cité étage par étage, enfonce les portes, brise les fenêtres, passe par les toits, et affronte un chef à la fin de chaque mission. À un joueur, ou à deux sur le même écran.

En ligne : <https://porta-fracta-manipulus.vercel.app>

Jeu de fan non officiel, fait pour le plaisir. Les dessins sont tracés par le code et les sons sont synthétisés : le jeu ne contient aucune image ni aucun son repris d'un autre jeu.

## Ce que contient le jeu

- **Cinq missions**, environ une heure de campagne : la rue des Tanneurs, l'entrepôt du port, le palais des consuls, le fort de la falaise, la citadelle des Heures. Chacune a ses étages, ses escaliers, ses toits et ses lucarnes, ses portes (bois, renforcées, acier), ses otages, ses coffres, ses poupées au pompon rouge à retrouver, et un chef.
- **Cinq chefs** à mécanique propre : Gorgo Ferrarius, Taurus Vapor, Sabotator Cinis, le capitaine Ferreus, Horologiarius.
- **Quatre classes** : Fusilier (charge d'épaule), Éclaireur (repérage à travers les murs), Sapeur (charge explosive, tromblon), Aumônier-infirmier (bénédiction, soins, relève rapide). Chacune a un arbre de neuf talents, des armes et des armures à acheter, des grades.
- **Des portes à enfoncer** : poussée silencieuse pour le bois, coups de pied, charge du Fusilier ou charge explosive pour le renforcé, explosif du Sapeur pour l'acier. Une porte enfoncée étourdit ceux qui sont derrière, et le bruit réveille les gardes.
- **Un manipule qui se commande** : ordres Suivre, Tenir, Enfoncer, changement de soldat à volonté, relève des blessés, repli au dernier point de contrôle (nombre de replis selon la difficulté).
- **Six uniformes** d'une Europe catholique et patriote, à débloquer : zouave pontifical, chasseur alpin, grenadier, bleu horizon, cuirassier, garde suisse.
- **Un fil conducteur** : un récit d'entrée, le passage de l'abbé Benoît entre les missions (provisions et conseils), un épilogue.
- **Records et étoiles** : une étoile pour la victoire, une sans repli ni soldat hors de combat, une sous le temps cible.
- **Musique** de dix thèmes et une soixantaine d'effets, synthétisés ; menu Pause commun à la salle de jeux, bulles d'aide, « Comment jouer ».

La difficulté (facile, normal, difficile) se choisit dans le menu Pause : elle change les points de vie, les dégâts, la vigilance des ennemis, le temps avant qu'un blessé ne soit hors de combat et le nombre de replis.

## Commandes

| Action | Clavier | Manette |
|---|---|---|
| Se déplacer | ZQSD ou flèches | Stick gauche ou croix |
| Sauter | Z ou Espace | A |
| Descendre d'une plateforme, s'accroupir | S | Stick vers le bas |
| Tirer | F | X ou RT |
| Recharger | R | Retour ou LT |
| Viser haut ou bas | T et V | Stick droit |
| Coup de pied, enfoncer une porte | G | B |
| Talent du soldat | H | Y |
| Ordres Suivre, Tenir, Enfoncer | 1, 2, 3 ou Y | RB |
| Changer de soldat | E | LB |
| Joueur 2 | Flèches, K tir, L coup de pied, I talent, J recharge, P changer | Seconde manette |
| Pause et réglages | Échap | Start |

Le jeu lit la position physique des touches : ZQSD sur un clavier AZERTY, WASD sur un clavier QWERTY. Sur téléphone et tablette, une croix glissante et six boutons apparaissent en mission ; les menus se jouent au toucher.

## Sauvegarde

Tout reste dans le navigateur (`localStorage`), rien n'est envoyé.

| Clé | Contenu |
|---|---|
| `arcade_porta_fracta_save` | la campagne |
| `arcade_porta_fracta_son` | son coupé et volume général |
| `salle_reglages_porta-fracta-manipulus`, `salle_records_porta-fracta-manipulus`, `salle_guide_porta-fracta-manipulus` | réglages, records et bulles d'aide du socle commun |

Pour transporter sa partie : le menu Pause, « Sauvegarde », donne un code à copier et à coller sur un autre appareil (la campagne, le son, les réglages et les records y sont).

## Organisation

```
index.html            page unique
css/style.css         style des écrans
js/
  intro.js socle.js tactile.js   éléments communs de la salle de jeux (copies identiques)
  donnees.js          classes, armes, armures, talents, ennemis, chefs, difficultés
  missions.js         les cinq missions décrites en une ligne par salle
  niveaux.js          construction des niveaux, graphe de navigation, accessibilité
  moteur.js           physique, tirs, portes, bruit, dégâts, ordres, caméra
  ia.js               escouade, ennemis et chefs
  rendu.js            dessin du monde, des soldats, de l'interface en mission
  audio.js            musique et effets synthétisés
  entrees.js          clavier, manettes, menus à la manette
  sauvegarde.js       profil, code de sauvegarde
  recit.js aide.js    textes et bulles d'aide
  interface.js        titre, camp, briefing, résultats
  extras.js           menu Pause commun, commandes tactiles, démarrage
outils/               contrôles (voir ci-dessous)
```

Pas de compilation : des fichiers statiques servis tels quels (Vercel, ou n'importe quel serveur de fichiers).

## Contrôles (développement)

Il faut Node.js et Playwright (installé dans `~/outils/arx-playwright`) ; tout tourne dans un navigateur invisible et sans son.

```
node outils/acces.mjs        # chaque salle, porte et objet est atteignable depuis le départ
node outils/controle.mjs     # fichiers, sauvegarde, écrans, mission, portes, deux joueurs, manettes, téléphone
node outils/robot.mjs all    # l'escouade joue seule jusqu'au chef, sur les cinq missions (« net » : elle nettoie tout avant)
node outils/captures.mjs     # neuf images de présentation, puis bash outils/vers_portail.sh
node outils/banniere.mjs     # image de partage 1200x630
```

## Licence

MIT, voir `LICENSE`. © 2026 Louis Rouanet.
