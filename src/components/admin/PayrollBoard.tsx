"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  hidePayrollFromStaff,
  listPayrollConfirmations,
  listPayrollForMonth,
  listPendingPayrollFeedback,
  sendPayrollEmailsForMonth,
  showPayrollToStaff,
} from "@/lib/actions/payroll";
import { AttendanceAvatar } from "@/components/admin/AttendanceEditCellModal";
import { PayrollEditModal } from "@/components/admin/PayrollEditModal";
import { MONTH_LABELS, addMonths, firstOfMonth, vnToday } from "@/lib/constants/attendance";
import { PAYSLIP_CONFIRM_FROM, confirmStanding, hideTargets, isHandedOut, releaseTargets, samePayslip } from "@/lib/payslip";
import type { PayrollConfirmation, PayrollFeedback, PayrollRecord, Profile } from "@/lib/types";

function formatVnd(n: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n);
}

function netTotal(r: PayrollRecord) {
  return r.base_salary + r.items.reduce((sum, it) => sum + it.amount, 0);
}

export function PayrollBoard({
  initialRecords,
  initialConfirmedIds,
  initialPendingFeedbackIds,
  staff,
}: {
  initialRecords: PayrollRecord[];
  initialConfirmedIds: string[];
  initialPendingFeedbackIds: string[];
  staff: Profile[];
}) {
  const [monthStart, setMonthStart] = useState(() => firstOfMonth(vnToday()));
  const [records, setRecords] = useState(initialRecords);
  const [confirmedIds, setConfirmedIds] = useState<Set<string>>(() => new Set(initialConfirmedIds));
  const [pendingFeedbackIds, setPendingFeedbackIds] = useState<Set<string>>(() => new Set(initialPendingFeedbackIds));
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [sendingAllEmails, setSendingAllEmails] = useState(false);
  // "Hiện cho nhân viên xem" / "Ẩn lại" under way, and how it went.
  const [changingVisibility, setChangingVisibility] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; month: string; text: string } | null>(null);
  const monthStartRef = useRef(monthStart);
  useEffect(() => {
    monthStartRef.current = monthStart;
  }, [monthStart]);

  const directorIds = useMemo(() => new Set(staff.filter((p) => p.access_role === "director").map((p) => p.id)), [staff]);

  // What "Hiện cho nhân viên xem" would hand out, what "Ẩn lại" would take
  // back, and who hasn't pressed "Xác nhận" yet. Only from the month the
  // staff started being asked to.
  const asksToConfirm = monthStart >= PAYSLIP_CONFIRM_FROM;
  const toShow = asksToConfirm ? releaseTargets(records, directorIds) : [];
  const toHide = asksToConfirm ? hideTargets(records, directorIds) : [];
  const standing = confirmStanding(records, confirmedIds, directorIds);
  const nameOf = (profileId: string) => staff.find((p) => p.id === profileId)?.display_name;
  const waitingNames = standing.waitingProfileIds
    .map(nameOf)
    .filter(Boolean)
    .sort((a, b) => a!.localeCompare(b!, "vi"))
    .join(", ");

  function applyRecords(changed: PayrollRecord[]) {
    const byId = new Map(changed.map((r) => [r.id, r]));
    setRecords((prev) => prev.map((r) => byId.get(r.id) ?? r));
  }

  async function changeVisibility(show: boolean) {
    if (changingVisibility) return;
    const month = monthStart;
    const question = show
      ? `Hiện bảng lương ${monthLabel} cho ${toShow.length} nhân viên xem trên web?\n\n` +
        "Mỗi bạn chỉ thấy phiếu của mình, kèm nút Xác nhận, và nhận một thông báo (không ghi số tiền). Không gồm Giám đốc." +
        (month === firstOfMonth(vnToday())
          ? "\n\nTháng này chưa hết: nếu chấm công còn đổi, phiếu tự tính lại và bạn bị đổi số phải xác nhận lại."
          : "")
      : `Ẩn lại bảng lương ${monthLabel} của ${toHide.length} nhân viên?\n\n` +
        "Các bạn không xem được trên web nữa cho tới khi sếp hiện lại. Xác nhận đã bấm vẫn được giữ.";
    if (!confirm(question)) return;
    setChangingVisibility(true);
    setNotice(null);
    const failed = show ? "Chưa hiện được, bấm lại nhé." : "Chưa ẩn được, bấm lại nhé.";
    try {
      const result = show ? await showPayrollToStaff(month) : await hidePayrollFromStaff(month);
      if (!result.ok) {
        setNotice({ ok: false, month, text: failed });
        return;
      }
      if (month === monthStartRef.current) applyRecords(result.records);
      const count = result.records.length;
      setNotice({
        ok: true,
        month,
        text: show ? `Đã hiện bảng lương cho ${count} bạn và gửi thông báo.` : `Đã ẩn bảng lương của ${count} bạn.`,
      });
    } catch {
      setNotice({ ok: false, month, text: failed });
    } finally {
      setChangingVisibility(false);
    }
  }

  async function handleSendAllEmails() {
    if (sendingAllEmails) return;
    // Directors' own payslips are never part of "gửi cho tất cả".
    const toStaff = records.filter((r) => !directorIds.has(r.profile_id)).length;
    if (toStaff === 0) {
      alert("Tháng này chưa có bảng lương nhân viên nào để gửi.");
      return;
    }
    if (!confirm(`Gửi email phiếu lương ${monthLabel} cho ${toStaff} nhân viên — mỗi người một email riêng, không gửi cho Giám đốc?`)) return;
    setSendingAllEmails(true);
    try {
      const { sent, failed } = await sendPayrollEmailsForMonth(monthStart);
      alert(failed > 0 ? `Đã gửi ${sent} email, ${failed} email gửi lỗi.` : `Đã gửi ${sent} email thành công.`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Không thể gửi email.");
    } finally {
      setSendingAllEmails(false);
    }
  }

  const byProfile = useMemo(() => new Map(records.map((r) => [r.profile_id, r])), [records]);

  // Attendance edits recompute an existing payroll row's base_salary
  // server-side (see syncPayrollForAttendanceChange) — this is what makes
  // that show up on the board immediately instead of only after the next
  // goToMonth refetch. Reads monthStart via a ref rather than closing over
  // it directly since this effect only subscribes once, on mount.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("payroll-records-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "payroll_records" }, (payload) => {
        const isDelete = payload.eventType === "DELETE";
        const row = (isDelete ? payload.old : payload.new) as PayrollRecord;
        if (row.month !== monthStartRef.current) return;
        setRecords((prev) => {
          if (isDelete) return prev.filter((r) => r.id !== row.id);
          const idx = prev.findIndex((r) => r.id === row.id);
          return idx === -1 ? [...prev, row] : prev.map((r, i) => (i === idx ? row : r));
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // A confirmation landing for a payslip that isn't this month's doesn't
  // hurt anything — nothing currently rendered ever looks it up — so this
  // subscribes broadly rather than trying to filter by the current month
  // server-side (postgres_changes filters can't express "id in this list").
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("payroll-confirmations-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "payroll_confirmations" }, (payload) => {
        const isDelete = payload.eventType === "DELETE";
        const row = (isDelete ? payload.old : payload.new) as PayrollConfirmation;
        setConfirmedIds((prev) => {
          const next = new Set(prev);
          if (isDelete) next.delete(row.payroll_record_id);
          else next.add(row.payroll_record_id);
          return next;
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Same broad-subscribe-no-month-filter reasoning as the confirmations
  // channel above — a pending id from another month sitting unused in the
  // set is harmless since only this month's byProfile lookup ever reads it.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("payroll-feedback-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "payroll_feedback" }, (payload) => {
        const isDelete = payload.eventType === "DELETE";
        const row = (isDelete ? payload.old : payload.new) as PayrollFeedback;
        setPendingFeedbackIds((prev) => {
          const next = new Set(prev);
          if (isDelete || row.status !== "pending") next.delete(row.payroll_record_id);
          else next.add(row.payroll_record_id);
          return next;
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function goToMonth(newStart: string) {
    setMonthStart(newStart);
    setLoading(true);
    try {
      const monthRecords = await listPayrollForMonth(newStart);
      setRecords(monthRecords);
      const recordIds = monthRecords.map((r) => r.id);
      const [confirmations, pendingFeedback] = await Promise.all([
        listPayrollConfirmations(recordIds),
        listPendingPayrollFeedback(recordIds),
      ]);
      setConfirmedIds(new Set(confirmations.map((c) => c.payroll_record_id)));
      setPendingFeedbackIds(new Set(pendingFeedback.map((f) => f.payroll_record_id)));
    } catch {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }

  function handleSaved(record: PayrollRecord) {
    const before = records.find((r) => r.profile_id === record.profile_id);
    setRecords((prev) => {
      const idx = prev.findIndex((r) => r.profile_id === record.profile_id);
      if (idx === -1) return [...prev, record];
      return prev.map((r, i) => (i === idx ? record : r));
    });
    // A save that changes what the employee reads clears their "Xác nhận"
    // server-side — drop it here too instead of waiting for the realtime
    // DELETE to round-trip back.
    if (before && samePayslip(before, record)) return;
    setConfirmedIds((prev) => {
      if (!prev.has(record.id)) return prev;
      const next = new Set(prev);
      next.delete(record.id);
      return next;
    });
  }

  // Where one payslip stands, in words, under the amount on a card.
  function cardStatus(record: PayrollRecord) {
    const confirmed = confirmedIds.has(record.id);
    const asked = asksToConfirm && !directorIds.has(record.profile_id) && isHandedOut(record);
    if (record.status === "paid") {
      return { color: "var(--status-green)", text: confirmed ? "Đã trả · đã xác nhận" : asked ? "Đã trả · chưa xác nhận" : "Đã trả" };
    }
    if (confirmed) return { color: "var(--status-green)", text: "✓ Đã xác nhận" };
    if (asked) return { color: "var(--status-yellow)", text: "Chờ xác nhận" };
    if (record.released_at) return { color: "var(--status-blue)", text: "Đã gửi phiếu" };
    return { color: "var(--color-neutral-500)", text: "Nháp" };
  }

  const d = new Date(`${monthStart}T00:00:00`);
  const monthLabel = `${MONTH_LABELS[d.getMonth()]} ${d.getFullYear()}`;

  return (
    <div className="flex-1 flex flex-col p-6 gap-5 overflow-y-auto">
      <div>
        <h1 className="text-xl">Bảng lương</h1>
        <p className="text-sm mt-1" style={{ color: "var(--color-neutral-500)" }}>
          Chỉ Giám đốc xem được. Bấm vào một thẻ để lập/sửa lương — có thể áp dụng khấu trừ gợi ý từ dữ liệu chấm công.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => goToMonth(addMonths(monthStart, -1))} className="btn-icon" aria-label="Tháng trước">
          ←
        </button>
        <span className="text-sm font-bold">{monthLabel}</span>
        <button type="button" onClick={() => goToMonth(addMonths(monthStart, 1))} className="btn-icon" aria-label="Tháng sau">
          →
        </button>
        {monthStart !== firstOfMonth(vnToday()) && (
          <button type="button" onClick={() => goToMonth(firstOfMonth(vnToday()))} className="btn btn-ghost btn-sm">
            Tháng này
          </button>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">
          {toShow.length > 0 && !loading && (
            <button type="button" onClick={() => changeVisibility(true)} className="btn btn-primary btn-sm" disabled={changingVisibility}>
              {changingVisibility ? "Đang làm…" : `👁 Hiện cho nhân viên xem (${toShow.length})`}
            </button>
          )}
          <button type="button" onClick={handleSendAllEmails} className="btn btn-secondary btn-sm" disabled={sendingAllEmails}>
            {sendingAllEmails ? "Đang gửi…" : "📧 Gửi email phiếu lương cho tất cả"}
          </button>
        </div>
      </div>

      {notice && notice.month === monthStart && (
        <p
          className="flex-none text-[15px] font-semibold"
          role="status"
          style={{ color: notice.ok ? "var(--status-green)" : "var(--status-red)" }}
        >
          {notice.text}
        </p>
      )}

      {asksToConfirm && !loading && standing.shown > 0 && (
        <div className="card flex-none flex flex-col gap-1.5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[15px] font-bold">
              Đã xác nhận: {standing.confirmed}/{standing.shown} bạn
            </span>
            {toHide.length > 0 && (
              <button type="button" onClick={() => changeVisibility(false)} className="btn btn-ghost btn-sm" disabled={changingVisibility}>
                Ẩn lại
              </button>
            )}
          </div>
          {waitingNames ? (
            <p className="text-[15px]" style={{ color: "var(--color-neutral-700)" }}>
              Chưa xác nhận: {waitingNames}
            </p>
          ) : (
            <p className="text-[15px] font-semibold" style={{ color: "var(--status-green)" }}>
              ✓ Các bạn đã xác nhận hết.
            </p>
          )}
        </div>
      )}

      {staff.length === 0 ? (
        <p className="text-sm" style={{ color: "var(--color-neutral-500)" }}>
          Chưa có nhân viên nào.
        </p>
      ) : (
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", opacity: loading ? 0.6 : 1 }}
        >
          {staff.map((p) => {
            const record = byProfile.get(p.id);
            const hasPendingFeedback = !!record && pendingFeedbackIds.has(record.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setEditing(p)}
                className="card elev-sm fk-staff-card flex flex-col items-center gap-2 p-4 text-center relative"
              >
                {hasPendingFeedback && (
                  <span
                    title="Có thắc mắc lương chưa xử lý"
                    className="absolute rounded-full"
                    style={{ top: 10, right: 10, width: 10, height: 10, background: "var(--status-red)" }}
                  />
                )}
                <AttendanceAvatar profile={p} size={44} />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-sm truncate max-w-[160px]">{p.display_name}</span>
                  <span className="text-[11px]" style={{ color: "var(--color-neutral-500)" }}>
                    {p.access_role === "director" ? "Giám đốc" : p.role || "Nhân viên"}
                  </span>
                </div>
                {record ? (
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-sm font-bold">{formatVnd(netTotal(record))}</span>
                    {/* A draft the employee can't see yet (salary_lock.sql)
                        until it's shown, emailed or paid. */}
                    <span className="text-[13px] font-bold" style={{ color: cardStatus(record).color }}>
                      {cardStatus(record).text}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs font-bold" style={{ color: "var(--color-neutral-400)" }}>
                    Chưa lập bảng lương
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {editing && (
        <PayrollEditModal
          profile={editing}
          month={monthStart}
          record={byProfile.get(editing.id)}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
