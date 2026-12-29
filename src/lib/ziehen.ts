// Ziehen dreht Kugel und Vase (nach einer Umdrehung ist wieder vorn) und verschiebt die Welle endlos in jede Richtung, beides mit Schwung.
// Mit der Maus folgt das Licht dem Zeiger, beim Wischen steht es fest: Ein Finger soll nur eine Sache tun.
import type { Form } from '../material/daten'
import { ruhigeBewegung } from './flaeche'

/** Drehung je Bildhöhe, so gewählt, dass die Oberfläche unter dem Zeiger bleibt */
const TEMPO: Partial<Record<Form, number>> = { vase: 3.95, koerper: 2.9, welle: 3.5 }
const KREIS = Math.PI * 2

export function ziehen(el: HTMLElement, o: { form(): Form; dreh(): [number, number]; setze(d: [number, number]): void; licht(x: number, y: number): void; benutzt?(): void }) {
  let start: { x: number; y: number; d: [number, number] } | null = null, tempo = [0, 0], zeit = 0, letztes = 0, bild = 0
  const halt = () => { cancelAnimationFrame(bild); bild = 0 }
  const frei = () => o.form() === 'welle'
  const bewege = (x: number, y: number) => { const d = o.dreh(); o.setze(frei() ? [d[0] + x, d[1] + y] : [(d[0] + x) % KREIS, 0]) }
  function auslauf(jetzt: number) {
    const dt = Math.min(50, jetzt - (letztes || jetzt - 16)); letztes = jetzt
    const k = Math.exp(-dt / 420); tempo = [tempo[0] * k, tempo[1] * k]
    if (Math.hypot(tempo[0], tempo[1]) < 0.00006) return halt()
    bewege(tempo[0] * dt, tempo[1] * dt)
    bild = requestAnimationFrame(auslauf)
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.button || (e.target as HTMLElement).closest('button, a, [role=slider]')) return
    halt(); tempo = [0, 0]; start = { x: e.clientX, y: e.clientY, d: o.dreh() }; zeit = performance.now(); el.setPointerCapture(e.pointerId); el.classList.add('zieht')
  })
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect()
    if (!start) { if (e.pointerType !== 'touch' && !ruhigeBewegung.matches) o.licht(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); return }
    const jetzt = performance.now(), t = TEMPO[o.form()]!, neu = [start.d[0] + ((e.clientX - start.x) / r.height) * t, start.d[1] + ((e.clientY - start.y) / r.height) * t], alt = o.dreh()
    const weg = [neu[0] - alt[0], neu[1] - alt[1]]; if (!frei()) weg[0] -= KREIS * Math.round(weg[0] / KREIS)
    tempo = tempo.map((v, i) => v * 0.6 + (weg[i] / Math.max(8, jetzt - zeit)) * 0.4)
    o.setze(frei() ? [neu[0], neu[1]] : [neu[0] % KREIS, 0])
    zeit = jetzt; o.benutzt?.()
  })
  const los = () => {
    if (!start) return
    start = null; el.classList.remove('zieht'); letztes = 0
    if (!ruhigeBewegung.matches && performance.now() - zeit < 60) bild = requestAnimationFrame(auslauf)
  }
  el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los)
  return { halt, bewege: (x: number, y = 0) => { halt(); bewege(x, y) } }
}
