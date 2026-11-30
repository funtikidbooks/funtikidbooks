"use server";

import { after } from "next/server";
import { requireUser } from "@/lib/supabase/server";
import { firstOfMonth, vnToday } from "@/lib/constants/attendance";
import { sendPushToUser, sendPushToUsers } from "@/lib/push";
import { sendPayslipEmail } from "@/lib/mail";
import { hideTargets, isHandedOut, payslipMonthName, releaseTargets, samePayslip, type PayslipNumbers } from "@/lib/payslip";
import type {
  PayrollConfirmation,
  PayrollFeedback,
  PayrollFeedbackStatus,
  PayrollItem,
  PayrollRecord,
  PayrollStatus,
  StaffBankInfo,
  StaffSalary,
} from "@/lib/types";

// Director, or any staff whose chức danh is exactly "Project Manager" —
// mirrors the can_manage_hr() RLS helper in supabase/schema.sql.
async function requireHrManager() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("access_role, role").eq("id", user.id).maybeSingle();
  if (profile?.access_role !== "director" && profile?.role !== "Project Manager") {
    throw new Error("Bạn không có quyền này.");
  }
  return { supabase, user };
}

export async function listPayrollForMonth(monthStartInput?: string): Promise<PayrollRecord[]> {
  const { supabase } = await requireHrManager();
  const monthStart = firstOfMonth(monthStartInput ?? vnToday());
  const { data } = await supabase.from("payroll_records").select("*").eq("month", monthStart);
  return (data ?? []) as PayrollRecord[];
}

export async function getPayrollById(id: string): Promise<PayrollRecord | null> {
  const { supabase } = await requireHrManager();
  const { data } = await supabase.from("payroll_records").select("*").eq("id", id).maybeSingle();
  return (data as PayrollRecord) ?? null;
}

export async function upsertPayroll(input: {
  profileId: string;
  month: string;
  baseSalary: number;
  workDays: number | null;
  fixedAmount: number | null;
  items: PayrollItem[];
  status: PayrollStatus;
  note?: string;
}): Promise<PayrollRecord> {
  const { supabase, user } = await requireHrManager();
  const month = firstOfMonth(input.month);

  // What the employee may already have confirmed.
  const { data: before } = await supabase
    .from("payroll_records")
    .select("base_salary, work_days, fixed_amount, items, note")
    .eq("profile_id", input.profileId)
    .eq("month", month)
    .maybeSingle();

  const { data, error } = await supabase
    .from("payroll_records")
    .upsert(
      {
        profile_id: input.profileId,
        month,
        base_salary: input.baseSalary,
        work_days: input.workDays,
        fixed_amount: input.fixedAmount,
        items: input.items,
        status: input.status,
        note: input.note?.trim() || null,
        created_by: user.id,
      },
      { onConflict: "profile_id,month" },
    )
    .select("*")
    .single();

  if (error || !data) throw new Error("Không thể lưu bảng lương");

  // A director edit that changes what the employee reads invalidates their
  // "Xác nhận" — they confirmed different numbers. Marking it "Đã trả"
  // changes nothing they read, so it stays. Best-effort: the save itself
  // already succeeded, so a failure here just leaves a stale confirmation
  // rather than losing the director's edit.
  if (!before || !samePayslip(before as PayslipNumbers, data as PayrollRecord)) {
    try {
      await supabase.from("payroll_confirmations").delete().eq("payroll_record_id", data.id);
    } catch {
      // ignore — see comment above
    }
  }

  return data as PayrollRecord;
}

export async function deletePayroll(id: string) {
  const { supabase } = await requireHrManager();
  await supabase.from("payroll_records").delete().eq("id", id);
}

// Emailing a payslip is handing it out: only from then on does the
// employee see it on their own Chấm công page (getMyPayroll). Keeps the
// first time it went out. Best-effort — the email has already gone.
async function markReleased(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], recordId: string) {
  await supabase.from("payroll_records").update({ released_at: new Date().toISOString() }).eq("id", recordId).is("released_at", null);
}

// One payslip, emailed to the employee's own login address — mirrors
// PayrollPrintView.tsx's numbers exactly (same base_salary/items/status),
// so the email and the printable PDF for the same record never disagree.
export async function sendPayrollEmail(payrollRecordId: string): Promise<void> {
  const { supabase } = await requireHrManager();
  const { data: record } = await supabase.from("payroll_records").select("*").eq("id", payrollRecordId).maybeSingle();
  if (!record) throw new Error("Không tìm thấy bảng lương.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", record.profile_id)
    .maybeSingle();
  if (!profile?.email) throw new Error("Nhân viên chưa có email.");

  await sendPayslipEmail({
    to: profile.email,
    displayName: profile.display_name,
    month: record.month,
    workDays: record.work_days,
    baseSalary: record.base_salary,
    items: record.items as PayrollItem[],
    status: record.status as "draft" | "paid",
    note: record.note,
  });
  await markReleased(supabase, record.id);
}

