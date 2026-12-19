/*
 * Takes the nine presentation pictures of the game (1280x720 PNG), silently, in an invisible browser.
 * The squad plays by itself (the balancing robot) while the pictures are taken.
 * Usage: node outils/captures.mjs [output folder]   then   bash outils/vers_portail.sh [folder]
 */
import fs from 'fs';
import path from 'path';
import { root, startServer, launch, openPage } from './base.mjs';

const out = path.resolve(process.argv[2] || path.join(root, '.tmp', 'photos'));
fs.mkdirSync(out, { recursive: true });

const { server, url } = await startServer();
const browser = await launch();
const { page, errors } = await openPage(browser, url, { guides: true });

const wait = (ms = 400) => page.waitForTimeout(ms);
const shot = (n) => page.screenshot({ path: path.join(out, `${n}.png`) });

// A campaign well under way: four missions done, four soldiers, nice kit, all the uniforms.
await page.evaluate(() => {
  const p = profilNeuf();
  p.vu.histoire = true; p.vu.camp = true; p.vu.abbe = [0, 1, 2, 3];
  ID_MISSIONS.slice(0, 3).forEach((id, i) => { p.missions[id] = { fait: true, etoiles: 3 - (i % 2), temps: 420, poupee: i !== 1, tues: 30, score: 900 }; });
  p.poupees = ['rue', 'palais'];
  p.escouade = ['fusilier', 'eclaireur', 'sapeur', 'aumonier'];
  p.deniers = 640; p.stock = { soins: 4, charges: 4 };
  const tenues = { fusilier: 'zouave', eclaireur: 'chasseur', sapeur: 'grenadier', aumonier: 'horizon' };
  CLASSES_ORDRE.forEach((c) => {
    const sd = p.soldats[c];
    sd.xp = XP_NIVEAUX[5]; sd.tenue = tenues[c];
    let pts = pointsCompetence(sd), g = 0;
    while (pts > 0 && g++ < 20) { const n = COMPETENCES[c].find((q) => competenceAchetable(sd, q)); if (!n) break; sd.competences.push(n.id); pts = pointsCompetence(sd); }
  });
  App.profil = p; enregistrerProfil(p);
});

/* Plays a mission by itself: pauses the loop, then steps the engine by hand. */
const jouer = (id, secondes, { joueurs = 1, jusqua = '', nettoyer = true, apres = 0 } = {}) => page.evaluate(({ id, secondes, joueurs, jusqua, nettoyer, apres }) => {
  App.profil.options.joueurs = joueurs;
  lancerMission(id);
  const J = jeu;
  J.pause = false;
  J.indiceVu = { bois: 1, renf: 1, acier: 1 };
  J.humains = [];
  J.robot = nettoyer ? 'nettoyer' : true;
  const fin = new Function('J', 'return (' + (jusqua || 'false') + ')');
  const pas = () => { majJeu(1 / 60); suiviMission(1 / 60); };
  for (let i = 0; i < secondes * 60 && !fin(J); i++) pas();
  for (let i = 0; i < apres * 60; i++) pas();
  J.pause = true;
  return { t: J.t, tues: J.stats.tues };
}, { id, secondes, joueurs, jusqua, nettoyer, apres });

// 1. Title
await page.evaluate(() => ecranTitre());
await wait(900);
await shot(1);

// 2. Camp, missions
await page.evaluate(() => ecranCamp('missions'));
await wait();
await shot(2);

// 3. A street fight
await jouer('rue', 26);
await wait();
await shot(3);

// 4. A breach: just after a reinforced door gives way
await jouer('palais', 120, { jusqua: 'J.stats.portes >= 2', apres: 0.35 });
await wait();
await shot(4);

// 5. Warehouse, upper floors
await jouer('entrepot', 60);
await wait();
await shot(5);

// 6. The boss of the fort
await jouer('fort', 200, { jusqua: 'J.bossActif', apres: 5 });
await wait();
await shot(6);

// 7. Two players in the citadel
await jouer('citadelle', 40, { joueurs: 2 });
await wait();
await shot(7);

// 8. The squad: uniforms
await page.evaluate(() => { App.pause = false; ecranCamp('uniformes'); });
await wait();
await shot(8);

// 9. The result of a victory
await page.evaluate(() => { lancerMission('rue'); jeu.bossMort = true; });
await page.waitForFunction(() => App.ecran === 'resultat', { timeout: 10000 });
await wait(900);
await shot(9);

console.log('erreurs :', errors.length ? [...new Set(errors)].slice(0, 5).join(' | ') : 'aucune');
await browser.close();
server.close();
