// Die Sammlung: selbst eingestellte Oberflächen, gespeichert im Browser
import { lies, schreib, neueId } from './speicher'
import { alsText, ausText, type Rezept } from '../material/rezept'

export interface Variante { id: string; name: string; rezept: string }
/** Damit die Sammlung am Anfang nicht leer ist */
const VORGABE: Variante[] = [
  { id: 'v1', name: 'Tiefsee', rezept: 'seladon~c1f4e79~e70' },
  { id: 'v2', name: 'Kupferschuppen', rezept: 'perlage~cd58b67~m140' },
  { id: 'v3', name: 'Moosregen', rezept: 'ochsenblut~c2f6b4a~e35' },
  { id: 'v4', name: 'Grobes Terrazzo', rezept: 'terrazzo~c3b4a5c~m180' },
]
const gueltig = (v: Variante) => typeof v?.id === 'string' && typeof v.name === 'string' && typeof v.rezept === 'string' && !!ausText(v.rezept)
export function sammlung(): Variante[] { const v = lies<unknown>('sammlung', null); return v === null ? VORGABE : Array.isArray(v) ? v.filter(gueltig) : [] }
export const sammlungSetzen = (v: Variante[]) => schreib('sammlung', v)
export function sammeln(name: string, r: Rezept) { const v = { id: neueId(), name, rezept: alsText(r) }; sammlungSetzen([...sammlung(), v]); return v }
export const verwerfen = (id: string) => sammlungSetzen(sammlung().filter((v) => v.id !== id))
