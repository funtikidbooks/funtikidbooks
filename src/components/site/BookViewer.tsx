"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { shelfImage, shortTitle, type ShelfBook, type ShelfPage } from "@/lib/bookshelf";
import { resizedSrcSet } from "@/lib/imageTransform";
import { foldAt, gradientFrom, polygonCss, type Corner, type Pt } from "@/lib/pageFold";
import { projectPath } from "@/lib/projectActions";

// A book from the shelf, opened in front of the page: it flies out from
// where it stood, its stiff cover swings open, and its paper pages turn the
// way paper does — lifted by a corner, creasing as they go over, with a
// shadow under them (see pageFold). Take a corner and pull (mouse or
// finger), tap a page, or use the arrows and keys; on a computer a corner
// peels up when the mouse comes near it. Pages have the cover's
// proportions; each picture lies on one page or across a spread (see
// placePage). The book opens on its endpaper and a title page and ends on
// "The end". Where two pages side by side would be small (a phone or tablet
// held upright) it shows one page at a time instead, much bigger.

export type ViewerText = {
  close: string;
  prev: string;
  next: string;
  open: string;
  hint: string;
  pageOf: string; // "{n} / {total}"
  illustrated: string;
  theEnd: string;
  thanks: string;
  seeProject: string;
  again: string;
};

type Unit =
  | { k: "cover" }
  | { k: "endpaper" }
  | { k: "title" }
  | { k: "blank" }
  | { k: "end" }
  | { k: "pic"; page: ShelfPage; half?: "L" | "R" };

// The book as a run of page faces: endpaper | title page, then the
// pictures (a spread always starts on a left page), then "The end".
// Place j (from 1) shows faces 2j−2 (left) and 2j−1 (right); 0 is shut.
function bookFaces(pages: ShelfPage[]): Unit[] {
  const u: Unit[] = [{ k: "endpaper" }, { k: "title" }];
  for (const page of pages) {
    if (page.span === 2) {
      if (u.length % 2) u.push({ k: "blank" });
      u.push({ k: "pic", page, half: "L" }, { k: "pic", page, half: "R" });
    } else u.push({ k: "pic", page });
  }
  u.push({ k: "end" });
  if (u.length % 2) u.push({ k: "endpaper" });
  return u;
}

// One page at a time: the title page, the pictures — a spread as its two
// pages, one after the other, as big as a page (fitted whole into one page
// it would be tiny on a phone) — and "The end". Page p (from 1) is face
// p−1; 0 is the cover.
function singleFaces(pages: ShelfPage[]): Unit[] {
  return [
    { k: "title" },
    ...pages.flatMap((page): Unit[] =>
      page.span === 2
        ? [
            { k: "pic", page, half: "L" },
            { k: "pic", page, half: "R" },
          ]
        : [{ k: "pic", page }],
    ),
    { k: "end" },
  ];
}

// How big a page can be in the room the stage gives (a: the page's width
// over its height), and whether one page at a time shows it a good deal
// bigger than two side by side would.
function layoutFor(w: number, h: number, a: number) {
  const small = w < 640;
  const roomW = w - (small ? 10 : 40) * 2;
  const roomH = h - (small ? 8 : 24) * 2;
  const pair = Math.max(100, Math.min(roomW, roomH * 2 * a, 1500) / 2);
  const one = Math.max(160, Math.min(roomW, roomH * a, 1000));
  return one > pair * 1.3 ? { single: true, pageW: one } : { single: false, pageW: pair };
}

const TURN_MS = 860;
const FLY_MS = 640;
const PAPER = "#fffaf1";
const INK = "30,18,8";
const WIDTHS = [480, 720, 1000, 1400, 2000];
const COVER_RADIUS = "3px 8px 8px 3px";
// The shut book's page block under its cover; the edges of the pages under
// an open page, on either side.
const COVER_SHADOW = "5px 5px 0 -2px #f1e7d4, 8px 8px 0 -3px #d8c8ae, 0 28px 54px -18px rgba(0,0,0,.65)";
const EDGE_R = "2px 2px 0 #efe4d0, 4px 3px 0 #fbf5ea, 5px 4px 0 #ddd0b9";
const EDGE_L = "-2px 2px 0 #efe4d0, -4px 3px 0 #fbf5ea, -5px 4px 0 #ddd0b9";

function pictureSrc(src: string, cssWidth: number): { src: string; srcSet?: string; sizes?: string } {
  if (src.startsWith("/case-studies/")) return { src: shelfImage(src, cssWidth * 2) };
  return { src: shelfImage(src, 1400), srcSet: resizedSrcSet(src, WIDTHS), sizes: `${Math.round(cssWidth)}px` };
}

