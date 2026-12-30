# Patina

Digitale Materialbibliothek einer erfundenen Manufaktur. Die Bilder sind keine Fotos: Jede Oberfläche ist ein eigenes WebGL-Material.

## Bedienung in Kürze
Die Bibliothek zeigt fertige Kugelbilder. Ein Klick öffnet das Material auf der Vase: Ziehen dreht, der Zeiger bewegt das Licht, Farbe und Struktur lassen sich einstellen. Zur Wahl stehen Vase, Kugel und Welle. Eigene Ergebnisse landen in der Sammlung (im Browser gespeichert).

## Auf dem Handy
Unter 1000 px Breite wird die Seite zur App: Leiste unten, Einstellungen als Karte mit Griff vor der Vase, Filter und Materialwahl als Karten von unten (`src/lib/karte.ts`), Wischen statt Ziehen. Alle Regeln fürs Aussehen stehen in `src/styles/mobil.css`. `tests/patina-handy-wege.test.mjs` spielt die App mit Tippen und Wischen durch.

Patina lässt sich installieren (Android: im Menü des Browsers, iPhone: Teilen, dann „Zum Home-Bildschirm“) und läuft danach auch offline. Dafür sorgen `src/pages/manifest.webmanifest.ts` und der Service Worker, den `werkzeug/offline.mjs` bei jedem Bau nach `dist/sw.js` schreibt. Seiten kommen immer zuerst aus dem Netz, eine neue Fassung ist also sofort zu sehen. Eingebettet in eine andere Seite bleibt er aus. Die App-Symbole zeichnet `npm run symbole`.

## Aufbau
- `src/material/daten.ts` – alle Materialien: Namen, Texte, Farben, Reglerwerte, technische Daten
- `src/material/muster.ts` – die Shader. Je Muster `H()` (Relief) und `M()` (Oberfläche)
- `src/material/kern.ts` – Rauschen, Licht, Formen (Kugel, Vase, Welle)
- `src/material/licht.ts` – das eine Tageslicht und seine Ruhelage
- `src/material/motor.ts` – der eine gemeinsame WebGL-Kontext; `src/lib/flaeche.ts` – `<patina-flaeche>` mit Standbild und Live-Bild
- `src/components/Schriftzug.astro` – die Marke; Farben stehen oben in `src/styles/grund.css`
- `src/lib/ziehen.ts` – Drehen mit Schwung, Zupfen an der Welle; `src/lib/ablage.ts` – die Sammlung samt Startbestand (`VORGABE`)

## Schnell zum 3D-Bild
Ruht der Zeiger auf einem Material, lädt `src/lib/vorladen.ts` das Vasenbild und übersetzt den Shader schon im Hintergrund. Je Form gibt es ein eigenes, kleines Programm. Das Standbild liegt genau unter dem ersten 3D-Bild (gleiche Höhe, gleiches Licht); darum nach jeder Änderung an Licht, Form oder Kamera die Standbilder neu erzeugen.

## Umlauf: warum die Vase hinten keine Kante hat
Das Material ist eigentlich endlos. Auf Vase und Kugel schließt es sich nach einer Umdrehung (`rundum()` in `kern.ts`). Je Muster steht in `muster.ts`:
- `takt`: Abstand, in dem sich das Muster wiederholt. Es wird leicht skaliert, bis es ganzzahlig um den Körper passt (Gewebe, Rillen, Zellen).
- `naht`: wie die beiden Enden zusammenkommen, `GLATT`, `WEICH(breite)` oder `KANTE` (unregelmäßig, für Flecken und Schlingen).
- Muster aus Zellen nutzen zusätzlich `ZELL`, durchlaufende Linien `RUND()` und `lx()`.

Neue Muster von hinten ansehen: `node werkzeug/standbilder.mjs --probe /tmp/probe.png --nur samt --formen vase,koerper --dreh 3.14`

## Standbilder
`public/bilder/<id>-kugel.webp` (Bibliothek) und `<id>-vase.webp` (Detail, bis das Live-Bild steht, und Ersatz ohne WebGL). Nach Änderungen an Shadern, Licht oder Standardfarben neu erzeugen:

    npm run bilder                    # alle, einige Minuten
    npm run bilder -- --nur samt      # einzelne

Dabei entsteht auch `src/material/vorschau.json`: winzige, unscharfe Vorschauen, die schon im HTML stehen und sofort zu sehen sind. Die Bilder tragen eine Versionskennung aus ihrem Inhalt (`?v=…`, siehe `astro.config.mjs`), der Browser darf sie deshalb behalten und lädt sie nur nach einer Änderung neu.

## Prüfen
`?ohnewebgl=1` schaltet WebGL ab. Tests: `npm run build && npm test` (gemeinsame Helfer in `tests/patina-hilfe.mjs`). `patina-licht` prüft jedes Material bei Licht aus allen Richtungen.

## Starten, prüfen, veröffentlichen

    npm ci
    npm run build
    npm run preview    # http://127.0.0.1:3000/patina/
    npm test           # vorher bauen; braucht Chrome (Pfad über CHROME_PATH)

Jeder Push auf `main` wird geprüft, gebaut, getestet und erst dann auf GitHub Pages veröffentlicht (`.github/workflows/pages.yml`). Ob die Seite unter einer eigenen Domain oder unter `/<repo>/` liegt, kommt automatisch aus den Pages-Einstellungen. Was ins Repo darf und wie Commits aussehen, steht in [CONTRIBUTING.md](CONTRIBUTING.md).

Einbetten:

    <iframe src="https://patina.psq.dev/" title="Patina" width="1280" height="800" allow="clipboard-write"></iframe>

Alle Seiten tragen `noindex`, damit Suchmaschinen sie nicht aufnehmen. Eine `robots.txt` mit Sperre gehört nicht dazu: Sie würde verhindern, dass Suchmaschinen das `noindex` überhaupt lesen.

## Lizenzen

Schriften, Symbole und Programmteile anderer Urheber stehen mit ihren Lizenztexten in [`public/lizenzen.txt`](public/lizenzen.txt), auf der Seite unter `/lizenzen.txt`. Wer etwas Fremdes hinzufügt oder austauscht, ergänzt es dort.
