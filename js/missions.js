"use strict";

/*
 * The five missions, as building plans. Each building is a grid: floors (ground first) of cells, one cell per column,
 * every floor shares the same columns. A cell is null (solid mass or sky) or a room built with R().
 *
 *   porte  : the wall on the room's left. o = open arch, b = wooden door, r = reinforced door, a = steel door,
 *            m = plain wall, f = window (glass pane, jump through once broken)
 *   e      : enemies, "type:x" (x = 0..1 along the room, ^h = standing on a platform h tiles high)
 *   o      : objects, "kind:x" or "kind:x/h/w":  cof chest, ot hostage, soin / cha supplies, den coins, pou doll,
 *            plat platform, cai crates, bar barricade (explosives only), ton explosive barrel, ver skylight
 *   esc    : 'r' a stair up whose foot is at the left end of the room (climbs to the right), 'l' foot at the right end
 *   ouvert : outside, no ceiling   tall: nine tiles high (ground floor, the cell above it is null)
 */

const R = (nom, porte, e, o, extra) => Object.assign({ nom, porte, e: e || '', o: o || '' }, extra || {});
const _ = null;

const MISSIONS = [
    /* ------------------------------------------------------------------ 1 */
    {
        id: 'rue', numero: 1, titre: 'Vicus Sanguinis', sous: 'La rue des Tanneurs', theme: 'rue',
        resume: 'Les brigands de Gorgo Ferrarius tiennent la rue des Tanneurs et ses maisons. Nettoyez la rue, montez les étages, passez par les toits si les portes tiennent bon.',
        objectif: 'Vaincre le chef de bande dans son repaire, sous les combles.',
        cols: [14, 11, 11, 12, 11, 11, 22],
        etages: [
            [R('Rue des Tanneurs', 'm', 'bt:.55 bl:.82', 'cai:.28/2/2 cai:.62 ton:.72 soin:.12', { ouvert: true }),
             R('Boutique du tanneur', 'b', 'bl:.45 bt:.85', 'cof:.9 plat:.5/2/4'),
             R('Cuisine', 'b', 'bt:.62 bl:.3', 'ton:.82 ot:.15'),
             R('Cage d’escalier', 'b', 'bl:.78', 'cha:.62', { esc: 'r' }),
             R('Réserve', 'r', 'bt:.5 bt:.85', 'cof:.45 cha:.2'),
             R('Atelier', 'b', 'bl:.3 bt:.85', 'plat:.7/2/3 pou:.7/2'),
             R('Halle des cuirs', 'r', 'bt:.3 ar:.62 bl:.85', 'cai:.5/2/2 soin:.9')],
            [_,
             R('Chambre', 'm', 'bt:.62', 'soin:.8'),
             R('Salon', 'b', 'bl:.5 bt:.85', 'plat:.3/2/3'),
             R('Palier', 'b', '', '', { esc: 'l' }),
             R('Couloir', 'b', 'bl:.4 ar:.82', ''),
             R('Bureau du chef', 'r', 'me:.62 bt:.3', 'cof:.9 ot:.14'),
             R('Galerie', 'b', 'bt:.25 bl:.78', 'plat:.55/3/8 den:.55/3')],
            [_,
             R('Grenier est', 'm', 'bl:.5', 'den:.5'),
             R('Grenier ouest', 'b', 'bt:.5 ar:.88', 'cai:.3'),
             R('Palier des combles', 'b', '', '', { esc: 'r' }),
             R('Mansarde', 'b', 'bl:.35 me:.75', ''),
             R('Fumoir', 'r', 'bt:.4 me:.82', 'cof:.8'),
             R('Repaire de la bande', 'a', '', 'cai:.15/2/2 ton:.9', { boss: 'gorgo' })]
        ],
        toit: [_,
            R('Toit des tanneurs', 'm', 'to:.85', 'cai:.5/2/2'),
            R('Faîtage', 'o', 'bt:.6', 'soin:.2'),
            R('Terrasse', 'o', '', 'ver:.5'),
            R('Cheminées', 'o', 'bl:.4 bt:.8', 'cai:.4/2/2'),
            R('Toit du fumoir', 'o', 'to:.8', 'cha:.3'),
            R('Toit de la bande', 'o', 'bt:.3', 'ver:.55')],
        recompense: 300,
        apres: 'Gorgo Ferrarius est à terre et la rue respire. Dans sa ceinture, une clé de laiton : elle ne porte aucun nom de serrurier, mais le poinçon d’un horloger.'
    },
    /* ------------------------------------------------------------------ 2 */
    {
        id: 'entrepot', numero: 2, titre: 'Horreum Portuarium', sous: 'L’entrepôt du port', theme: 'entrepot',
        resume: 'Des marchandises volées partent vers le nord dans des caisses qui cliquettent. L’entrepôt du port abrite un blindé à chaudière : des automates et des chiens de laiton gardent les quais.',
        objectif: 'Détruire le Taurus Vapor dans la grande halle.',
        cols: [13, 14, 14, 12, 14, 26],
        etages: [
            [R('Quai de chargement', 'm', 'bt:.4 ch:.7 bl:.9', 'cai:.3/2/3 ton:.5 ton:.55 soin:.1', { ouvert: true }),
             R('Hangar des tonneaux', 'b', 'bl:.4 bt:.8 la:.9', 'ton:.3 ton:.35 cof:.7 cai:.6/2/2'),
             R('Atelier de vapeur', 'b', 'au:.6 bt:.3', 'plat:.5/2/5 cha:.55/2 pou:.85/2'),
             R('Cage du monte-charge', 'b', 'ch:.6', 'ot:.15', { esc: 'r' }),
             R('Quai intérieur', 'r', 'me:.4 bt:.7 la:.9', 'cai:.5/3/3 den:.12/3'),
             R('Halle de la machine', 'a', '', 'cai:.1/2/2 ton:.88', { tall: true, boss: 'taurus' })],
            [_,
             R('Mezzanine des commis', 'm', 'bl:.4 bt:.75', 'plat:.5/2/4'),
             R('Bureau du contremaître', 'b', 'me:.5 bt:.85', 'cof:.9 soin:.2'),
             R('Palier du monte-charge', 'b', 'ch:.8', '', { esc: 'l' }),
             R('Passerelle', 'o', 'au:.45 ar:.9', 'ton:.3 den:.7/3'),
             _]
        ],
        toit: [_,
            R('Toit des commis', 'm', 'to:.85', 'cai:.5/2/2'),
            R('Toit du bureau', 'o', 'bt:.5 bt:.85', 'cof:.15'),
            R('Verrière du monte-charge', 'o', 'to:.9', ''),
            R('Toit de la passerelle', 'o', 'bl:.4 bt:.75', 'soin:.4'),
            R('Verrière de la halle', 'o', 'se:.3^1 bt:.7', 'ver:.5')],
        recompense: 380,
        apres: 'La chaudière du Taurus a rendu l’âme avec un grand soupir. Sous les caisses, des plans d’engrenages portent tous le même sceau : un cadran à douze heures.'
    },
    /* ------------------------------------------------------------------ 3 */
    {
        id: 'palais', numero: 3, titre: 'Palatium Consulum', sous: 'Le palais des consuls', theme: 'palais',
        resume: 'Des mercenaires ont pris le palais des consuls, et un alchimiste y a semé des pièges. Salons, bibliothèque, chapelle : chaque porte peut cacher une surprise, ou un otage.',
        objectif: 'Capturer le Sabotator dans la salle du trône avant que ses charges ne parlent.',
        cols: [14, 13, 13, 13, 13, 13, 22],
        etages: [
            [R('Parvis du palais', 'm', 'me:.5 bt:.8', 'cai:.3/2/2 soin:.1 ton:.7', { ouvert: true }),
             R('Vestibule', 'b', 'me:.4 la:.8', 'plat:.5/2/4 cof:.9'),
             R('Galerie des glaces', 'b', 'se:.4^2 bt:.7 me:.85', 'ot:.1 pou:.6/2'),
             R('Grand escalier', 'b', 'bl:.8', 'cha:.6', { esc: 'r' }),
             R('Salle des gardes', 'r', 'lo:.5 me:.8', 'cai:.3/2/2 den:.5'),
             R('Cuisines du palais', 'b', 'bt:.4 la:.7 bl:.9', 'ton:.5'),
             R('Cave des consuls', 'r', 'me:.3 lo:.6 bt:.85', 'cof:.9 bar:.15/3/2 cha:.5')],
            [_,
             R('Salon des consuls', 'm', 'me:.5 la:.85', 'plat:.5/2/4 soin:.2'),
             R('Bibliothèque', 'b', 'bt:.3 se:.8^2', 'plat:.4/3/6 pou:.4/3 cof:.9'),
             R('Palier d’honneur', 'b', 'bl:.6', '', { esc: 'l' }),
             R('Salle de bal', 'o', 'me:.3 me:.6 la:.9', 'plat:.5/3/10 den:.5/3'),
             R('Chapelle', 'b', 'bt:.6', 'ot:.8 soin:.3'),
             R('Salle des cartes', 'r', 'lo:.4 me:.75', 'cai:.5/2/3')],
            [_,
             R('Chambre du consul', 'm', 'bt:.5 me:.8', 'cof:.85'),
             R('Cabinet d’étude', 'b', 'la:.5 me:.85', 'plat:.3/2/3'),
             R('Palier des appartements', 'b', '', '', { esc: 'r' }),
             R('Armurerie', 'r', 'lo:.5 me:.8 se:.9^2', 'cha:.2 cof:.6'),
             R('Oratoire', 'b', 'bt:.5', 'ot:.7'),
             R('Salle du trône', 'a', '', 'cai:.1/2/2', { boss: 'sabotator' })]
        ],
        toit: [_,
            R('Terrasse est', 'm', 'to:.85', 'cai:.5/2/2'),
            R('Balustrade', 'o', 'me:.5', 'soin:.3'),
            R('Dôme', 'o', 'to:.6', 'cha:.3'),
            R('Coursive', 'o', 'me:.4 bt:.8', 'cai:.5/2/2'),
            R('Lanterneaux', 'o', 'to:.7', 'ver:.4'),
            R('Toit du trône', 'o', 'me:.35 la:.75', 'ver:.55')],
        recompense: 460,
        apres: 'Le Sabotator est ligoté, ses charges désamorcées. Il ne dit qu’un mot, en riant : « Horologiarius sonne l’heure, et vous n’aurez pas fini l’Angelus. »'
    },
    /* ------------------------------------------------------------------ 4 */
    {
        id: 'fort', numero: 4, titre: 'Castellum Rupis', sous: 'Le fort de la falaise', theme: 'fort',
        resume: 'Le fort de la falaise garde l’unique route vers la Citadelle. Mercenaires cuirassés et arbalétriers y tiennent les remparts ; le Capitaine Ferreus commande depuis la cour.',
        objectif: 'Abattre le Capitaine Ferreus dans la cour du fort.',
        cols: [14, 12, 12, 12, 12, 12, 26],
        etages: [
            [R('Pont du fort', 'm', 'me:.5 ar:.85', 'cai:.3/2/2 soin:.1 ton:.6', { ouvert: true }),
             R('Corps de garde', 'b', 'lo:.5 bt:.85', 'plat:.5/2/4 cof:.9'),
             R('Cachots', 'r', 'me:.4 bl:.8', 'ot:.2 ot:.5 ot:.85'),
             R('Tour de l’escalier', 'b', 'au:.7', 'cha:.6', { esc: 'r' }),
             R('Armurerie', 'r', 'lo:.4 me:.7 se:.9^2', 'cai:.5/2/2 cof:.15 cha:.3'),
             R('Citerne', 'b', 'ch:.5 ch:.7 au:.9', 'pou:.5/2/4 plat:.5/2/4'),
             R('Cour du fort', 'a', '', 'cai:.08/2/2 cai:.92/2/2 ton:.5', { ouvert: true, boss: 'ferreus' })],
            [_,
             R('Salle d’armes', 'm', 'lo:.45 me:.8', 'soin:.2'),
             R('Cellule du gardien', 'b', 'me:.5 bt:.85', 'cof:.85'),
             R('Palier du donjon', 'b', 'au:.6', '', { esc: 'l' }),
             R('Coursive des archers', 'o', 'ar:.3 ar:.6 la:.9', 'plat:.5/2/6'),
             R('Chapelle du fort', 'b', 'bt:.6', 'ot:.8 soin:.3'),
             _]
        ],
        toit: [_,
            R('Tourelle du pont', 'm', 'to:.85 se:.2^1', 'cai:.5/2/2'),
            R('Chemin de ronde A', 'o', 'lo:.5 ar:.8', 'soin:.2'),
            R('Haut de la tour', 'o', 'to:.7', 'cha:.3'),
            R('Chemin de ronde B', 'o', 'me:.4 la:.8', 'cai:.5/2/2'),
            R('Bretèche', 'o', 'to:.8 ar:.4', 'cof:.2'),
            _],
        recompense: 560,
        apres: 'Le Capitaine de fer s’agenouille, cuirasse fendue. Sur le chemin de la Citadelle, la grande horloge se met à sonner à contretemps.'
    },
    /* ------------------------------------------------------------------ 5 */
    {
        id: 'citadelle', numero: 5, titre: 'Arx Horologii', sous: 'La Citadelle des Heures', theme: 'citadelle',
        resume: 'La Citadelle des Heures est le cœur de la ville : sa grande horloge règle l’Angelus. Horologiarius l’a livrée à ses automates. Montez jusqu’au cadran et rendez les heures à la cité.',
        objectif: 'Vaincre Horologiarius sur le cadran de la tour.',
        cols: [12, 12, 12, 12, 12, 12, 26],
        etages: [
            [R('Porte des Heures', 'm', 'au:.5 me:.85', 'cai:.3/2/2 soin:.1', { ouvert: true }),
             R('Salle des poids', 'b', 'au:.4 la:.8', 'plat:.5/2/4 cof:.9'),
             R('Salle des balanciers', 'b', 'se:.3^2 ch:.6 ch:.8', 'ton:.5'),
             R('Escalier des engrenages', 'b', 'au:.75', 'cha:.6', { esc: 'r' }),
             R('Fonderie', 'r', 'lo:.4 au:.75', 'ton:.3 ton:.35 cof:.9'),
             R('Atelier des ressorts', 'b', 'me:.4 la:.7 ch:.9', 'pou:.5/3 plat:.5/3/5'),
             R('Crypte des horlogers', 'r', 'lo:.3 au:.55 au:.8', 'ot:.1 cof:.6 soin:.9')],
            [_,
             R('Mécanismes est', 'm', 'au:.5 bt:.8', 'plat:.5/2/4'),
             R('Galerie des cadrans', 'b', 'se:.35^2 me:.7 la:.9', 'cai:.5/2/2 soin:.2'),
             R('Palier du balancier', 'b', 'ch:.7', '', { esc: 'l' }),
             R('Rouages géants', 'o', 'au:.4 me:.7 lo:.9', 'plat:.5/3/8 den:.5/3'),
             R('Salle du carillon', 'b', 'bt:.5 la:.8', 'ot:.7 cha:.3'),
             R('Dépôt des automates', 'r', 'au:.3 au:.55 lo:.8', 'cof:.9 bar:.2/3/2')],
            [_,
             R('Cellier du temps', 'm', 'me:.5 la:.85', 'cof:.9'),
             R('Salle des heures', 'b', 'au:.4 se:.8^2', 'plat:.4/2/4'),
             R('Palier des cloches', 'b', '', '', { esc: 'r' }),
             R('Beffroi', 'r', 'lo:.4 me:.8', 'cha:.3'),
             R('Mécanique du cadran', 'b', 'au:.5 ch:.8', 'pou:.9/2'),
             R('Salle des rouages', 'a', 'au:.2 au:.5 lo:.8', 'cai:.5/2/2 soin:.4')]
        ],
        toit: [_,
            R('Toit de la tour', 'm', 'to:.8', 'cai:.5/2/2'),
            R('Gouttières', 'o', 'me:.5 la:.85', 'soin:.2'),
            R('Pinacle', 'o', 'to:.6', 'cha:.3'),
            R('Terrasse des cloches', 'o', 'lo:.5 me:.85', 'cai:.5/2/2'),
            R('Rebord du cadran', 'o', 'to:.7 au:.4', 'soin:.6'),
            R('Cadran de la tour', 'r', '', 'ver:.04', { ouvert: true, boss: 'horologe' })],
        recompense: 800,
        apres: 'L’Angelus retentit sur la ville. Les automates s’affaissent comme des jouets sans clé, et les cloches, une à une, retrouvent leur heure.'
    }
];

function missionParId(id) { return MISSIONS.find(m => m.id === id); }

if (typeof module !== 'undefined') module.exports = { MISSIONS };
