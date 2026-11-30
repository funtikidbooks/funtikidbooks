// "Tạo viền sticker": one border colour picked by staff for every sticker.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BORDER_SWATCHES,
  cmykOfHex,
  colorFromCmyk,
  colorFromHex,
  fileBytes,
  hexOfCmyk,
  hidesPinkLine,
  savedColor,
  swatchOf,
  white,
} from "../src/lib/sticker/color.ts";
import { makeBorder } from "../src/lib/sticker/border.ts";

test("a swatch colour keeps its exact inks", () => {
  const pink = colorFromHex("#ec008c");
  assert.deepEqual(pink, { hex: "#EC008C", cmyk: [0, 100, 0, 0] });
  assert.equal(swatchOf(pink).name, "Hồng");
  assert.deepEqual(colorFromCmyk([0, 50, 100, 0]), { hex: "#F7941D", cmyk: [0, 50, 100, 0] });
  for (const s of BORDER_SWATCHES) assert.equal(swatchOf(colorFromHex(s.hex))?.name, s.name);
});

test("other screen colours become plain inks; greys and black on the K plate", () => {
  assert.deepEqual(cmykOfHex("#000000"), [0, 0, 0, 100]);
  assert.deepEqual(cmykOfHex("#FFFFFF"), [0, 0, 0, 0]);
  assert.deepEqual(cmykOfHex("#808080"), [0, 0, 0, 50]);
  assert.equal(swatchOf(colorFromHex("#F8A5C2")), null);
  assert.equal(hexOfCmyk([10, 0, 0, 0]), "#E6FFFF");
});

test("typed inks are kept as typed, clipped to 0–100", () => {
  const c = colorFromCmyk([12, 120, -5, 33.4]);
  assert.deepEqual(c.cmyk, [12, 100, 0, 33]);
  assert.equal(c.hex, hexOfCmyk([12, 100, 0, 33]));
  assert.equal(swatchOf(c), null);
});

test("file bytes: CMYK inverted (255 = no ink), RGB as is", () => {
  assert.deepEqual(fileBytes(white(), true), [255, 255, 255, 255]);
  assert.deepEqual(fileBytes(colorFromHex("#000000"), true), [255, 255, 255, 0]);
  // the die line's own bytes in the worker
  assert.deepEqual(fileBytes(colorFromHex("#EC008C"), true), [255, 0, 255, 255]);
  assert.deepEqual(fileBytes(colorFromHex("#EC008C"), false), [236, 0, 140]);
});

test("a saved choice that doesn't make sense becomes white", () => {
  for (const bad of [undefined, null, "red", { hex: "red" }, { hex: "#12345" }, 3]) {
    assert.deepEqual(savedColor(bad), white(), JSON.stringify(bad));
  }
  assert.deepEqual(savedColor({ hex: "#ed1c24" }), { hex: "#ED1C24", cmyk: [0, 100, 100, 0] });
  assert.deepEqual(savedColor({ hex: "#123456", cmyk: [90, 60, 0, 66] }), { hex: "#123456", cmyk: [90, 60, 0, 66] });
});

test("only pinks close to the die line need a dark preview line", () => {
  assert.equal(hidesPinkLine("#EC008C"), true);
  assert.equal(hidesPinkLine("#E0107A"), true);
  for (const c of ["#FFFFFF", "#000000", "#ED1C24", "#2E3192", "#F7941D"]) assert.equal(hidesPinkLine(c), false, c);
});

test("one colour: every border pixel gets it; die line and shape are unchanged", () => {
  // a 40×30 yellow block on a transparent layer, CMYK (stored inverted)
  const lw = 40;
  const lh = 30;
  const alpha = new Uint8Array(lw * lh);
  const ch = [255, 255, 0, 255].map((v) => new Uint8Array(lw * lh).fill(v));
  for (let y = 5; y < 25; y++) for (let x = 5; x < 35; x++) alpha[y * lw + x] = 255;
  const params = { insidePx: 6, bleedPx: 8, smoothPx: 4, linePx: 1.5, deepen: 1.6 };
  const auto = makeBorder(alpha, ch, lw, lh, 100, 200, true, params);
  const solid = fileBytes(colorFromHex("#000000"), true);
  const one = makeBorder(alpha, ch, lw, lh, 100, 200, true, { ...params, solid });

  assert.equal(one.color.length, 4);
  assert.deepEqual([one.left, one.top, one.w, one.h], [auto.left, auto.top, auto.w, auto.h]);
  assert.deepEqual(one.fill, auto.fill);
  assert.deepEqual(one.cut, auto.cut);
  assert.deepEqual(one.line, auto.line);
  let filled = 0;
  for (let i = 0; i < one.w * one.h; i++) {
    const got = one.color.map((c) => c[i]);
    if (one.fill[i]) {
      filled++;
      assert.deepEqual(got, solid);
    } else assert.deepEqual(got, [255, 255, 255, 255]);
  }
  assert.ok(filled > 40 * 30, "the border reaches past the art");
  // the auto border follows the yellow art, so it is not black
  assert.notDeepEqual(
    auto.color.map((c) => c[(auto.h >> 1) * auto.w + (auto.w >> 1)]),
    solid,
  );
});
