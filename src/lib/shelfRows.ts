// The Funti bookshelf on the home page stands its books in rows, all turned
// the same way and each tucked behind the next one, as books stand on a
// shelf; books of one shape keep to rows of their own (tall ones on top,
// square and wide ones below). This works out the rows — which books stand on
// which, in order — and how tall the books can be for the widest row to fit.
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

export type RowOption = {
  rows: number[][];
  /** The widest row's span (in book heights). */
  widest: number;
};

// How much one row more weighs against books a little off the wanted size
// (measured as |log(size / wanted)|): a row more is worth it only for books
// about 4% nearer the size wanted.
const ROW_COST = 0.04;

/** Every way worth having to stand the books in rows, one for each number
 *  of rows. The books come in groups (each a list of widths, in order) that
 *  never share a row: one group's rows, then the next one's. For each number
 *  of rows, the rows are shared out among the groups, and each group's books
 *  among its rows, so the widest row is as narrow as it can be. The rows
 *  hold indexes into the groups laid end to end. Depends only on the books,
 *  so it is worked out once, not on every change of width. */
export function rowOptions(groups: number[][], overlap: number): RowOption[] {
  const gs: { ws: number[]; offset: number }[] = [];
  let offset = 0;
  for (const ws of groups) {
    if (ws.length) gs.push({ ws, offset });
    offset += ws.length;
  }
  const G = gs.length;
  if (!G) return [];
  const N = offset;
  // each group in k rows (k = 1 … its number of books)
  const per = gs.map(({ ws, offset: at }) =>
    ws.map((_, i) => {
      const rows = splitRows(ws, i + 1, overlap);
      return {
        rows: rows.map((r) => r.map((j) => j + at)),
        widest: Math.max(...rows.map((r) => rowSpan(r.map((j) => ws[j]), overlap))),
      };
    }),
  );
  // best[g][r]: the first g groups in r rows — the narrowest widest row;
  // take[g][r]: how many of those rows group g − 1 gets
  const best = Array.from({ length: G + 1 }, () => new Array<number>(N + 1).fill(Infinity));
  const take = Array.from({ length: G + 1 }, () => new Array<number>(N + 1).fill(0));
  best[0][0] = 0;
  for (let g = 1; g <= G; g++) {
    for (let r = g; r <= N; r++) {
      for (let k = 1; k <= Math.min(gs[g - 1].ws.length, r - (g - 1)); k++) {
        const v = Math.max(best[g - 1][r - k], per[g - 1][k - 1].widest);
        if (v < best[g][r] - 1e-9) {
          best[g][r] = v;
          take[g][r] = k;
        }
      }
    }
  }
  const out: RowOption[] = [];
  for (let R = G; R <= N; R++) {
    if (best[G][R] === Infinity) continue;
    const picks: number[] = [];
    for (let g = G, r = R; g > 0; g--) {
      picks.unshift(take[g][r]);
      r -= take[g][r];
    }
    out.push({ rows: picks.flatMap((k, g) => per[g][k - 1].rows), widest: best[G][R] });
  }
  return out;
}

/** Of the ways to stand the books (rowOptions), the one for a shelf `width`
 *  px wide: books as near `target` px tall (the tallest) as can be, with as
 *  few rows as that allows — never taller than `most`. */
export function pickRows(options: RowOption[], width: number, target: number, most: number): ShelfLayout {
  let pick: ShelfLayout = { rows: [], unit: target };
  if (width <= 0) return pick;
  let cost = Infinity;
  for (const o of options) {
    const unit = Math.min(width / o.widest, most);
    const c = Math.abs(Math.log(unit / target)) + ROW_COST * o.rows.length;
    if (c < cost - 1e-9) {
      cost = c;
      pick = { rows: o.rows, unit };
    }
  }
  return pick;
}

/** rowOptions and pickRows in one go. */
export function shelfLayout(groups: number[][], width: number, overlap: number, target: number, most: number): ShelfLayout {
  return pickRows(rowOptions(groups, overlap), width, target, most);
}
