import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, layoutProblems, pause } from './lib.mjs'
import { MATERIALIEN } from '../src/material/daten.ts'
import { ANZAHL, anzahlIn, klick, text, wert } from './patina-hilfe.mjs'

const t = setup('patina')
const SEITEN = ['', 'material/champagner/', 'material/terrazzo/', 'vergleich/', 'sammlung/']

test('Die Bibliothek beginnt mit der festen Auswahl, jedes Material kommt genau einmal vor', async () => {
  const p = await t.open('', { reduced: true }), ids = await p.$$eval('.kachel', (l) => l.map((e) => e.dataset.id))
  assert.deepEqual(ids.slice(0, 6), ['malachit', 'seladon', 'dichroit', 'damast', 'kintsugi', 'pailletten']); assert.equal(new Set(ids).size, ANZAHL); assert.equal(ids.length, ANZAHL)
  await t.clean(p)
})

test('Filterzeile: beim Umbruch beginnt der Glanzgrad vorne, bündig mit Familien und Überschrift', async () => {
  const p = await t.open('', { reduced: true }), kante = (s) => p.$eval(s, (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)] })
  for (const width of [1000, 1024, 1239, 1240, 1779]) {
    await p.setViewport({ width, height: 800 })
    const [alle, glanz, titel, ton] = await Promise.all(['.familien button', '#glanz', '#titel', '.toene button'].map(kante))
    assert.equal(glanz[0], alle[0], `bei ${width}`); assert.equal(glanz[0], titel[0], `bei ${width}`); assert.ok(glanz[1] > alle[1] && ton[0] > glanz[0], `bei ${width}`)
  }
  // Mit aktivem Filter kommt der Knopf zum Leeren dazu, die Zeile muss trotzdem in den Rand passen
  await p.click('.familien [data-familie="holz"]')
  for (const width of [1000, 1239, 1240, 1779, 1780, 1920]) { await p.setViewport({ width, height: 800 }); assert.ok(await p.$eval('#suche', (e) => e.getBoundingClientRect().right <= innerWidth - 24), `Suche ragt über den Rand bei ${width}`) }
  await t.clean(p)
})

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
  assert.ok(await p.$$eval('.kachel img', (l, n) => l.length === n && l.every((i) => /-kugel\.webp\?v=[0-9a-f]{8}$/.test(i.src)), ANZAHL))
  const glas = () => wert(p, () => [getComputedStyle(document.querySelector('.kopf')), getComputedStyle(document.querySelector('.filter'), '::before')].map((s) => /blur/.test(s.backdropFilter)))
  await wert(p, () => scrollTo(0, 0)); await p.waitForSelector('.filter:not(.klebt)'); assert.deepEqual(await glas(), [true, false]); await wert(p, () => scrollTo(0, 700)); await p.waitForSelector('.filter.klebt'); assert.deepEqual(await glas(), [false, true], 'eine gemeinsame Fläche'); await wert(p, () => scrollTo(0, 0)); await p.waitForSelector('.filter:not(.klebt)')
  for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900]]) { await p.setViewport({ width: w, height: h }); assert.equal(await p.$eval('#glanz', (e) => e.offsetWidth), 172, `Glanzfilter bei ${w}`); assert.ok(await p.$eval('.kachel .name', (e) => e.getBoundingClientRect().bottom) < h, `${w}`) }
  await t.clean(p)
})

test('Bibliothek: Filter und Suche stehen in der Adresse und überleben das Neuladen', async () => {
  const p = await t.open('', { reduced: true })
  const sichtbar = () => wert(p, () => [...document.querySelectorAll('.kachel')].filter((k) => !k.hidden).map((k) => k.dataset.id))
  assert.equal((await sichtbar()).length, ANZAHL)
  await klick(p, '[data-familie="metall"][aria-pressed]'); assert.equal((await sichtbar()).length, anzahlIn('metall'))
  const beide = MATERIALIEN.filter((m) => m.familie === 'metall' && m.ton === 'schillernd').map((m) => m.id).sort()
  await klick(p, '[data-ton="schillernd"][aria-pressed]'); assert.deepEqual((await sichtbar()).sort(), beide)
  await p.reload(); assert.deepEqual((await sichtbar()).sort(), beide); assert.equal(await text(p, '#anzahl'), beide.length === 1 ? '1 Material' : `${beide.length} Materialien`)
  await klick(p, '#leeren'); await p.type('#suche', 'waschtisch'); assert.ok((await sichtbar()).includes('terrazzo'))
  await p.type('#suche', ' gibtsnicht'); assert.equal((await sichtbar()).length, 0)
  assert.ok(await p.$eval('#leer', (e) => !e.hidden)); await klick(p, '#leeren2'); assert.equal((await sichtbar()).length, ANZAHL)
  await t.clean(p)
})

