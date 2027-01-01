<a href="https://psq.dev/projekte/patina"><img src="docs/bilder/banner.webp" alt="Patina: schillernde Kugel mit Schriftzug" width="100%"></a>

# Patina

Eine digitale Materialbibliothek mit 80 Oberflächen, die auf Licht antworten. Keine davon ist ein Foto: Jedes Material wird live im Browser berechnet. Die Manufaktur dahinter ist erfunden.

**[Projekt auf psq.dev ansehen](https://psq.dev/projekte/patina)** &nbsp;|&nbsp; [Patina selbst ausprobieren](https://patina.psq.dev/)

<a href="https://psq.dev/projekte/patina"><img src="docs/bilder/rundgang.webp" alt="Rundgang durch Patina: ein Material öffnen, drehen, Licht und Farbe ändern" width="100%"></a>

## Was man damit machen kann

- 80 Materialien entdecken, von Kintsugi über Damaststahl bis Zopfstrick
- Jedes auf Vase, Kugel oder Welle ansehen und drehen, der Zeiger bewegt das Licht
- Farbe, Glanz und Struktur einstellen, zwei Materialien vergleichen
- Eigene Ergebnisse in der Sammlung speichern
- Am Handy wie eine App nutzen, auch ohne Internet

<img src="docs/bilder/wand.webp" alt="Viele Materialien als Kugeln nebeneinander" width="100%">

<table>
  <tr>
    <td width="33%"><img src="docs/bilder/form-1-vase.webp" alt="Blaues Material mit Gold auf der Vase"></td>
    <td width="33%"><img src="docs/bilder/form-2-kugel.webp" alt="Dasselbe Material auf der Kugel"></td>
    <td width="33%"><img src="docs/bilder/form-3-welle.webp" alt="Dasselbe Material auf der Welle"></td>
  </tr>
</table>

<img src="docs/bilder/handys.webp" alt="Patina am Handy: Bibliothek, Material und Vergleich" width="100%">

Mehr Bilder und die Geschichte dahinter: **[psq.dev/projekte/patina](https://psq.dev/projekte/patina)**

## Wie es gebaut ist

[Astro](https://astro.build), TypeScript und eigene WebGL-Shader, ohne 3D-Bibliothek und ohne Server. Was man speichert, bleibt im eigenen Browser. Browsertests prüfen jede Fassung, bevor sie online geht.

## Starten

    npm ci
    npm run build
    npm run preview    # http://127.0.0.1:3000/patina/
    npm test           # vorher bauen; braucht Chrome (Pfad über CHROME_PATH)

Aufbau und Einzelheiten stehen in [docs/technik.md](docs/technik.md), die Regeln für Beiträge in [CONTRIBUTING.md](CONTRIBUTING.md).

## Lizenzen

Schriften, Symbole und Programmteile anderer Urheber stehen mit ihren Lizenztexten in [`public/lizenzen.txt`](public/lizenzen.txt), auf der Seite unter `/lizenzen.txt`. Wer etwas Fremdes hinzufügt oder austauscht, ergänzt es dort.
