// The project viewer: Thích / Chia sẻ, and showing a write-up's cover and
// description only once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { firstImageSrc, isTallPicture, parseLikedIds, projectPath, repeatsDescription, shareMode, textOf, withLike } from "../src/lib/projectActions.ts";

const COVER = "https://x.supabase.co/storage/v1/object/public/site-content/projects/b3870d1c.jpg";

test("a shared project opens the Dự án page straight onto it", () => {
  assert.equal(projectPath("693127be-e056-49a0-8773-f622cb3ed920"), "/du-an?p=693127be-e056-49a0-8773-f622cb3ed920");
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
