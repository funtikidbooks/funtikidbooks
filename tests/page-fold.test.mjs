// Lật trang sách ở Tủ sách Funti: nếp gấp khi kéo góc trang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { foldAt, gradientFrom, limitCorner, polygonCss } from "../src/lib/pageFold.ts";

const W = 300;
const H = 400;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const area = (pts) => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
const apply = ([a, b, c, d, e, f], p) => ({ x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f });

test("góc trang còn nằm yên thì chưa có nếp gấp", () => {
  assert.equal(foldAt(W, H, { x: W, y: H }), null);
  assert.equal(foldAt(W, H, { x: W, y: 0 }, "top"), null);
});

test("kéo góc tới gáy sách: gấp đôi trang theo đường dọc giữa trang", () => {
  for (const corner of ["bottom", "top"]) {
    const f = foldAt(W, H, { x: 0, y: corner === "top" ? 0 : H }, corner);
    assert.ok(near(area(f.front), (W / 2) * H, 1e-3), corner);
    assert.ok(near(area(f.uncovered), (W / 2) * H, 1e-3), corner);
    assert.ok(f.front.every((p) => p.x <= W / 2 + 1e-9));
    assert.ok(f.uncovered.every((p) => p.x >= W / 2 - 1e-9));
    // the back lies on the left half, the right way round
    f.backMatrix.forEach((v, i) => assert.ok(near(v, [1, 0, 0, 1, 0, 0][i]), `${corner} matrix ${i}`));
    assert.ok(f.back.every((p) => p.x <= W / 2 + 1e-9));
    assert.equal(f.progress, 0.5);
  }
});

test("lật hẳn sang trái: mặt sau nằm đúng chỗ trang bên trái", () => {
  const f = foldAt(W, H, { x: -W, y: H });
  assert.ok(area(f.front) < 1e-6);
  f.backMatrix.forEach((v, i) => assert.ok(near(v, [1, 0, 0, 1, -W, 0][i]), `matrix ${i}`));
  assert.equal(f.progress, 1);
});

test("mỗi điểm của phần gấp nằm đúng ảnh gương của nó qua nếp gấp", () => {
  for (const corner of ["bottom", "top"]) {
    for (const P of [{ x: 120, y: 330 }, { x: -40, y: 250 }, { x: 260, y: 60 }, { x: 10, y: 380 }]) {
      const f = foldAt(W, H, corner === "top" ? { x: P.x, y: H - P.y } : P, corner);
      const n = f.toUncovered;
      const mirror = (q) => {
        const s = 2 * ((q.x - f.crease.x) * n.x + (q.y - f.crease.y) * n.y);
        return { x: q.x - s * n.x, y: q.y - s * n.y };
      };
      assert.equal(f.back.length, f.uncovered.length);
      f.back.forEach((b, i) => {
        const placed = apply(f.backMatrix, b);
        const want = mirror(f.uncovered[i]);
        assert.ok(near(placed.x, want.x, 1e-6) && near(placed.y, want.y, 1e-6), `${corner} ${JSON.stringify(P)} #${i}`);
      });
      // the two parts make up the whole page
      assert.ok(near(area(f.front) + area(f.uncovered), W * H, 1e-3));
    }
  }
});

test("giấy không co giãn: góc trang không đi quá chiều ngang trang tính từ chân gáy", () => {
  for (const P of [{ x: -900, y: H }, { x: -500, y: -300 }, { x: 50, y: 900 }]) {
    const q = limitCorner(W, H, P);
    assert.ok(Math.hypot(q.x, q.y - H) <= W + 1e-9);
    assert.ok(Math.hypot(q.x, q.y) <= Math.hypot(W, H) + 1e-9);
    assert.ok(q.y <= H);
  }
  assert.equal(foldAt(W, H, { x: -5000, y: H }).progress, 1);
});

test("bóng đổ bắt đầu đúng ở nếp gấp", () => {
  assert.equal(gradientFrom(W, H, { x: W / 2, y: 0 }, { x: 1, y: 0 }, W / 4, "red"), "linear-gradient(90.00deg, red 50.00%, rgba(0,0,0,0) 75.00%)");
  assert.equal(polygonCss([{ x: 0, y: 0 }]), "polygon(0 0, 0 0, 0 0)");
});
