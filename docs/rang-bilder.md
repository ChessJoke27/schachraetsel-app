# Rang-Bilder

Die App zeichnet die 48 Rang-Abzeichen selbst. Eigene Bilder ersetzen sie automatisch,
sobald sie unter `public/ranks/` liegen.

## Dateien

- Vorlage: PNG (Standbild) und GIF (Animation), 512 × 512 px, transparenter Hintergrund
- Dateiname: `<stufe>-<figur>.png` / `.gif`, z. B. `wood-pawn.png`, `astral-king.gif`
- Für die App umwandeln: `python3 scripts/convert-ranks.py <ordner> public/ranks`
  (erzeugt `<name>.webp` für Listen und `<name>-anim.webp` für große, animierte Abzeichen)
- Stufen: `wood`, `stone`, `bronze`, `iron`, `silver`, `gold`, `diamond`, `astral`
- Figuren: `pawn`, `knight`, `bishop`, `rook`, `queen`, `king`

Fehlt ein Bild, zeigt die App für diesen Rang das gezeichnete Abzeichen.

## Prompt (für jedes Bild Stufe und Figur einsetzen)

```
A game rank badge icon for a chess puzzle app. A round emblem in the centre shows a single
chess {PIECE} in classic Staunton style, seen from the front, upright and centred.
Material and style of the whole badge: {MATERIAL}.
Clean, polished mobile game UI style (like rank icons in competitive mobile games), soft studio
lighting, subtle depth, crisp edges, no text, no letters, no numbers, no background scene.
Transparent background, square 1:1, the badge fills about 90% of the image.
All 48 badges must look like one consistent set: same shape, same camera angle, same
framing and same lighting. Only the material and the chess piece change.
Higher pieces get a slightly more ornate frame: pawn plain, knight and bishop with small
details, rook and queen with a decorated rim, king with a crown motif on top of the rim.
```

### {MATERIAL} pro Stufe

| Stufe | Datei | {MATERIAL} |
|---|---|---|
| Holz | `wood` | carved warm oak wood with visible grain, simple and rustic, dark brown rim |
| Stein | `stone` | grey granite stone, chiselled, slightly rough surface, small cracks |
| Bronze | `bronze` | polished bronze with warm orange-brown tones and slight patina |
| Eisen | `iron` | dark forged iron with brushed steel highlights and rivets on the rim |
| Silber | `silver` | shiny polished silver, bright reflections, elegant engraved rim |
| Gold | `gold` | gleaming polished gold with warm glow, engraved ornaments |
| Diamant | `diamond` | ice-blue diamond and crystal, faceted, sparkling light refractions |
| Astral | `astral` | cosmic violet and cyan energy, glowing nebula inside translucent crystal, small stars, ethereal aura |

### {PIECE}

`pawn`, `knight`, `bishop`, `rook`, `queen`, `king` (englisch einsetzen, Bildmodelle verstehen das besser)
