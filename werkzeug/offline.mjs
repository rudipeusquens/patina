// Astro-Erweiterung: schreibt nach dem Bau dist/sw.js, den Service Worker. Er macht die App offline nutzbar.
// Seiten kommen immer zuerst aus dem Netz, niemand sieht also eine alte Fassung. Nur ohne Verbindung springt der Vorrat ein.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const worker = (stand, basis, bilder, dateien, kugeln) => `const VORRAT = 'patina-${stand}', BILDER = 'patina-bilder-${bilder}', BASIS = '${basis}', DATEIEN = ${JSON.stringify(dateien)}
const KUGELN = ${JSON.stringify(kugeln)}
addEventListener('install', (e) => { skipWaiting(); e.waitUntil(caches.open(VORRAT).then((c) => c.addAll(DATEIEN.map((d) => new Request(BASIS + d, { cache: 'no-cache' }))))) })
addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('patina-') && n !== VORRAT && n !== BILDER) await caches.delete(n)
  await clients.claim()
  const c = await caches.open(BILDER), da = new Set((await c.keys()).map((r) => r.url)) // die Kugeln der Bibliothek, meist schon im Browser
  await c.addAll(KUGELN.map((d) => new URL(BASIS + d, location).href).filter((u) => !da.has(u))).catch(() => {})
})()))
async function seite(r) {
  const zu = new AbortController(), uhr = setTimeout(() => zu.abort(), 6000) // gilt nur bis zur ersten Antwort
  try { const a = await fetch(r, { signal: zu.signal }); clearTimeout(uhr); return a }
  catch { const c = await caches.open(VORRAT); return (await c.match(r, { ignoreSearch: true })) ?? (await c.match(BASIS)) ?? Response.error() }
}
async function datei(r, bild) {
  const da = await caches.match(r); if (da) return da
  const a = await fetch(r)
  if (bild && a.ok) { const k = a.clone(); caches.open(BILDER).then((c) => c.put(r, k)).catch(() => {}) }
  return a
}
addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASIS)) return
  if (e.request.mode === 'navigate') e.respondWith(seite(e.request))
  else if (u.pathname.startsWith(BASIS + '_astro/') || u.pathname.startsWith(BASIS + 'bilder/') || u.pathname.startsWith(BASIS + 'symbole/')) e.respondWith(datei(e.request, u.pathname.startsWith(BASIS + 'bilder/')))
})
`
export const offline = (basis, bildstand) => ({
  name: 'offline',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const ort = fileURLToPath(dir), h = createHash('md5')
      // Kugeln folgen nach dem Start, Vasen beim Ansehen, Schriftzeichen fremder Alphabete braucht hier niemand
      const dateien = readdirSync(ort, { recursive: true }).map(String).filter((d) => /\.(html|js|css|woff2|webmanifest|svg|png|txt)$/.test(d) && !/cyrillic|greek|vietnamese|^sw\.js$/.test(d)).sort()
      for (const d of dateien) h.update(d).update(readFileSync(join(ort, d)))
      writeFileSync(join(ort, 'sw.js'), worker(h.digest('hex').slice(0, 10), basis, bildstand, dateien.map((d) => d.replace(/(^|\/)index\.html$/, '$1')), readdirSync(join(ort, 'bilder')).filter((d) => d.endsWith('-kugel.webp')).map((d) => `bilder/${d}?v=${bildstand}`)))
    },
  },
})
