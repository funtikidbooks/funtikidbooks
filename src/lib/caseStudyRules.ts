// What a project's own page shows, worked out from its data alone — free
// of React and of imports, so tests can run it: the making steps, which
// steps each part of the page belongs to, which parts sit on the darker
// band, and the three other projects at the end.

// The making steps the strip under the cover can show, in the order they
// usually happen (their names: t.caseStudy.steps).
export const STEP_KEYS = ["concept", "characters", "layout", "storyboard", "sketch", "colour", "pages", "lettering", "cover", "final", "print"] as const;
export type StepKey = (typeof STEP_KEYS)[number];

// The parts of a page, in page order, and their address on it (#nhan-vat…).
export const SECTIONS = [
  { key: "characters", anchor: "nhan-vat" },
  { key: "roughs", anchor: "bo-cuc" },
  { key: "compare", anchor: "phac-thao" },
  { key: "details", anchor: "chi-tiet" },
  { key: "spreads", anchor: "trang-sach" },
  { key: "printed", anchor: "thanh-sach" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];
export type Anchor = (typeof SECTIONS)[number]["anchor"];

export type JourneyStep = { step: StepKey; anchor: Anchor };

// The strip shows only from three steps up: fewer isn't a journey.
export const MIN_JOURNEY = 3;

// The parts a page has, in page order. Every other one sits on the darker
// band with wavy edges, starting with the first, so two never run together.
export function pageSections(study: Partial<Record<SectionKey, unknown>>): { key: SectionKey; anchor: Anchor; band: boolean }[] {
  return SECTIONS.filter((s) => study[s.key]).map((s, i) => ({ key: s.key, anchor: s.anchor, band: i % 2 === 0 }));
}

// The small tag over a part of the page: the numbers of the steps that
// open it ("3–4") and their keys, for "Phác thảo → Lên màu". null when no
// step points there, or when the page has no strip.
export function stepTag(journey: JourneyStep[] | undefined, anchor: Anchor): { n: string; steps: StepKey[] } | null {
  if (!journey || journey.length < MIN_JOURNEY) return null;
  const hits = journey.flatMap((s, i) => (s.anchor === anchor ? [{ n: i + 1, step: s.step }] : []));
  if (!hits.length) return null;
  const first = hits[0].n;
  const last = hits[hits.length - 1].n;
  const n = hits.length === 1 ? String(first) : last - first === hits.length - 1 ? `${first}–${last}` : hits.map((h) => h.n).join(", ");
  return { n, steps: hits.map((h) => h.step) };
}

// A strip thumbnail keeps its picture's shape, within reason: a long
// board would otherwise be a sliver.
export function thumbRatio(w: number, h: number): number {
  return Math.min(1.9, Math.max(0.62, w / h));
}

// Books end on "Want a book like this one?"; character design, events and
// merchandise on "a project like this".
export function isBook(category: string): boolean {
  return category.startsWith("Sách");
}

// schema.org's genre for a project's category.
const GENRES: Record<string, string> = {
  "Sách tranh": "Sách tranh thiếu nhi",
  "Sách truyện": "Sách truyện thiếu nhi",
  "Sách giáo dục": "Sách giáo dục thiếu nhi",
  "Character Design": "Thiết kế nhân vật",
  "Product & Merch": "Thiết kế sản phẩm",
  "Sự kiện & Lễ": "Minh hoạ sự kiện",
};
export function genreOf(category: string): string {
  return GENRES[category] ?? "Minh hoạ thiếu nhi";
}

// Three other projects for the end of a page: the most viewed of the same
// kind first, then the most viewed of the rest. Projects with no picture
// to show are skipped.
export function pickMore<T extends { id: string; tag: string; view_count: number }>(selfId: string, category: string, projects: T[], hasArt: (p: T) => boolean, n = 3): T[] {
  const others = projects.filter((p) => p.id !== selfId && hasArt(p)).sort((a, b) => b.view_count - a.view_count);
  return [...others.filter((p) => p.tag === category), ...others.filter((p) => p.tag !== category)].slice(0, n);
}
