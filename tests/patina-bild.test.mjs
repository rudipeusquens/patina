import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setup } from './lib.mjs'
import { live, wert } from './patina-hilfe.mjs'

const t = setup('patina')
const F = '#schau patina-flaeche'

test('Das erste 3D-Bild liegt genau auf dem Standbild, auch im breiten Fenster und mit dem Zeiger am Rand', async () => {
  const p = await t.open('')
  // Erstes Live-Bild festhalten, bevor das Licht losläuft
  await p.evaluateOnNewDocument(() => addEventListener('live', (e) => { const c = e.target.querySelector('canvas'), k = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }); k.getContext('2d').drawImage(c, 0, 0); window.erstes ??= k }, true))
  for (const [w, h] of [[1280, 800], [2560, 1200]]) {
    await p.setViewport({ width: w, height: h }); await p.goto(`${t.url}material/terrazzo/`, { waitUntil: 'domcontentloaded' }); await p.mouse.move(60, 500); await p.mouse.move(70, 500); await live(p, F)
    const d = await wert(p, async (s) => {
      const i = document.querySelector(`${s} img`), c = window.erstes, W = c.width, H = c.height; await i.decode()
      const mal = (dx) => { const k = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = k.getContext('2d'), f = Math.max(W / i.naturalWidth, H / i.naturalHeight), b = i.naturalWidth * f, g = i.naturalHeight * f; x.drawImage(i, (W - b) / 2 + dx, (H - g) / 2, b, g); return x.getImageData(W / 2 - 200, H * 0.3, 400, H * 0.4).data }
      const a = c.getContext('2d').getImageData(W / 2 - 200, H * 0.3, 400, H * 0.4).data, ab = (b) => { let n = 0; for (let k = 0; k < a.length; k += 4) n += Math.abs(a[k + 1] - b[k + 1]); return n / (a.length / 4) }
      return { genau: ab(mal(0)), links: ab(mal(-5)), rechts: ab(mal(5)) }
    }, F)
    assert.ok(d.genau < 10 && d.genau < d.links * 0.7 && d.genau < d.rechts * 0.7, `${w}: ${JSON.stringify(d)}`)
  }
  await t.clean(p)
})
