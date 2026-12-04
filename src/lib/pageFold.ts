// Turning a soft page by its corner, the way paper does it: the corner is
// lifted to a point P, the page creases along the line halfway between
// where the corner was and P, and the part beyond the crease lies folded
// over, showing its back.
//
// "Turn space": the spine is the line x = 0 and the page lies flat on
// [0, W] × [0, H] (y downward). The corner being lifted starts at (W, H)
// — the bottom one — or (W, 0), the top one. A page turned right over has
// its corner at (−W, …) and lies on [−W, 0].

export type Pt = { x: number; y: number };
export type Corner = "top" | "bottom";
/** A CSS matrix(a, b, c, d, e, f). */
export type Matrix = [number, number, number, number, number, number];

export type Fold = {
  /** The front still lying flat, in the page's own coordinates (= turn space). */
  front: Pt[];
  /** The part of the page underneath that the lifted part uncovers (turn space). */
  uncovered: Pt[];
  /** As much of the back as shows, in the back face's own coordinates (its x = 0 is the page's outer edge). */
  back: Pt[];
  /** Puts the back face (W × H, origin at its top-left) where it lies, in turn space. */
  backMatrix: Matrix;
  /** A point on the crease, and the unit direction from the crease into the uncovered part (turn space). */
  crease: Pt;
  toUncovered: Pt;
  /** The same direction seen on the back face: from the crease into the folded-over part, in its own coordinates. */
  backInward: Pt;
  /** How far over the page is: 0 lying flat … 1 turned right over. */
  progress: number;
};

const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;

// The part of a convex polygon where side(p) ≥ 0 (side: an affine function).
function clip(poly: Pt[], side: (p: Pt) => number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

/** Where the bottom corner can really be: paper does not stretch. The
 *  bottom edge keeps its length from the foot of the spine, the corner is
 *  never further from the head of the spine than the page's diagonal, and
 *  it does not go below the page. */
export function limitCorner(W: number, H: number, p: Pt): Pt {
  let q = { x: p.x, y: Math.min(p.y, H) };
  const fx = q.x;
  const fy = q.y - H;
  const toFoot = Math.hypot(fx, fy);
  if (toFoot > W) q = { x: (fx * W) / toFoot, y: H + (fy * W) / toFoot };
  const diag = Math.hypot(W, H);
  const toHead = Math.hypot(q.x, q.y);
  if (toHead > diag) q = { x: (q.x * diag) / toHead, y: (q.y * diag) / toHead };
  return q;
}

/** The page folded with its corner at P (turn space), or null while it lies flat. */
export function foldAt(W: number, H: number, P: Pt, corner: Corner = "bottom"): Fold | null {
  // Worked out for the bottom corner; the top one is the same upside down.
  const up = corner === "top";
  const flip = (p: Pt): Pt => (up ? { x: p.x, y: H - p.y } : p);
  const p = limitCorner(W, H, flip(P));
  const c0 = { x: W, y: H };
  const v = { x: p.x - c0.x, y: p.y - c0.y };
  const len = Math.hypot(v.x, v.y);
  if (len < 0.5) return null;
  // n: the crease's normal, pointing from the corner's old place to P.
  const n = { x: v.x / len, y: v.y / len };
  const m = { x: (c0.x + p.x) / 2, y: (c0.y + p.y) / 2 };
  const side = (q: Pt) => dot({ x: q.x - m.x, y: q.y - m.y }, n);
  const page = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: H },
    { x: 0, y: H },
  ];
  const front = clip(page, side);
  const lifted = clip(page, (q) => -side(q));
  // The back face's point (u, y) is the page's point (W − u, y); folded, it
  // lands at its mirror image across the crease. Both are reflections, so
  // together a rotation (by twice the normal's angle) and a shift.
  const mirror = (q: Pt) => {
    const s = 2 * side(q);
    return { x: q.x - s * n.x, y: q.y - s * n.y };
  };
  const o = mirror({ x: W, y: 0 });
  let matrix: Matrix = [2 * n.x * n.x - 1, 2 * n.x * n.y, -2 * n.x * n.y, 1 - 2 * n.y * n.y, o.x, o.y];
  let back = lifted.map((q) => ({ x: W - q.x, y: q.y }));
  let crease = m;
  let toUncovered = { x: -n.x, y: -n.y };
  let backInward = { x: n.x, y: -n.y };
  let front2 = front;
  let uncovered = lifted;
  if (up) {
    // Turn it all the right way up again: T(u, y) = flip(T'(u, H − y)).
    const [a, b, c, d, e, f] = matrix;
    matrix = [a, -b, -c, d, e + c * H, H - d * H - f];
    front2 = front.map(flip);
    uncovered = lifted.map(flip);
    back = back.map(flip);
    crease = flip(m);
    toUncovered = { x: toUncovered.x, y: -toUncovered.y };
    backInward = { x: backInward.x, y: -backInward.y };
  }
  return {
    front: front2,
    uncovered,
    back,
    backMatrix: matrix,
    crease,
    toUncovered,
    backInward,
    progress: Math.min(1, Math.max(0, (W - p.x) / (2 * W))),
  };
}

/** A CSS clip-path for a polygon in px (an empty one if it has no area). */
export function polygonCss(pts: Pt[]): string {
  if (pts.length < 3) return "polygon(0 0, 0 0, 0 0)";
  return `polygon(${pts.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(", ")})`;
}

/** A CSS linear-gradient over a W × H box that starts at the line through
 *  `at` square to `dir` (a unit vector) and runs `reach` px along `dir`:
 *  `from` there (and behind it), fading to `to`. */
export function gradientFrom(W: number, H: number, at: Pt, dir: Pt, reach: number, from: string, to = "rgba(0,0,0,0)"): string {
  const angle = Math.atan2(dir.x, -dir.y); // CSS: 0deg points up, 90deg right
  const length = Math.abs(W * Math.sin(angle)) + Math.abs(H * Math.cos(angle)) || 1;
  const start = (dot({ x: at.x - W / 2, y: at.y - H / 2 }, dir) + length / 2) / length;
  const end = start + reach / length;
  return `linear-gradient(${((angle * 180) / Math.PI).toFixed(2)}deg, ${from} ${(start * 100).toFixed(2)}%, ${to} ${(end * 100).toFixed(2)}%)`;
}
