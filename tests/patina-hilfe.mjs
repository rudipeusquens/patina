// Gemeinsame Helfer der Patina-Tests
import { MATERIALIEN } from '../src/material/daten.ts'
export const ANZAHL = MATERIALIEN.length, anzahlIn = (familie) => MATERIALIEN.filter((m) => m.familie === familie).length
export const text = (p, s) => p.$eval(s, (e) => e.textContent.trim())
export const wert = (p, f, ...a) => p.evaluate(f, ...a)
export const live = (p, s) => p.waitForFunction((x) => document.querySelector(x)?.dataset.zustand === 'live', { timeout: 40000 }, s)
/** Mittlere Farbe eines Canvas-Ausschnitts (0..1) */
export const farbe = (p, s, x = 0.5, y = 0.5) => wert(p, (s, x, y) => { const c = document.querySelector(s), d = c.getContext('2d').getImageData(c.width * x - 10, c.height * y - 10, 20, 20).data; const m = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) m[i % 4] += d[i] / (d.length / 4); return m }, s, x, y)
export const abstand = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
export const adresse = (p, f) => p.waitForFunction(f, { timeout: 5000 })
export const klick = (p, s) => p.$eval(s, (e) => e.click())
