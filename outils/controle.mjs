#!/usr/bin/env node
/*
 * Full check of Porta Fracta : Manipulus Fortis in an invisible, silent Chromium: files, save, every screen,
 * a mission played with the keyboard, the doors, two players, gamepads, phone, Pause menu, story, endings.
 * Usage: node outils/controle.mjs            (add --captures <folder> to keep screenshots)
 */
import fs from 'fs';
import path from 'path';
import { root, startServer, launch, openPage, press } from './base.mjs';

const shots = process.argv.includes('--captures') ? path.resolve(process.argv[process.argv.indexOf('--captures') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });

let fails = 0;
let total = 0;
const check = (name, ok, extra) => {
  total++;
  if (!ok) fails++;
  console.log((ok ? 'ok    ' : 'ECHEC ') + name + (!ok && extra !== undefined ? ' : ' + JSON.stringify(extra) : ''));
};
const title = (t) => console.log('\n## ' + t);
const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
const noErrors = (name, errors) => check(name + ' : aucune erreur console', errors.length === 0, [...new Set(errors)].slice(0, 5));

/* ---------------------------------------------------------------- files */
title('Fichiers');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const sw = read('sw.js');
const index = read('index.html');
const shell = [...sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];')).matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
check('sw.js : tous les fichiers de la coquille existent', shell.every((f) => fs.existsSync(path.join(root, f))), shell.filter((f) => !fs.existsSync(path.join(root, f))));
const scripts = [...index.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
check('sw.js : tous les scripts de la page y sont', scripts.every((s) => shell.includes(s)), scripts.filter((s) => !shell.includes(s)));
// bande.js (trailer) sits just before socle.js so that the keyboard stays with it while it plays
check('index.html charge intro.js en premier puis socle.js', scripts[0] === 'js/intro.js' && scripts.filter((s) => s !== 'js/bande.js')[1] === 'js/socle.js');
const own = ['index.html', 'manifest.webmanifest', 'README.md', ...fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js') && !['socle.js', 'intro.js', 'tactile.js'].includes(f)).map((f) => 'js/' + f)];
const dashes = own.filter((f) => fs.existsSync(path.join(root, f)) && /[\u2013\u2014]/.test(read(f)));
check('textes sans tiret long ni demi-cadratin', dashes.length === 0, dashes);
const manifest = JSON.parse(read('manifest.webmanifest'));
check('manifeste et icône', manifest.icons.length > 0 && fs.existsSync(path.join(root, manifest.icons[0].src)));
check('bannière de partage présente', fs.existsSync(path.join(root, 'img/partage.jpg')));
for (const f of ['socle.js', 'intro.js', 'tactile.js']) {
  const original = path.join(root, '..', f);
  if (fs.existsSync(original)) check('js/' + f + ' identique à la copie commune', fs.readFileSync(original, 'utf8') === read('js/' + f));
}
check('aucune uniforme ni emblème du IIIe Reich dans le code', !own.some((f) => fs.existsSync(path.join(root, f)) && /reich|nazi|swastika|hakenkreuz|\bSS\b|wehrmacht|hugo boss/i.test(read(f).replace(/IIIe? Reich/g, ''))), own.filter((f) => fs.existsSync(path.join(root, f)) && /reich|nazi|swastika|hakenkreuz|wehrmacht|hugo boss/i.test(read(f))));

const { server, url } = await startServer();
const browser = await launch();

/* ---------------------------------------------------------------- title, story, camp */
title('Titre, récit et camp');
{
  const { page, errors } = await openPage(browser, url, { guides: true });
  check('le titre s’affiche', await page.evaluate(() => App.ecran === 'titre' && !!document.querySelector('.logo h1')));
  await shot(page, '01_titre');
  const bouton = page.locator('[data-act="portail"]');
  check('le titre a un bouton « Salle de jeux » visible', await bouton.count() === 1 && await bouton.isVisible() && /salle de jeux/i.test(await bouton.innerText()));
  await bouton.click();
  await page.waitForSelector('.sj-veil:not([hidden])', { timeout: 3000 }).catch(() => {});
  const dialogue = await page.evaluate(() => (document.querySelector('.sj-veil:not([hidden])') || {}).innerText || '');
  check('le bouton demande confirmation avant de quitter vers le portail', /salle de jeux/i.test(dialogue) && /Quitter le jeu/.test(dialogue), dialogue.slice(0, 120));
  await page.locator('.sj-veil:not([hidden]) button, .sj-veil:not([hidden]) .sj-item', { hasText: 'Rester' }).first().click().catch(() => {});
  await page.waitForTimeout(200);
  check('« Rester » garde le jeu', await page.evaluate(() => location.hostname === '127.0.0.1' && App.ecran === 'titre'));
  await page.click('[data-act="nouvelle"]');
  await page.waitForSelector('[data-act="recit-suite"]');
  let slides = 0;
  while (await page.locator('[data-act="recit-suite"]').count()) { await page.click('[data-act="recit-suite"]'); slides++; if (slides > 12) break; }
  check('le récit d’entrée compte quatre vues', slides === 4, slides);
  await page.waitForSelector('.onglets');
  check('on arrive au camp', await page.evaluate(() => App.ecran === 'camp' && App.profil.vu.histoire === true));
  await shot(page, '02_camp');
  for (const k of ['missions', 'escouade', 'talents', 'arsenal', 'uniformes', 'partie']) {
    await page.click(`[data-act="onglet"][data-k="${k}"]`);
    const ok = await page.evaluate(() => { const e = document.querySelector('#ecran'); return e.scrollWidth <= e.clientWidth + 2 && e.querySelector('.corps').children.length > 0; });
    check('onglet ' + k + ' : contenu et pas de débordement', ok);
    await shot(page, '03_onglet_' + k);
  }
  await page.click('[data-act="onglet"][data-k="missions"]');
  await page.click('[data-act="briefing"][data-id="rue"]');
  check('briefing de la première mission', await page.evaluate(() => App.ecran === 'briefing'));
  await shot(page, '04_briefing');
  noErrors('titre, récit, camp', errors);
}

/* ---------------------------------------------------------------- mission with keyboard, doors, bubbles */
title('Mission au clavier, portes et bulles');
{
  const { page, errors } = await openPage(browser, url, { guides: false });
  await page.evaluate(() => { App.profil.vu.histoire = true; enregistrerProfil(App.profil); ecranCamp('missions'); });
  await page.evaluate(() => lancerMission('rue'));
  await page.waitForSelector('.sj-bubble', { timeout: 4000 }).catch(() => {});
  check('la bulle d’aide s’ouvre à la première mission', await page.locator('.sj-bubble').count() > 0);
  await shot(page, '05_bulle_mission');
  // close the bubbles
  for (let i = 0; i < 8 && (await page.locator('.sj-bubble').count()); i++) {
    const btn = page.locator('.sj-bubble button').last();
    await btn.click().catch(() => {});
    await page.waitForTimeout(80);
  }
  await page.waitForFunction(() => !document.querySelector('.sj-bubble'));
  check('le jeu reprend après les bulles', await page.evaluate(() => !jeu.pause));
  const x0 = await page.evaluate(() => jeu.soldats[0].x);
  await page.keyboard.down('KeyD');
  await page.waitForFunction((x) => jeu.soldats[0].x > x + 60, x0, { timeout: 6000 }).catch(() => {});
  await page.keyboard.up('KeyD');
  const x1 = await page.evaluate(() => jeu.soldats[0].x);
  check('D fait avancer le soldat J1', x1 > x0 + 60, [x0, x1]);
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(200);
  check('W fait sauter', await page.evaluate(() => jeu.soldats[0].vy < 0 || !jeu.soldats[0].sol));
  await page.waitForTimeout(900);
  const mag0 = await page.evaluate(() => jeu.soldats[0].mag);
  await page.keyboard.down('KeyF');
  await page.waitForFunction((m) => jeu.soldats[0].mag < m, mag0, { timeout: 4000 }).catch(() => {});
  await page.keyboard.up('KeyF');
  check('F tire', await page.evaluate((m) => jeu.soldats[0].mag < m, mag0));
  // a reinforced door: three kicks
  const porte = await page.evaluate(() => {
    const J = jeu, d = J.N.doors.find((q) => q.type === 'renf' && q.f === 0) || J.N.doors.find((q) => q.type === 'renf');
    J.ennemis.forEach((e) => { e.etat = 'mort'; });
    const s = J.soldats[0];
    s.x = d.tx * TS - 26; s.y = (d.ty + 2) * TS; s.vx = 0; s.vy = 0; s.face = 1;
    J.soldats.forEach((q, i) => { if (i) { q.x = s.x - 60 - i * 20; q.y = s.y; } });
    return { id: d.id, type: d.type };
  });
  for (let i = 0; i < 14 && !(await page.evaluate((id) => jeu.N.doors[id].ouverte, porte.id)); i++) { await page.keyboard.down('KeyG'); await page.waitForTimeout(120); await page.keyboard.up('KeyG'); await page.waitForTimeout(600); }
  check('trois coups de pied enfoncent une porte renforcée', await page.evaluate((id) => jeu.N.doors[id].ouverte, porte.id), await page.evaluate((id) => { const s = jeu.soldats[0], d = jeu.N.doors[id]; return { pv: d.pv, x: s.x, y: s.y, coupT: s.coupT, etat: s.etat, dev: !!porteDevant(jeu, s, 30) }; }, porte.id));
  await shot(page, '06_porte_enfoncee');
  // order cycling
  await page.keyboard.down('Digit2'); await page.waitForTimeout(150); await page.keyboard.up('Digit2');
  await page.waitForFunction(() => jeu.ordre === 'tenir', null, { timeout: 4000 }).catch(() => {});
  check('la touche 2 donne l’ordre Tenir', await page.evaluate(() => jeu.ordre === 'tenir'));
  await page.keyboard.down('Digit1'); await page.waitForTimeout(150); await page.keyboard.up('Digit1');
  // pause
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => Salle.isOpen());
  check('Échap ouvre le menu Pause et arrête le jeu', await page.evaluate(() => jeu.pause === true));
  await shot(page, '07_pause');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !Salle.isOpen());
  check('le jeu reprend à la fermeture', await page.evaluate(() => jeu.pause === false));
  // victory and result screen
  await page.evaluate(() => { jeu.bossMort = true; });
  await page.waitForFunction(() => App.ecran === 'resultat', { timeout: 8000 });
  check('la victoire mène à l’écran de résultat', true);
  await shot(page, '08_resultat');
  const apres = await page.evaluate(() => ({ fait: App.profil.missions.rue.fait, suivante: missionOuverte(App.profil, 'entrepot'), deniers: App.profil.deniers, xp: App.profil.soldats.fusilier.xp }));
  check('la mission est comptée, la suivante s’ouvre, xp et deniers gagnés', apres.fait && apres.suivante && apres.deniers > 120 && apres.xp > 0, apres);
  await page.click('[data-act="camp"]');
  check('retour au camp', await page.evaluate(() => App.ecran === 'camp'));
  noErrors('mission au clavier', errors);
}

