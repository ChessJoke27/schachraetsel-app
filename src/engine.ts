// Stockfish (lite, single-threaded WASM) als Web Worker. Läuft komplett auf dem Gerät.
// Stockfish steht unter GPL-3.0, siehe public/engine/COPYING-stockfish.txt.

export interface EngineInfo {
  depth: number
  /** Bewertung aus Sicht von Weiß in Bauerneinheiten (null bei Matt) */
  score: number | null
  /** Matt in n Zügen aus Sicht von Weiß (positiv = Weiß setzt matt) */
  mate: number | null
  /** beste Variante in UCI-Notation */
  pv: string[]
}

type Listener = (info: EngineInfo) => void

class Engine {
  private worker: Worker | null = null
  private searching = false
  private pending: { fen: string; listener: Listener } | null = null
  private listener: Listener | null = null
  private whiteToMove = true

  private ensure() {
    if (this.worker) return this.worker
    const w = new Worker(`${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`)
    w.onmessage = (e: MessageEvent<string>) => this.onLine(String(e.data))
    w.postMessage('uci')
    w.postMessage('setoption name Hash value 32')
    w.postMessage('isready')
    this.worker = w
    return w
  }

  analyze(fen: string, listener: Listener) {
    const w = this.ensure()
    if (this.searching) {
      // erst die laufende Suche beenden, dann starten (siehe onLine/bestmove)
      this.pending = { fen, listener }
      w.postMessage('stop')
      return
    }
    this.start(fen, listener)
  }

  stop() {
    this.pending = null
    this.listener = null
    if (this.searching) this.worker?.postMessage('stop')
  }

  private start(fen: string, listener: Listener) {
    const w = this.ensure()
    this.listener = listener
    this.whiteToMove = fen.split(' ')[1] === 'w'
    this.searching = true
    w.postMessage(`position fen ${fen}`)
    w.postMessage('go depth 20')
  }

  private onLine(line: string) {
    if (line.startsWith('bestmove')) {
      this.searching = false
      if (this.pending) {
        const { fen, listener } = this.pending
        this.pending = null
        this.start(fen, listener)
      }
      return
    }
    if (!line.startsWith('info') || this.pending || !this.listener) return
    if (/ multipv (?!1 )/.test(line)) return
    const depth = Number(/ depth (\d+)/.exec(line)?.[1])
    const cp = / score cp (-?\d+)/.exec(line)
    const mate = / score mate (-?\d+)/.exec(line)
    const pv = / pv (.+)$/.exec(line)
    if (!depth || !pv || (!cp && !mate)) return
    const sign = this.whiteToMove ? 1 : -1
    this.listener({
      depth,
      score: cp ? (sign * Number(cp[1])) / 100 : null,
      mate: mate ? sign * Number(mate[1]) : null,
      pv: pv[1].trim().split(' '),
    })
  }
}

export const engine = new Engine()

export function formatEval(info: EngineInfo | null): string {
  if (!info) return '…'
  if (info.mate !== null) return info.mate === 0 ? 'Matt' : `${info.mate > 0 ? '' : '-'}M${Math.abs(info.mate)}`
  const s = info.score ?? 0
  return `${s > 0 ? '+' : ''}${s.toFixed(1)}`
}
