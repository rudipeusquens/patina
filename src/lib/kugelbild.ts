import { motor } from '../material/motor'
import { ruheVon, standbild } from './flaeche'
import { istStandard, type Rezept } from '../material/rezept'
/** Einmal gezeichnetes Bild einer eingestellten Oberfläche als Kugel. Ohne WebGL das Standbild des Materials. */
export async function kugelbild(r: Rezept, px = 440): Promise<string> {
  const m = motor(), sonst = standbild(r.id, 'kugel')
  if (istStandard(r)) return sonst
  for (let i = 0; i < 1500 && m.da && !m.bereit(r, 'kugel'); i++) { if (m.unmoeglich(r, 'kugel')) return sonst; await new Promise((ok) => setTimeout(ok, 20)) }
  if (!m.zeichne({ rezept: r, form: 'kugel', licht: ruheVon('kugel'), w: px * 2, h: px * 2 })) return sonst
  const c = Object.assign(document.createElement('canvas'), { width: px, height: px }), x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'; x.drawImage(m.canvas, 0, 0, px * 2, px * 2, 0, 0, px, px)
  return c.toDataURL('image/webp', 0.88)
}
