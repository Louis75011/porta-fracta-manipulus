/*
 * Bande-annonce : des vues du jeu, mises en mouvement par le lecteur commun (bande.js).
 */
if (window.SalleBande) {
  window.SalleBande.init(Object.assign({
    "titre": "Porta Fracta : Manipulus Fortis",
    "album": {
      "lignes": [
        "PORTA FRACTA",
        "Manipulus Fortis"
      ],
      "devise": "Sub umbra alarum tuarum",
      "vues": [
        [
          "img/bande/2.jpg",
          "Le camp : cinq missions, du faubourg à la Citadelle"
        ],
        [
          "img/bande/3.jpg",
          "La rue des Tanneurs : le manipule avance sous les balcons"
        ],
        [
          "img/bande/4.jpg",
          "L'entrepôt du port : étages, escaliers et caisses à franchir"
        ],
        [
          "img/bande/5.jpg",
          "Face au capitaine Ferreus dans la cour du fort"
        ],
        [
          "img/bande/6.jpg",
          "Six uniformes d'autrefois : zouave, chasseur alpin, garde suisse"
        ],
        [
          "img/bande/7.jpg",
          "Victoire : étoiles, deniers et expérience du manipule"
        ]
      ]
    }
  },
  { titreVisible: '.menu-titre button' }));
}
