// Spielt die App am Handy durch, so wie jemand sie benutzt: nur Tippen, Wischen und Ziehen.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, layoutProblems, pause } from './lib.mjs'
import { ANZAHL, anzahlIn, live, text, wert } from './patina-hilfe.mjs'

const t = setup('patina')
async function app(pfad) {
  const p = await t.open(pfad)
  await p.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true }); await p.goto(t.url + pfad, { waitUntil: 'load' })
  const c = await p.createCDPSession(), finger = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  p.wisch = async (x, y, dx, dy, schritte = 15) => { await finger('touchStart', x, y); for (let i = 1; i <= schritte; i++) { await finger('touchMove', x + (dx * i) / schritte, y + (dy * i) / schritte); await pause(16) } await finger('touchEnd') }
  return p
}
const sichtbar = (p) => p.$$eval('#wand .kachel:not([hidden])', (l) => l.length)
const oben = (p, s) => p.$eval(s, (e) => Math.round(e.getBoundingClientRect().top))
/** Wartet, bis sich ein Element nicht mehr bewegt */
const still = async (p, s) => { for (let alt = NaN, n = 0; n < 4; ) { const y = await oben(p, s); n = y === alt ? n + 1 : 0; alt = y; await pause(80) } }
const zu = (p, s) => p.waitForFunction((x) => !document.querySelector(x).open, { timeout: 3000 }, s)

test('Bibliothek: suchen, Familie wählen, in der Filterkarte Ton und Glanz setzen', async () => {
  const p = await app('')
  assert.ok(await oben(p, '#wand') < 240, 'die ersten Kugeln stehen weit oben')
  await p.tap('#suche'); await p.keyboard.type('gold'); const treffer = await sichtbar(p); assert.ok(treffer > 0 && treffer < ANZAHL)
  await p.keyboard.press('Enter'); assert.equal(await wert(p, () => document.activeElement.id === 'suche'), false, 'Eingabe schließt die Tastatur')
  await wert(p, () => { const s = document.querySelector('#suche'); s.value = ''; s.dispatchEvent(new Event('input')) }); assert.equal(await sichtbar(p), ANZAHL)
  await p.tap('.familien [data-familie="metall"]'); assert.equal(await sichtbar(p), anzahlIn('metall')); await p.tap('.familien [data-familie=""]')
  await p.tap('#filtern'); await still(p, '#filterkarte'); assert.deepEqual(await layoutProblems(p), [])
  await p.tap('#filterkarte [data-ton="rot"]'); await p.tap('[data-grad]:nth-child(3)')
  const n = await sichtbar(p); assert.ok(n > 0 && n < ANZAHL); assert.ok((await text(p, '#fertig')).startsWith(String(n))); assert.equal(await text(p, '#filterzahl'), '2')
  await p.tap('#fertig'); await zu(p, '#filterkarte'); assert.equal(await sichtbar(p), n)
  await p.tap('#filtern'); await still(p, '#filterkarte'); await p.tap('#fleeren'); assert.equal(await sichtbar(p), ANZAHL)
  const y = await oben(p, '#filterkarte'); await p.wisch(195, y + 12, 0, 40, 25); await still(p, '#filterkarte'); assert.equal(await oben(p, '#filterkarte'), y, 'kurz gezogen federt zurück')
  await p.wisch(195, y + 12, 0, 220); await zu(p, '#filterkarte')
  await wert(p, () => scrollTo(0, 900)); await pause(200); assert.ok(await oben(p, '#suche') < 20, 'Suche bleibt beim Scrollen stehen')
  await t.clean(p)
})

test('Material: Karte liegt unten, lässt sich tippen und ziehen, rastet ein', async () => {
  const p = await app('material/kintsugi/'); await live(p, '#schau patina-flaeche')
  const unten = await oben(p, '#tafel'); assert.ok(unten > 500, `3D-Bild ist hoch, Karte beginnt bei ${unten}`)
  assert.ok(await oben(p, '.farben') < 640, 'Farben sind ohne Ziehen zu sehen')
  const bild = () => p.$eval('#schau canvas', (e) => { const r = e.getBoundingClientRect(); return [r.top, r.width, r.height] }), ruhig = await bild()
  await p.tap('#griff'); await still(p, '#tafel'); assert.deepEqual(await bild(), ruhig, 'das 3D-Bild bleibt stehen, wenn die Karte hochkommt'); const halb = await oben(p, '#tafel'); assert.ok(halb >= 230 && halb <= 316, `halbe Höhe: ${halb}`); assert.ok(await p.$eval('#merken', (e) => e.getBoundingClientRect().bottom < document.querySelector('.kopf nav').getBoundingClientRect().top - 8), 'Zufall und Speichern stehen über der Leiste'); assert.equal(await p.$eval('#griff', (e) => e.ariaExpanded), 'true')
  await p.tap('#griff'); await still(p, '#tafel'); assert.equal(await oben(p, '#tafel'), unten)
  await p.wisch(195, unten + 14, 0, -110); await still(p, '#tafel'); assert.equal(await oben(p, '#tafel'), halb, 'hochziehen rastet auf halber Höhe ein')
  await p.wisch(195, halb + 14, 0, 110); await still(p, '#tafel'); assert.equal(await oben(p, '#tafel'), unten, 'herunterziehen rastet unten ein')
  await t.clean(p)
})

