// The project viewer: Thích / Chia sẻ, and showing a write-up's cover and
// description only once.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CASE_STUDY_SLUGS,
  caseStudyPath,
  firstImageSrc,
  isTallPicture,
  lazyImages,
  parseLikedIds,
  projectPath,
  repeatsDescription,
  shareMode,
  textOf,
  withLike,
} from "../src/lib/projectActions.ts";

const COVER = "https://x.supabase.co/storage/v1/object/public/site-content/projects/b3870d1c.jpg";

test("a project without a page yet opens the Dự án page straight onto it", () => {
  // e.g. one just added in the editor
  assert.equal(projectPath("00000000-0000-4000-8000-000000000000"), "/du-an?p=00000000-0000-4000-8000-000000000000");
  assert.equal(caseStudyPath("00000000-0000-4000-8000-000000000000"), null);
});

test("a book with a page of its own opens that page", () => {
  assert.equal(projectPath("693127be-e056-49a0-8773-f622cb3ed920"), "/du-an/princess-and-the-frog");
  assert.equal(projectPath("cffda9ac-eb81-495a-b72b-d28e4512918d"), "/du-an/freddie-the-fox-cub");
  const slugs = Object.values(CASE_STUDY_SLUGS);
  assert.equal(new Set(slugs).size, slugs.length, "two books can't share an address");
  for (const s of slugs) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${s}: lower case, words joined by -`);
});

test("pictures in a write-up load as they come into view", () => {
  assert.equal(lazyImages('<p>a</p><img class="rte-image" src="x.jpg">'), '<p>a</p><img loading="lazy" decoding="async" class="rte-image" src="x.jpg">');
  assert.equal(lazyImages('<IMG SRC="a.png">'), '<img loading="lazy" decoding="async" SRC="a.png">');
  assert.equal(lazyImages('<img loading="eager" src="x.jpg">'), '<img loading="eager" src="x.jpg">', "one already set is kept");
  assert.equal(lazyImages("<p>no pictures, an <imgur> word</p>"), "<p>no pictures, an <imgur> word</p>");
});

test("the first picture of a write-up, as the editor saves it", () => {
  const html = `<p>Minh hoạ bìa sách.</p>\n<img class="rte-image" src="${COVER}" alt="Princess">\n<img class="rte-image" src="https://x/2.jpg" alt="">`;
  assert.equal(firstImageSrc(html), COVER);
  assert.equal(firstImageSrc('<IMG SRC="a.png">'), "a.png", "older HTML in capitals");
  assert.equal(firstImageSrc('<img alt="x" src="https://x/a.jpg?w=1&amp;h=2">'), "https://x/a.jpg?w=1&h=2");
  assert.equal(firstImageSrc("<p>no pictures</p>"), null);
  assert.equal(firstImageSrc(null), null);
});

test("a write-up that is the description again, word for word", () => {
  const description = "Minh hoạ bìa sách cho câu chuyện cổ tích Công chúa và Hoàng tử Ếch.";
  const content = `<p>Minh hoạ bìa sách cho câu chuyện cổ tích Công chúa và Hoàng tử Ếch.</p>\n<img class="rte-image" src="${COVER}" alt="">`;
  assert.equal(repeatsDescription(content, description), true);
  assert.equal(repeatsDescription("<p>Tom &amp; Jerry&nbsp;đi học</p>", "Tom & Jerry đi học"), true, "entities and spacing don't matter");
  assert.equal(repeatsDescription("<p>Một câu chuyện khác.</p>", description), false);
  assert.equal(repeatsDescription(content, ""), false, "no description: nothing to hide");
  assert.equal(textOf("<h2>A</h2><p>b  c</p>"), "A b c");
});

test("long boards scroll, everything else fits the screen", () => {
  assert.equal(isTallPicture(1400, 8631), true);
  assert.equal(isTallPicture(1400, 2300), true);
  assert.equal(isTallPicture(1400, 1783), false, "a portrait cover");
  assert.equal(isTallPicture(1400, 974), false);
  assert.equal(isTallPicture(0, 0), false, "not loaded yet");
});

test("likes remembered in the browser", () => {
  assert.deepEqual([...parseLikedIds('["a","b"]')], ["a", "b"]);
  assert.deepEqual([...parseLikedIds('["a",3,null]')], ["a"]);
  assert.deepEqual([...parseLikedIds("not json")], []);
  assert.deepEqual([...parseLikedIds('{"a":1}')], []);
  assert.deepEqual([...parseLikedIds(null)], []);
  const ids = new Set(["a"]);
  assert.deepEqual([...withLike(ids, "b", true)], ["a", "b"]);
  assert.deepEqual([...withLike(ids, "a", false)], []);
  assert.deepEqual([...ids], ["a"], "the old set is left alone");
});

test("phones and tablets get the share sheet, computers copy the link", () => {
  assert.equal(shareMode(true, true), "sheet");
  assert.equal(shareMode(true, false), "copy", "Safari or Edge on a computer");
  assert.equal(shareMode(false, true), "copy", "a phone browser without sharing");
  assert.equal(shareMode(false, false), "copy");
});
