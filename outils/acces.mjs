/*
 * Accessibility of every room, door and object of the five missions, by search over the navigation graph
 * (doors and barricades count as passable: the squad can break them). Usage: node outils/acces.mjs
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = vm.createContext({ console });
const exportsOf = { 'donnees.js': 'TS, T_AIR, T_SOL, T_PLAT, T_VERRE, T_CAISSE', 'missions.js': 'MISSIONS', 'niveaux.js': 'construireNiveau, construireNav, champDistances, noeudDe, accessibilite' };
for (const f of Object.keys(exportsOf)) {
  const code = fs.readFileSync(path.join(root, 'js', f), 'utf8').replace(/^"use strict";/, '');
  vm.runInContext(code + '\n;globalThis.__x = Object.assign(globalThis.__x || {}, { ' + exportsOf[f] + ' });', ctx);
}
const { MISSIONS, construireNiveau, construireNav, accessibilite, noeudDe } = ctx.__x;
let bad = 0;
for (const m of MISSIONS) {
  let N;
  try { N = construireNiveau(m); } catch (e) { console.log('ERREUR niveau', m.id, e.message); bad++; continue; }
  // barricades are opened by explosives: count them as passable
  N.barricades.forEach(b => { N.tiles[b.y * N.W + b.x] = 0; });
  const nav = construireNav(N);
  const acc = accessibilite(N, nav);
  const inaccessibles = N.rooms.filter(r => !(acc.par_salle.get(r.id) > 0)).map(r => `${r.nom} (étage ${r.f}, col ${r.c})`);
  const stuck = [];
  const objets = N.objets.map(o => ({ k: o.k, x: o.x, y: o.y })).concat(N.ennemis.map(e => ({ k: 'ennemi ' + e.k, x: e.x, y: e.y })));
  objets.forEach(o => {
    const n = noeudDe(N, nav, o.x * 32 + 16, o.y * 32);
    if (n < 0 || !acc.vus.has(n)) stuck.push(o.k + '@' + o.x + ',' + o.y);
  });
  const boss = N.bossRoom ? N.bossRoom.nom : '?';
  console.log(`${m.id}: ${N.W}x${N.H} tuiles, ${N.rooms.length} salles, ${N.doors.length} portes, ${N.ennemis.length} ennemis, ${N.objets.length} objets, ${nav.noeuds.length} noeuds; boss: ${boss}`);
  if (inaccessibles.length) { console.log('  salles inaccessibles :', inaccessibles.join(' | ')); bad++; }
  const mal = stuck.filter(s => !s.startsWith('ennemi se'));
  if (mal.length) { console.log('  éléments hors d’atteinte :', mal.join(' ')); bad++; }
}
console.log(bad ? 'PROBLEMES : ' + bad : 'tout est accessible');
process.exit(bad ? 1 : 0);
