"use strict";

/* Story texts: the entry story, the passing abbot, the ending. No long dashes in displayed texts. */

const RECIT_DEBUT = [
    { titre: 'La cité sans heure', texte: 'La grande horloge de la cité s’est arrêtée un soir d’hiver. Depuis, les brigands tiennent les rues, les mercenaires les palais, et des machines de laiton patrouillent là où sonnait l’Angelus.' },
    { titre: 'Un manipule', texte: 'Le colonel vous confie un manipule : trois soldats d’élite, en uniformes d’un autre temps, zouave, chasseur, grenadier. Chaque porte à enfoncer, chaque étage à nettoyer, chaque toit à franchir vous rapproche du cadran.' },
    { titre: 'Devise', texte: 'Sur la bannière du camp, une seule ligne, brodée par les sœurs : « ' + DEVISE + ' ». À l’ombre de tes ailes. Le manipule ne recule pas, il s’abrite sous elles.' },
    { titre: 'Le chemin', texte: 'Cinq missions : la rue, l’entrepôt, le palais, le fort, la citadelle. Un chef vous attend au bout de chacune. Entre deux, le camp : soins, arsenal, talents, et l’abbé Benoît qui passe toujours quand on ne l’attend plus.' }
];

const RECIT_FIN = [
    { titre: 'L’Angelus', texte: 'Horologiarius est tombé, le cadran s’ébranle, et les aiguilles reprennent leur course. Sur toute la cité, les cloches sonnent l’Angelus avec trois jours de retard.' },
    { titre: 'Le camp', texte: 'Dans la cour, Sœur Clara compte les blessés et n’en trouve presque pas. Le colonel salue. L’abbé Benoît, qui s’était assis sur un tonneau, se lève pour la bénédiction.' },
    { titre: 'Sub umbra alarum tuarum', texte: 'Les uniformes sont couverts de poussière, les képis de travers, mais le manipule tient bon. Les portes brisées se referment sur les rues apaisées. La cité a retrouvé son heure.' }
];

/* One line for each moment between two missions. cle: the number of missions done. */
const ABBE = {
    0: { texte: 'Ave, mes enfants. Je ne fais que passer, comme toujours. Allez : la rue des Tanneurs vous attend, et le Seigneur a la patience de ceux qui ne tirent qu’après avoir visé.', don: null },
    1: { texte: 'Vicus Sanguinis est rendu aux honnêtes gens. Frère Anselme vous rejoint : un aumônier ne vaut pas deux fusiliers, mais il vaut trois relevées.', don: { soins: 1 } },
    2: { texte: 'Les entrepôts sentent la poudre et l’huile chaude. Gardez la mesure : une charge de trop fait plus de bruit que de bien. Je vous laisse une trousse, elle ne pèse rien.', don: { soins: 1 } },
    3: { texte: 'Un alchimiste, vraiment ? Mon vieux maître disait que l’on reconnaît le faux savant à ce qu’il explique tout et ne répare rien. Prenez de quoi réparer.', don: { charges: 1 } },
    4: { texte: 'La Citadelle, c’est la dernière marche. Je ne dirai rien de sage : confessez-vous si vous voulez, ou mangez. Dans les deux cas, repartez légers.', don: { soins: 1, charges: 1 } },
    5: { texte: 'Ma foi, vous voilà revenus. Rien à ajouter, sinon ceci : la cité s’en souviendra, vous l’oublierez, et c’est très bien ainsi. Ave.', don: null }
};

/* Small winks, kept discreet. */
const CLINS = [
    'Sœur Clara : « Qui a encore marché sur le tapis de l’infirmerie ? »',
    'On raconte qu’une poupée au pompon rouge se cache dans chaque quartier. Une poupée, vraiment ?',
    'Un chasseur alpin a trouvé un champignon rouge à pois blancs derrière le puits. Il a préféré ne pas le goûter.',
    'Le sergent Tonnelier jure avoir croisé deux plombiers moustachus, un vert, un rouge, qui sortaient d’une conduite. Il faut dormir, Sergent.',
    'Un petit rat jaune électrique se sauve du magasin à chaque fois que vous ouvrez la porte. Les brigands le nourrissent, dit-on.'
];

const CONSEILS = [
    'Une porte de bois s’ouvre sans bruit si l’on y pousse l’épaule. Un coup de pied, lui, étourdit tout le monde derrière.',
    'Une porte renforcée cède à trois coups de pied, à la charge du Fusilier ou à une explosion. Seule la poudre vient à bout des portes d’acier.',
    'Le Sapeur pose sa charge sur la porte devant lui, sinon il la jette en avant. Gardez des charges pour les portes d’acier.',
    'Un soldat à terre peut être relevé en restant près de lui. L’Aumônier le fait deux fois plus vite.',
    'Les ennemis derrière un mur se révèlent avec le Repérage de l’Éclaireur : tirez d’abord sur ceux qui sont marqués.',
    'Un Mercenaire cuirassé arrête les balles de face. Un coup de pied lui brise la garde, un tir dans le dos fait le reste.',
    'Les tireurs d’élite visent longtemps : sortez de leur ligne rouge avant le tir.',
    'Les postes de repli sont au pied des escaliers et devant le chef. Si l’escouade tombe, elle repart du dernier atteint.'
];
