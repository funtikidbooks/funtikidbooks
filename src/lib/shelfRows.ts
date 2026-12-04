// The Funti bookshelf on the home page stands its books in rows, all turned
// the same way and each tucked behind the next one, as books stand on a
// shelf. This works out the rows — which books stand on which, in order —
// and how tall the books can be for the widest row to fit.
//
// Widths here are in "book heights": a tall book 1 high is `aspect` wide.

/** A book's width when the tallest books stand 1 high: landscape and
 *  square books stand a little lower than tall ones, as on a real shelf. */
export function bookWidth(aspect: number): number {
  return bookHeight(aspect) * aspect;
}

/** How tall a book stands against the tallest. */
export function bookHeight(aspect: number): number {
  return aspect >= 1.25 ? 0.76 : aspect >= 0.95 ? 0.86 : 1;
}

/** How wide a row of books is when every book but the last shows only
 *  (1 − overlap) of its width, the next one standing over the rest. */
export function rowSpan(widths: number[], overlap: number): number {
  if (!widths.length) return 0;
  const all = widths.reduce((s, w) => s + w, 0);
  return all * (1 - overlap) + widths[widths.length - 1] * overlap;
}

/** The books (their widths, in order) split into `n` rows, kept in order,
 *  so the widest row is as narrow as it can be — and, of the ways that
 *  manage it, the one whose rows are most even. Each row: its books' indexes. */
export function splitRows(widths: number[], n: number, overlap: number): number[][] {
  const N = widths.length;
  if (!N) return [];
  const R = Math.max(1, Math.min(Math.round(n), N));
  const sum = [0];
  for (const w of widths) sum.push(sum[sum.length - 1] + w);
  // the row of books j … i − 1
  const span = (j: number, i: number) => (sum[i] - sum[j]) * (1 - overlap) + widths[i - 1] * overlap;
  // best[k][i]: the first i books in k rows — the widest row, then the sum
  // of squares of the rows (smaller is more even); cut[k][i]: where the last row starts.
  const best = Array.from({ length: R + 1 }, () => Array.from({ length: N + 1 }, () => ({ widest: Infinity, squares: Infinity })));
  const cut = Array.from({ length: R + 1 }, () => new Array<number>(N + 1).fill(0));
  best[0][0] = { widest: 0, squares: 0 };
  for (let k = 1; k <= R; k++) {
    for (let i = k; i <= N; i++) {
      for (let j = k - 1; j < i; j++) {
        const before = best[k - 1][j];
        if (before.widest === Infinity) continue;
        const s = span(j, i);
        const widest = Math.max(before.widest, s);
        const squares = before.squares + s * s;
        const cur = best[k][i];
        if (widest < cur.widest - 1e-9 || (widest < cur.widest + 1e-9 && squares < cur.squares - 1e-9)) {
          best[k][i] = { widest, squares };
          cut[k][i] = j;
        }
      }
    }
  }
  const rows: number[][] = [];
  for (let k = R, i = N; k > 0; k--) {
    const j = cut[k][i];
    rows.unshift(Array.from({ length: i - j }, (_, t) => j + t));
    i = j;
  }
  return rows;
}

export type ShelfLayout = {
  rows: number[][];
  /** How tall the tallest books stand, in px. */
  unit: number;
};

/** The rows for a shelf `width` px wide: as few as let the books stand at
 *  least `least` px tall (one book a row, if even that is too few), and
 *  never taller than `most`. */
export function shelfLayout(widths: number[], width: number, overlap: number, least: number, most: number): ShelfLayout {
  const N = widths.length;
  if (!N || width <= 0) return { rows: [], unit: least };
  let rows: number[][] = [];
  let unit = 0;
  for (let n = 1; n <= N; n++) {
    rows = splitRows(widths, n, overlap);
    const widest = Math.max(...rows.map((r) => rowSpan(r.map((i) => widths[i]), overlap)));
    unit = width / widest;
    if (unit >= least) break;
  }
  return { rows, unit: Math.min(unit, most) };
}
