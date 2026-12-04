"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Book3DStatic } from "@/components/site/Book3DStatic";
import { shelfImage, shortTitle, type ShelfBook } from "@/lib/bookshelf";
import { projectPath } from "@/lib/projectActions";
import { bookWidth, pickRows, rowOptions } from "@/lib/shelfRows";
import { useNearViewport } from "@/lib/useNearViewport";

// The Funti bookshelf: every book the studio drew, standing in rows, all
// turned the same way (the spine towards you) and each tucked behind the
// next one, as books stand on a shelf. Pointed at, a book comes out of its
// row and turns to face you, its neighbours making room, and its title
// shows. A book is a link to its project page (so it still works without
// script, and a middle-click opens the page); a plain click takes it out
// and opens it (BookViewer). Wide and square books stand on the top rows,
// tall ones on rows of their own below, so every row is of one shape. The
// rows are worked out for the shelf's width (rowOptions, pickRows): as few
// as keep the books a good size; the 3D books are only drawn once the shelf
// comes near the screen.

// How much of a book the next one stands over, and how far they are turned.
export const SHELF_OVERLAP = 0.4;
export const SHELF_TURN = 26;

// Which rows a book stands on: wide books first, then square ones (the two
// share the top rows), then tall ones below. Within each, the shelf's order.
function shapeOf(b: ShelfBook) {
  const a = b.cover.w / b.cover.h;
  return a >= 1.1 ? 0 : a >= 0.9 ? 1 : 2;
}

// How tall the tallest books should be on a shelf this wide (px).
function goodHeight(width: number) {
  return Math.min(270, Math.max(130, 0.09 * width + 105));
}

export function Bookshelf({
  books,
  openLabel,
  out,
  back,
  onOpen,
}: {
  books: ShelfBook[];
  openLabel: string;
  out: string | null;
  back: string | null;
  onOpen: (book: ShelfBook, el: HTMLElement) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, "700px") !== null;
  // Until it is measured (on the server), a computer's width.
  const [width, setWidth] = useState(1200);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ordered = useMemo(() => [...books].sort((x, y) => shapeOf(x) - shapeOf(y)), [books]);
  const widths = useMemo(() => ordered.map((b) => bookWidth(b.cover.w / b.cover.h)), [ordered]);
  const options = useMemo(() => {
    const tall = ordered.findIndex((b) => shapeOf(b) === 2);
    const cut = tall < 0 ? ordered.length : tall;
    return rowOptions([widths.slice(0, cut), widths.slice(cut)], SHELF_OVERLAP);
  }, [ordered, widths]);
  const layout = useMemo(() => {
    const t = goodHeight(width);
    return pickRows(options, width, t, t * 1.15);
  }, [options, width]);

  function click(e: MouseEvent<HTMLAnchorElement>, b: ShelfBook) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpen(b, e.currentTarget);
  }

  return (
    <div ref={ref} className="fk-rows" style={{ ["--u" as string]: `${layout.unit.toFixed(1)}px`, ["--ry" as string]: `${SHELF_TURN}deg` } as CSSProperties}>
      {layout.rows.map((row) => (
        <div key={row[0]} className="fk-row">
          {row.map((i, j) => {
            const b = ordered[i];
            const title = shortTitle(b.title);
            return (
              <a
                key={b.slug}
                href={projectPath(b.projectId)}
                className="fk-shelf-book"
                data-out={out === b.slug || undefined}
                data-back={back === b.slug || undefined}
                style={{
                  width: `calc(var(--u) * ${widths[i].toFixed(4)})`,
                  marginLeft: j ? `calc(var(--u) * ${(-SHELF_OVERLAP * widths[row[j - 1]]).toFixed(4)})` : undefined,
                }}
                onClick={(e) => click(e, b)}
                aria-label={`${openLabel}: ${title}`}
              >
                <span className="fk-shelf-tag" aria-hidden>
                  {title}
                </span>
                <span className="fk-book-shadow" aria-hidden />
                <span className="fk-lift">
                  {near ? (
                    <Book3DStatic src={shelfImage(b.cover.src, 480)} w={b.cover.w} h={b.cover.h} alt={title} />
                  ) : (
                    <span className="block" style={{ aspectRatio: `${b.cover.w} / ${b.cover.h}` }} />
                  )}
                </span>
              </a>
            );
          })}
        </div>
      ))}
    </div>
  );
}
