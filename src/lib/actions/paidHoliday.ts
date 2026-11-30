"use server";

import { requireUser } from "@/lib/supabase/server";
import { syncPayrollForDay } from "@/lib/payrollSync";
import { firstOfMonth, vnToday } from "@/lib/constants/attendance";
import {
  PAID_HOLIDAY_NOTE,
  paidHolidayState,
  planPaidHoliday,
  planUndoPaidHoliday,
  startedBy,
  type DayRow,
} from "@/lib/paidHoliday";

// The "Nghỉ có lương" tick on a "Nghỉ" day of the shared calendar. Giám
// đốc and PM only — it writes everyone's attendance, which payroll reads.

export type PaidHolidayInfo = {
  team: number;
  paid: number;
  byCalendar: boolean;
  // Names of those who came in, whose attendance is left as recorded.
  cameIn: string[];
};

async function requireHrManager() {
  const { supabase, user } = await requireUser();
  const { data: me } = await supabase.from("profiles").select("access_role, role").eq("id", user.id).maybeSingle();
  if (me?.access_role !== "director" && me?.role !== "Project Manager") throw new Error("Bạn không có quyền này.");
  return supabase;
}

type Supabase = Awaited<ReturnType<typeof requireHrManager>>;
type Person = { id: string; display_name: string; joined_at: string | null; created_at: string };

async function readDay(supabase: Supabase, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Ngày không hợp lệ.");
  const [people, attendance] = await Promise.all([
    supabase.from("profiles").select("id, display_name, joined_at, created_at"),
    supabase.from("attendance").select("profile_id, status, check_in_at, overtime, note").eq("work_date", date),
  ]);
  if (people.error || attendance.error) throw new Error("Chưa đọc được chấm công ngày này.");
  const team = ((people.data ?? []) as Person[]).filter((p) => startedBy(p, date));
  return { team, rows: (attendance.data ?? []) as DayRow[] };
}

function infoOf(team: Person[], rows: DayRow[]): PaidHolidayInfo {
  const { cameInIds, ...state } = paidHolidayState(
    team.map((p) => p.id),
    rows,
  );
  return { ...state, cameIn: team.filter((p) => cameInIds.includes(p.id)).map((p) => p.display_name) };
}

export async function getPaidHoliday(date: string): Promise<PaidHolidayInfo> {
  const supabase = await requireHrManager();
  const { team, rows } = await readDay(supabase, date);
  return infoOf(team, rows);
}

export async function setPaidHoliday(date: string, on: boolean): Promise<PaidHolidayInfo> {
  const supabase = await requireHrManager();
  const { team, rows } = await readDay(supabase, date);
  const failed = () => new Error("Chưa ghi được vào chấm công.");

  const plan = on
    ? {
        removeIds: [] as string[],
        writes: planPaidHoliday(
          date,
          team.map((p) => p.id),
          rows,
        ),
      }
    : planUndoPaidHoliday(date, rows);

  if (plan.writes.length > 0) {
    const { error } = await supabase.from("attendance").upsert(plan.writes, { onConflict: "profile_id,work_date" });
    if (error) throw failed();
  }
  if (plan.removeIds.length > 0) {
    // Status and note are asked for again: only a row the tick made can go.
    const { error } = await supabase
      .from("attendance")
      .delete()
      .eq("work_date", date)
      .eq("status", "paid_leave")
      .like("note", `${PAID_HOLIDAY_NOTE}%`)
      .in("profile_id", plan.removeIds);
    if (error) throw failed();
  }

  // A later month is left to the nightly job: syncing it now would open
  // that month's payslips early.
  const changed = [...plan.writes.map((w) => w.profile_id), ...plan.removeIds];
  if (changed.length > 0 && firstOfMonth(date) <= firstOfMonth(vnToday())) {
    try {
      await syncPayrollForDay(supabase, changed, date);
    } catch {
      // The attendance is saved; the nightly sync catches up.
    }
  }

  const after = await readDay(supabase, date);
  return infoOf(after.team, after.rows);
}