// Bulk version for "send this month's payslips to everyone" — best-effort
// per record so one bad email address doesn't block the rest of the team;
// the caller gets a sent/failed count back to show the director.
export async function sendPayrollEmailsForMonth(monthStartInput?: string): Promise<{ sent: number; failed: number }> {
  const { supabase } = await requireHrManager();
  const monthStart = firstOfMonth(monthStartInput ?? vnToday());
  const { data: records } = await supabase.from("payroll_records").select("*").eq("month", monthStart);

  let sent = 0;
  let failed = 0;
  for (const record of records ?? []) {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("email, display_name, access_role")
        .eq("id", record.profile_id)
        .maybeSingle();
      // "Gửi cho tất cả" is for the staff — never the directors' own
      // payslips (sếp Phúc, 1/10). One director's slip can still be sent
      // on purpose from its own modal.
      if (profile?.access_role === "director") continue;
      if (!profile?.email) throw new Error("no email");

      await sendPayslipEmail({
        to: profile.email,
        displayName: profile.display_name,
        month: record.month,
        workDays: record.work_days,
        baseSalary: record.base_salary,
        items: record.items as PayrollItem[],
        status: record.status as "draft" | "paid",
        note: record.note,
      });
      sent++;
      // Right after its own email, so a send cut off halfway still leaves
      // everyone who got one able to see it.
      await markReleased(supabase, record.id);
    } catch {
      failed++;
    }
  }
  return { sent, failed };
}

export type PayslipVisibilityResult = { ok: true; records: PayrollRecord[] } | { ok: false };

// One month's payslips, with who the Giám đốc are (their own are left out of
// "Hiện cho nhân viên xem" and "Ẩn lại").
async function monthWithDirectors(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], month: string) {
  const [records, directors] = await Promise.all([
    supabase.from("payroll_records").select("*").eq("month", month),
    supabase.from("profiles").select("id").eq("access_role", "director"),
  ]);
  if (records.error || directors.error) return null;
  return {
    records: (records.data ?? []) as PayrollRecord[],
    directorIds: new Set((directors.data ?? []).map((d) => d.id as string)),
  };
}

// "Hiện cho nhân viên xem" on Bảng lương: hands the month's payslips out on
// the web, without the email, so each person can read theirs and press
// "Xác nhận". Each gets a push naming the month — never an amount.
export async function showPayrollToStaff(monthStartInput: string): Promise<PayslipVisibilityResult> {
  const { supabase, user } = await requireHrManager();
  const month = firstOfMonth(monthStartInput);
  const found = await monthWithDirectors(supabase, month);
  if (!found) return { ok: false };
  const targets = releaseTargets(found.records, found.directorIds);
  if (targets.length === 0) return { ok: true, records: [] };

  const { data, error } = await supabase
    .from("payroll_records")
    .update({ released_at: new Date().toISOString() })
    .in(
      "id",
      targets.map((r) => r.id),
    )
    .is("released_at", null)
    .select("*");
  if (error) return { ok: false };
  const records = (data ?? []) as PayrollRecord[];

  after(async () => {
    await sendPushToUsers(
      records.map((r) => r.profile_id),
      {
        title: `Bảng lương ${payslipMonthName(month)} đã có`,
        body: "Mời bạn mở xem và bấm Xác nhận.",
        senderId: user.id,
        url: "/workspace/cham-cong",
        tag: `funti-payslip-${month}`,
      },
    ).catch(() => {});
  });

  return { ok: true, records };
}

// "Ẩn lại": takes them off the staff's web again, e.g. to fix the numbers
// first. Confirmations already pressed are kept; a payslip that's "Đã trả"
// stays readable.
export async function hidePayrollFromStaff(monthStartInput: string): Promise<PayslipVisibilityResult> {
  const { supabase } = await requireHrManager();
  const month = firstOfMonth(monthStartInput);
  const found = await monthWithDirectors(supabase, month);
  if (!found) return { ok: false };
  const targets = hideTargets(found.records, found.directorIds);
  if (targets.length === 0) return { ok: true, records: [] };

  const { data, error } = await supabase
    .from("payroll_records")
    .update({ released_at: null })
    .in(
      "id",
      targets.map((r) => r.id),
    )
    .eq("status", "draft")
    .select("*");
  if (error) return { ok: false };
  return { ok: true, records: (data ?? []) as PayrollRecord[] };
}

