# Worship Hitster

Das christliche Musik-Zeitstrahlspiel als **Progressive Web App (PWA)** — mit über **330 deutschen & englischen Worship-Liedern** (von historischen Kirchenliedern ab 1529 bis zu aktuellem Worship 2025), **Spotify- & Apple-Music-Integration** und **druckfertigen 65 × 65 mm A4-Duplex-Karten**.

---

## Warum Website (PWA) statt iOS-App?

- **Kein App Store nötig:** Auf iPhone & Android einfach über „Zum Home-Bildschirm hinzufügen“ installieren — Vollbild wie eine echte App, ohne 99 €/Jahr Apple-Entwicklerkonto.
- **QR-Scanner direkt im Browser:** Funktioniert auf iOS Safari & Android Chrome (sobald über HTTPS gehostet).
- **Zukunftssichere Karten:** Alle QR-Codes enthalten nur die kompakte Karten-ID (`WH-001`, …) — unabhängig von der Domain dauerhaft gültig.

---

## Fertige Druck-PDFs (`./print/`)

Alle Karten liegen im klassischen **Hitster-Format (65 × 65 mm quadratisch)**, 12 Karten pro A4-Blatt (3 × 4), mit äußeren Schnittmarken und **gespiegelten Lösungsseiten für Duplexdruck („Über lange Kante wenden“)**:

| Datei | Inhalt |
|---|---|
| `print/Worship-Hitster-Starter-Deck-120-A4-Duplex.pdf` | 120 ausgewogene Karten (DE + EN, alle 5 Epochen) |
| `print/Worship-Hitster-Komplett-A4-Duplex.pdf` | Komplettes Deck mit allen verifizierten Songs |
| `print/Worship-Hitster-Deutsch-A4-Duplex.pdf` | Nur deutschsprachige Lieder |
| `print/Worship-Hitster-Englisch-A4-Duplex.pdf` | Nur englischsprachige Lieder |
| `print/Worship-Hitster-Regeln-und-Tokens-A4.pdf` | Spielregeln, Druckanleitung & 24 ausschneidbare Tokens (Ø 36 mm) |

**Wichtig beim Drucken:**
1. Papier: 200–300 g/m² weißer Karton (oder normales Papier + Laminierfolie).
2. Skalierung: **UNBEDINGT 100 % / „Tatsächliche Größe“** (nicht „An Seite anpassen“!).
3. Beidseitig: **„Über LANGE KANTE wenden“**.
4. Testdruck: Zuerst nur Seite 1 & 2 drucken und kurz prüfen.

> **Spoilerfrei-Garantie:** Kartennummern (`#001`, `#002`, …) wurden erst *nach* dem Mischen vergeben. Die QR-Vorderseite sieht bei allen Epochen identisch aus.

---

## Musik-Wiedergabe: Spotify & Apple Music

1. **Standard (sofort spielbar, 0 € / kein Login):**
   Spielt die offizielle, **100 % spoilerfreie 30-Sekunden-Vorschau** aus dem Apple-Music-Katalog direkt in der App — sogar der iOS-/Android-Sperrbildschirm zeigt vor dem Auflösen nur *„Worship Hitster — Rate das Jahr!“*.
2. **Spotify Connect (volle Songs, kostenloses Setup):**
   - Auf [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) kostenlos eine App anlegen.
   - Die angezeigte **Redirect-URI** aus dem Tab **Setup** der App dort eintragen.
   - **Client-ID** in **Setup** einfügen und „Mit Spotify verbinden“ tippen. (Voraussetzung für Playback: Spotify Premium.)
   - Auch ohne Setup gibt es nach dem Auflösen einen direkten **„In Spotify öffnen“**-Link.
3. **Apple MusicKit (optional, volle Songs):**
   - Nach dem Auflösen führt **„In Apple Music öffnen“** direkt zum Song.
   - Für volle In-App-Wiedergabe kann im Tab **Setup** optional ein Apple MusicKit Developer-Token (JWT) hinterlegt werden (erfordert ein kostenpflichtiges Apple-Developer-Konto).

---

## Lokal starten & bauen

```bash
npm install          # Abhängigkeiten installieren
npm run dev          # Lokaler Dev-Server
npm run build        # Produktions-Build (./dist)
```

Katalog oder PDFs neu generieren:

```bash
npm run build:catalog    # Songs gegen Apple Music / iTunes verifizieren
npm run verify:catalog   # Anzahl, Duplikate & Vorschau-URLs prüfen
npm run build:pdfs       # Alle 5 A4-Duplex-PDFs in ./print/ neu erzeugen
```

---

## Kostenlos online hosten (für QR-Scanner am Handy)

Damit Safari/Chrome auf dem Smartphone die Kamera für den QR-Scanner freigibt, braucht die Website **HTTPS**. Das geht dauerhaft kostenlos in wenigen Minuten:

- **GitHub Pages (empfohlen):** Ein fertiger Workflow liegt bereits unter `.github/workflows/deploy.yml`.
  1. Auf GitHub ein neues **öffentliches (Public)** Repository anlegen (z. B. `worship-hitster`).
  2. Den lokalen Ordner verbinden und hochladen:
     ```bash
     git remote add origin https://github.com/<DEIN-NAME>/worship-hitster.git
     git push -u origin main
     ```
  3. Im GitHub-Repository unter **Settings → Pages → Build and deployment** bei *Source* **„Deploy from a branch“** wählen, Branch **`gh-pages`** (`/ (root)`) auswählen und auf **Save** klicken. Nach ca. 1 Minute ist die Seite unter `https://<DEIN-NAME>.github.io/Hitster-Worship/` live.
- **Netlify Drop:** `npm run build` ausführen und den Ordner `dist/` per Drag & Drop auf app.netlify.com/drop ziehen.
- **Vercel:** Projektordner verbinden (`vercel` oder GitHub-Import), Build-Befehl `npm run build`, Output `dist`.
