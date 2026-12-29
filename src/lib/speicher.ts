// localStorage mit Rückfall in den Arbeitsspeicher (gesperrt, voll oder kaputte Daten)
const ersatz = new Map<string, string>()
const P = 'patina:'
export function lies<T>(name: string, sonst: T): T {
  let roh: string | null | undefined
  try { roh = localStorage.getItem(P + name) } catch { /* gesperrt */ }
  roh ??= ersatz.get(P + name)
  if (roh == null) return sonst
  try { return JSON.parse(roh) as T } catch { return sonst }
}
export function schreib(name: string, wert: unknown) {
  const s = JSON.stringify(wert)
  ersatz.set(P + name, s)
  try { localStorage.setItem(P + name, s) } catch { /* bleibt im Arbeitsspeicher */ }
  dispatchEvent(new CustomEvent('patina:geaendert', { detail: name }))
}
/** Meldet Änderungen aus einem anderen Tab oder nach „Zurück“ (die Seite kommt dann unverändert aus dem Zwischenspeicher). */
export function beiFremderAenderung(f: () => void) {
  addEventListener('storage', (e) => { if (e.key === null || e.key.startsWith(P)) f() })
  addEventListener('pageshow', (e) => { if (e.persisted) f() })
}
export const neueId = () => Math.random().toString(36).slice(2, 9)