test('Material einstellen, speichern, in der Sammlung finden, löschen und zurückholen', async () => {
  const p = await app('material/kintsugi/')
  await p.tap('.farben [data-farbe]:nth-child(3)'); await p.tap('#griff'); await still(p, '#tafel')
  const r = await p.$eval('[data-regler=struktur]', (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] })
  await p.wisch(r[0], r[1], 60, 0); assert.ok(parseInt(await text(p, '#w-struktur')) > 60, 'Regler folgt dem Finger')
  await still(p, '#tafel'); const mitte = (s) => p.$eval(s, (e) => { const b = e.getBoundingClientRect(); return Math.round(b.top + b.height / 2) }); assert.equal(await mitte('#merken'), await mitte('#zufall'), 'Speichern steht neben Zufall'); assert.equal(await p.$eval('#speichern', (e) => e.offsetHeight), 0)
  await p.tap('#merken'); await still(p, '#benennen'); assert.equal(await wert(p, () => document.activeElement.id), 'bname', 'man kann sofort tippen'); assert.ok(await p.$eval('#benennen', (e) => e.getBoundingClientRect().bottom) < 400, 'die Tastatur verdeckt das Fenster nicht'); assert.deepEqual(await layoutProblems(p), [])
  await p.tap('#bzu'); await zu(p, '#benennen'); await p.tap('#merken'); await still(p, '#benennen'); await p.touchscreen.tap(195, 740); await zu(p, '#benennen'); assert.equal((await p.$$('[data-variante]')).length, 0, 'Abbrechen speichert nichts')
  await p.tap('#merken'); await still(p, '#benennen'); await p.keyboard.type('Vom Handy'); await p.tap('#bform .voll'); await zu(p, '#benennen'); assert.match(await text(p, '#meldung'), /Vom Handy/)
  assert.equal(await p.$$eval('.passend li', (l) => l.filter((e) => e.offsetHeight).length), 4, 'Passt dazu: vier Materialien'); assert.equal(await p.$eval('.passend ul', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length), 2)
  await Promise.all([p.waitForNavigation(), p.tap('.kopf nav a:nth-child(3)')])
  const namen = () => p.$$eval('#liste .name', (l) => l.map((e) => e.textContent)); assert.ok((await namen()).includes('Vom Handy'))
  await p.$eval('button[aria-label="Vom Handy löschen"]', (e) => e.scrollIntoView({ block: 'center' })); await pause(300) // hinter der Leiste hervor
  await p.tap('button[aria-label="Vom Handy löschen"]'); assert.ok(!(await namen()).includes('Vom Handy')); await p.tap('#meldung button'); assert.ok((await namen()).includes('Vom Handy'))
  await t.clean(p)
})

test('Vergleich: Material in der Karte wählen, tauschen, Trennlinie ziehen', async () => {
  const p = await app('vergleich/'); await live(p, '#flaeche')
  assert.ok(await p.$$eval('.seite b', (l) => l.every((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight + 1)), 'Namen sind nicht abgeschnitten')
  await p.tap('.seite[data-seite=b]'); await still(p, '#waehler'); assert.deepEqual(await layoutProblems(p), [])
  assert.equal(await p.$eval('#wliste', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length), 3)
  await p.tap('#wsuche'); await p.keyboard.type('malachit'); await p.tap('[data-nimm=malachit]'); await zu(p, '#waehler'); assert.equal(await text(p, '.seite[data-seite=b] b'), 'Malachit')
  await p.tap('#tausch'); assert.equal(await text(p, '.seite[data-seite=a] b'), 'Malachit')
  const r = await p.$eval('#trenner', (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] })
  await p.wisch(r[0], r[1], 80, 0); assert.ok(Number(await p.$eval('#trenner', (e) => e.ariaValueNow)) > 62)
  await t.clean(p)
})
