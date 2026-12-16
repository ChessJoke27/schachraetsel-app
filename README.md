# Schachrätsel

Eine gamifizierte App zum Lösen von Schachrätseln, gebaut als Web-App (PWA) für das iPhone.

## Auf dem iPhone installieren

1. Die App-Adresse in **Safari** öffnen.
2. Auf **Teilen** tippen und **Zum Home-Bildschirm** wählen.
3. Die App startet danach wie eine normale App im Vollbild.

## Entwickeln

```bash
npm install
npm run dev     # lokaler Entwicklungsserver
npm run build   # Produktions-Build nach dist/
```

Jeder Push auf `main` wird automatisch über GitHub Actions auf GitHub Pages veröffentlicht.

## Fahrplan

1. Grundgerüst und Veröffentlichung ✓
2. Rätseldatenbank (Lichess-Puzzle-Datenbank, CC0) ✓
3. Rätsel lösen mit Schwierigkeitsauswahl und eigenem Rating ✓
4. Analyse mit Stockfish ✓

## Lizenzen

- Rätsel: [Lichess-Rätseldatenbank](https://database.lichess.org/#puzzles), CC0
- Engine: [Stockfish](https://stockfishchess.org/) über [stockfish.js](https://github.com/nmrugg/stockfish.js), GPL-3.0 (`public/engine/`)
