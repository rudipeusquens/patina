// Läuft im Headless-Chrome von standbilder.mjs
import { motor } from '../src/material/motor'
import { ausText } from '../src/material/rezept'
;(window as any).rendern = async (text: string, form: any, w: number, h: number, licht: [number, number], dreh: [number, number]) => {
  const m = motor(), rezept = ausText(text)!
  const bis = Date.now() + 60000
  while (!m.bereit(rezept, form) && Date.now() < bis) await new Promise((ok) => setTimeout(ok, 20))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  m.zeichne({ rezept, form, licht, dreh, w, h })
  c.getContext('2d')!.drawImage(m.canvas, 0, 0, w, h, 0, 0, w, h)
  return c.toDataURL('image/png')
}
