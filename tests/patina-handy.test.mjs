import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, launch, layoutProblems, pause } from './lib.mjs'
import { serve } from '../tools/serve.mjs'
import { ANZAHL, live, wert } from './patina-hilfe.mjs'

const t = setup('patina')
const SEITEN = ['', 'material/champagner/', 'vergleich/', 'sammlung/']
const handy = (p, width = 390, height = 780) => p.setViewport({ width, height, isMobile: true, hasTouch: true })

test('Layout stimmt auf jeder Seite vom kleinen Handy bis zum Tablet, auch quer', async () => {
  const p = await t.open('', { reduced: true })
  for (const [b, h] of [[360, 640], [390, 780], [768, 1024], [844, 390]]) {
    await handy(p, b, h)
    for (const pfad of SEITEN) {
      await p.goto(`${t.url}${pfad}?ohnewebgl=1`, { waitUntil: 'load' })
      assert.deepEqual(await layoutProblems(p), [], `${pfad || 'bibliothek'} bei ${b} × ${h}`)
      const leiste = await p.$eval('.kopf nav', (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.bottom), Math.round(r.width)] })
      assert.deepEqual(leiste, [h, b], `${pfad || 'bibliothek'}: Leiste sitzt unten über die ganze Breite`)
    }
  }
  await t.clean(p)
})

test('Wischen: quer dreht die Vase, hoch scrollt die Seite', async () => {
  const p = await t.open('material/kintsugi/')
  await handy(p); await p.goto(`${t.url}material/kintsugi/`, { waitUntil: 'load' }); await live(p, '#schau patina-flaeche')
  const c = await p.createCDPSession(), finger = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const wisch = async (dx, dy) => { await finger('touchStart', 250, 250); for (let i = 1; i <= 15; i++) { await finger('touchMove', 250 + (dx * i) / 15, 250 + (dy * i) / 15); await pause(16) } await finger('touchEnd'); await pause(300) }
  const dreh = () => wert(p, () => document.querySelector('#schau patina-flaeche').dreh[0])
  const licht = () => wert(p, () => [...document.querySelector('#schau patina-flaeche').licht]), hell = await licht()
  const vorher = await dreh(); await wisch(-140, 0)
  assert.deepEqual(await licht(), hell, 'das Licht steht beim Wischen fest')
  assert.ok(Math.abs((await dreh()) - vorher) > 0.5, 'Querwischen dreht die Vase'); assert.equal(await wert(p, () => scrollY), 0)
  await p.addScriptTag({ content: "Promise.reject(new DOMException('Transition was aborted because of invalid state', 'InvalidStateError'))" }) // ausgelassene Überblendung ist kein Fehler
  await wisch(0, -160)
  assert.ok(await wert(p, () => scrollY > 80), 'Hochwischen scrollt')
  await t.clean(p)
})

test('Manifest ist vollständig und die App läuft ohne Verbindung', async () => {
  const s = await serve(), b = await launch()
  try {
    const p = await b.newPage(); await handy(p); await p.goto(`${s.url}/`, { waitUntil: 'load' })
    const m = await wert(p, async () => { const l = document.querySelector('link[rel=manifest]').href, d = await (await fetch(l)).json(); return { d, da: await Promise.all(d.icons.map(async (i) => (await fetch(new URL(i.src, l))).ok)) } })
    assert.equal(m.d.display, 'standalone'); assert.ok(m.d.icons.some((i) => i.purpose === 'maskable')); assert.ok(m.da.every(Boolean), 'alle Symbole vorhanden')
    await wert(p, () => navigator.serviceWorker.ready)
    await p.waitForFunction(async (soll) => { for (const n of await caches.keys()) if (n.includes('bilder') && (await (await caches.open(n)).keys()).length >= soll) return true; return false }, { timeout: 20000, polling: 200 }, ANZAHL)
    s.server.close(); s.server.closeAllConnections()
    for (const pfad of ['/', '/material/samt/', '/vergleich/', '/sammlung/?x=1']) {
      await p.goto(s.url + pfad, { waitUntil: 'load' })
      assert.equal(await wert(p, () => document.querySelectorAll('.kopf nav a').length), 3, `${pfad} öffnet offline`)
    }
    await p.goto(`${s.url}/`, { waitUntil: 'load' })
    assert.equal(await wert(p, () => [...document.querySelectorAll('img.kugel')].filter((i) => i.complete && i.naturalWidth).length), ANZAHL, 'alle Kugeln sind offline da')
  } finally { await b.close(); s.server.close(); s.server.closeAllConnections() }
})
