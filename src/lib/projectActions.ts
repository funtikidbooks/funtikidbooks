// Small rules behind the project viewer's Thích / Chia sẻ buttons and how
// it lays out a write-up — kept here, free of React, so tests can run them.

// Projects that have a page of their own (content in lib/caseStudies.ts).
// Only the addresses live here, so any link to a project can point at its
// page without loading what is on it.
export const CASE_STUDY_SLUGS: Readonly<Record<string, string>> = {
  "693127be-e056-49a0-8773-f622cb3ed920": "princess-and-the-frog",
  "cffda9ac-eb81-495a-b72b-d28e4512918d": "freddie-the-fox-cub",
};

export function caseStudyPath(projectId: string): string | null {
  const slug = CASE_STUDY_SLUGS[projectId];
  return slug ? `/du-an/${slug}` : null;
}

// The address a project opens at: its own page if it has one, otherwise
// the Dự án page, straight onto it.
export function projectPath(projectId: string): string {
  return caseStudyPath(projectId) ?? `/du-an?p=${encodeURIComponent(projectId)}`;
}

// Pictures in a write-up load as they come into view: some write-ups hold
// dozens of full-size boards (Bà Ngoại Trên Mây's add up to about 60 MB).
export function lazyImages(html: string): string {
  return html.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"');
}

// The first picture in a write-up, if any. 51 of the 55 projects start
// their write-up with the cover again, so the viewer shows it only once.
export function firstImageSrc(html: string | null | undefined): string | null {
  const m = /<img\b[^>]*\bsrc="([^"]+)"/i.exec(html ?? "");
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

// The words of a bit of HTML, for comparing two texts.
export function textOf(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// 52 of the 55 write-ups are the description again, word for word, then
// the pictures — the viewer then shows the description only once.
export function repeatsDescription(content: string | null | undefined, description: string | null | undefined): boolean {
  const d = textOf(description);
  return !!d && textOf(content).includes(d);
}

// A long presentation board (some are 1400 × 8600) is read by scrolling;
// everything else is shrunk to fit the screen.
export function isTallPicture(width: number, height: number): boolean {
  return width > 0 && height / width > 1.6;
}

// Likes a visitor gave, remembered in this browser as a JSON list of ids.
export function parseLikedIds(raw: string | null | undefined): Set<string> {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function withLike(ids: Set<string>, projectId: string, liked: boolean): Set<string> {
  const next = new Set(ids);
  if (liked) next.add(projectId);
  else next.delete(projectId);
  return next;
}

// Phones and tablets get their own share sheet (Zalo, Messenger, Mail…);
// a computer copies the link, which is what people do there anyway.
export function shareMode(canShare: boolean, coarsePointer: boolean): "sheet" | "copy" {
  return canShare && coarsePointer ? "sheet" : "copy";
}
