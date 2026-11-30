// "Nghỉ lễ có lương" for the whole company: a "Nghỉ" day on the shared
// calendar that also counts as 1 ngày công for everyone. Payroll already
// reads attendance rows (paid_leave = 1 công), so those rows are all this
// writes. Their note says the calendar made them, so unticking takes back
// exactly those. No imports: tests/paid-holiday.test.mjs loads it as is.

export const PAID_HOLIDAY_NOTE = "Nghỉ lễ có lương";
const BEFORE_MARK = " · trước đó: ";

type Status = "present" | "absent" | "leave" | "off" | "paid_leave" | "half_day";

export type DayRow = {
  profile_id: string;
  status: Status;
  check_in_at: string | null;
  overtime?: boolean | null;
  note: string | null;
};

export type DayWrite = {
  profile_id: string;
  work_date: string;
  status: Status;
  check_in_at: null;
  overtime: false;
  note: string | null;
};

// How a replaced row is remembered in the note, and read back.
const BEFORE: Record<Exclude<Status, "paid_leave">, string> = {
  leave: "Nghỉ phép",
  off: "Ngày nghỉ",
  absent: "Vắng",
  half_day: "Nửa ngày công",
  present: "Có mặt",
};

// Whoever had started by that day. joined_at is the start date; the account
// itself may be much newer.
export function startedBy(person: { joined_at: string | null; created_at: string }, date: string): boolean {
  const start = new Date(person.joined_at ?? person.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  return start <= date;
}

// Someone who came in that day (a check-in, or tăng ca a director entered)
// keeps their row; any extra pay for it is the director's call.
export function cameIn(row: DayRow): boolean {
  return !!row.overtime || (!!row.check_in_at && (row.status === "present" || row.status === "half_day"));
}

export function isCalendarHolidayRow(row: DayRow): boolean {
  return row.status === "paid_leave" && !!row.note?.startsWith(PAID_HOLIDAY_NOTE);
}

// Where one day stands: how many of the team are paid for it, whether the
// calendar's tick made any of those, and who came in.
export function paidHolidayState(teamIds: string[], rows: DayRow[]) {
  const byId = new Map(rows.map((r) => [r.profile_id, r]));
  return {
    team: teamIds.length,
    paid: teamIds.filter((id) => byId.get(id)?.status === "paid_leave").length,
    byCalendar: rows.some(isCalendarHolidayRow),
    cameInIds: teamIds.filter((id) => {
      const row = byId.get(id);
      return !!row && row.status !== "paid_leave" && cameIn(row);
    }),
  };
}

// Ticking: a paid day for everyone on the team, leaving alone whoever is
// already paid or came in.
export function planPaidHoliday(date: string, teamIds: string[], rows: DayRow[]): DayWrite[] {
  const byId = new Map(rows.map((r) => [r.profile_id, r]));
  const writes: DayWrite[] = [];
  for (const id of teamIds) {
    const row = byId.get(id);
    if (row && (row.status === "paid_leave" || cameIn(row))) continue;
    const before = row && row.status !== "paid_leave" ? BEFORE_MARK + BEFORE[row.status] : "";
    writes.push({ profile_id: id, work_date: date, status: "paid_leave", check_in_at: null, overtime: false, note: PAID_HOLIDAY_NOTE + before });
  }
  return writes;
}

// Unticking: only the rows the tick made, removed or put back to what they
// said before. A row someone has since edited is theirs and stays.
export function planUndoPaidHoliday(date: string, rows: DayRow[]): { removeIds: string[]; writes: DayWrite[] } {
  const removeIds: string[] = [];
  const writes: DayWrite[] = [];
  for (const row of rows) {
    if (!isCalendarHolidayRow(row)) continue;
    const label = row.note!.split(BEFORE_MARK)[1];
    const status = (Object.keys(BEFORE) as (keyof typeof BEFORE)[]).find((s) => BEFORE[s] === label);
    if (status) writes.push({ profile_id: row.profile_id, work_date: date, status, check_in_at: null, overtime: false, note: null });
    else removeIds.push(row.profile_id);
  }
  return { removeIds, writes };
}

// What the calendar tells the director after paying or taking back a day.
export function paidHolidayNotice(dayLabel: string, on: boolean, info: { team: number; paid: number; cameIn: string[] }): string {
  if (!on) {
    const left = info.paid > 0 ? ` Còn ${info.paid} bạn vẫn được tính công (được chấm riêng).` : "";
    return `Ngày ${dayLabel}: đã bỏ ngày công nghỉ lễ.${left}`;
  }
  const who = info.paid >= info.team ? `cả ${info.team} bạn` : `${info.paid}/${info.team} bạn`;
  const kept = info.cameIn.length > 0 ? ` Giữ nguyên chấm công của ${info.cameIn.join(", ")} (có đi làm hôm đó).` : "";
  return `Ngày ${dayLabel}: đã tính 1 ngày công cho ${who}.${kept}`;
}

// The calendar dialog's save: the day that is paid now (if any) against the
// day that should be (if any), e.g. after the event moved to another date.
export function paidHolidaySteps(paidDate: string | null, wantedDate: string | null): { date: string; on: boolean }[] {
  if (paidDate === wantedDate) return [];
  const steps: { date: string; on: boolean }[] = [];
  if (paidDate) steps.push({ date: paidDate, on: false });
  if (wantedDate) steps.push({ date: wantedDate, on: true });
  return steps;
}
