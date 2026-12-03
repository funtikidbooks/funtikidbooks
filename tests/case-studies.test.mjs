// The projects' own pages: the rules that lay a page out, and every page
// made from a project's pictures (src/lib/case-studies/*.json).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { genreOf, isBook, pageSections, pickMore, SECTIONS, STEP_KEYS, stepTag, thumbRatio } from "../src/lib/caseStudyRules.ts";
import { CASE_STUDY_SLUGS, isTallPicture } from "../src/lib/projectActions.ts";

const DIR = new URL("../src/lib/case-studies/", import.meta.url);
const PUBLIC = new URL("../public/", import.meta.url);
const pages = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ file: f, ...JSON.parse(readFileSync(new URL(f, DIR), "utf8")) }));

const PRINCESS_STEPS = [
  { step: "characters", anchor: "nhan-vat" },
  { step: "layout", anchor: "bo-cuc" },
  { step: "sketch", anchor: "phac-thao" },
  { step: "colour", anchor: "phac-thao" },
  { step: "lettering", anchor: "thanh-sach" },
  { step: "print", anchor: "thanh-sach" },
];

test("each part of the page carries the steps that open it", () => {
  assert.deepEqual(stepTag(PRINCESS_STEPS, "nhan-vat"), { n: "1", steps: ["characters"] });
  assert.deepEqual(stepTag(PRINCESS_STEPS, "phac-thao"), { n: "3–4", steps: ["sketch", "colour"] });
  assert.deepEqual(stepTag(PRINCESS_STEPS, "thanh-sach"), { n: "5–6", steps: ["lettering", "print"] });
  assert.equal(stepTag(PRINCESS_STEPS, "trang-sach"), null, "no step opens the inside pages");
  const apart = [...PRINCESS_STEPS.slice(0, 2), { step: "final", anchor: "nhan-vat" }];
  assert.equal(stepTag(apart, "nhan-vat").n, "1, 3", "steps that aren't next to each other");
  assert.equal(stepTag(PRINCESS_STEPS.slice(0, 2), "nhan-vat"), null, "two steps are not a strip");
  assert.equal(stepTag(undefined, "nhan-vat"), null);
});

test("parts take turns on the darker band, so two never run together", () => {
  const all = { characters: 1, roughs: 1, compare: 1, details: 1, spreads: 1, printed: 1 };
  assert.deepEqual(
    pageSections(all).map((s) => [s.key, s.band]),
    [["characters", true], ["roughs", false], ["compare", true], ["details", false], ["spreads", true], ["printed", false]],
  );
  assert.deepEqual(
    pageSections({ spreads: 1, printed: 1 }).map((s) => [s.anchor, s.band]),
    [["trang-sach", true], ["thanh-sach", false]],
  );
  assert.deepEqual(pageSections({}), []);
});

test("strip thumbnails keep their shape within reason", () => {
  assert.equal(thumbRatio(1400, 875), 1.6);
  assert.equal(thumbRatio(1400, 8631), 0.62, "a long board isn't a sliver");
  assert.equal(thumbRatio(4724, 1000), 1.9);
});

test("the three other projects: the same kind first, the most viewed first", () => {
  const ps = [
    { id: "self", tag: "Sách tranh", view_count: 99, art: true },
    { id: "a", tag: "Character Design", view_count: 50, art: true },
    { id: "b", tag: "Sách tranh", view_count: 3, art: true },
    { id: "c", tag: "Sách tranh", view_count: 30, art: false },
    { id: "d", tag: "Sách tranh", view_count: 20, art: true },
    { id: "e", tag: "Sự kiện & Lễ", view_count: 10, art: true },
  ];
  assert.deepEqual(
    pickMore("self", "Sách tranh", ps, (p) => p.art).map((p) => p.id),
    ["d", "b", "a"],
  );
});

test("books end on a book, other work on a project", () => {
  assert.equal(isBook("Sách truyện"), true);
  assert.equal(isBook("Character Design"), false);
  assert.equal(genreOf("Sách giáo dục"), "Sách giáo dục thiếu nhi");
  assert.equal(genreOf("Something new"), "Minh hoạ thiếu nhi");
});

