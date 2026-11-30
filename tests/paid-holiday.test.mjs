// "Nghỉ lễ có lương": the calendar's tick pays a day off for everyone.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PAID_HOLIDAY_NOTE,
  paidHolidayNotice,
  paidHolidayState,
  paidHolidaySteps,
  planPaidHoliday,
  planUndoPaidHoliday,
  startedBy,
} from "../src/lib/paidHoliday.ts";
import { summarizeAttendance } from "../src/lib/constants/attendance.ts";

const DAY = "2026-11-24";
const row = (profile_id, status, extra = {}) => ({ profile_id, status, check_in_at: null, overtime: false, note: null, ...extra });
const cameAt = "2026-11-24T02:00:00.000Z";

const team = ["blank", "off", "leave", "absent", "halfLeave", "noTime", "auto", "worked", "overtime", "halfWorked"];
const rows = [
  row("off", "off"),
  row("leave", "leave", { note: "Nghỉ phép (đơn đã duyệt)" }),
  row("absent", "absent"),
  row("halfLeave", "half_day", { note: "Nghỉ nửa ngày (đơn đã duyệt)" }),
  row("noTime", "present"),
  row("auto", "paid_leave"),
  row("worked", "present", { check_in_at: cameAt }),
  row("overtime", "half_day", { overtime: true }),
  row("halfWorked", "half_day", { check_in_at: cameAt }),
];

// What the table holds after a plan is written.
function apply(before, { writes = [], removeIds = [] }) {
  const byId = new Map(before.map((r) => [r.profile_id, r]));
  for (const w of writes) byId.set(w.profile_id, w);
  for (const id of removeIds) byId.delete(id);
  return [...byId.values()];
}
const cong = (list, id) => summarizeAttendance(list.filter((r) => r.profile_id === id).map((r) => ({ ...r, work_date: DAY }))).present;

test("ticking pays everyone who didn't come in, one công each", () => {
  const writes = planPaidHoliday(DAY, team, rows);
  assert.deepEqual(writes.map((w) => w.profile_id).sort(), ["absent", "blank", "halfLeave", "leave", "noTime", "off"]);
  for (const w of writes) {
    assert.equal(w.work_date, DAY);
    assert.equal(w.status, "paid_leave");
    assert.equal(w.check_in_at, null);
    assert.equal(w.overtime, false);
    assert.ok(w.note.startsWith(PAID_HOLIDAY_NOTE));
  }
  const after = apply(rows, { writes });
  for (const w of writes) assert.equal(cong(after, w.profile_id), 1, w.profile_id);
  // those who came in, and the already paid, read exactly as before
  for (const id of ["auto", "worked", "overtime", "halfWorked"]) {
    assert.equal(after.find((r) => r.profile_id === id), rows.find((r) => r.profile_id === id), id);
  }
});

test("a second tick writes nothing more", () => {
  const after = apply(rows, { writes: planPaidHoliday(DAY, team, rows) });
  assert.deepEqual(planPaidHoliday(DAY, team, after), []);
});

test("unticking puts every day back as it was, and leaves other paid days alone", () => {
  const after = apply(rows, { writes: planPaidHoliday(DAY, team, rows) });
  const undone = apply(after, planUndoPaidHoliday(DAY, after));
  const said = (list) => list.map((r) => `${r.profile_id}:${r.status}`).sort();
  assert.deepEqual(said(undone), said(rows));
  assert.equal(undone.some((r) => r.profile_id === "blank"), false);
  assert.equal(undone.find((r) => r.profile_id === "auto").status, "paid_leave");
});

test("unticking never removes a paid day it didn't make, or one edited since", () => {
  const own = [
    row("a", "paid_leave"),
    row("b", "paid_leave", { note: "Phép năm" }),
    row("c", "leave", { note: PAID_HOLIDAY_NOTE }),
  ];
  assert.deepEqual(planUndoPaidHoliday(DAY, own), { removeIds: [], writes: [] });
});

test("where the day stands", () => {
  assert.deepEqual(paidHolidayState(team, rows), {
    team: 10,
    paid: 1,
    byCalendar: false,
    cameInIds: ["worked", "overtime", "halfWorked"],
  });
  const after = apply(rows, { writes: planPaidHoliday(DAY, team, rows) });
  const state = paidHolidayState(team, after);
  assert.equal(state.paid, 7);
  assert.equal(state.byCalendar, true);
});

test("only people who had started by the day; the start date beats the account's", () => {
  // joined years ago, account made after the day
  assert.equal(startedBy({ joined_at: "2022-05-03T00:00:00+00:00", created_at: "2026-12-01T00:00:00Z" }, DAY), true);
  assert.equal(startedBy({ joined_at: "2026-11-25T00:00:00+00:00", created_at: "2026-08-24T00:00:00Z" }, DAY), false);
  assert.equal(startedBy({ joined_at: "2026-11-24T00:00:00+00:00", created_at: "2026-08-24T00:00:00Z" }, DAY), true);
  // no start date: the account's day in Vietnam (18:00 UTC is already the next day)
  assert.equal(startedBy({ joined_at: null, created_at: "2026-11-24T18:00:00Z" }, DAY), false);
  assert.equal(startedBy({ joined_at: null, created_at: "2026-11-24T16:00:00Z" }, DAY), true);
});

test("the dialog's save: pay, take back, or move with the event", () => {
  assert.deepEqual(paidHolidaySteps(null, null), []);
  assert.deepEqual(paidHolidaySteps(DAY, DAY), []);
  assert.deepEqual(paidHolidaySteps(null, DAY), [{ date: DAY, on: true }]);
  assert.deepEqual(paidHolidaySteps(DAY, null), [{ date: DAY, on: false }]);
  assert.deepEqual(paidHolidaySteps(DAY, "2026-11-26"), [
    { date: DAY, on: false },
    { date: "2026-11-26", on: true },
  ]);
});

test("what the director is told", () => {
  assert.equal(paidHolidayNotice("24/11", true, { team: 18, paid: 18, cameIn: [] }), "Ngày 24/11: đã tính 1 ngày công cho cả 18 bạn.");
  assert.equal(
    paidHolidayNotice("24/11", true, { team: 18, paid: 16, cameIn: ["An", "Hà"] }),
    "Ngày 24/11: đã tính 1 ngày công cho 16/18 bạn. Giữ nguyên chấm công của An, Hà (có đi làm hôm đó).",
  );
  assert.equal(paidHolidayNotice("24/11", false, { team: 18, paid: 0, cameIn: [] }), "Ngày 24/11: đã bỏ ngày công nghỉ lễ.");
});
