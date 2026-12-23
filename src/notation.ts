const GERMAN: Record<string, string> = { N: 'S', B: 'L', R: 'T', Q: 'D' }

/** Zug in deutscher Schreibweise: "Nxf7" wird zu "Sxf7", "e8=Q" zu "e8=D". */
export function germanSan(san: string): string {
  return san.replace(/[NBRQ]/g, (c) => GERMAN[c])
}
