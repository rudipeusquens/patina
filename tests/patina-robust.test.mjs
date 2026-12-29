import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, pause } from './lib.mjs'
import { ANZAHL, live, text, wert } from './patina-hilfe.mjs'

const t = setup('patina')

test('Unsinnige Adressen und kaputte Daten im Speicher stören nicht', async () => {
  const p = await t.open('?familie=toString&ton=constructor&glanz=__proto__', { reduced: true })
  assert.equal(await text(p, '#anzahl'), `${ANZAHL} Materialien`)
  await p.goto(`${t.url}material/seladon/?licht=toString&form=__proto__&farbe=zzz&glanz=1e9`); await live(p, '#schau patina-flaeche'); assert.equal(await text(p, '#w-glanz'), '100 %')
  await p.goto(`${t.url}vergleich/?a=toString&b=samt~gNaN&licht=constructor&t=-9`); await live(p, '#flaeche')
  await wert(p, () => localStorage.setItem('patina:sammlung', JSON.stringify([null, { id: 'a', name: 'x', rezept: 'weg' }, { id: 'b', rezept: 'samt' }, { id: 'c', name: 'gut', rezept: 'samt~g20' }])))
  await p.goto(`${t.url}sammlung/`); assert.equal((await p.$$('.kachel')).length, 1)
  await wert(p, () => localStorage.setItem('patina:sammlung', '{"a":1}')); for (const pfad of ['', 'sammlung/', 'material/samt/']) await p.goto(t.url + pfad)
  await t.clean(p)
})

test('Verlorener WebGL-Kontext: Standbild springt ein, danach wieder live', async () => {
  const p = await t.open('', { reduced: true })
  await p.evaluateOnNewDocument(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (a, ...b) { const c = g.call(this, a, ...b); if (a === 'webgl2') window.gl = c; return c } })
  await p.goto(`${t.url}material/champagner/`); const F = '#schau patina-flaeche'; await live(p, F)
  await wert(p, () => { window.verlust = window.gl.getExtension('WEBGL_lose_context'); window.verlust.loseContext() })
  await p.waitForFunction((s) => document.querySelector(s).dataset.zustand === 'standbild', { timeout: 5000 }, F)
  await wert(p, () => window.verlust.restoreContext()); await live(p, F)
  await t.clean(p)
})

test('Im Ruhezustand wird nichts gezeichnet, auch mit Grafikkarte', async () => {
  const p = await t.open('', { width: 1280, height: 800 })
  // Software-Darstellung als Grafikkarte ausgeben, damit der volle Weg mit Lichtfahrt läuft
  await p.evaluateOnNewDocument(() => { const P = WebGL2RenderingContext.prototype, d = P.drawArrays, g = P.getParameter; window.bilder = 0; P.drawArrays = function (...a) { window.bilder++; return d.apply(this, a) }; P.getParameter = function (x) { const r = g.call(this, x); return typeof r === 'string' && /swiftshader/i.test(r) ? 'Test' : r }; const R = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { window.bilder++; return R(f) } })
  for (const [pfad, s] of [['material/champagner/', '#schau patina-flaeche'], ['vergleich/', '#flaeche']]) {
    await p.goto(t.url + pfad); await live(p, s)
    // Auf ausgelasteten Rechnern kommen letzte Bilder verspätet: erst nach drei ruhigen Messungen zählt es
    let n = -1; for (let i = 0, still = 0; i < 20 && still < 3; i++) { await pause(1000); const m = await wert(p, () => window.bilder); still = m === n ? still + 1 : 0; n = m }
    assert.ok(n > 0); await pause(1500); assert.equal(await wert(p, () => window.bilder), n, pfad)
  }
  await t.clean(p)
})
