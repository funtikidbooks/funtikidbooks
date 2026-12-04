// The Funti bookshelf on the home page: the books, and the pictures to leaf
// through once one is opened. Types and small helpers only, safe for the
// browser; the list itself is built on the server (bookshelfData.ts), so
// the home page ships just what the shelf shows.
import { resizedUrl } from "./imageTransform";

export type ShelfPic = { src: string; w: number; h: number };

// One picture inside the book: on one page, or across both pages of a
// spread. "cover" fills its place (cut by a few % at most); "contain" sits
// on the paper with a margin round it, so nothing of it is lost.
export type ShelfPage = { pic: ShelfPic; span: 1 | 2; fit: "cover" | "contain" };

export type ShelfBook = {
  slug: string;
  projectId: string;
  title: string;
  cover: ShelfPic;
  pages: ShelfPage[];
  // A sentence about the book for its title page.
  blurb: { vi: string; en: string };
};

// Where a picture goes in a book whose pages have the cover's proportions
// (a = width / height): on the shape it fills most — one page or a whole
// spread. Filling almost all of it (≥ 94%), it is cut to fit; otherwise it
// keeps its margins.
export function placePage(pic: ShelfPic, a: number): ShelfPage {
  const r = pic.w / pic.h;
  const fill = (box: number) => Math.min(r / box, box / r);
  const one = fill(a);
  const two = fill(2 * a);
  return { pic, span: two > one ? 2 : 1, fit: Math.max(one, two) >= 0.94 ? "cover" : "contain" };
}

// A picture at about `width` px: Supabase uploads are resized on the way
// out; the crops cut for the project pages have a small copy beside them.
export function shelfImage(src: string, width: number): string {
  if (src.startsWith("/case-studies/")) return width <= 480 ? src.replace(/\.jpg$/, ".sm.jpg") : src;
  return resizedUrl(src, width) ?? src;
}

// "Title | Coverbook Illustration" → "Title".
export const shortTitle = (t: string) => t.split(" | ")[0];
