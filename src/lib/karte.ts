// Karten, die auf dem Handy von unten kommen: am Kopf nach unten ziehen schließt sie, sonst federn sie zurück.
import { ruhigeBewegung } from './flaeche'

export function ziehbar(d: HTMLDialogElement, kopf: HTMLElement) {
  const klein = matchMedia('(max-width: 999px)')
  let y0 = 0, weg = 0, zeit = 0, aktiv = false
  const stelle = (v: string, sanft: boolean) => { d.style.transition = sanft && !ruhigeBewegung.matches ? 'translate .22s cubic-bezier(.2, .8, .2, 1)' : 'none'; d.style.translate = v }
  kopf.addEventListener('pointerdown', (e) => { if (!klein.matches || e.button || (e.target as Element).closest('button')) return; aktiv = true; y0 = e.clientY; weg = 0; zeit = e.timeStamp; kopf.setPointerCapture(e.pointerId) })
  kopf.addEventListener('pointermove', (e) => { if (aktiv) { weg = Math.max(0, e.clientY - y0); stelle(`0 ${weg}px`, false) } })
  const los = (e: PointerEvent) => {
    if (!aktiv) return
    aktiv = false
    // Weit gezogen oder kurz geschnippt
    if (e.type === 'pointerup' && (weg > 110 || (weg > 30 && weg / Math.max(1, e.timeStamp - zeit) > 0.5))) { stelle('0 100%', true); setTimeout(() => d.close(), ruhigeBewegung.matches ? 0 : 200) } else stelle('0 0', true)
  }
  kopf.addEventListener('pointerup', los); kopf.addEventListener('pointercancel', los)
  d.addEventListener('close', () => { d.style.transition = d.style.translate = '' })
  d.addEventListener('click', (e) => { if (e.target === d) d.close() })
}
