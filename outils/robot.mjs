/*
 * Balancing robot: the squad plays a mission alone (no human), at the level a normal player would have reached,
 * (argument "net": it clears every enemy before the boss, for the time targets) and says whether it wins, how long it takes and how much it suffers. Usage: node outils/robot.mjs [mission|all] [difficulte]
 */
import { startServer, launch, openPage } from './base.mjs';

const cible = process.argv[2] || 'all';
const diffs = process.argv[3] && process.argv[3] !== 'net' ? [process.argv[3]] : ['normal'];
const nettoyer = process.argv.includes('net');
const ids = cible === 'all' ? ['rue', 'entrepot', 'palais', 'fort', 'citadelle'] : [cible];

const { server, url } = await startServer();
const browser = await launch();
const { page, errors } = await openPage(browser, url);

let echecs = 0;
for (const diff of diffs) {
  for (const id of ids) {
    const r = await page.evaluate(({ id, diff, nettoyer }) => {
      const p = profilNeuf();
      const m = missionParId(id), num = m.numero;
      const niveaux = [1, 3, 5, 7, 8], niv = niveaux[num - 1];
      ID_MISSIONS.slice(0, num - 1).forEach(k => { p.missions[k] = { fait: true, etoiles: 1, temps: 300, poupee: false, tues: 0, score: 0 }; });
      p.escouade = num >= 2 ? ['fusilier', 'eclaireur', 'sapeur', 'aumonier'] : ['fusilier', 'eclaireur', 'sapeur'];
      CLASSES_ORDRE.forEach(c => {
        const sd = p.soldats[c];
        sd.xp = XP_NIVEAUX[niv - 1];
        const tier = num >= 5 ? 2 : num >= 3 ? 1 : 0;
        sd.arme = ARMES_PAR_CLASSE[c][tier];
        sd.armure = num >= 4 ? 'acier' : num >= 3 ? 'cuir' : 'tunique';
        // buy skills, branch by branch
        let pts = pointsCompetence(sd);
        const arbre = COMPETENCES[c];
        let guard = 0;
        while (pts > 0 && guard++ < 20) {
          const n = arbre.find(q => competenceAchetable(sd, q));
          if (!n) break;
          sd.competences.push(n.id); pts = pointsCompetence(sd);
        }
      });
      p.stock = { soins: 3, charges: 3 };
      const J = creerMission(id, p, { joueurs: 1, diff, robot: nettoyer ? 'nettoyer' : true });
      J.vue = { w: 960, h: 540 };
      const dt = 1 / 60;
      let t = 0, dernierX = 0, dernierT = 0, bloque = null;
      const tmax = 1500;
      let issue = 'delai';
      while (t < tmax) {
        majJeu(dt); t += dt;
        J.soldats.forEach(s => { if (s.etat === 'ok' && s.pv <= 0) { s.pv = 0.5; degatsSoldat(J, s, 1, null); } });
        if (J.etat === 'victoire') { issue = 'victoire'; break; }
        if (J.etat === 'tousTombes' && J.finT > 2) {
          if (J.stats.replis < J.diff.replis) replier(J); else { issue = 'defaite'; break; }
        }
        const lead = chefDeFile(J);
        if (lead) {
          const pos = lead.x + lead.y * 3;
          if (Math.abs(pos - dernierX) > 40) { dernierX = pos; dernierT = t; }
          else if (t - dernierT > 60) {
            bloque = { x: Math.round(lead.x / TS), y: Math.round(lead.y / TS), ordre: J.ordre, salle: salleIdx(J, lead.x, lead.y), portes: J.N.doors.filter(d => !d.ouverte && Math.abs(d.tx * TS - lead.x) < 200 && Math.abs(d.ty * TS - lead.y) < 100).map(d => d.type + '@' + d.tx), vivants: J.ennemis.filter(e => e.etat !== 'mort').length };
            issue = 'bloque'; break;
          }
        }
      }
      return {
        id, diff, issue, temps: Math.round(t), replis: J.stats.replis, tombes: J.stats.tombes, hors: J.stats.hors || 0, tues: J.stats.tues, sur: J.ennemis.length,
        portes: J.stats.portes, soins: J.stock.soins, charges: J.stock.charges, deniers: J.stats.deniers, bloque, bossPv: J.boss ? Math.round(J.boss.pv) + '/' + J.boss.pvMax : null
      };
    }, { id, diff, nettoyer });
    if (r.issue !== 'victoire') echecs++;
    console.log(JSON.stringify(r));
  }
}
console.log('erreurs de page :', errors.length ? errors.slice(0, 5).join(' | ') : 'aucune');
await browser.close(); server.close();
process.exit(echecs ? 1 : 0);
