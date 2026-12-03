// What search engines and link previews read about each public page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { absoluteUrl, breadcrumbJsonLd, DEFAULT_SHARE_IMAGE, jsonLd, organizationJsonLd, pageMetadata, SITE_URL } from "../src/lib/seo.ts";

test("addresses are full, so a shared link and Google agree on one", () => {
  assert.equal(absoluteUrl("/"), SITE_URL);
  assert.equal(absoluteUrl("/du-an/princess-and-the-frog"), `${SITE_URL}/du-an/princess-and-the-frog`);
  assert.equal(absoluteUrl("https://x.supabase.co/a.jpg"), "https://x.supabase.co/a.jpg", "a picture elsewhere stays as it is");
});

test("every page carries the full set: canonical, preview title, picture", () => {
  const m = pageMetadata({ title: "Dịch vụ", description: "Minh hoạ sách thiếu nhi.", path: "/dich-vu" });
  assert.equal(m.title, "Dịch vụ", "the layout's template adds the studio's name to <title>");
  assert.equal(m.alternates.canonical, `${SITE_URL}/dich-vu`);
  assert.equal(m.openGraph.url, `${SITE_URL}/dich-vu`);
  assert.equal(m.openGraph.title, "Dịch vụ · Funti Kidbooks Studio");
  assert.equal(m.openGraph.siteName, "Funti Kidbooks Studio");
  assert.equal(m.openGraph.description, "Minh hoạ sách thiếu nhi.");
  assert.deepEqual(m.openGraph.images, [DEFAULT_SHARE_IMAGE], "no picture of its own: the studio's logo");
  assert.equal(m.twitter.card, "summary_large_image");
  assert.equal(m.robots, undefined, "shown on Google unless asked otherwise");
});

test("a page's own picture, a missing description, a hidden page", () => {
  const m = pageMetadata({ title: "Freddie", description: null, path: "/du-an/freddie-the-fox-cub", image: { url: "https://x/f.jpg", width: 1400, height: 875 }, type: "article" });
  assert.deepEqual(m.openGraph.images, [{ url: "https://x/f.jpg", width: 1400, height: 875 }]);
  assert.deepEqual(m.twitter.images, ["https://x/f.jpg"]);
  assert.equal(m.openGraph.type, "article");
  assert.equal(m.description, undefined);
  assert.deepEqual(pageMetadata({ title: "x", path: "/x", image: "/a.jpg" }).openGraph.images, [{ url: "/a.jpg" }]);
  assert.deepEqual(pageMetadata({ title: "x", path: "/x", noindex: true }).robots, { index: false, follow: false });
});

test("text from the database can't break out of the JSON-LD script", () => {
  const out = jsonLd({ headline: "</script><script>alert(1)</script>" });
  assert.ok(!out.includes("<"));
  assert.equal(JSON.parse(out).headline, "</script><script>alert(1)</script>", "still reads back the same");
});

test("breadcrumbs and the studio's card for search engines", () => {
  const b = breadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Dự án", path: "/du-an" },
  ]);
  assert.deepEqual(
    b.itemListElement.map((i) => [i.position, i.name, i.item]),
    [
      [1, "Trang chủ", SITE_URL],
      [2, "Dự án", `${SITE_URL}/du-an`],
    ],
  );
  const org = organizationJsonLd()["@graph"][0];
  assert.equal(org["@type"], "Organization");
  assert.equal(org.logo, `${SITE_URL}/brand/funti-logo.jpg`);
  assert.ok(org.sameAs.every((u) => u.startsWith("https://")));
});
