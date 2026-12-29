import { defineConfig } from 'astro/config'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { offline } from './werkzeug/offline.mjs'

const bilder = new URL('./public/bilder/', import.meta.url), h = createHash('md5')
for (const d of readdirSync(bilder).sort()) h.update(d).update(readFileSync(new URL(d, bilder)))
const bildstand = h.digest('hex').slice(0, 8)

// BASE_ROOT = Pfad auf GitHub Pages: "/patina" (Projektseite) oder "" (eigene Domain). Der Pages-Workflow setzt ihn selbst.
const root = (process.env.BASE_ROOT ?? '/patina').replace(/\/$/, '')

export default defineConfig({
  base: `${root}/`,
  trailingSlash: 'always',
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // cssTarget: ältere Safari-Fassungen brauchen -webkit-backdrop-filter
  vite: { define: { __BILDSTAND__: JSON.stringify(bildstand) }, build: { cssTarget: ['chrome100', 'safari15', 'firefox103'] } },
  integrations: [offline(`${root}/`, bildstand)],
  devToolbar: { enabled: false },
})
