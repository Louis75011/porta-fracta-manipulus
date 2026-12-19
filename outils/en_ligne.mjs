// Live check of the published address (headless, muted). Usage: node outils/en_ligne.mjs [url]
import { launch, openPage } from './base.mjs';

const URL_LIVE = process.argv[2] || 'https://porta-fracta-manipulus.vercel.app/';
let echecs = 0;
const check = (nom, ok, detail = '') => { console.log((ok ? 'ok    ' : 'ECHEC ') + nom + (ok || !detail ? '' : ' : ' + detail)); if (!ok) echecs++; };

for (const p of ['', 'sw.js', 'manifest.webmanifest', 'img/partage.jpg', 'icons/icon.svg', 'js/moteur.js', 'js/socle.js']) {
  const r = await fetch(URL_LIVE + p);
  check('GET /' + p + ' répond 200', r.status === 200, String(r.status));
}
const html = await (await fetch(URL_LIVE)).text();
check('og:image pointe vers le site', html.includes('https://porta-fracta-manipulus.vercel.app/img/partage.jpg'));

const browser = await launch();
const { page, context, errors } = await openPage(browser, URL_LIVE, { serviceWorkers: 'allow' });
check('écran titre affiché', await page.evaluate(() => App.ecran === 'titre'));
check('bouton Salle de jeux sur le titre', await page.locator('[data-act="portail"]').isVisible());
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
check('menu Pause du socle', await page.evaluate(() => !!document.querySelector('.sj-veil:not([hidden])')));
const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; });
check('service worker enregistré', sw);
check('aucune erreur de page', errors.length === 0, JSON.stringify(errors));
await context.close();
await browser.close();
console.log(echecs ? echecs + ' ECHEC(S)' : 'Tout est bon en ligne.');
process.exit(echecs ? 1 : 0);
