import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup } from './lib.mjs'
import { live, text, wert } from './patina-hilfe.mjs'

const t = setup('patina')

test('Einstellen, speichern, wiederfinden: Sammlung, Vergleich, Link und Bild', async () => {
  const p = await t.open('material/perlage/', { reduced: true })
  await wert(p, () => { window.geladen = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.geladen.push([this.download, this.href]); else this.dispatchEvent(new MouseEvent('click')) }; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x) => { window.kopiert = x } } }) })
  await p.click('[data-farbe="#d58b67"]'); await p.type('#vname', 'Kupferbar'); await p.keyboard.press('Enter')
  const namen = () => p.$$eval('[data-variante]', (l) => l.map((e) => e.textContent)); assert.deepEqual(await namen(), ['Kupferschuppen', 'Kupferbar']); assert.equal(await text(p, '[data-zahl]'), '5')
  await p.click('#zuruecksetzen'); assert.equal(await text(p, '#farbname'), 'Edelstahl')
  await p.click('#varianten li:last-child button'); assert.equal(await text(p, '#farbname'), 'Kupfer')
  await p.click('#link'); await p.waitForFunction(() => /farbe=d58b67/.test(window.kopiert ?? ''))
  assert.match(await p.$eval('#vergleichen', (e) => decodeURIComponent(e.href)), /a=perlage~cd58b67/)
  await live(p, '#schau patina-flaeche'); await p.click('#png'); await p.waitForFunction(() => window.geladen.length, { timeout: 20000 })
  assert.deepEqual(await wert(p, async () => { const b = await (await fetch(window.geladen[0][1])).blob(), i = await createImageBitmap(b); return [window.geladen[0][0], b.type, i.width, i.height] }), ['patina-perlage-cd58b67.png', 'image/png', 1200, 900])
  await p.goto(`${t.url}sammlung/`); await p.waitForFunction(() => { const l = [...document.querySelectorAll('.kachel img')]; return l.length === 5 && l.every((i) => i.src.startsWith('data:image/webp') && i.naturalWidth === 440) }, { timeout: 40000 })
  await p.hover('.kachel:last-child'); await p.click('.kachel:last-child button'); assert.equal((await p.$$('.kachel')).length, 4); await p.click('#meldung button'); assert.equal((await p.$$('.kachel')).length, 5)
  await Promise.all([p.waitForNavigation(), p.click('.kachel:last-child .oeffnen')]); assert.match(p.url(), /material\/perlage\/\?farbe=d58b67/); assert.equal(await text(p, '#farbname'), 'Kupfer')
  await t.clean(p)
})

test('Vergleich: zwei Materialien auf einer Vase, Trennlinie, Tausch, Materialwahl, gemeinsames Drehen', async () => {
  const p = await t.open('vergleich/?a=samt&b=terrazzo', { reduced: true, width: 1280, height: 800 }); await live(p, '#flaeche')
  assert.equal(await p.$eval('button[data-form="vase"]', (e) => e.ariaPressed), 'true')
  await p.focus('#trenner'); await p.keyboard.press('PageUp'); assert.equal(await p.$eval('#trenner', (e) => e.ariaValueNow), '60')
  const bild = () => p.$eval('#bild', (c) => c.toDataURL().length), vor = await bild(), b = await (await p.$('#flaeche')).boundingBox()
  await p.mouse.move(b.x + 900, b.y + 300); await p.mouse.down(); await p.mouse.move(b.x + 1050, b.y + 300, { steps: 3 }); await p.mouse.up(); await p.waitForFunction((v) => document.querySelector('#bild').toDataURL().length !== v, {}, vor); assert.equal(await p.$eval('#trenner', (e) => e.ariaValueNow), '60', 'Drehen lässt die Trennlinie stehen')
  await p.click('#tausch'); assert.match(p.url(), /a=terrazzo&b=samt/)
  await p.click('.seite[data-seite="b"]'); await p.type('#wsuche', 'Tiefsee'); assert.equal((await p.$$('#wliste button')).length, 1); await p.click('#wliste button'); assert.match(decodeURIComponent(p.url()), /b=seladon~c1f4e79~e70/)
  await t.clean(p)
})

test('Zweiter Tab, leere Sammlung und gesperrter Speicher', async () => {
  const p = await t.open('sammlung/?ohnewebgl=1', { reduced: true }), q = await p.browserContext().newPage()
  await q.setViewport({ width: 1280, height: 800 }); await q.goto(`${t.url}material/samt/?ohnewebgl=1`); await q.click('#speichern button'); await p.waitForFunction(() => document.querySelectorAll('.kachel').length === 5); await q.close(); await p.bringToFront()
  for (let i = 0; i < 5; i++) await p.$eval('.kachel button', (e) => e.click())
  assert.equal(await p.$eval('#leer', (e) => e.hidden), false); assert.equal(await text(p, '[data-zahl]'), ''); await p.reload(); assert.equal((await p.$$('.kachel')).length, 0, 'leer bleibt leer')
  await p.evaluateOnNewDocument(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('gesperrt') } }))
  await p.goto(`${t.url}material/samt/?ohnewebgl=1`); await p.click('#speichern button'); assert.equal((await p.$$('[data-variante]')).length, 1)
  await t.clean(p)
})
