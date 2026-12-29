// Beschreibt die App fürs Installieren auf dem Startbildschirm. Als Seite gebaut, damit die Pfade zur Domain passen.
const B = import.meta.env.BASE_URL
export const GET = () => new Response(JSON.stringify({
  id: B, start_url: B, scope: B, lang: 'de', name: 'Patina', short_name: 'Patina',
  description: 'Bibliothek für Oberflächen: Materialien im Tageslicht betrachten und selbst einstellen.',
  display: 'standalone', background_color: '#e5ebee', theme_color: '#e5ebee',
  icons: [
    { src: `${B}symbole/192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${B}symbole/512.png`, sizes: '512x512', type: 'image/png' },
    { src: `${B}symbole/maske.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}))
