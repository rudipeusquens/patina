// Sobald der Zeiger auf einem Material ruht: Vasenbild laden und den Shader schon übersetzen.
// Der Browser merkt sich das Ergebnis, die Detailseite zeigt das 3D-Bild dadurch früher. Gezeichnet wird hier nichts Sichtbares.
import { standbild } from './flaeche-bild'
const fertig = new Set<string>()
let jetzt = '', uhr = 0
async function laden(id: string) {
  if (fertig.has(id)) return
  fertig.add(id); new Image().src = standbild(id, 'vase')
  const { motor } = await import('../material/motor')
  await motor().vorwaermen({ id }, 'vase', () => jetzt === id)
}
const idVon = (e: Event) => (e.target as Element).closest?.<HTMLAnchorElement>('a[href*="/material/"]')?.pathname.match(/\/material\/([a-z]+)\//)?.[1] ?? ''
addEventListener('pointerover', (e) => { const id = idVon(e); if (id === jetzt) return; jetzt = id; clearTimeout(uhr); if (id) uhr = window.setTimeout(() => laden(id), 60) })
addEventListener('pointerdown', (e) => { const id = idVon(e); if (id) { jetzt = id; laden(id) } })
addEventListener('focusin', (e) => { const id = idVon(e); if (id) { jetzt = id; clearTimeout(uhr); uhr = window.setTimeout(() => laden(id), 150) } })
