// <patina-flaeche rezept="seladon" form="vase"> – zeigt sofort das Standbild und zeichnet erst live, wenn nötig.
import { motor } from '../material/motor'
import { alsText, ausText, istStandard, type Rezept } from '../material/rezept'
import { RUHE } from '../material/licht'
import type { Form } from '../material/daten'

export const ruhigeBewegung = matchMedia('(prefers-reduced-motion: reduce)')
export const ruheVon = (f: Form): [number, number] => [...(f === 'kugel' ? RUHE.kugel : RUHE.raum)] as [number, number]
import { standbild } from './flaeche-bild'
export { standbild }

export interface Zeichenbar { sichtbar: boolean; /** true = noch nicht fertig, nächstes Bild wieder */ zeichne(q: number, jetzt: number): boolean }
/** Ein gemeinsamer Takt für alle Flächen: zeichnet nur Angemeldete und passt die Auflösung an die Geschwindigkeit an. */
class Takt {
  offen = new Set<Zeichenbar>(); q = 1; private laeuft = false; private letztes = 0; private mittel = 16
  an(z: Zeichenbar) { this.offen.add(z); if (!this.laeuft) { this.laeuft = true; this.letztes = 0; requestAnimationFrame(this.bild) } }
  private bild = (jetzt: number) => {
    const m = motor()
    if (this.letztes && !m.weich) {
      this.mittel += (Math.min(120, jetzt - this.letztes) - this.mittel) * 0.12
      if (this.mittel > 30) { this.q = Math.max(0.45, this.q * 0.93) } else if (this.mittel < 19) this.q = Math.min(1, this.q * 1.01)
    }
    this.letztes = jetzt
    const start = performance.now()
    for (const z of [...this.offen]) {
      if (m.weich && performance.now() - start > 24) break
      this.offen.delete(z)
      if (z.sichtbar && z.zeichne(this.q, jetzt)) this.offen.add(z)
    }
    if (this.offen.size) requestAnimationFrame(this.bild)
    else this.laeuft = false
  }
}
export const takt = new Takt()

/** Zielgröße in Gerätepixeln und die Größe, in der gerendert wird */
export function aufloesung(w: number, h: number, q: number, bewegt: boolean) {
  const m = motor(), dpr = Math.min(devicePixelRatio || 1, 2), W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr))
  const grenze = m.weich ? (bewegt ? 70_000 : 420_000) : 3_200_000
  let f = bewegt ? q : W * H < 400_000 && !m.weich ? 1.5 : 1
  f = Math.min(f, Math.sqrt(grenze / (W * H)))
  return { W, H, rw: Math.max(1, Math.round(W * f)), rh: Math.max(1, Math.round(H * f)) }
}
export function kopiere(c: HTMLCanvasElement, W: number, H: number, rw: number, rh: number, frei: boolean) {
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
  const x = c.getContext('2d')!
  x.imageSmoothingQuality = 'high'
  if (frei) x.clearRect(0, 0, W, H)
  x.drawImage(motor().canvas, 0, 0, rw, rh, 0, 0, W, H)
}

const sicht = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((e) => { for (const x of e) { const f = x.target as PatinaFlaeche; f.sichtbar = x.isIntersecting; if (f.sichtbar && f.wartet) takt.an(f) } }, { rootMargin: '80px' })
const masse = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((e) => { for (const x of e) (x.target as PatinaFlaeche).groesseGeaendert() })

export class PatinaFlaeche extends HTMLElement implements Zeichenbar {
  static observedAttributes = ['rezept', 'form']
  sichtbar = false; wartet = false
  licht: [number, number] = [0, 0]; ziel: [number, number] = [0, 0]; dreh: [number, number] = [0, 0]
  private c?: HTMLCanvasElement; private zuletzt = 0; private beruehrt = false; private abbau?: () => unknown
  get rezept(): Rezept { return ausText(this.getAttribute('rezept')) ?? { id: 'seladon' } }
  set rezept(r: Rezept) { this.setAttribute('rezept', alsText(r)) }
  get form() { return (this.getAttribute('form') ?? 'vase') as Form }
  set form(f: Form) { this.setAttribute('form', f) }