export async function getStaffSalary(profileId: string): Promise<StaffSalary | null> {
  const { supabase } = await requireHrManager();
  const { data } = await supabase.from("staff_salary").select("*").eq("profile_id", profileId).maybeSingle();
  return (data as StaffSalary) ?? null;
}

export async function upsertStaffSalary(
  profileId: string,
  monthlySalary: number,
  standardWorkDays: number,
  // Khoản cố định hằng tháng — left out to keep whatever is saved.
  recurringItems?: PayrollItem[],
): Promise<StaffSalary> {
  const { supabase } = await requireHrManager();
  const row: Partial<StaffSalary> & { profile_id: string } = {
    profile_id: profileId,
    monthly_salary: monthlySalary,
    standard_work_days: standardWorkDays,
  };
  if (recurringItems) {
    row.recurring_items = recurringItems
      .filter((it) => it.label.trim() && Number.isFinite(it.amount))
      .map((it) => ({ label: it.label.trim(), amount: it.amount }));
  }
  const { data, error } = await supabase.from("staff_salary").upsert(row, { onConflict: "profile_id" }).select("*").single();

  if (error || !data) {
    if (recurringItems && (error?.code === "PGRST204" || error?.code === "42703" || /recurring_items/.test(error?.message ?? ""))) {
      throw new Error("Chưa chạy file SQL payroll_recurring_items.sql trên Supabase — khoản cố định chưa lưu được.");
    }
    throw new Error("Không thể lưu lương cố định");
  }
  return data as StaffSalary;
}

// Director/PM view of every feedback message left on one payslip — shown
// in the payroll edit modal so a flagged mistake doesn't go unnoticed.
export async function listPayrollFeedback(payrollRecordId: string): Promise<PayrollFeedback[]> {
  const { supabase } = await requireHrManager();
  const { data } = await supabase
    .from("payroll_feedback")
    .select("*")
    .eq("payroll_record_id", payrollRecordId)
    .order("created_at", { ascending: true });
  return (data ?? []) as PayrollFeedback[];
}

// The caller's own payslip for the month — this is what backs the
// collapsible "Bảng lương của tôi" panel on the workspace Chấm công page.
// RLS's own "staff can read own payroll" policy is the real gate; the
// .eq("profile_id", user.id) here just narrows the query to match it.
//
// Only once it's been handed out — emailed or "Đã trả". sếp Phúc, 4/11/2026:
// staff see money when they get their payslip at the end of the month,
// never the daily rate or the running total while the month goes on. RLS
// does the same for staff; this also covers a Giám đốc/PM, who can read
// every row. Before salary_lock.sql adds released_at, months already over
// count as handed out.
export async function getMyPayroll(monthStartInput?: string): Promise<PayrollRecord | null> {
  const { supabase, user } = await requireUser();
  const monthStart = firstOfMonth(monthStartInput ?? vnToday());
  const { data } = await supabase
    .from("payroll_records")
    .select("*")
    .eq("profile_id", user.id)
    .eq("month", monthStart)
    .maybeSingle();
  const record = (data as PayrollRecord | null) ?? null;
  if (!record) return null;
  const released =
    record.status === "paid" ||
    (record.released_at === undefined ? monthStart < firstOfMonth(vnToday()) : record.released_at !== null);
  return released ? record : null;
}

export async function listMyPayrollFeedback(payrollRecordId: string): Promise<PayrollFeedback[]> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("payroll_feedback")
    .select("*")
    .eq("payroll_record_id", payrollRecordId)
    .eq("profile_id", user.id)
    .order("created_at", { ascending: true });
  return (data ?? []) as PayrollFeedback[];
}

export async function addMyPayrollFeedback(payrollRecordId: string, message: string): Promise<PayrollFeedback> {
  const { supabase, user } = await requireUser();
  const trimmed = message.trim();
  if (!trimmed) throw new Error("Cần nhập nội dung phản hồi.");

  const { data, error } = await supabase
    .from("payroll_feedback")
    .insert({ payroll_record_id: payrollRecordId, profile_id: user.id, message: trimmed })
    .select("*")
    .single();

  if (error || !data) throw new Error("Không thể gửi phản hồi.");

  // Scheduled with after() rather than fired-and-forgotten inline — on
  // Vercel's serverless runtime, a plain un-awaited promise can get cut off
  // the moment the response is sent (see the identical note in
  // sendDirectMessage in lib/actions/messages.ts).
  after(async () => {
    const [{ data: sender }, { data: directors }] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
      supabase.from("profiles").select("id").eq("access_role", "director"),
    ]);
    await Promise.all(
      (directors ?? []).map((d) =>
        sendPushToUser(d.id, {
          title: `${sender?.display_name ?? "Nhân viên"} phản hồi bảng lương`,
          body: trimmed,
          senderId: user.id,
          url: "/quan-tri/bang-luong",
          tag: `funti-payroll-feedback-${payrollRecordId}`,
        }).catch(() => {}),
      ),
    );
  });

  return data as PayrollFeedback;
}