test('Vom Material zurück in die gefilterte Bibliothek', async () => {
  const p = await t.open('?familie=textil&ohnewebgl=1', { reduced: true })
  await Promise.all([p.waitForNavigation(), klick(p, '[data-id="jacquard"] a')]); await Promise.all([p.waitForNavigation(), p.click('#zurueck')])
  assert.match(p.url(), /familie=textil/); assert.equal(await text(p, '#anzahl'), `${anzahlIn('textil')} Materialien`); await t.clean(p)
})

test('Zurück führt genau an die Stelle, an der man vorher war, auch über mehrere Materialien und aus der Sammlung', async () => {
  for (const handy of [false, true]) {
    const p = await t.open('', { reduced: true }); if (handy) { await p.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true }); await p.goto(t.url) }
    // Der Klick löst erst nach der Antwort aus, sonst verschwindet die Seite, während der Test noch auf sie wartet
    const tippe = (s) => p.$eval(s, (e) => { setTimeout(() => e.click()) })
    const geh = (f) => Promise.all([p.waitForNavigation(), f()]), y = () => wert(p, () => Math.round(scrollY)), zurueck = () => geh(() => tippe( '#zurueck'))
    for (const start of ['', '?familie=textil']) {
      await p.goto(t.url + start); await p.$eval('[data-id="samt"]', (e) => e.scrollIntoView({ block: 'center' })); const da = await y(); assert.ok(start || da > 100)
      await geh(() => tippe( '[data-id="samt"] a')); assert.match(await text(p, '#zurueck'), /Bibliothek/)
      await geh(() => tippe( '.passend a')); await zurueck(); assert.match(p.url(), /samt/); await zurueck()
      await p.waitForFunction((s) => Math.abs(scrollY - s) < 3, { timeout: 3000 }, da); assert.equal(new URL(p.url()).search, start)
    }
    await p.goto(`${t.url}sammlung/`); await geh(() => tippe( '#liste a.oeffnen')); assert.match(await text(p, '#zurueck'), /Sammlung/); await zurueck(); assert.match(p.url(), /sammlung/)
    await t.clean(p)
  }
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
    assert.doesNotMatch(await p.evaluate(() => document.title + document.body.innerText + document.querySelector('meta[name=description]').content), /\bdemos?\b|erfunden|Warenkorb|bestell/i, pfad)
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => !a.href.startsWith(new URL(document.querySelector('a.marke').href).href)).length), 0, 'kein Link aus der App hinaus')
  }
  await t.clean(p)
})

test('Übersicht lädt schnell: Vorschau steckt im HTML, alle Kugeln laden ohne Scrollen, beim zweiten Besuch kommt keine mehr über die Leitung', async () => {
  const p = await t.open('', { reduced: true }), html = await (await fetch(t.url)).text(); assert.equal(html.match(/background-image:url\(data:image\/webp/g).length, ANZAHL); assert.ok(html.length < 110_000, `${html.length}`)
  const kugeln = () => wert(p, () => performance.getEntriesByType('resource').filter((r) => r.name.includes('-kugel.webp')).map((r) => r.transferSize))
  await p.waitForFunction(() => [...document.querySelectorAll('.kachel img')].every((i) => i.complete && i.naturalWidth && !i.style.backgroundImage)); const erst = await kugeln(); assert.equal(erst.length, ANZAHL); assert.ok(erst.reduce((a, b) => a + b) < ANZAHL * 22_000, `${erst.reduce((a, b) => a + b)}`)
  await p.goto(`${t.url}sammlung/`); await p.goto(t.url); await p.waitForFunction((n) => performance.getEntriesByType('resource').filter((r) => r.name.includes('-kugel.webp')).length === n, {}, ANZAHL); assert.ok((await kugeln()).every((n) => n === 0))
  await t.clean(p)
})
