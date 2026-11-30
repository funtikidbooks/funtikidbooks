import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PAYSLIP_CONFIRM_FROM,
  confirmStanding,
  hideTargets,
  isHandedOut,
  payslipMonthName,
  payslipsToConfirm,
  releaseTargets,
  samePayslip,
} from "../src/lib/payslip.ts";

const numbers = {
  base_salary: 1000,
  work_days: 20,
  fixed_amount: null,
  items: [
    { label: "Phụ cấp", amount: 50 },
    { label: "Ứng lương 12/11", amount: -30 },
  ],
  note: null,
};

test("same numbers: only what the employee reads counts", () => {
  // jsonb may hand keys back in another order; an empty note is no note.
  const stored = {
    ...numbers,
    items: [
      { amount: 50, label: "Phụ cấp" },
      { amount: -30, label: "Ứng lương 12/11" },
    ],
    note: "",
  };
  assert.ok(samePayslip(numbers, stored));
  // marking it "Đã trả" changes none of these
  assert.ok(samePayslip(numbers, { ...numbers, status: "paid", updated_at: "later" }));
});

test("same numbers: any change the employee can see counts", () => {
  assert.ok(!samePayslip(numbers, { ...numbers, base_salary: 1050 }));
  assert.ok(!samePayslip(numbers, { ...numbers, work_days: 21 }));
  assert.ok(!samePayslip(numbers, { ...numbers, items: numbers.items.slice(1) }));
  assert.ok(!samePayslip(numbers, { ...numbers, items: [numbers.items[1], numbers.items[0]] }));
  assert.ok(!samePayslip(numbers, { ...numbers, items: [{ label: "Phụ cấp", amount: 60 }, numbers.items[1]] }));
  assert.ok(!samePayslip(numbers, { ...numbers, note: "Thưởng thêm" }));
  assert.ok(!samePayslip(numbers, { ...numbers, fixed_amount: 1000 }));
});

test("lương cứng: the day count isn't shown, so it doesn't count", () => {
  const fixed = { ...numbers, fixed_amount: 1000 };
  assert.ok(samePayslip(fixed, { ...fixed, work_days: null }));
});

const slip = (id, profile_id, over = {}) => ({ id, profile_id, month: "2026-11-01", status: "draft", released_at: null, ...over });

test("handed out: shown, emailed or paid — never a plain draft", () => {
  assert.ok(!isHandedOut(slip("a", "u1")));
  assert.ok(isHandedOut(slip("a", "u1", { released_at: "2026-11-30T10:00:00Z" })));
  assert.ok(isHandedOut(slip("a", "u1", { status: "paid" })));
});

test("to confirm: handed out, not confirmed, from November on, oldest first", () => {
  const out = { released_at: "x" };
  const records = [
    slip("dec", "me", { month: "2026-12-01", ...out }),
    slip("oct", "me", { month: "2026-10-01", ...out }),
    slip("nov", "me", { status: "paid" }),
    slip("draft", "me", { month: "2027-01-01" }),
    slip("done", "me", { month: "2027-02-01", ...out }),
  ];
  assert.equal(PAYSLIP_CONFIRM_FROM, "2026-11-01");
  assert.deepEqual(payslipsToConfirm(records, ["done"]), [
    { id: "nov", month: "2026-11-01" },
    { id: "dec", month: "2026-12-01" },
  ]);
  assert.equal(payslipMonthName("2026-11-01"), "Tháng 11");
});

const month = [
  slip("boss", "director"),
  slip("draft", "u1"),
  slip("shown", "u2", { released_at: "x" }),
  slip("paid", "u3", { status: "paid" }),
  slip("boss-shown", "director2", { released_at: "x" }),
];
const directors = new Set(["director", "director2"]);

test("show: only what its owner can't read yet, never a Giám đốc's", () => {
  assert.deepEqual(releaseTargets(month, directors).map((r) => r.id), ["draft"]);
});

test("hide: only shown drafts — paid stays, a Giám đốc's is left alone", () => {
  assert.deepEqual(hideTargets(month, directors).map((r) => r.id), ["shown"]);
});

test("standing: who is looking at their payslip and hasn't confirmed", () => {
  assert.deepEqual(confirmStanding(month, new Set(["paid"]), directors), { shown: 2, confirmed: 1, waitingProfileIds: ["u2"] });
});