/* ---------------------------------------------------------------- save, code, reload */
title('Sauvegarde et code');
{
  const { page, errors } = await openPage(browser, url, { guides: true });
  const r = await page.evaluate(() => {
    const p = App.profil;
    p.deniers = 777; p.soldats.fusilier.xp = 123; p.missions.rue = { fait: true, etoiles: 2, temps: 300, poupee: true, tues: 30, score: 900 };
    enregistrerProfil(p);
    const code = exporterCode(p);
    const q = importerCode(code);
    return { code: code.slice(0, 4), deniers: q && q.deniers, xp: q && q.soldats.fusilier.xp, fait: q && q.missions.rue.fait, bad: importerCode('PF1-nimportequoi'), bad2: importerCode('') };
  });
  check('le code de sauvegarde fait l’aller-retour', r.code === 'PF1-' && r.deniers === 777 && r.xp === 123 && r.fait === true, r);
  check('un code invalide est refusé', !r.bad && !r.bad2, r);
  await page.reload();
  await page.waitForFunction(() => App.profil);
  check('la campagne survit au rechargement', await page.evaluate(() => App.profil.deniers === 777 && App.profil.missions.rue.fait));
  const corrompu = await page.evaluate(() => { localStorage.setItem(CLE_SAVE, '{"deniers":"beaucoup","soldats":12}'); const p = chargerProfil(); return p.deniers === 120 && !!p.soldats.fusilier; });
  check('une sauvegarde abîmée retombe sur une campagne neuve', corrompu);
  noErrors('sauvegarde', errors);
}

