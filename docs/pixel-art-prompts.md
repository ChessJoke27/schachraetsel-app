# Pixel-Art: eigene Icons und Hintergründe

Die App zeichnet Icons und Hintergründe selbst im Pixel-Stil. Eigene Dateien ersetzen sie
automatisch, sobald sie im richtigen Ordner liegen. Fehlt eine Datei, bleibt die gezeichnete Version.

## 1. Icons (Shop, Münzen, Effekte)

- Ordner: `public/icons/`
- Format: GIF (animiert, Schleife) oder PNG, quadratisch, transparenter Hintergrund
- Größe: am besten 64 × 64 oder 128 × 128 Pixel, Pixel-Art ohne Weichzeichnen

| Datei | Motiv |
|---|---|
| `coin` | goldene Münze mit Springer-Prägung |
| `hint` | leuchtende Glühbirne |
| `secondChance` | blaues Schild mit goldenem Kreuz |
| `streakShield` | lodernde Flamme |
| `xpBoost` | violetter Zaubertrank in einer runden Flasche |
| `coinMagnet` | rot-weißer Hufeisenmagnet, der Münzen anzieht |
| `fastLearner` | Stapel Zauberbücher |
| `tacticEye` | magisches Auge |
| `confetti` | Konfetti-Explosion |
| `stars` | goldener Stern mit Funkeln |
| `fireworks` | Feuerwerksrakete, die explodiert |
| `shop` | kleiner Marktstand mit rot-weißer Markise |

### Prompt (für jedes Icon das Motiv einsetzen)

```
16-bit pixel art game icon of {MOTIV}, for a fantasy chess puzzle game shop.
Retro SNES style, crisp hard pixels, limited palette of about 16 colours, dark 1-pixel outline,
soft highlight on the top left, no anti-aliasing, no text, centred, transparent background,
square 1:1. Animated loop of 8 frames: a gentle idle animation (slight bobbing, glow pulsing or
sparkle), seamless loop.
All icons must look like one consistent set: same pixel size, same outline thickness, same lighting.
```

## 2. Hintergründe (wechseln mit der Rang-Stufe)

- Ordner: `public/backgrounds/`
- Format: GIF oder animiertes WebP, Hochformat 9:19.5 (z. B. 270 × 585 Pixel), nahtlose Schleife
- Wichtig: Die Mitte bleibt eher ruhig und dunkel, weil dort die Menüs liegen

| Datei | Stufe | Motiv |
|---|---|---|
| `wood.gif` | Holz | Kiefernwald in der Abenddämmerung, Glühwürmchen |
| `stone.gif` | Stein | graue Berge im Regen, ziehende Wolken |
| `bronze.gif` | Bronze | Wüste mit antiken Säulenruinen bei Sonnenuntergang, wehender Sand |
| `iron.gif` | Eisen | dunkle Festung und Schmiede bei Nacht, aufsteigende Glut |
| `silver.gif` | Silber | verschneite Berge im Mondlicht, fallender Schnee |
| `gold.gif` | Gold | Burg im goldenen Sonnenuntergang, aufsteigender Glitzer |
| `diamond.gif` | Diamant | Eiskristall-Höhle, funkelnde Kristalle |
| `astral.gif` | Astral | Weltraum mit Nebel, Planet mit Ring, Sternschnuppen |

### Prompt (für jede Stufe das Motiv einsetzen)

```
Vertical 9:19.5 pixel art background for a mobile chess puzzle game, {MOTIV}.
16-bit retro style, crisp hard pixels, limited palette, layered parallax silhouettes,
atmospheric and moody. Calm, darker area in the middle third so UI panels stay readable.
No characters, no text, no UI. Seamless looping animation (about 2 seconds, 12 to 16 frames)
with subtle motion only: particles, twinkling, drifting clouds.
```

## 3. Animationen für Level-Up und Rang-Aufstieg

Diese sind in der App gebaut (Lichtstrahlen, Blitz, Feuerwerk, Konfetti, Sterne) und brauchen
keine Dateien.
