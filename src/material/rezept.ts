// Ein Rezept = Material plus geänderte Regler. Als kurzer Text speicherbar: "seladon~c86ab98~g70~s50~m120~e30"
import { NACH_ID, type Material } from './daten'

export interface Rezept { id: string; farbe?: string; glanz?: number; struktur?: number; massstab?: number; effekt?: number }
export const GRENZEN = { glanz: [0, 100], struktur: [0, 100], massstab: [50, 200], effekt: [0, 100] } as const
export type Regler = keyof typeof GRENZEN
const KURZ = { glanz: 'g', struktur: 's', massstab: 'm', effekt: 'e' } as const

const zahl = (k: Regler, v: unknown) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(GRENZEN[k][1], Math.max(GRENZEN[k][0], n)) : undefined }
const istFarbe = (f: string) => /^[0-9a-f]{6}$/i.test(f)

/** Entfernt alles, was dem Standard des Materials entspricht oder ungültig ist. */
export function saeubern(r: Rezept): Rezept {
  const m = NACH_ID.get(r.id)
  if (!m) return { id: r.id }
  const aus: Rezept = { id: r.id }
  const f = r.farbe?.replace('#', '').toLowerCase()
  if (f && istFarbe(f) && `#${f}` !== m.farben[0].c[0]) aus.farbe = `#${f}`
  for (const k of Object.keys(KURZ) as Regler[]) {
    const v = r[k] === undefined ? undefined : zahl(k, r[k])
    if (v !== undefined && v !== m.werte[k]) aus[k] = v
  }
  return aus
}
export function alsText(r: Rezept) {
  const s = saeubern(r)
  return [s.id, s.farbe && `c${s.farbe.slice(1)}`, ...(Object.keys(KURZ) as Regler[]).map((k) => s[k] !== undefined && `${KURZ[k]}${s[k]}`)].filter(Boolean).join('~')
}
export function ausText(t: string | null | undefined): Rezept | null {
  const [id, ...rest] = (t ?? '').split('~')
  if (!NACH_ID.has(id)) return null
  const r: Rezept = { id }
  for (const p of rest) {
    if (p[0] === 'c') r.farbe = p.slice(1)
    for (const k of Object.keys(KURZ) as Regler[]) if (KURZ[k] === p[0] && p.length > 1) r[k] = Number(p.slice(1))
  }
  return saeubern(r)
}
/** Einstellungen als Adresszusatz der Detailseite */
export function alsSuche(r: Rezept) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(saeubern(r))) if (k !== 'id') p.set(k, String(v).replace('#', ''))
  return p.size ? `?${p}` : ''
}
export const materialVon = (r: Rezept) => NACH_ID.get(r.id) as Material
export const istStandard = (r: Rezept) => alsText(r) === r.id
export function farbname(r: Rezept) {
  const m = materialVon(r), f = (r.farbe ?? m.farben[0].c[0]).toLowerCase()
  return m.farben.find((x) => x.c[0] === f)?.name ?? `Eigene Farbe ${f}`
}
export const wert = (r: Rezept, k: Regler) => r[k] ?? materialVon(r).werte[k]

// ---- Farben: eigene Töne ziehen die Nebenfarben im OKLab-Raum mit ----
type V3 = [number, number, number]
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
export const hexLin = (h: string): V3 => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)) as V3
const lab = ([r, g, b]: V3): V3 => {
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b)
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
}
const ausLab = ([L, a, b]: V3): V3 => {
  const l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3
  return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2685 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s].map((v) => Math.min(1, Math.max(0, v))) as V3
}
export function farbenVon(r: Rezept): [V3, V3, V3] {
  const m = materialVon(r), f = (r.farbe ?? m.farben[0].c[0]).toLowerCase()
  const satz = m.farben.find((x) => x.c[0] === f)
  if (satz) return satz.c.map(hexLin) as [V3, V3, V3]
  const basis = m.farben[0].c.map((h) => lab(hexLin(h))), neu = lab(hexLin(f))
  const chroma = (x: V3) => Math.hypot(x[1], x[2])
  const winkel = Math.atan2(neu[2], neu[1]) - Math.atan2(basis[0][2], basis[0][1])
  const faktor = Math.min(2, (chroma(neu) + 0.01) / (chroma(basis[0]) + 0.01))
  const mit = (x: V3, stark: number): V3 => {
    const c = Math.cos(winkel), s = Math.sin(winkel)
    return ausLab([Math.min(0.98, Math.max(0.04, x[0] + (neu[0] - basis[0][0]) * stark)), (x[1] * c - x[2] * s) * faktor, (x[1] * s + x[2] * c) * faktor])
  }
  return [hexLin(f), mit(basis[1], 0.7), mit(basis[2], 0.35)]
}