  connectedCallback() {
    this.licht = ruheVon(this.form); this.ziel = [...this.licht]
    sicht?.observe(this); masse?.observe(this)
    this.abbau = motor().beiWechsel(() => this.anstossen())
    // Übersetzung sofort beginnen, nicht erst mit dem ersten Bild (nach dem Seitenskript, das noch die Form setzt)
    queueMicrotask(() => { if (this.noetig()) motor().bereit(this.rezept, this.form) })
    this.anstossen()
  }
  disconnectedCallback() { sicht?.unobserve(this); masse?.unobserve(this); this.abbau?.(); this.abbau = undefined; takt.offen.delete(this) }
  attributeChangedCallback(name: string, alt: string | null, neu: string | null) {
    if (!this.isConnected || alt === neu) return
    const img = this.querySelector('img')
    const url = standbild(this.rezept.id, this.form)
    if (img && img.getAttribute('src') !== url) img.src = url
    if (name === 'form' && !this.beruehrt) { this.licht = ruheVon(this.form); this.ziel = [...this.licht] }
    this.anstossen()
  }
  groesseGeaendert() { if (this.c && !this.c.hidden) this.anstossen() }

  lichtAuf(x: number, y: number) { this.ziel = [Math.max(-1.3, Math.min(1.3, x)), Math.max(-1.3, Math.min(1.3, y))]; this.beruehrt = true; this.zuletzt = performance.now(); this.anstossen() }
  lichtZurueck() { this.ziel = ruheVon(this.form); this.beruehrt = false; this.zuletzt = performance.now(); this.anstossen() }
  drehen(x: number, y: number) { this.dreh = [x, y]; this.zuletzt = performance.now(); this.anstossen() }

  /** Braucht diese Fläche überhaupt ein lebendiges Bild oder reicht das Standbild? */
  private noetig() {
    const r = ruheVon(this.form)
    return this.hasAttribute('immer') || this.beruehrt || !istStandard(this.rezept) || Math.hypot(this.licht[0] - r[0], this.licht[1] - r[1]) > 0.004
  }
  anstossen() { this.wartet = true; if (this.sichtbar) takt.an(this) }
  zeichne(q: number, jetzt: number): boolean {
    const m = motor()
    const stehen = () => { if (this.c) this.c.hidden = true; this.dataset.zustand = 'standbild'; this.wartet = false; return false }
    if (!m.da) return stehen()
    // Das Licht wandert erst los, wenn es zu sehen ist: Das erste Live-Bild gleicht so dem Standbild
    if (this.noetig() && !m.bereit(this.rezept, this.form)) return m.unmoeglich(this.rezept, this.form) ? stehen() : true
    const dx = this.ziel[0] - this.licht[0], dy = this.ziel[1] - this.licht[1], rest = Math.hypot(dx, dy)
    const erstes = this.dataset.zustand !== 'live'
    const k = erstes ? 0 : ruhigeBewegung.matches || rest < 0.006 ? 1 : m.weich ? 0.6 : 0.2
    this.licht = [this.licht[0] + dx * k, this.licht[1] + dy * k]
    if (!this.noetig()) return stehen()
    const w = this.clientWidth, h = this.clientHeight
    if (!w || !h) { this.wartet = false; return false }
    const bewegt = rest >= 0.006 || jetzt - this.zuletzt < 180
    const { W, H, rw, rh } = aufloesung(w, h, q, bewegt && !erstes)
    if (!m.zeichne({ rezept: this.rezept, form: this.form, licht: this.licht, dreh: this.dreh, w: rw, h: rh })) return true
    if (!this.c) { this.c = document.createElement('canvas'); this.c.setAttribute('aria-hidden', 'true'); this.append(this.c) }
    kopiere(this.c, W, H, rw, rh, this.form === 'kugel')
    this.c.hidden = false
    this.classList.toggle('frei', this.form === 'kugel')
    if (this.dataset.zustand !== 'live') { this.dataset.zustand = 'live'; this.dispatchEvent(new Event('live')) }
    this.wartet = bewegt
    return bewegt
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('patina-flaeche')) customElements.define('patina-flaeche', PatinaFlaeche)

/** Für Inhalte, die erst im Browser entstehen */
export function flaeche(rezept: string, form: Form, opt: { alt?: string } = {}) {
  const e = document.createElement('patina-flaeche') as PatinaFlaeche, r = ausText(rezept)!
  const img = Object.assign(document.createElement('img'), { src: standbild(r.id, form), alt: opt.alt ?? '', draggable: false })
  e.append(img); e.setAttribute('rezept', rezept); e.setAttribute('form', form)
  return e
}
