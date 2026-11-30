import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, PayrollRecord } from "@/lib/types";

// The rules around a payslip being handed out to its owner and their
// "Xác nhận". Type-only imports, so the tests can load this file as it is.

// From November 2026 on, a payslip that's been handed out asks its owner to
// press "Xác nhận". The months before were settled without it.
export const PAYSLIP_CONFIRM_FROM = "2026-11-01";

export function payslipMonthName(month: string) {
  return `Tháng ${Number(month.slice(5, 7))}`;
}

// What the employee reads on a payslip — and so what a confirmation is about.
export type PayslipNumbers = Pick<PayrollRecord, "base_salary" | "work_days" | "fixed_amount" | "items" | "note">;

function fingerprint(p: PayslipNumbers) {
  // On a "lương cứng" payslip the day count isn't shown.
  const fixed = p.fixed_amount !== null && p.fixed_amount !== undefined;
  return JSON.stringify([
    fixed ? "fixed" : p.work_days === null || p.work_days === undefined ? null : Number(p.work_days),
    Number(p.base_salary),
    (p.items ?? []).map((it) => [it.label, Number(it.amount)]),
    p.note || null,
  ]);
}

export function samePayslip(a: PayslipNumbers, b: PayslipNumbers) {
  return fingerprint(a) === fingerprint(b);
}

type Handed = Pick<PayrollRecord, "id" | "profile_id" | "month" | "status" | "released_at">;

// Emailed, shown on the web, or "Đã trả" — only then may its owner read it
// (the same rule as the database's, supabase/migrations/salary_lock.sql).
export function isHandedOut(record: Pick<Handed, "status" | "released_at">) {
  return record.status === "paid" || !!record.released_at;
}

export type PayslipToConfirm = { id: string; month: string };

export function payslipsToConfirm(records: Omit<Handed, "profile_id">[], confirmedIds: string[]): PayslipToConfirm[] {
  const confirmed = new Set(confirmedIds);
  return records
    .filter((r) => r.month >= PAYSLIP_CONFIRM_FROM && isHandedOut(r) && !confirmed.has(r.id))
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((r) => ({ id: r.id, month: r.month }));
}

// "Hiện cho nhân viên xem": every payslip of the month its owner can't read
// yet. A Giám đốc's own is never part of it.
export function releaseTargets<T extends Handed>(records: T[], directorIds: Set<string>) {
  return records.filter((r) => !isHandedOut(r) && !directorIds.has(r.profile_id));
}

// "Ẩn lại": takes those back. "Đã trả" stays readable whatever happens.
export function hideTargets<T extends Handed>(records: T[], directorIds: Set<string>) {
  return records.filter((r) => r.status === "draft" && !!r.released_at && !directorIds.has(r.profile_id));
}

// Where a month stands: whose payslip is out, and who hasn't pressed
// "Xác nhận" yet.
export function confirmStanding(records: Handed[], confirmedIds: Set<string>, directorIds: Set<string>) {
  const shown = records.filter((r) => isHandedOut(r) && !directorIds.has(r.profile_id));
  const waiting = shown.filter((r) => !confirmedIds.has(r.id));
  return { shown: shown.length, confirmed: shown.length - waiting.length, waitingProfileIds: waiting.map((r) => r.profile_id) };
}

// The caller's payslips still waiting for their "Xác nhận" — ids and months
// only, no amounts. For the server (the workspace layout) and the browser.
export async function fetchPayslipsToConfirm(supabase: SupabaseClient<Database>, profileId: string) {
  const [records, confirmations] = await Promise.all([
    supabase.from("payroll_records").select("id, month, status, released_at").eq("profile_id", profileId).gte("month", PAYSLIP_CONFIRM_FROM),
    supabase.from("payroll_confirmations").select("payroll_record_id").eq("profile_id", profileId),
  ]);
  if (records.error || confirmations.error) throw records.error ?? confirmations.error;
  return payslipsToConfirm(
    (records.data ?? []) as Omit<Handed, "profile_id">[],
    (confirmations.data ?? []).map((c) => (c as { payroll_record_id: string }).payroll_record_id),
  );
}
