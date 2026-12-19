#!/usr/bin/env node
/*
 * Draws the share banner (img/partage.jpg, 1200x630) with the game's own picture: a breach in the palace,
 * the title and the motto laid over it.
 * Usage: node outils/banniere.mjs
 */
import fs from 'fs';
import path from 'path';
import { root, startServer, launch, openPage } from './base.mjs';

const { server, url } = await startServer();
const browser = await launch();
const { page, errors } = await openPage(browser, url, { viewport: { width: 1200, height: 630 } });
const data = await page.evaluate(() => {
  const p = profilNeuf();
  p.vu.histoire = true;
  p.escouade = ['fusilier', 'eclaireur', 'sapeur', 'aumonier'];
  const tenues = { fusilier: 'zouave', eclaireur: 'chasseur', sapeur: 'grenadier', aumonier: 'horizon' };
  CLASSES_ORDRE.forEach((c) => { p.soldats[c].tenue = tenues[c]; p.soldats[c].xp = XP_NIVEAUX[5]; });
  App.profil = p;
  lancerMission('palais');
  const J = jeu;
  J.pause = false; J.humains = []; J.robot = 'nettoyer';
  J.indiceVu = { bois: 1, renf: 1, acier: 1 };
  for (let i = 0; i < 160 * 60 && J.stats.portes < 2; i++) { majJeu(1 / 60); suiviMission(1 / 60); }
  for (let i = 0; i < 20; i++) { majJeu(1 / 60); suiviMission(1 / 60); }
  J.pause = true; J.t = 99;
  dessinerJeu();
  const src = document.querySelector('#jeu');
  const cv = document.createElement('canvas');
  cv.width = 1200; cv.height = 630;
  const c = cv.getContext('2d');
  // the game picture, scaled to the banner width, kept on its lower part
  const w = 1320, h = w * src.height / src.width;
  c.drawImage(src, -60, 630 - h + 6, w, h);
  // dark veil on the left and at the top for the text
  const g = c.createLinearGradient(0, 0, 1200, 0);
  g.addColorStop(0, 'rgba(8,7,12,0.88)'); g.addColorStop(0.55, 'rgba(8,7,12,0.38)'); g.addColorStop(1, 'rgba(8,7,12,0)');
  c.fillStyle = g; c.fillRect(0, 0, 1200, 630);
  const g2 = c.createLinearGradient(0, 520, 0, 630);
  g2.addColorStop(0, 'rgba(8,7,12,0)'); g2.addColorStop(1, 'rgba(8,7,12,0.75)');
  c.fillStyle = g2; c.fillRect(0, 520, 1200, 110);
  c.textAlign = 'left'; c.lineJoin = 'round';
  c.font = '600 22px Georgia, serif'; c.fillStyle = '#cfc4a0';
  c.fillText('S A L L E   D E   J E U X   D E   L O U I S', 64, 120);
  c.font = 'bold 104px Georgia, serif';
  c.lineWidth = 12; c.strokeStyle = '#14100c';
  c.strokeText('PORTA FRACTA', 60, 232); c.fillStyle = '#e9c46a'; c.fillText('PORTA FRACTA', 60, 232);
  c.font = 'italic 52px Georgia, serif'; c.lineWidth = 8;
  c.strokeText('Manipulus Fortis', 64, 300); c.fillStyle = '#f3e8cc'; c.fillText('Manipulus Fortis', 64, 300);
  c.font = '32px Georgia, serif'; c.lineWidth = 6;
  ['Portes à enfoncer, étages à nettoyer,', 'un manipule en uniformes d’autrefois'].forEach((t, i) => { c.strokeText(t, 66, 380 + i * 42); c.fillStyle = '#f3e8cc'; c.fillText(t, 66, 380 + i * 42); });
  c.font = 'italic 28px Georgia, serif'; c.fillStyle = '#e9c46a';
  c.textAlign = 'right'; c.fillText('Sub umbra alarum tuarum', 1150, 580); c.textAlign = 'left';
  c.strokeStyle = '#e9c46a'; c.lineWidth = 6; c.strokeRect(14, 14, 1172, 602);
  return cv.toDataURL('image/jpeg', 0.9);
});
fs.mkdirSync(path.join(root, 'img'), { recursive: true });
fs.writeFileSync(path.join(root, 'img', 'partage.jpg'), Buffer.from(data.split(',')[1], 'base64'));
console.log('img/partage.jpg écrit.', errors.length ? 'erreurs : ' + errors.slice(0, 3).join(' | ') : '');
await browser.close();
server.close();
