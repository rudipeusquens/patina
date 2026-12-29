import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup, pause } from './lib.mjs'
import { abstand, adresse, farbe, klick, live, text, wert } from './patina-hilfe.mjs'

const t = setup('patina')
const F = '#schau patina-flaeche', C = `${F} canvas`

test('Detail: beginnt mit der Vase; Regler, Farbe und Form ändern das Bild, die Adresse stellt alles wieder her', async () => {
  const p = await t.open('material/champagner/', { width: 1280, height: 800 }); await live(p, F); await pause(500)
  assert.equal(await p.$eval(F, (e) => e.getAttribute('form')), 'vase'); assert.deepEqual(await p.$$eval('button[data-form]', (l) => l.map((e) => e.textContent)), ['Vase', 'Kugel', 'Welle'])
  const a = await farbe(p, C)
  await klick(p, '[data-farbe="#5b5e66"]'); await pause(700)
  assert.ok(abstand(a, await farbe(p, C)) > 25, 'Farbe wirkt'); assert.equal(await text(p, '#farbname'), 'Graphit')
  await p.focus('[data-regler="glanz"]'); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight')
  assert.equal(await text(p, '#w-glanz'), '63 %')
  await p.$eval('#eigene', (e) => { e.value = '#2060a0'; e.dispatchEvent(new Event('input', { bubbles: true })) })
  await klick(p, 'button[data-form="koerper"]'); await adresse(p, () => ['farbe=2060a0', 'glanz=63', 'form=koerper'].every((x) => location.search.includes(x)))
  await p.reload(); assert.equal(await text(p, '#w-glanz'), '63 %'); assert.equal(await p.$eval('#eigene', (e) => e.value), '#2060a0'); assert.equal(await p.$eval(F, (e) => e.getAttribute('form')), 'koerper')
  await klick(p, '#zuruecksetzen'); await adresse(p, () => !location.search.includes('farbe')); assert.equal(await text(p, '#w-glanz'), '58 %')
  await klick(p, '#zufall'); await adresse(p, () => /farbe=[0-9a-f]{6}/.test(location.search)); assert.notEqual(await text(p, '#farbname'), 'Champagner')
  await t.clean(p)
})

test('Drehen: Ziehen dreht mit, der Schwung läuft aus, Pfeiltasten drehen, die Welle lässt sich endlos verschieben', async () => {
  const p = await t.open('material/champagner/', { width: 1280, height: 800 }); await live(p, F)
  const dreh = () => wert(p, (s) => [...document.querySelector(s).dreh], F), b = await (await p.$('#schau')).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height * 0.5
  const zieh = async (dx, dy = 0) => { await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 5 }) }
  await zieh(100); const d = (await dreh())[0]; assert.ok(Math.abs(d - (100 / b.height) * 3.95) < 0.05, `${d}`); await p.mouse.up()
  await p.waitForFunction((s, d) => document.querySelector(s).dreh[0] > d + 0.01, {}, F, d)
  // Ruhig heißt: fünf gezeichnete Bilder hintereinander ohne Bewegung. Nur auf die Uhr zu sehen täuscht, wenn ein langsamer Rechner Bilder auslässt
  const ruhig = () => wert(p, (s) => new Promise((ok, nein) => { let vor = '', n = 0; const ende = performance.now() + 15000, pruefe = () => { const d = document.querySelector(s).dreh.join(); n = d === vor ? n + 1 : 0; vor = d; if (n >= 5) ok(); else if (performance.now() > ende) nein(new Error('kommt nicht zur Ruhe')); else requestAnimationFrame(pruefe) }; pruefe() }), F); await ruhig()
  const e = (await dreh())[0]; await p.focus('#schau'); await p.keyboard.press('ArrowRight'); assert.ok(Math.abs((await dreh())[0] - e - 0.2) < 1e-6)
  await p.keyboard.down('Shift'); const l = await wert(p, (s) => document.querySelector(s).ziel[0], F); await p.keyboard.press('ArrowRight'); await p.keyboard.up('Shift'); assert.ok((await wert(p, (s) => document.querySelector(s).ziel[0], F)) > l + 0.1, 'Umschalttaste bewegt das Licht')
  await klick(p, 'button[data-form="welle"]'); assert.match(await text(p, '#hinweis'), /verschiebt/); for (let i = 0; i < 3; i++) { await zieh(300, 60); await p.mouse.up() }
  await ruhig(); const w = await dreh(); assert.ok(w[0] > 3 * (300 / b.height) * 3.5 - 0.1 && w[1] > 3 * (60 / b.height) * 3.5 - 0.1, `verschiebt sich immer weiter: ${w}`)
  await t.clean(p)
})

test('Eine ganze Umdrehung führt zum selben Bild, und hinten ist keine Kante', async () => {
  const p = await t.open('', { width: 1024, height: 700, reduced: true })
  for (const id of ['seladon', 'fischgrat', 'anlasstitan']) {
    await p.goto(`${t.url}material/${id}/`); await live(p, F); await pause(400)
    // Pixel der Vasenmitte bei einem Drehwinkel
    const bild = (w) => wert(p, async (s, w) => { const f = document.querySelector(s); f.drehen(w, 0); await new Promise((ok) => { const n = () => (f.wartet ? setTimeout(n, 40) : setTimeout(ok, 40)); n() }); const c = f.querySelector('canvas'), h = c.height, b = Math.round(h * 0.3), i = c.getContext('2d').getImageData((c.width - b) / 2, h * 0.35, b, h * 0.3); return { b, d: [...i.data].filter((_, k) => k % 4 === 1) } }, F, w)
    const unterschied = (a, b) => a.d.reduce((s, v, i) => s + Math.abs(v - b.d[i]), 0) / a.d.length
    const vorn = await bild(0), rum = await bild(Math.PI * 2), halb = await bild(Math.PI)
    assert.ok(unterschied(vorn, rum) < 1.2, `${id}: ${unterschied(vorn, rum)}`); assert.ok(unterschied(vorn, halb) > 3, `${id} dreht sich`)
    // Senkrechte Kante in der Mitte der Rückseite: mittlerer Sprung zwischen Nachbarspalten im Vergleich zu den Spalten daneben
    const sprung = (x) => { let s = 0, n = 0; for (let y = 0; y < halb.d.length / halb.b; y++, n++) s += halb.d[y * halb.b + x + 1] - halb.d[y * halb.b + x]; return Math.abs(s / n) }
    const m = halb.b >> 1, mitte = Math.max(...[-2, -1, 0, 1].map((k) => sprung(m + k))), sonst = Math.max(...Array.from({ length: 40 }, (_, k) => sprung(m - 50 + k)))
    assert.ok(mitte < sonst * 1.6 + 1.5, `${id}: Sprung ${mitte.toFixed(1)} gegen ${sonst.toFixed(1)}`)
  }
  await t.clean(p)
})