test("every published project has a page, at one address", () => {
  const slugs = Object.values(CASE_STUDY_SLUGS);
  assert.equal(new Set(slugs).size, slugs.length, "two pages can't share an address");
  for (const p of pages) {
    assert.equal(p.file, `${p.slug}.json`, `${p.file}: named after its address`);
    assert.equal(CASE_STUDY_SLUGS[p.projectId], p.slug, `${p.slug}: listed in CASE_STUDY_SLUGS`);
  }
  assert.equal(pages.length + 2, slugs.length, "the JSON pages plus Princess and Freddie");
  const index = readFileSync(new URL("index.ts", DIR), "utf8");
  for (const p of pages) assert.ok(index.includes(`"./${p.slug}.json"`), `${p.slug}: listed in case-studies/index.ts`);
});

const both = (x) => !!x && typeof x.vi === "string" && typeof x.en === "string" && x.vi.trim() !== "" && x.en.trim() !== "";
const SUPABASE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//;

function checkPic(slug, where, p) {
  assert.ok(p && p.w > 0 && p.h > 0, `${slug} ${where}: a picture with its size`);
  assert.ok(!/\.gif$/i.test(p.src), `${slug} ${where}: no GIFs`);
  if (p.src.startsWith("/case-studies/")) {
    assert.ok(existsSync(new URL(p.src.slice(1), PUBLIC)), `${slug} ${where}: ${p.src} is in public/`);
    assert.ok(existsSync(new URL(p.src.slice(1).replace(/\.jpg$/, ".sm.jpg"), PUBLIC)), `${slug} ${where}: ${p.src} has its .sm.jpg`);
  } else assert.match(p.src, SUPABASE, `${slug} ${where}: one of the project's uploads`);
}

test("every page says everything in both languages, and every picture is there", () => {
  for (const p of pages) {
    const s = p.slug;
    assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(p.title && !p.title.includes("|"), `${s}: a title without "| …"`);
    assert.ok(p.seoTitle.length <= 70, `${s}: seoTitle fits a search result`);
    assert.ok(p.seoDescription.length >= 90 && p.seoDescription.length <= 175, `${s}: seoDescription ${p.seoDescription.length}`);
    for (const k of ["kicker", "lede"]) assert.ok(both(p[k]), `${s}: ${k}`);
    assert.ok(p.facts.length >= 2 && p.facts.length <= 3 && p.facts.every((f) => both(f.label) && both(f.value)), `${s}: facts`);
    assert.ok(["book", "art"].includes(p.coverStyle), `${s}: coverStyle`);
    checkPic(s, "cover", p.cover);
    assert.ok(!isTallPicture(p.cover.w, p.cover.h), `${s}: the cover isn't a long board`);
    checkPic(s, "shareImage", p.shareImage);
    assert.match(p.updated, /^\d{4}-\d{2}-\d{2}$/);

    const present = SECTIONS.filter((x) => p[x.key]);
    for (const { key } of present) {
      const sec = p[key];
      assert.ok(both(sec.title) && both(sec.body), `${s} ${key}: title and body`);
      for (const [i, pic] of (sec.pics ?? [sec.pic, sec.sketch, sec.color].filter(Boolean)).entries()) checkPic(s, `${key} ${i}`, pic);
    }
    if (p.compare) assert.deepEqual([p.compare.sketch.w, p.compare.sketch.h], [p.compare.color.w, p.compare.color.h], `${s}: sketch and colour line up`);

    assert.equal(!!p.journey, !!p.journeyTitle, `${s}: a strip has its title`);
    if (p.journey) {
      assert.ok(p.journey.length >= 3 && p.journey.length <= 7, `${s}: 3–7 steps`);
      assert.ok(both(p.journeyTitle), `${s}: journeyTitle`);
      for (const [i, st] of p.journey.entries()) {
        assert.ok(STEP_KEYS.includes(st.step), `${s} step ${i}: ${st.step}`);
        assert.ok(present.some((x) => x.anchor === st.anchor), `${s} step ${i}: opens a part that is there`);
        checkPic(s, `step ${i}`, st.pic);
      }
    }
  }
});
