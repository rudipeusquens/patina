// Jedes Material bei Licht aus allen Randlagen: Kein Bildpunkt darf ungültig werden (dort würde sonst die Wand durchscheinen).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rolldown } from 'rolldown'
import { fileURLToPath } from 'node:url'
import { launch } from './lib.mjs'
import { MATERIALIEN } from '../src/material/daten.ts'

export const lichtTest = (teil, teile) => test(`Alle Materialien halten jedes Licht aus, Teil ${teil + 1}`, { timeout: 300000 }, async () => {
  const b = await rolldown({ input: fileURLToPath(new URL('../werkzeug/einstieg.ts', import.meta.url)), logLevel: 'silent' }), { output } = await b.generate({ format: 'iife' })
  const browser = await launch()
  try {
    const p = await browser.newPage(), fehler = []; p.on('console', (m) => m.type() === 'error' && fehler.push(m.text()))
    // Ungültige Bildpunkte grell färben statt mit der Wand zu füllen. Manche Rechner verzeihen Potenzen und Wurzeln aus negativen
    // Zahlen, echte Grafikkarten nicht: Hier zählt jede als Fehler.
    await p.evaluate(() => { const g = WebGL2RenderingContext.prototype.shaderSource; WebGL2RenderingContext.prototype.shaderSource = function (s, q) {
      const streng = `float falsch=0.; float pPow(float a,float b){ if(a<0.) falsch=1.; return pow(abs(a),b); } vec3 pPow(vec3 a,vec3 b){ if(any(lessThan(a,vec3(0)))) falsch=1.; return pow(abs(a),b); }
        float pSqrt(float a){ if(a<0.) falsch=1.; return sqrt(abs(a)); } float pLog(float a){ if(a<=0.) falsch=1.; return log(abs(a)+1e-30); }\n#define pow pPow\n#define sqrt pSqrt\n#define log pLog\n`
      const n = q.replace('out vec4 aus;', `out vec4 aus;\n${streng}`).replace('any(isinf(col))) col=grund', 'any(isinf(col))||falsch>0.) col=vec3(.75,0,.75)')
      if (/void M\(/.test(q) && n.length < q.length + streng.length + 10) console.error('Prüfstelle im Shader fehlt'); g.call(this, s, n) } })
    await p.addScriptTag({ content: output[0].code })
    const schlecht = []
    for (const m of MATERIALIEN.filter((_, i) => i % teile === teil)) {
      const n = await p.evaluate(async (id) => { let n = 0; for (const l of [[-1.3, 0], [1.3, 0], [-1.3, 1.3], [1.3, -1.3], [0, -1.3]]) {
        const i = new Image(); i.src = await window.rendern(id, 'vase', 200, 200, l, [1, 0]); await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: 200, height: 200 }), x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, 200, 200).data
        for (let k = 0; k < d.length; k += 4) if (d[k] > 212 && d[k + 1] < 40 && d[k + 2] > 212) { n++; if (n < 4) window.wo = [...(window.wo ?? []), id + ' ' + l + ' @' + (k / 4) % 200 + ',' + Math.floor(k / 800)] } } return n }, m.id)
      if (n) schlecht.push(`${m.id}: ${n}`)
    }
    assert.deepEqual(schlecht, [], (await p.evaluate(() => window.wo ?? [])).join(' | ')); assert.deepEqual(fehler, [])
  } finally { await browser.close() }
})