/* ---------------------------------------------------------------- two players and gamepads */
title('Deux joueurs et manettes');
{
  const { page, errors } = await openPage(browser, url, { guides: true });
  await page.evaluate(() => { App.profil.vu.histoire = true; App.profil.options.joueurs = 2; ecranCamp('partie'); });
  await page.evaluate(() => lancerMission('rue'));
  check('deux joueurs : deux soldats humains', await page.evaluate(() => jeu.humains.length === 2 && jeu.soldats[0].joueur === 0 && jeu.humains[1].soldat.joueur === 1));
  const j2 = await page.evaluate(() => jeu.humains[1].soldat.x);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowRight');
  const j2b = await page.evaluate(() => jeu.humains[1].soldat.x);
  check('les flèches font avancer le joueur 2', j2b > j2 + 40, [j2, j2b]);
  await shot(page, '09_deux_joueurs');
  // gamepads
  await page.evaluate(() => { window.__padCount = 2; });
  await page.waitForTimeout(250);
  const a0 = await page.evaluate(() => ({ x: jeu.soldats[0].x, y: jeu.humains[1].soldat.x }));
  await page.evaluate(() => { window.__pads[0].axes[0] = 1; window.__pads[1].axes[0] = 1; });
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.__pads[0].axes[0] = 0; window.__pads[1].axes[0] = 0; });
  const a1 = await page.evaluate(() => ({ x: jeu.soldats[0].x, y: jeu.humains[1].soldat.x }));
  check('manette 1 : le stick fait avancer le joueur 1', a1.x > a0.x + 30, [a0, a1]);
  check('manette 2 : le stick fait avancer le joueur 2', a1.y > a0.y + 30, [a0, a1]);
  await page.waitForTimeout(500);
  await press(page, 0, 0);
  const sauta = await page.evaluate(() => !jeu.soldats[0].sol || jeu.soldats[0].vy < 0);
  check('manette 1 : A fait sauter', sauta);
  // pad menu navigation: pause with Start then close with B
  await page.evaluate(() => { window.__padCount = 1; });
  await press(page, 9, 0);
  await page.waitForFunction(() => Salle.isOpen(), { timeout: 3000 }).catch(() => {});
  check('Start ouvre le menu Pause à la manette', await page.evaluate(() => Salle.isOpen()));
  await press(page, 1, 0);
  await page.waitForTimeout(300);
  check('B referme le menu Pause', await page.evaluate(() => !Salle.isOpen()));
  noErrors('deux joueurs et manettes', errors);
}

