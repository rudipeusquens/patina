// Zeichnet die App-Symbole nach public/symbole/: die Kugel aus der Marke auf hellem Grund.
//   npm run symbole
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const ort = fileURLToPath(new URL('../public/symbole/', import.meta.url))
// anteil: Durchmesser der Kugel. „maske“ lässt mehr Rand, weil Android das Symbol rund zuschneiden darf
for (const [name, px, anteil] of [['apple', 180, 0.68], ['192', 192, 0.68], ['512', 512, 0.68], ['maske', 512, 0.54]]) {
  const r = 50 * anteil, dx = r * Math.cos(0.45), dy = r * Math.sin(0.45)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px}" height="${px}"><rect width="100" height="100" fill="#f9fbfc"/><circle cx="50" cy="50" r="${r}" fill="#1f3a9e"/><path fill="#8fb4ee" d="M${50 - dx} ${50 + dy}A${r} ${r} 0 0 1 ${50 + dx} ${50 - dy}Z"/></svg>`
  await sharp(Buffer.from(svg)).png({ palette: true }).toFile(`${ort}${name}.png`)
}
