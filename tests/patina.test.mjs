import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, layoutProblems, pause } from './lib.mjs'
import { klick, text, wert } from './patina-hilfe.mjs'

const t = setup('patina')
const SEITEN = ['', 'material/champagner/', 'material/terrazzo/', 'vergleich/', 'sammlung/']

test('Layout stimmt auf jeder Seite bei 1024, 1280, 1440 und 1920', async () => {
  const p = await t.open('', { reduced: true })
  for (const pfad of SEITEN) {
    await p.goto(`${t.url}${pfad}?ohnewebgl=1`, { waitUntil: 'load' })
    for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900], [1920, 1080]]) { await p.setViewport({ width: w, height: h }); assert.deepEqual(await layoutProblems(p), [], `${pfad} bei ${w}`) }
  }
  await t.clean(p)
})

test('Bibliothek: nur fertige Kugelbilder, WebGL erst beim Überfahren und unsichtbar; die ersten Kugeln stehen im ersten Bildschirm', async () => {
  const p = await t.open('', { reduced: true })
  await p.evaluateOnNewDocument(() => { const g = HTMLCanvasElement.prototype.getContext; window.webgl = 0; HTMLCanvasElement.prototype.getContext = function (a, ...b) { if (/webgl/.test(a)) window.webgl++; return g.call(this, a, ...b) } })
  await p.goto(t.url); await pause(300); assert.equal(await wert(p, () => window.webgl), 0); await p.hover('[data-id="samt"] a'); await p.waitForFunction(() => window.webgl > 0 && performance.getEntriesByType('resource').some((r) => r.name.includes('samt-vase.webp'))); assert.equal(await p.$('canvas, patina-flaeche'), null)
  assert.ok(await p.$$eval('.kachel img', (l) => l.length === 46 && l.every((i) => /-kugel\.webp\?v=[0-9a-f]{8}$/.test(i.src))))
  const glas = () => wert(p, () => [getComputedStyle(document.querySelector('.kopf')), getComputedStyle(document.querySelector('.filter'), '::before')].map((s) => /blur/.test(s.backdropFilter)))
  await wert(p, () => scrollTo(0, 0)); await p.waitForSelector('.filter:not(.klebt)'); assert.deepEqual(await glas(), [true, false]); await wert(p, () => scrollTo(0, 700)); await p.waitForSelector('.filter.klebt'); assert.deepEqual(await glas(), [false, true], 'eine gemeinsame Fläche'); await wert(p, () => scrollTo(0, 0)); await p.waitForSelector('.filter:not(.klebt)')
  for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900]]) { await p.setViewport({ width: w, height: h }); assert.equal(await p.$eval('#glanz', (e) => e.offsetWidth), 172, `Glanzfilter bei ${w}`); assert.ok(await p.$eval('.kachel .name', (e) => e.getBoundingClientRect().bottom) < h, `${w}`) }
  await t.clean(p)
})

test('Bibliothek: Filter und Suche stehen in der Adresse und überleben das Neuladen', async () => {
  const p = await t.open('', { reduced: true })
  const sichtbar = () => wert(p, () => [...document.querySelectorAll('.kachel')].filter((k) => !k.hidden).map((k) => k.dataset.id))
  assert.equal((await sichtbar()).length, 46)
  await klick(p, '[data-familie="metall"][aria-pressed]'); assert.equal((await sichtbar()).length, 9)
  await klick(p, '[data-ton="schillernd"][aria-pressed]'); assert.deepEqual(await sichtbar(), ['anlasstitan'])
  await p.reload(); assert.deepEqual(await sichtbar(), ['anlasstitan']); assert.equal(await text(p, '#anzahl'), '1 Material')
  await klick(p, '#leeren'); await p.type('#suche', 'waschtisch'); assert.ok((await sichtbar()).includes('terrazzo'))
  await p.select('#glanz', 'matt'); assert.equal((await sichtbar()).length, 0)
  assert.ok(await p.$eval('#leer', (e) => !e.hidden)); await klick(p, '#leeren2'); assert.equal((await sichtbar()).length, 46)
  await t.clean(p)
})

test('Vom Material zurück in die gefilterte Bibliothek', async () => {
  const p = await t.open('?familie=textil&ohnewebgl=1', { reduced: true })
  await Promise.all([p.waitForNavigation(), klick(p, '[data-id="jacquard"] a')]); await Promise.all([p.waitForNavigation(), p.click('#zurueck')])
  assert.match(p.url(), /familie=textil/); assert.equal(await text(p, '#anzahl'), '7 Materialien'); await t.clean(p)
})

test('Ohne WebGL: Standbilder und Bedienung bleiben', async () => {
  const p = await t.open('material/seladon/?ohnewebgl=1', { reduced: true })
  assert.equal(await p.$eval('#ersatz', (e) => e.hidden), false); assert.equal(await p.$('#schau canvas:not([hidden])'), null)
  assert.ok(await p.$eval('#schau img', (e) => e.naturalWidth > 0 && e.src.includes('-vase.webp'))); await p.click('#speichern button'); assert.equal(await text(p, '[data-zahl]'), '5')
  assert.equal(await p.$eval('.leisten', (e) => e.hidden), true, 'wirkungslose Schalter sind weg')
  await p.goto(`${t.url}vergleich/?a=samt&b=leinen&ohnewebgl=1`); assert.equal(await p.$eval('#bild', (e) => e.hidden), true); assert.ok(await p.$eval('[data-bild="b"]', (e) => e.src.includes('leinen-vase.webp')))
  await p.goto(`${t.url}sammlung/?ohnewebgl=1`); await p.waitForFunction(() => [...document.querySelectorAll('.kachel img')].filter((i) => i.naturalWidth > 0).length === 5)
  await t.clean(p)
})

test('Kein Hinweis auf eine Demo, nicht für Suchmaschinen, einbettbar', async () => {
  const p = await t.open('', { reduced: true })
  for (const pfad of SEITEN) {
    await p.goto(t.url + pfad)
    assert.match(await p.$eval('meta[name=robots]', (e) => e.content), /noindex/, pfad)
    assert.doesNotMatch(await p.evaluate(() => document.title + document.body.innerText + document.querySelector('meta[name=description]').content), /\bdemos?\b|erfunden|Korb|bestell/i, pfad)
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => !a.href.startsWith(new URL(document.querySelector('a.marke').href).href)).length), 0, 'kein Link aus der App hinaus')
  }
  await t.clean(p)
})

test('Übersicht lädt schnell: Vorschau steckt im HTML, alle Kugeln laden ohne Scrollen, beim zweiten Besuch kommt keine mehr über die Leitung', async () => {
  const p = await t.open('', { reduced: true }), html = await (await fetch(t.url)).text(); assert.equal(html.match(/background-image:url\(data:image\/webp/g).length, 46); assert.ok(html.length < 110_000, `${html.length}`)
  const kugeln = () => wert(p, () => performance.getEntriesByType('resource').filter((r) => r.name.includes('-kugel.webp')).map((r) => r.transferSize))
  await p.waitForFunction(() => [...document.querySelectorAll('.kachel img')].every((i) => i.complete && i.naturalWidth && !i.style.backgroundImage)); const erst = await kugeln(); assert.equal(erst.length, 46); assert.ok(erst.reduce((a, b) => a + b) < 950_000, `${erst.reduce((a, b) => a + b)}`)
  await p.goto(`${t.url}sammlung/`); await p.goto(t.url); await p.waitForFunction(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('-kugel.webp')).length === 46); assert.ok((await kugeln()).every((n) => n === 0))
  await t.clean(p)
})
