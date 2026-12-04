// The books on the home page's Funti bookshelf, built on the server: every
// project whose page shows its cover as a book, plus Momo & Dodo, the book
// the site has every page of. Each comes with the pictures to leaf through:
// its inside spreads first; a project with few of them is filled out with
// its colour art, close-ups, printed copies, then characters and sketches.
import { BOOK_DEMO_PAGES } from "./bookDemo";
import { CASE_STUDIES, type CaseStudy, type Pic } from "./caseStudies";
import { placePage, type ShelfBook } from "./bookshelf";

const MOMO_SLUG = "the-adventures-of-momo-and-dodo";
// Momo & Dodo's pages: 8 × 11, already cut into single pages.
const MOMO_PAGE = { w: 800, h: 1100 };
const MOST = 12;

// The first sentence of a text, never much past `max` letters.
function firstSentence(text: string, max = 190): string {
  const m = text.match(/^[\s\S]*?[.!?…](?=\s|$)/);
  let out = (m ? m[0] : text).trim();
  if (out.length > max) out = `${out.slice(0, out.lastIndexOf(" ", max))}…`;
  return out;
}

function insidePictures(c: CaseStudy): Pic[] {
  const seen = new Set([c.cover.src]);
  const out: Pic[] = [];
  const add = (p?: Pic) => {
    if (!p || seen.has(p.src)) return;
    seen.add(p.src);
    out.push(p);
  };
  c.spreads?.pics.forEach(add);
  if (out.length < 4) {
    add(c.compare?.color);
    add(c.details?.pic);
    c.printed?.pics.forEach(add);
  }
  if (out.length < 4) {
    c.characters?.pics.forEach(add);
    c.roughs?.pics.forEach(add);
  }
  return out.slice(0, MOST);
}

function book(c: CaseStudy, cover: Pic, pics: Pic[]): ShelfBook {
  const a = cover.w / cover.h;
  return {
    slug: c.slug,
    projectId: c.projectId,
    title: c.title,
    cover: { src: cover.src, w: cover.w, h: cover.h },
    pages: pics.map((p) => placePage({ src: p.src, w: p.w, h: p.h }, a)),
    blurb: { vi: firstSentence(c.lede.vi), en: firstSentence(c.lede.en) },
  };
}

// The shelf, for the projects that are published: Momo & Dodo first (the
// whole book), then the books with real inside pages, then the rest — each
// group in the order of the Dự án page.
export function shelfBooks(publishedIds: Set<string>): ShelfBook[] {
  const out: ShelfBook[] = [];
  const momo = CASE_STUDIES.find((c) => c.slug === MOMO_SLUG);
  if (momo && publishedIds.has(momo.projectId)) {
    const [front, ...rest] = BOOK_DEMO_PAGES;
    out.push(book(momo, { src: front, ...MOMO_PAGE }, rest.map((src) => ({ src, ...MOMO_PAGE }))));
  }
  const books = CASE_STUDIES.filter((c) => c.coverStyle === "book" && c.slug !== MOMO_SLUG && publishedIds.has(c.projectId)).map((c) =>
    book(c, c.cover, insidePictures(c)),
  );
  const full = (b: ShelfBook) => b.pages.filter((p) => p.fit === "cover").length >= 3;
  return [...out, ...books.filter(full), ...books.filter((b) => !full(b))];
}
