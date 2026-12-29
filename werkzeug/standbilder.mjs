// Rendert Materialien mit Headless-Chrome: Standbilder für die App oder Proben zum Ansehen.
//   node werkzeug/standbilder.mjs                          alle Standbilder nach public/bilder/
//   node werkzeug/standbilder.mjs --nur seladon,samt       nur einzelne Materialien
//   node werkzeug/standbilder.mjs --probe out.png --nur seladon --formen kugel,vase [--breite 700] [--licht x,y] [--dreh 3.14] [--text ~g20]
import { rolldown } from 'rolldown'
import sharp from 'sharp'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { launch } from '../tests/lib.mjs'
import { MATERIALIEN } from '../src/material/daten.ts'
import { RUHE } from '../src/material/licht.ts'

const arg = (n, s) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? s : process.argv[i + 1] }
const hier = (p) => fileURLToPath(new URL(p, import.meta.url))
const ids = arg('nur')?.split(',') ?? MATERIALIEN.map((m) => m.id)

const b = await rolldown({ input: hier('./einstieg.ts'), logLevel: 'silent' })
const { output } = await b.generate({ format: 'iife' })
const browser = await launch()
try {
  const page = await browser.newPage()
  page.on('console', (m) => m.type() === 'error' && console.error(m.text()))
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto('about:blank')
  await page.addScriptTag({ content: output[0].code })
  const bild = async (text, form, w, h, licht, dreh = [0, 0]) => Buffer.from((await page.evaluate((...a) => window.rendern(...a), text, form, w, h, licht, dreh)).split(',')[1], 'base64')
  const STANDARD = { ...RUHE }
  const probe = arg('probe')
  if (probe) {
    const formen = arg('formen', 'kugel,vase').split(','), B = Number(arg('breite', 600)), H = Number(arg('hoehe', B)), teile = []
    for (const [z, id] of ids.entries()) for (const [s, f] of formen.entries()) {
      const l = arg('licht') ? arg('licht').split(',').map(Number) : STANDARD[f] ?? STANDARD.raum
      const t0 = Date.now(), png = await bild(id + arg('text', ''), f, B * 2, H * 2, l, [Number(arg('dreh', 0)), 0])
      if (process.argv.includes('--zeit')) console.log(id, f, Date.now() - t0, 'ms')
      teile.push({ input: await sharp(png).resize(B, H).png().toBuffer(), left: s * (B + 8), top: z * (H + 8) })
    }
    // mehrere Materialien mit einer Form: im Raster statt untereinander
    const spalten = formen.length > 1 ? formen.length : Number(arg('spalten', 3))
    teile.forEach((t, i) => { t.left = (i % spalten) * (B + 8); t.top = Math.floor(i / spalten) * (H + 8) })
    await sharp({ create: { width: spalten * (B + 8) - 8, height: Math.ceil(teile.length / spalten) * (H + 8) - 8, channels: 3, background: '#e7ecef' } }).composite(teile).png().toFile(probe)
  } else {
    const ziel = hier('../public/bilder/'); mkdirSync(ziel, { recursive: true })
    const teile = hier('../node_modules/.cache/vorschau'); mkdirSync(teile, { recursive: true })
    for (const id of ids) {
      const sichern = async (form, w, h, q) => sharp(await bild(id, form, Math.round(w * (form === 'vase' ? 1.5 : 2)), Math.round(h * (form === 'vase' ? 1.5 : 2)), STANDARD[form] ?? STANDARD.raum)).resize(w, h).webp({ quality: q, alphaQuality: 90 }).toFile(`${ziel}${id}-${form}.webp`)
      if (!process.argv.includes('--nur-vase')) {
        await sichern('kugel', 420, 420, 72)
        // Winzige Vorschau, die schon im HTML steckt: Die Kugel ist sofort als Farbe zu sehen
        const klein = await sharp(`${ziel}${id}-kugel.webp`).resize(20, 20).webp({ quality: 40, alphaQuality: 60 }).toBuffer()
        writeFileSync(`${teile}/${id}`, `data:image/webp;base64,${klein.toString('base64')}`)
      }
      // Sehr breit, damit das Bild auch auf breiten Fenstern nach der Höhe skaliert wird, genau wie das Live-Bild
      if (!process.argv.includes('--nur-kugel')) await sichern('vase', 2880, 1200, 80)
      console.log(id)
    }
    // Aus Einzeldateien zusammensetzen, damit mehrere Läufe nebeneinander arbeiten können
    const datei = hier('../src/material/vorschau.json'), alt = (() => { try { return JSON.parse(readFileSync(datei, 'utf8')) } catch { return {} } })()
    for (const id of readdirSync(teile)) alt[id] = readFileSync(`${teile}/${id}`, 'utf8')
    writeFileSync(datei, `${JSON.stringify(Object.fromEntries(MATERIALIEN.filter((m) => alt[m.id]).map((m) => [m.id, alt[m.id]])), null, 1)}\n`)
  }
} finally { await browser.close() }