// Director/PM Duyệt/Từ chối on one feedback message — the message and
// author stay exactly as the employee wrote them, only status changes.
export async function updatePayrollFeedbackStatus(feedbackId: string, status: PayrollFeedbackStatus): Promise<PayrollFeedback> {
  const { supabase } = await requireHrManager();
  const { data, error } = await supabase
    .from("payroll_feedback")
    .update({ status })
    .eq("id", feedbackId)
    .select("*")
    .single();

  if (error || !data) throw new Error("Không thể cập nhật phản hồi.");
  return data as PayrollFeedback;
}

// Board-level view of which of this month's records have an unresolved
// (pending) feedback message — drives the red dot on each staff card.
export async function listPendingPayrollFeedback(payrollRecordIds: string[]): Promise<PayrollFeedback[]> {
  const { supabase } = await requireHrManager();
  if (payrollRecordIds.length === 0) return [];
  const { data } = await supabase
    .from("payroll_feedback")
    .select("*")
    .in("payroll_record_id", payrollRecordIds)
    .eq("status", "pending");
  return (data ?? []) as PayrollFeedback[];
}

// Sidebar-level ids across every month — drives the red dot on the
// "Bảng lương" nav item itself, so a pending complaint is visible even
// before the director opens the board. Returns ids (not just a count) so
// the client can track them in a Set and stay exactly in sync via realtime
// INSERT/UPDATE/DELETE events instead of drifting from ambiguous deltas.
export async function listPendingPayrollFeedbackIds(): Promise<string[]> {
  const { supabase } = await requireHrManager();
  const { data } = await supabase.from("payroll_feedback").select("id").eq("status", "pending");
  return (data ?? []).map((r) => r.id as string);
}

// The caller's own bank account on file — lets someone double-check the
// director has the right one saved, right on their own payslip panel.
// RLS's own "staff can read own bank info" policy is the real gate here.
export async function getMyBankInfo(): Promise<StaffBankInfo | null> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("staff_bank_info").select("*").eq("profile_id", user.id).maybeSingle();
  return (data as StaffBankInfo) ?? null;
}

export async function getMyPayrollConfirmation(payrollRecordId: string): Promise<PayrollConfirmation | null> {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("payroll_confirmations")
    .select("*")
    .eq("payroll_record_id", payrollRecordId)
    .eq("profile_id", user.id)
    .maybeSingle();
  return (data as PayrollConfirmation) ?? null;
}

// A result rather than a thrown message: the live site hides a server
// error's text from the browser.
export type ConfirmPayslipResult = { ok: true; confirmation: PayrollConfirmation } | { ok: false; reason: "changed" | "failed" };

// "Xác nhận" is about the numbers on the employee's screen: if the payslip
// has changed, or been taken back, since they were loaded, nothing is
// confirmed and they're asked to look again.
export async function confirmMyPayroll(payrollRecordId: string, seen: PayslipNumbers): Promise<ConfirmPayslipResult> {
  const { supabase, user } = await requireUser();
  const { data: current, error: readError } = await supabase
    .from("payroll_records")
    .select("*")
    .eq("id", payrollRecordId)
    .eq("profile_id", user.id)
    .maybeSingle();
  if (readError) return { ok: false, reason: "failed" };
  const record = current as PayrollRecord | null;
  if (!record || !isHandedOut(record) || !samePayslip(record, seen)) return { ok: false, reason: "changed" };

  const { data, error } = await supabase
    .from("payroll_confirmations")
    .upsert(
      { payroll_record_id: payrollRecordId, profile_id: user.id, confirmed_at: new Date().toISOString() },
      { onConflict: "payroll_record_id" },
    )
    .select("*")
    .single();

  if (error || !data) return { ok: false, reason: "failed" };
  return { ok: true, confirmation: data as PayrollConfirmation };
}

// Director/PM board view — which of this month's already-loaded records
// have a confirmation, keyed by payroll_record_id for an O(1) lookup while
// rendering the staff grid.
export async function listPayrollConfirmations(payrollRecordIds: string[]): Promise<PayrollConfirmation[]> {
  const { supabase } = await requireHrManager();
  if (payrollRecordIds.length === 0) return [];
  const { data } = await supabase.from("payroll_confirmations").select("*").in("payroll_record_id", payrollRecordIds);
  return (data ?? []) as PayrollConfirmation[];
}
