// Tủ sách Funti ở trang chủ: chia sách thành từng hàng xếp chồng lên nhau.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookHeight, bookWidth, rowSpan, shelfLayout, splitRows } from "../src/lib/shelfRows.ts";

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("sách ngang và sách vuông đứng thấp hơn sách dọc", () => {
  assert.equal(bookHeight(0.75), 1);
  assert.equal(bookHeight(1), 0.86);
  assert.equal(bookHeight(1.5), 0.76);
  assert.ok(near(bookWidth(1.5), 1.14));
});

test("một hàng: cuốn nào cũng lộ ra một phần, cuốn cuối lộ ra hết", () => {
  assert.ok(near(rowSpan([1, 1, 1], 0.4), 0.6 * 3 + 0.4));
  assert.ok(near(rowSpan([0.8, 1.2], 0.25), 0.75 * 2 + 0.25 * 1.2));
  assert.equal(rowSpan([], 0.4), 0);
});

test("chia hàng giữ đúng thứ tự, không sót, không trùng cuốn nào", () => {
  const ws = [0.67, 1.14, 0.77, 0.86, 1.22, 0.75, 0.86, 0.95, 0.67, 0.8, 0.86, 1.08, 0.77, 0.86];
  for (let n = 1; n <= ws.length + 2; n++) {
    const rows = splitRows(ws, n, 0.4);
    assert.equal(rows.length, Math.min(n, ws.length));
    assert.deepEqual(rows.flat(), ws.map((_, i) => i));
    assert.ok(rows.every((r) => r.length > 0));
  }
});

test("sách bằng nhau thì các hàng chia đều", () => {
  const rows = splitRows(new Array(12).fill(1), 3, 0.4);
  assert.deepEqual(rows.map((r) => r.length), [4, 4, 4]);
  const uneven = splitRows(new Array(10).fill(1), 3, 0.4);
  assert.deepEqual([...uneven.map((r) => r.length)].sort(), [3, 3, 4]);
});

test("màn hình càng rộng càng ít hàng, sách không nhỏ quá cũng không to quá", () => {
  const ws = Array.from({ length: 24 }, (_, i) => [0.67, 0.77, 0.86, 1.14, 0.75, 0.95][i % 6]);
  const phone = shelfLayout(ws, 345, 0.4, 125, 160);
  const ipad = shelfLayout(ws, 720, 0.4, 156, 195);
  const desk = shelfLayout(ws, 1840, 0.4, 248, 310);
  assert.ok(phone.rows.length > ipad.rows.length && ipad.rows.length > desk.rows.length);
  for (const [l, least, most] of [[phone, 125, 160], [ipad, 156, 195], [desk, 248, 310]]) {
    assert.ok(l.unit >= least && l.unit <= most, `${l.unit}`);
    // every row fits the shelf at that size
    const width = l === phone ? 345 : l === ipad ? 720 : 1840;
    for (const r of l.rows) assert.ok(rowSpan(r.map((i) => ws[i]), 0.4) * l.unit <= width + 1e-6);
  }
  assert.deepEqual(shelfLayout([], 500, 0.4, 100, 200).rows, []);
});