/* ---------------------------------------------------------------- gamepad in the menus (no mouse) */
title('Menus à la manette');
{
  const { page, errors } = await openPage(browser, url, { guides: true });
  await page.evaluate(() => { window.__padCount = 1; });
  await page.waitForTimeout(300);
  await press(page, 0, 0);
  await page.waitForTimeout(400);
  const ecran1 = await page.evaluate(() => App.ecran);
  check('A à la manette valide le premier choix du titre', ecran1 === 'recit', ecran1);
  for (let i = 0; i < 6 && (await page.evaluate(() => App.ecran)) === 'recit'; i++) { await press(page, 0, 0); await page.waitForTimeout(150); }
  check('le récit se passe à la manette jusqu’au camp', await page.evaluate(() => App.ecran === 'camp'));
  await press(page, 5, 0);
  await page.waitForTimeout(200);
  check('RB change d’onglet au camp', await page.evaluate(() => App.onglet !== 'missions'), await page.evaluate(() => App.onglet));
  noErrors('menus à la manette', errors);
}

/* ---------------------------------------------------------------- phone */
title('Téléphone');
for (const [nom, vp] of [['portrait', { width: 390, height: 844 }], ['paysage', { width: 844, height: 390 }]]) {
  const { page, errors } = await openPage(browser, url, { viewport: vp, touch: true, guides: true });
  const camp = await page.evaluate(() => { App.profil.vu.histoire = true; ecranCamp('missions'); const e = document.querySelector('#ecran'); return e.scrollWidth <= e.clientWidth + 2; });
  check(nom + ' : le camp ne déborde pas en largeur', camp);
  await page.evaluate(() => lancerMission('rue'));
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const cv = document.querySelector('#jeu').getBoundingClientRect();
    return { tact: !!document.querySelector('.t-pad'), btns: document.querySelectorAll('.t-b').length, w: cv.width, h: cv.height, vw: innerWidth, vh: innerHeight, bottom: cv.bottom, tactOn: document.body.classList.contains('tact-on') };
  });
  check(nom + ' : croix et six boutons tactiles', m.tact && m.btns === 6, m);
  check(nom + ' : le jeu tient dans l’écran', m.w <= m.vw + 1 && m.bottom <= m.vh + 1 && m.h > 150, m);
  await shot(page, '10_telephone_' + nom);
  // touch the right arrow: simulated through the touch zone
  const zone = await page.evaluate(() => { const r = document.querySelector('.t-pad').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
  const x0 = await page.evaluate(() => jeu.soldats[0].x);
  await page.touchscreen.tap(zone.x + zone.w * 0.35, zone.y);
  await page.waitForTimeout(300);
  noErrors('téléphone ' + nom, errors);
}

/* ---------------------------------------------------------------- audio and endings */
title('Musiques, fin de campagne');
{
  const { page, errors } = await openPage(browser, url, { guides: true });
  const r = await page.evaluate(async () => {
    audio.demarrer();
    const noms = audio.noms ? audio.noms() : [];
    for (const n of noms) audio.musique(n);
    const sfx = ['coup_porte', 'charge', 'tombe', 'piece', 'cloche', 'niveau'];
    sfx.forEach((n) => audio.sfx(n));
    audio.volumes(0.5, 0.5);
    audio.fermer();
    return { n: noms.length };
  });
  check('au moins cinq thèmes musicaux', r.n >= 5, r);
  await page.evaluate(() => {
    const p = App.profil; p.vu.histoire = true;
    ID_MISSIONS.slice(0, 4).forEach((id) => { p.missions[id] = { fait: true, etoiles: 3, temps: 300, poupee: false, tues: 20, score: 800 }; });
    enregistrerProfil(p); lancerMission('citadelle');
  });
  await page.evaluate(() => { jeu.bossMort = true; });
  await page.waitForFunction(() => App.ecran === 'resultat', { timeout: 8000 });
  check('la dernière victoire propose l’épilogue', await page.locator('[data-act="fin-recit"]').count() === 1);
  await page.click('[data-act="fin-recit"]');
  await page.waitForSelector('[data-act="recit-suite"], [data-act="recit-passer"]');
  await shot(page, '11_epilogue');
  while (await page.locator('[data-act="recit-suite"]').count()) await page.click('[data-act="recit-suite"]');
  await page.waitForSelector('.onglets');
  check('l’épilogue ramène au camp, campagne marquée finie', await page.evaluate(() => App.profil.vu.fin === true && App.ecran === 'camp'));
  noErrors('musiques et fin', errors);
}

await browser.close();
server.close();
console.log('\n' + (fails ? `${fails} ECHEC(S) sur ${total} contrôles` : `Tout est bon : ${total} contrôles réussis.`));
process.exit(fails ? 1 : 0);