// A page on its way over. Leaf k lies between place k and place k + 1: its
// front is place k's right-hand page and its back place k + 1's left-hand
// one (one page at a time: page k, with bare paper behind). It goes forward
// (dir 1, to place k + 1) or back (−1, to place k), lifted by its top or
// bottom corner; the cover (k = 0) is stiff and swings round whole. `going`:
// it is on its way over by itself.
type Flip = { k: number; dir: 1 | -1; corner: Corner; hard: boolean; going: boolean; id: number };
// What is moving it: a turn running by itself, a hand pulling it, the mouse
// resting by a corner (it peels up a little), or laying itself back down.
type Mover = "auto" | "hand" | "peek" | "settle";
// A press on the book that may become a pull.
type Press = {
  x: number;
  y: number;
  dir: 1 | -1;
  corner: Corner;
  base: Pt | null;
  pulled: boolean;
  touch: boolean;
  last: { x: number; t: number };
  prev: { x: number; t: number };
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const over = (f: Flip) => (f.dir === 1 ? f.k + 1 : f.k);
const stay = (f: Flip) => (f.dir === 1 ? f.k : f.k + 1);
// One page at a time, a page fades out as it goes over past its spine.
const fadeAway = (p: number) => (p < 0.55 ? 1 : clamp01((1 - p) / 0.45));

export function BookViewer({
  book,
  from,
  locale,
  text,
  onClose,
}: {
  book: ShelfBook;
  from: DOMRect | null;
  locale: "vi" | "en";
  text: ViewerText;
  onClose: () => void;
}) {
  const a = book.cover.w / book.cover.h;
  const title = shortTitle(book.title);

  const stageRef = useRef<HTMLDivElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  // The leaf's parts, moved frame by frame without re-rendering.
  const frontRef = useRef<HTMLDivElement>(null);
  const frontShadeRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const backShadeRef = useRef<HTMLDivElement>(null);
  const underShadeRef = useRef<HTMLDivElement>(null);
  const hardRef = useRef<HTMLDivElement>(null);
  const hardFrontShadeRef = useRef<HTMLDivElement>(null);
  const hardBackShadeRef = useRef<HTMLDivElement>(null);

  const flown = useRef(false);
  const openTimer = useRef(0);
  const flipId = useRef(0);
  const rafRef = useRef(0);
  // The latest of everything the handlers need between renders.
  const placeRef = useRef(0);
  const flipRef = useRef<Flip | null>(null);
  const moverRef = useRef<Mover>("auto");
  const cornerRef = useRef<Pt>({ x: 0, y: 0 });
  const afterMount = useRef<(() => void) | null>(null);
  const pressRef = useRef<Press | null>(null);
  const countRef = useRef(0);
  const singleRef = useRef<boolean | null>(null);
  const geoRef = useRef({ W: 0, H: 0, single: false });

  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  // Where the book is open: 0 is shut; then the place (two pages side by
  // side) or, one page at a time, the page.
  const [place, setPlace] = useState(0);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [shown, setShown] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Lay the book down at place `to`, whatever was in the air.
  function land(to: number) {
    cancelAnimationFrame(rafRef.current);
    flipRef.current = null;
    placeRef.current = to;
    setFlip(null);
    setPlace(to);
  }

  // The room the stage gives the book (also on rotating a phone). A page in
  // the air lands; if the book changes between one page and two at a time,
  // it starts again from the first.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const single = layoutFor(w, h, a).single;
      const f = flipRef.current;
      if (f) land(moverRef.current === "auto" ? over(f) : stay(f));
      if (singleRef.current !== null && singleRef.current !== single && placeRef.current > 0) land(1);
      singleRef.current = single;
      setBox({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [a]);

  const lay = box ? layoutFor(box.w, box.h, a) : null;
  const single = !!lay?.single;
  const faces = useMemo(() => (single ? singleFaces(book.pages) : bookFaces(book.pages)), [book.pages, single]);
  const count = single ? faces.length : faces.length / 2;
  const W = lay?.pageW ?? 0;
  const H = W / a;
  const spreadW = W * 2;
  useLayoutEffect(() => {
    countRef.current = count;
    geoRef.current = { W, H, single };
  }, [count, W, H, single]);

  // ------------------------------------------------------------ the leaf

  const cornerY = (f: Flip) => (f.corner === "top" ? 0 : geoRef.current.H);
  // Its corner lying flat on the right, or turned over onto the left.
  const flat = (f: Flip): Pt => ({ x: geoRef.current.W, y: cornerY(f) });
  const turned = (f: Flip): Pt => ({ x: -geoRef.current.W, y: cornerY(f) });

  // Draw the leaf with its corner at P.
  function applyCorner(P: Pt) {
    cornerRef.current = P;
    const f = flipRef.current;
    const g = geoRef.current;
    if (!f || !g.W) return;
    if (f.hard) {
      const leaf = hardRef.current;
      if (!leaf) return;
      const p = clamp01((g.W - P.x) / (2 * g.W));
      leaf.style.transform = `rotateY(${(-180 * p).toFixed(2)}deg)`;
      if (g.single) leaf.style.opacity = String(fadeAway(p));
      // dimmer as it tips away from the light
      if (hardFrontShadeRef.current) hardFrontShadeRef.current.style.opacity = String(Math.min(0.42, p * 0.84));
      if (hardBackShadeRef.current) hardBackShadeRef.current.style.opacity = String(Math.min(0.42, (1 - p) * 0.84));
      return;
    }
    const front = frontRef.current;
    const back = backRef.current;
    const under = underShadeRef.current;
    const fs = frontShadeRef.current;
    const bs = backShadeRef.current;
    if (!front || !back || !under || !fs || !bs) return;
    const fold = foldAt(g.W, g.H, P, f.corner);
    if (!fold) {
      front.style.clipPath = "none";
      fs.style.background = "none";
      back.style.visibility = "hidden";
      under.style.visibility = "hidden";
      return;
    }
    // The shadows are deepest halfway over.
    const depth = Math.sin(Math.PI * fold.progress);
    front.style.clipPath = polygonCss(fold.front);
    fs.style.background = gradientFrom(g.W, g.H, fold.crease, { x: -fold.toUncovered.x, y: -fold.toUncovered.y }, g.W * 0.16, `rgba(${INK},${(0.04 + 0.12 * depth).toFixed(3)})`);
    back.style.visibility = "visible";
    back.style.transform = `matrix(${fold.backMatrix.map((v) => v.toFixed(5)).join(",")})`;
    back.style.clipPath = polygonCss(fold.back);
    if (g.single) back.style.opacity = String(fadeAway(fold.progress));
    bs.style.background = gradientFrom(g.W, g.H, { x: g.W - fold.crease.x, y: fold.crease.y }, fold.backInward, g.W * 0.55, `rgba(${INK},${(0.12 + 0.16 * depth).toFixed(3)})`);
    under.style.visibility = "visible";
    under.style.clipPath = polygonCss(fold.uncovered);
    under.style.background = gradientFrom(g.W, g.H, fold.crease, fold.toUncovered, g.W * (0.2 + 0.3 * depth), `rgba(${INK},${(0.05 + 0.42 * depth).toFixed(3)})`);
  }

  // Move the corner to `to` over `ms` (along an arc of `arc` px, as a page
  // is lifted when it goes over), then `done`.
  function glide(to: Pt, ms: number, arc: number, done: () => void) {
    cancelAnimationFrame(rafRef.current);
    const start = cornerRef.current;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = ease(t);
      applyCorner({ x: start.x + (to.x - start.x) * e, y: start.y + (to.y - start.y) * e + arc * Math.sin(Math.PI * e) });
      if (t < 1) rafRef.current = requestAnimationFrame(step);
      else done();
    };
    rafRef.current = requestAnimationFrame(step);
  }

  // Put leaf f in the air with its corner at P; it is drawn by the next
  // render, and `then` runs once it is there.
  function begin(f: Flip, mover: Mover, P: Pt, then?: () => void) {
    cancelAnimationFrame(rafRef.current);
    flipRef.current = f;
    moverRef.current = mover;
    cornerRef.current = P;
    afterMount.current = then ?? null;
    setFlip(f);
  }
  useLayoutEffect(() => {
    if (!flip) return;
    applyCorner(cornerRef.current);
    const then = afterMount.current;
    afterMount.current = null;
    then?.();
  }, [flip]);

  // Carry the leaf on over from wherever its corner is, and land.
  function goOver(f: Flip) {
    moverRef.current = "auto";
    if (!f.going) {
      const g = { ...f, going: true };
      flipRef.current = g;
      setFlip(g);
    }
    const { W: pw, H: ph } = geoRef.current;
    const to = f.dir === 1 ? turned(f) : flat(f);
    const from = cornerRef.current;
    const whole = Math.abs(Math.abs(from.x) - pw) < 1 && Math.abs(from.y - to.y) < 1;
    const arc = whole ? (f.corner === "top" ? 1 : -1) * ph * 0.1 : 0;
    const ms = Math.max(220, (TURN_MS * Math.abs(to.x - from.x)) / (2 * pw));
    glide(to, ms, arc, () => land(over(f)));
  }
  // Lay it back down where it was.
  function goBack(f: Flip, ms = 280) {
    moverRef.current = "settle";
    glide(f.dir === 1 ? flat(f) : turned(f), ms, 0, () => land(stay(f)));
  }

  // Turn one page forward (+1) or back (−1).
  function turnBy(dir: 1 | -1) {
    if (pressRef.current?.pulled) return;
    const cur = flipRef.current;
    if (cur) {
      const mover = moverRef.current;
      if ((mover === "peek" || mover === "settle") && cur.dir === dir) return goOver(cur);
      land(mover === "auto" ? over(cur) : stay(cur));
    }
    const at = placeRef.current;
    const next = at + dir;
    if (next < 0 || next > countRef.current) return;
    if (still) return land(next);
    const k = dir === 1 ? at : at - 1;
    const f: Flip = { k, dir, corner: "bottom", hard: k === 0, going: true, id: ++flipId.current };
    begin(f, "auto", dir === 1 ? flat(f) : turned(f), () => goOver(f));
  }

  // ------------------------------------------------------------ hands

  // Where a point on the screen is on the book, from the top of the spine
  // (one page at a time, from the page's left edge).
  function onBook(x: number, y: number) {
    const page = coverRef.current?.getBoundingClientRect();
    if (!page) return null;
    return { x: x - page.left, y: y - page.top, w: page.width, h: page.height };
  }

  function pressStart(x: number, y: number, touch: boolean, target: EventTarget | null) {
    pressRef.current = null;
    if (target instanceof Element && target.closest("a, button")) return;
    if (flipRef.current && moverRef.current === "auto") return;
    const at = onBook(x, y);
    const g = geoRef.current;
    if (!at || !g.W || at.y < 0 || at.y > at.h || at.x > at.w || at.x < (g.single ? 0 : -at.w)) return;
    // The left page (one at a time: its left third) goes back.
    const dir: 1 | -1 = (g.single ? at.x < at.w / 3 : at.x < 0) ? -1 : 1;
    const peek = flipRef.current && moverRef.current === "peek" ? flipRef.current : null;
    const now = performance.now();
    pressRef.current = {
      x,
      y,
      dir,
      corner: peek && peek.dir === dir ? peek.corner : at.y < at.h / 2 ? "top" : "bottom",
      base: null,
      pulled: false,
      touch,
      last: { x, t: now },
      prev: { x, t: now },
    };
  }

  // Returns whether a page is being pulled (a finger's move is then ours).
  function pressMove(x: number, y: number): boolean {
    const p = pressRef.current;
    if (!p) return false;
    const dx = x - p.x;
    const dy = y - p.y;
    p.prev = p.last;
    p.last = { x, t: performance.now() };
    if (!p.pulled) {
      if (Math.abs(dx) < 8 || (p.touch && Math.abs(dx) < Math.abs(dy))) return false;
      const at = placeRef.current;
      const k = p.dir === 1 ? at : at - 1;
      if (k < 0 || k >= countRef.current) {
        pressRef.current = null;
        return false;
      }
      p.pulled = true;
      const cur = flipRef.current;
      if (cur && moverRef.current === "peek" && cur.k === k && cur.dir === p.dir) {
        // pull on from where the peeled corner is
        cancelAnimationFrame(rafRef.current);
        moverRef.current = "hand";
        p.base = { ...cornerRef.current };
      } else {
        if (cur) land(stay(cur));
        const f: Flip = { k, dir: p.dir, corner: p.corner, hard: k === 0, going: false, id: ++flipId.current };
        begin(f, "hand", p.dir === 1 ? flat(f) : turned(f));
      }
    }
    const f = flipRef.current;
    if (!f) return true;
    const base = p.base ?? (f.dir === 1 ? flat(f) : turned(f));
    applyCorner({ x: base.x + dx * 1.6, y: base.y + dy * 0.85 });
    return true;
  }

  function pressEnd() {
    const p = pressRef.current;
    pressRef.current = null;
    if (!p) return;
    if (!p.pulled) return turnBy(p.dir); // a tap
    const f = flipRef.current;
    if (!f) return;
    const { W: pw } = geoRef.current;
    const progress = clamp01((pw - cornerRef.current.x) / (2 * pw));
    const v = (p.last.x - p.prev.x) / Math.max(1, p.last.t - p.prev.t); // px/ms, + rightward
    const going = f.dir === 1 ? progress > 0.32 || v < -0.4 : progress < 0.68 || v > 0.4;
    if (still) return land(going ? over(f) : stay(f));
    if (going) goOver(f);
    else goBack(f);
  }

  function pressCancel() {
    const p = pressRef.current;
    pressRef.current = null;
    const f = flipRef.current;
    if (p?.pulled && f) goBack(f);
  }

  // The mouse near a page's outer corner peels it up a little.
  function hover(x: number, y: number) {
    if (still || pressRef.current) return;
    const cur = flipRef.current;
    const mover = moverRef.current;
    if (cur && mover !== "peek" && mover !== "settle") return;
    const g = geoRef.current;
    const at = onBook(x, y);
    let want: { dir: 1 | -1; corner: Corner } | null = null;
    if (at && g.W) {
      const band = Math.min(at.h * 0.2, 90);
      const edge = Math.min(at.w * 0.16, 80);
      const corner: Corner | null = at.y >= 0 && at.y < band ? "top" : at.y <= at.h && at.y > at.h - band ? "bottom" : null;
      if (corner && at.x <= at.w && at.x > at.w - edge && placeRef.current < countRef.current) want = { dir: 1, corner };
      else if (corner && !g.single && at.x >= -at.w && at.x < -at.w + edge && placeRef.current > 0) want = { dir: -1, corner };
    }
    if (cur && mover === "peek") {
      if (!want || want.dir !== cur.dir || want.corner !== cur.corner) goBack(cur, 220);
      return;
    }
    if (!want || cur) return;
    const k = want.dir === 1 ? placeRef.current : placeRef.current - 1;
    const f: Flip = { k, dir: want.dir, corner: want.corner, hard: k === 0, going: false, id: ++flipId.current };
    const home = want.dir === 1 ? flat(f) : turned(f);
    const lifted = { x: home.x - want.dir * Math.min(g.W * 0.14, 70), y: home.y + (want.corner === "top" ? 1 : -1) * Math.min(g.H * 0.07, 40) };
    begin(f, "peek", home, () => glide(lifted, 260, 0, () => {}));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button === 0) pressStart(e.clientX, e.clientY, false, e.target);
  }
  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    if (!pressRef.current) return hover(e.clientX, e.clientY);
    if (pressMove(e.clientX, e.clientY) && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse") pressEnd();
  }
  function onPointerLeave(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && !pressRef.current) hover(-1e6, -1e6);
  }

  // Fingers: touch events, bound by hand so a sideways pull can stop the
  // page from scrolling (Safari cancels pointer events on a moving finger).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) return pressCancel();
      pressStart(e.touches[0].clientX, e.touches[0].clientY, true, e.target);
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t && pressMove(t.clientX, t.clientY)) e.preventDefault();
    };
    const end = () => pressEnd();
    const cancel = () => pressCancel();
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", cancel);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", cancel);
    };
    // the handlers only touch refs and state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------------------------------------------ opening, closing

  // Fly out from the shelf: start where the book stood, settle here, then open.
  useLayoutEffect(() => {
    if (!box || flown.current) return;
    flown.current = true;
    requestAnimationFrame(() => setShown(true));
    const fly = flyRef.current;
    const cover = coverRef.current;
    if (!fly || !cover || !from || still) {
      openTimer.current = window.setTimeout(() => turnBy(1), still ? 0 : 260);
      return;
    }
    const to = cover.getBoundingClientRect();
    const own = fly.getBoundingClientRect();
    const cx = to.left + to.width / 2;
    const cy = to.top + to.height / 2;
    fly.style.transformOrigin = `${cx - own.left}px ${cy - own.top}px`;
    fly.style.transition = "none";
    fly.style.transform = `translate(${from.left + from.width / 2 - cx}px, ${from.top + from.height / 2 - cy}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    void fly.offsetWidth;
    requestAnimationFrame(() => {
      fly.style.transition = `transform ${FLY_MS}ms cubic-bezier(.2,.8,.25,1)`;
      fly.style.transform = "none";
    });
    openTimer.current = window.setTimeout(() => turnBy(1), FLY_MS + 160);
    // turnBy only reads refs and state setters, so the first one is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [box]);
  useEffect(
    () => () => {
      window.clearTimeout(openTimer.current);
      cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  const close = useCallback(() => {
    setLeaving(true);
    window.setTimeout(onClose, still ? 0 : 230);
  }, [onClose, still]);

  // Keys, focus kept inside, the page behind kept still.
  useEffect(() => {
    const root = document.documentElement;
    const before = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (bar > 0) root.style.paddingRight = `${bar}px`;
    dialogRef.current?.focus({ preventScroll: true });
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") return close();
      if (e.key === "ArrowRight") return turnBy(1);
      if (e.key === "ArrowLeft") return turnBy(-1);
      if (e.key !== "Tab") return;
      const items = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = before.overflow;
      root.style.paddingRight = before.paddingRight;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [close]);

  // Fetch the next pages' pictures before they are needed.
  useEffect(() => {
    if (!W) return;
    const first = single ? Math.max(0, place - 1) : 2 * place;
    for (let i = first; i < Math.min(faces.length, first + 4); i++) {
      const f = faces[i];
      if (f.k !== "pic") continue;
      const p = pictureSrc(f.page.pic.src, f.page.span === 2 ? spreadW : W);
      const img = new Image();
      if (p.sizes) img.sizes = p.sizes;
      if (p.srcSet) img.srcset = p.srcSet;
      img.src = p.src;
    }
  }, [place, faces, single, W, spreadW]);

  // ------------------------------------------------------------ drawing

  // Two at a time: the left and right page of place j (the cover alone
  // while shut). One at a time: page j (the cover at 0).
  const left = (j: number): Unit | null => (j <= 0 ? null : faces[2 * j - 2]);
  const right = (j: number): Unit | null => (j <= 0 ? { k: "cover" } : (faces[2 * j - 1] ?? null));
  const only = (j: number): Unit | null => (j <= 0 ? { k: "cover" } : (faces[j - 1] ?? null));

  // What lies still, and the leaf in the air.
  let staticL: Unit | null = null;
  let staticR: Unit | null;
  let leafFront: Unit | null = null;
  let leafBack: Unit | null = null;
  if (flip && single) {
    staticR = only(flip.k + 1);
    leafFront = only(flip.k);
  } else if (flip) {
    staticL = left(flip.k);
    staticR = right(flip.k + 1);
    leafFront = right(flip.k);
    leafBack = left(flip.k + 1);
  } else if (single) staticR = only(place);
  else {
    staticL = left(place);
    staticR = right(place);
  }
  const target = flip?.going ? over(flip) : place;
  const shut = target === 0;
  const atEnd = target >= count;
  const shift = shut && !single ? -spreadW / 4 : 0;
  const pageNo = target === 0 ? text.open : text.pageOf.replace("{n}", String(target)).replace("{total}", String(count));
  const fade = { opacity: shown && !leaving ? 1 : 0, transition: "opacity 260ms ease" };
  const board = {
    opacity: shut ? 0 : 1,
    transition: still ? "none" : `opacity ${TURN_MS / 2}ms ease ${shut ? 0 : TURN_MS / 3}ms`,
  };

  function face(u: Unit | null, side: "L" | "R", sync = false) {
    if (!u) return null;
    return <PageFace unit={u} side={side} book={book} title={title} locale={locale} text={text} pageW={W} spreadW={spreadW} sync={sync} onAgain={() => land(1)} />;
  }
  const radiusOf = (u: Unit | null, side: "L" | "R") => (u?.k === "cover" ? COVER_RADIUS : side === "L" ? "6px 0 0 6px" : "0 6px 6px 0");

  const leaf = flip && (
    <div
      key={flip.id}
      className="pointer-events-none absolute top-0"
      style={{ left: single ? 0 : "50%", width: W, height: H, zIndex: 3, perspective: flip.hard ? Math.max(1600, W * 4.8) : undefined, perspectiveOrigin: "0 50%" }}
    >
      {flip.hard ? (
        <div ref={hardRef} className="absolute inset-0" style={{ transformOrigin: "0 50%", transformStyle: "preserve-3d" }}>
          <div className="absolute inset-0 overflow-hidden" style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", borderRadius: COVER_RADIUS, boxShadow: "0 18px 40px -16px rgba(0,0,0,.55)" }}>
            {face(leafFront, "R", true)}
            <div ref={hardFrontShadeRef} className="absolute inset-0" style={{ background: `rgb(${INK})`, opacity: 0 }} />
          </div>
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: "rotateY(180deg)", borderRadius: "6px 0 0 6px", background: PAPER }}
          >
            {!single && face(leafBack, "L", true)}
            <div ref={hardBackShadeRef} className="absolute inset-0" style={{ background: `rgb(${INK})`, opacity: 0 }} />
          </div>
        </div>
      ) : (
        <>
          {/* the shadow the lifted page casts on the one below */}
          <div ref={underShadeRef} className="absolute inset-0" />
          {/* the front, still lying flat up to the crease */}
          <div ref={frontRef} className="absolute inset-0 overflow-hidden" style={{ borderRadius: radiusOf(leafFront, "R") }}>
            {face(leafFront, "R", true)}
            <div ref={frontShadeRef} className="absolute inset-0" />
          </div>
          {/* the back, folded over */}
          <div ref={backRef} className="absolute left-0 top-0 overflow-hidden" style={{ width: W, height: H, transformOrigin: "0 0", borderRadius: "6px 0 0 6px", background: PAPER }}>
            {!single && face(leafBack, "L", true)}
            <div ref={backShadeRef} className="absolute inset-0" />
          </div>
        </>
      )}
    </div>
  );

  return createPortal(
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="fixed inset-0 z-[1000] flex flex-col outline-none" style={{ color: "#fff7ea" }}>
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(120% 90% at 50% 45%, rgba(48,35,24,.8), rgba(18,13,9,.92))", backdropFilter: "blur(5px)", WebkitBackdropFilter: "blur(5px)", ...fade }}
        onClick={close}
        aria-hidden
      />

      <header className="relative flex flex-none items-center gap-3 px-4 sm:px-6 h-14 sm:h-16" style={fade}>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] sm:text-[19px]" style={{ fontFamily: "var(--font-heading)" }}>
            {title}
          </div>
          <div className="truncate text-[12px] sm:text-[13px]" style={{ color: "rgba(255,247,234,.72)" }}>
            {text.hint}
          </div>
        </div>
        <button type="button" onClick={close} className="fk-viewer-btn fk-viewer-round flex-none" aria-label={text.close}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div
        ref={stageRef}
        className="relative flex min-h-0 flex-1 select-none items-center justify-center"
        style={{ touchAction: "pan-y" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={pressCancel}
        onPointerLeave={onPointerLeave}
      >
        {box && (
          <div ref={flyRef} style={{ opacity: leaving ? 0 : 1, scale: leaving ? "0.94" : "1", transition: "opacity 220ms ease, scale 220ms ease" }}>
            {single ? (
              <div className="relative" style={{ width: W, height: H }}>
                {/* the hardcover board round the page, once it is open */}
                <div
                  className="absolute"
                  style={{ inset: "-1.6% -2% -1.6% -2.8%", borderRadius: 8, background: "linear-gradient(90deg, #553826, #835a3d 7%, #6a4631)", boxShadow: "0 30px 56px -22px rgba(0,0,0,.65)", ...board }}
                  aria-hidden
                />
                <div
                  ref={coverRef}
                  className="absolute inset-0 overflow-hidden"
                  style={{ borderRadius: radiusOf(staticR, "R"), boxShadow: staticR?.k === "cover" ? COVER_SHADOW : EDGE_R, cursor: "pointer" }}
                >
                  {face(staticR, "R")}
                </div>
                {leaf}
              </div>
            ) : (
              <div
                className="relative"
                style={{
                  width: spreadW,
                  height: H,
                  transform: `translateX(${shift}px)`,
                  transition: still ? "none" : `transform ${TURN_MS}ms cubic-bezier(.45,.05,.3,1)`,
                }}
              >
                {/* the hardcover boards behind the pages, once it is open */}
                <div
                  className="absolute"
                  style={{
                    inset: "-1.8% -1.3%",
                    borderRadius: 9,
                    background: "linear-gradient(90deg, #6a4631, #835a3d 48.5%, #553826 50%, #835a3d 51.5%, #6a4631)",
                    boxShadow: "0 34px 60px -22px rgba(0,0,0,.65)",
                    ...board,
                  }}
                  aria-hidden
                />
                <div
                  className="absolute left-0 top-0 h-full overflow-hidden"
                  style={{ width: "50%", borderRadius: "6px 0 0 6px", boxShadow: staticL ? EDGE_L : "none", cursor: place > 0 ? "pointer" : undefined }}
                >
                  {face(staticL, "L")}
                </div>
                {/* the right page — the cover, while the book is shut */}
                <div
                  ref={coverRef}
                  className="absolute top-0 h-full overflow-hidden"
                  style={{
                    left: "50%",
                    width: "50%",
                    borderRadius: radiusOf(staticR, "R"),
                    boxShadow: staticR?.k === "cover" ? COVER_SHADOW : EDGE_R,
                    cursor: place < count ? "pointer" : undefined,
                  }}
                >
                  {face(staticR, "R")}
                </div>
                {leaf}
              </div>
            )}
          </div>
        )}
      </div>

      <footer className="relative flex h-16 flex-none items-center justify-center gap-2 px-3 sm:h-[76px] sm:gap-3 sm:px-6" style={fade}>
        <button type="button" className="fk-viewer-btn" onClick={() => turnBy(-1)} disabled={target <= 0} aria-label={text.prev}>
          <span aria-hidden>←</span>
          <span className="hidden sm:inline">{text.prev}</span>
        </button>
        <div className="min-w-[84px] text-center text-[14px] tabular-nums" style={{ color: "rgba(255,247,234,.88)" }} aria-live="polite">
          {pageNo}
        </div>
        <button type="button" className="fk-viewer-btn" onClick={() => turnBy(1)} disabled={atEnd} aria-label={text.next}>
          <span className="hidden sm:inline">{text.next}</span>
          <span aria-hidden>→</span>
        </button>
        {/* (on a phone it is on the last page instead; .fk-viewer-btn sets its
            own display, so the wrapper is what hides it) */}
        <div className="absolute right-6 hidden md:block">
          <Link href={projectPath(book.projectId)} className="fk-viewer-btn fk-viewer-btn-light">
            {text.seeProject} →
          </Link>
        </div>
      </footer>
    </div>,
    document.body,
  );
}

// One side of a leaf: a picture (or its half of a spread), the cover, the
// endpaper, the title page or the last page — with the fold's shadow along
// the spine. `sync`: decode its picture at once (a leaf that has just been
// put in the air must not show blank for a frame). A face lets touches
// through to the page under it (bar its link and button): the face under a
// finger is swapped when a pull begins, and a finger whose element leaves
// the page is lost to the book (its moves no longer reach the stage).
function PageFace({
  unit,
  side,
  book,
  title,
  locale,
  text,
  pageW,
  spreadW,
  sync,
  onAgain,
}: {
  unit: Unit;
  side: "L" | "R";
  book: ShelfBook;
  title: string;
  locale: "vi" | "en";
  text: ViewerText;
  pageW: number;
  spreadW: number;
  sync: boolean;
  onAgain: () => void;
}) {
  const decoding = sync ? "sync" : "async";
  if (unit.k === "cover") {
    return (
      <div className="pointer-events-none absolute inset-0" style={{ background: "#efe6d8" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img {...pictureSrc(book.cover.src, pageW)} alt={title} decoding={decoding} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
        <span className="absolute inset-y-0 left-0" style={{ width: "5%", background: "linear-gradient(90deg, rgba(0,0,0,.3), rgba(255,255,255,.22) 38%, rgba(0,0,0,.14) 62%, transparent)" }} aria-hidden />
      </div>
    );
  }

  const gutter = `linear-gradient(${side === "L" ? 270 : 90}deg, rgba(70,45,20,.3), rgba(70,45,20,.1) 5%, rgba(70,45,20,0) 13%)`;
  let body: ReactNode = null;
  if (unit.k === "pic") {
    const { pic, span, fit } = unit.page;
    const img = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        {...pictureSrc(pic.src, span === 2 ? spreadW : pageW)}
        alt=""
        decoding={decoding}
        className="absolute inset-0 h-full w-full"
        style={{
          objectFit: fit,
          padding: fit === "contain" ? (span === 2 ? "3.5% 3%" : "7% 6%") : 0,
          filter: fit === "contain" ? "drop-shadow(0 3px 6px rgba(60,40,20,.22))" : undefined,
        }}
        draggable={false}
      />
    );
    body =
      span === 2 ? (
        <div className="absolute top-0 h-full" style={{ width: "200%", left: unit.half === "L" ? 0 : "-100%" }}>
          {img}
        </div>
      ) : (
        img
      );
  } else if (unit.k === "endpaper") {
    body = <div className="fk-endpaper absolute inset-0" />;
  } else if (unit.k === "blank") {
    body = (
      <div className="absolute inset-0 flex items-center justify-center">
        <svg width="16%" viewBox="0 0 24 24" aria-hidden>
          <path d="M12 1.5 C 13 8, 16 11, 22.5 12 C 16 13, 13 16, 12 22.5 C 11 16, 8 13, 1.5 12 C 8 11, 11 8, 12 1.5 Z" fill="#f3c9a8" />
        </svg>
      </div>
    );
  } else if (unit.k === "title") {
    body = (
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ containerType: "size", padding: "9% 10%", color: "#3b2a1d" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/funti-mascot-128.webp" alt="" style={{ width: "min(22cqw, 24cqh)", marginBottom: "3cqh" }} draggable={false} />
        <div style={{ fontFamily: "var(--font-heading)", fontSize: "min(8cqw, 10cqh)", lineHeight: 1.12, textWrap: "balance" }}>{title}</div>
        <p className="line-clamp-4" style={{ marginTop: "3.5cqh", fontSize: "max(10px, min(3.6cqw, 4.4cqh))", lineHeight: 1.45, color: "#6b5644", textWrap: "pretty" }}>
          {book.blurb[locale]}
        </p>
        <div style={{ marginTop: "4.5cqh", fontSize: "max(9px, min(2.9cqw, 3.6cqh))", letterSpacing: ".08em", fontWeight: 700, color: "#c0622b" }}>{text.illustrated}</div>
      </div>
    );
  } else if (unit.k === "end") {
    body = (
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ containerType: "size", padding: "9% 10%", color: "#3b2a1d" }}>
        <div style={{ fontFamily: "var(--font-heading)", fontSize: "min(14cqw, 17cqh)", lineHeight: 1, color: "#e8692e" }}>{text.theEnd}</div>
        <p style={{ marginTop: "4cqh", fontSize: "max(10px, min(4cqw, 5cqh))", lineHeight: 1.4, color: "#6b5644", textWrap: "balance" }}>{text.thanks}</p>
        <div className="flex flex-col items-center" style={{ marginTop: "6cqh", gap: "3cqh" }}>
          <Link
            href={projectPath(book.projectId)}
            className="pointer-events-auto inline-flex items-center rounded-full font-bold"
            style={{ background: "#ff7a3d", color: "#fff", padding: "max(6px, 2.2cqh) max(12px, 5cqw)", fontSize: "max(11px, min(3.8cqw, 4.6cqh))" }}
          >
            {text.seeProject} →
          </Link>
          <button type="button" onClick={onAgain} className="pointer-events-auto underline underline-offset-4" style={{ fontSize: "max(10px, min(3.4cqw, 4.2cqh))", color: "#8a6a50" }}>
            {text.again}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0" style={{ background: PAPER }}>
      {body}
      <span className="pointer-events-none absolute inset-0" style={{ background: gutter }} aria-hidden />
    </div>
  );
}
