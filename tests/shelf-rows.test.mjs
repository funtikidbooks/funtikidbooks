// Tủ sách Funti ở trang chủ: chia sách thành từng hàng xếp chồng lên nhau.
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookHeight, bookWidth, pickRows, rowOptions, rowSpan, shelfLayout, splitRows } from "../src/lib/shelfRows.ts";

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

// Roughly the real shelf: 11 tall, 8 square and 5 wide books (their widths in book heights).
const TALL = [0.727, 0.78, 0.8, 0.83, 0.765, 0.772, 0.676, 0.773, 0.75, 0.665, 0.673];
const SQUARE = [0.86, 0.851, 0.851, 0.86, 0.86, 0.843, 0.834, 0.86];
const WIDE = [1.224, 1.079, 1.14, 0.95, 0.95];
const BELOW = [...SQUARE, ...WIDE];
const ALL = [...TALL, ...BELOW];
const sizes = [
  [354, 137], // phone
  [704, 168], // iPad held upright
  [928, 188], // iPad on its side
  [1344, 226], // laptop
  [1824, 269], // 1920 monitor
];

test("sách dọc nằm ở các hàng trên, không hàng nào trộn sách dọc với sách ngang/vuông", () => {
  for (const [width, target] of sizes) {
    const l = shelfLayout([TALL, BELOW], width, 0.4, target, target * 1.15);
    assert.deepEqual(l.rows.flat(), ALL.map((_, i) => i), `${width}: every book once, in order`);
    const tall = (i) => i < TALL.length;
    for (const r of l.rows) assert.ok(r.every(tall) || !r.some(tall), `${width}: a mixed row`);
    const first = l.rows.findIndex((r) => !tall(r[0]));
    assert.ok(first > 0 && l.rows.slice(first).every((r) => !tall(r[0])), `${width}: tall rows come first`);
    // every row fits the shelf at that size
    for (const r of l.rows) assert.ok(rowSpan(r.map((i) => ALL[i]), 0.4) * l.unit <= width + 1e-6, `${width}: too wide`);
  }
});

test("màn hình càng rộng càng ít hàng, sách gần đúng cỡ mong muốn", () => {
  const counts = sizes.map(([width, target]) => {
    const l = shelfLayout([TALL, BELOW], width, 0.4, target, target * 1.15);
    assert.ok(l.unit > target * 0.85 && l.unit <= target * 1.15, `${width}: ${l.unit}`);
    return l.rows.length;
  });
  for (let i = 1; i < counts.length; i++) assert.ok(counts[i] <= counts[i - 1], counts.join(","));
  // a 1920 monitor: the tall books on one row, the square and wide ones on the next
  assert.equal(counts.at(-1), 2);
  assert.deepEqual(shelfLayout([], 500, 0.4, 100, 200).rows, []);
  assert.deepEqual(shelfLayout([TALL, BELOW], 0, 0.4, 100, 200).rows, []);
});

test("mỗi số hàng có một cách xếp, nhóm nào cũng có ít nhất một hàng", () => {
  const options = rowOptions([TALL, [], BELOW], 0.4);
  assert.equal(options.length, ALL.length - 1); // 2 … 24 rows
  assert.equal(options[0].rows.length, 2);
  for (let i = 1; i < options.length; i++) assert.ok(options[i].widest <= options[i - 1].widest + 1e-9);
  // one group: the same as splitting it alone
  const alone = rowOptions([TALL], 0.4)[2];
  assert.deepEqual(alone.rows, splitRows(TALL, 3, 0.4));
  // pickRows never makes books taller than `most`, whatever the width
  assert.ok(pickRows(options, 100000, 200, 230).unit <= 230);
});
