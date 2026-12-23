// Kleine Pixel-Art-Icons, direkt im Code gezeichnet (16 × 16).
// Eigene Bilder in public/icons/<name>.png|gif ersetzen sie automatisch.

declare const __ICON_IMAGES__: string[]
const ICON_IMAGES = new Set(__ICON_IMAGES__)

const PAL: Record<string, string> = {
  k: '#140c1c', w: '#ffffff', y: '#f5c542', Y: '#fff3a0', o: '#b8860b', O: '#7a5500',
  g: '#b8c0c8', G: '#5d6670', r: '#ff5050', R: '#9a1a1a', b: '#5aa9ff', B: '#2f6fb5',
  c: '#9ff0ff', C: '#2a86b8', p: '#c08bff', P: '#5a2fa0', n: '#b07b46', N: '#5c3b1c',
  e: '#6ee08a', E: '#2e8b57', f: '#ff9f43', F: '#c4502a', m: '#ff7ab8',
}

// Jede Zeile genau 16 Zeichen. "." = durchsichtig
const SPRITES: Record<string, string[]> = {
  coin: [
    '................', '.....kkkkkk.....', '....kyyyyyyk....', '...kyYYyyyyok...',
    '..kyYyyooyyyok..', '..kyYyoyyoyyok..', '..kyyyoyyyyyok..', '..kyyyoyyyyyok..',
    '..kyyyoyyoyyok..', '..kyyyyooyyyok..', '..kyyyyyyyyook..', '...kooyyyyook...',
    '....kooooook....', '.....kkkkkk.....', '................', '................',
  ],
  hint: [
    '.....kkkkkk.....', '....kYYYYYYk....', '...kYwwYYYYyk...', '..kYwwYYYYYyyk..',
    '..kYwYYYYYYyyk..', '..kYYYYYYYyyyk..', '..kYYYYYYyyyok..', '...kYYYYyyyok...',
    '....kYYyyyok....', '.....kyyyok.....', '.....kggggk.....', '.....kGGGGk.....',
    '.....kggggk.....', '......kGGk......', '.......kk.......', '................',
  ],
  secondChance: [
    '................', '..kkkkkkkkkkkk..', '..kbbbbbbbbBBk..', '..kbwwbbbbbBBk..',
    '..kbwbbyybbbBk..', '..kbbbbyybbbBk..', '..kbbyyyyyybBk..', '..kbbyyyyyybBk..',
    '..kbbbbyybbbBk..', '...kbbbyybbBk...', '...kbbbbbbbBk...', '....kbbbbbBk....',
    '.....kbbbBk.....', '......kBBk......', '.......kk.......', '................',
  ],
  streakShield: [
    '.......k........', '......kfk.......', '......kfk...k...', '.....kffk..kfk..',
    '....kfffk.kffk..', '...kfffYfkfffk..', '..kffYYYffffffk.', '..kfYYYYYfffffk.',
    '..kfYYwYYYffffk.', '..kfYYwwYYYfffk.', '..kfYYwwYYYYffk.', '..kffYYYYYYfffk.',
    '...kffYYYYfffk..', '....kkfffffkk...', '......kkkkk.....', '................',
  ],
  xpBoost: [
    '......kkkk......', '......kggk......', '......kGGk......', '.....kkggkk.....',
    '.....kcwwck.....', '....kcwcccck....', '...kcccccccck...', '..kpppppppppPk..',
    '..kpwwpppppPPk..', '..kpwpppppppPk..', '..kppppmpppPPk..', '..kpppppppPPPk..',
    '...kppppPPPPk...', '....kkkkkkkk....', '................', '................',
  ],
  coinMagnet: [
    '................', '..kkkkk..kkkkk..', '..krrRk..krrRk..', '..krrRk..krrRk..',
    '..krrRk..krrRk..', '..krrRk..krrRk..', '..krrRkkkkrrRk..', '..krrrRRRRrrRk..',
    '...krrrRRRrrk...', '....kkrrrrkk....', '......kkkk......', '..kwk......kwk..',
    '..kgk......kgk..', '...k..kyyk..k...', '......kook......', '.......kk.......',
  ],
  fastLearner: [
    '................', '..kkkkkkkkkkk...', '..kbbbbbbbbBBk..', '..kbwwbbbbbBBk..',
    '..kkkkkkkkkkkBk.', '..kwwwwwwwwwkBk.', '..kwgggggggwkBk.', '..kwwwwwwwwwkk..',
    '..kkkkkkkkkkk...', '..krrrrrrrrRRk..', '..krwwrrrrrRRk..', '..kkkkkkkkkkkRk.',
    '..kwwwwwwwwwkRk.', '..kwgggggggwkk..', '..kkkkkkkkkkk...', '................',
  ],
  tacticEye: [
    '................', '................', '.....kkkkkk.....', '...kkwwwwwwkk...',
    '..kwwwwkkwwwwk..', '.kwwwkCCCCkwwwk.', 'kwwwkCCkkCCkwwwk', 'kwwwkCkkkkCkwwwk',
    'kwwwkCkwkkCkwwwk', '.kwwwkCCCCkwwwk.', '..kwwwwkkwwwwk..', '...kkwwwwwwkk...',
    '.....kkkkkk.....', '................', '................', '................',
  ],
  none: [
    '................', '................', '.....kkkkkk.....', '....kGGGGGGk....',
    '...kGk....kGk...', '..kGk....kGGk...', '..kGk...kGGkGk..', '..kGk..kGGk.Gk..',
    '..kGk.kGGk..Gk..', '..kGkkGGk...Gk..', '...kGGGk...kGk..', '...kGGk....kGk..',
    '....kGGGGGGk....', '.....kkkkkk.....', '................', '................',
  ],
  confetti: [
    '................', '..kk.......kk...', '..krk..kk..kbk..', '...k..kyyk..k...',
    '......kyyk......', '.kk....kk....kk.', '.kek.........kmk', '..k...kkk.....k.',
    '.....kpppk......', '..kk..kkk...kk..', '..kfk.......kyk.', '...k..kk.....k..',
    '......kbbk......', '...kk..kk...kk..', '...kmk......kek.', '....k........k..',
  ],
  stars: [
    '.......kk.......', '.......kyk......', '......kyyk......', 'kkkkkkkyYykkkkkk',
    'kyyyyyyyYyyyyyok', '.kyyYYyyyyyyyok.', '..kyyyyyyyyyok..', '...kyyyyyyyok...',
    '...kyyyyyyyyok..', '..kyyyyokyyyyok.', '..kyyyok.kyyyok.', '.kyyok....kyyok.',
    '.kyok......kyok.', '.kok........kok.', '.kk..........kk.', '................',
  ],
  fireworks: [
    '.......k........', '...k...r...k....', '....r..r..r.....', '.....r.r.r......',
    '..k...rYr...k...', 'k.rrrrYwYrrrr.k.', '..k...rYr...k...', '.....r.r.r......',
    '....r..r..r..b..', '...k...r...kbbbk', '.......k.....b..', '.......f........',
    '.......f........', '......kfk.......', '......kFk.......', '......kkk.......',
  ],
  board: [
    'kkkkkkkkkkkkkkkk', 'kwwwwGGGGwwwwGGk', 'kwwwwGGGGwwwwGGk', 'kwwwwGGGGwwwwGGk',
    'kGGGGwwwwGGGGwwk', 'kGGGGwwwwGGGGwwk', 'kGGGGwwwwGGGGwwk', 'kwwwwGGGGwwwwGGk',
    'kwwwwGGGGwwwwGGk', 'kwwwwGGGGwwwwGGk', 'kGGGGwwwwGGGGwwk', 'kGGGGwwwwGGGGwwk',
    'kGGGGwwwwGGGGwwk', 'kwwwwGGGGwwwwGGk', 'kwwwwGGGGwwwwGGk', 'kkkkkkkkkkkkkkkk',
  ],
  shop: [
    '................', '..kkkkkkkkkkkk..', '.krwrwrwrwrwrwk.', 'krwrwrwrwrwrwrwk',
    'kkkkkkkkkkkkkkkk', '.knnnnnnnnnnnnk.', '.knkkkkknkkkknk.', '.knkcccknkyykNk.',
    '.knkcwcknkyykNk.', '.knkkkkknkkkkNk.', '.knnnnnnnnnnnNk.', '.knNkkkkkkkkNNk.',
    '.knNkNNNNNNkNNk.', '.knNkNNNNNNkNNk.', '.kkkkkkkkkkkkkk.', '................',
  ],
  clock: [
    '................', '......kkkk......', '......kggk......', '.....kkkkkk.....',
    '...kkwwwwwwkk...', '..kwwwwkwwwwwk..', '..kwwwwkwwwwwk..', '.kwwwwwkwwwwwwk.',
    '.kwwwwwkwwwwwwk.', '.kwwwwwkrrrwwwk.', '.kwwwwwwwwwwwwk.', '..kwwwwwwwwwgk..',
    '..kgwwwwwwwggk..', '...kkggggggkk...', '.....kkkkkk.....', '................',
  ],
  brain: [
    '................', '....kkkk.kkk....', '...kmmmmkmmmk...', '..kmmFmmkmFmmk..',
    '.kmmmFmmkmFmmmk.', '.kmFmmmmkmmmFmk.', 'kmmmFFmmkmmFmmmk', 'kmmmmmFmkmFmmmmk',
    'kmFmmmmmkmmmmFmk', 'kmmFFmmmkmmFFmmk', '.kmmmmFmkmFmmmk.', '.kmmFFmmkmmFmmk.',
    '..kkmmmmkmmmkk..', '....kkkmkmkk....', '......kkkk......', '................',
  ],
  question: [
    '................', '....kkkkkkkk....', '...kyyyyyyyyk...', '..kyyykkkkyyyk..',
    '..kyyk....kyyk..', '..kyyk....kyyk..', '...kk....kyyyk..', '........kyyyk...',
    '.......kyyyk....', '......kyyyk.....', '......kyyk......', '......kkkk......',
    '......kyyk......', '......kyyk......', '.......kk.......', '................',
  ],
  target: [
    '................', '.....kkkkkk.....', '...kkrrrrrrkk...', '..krrwwwwwwrrk..',
    '..krwwwwwwwwrk..', '.krwwwrrrrwwwrk.', '.krwwrrrrrrwwrk.', '.krwwrryyrrwwrk.',
    '.krwwrryyrrwwrk.', '.krwwrrrrrrwwrk.', '.krwwwrrrrwwwrk.', '..krwwwwwwwwrk..',
    '..krrwwwwwwrrk..', '...kkrrrrrrkk...', '.....kkkkkk.....', '................',
  ],
  gamepad: [
    '................', '................', '................', '..kkkk....kkkk..',
    '.kggggkkkkggggk.', '.kggggggggggggk.', 'kgggkgggggggrggk', 'kggkkkggggggggGk',
    'kgggkggkgkgbgyGk', 'kgggggggggggggGk', 'kggggGGGGGGgeGGk', 'kgggGkkkkkkGgGGk',
    'kggGk......kGGGk', '.kkk........kkk.', '................', '................',
  ],
  trophy: [
    '................', '...kkkkkkkkkk...', '.kkkyyYYyyyokkk.', 'kyykyYYyyyyokyok',
    'ky.kyYyyyyyok.ok', 'ky.kyYyyyyyok.ok', '.kykyYyyyyyokok.', '..kkyyyyyyyokk..',
    '....kyyyyyok....', '.....kyyyok.....', '......kyok......', '......kyok......',
    '.....kyyyok.....', '....knnnnnNk....', '....kkkkkkkk....', '................',
  ],
  gear: [
    '................', '......kkkk......', '..kk..kggk..kk..', '.kggkkkggkkkggk.',
    '.kgggggggggggGk.', '..kgggggggggGk..', '..kgggkkkkggGk..', 'kkkggk....kgGkkk',
    'kggggk....kggGGk', 'kggggk....kggGGk', 'kkkggk....kgGkkk', '..kgggkkkkggGk..',
    '.kgggggggggGGGk.', '.kgGkkkggkkkGGk.', '..kk..kGGk..kk..', '......kkkk......',
  ],
  heart: [
    '................', '................', '..kkkk....kkkk..', '.krrrrk..krrrrk.',
    'krwwrrrkkrrrrrRk', 'krwrrrrrrrrrrrRk', 'krwrrrrrrrrrrrRk', 'krrrrrrrrrrrrRRk',
    '.krrrrrrrrrrRRk.', '..krrrrrrrrRRk..', '...krrrrrrRRk...', '....krrrrRRk....',
    '.....krrRRk.....', '......kRRk......', '.......kk.......', '................',
  ],
  puzzle: [
    '................', '.....kkkk.......', '....keeeEk......', '....keeeEk......',
    '.kkkkkeekkkkk...', '.keeeeeeeeeeEk..', '.keeeeeeeeeeEkk.', '.keeeeeeeeeeeeek',
    '.kkkeeeeeeeeeeEk', '...keeeeeeeeeEEk', '.kkkeeeeeeeeEkk.', '.keeeeeeeeeeEk..',
    '.keeeeekkeeeEk..', '.kEEEEk..kEEEk..', '.kkkkkk..kkkkk..', '................',
  ],
  pin: [
    '................', '.....kkkkkk.....', '....krrrrrRk....', '...krrwwrrrRk...',
    '...krwwrrrrRk...', '...krwrrrrrRk...', '...krrrrrrrRk...', '...krrrrrrRRk...',
    '....krrrrRRk....', '.....kkRRkk.....', '......kggk......', '......kgGk......',
    '......kgGk......', '.......kk.......', '....GGGkkGGG....', '................',
  ],
  check: [
    '................', '................', '.............kk.', '............keek',
    '...........keeek', '..........keeeEk', '.kk......keeeEk.', 'keek....keeeEk..',
    'keeek..keeeEk...', 'kEeeekkeeeEk....', '.kEeeeeeeEk.....', '..kEeeeeEk......',
    '...kEeeEk.......', '....kEEk........', '.....kk.........', '................',
  ],
  cross: [
    '................', '.kkk........kkk.', 'krrrk......krrrk', 'krrrrk....krrrRk',
    '.krrrrk..krrrRk.', '..krrrrkkrrrRk..', '...krrrrrrrRk...', '....krrrrrRk....',
    '....krrrrrRk....', '...krrrrrrrRk...', '..krrrRkkrrrRk..', '.krrrRk..krrrRk.',
    'krrrRk....krrrRk', 'kRRRk......kRRRk', '.kkk........kkk.', '................',
  ],
  heartEmpty: [
    '................', '................', '..kkkk....kkkk..', '.kGGGGk..kGGGGk.',
    'kGGGGGGkkGGGGGGk', 'kGGGGGGGGGGGGGGk', 'kGGGGGGGGGGGGGGk', 'kGGGGGGGGGGGGGGk',
    '.kGGGGGGGGGGGGk.', '..kGGGGGGGGGGk..', '...kGGGGGGGGk...', '....kGGGGGGk....',
    '.....kGGGGk.....', '......kGGk......', '.......kk.......', '................',
  ],
  play: [
    '................', '................', '....www.........', '....wwww........',
    '....wwwww.......', '....wwwwww......', '....wwwwwww.....', '....wwwwwwww....',
    '....wwwwwwww....', '....wwwwwww.....', '....wwwwww......', '....wwwww.......',
    '....wwww........', '....www.........', '................', '................',
  ],
  pause: [
    '................', '................', '....www..www....', '....www..www....',
    '....www..www....', '....www..www....', '....www..www....', '....www..www....',
    '....www..www....', '....www..www....', '....www..www....', '....www..www....',
    '....www..www....', '....www..www....', '................', '................',
  ],
  next: [
    '................', '................', '.....www........', '......www.......',
    '.......www......', '........www.....', '.........www....', '..........www...',
    '..........www...', '.........www....', '........www.....', '.......www......',
    '......www.......', '.....www........', '................', '................',
  ],
  prev: [
    '................', '................', '........www.....', '.......www......',
    '......www.......', '.....www........', '....www.........', '...www..........',
    '...www..........', '....www.........', '.....www........', '......www.......',
    '.......www......', '........www.....', '................', '................',
  ],
  last: [
    '................', '................', '..www.......www.', '...www......www.',
    '....www.....www.', '.....www....www.', '......www...www.', '.......www..www.',
    '.......www..www.', '......www...www.', '.....www....www.', '....www.....www.',
    '...www......www.', '..www.......www.', '................', '................',
  ],
  first: [
    '................', '................', '.www.......www..', '.www......www...',
    '.www.....www....', '.www....www.....', '.www...www......', '.www..www.......',
    '.www..www.......', '.www...www......', '.www....www.....', '.www.....www....',
    '.www......www...', '.www.......www..', '................', '................',
  ],
}

for (const [name, rows] of Object.entries(SPRITES)) {
  if (rows.length !== 16 || rows.some((r) => r.length !== 16)) console.warn('Sprite kaputt:', name)
}

export default function PixelIcon({ name, size = 48, className = '' }: { name: string; size?: number; className?: string }) {
  const file = [`${name}.gif`, `${name}.png`, `${name}.webp`].find((f) => ICON_IMAGES.has(f))
  if (file) {
    return (
      <img
        className={`pixel-icon ${className}`}
        src={`${import.meta.env.BASE_URL}icons/${file}`}
        alt=""
        style={{ width: size, height: size }}
      />
    )
  }
  const rows = SPRITES[name] ?? SPRITES.none
  const rects = []
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const c = PAL[rows[y][x]]
      if (c) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={c} />)
    }
  return (
    <svg className={`pixel-icon ${className}`} viewBox="0 0 16 16" width={size} height={size} shapeRendering="crispEdges">
      {rects}
    </svg>
  )
}
