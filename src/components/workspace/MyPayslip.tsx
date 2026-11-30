"use client";

import { useEffect, useState } from "react";
import {
  addMyPayrollFeedback,
  confirmMyPayroll,
  getMyBankInfo,
  getMyPayroll,
  getMyPayrollConfirmation,
  listMyPayrollFeedback,
} from "@/lib/actions/payroll";
import { bankColor, formatAccountNumber } from "@/lib/bankDisplay";
import { ImageLightbox } from "@/components/workspace/ImageLightbox";
import type { PayrollConfirmation, PayrollFeedback, PayrollRecord, StaffBankInfo } from "@/lib/types";

// Said by whichever copy of a payslip was confirmed, so the reminder banner
// and the Chấm công panel catch up without a reload. detail: its id.
export const PAYSLIP_CONFIRMED_EVENT = "funti-payslip-confirmed";

function formatVnd(n: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(n);
}

function vnDateTime(iso: string) {
  return new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
}

// One month's payslip as its owner reads it: their bank account, the lines
// as emailed, "Xác nhận" and a message to the manager. Shown by the Chấm công
// panel and by the banner's dialog — give it key={monthStart}.
export function MyPayslip({ monthStart }: { monthStart: string }) {
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumped to read it all again.
  const [version, setVersion] = useState(0);
  const [record, setRecord] = useState<PayrollRecord | null>(null);
  const [bankInfo, setBankInfo] = useState<StaffBankInfo | null>(null);
  const [qrLightboxOpen, setQrLightboxOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<PayrollConfirmation | null>(null);
  const [feedback, setFeedback] = useState<PayrollFeedback[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // The numbers moved while they were looking, so nothing was confirmed.
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [rec, myBankInfo] = await Promise.all([getMyPayroll(monthStart), getMyBankInfo()]);
        const [feedbackList, myConfirmation] = rec
          ? await Promise.all([listMyPayrollFeedback(rec.id), getMyPayrollConfirmation(rec.id)])
          : [[], null];
        if (cancelled) return;
        // Together, so "Xác nhận" never shows for a moment on a payslip
        // that's already confirmed.
        setRecord(rec);
        setBankInfo(myBankInfo);
        setFeedback(feedbackList);
        setConfirmation(myConfirmation);
        setLoadFailed(false);
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [monthStart, version]);

  const recordId = record?.id;
  const unconfirmed = !confirmation;
  useEffect(() => {
    function onConfirmed(e: Event) {
      if (unconfirmed && (e as CustomEvent<string>).detail === recordId) setVersion((v) => v + 1);
    }
    window.addEventListener(PAYSLIP_CONFIRMED_EVENT, onConfirmed);
    return () => window.removeEventListener(PAYSLIP_CONFIRMED_EVENT, onConfirmed);
  }, [recordId, unconfirmed]);

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!record || !message.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const saved = await addMyPayrollFeedback(record.id, message);
      setFeedback((prev) => [...prev, saved]);
      setMessage("");
    } catch {
      setError("Chưa gửi được, bạn bấm Gửi lại nhé.");
    } finally {
      setSending(false);
    }
  }

  async function handleConfirm() {
    if (!record || confirming) return;
    setConfirming(true);
    setError(null);
    setChanged(false);
    try {
      const result = await confirmMyPayroll(record.id, {
        base_salary: record.base_salary,
        work_days: record.work_days,
        fixed_amount: record.fixed_amount,
        items: record.items,
        note: record.note,
      });
      if (result.ok) {
        setConfirmation(result.confirmation);
        window.dispatchEvent(new CustomEvent(PAYSLIP_CONFIRMED_EVENT, { detail: record.id }));
      } else if (result.reason === "changed") {
        setChanged(true);
        setVersion((v) => v + 1);
      } else {
        setError("Chưa xác nhận được, bạn bấm lại nhé.");
      }
    } catch {
      setError("Chưa xác nhận được, bạn bấm lại nhé.");
    } finally {
      setConfirming(false);
    }
  }

  if (loading) {
    return (
      <p className="text-[14px] pt-3" style={{ color: "var(--color-neutral-500)" }}>
        Đang tải…
      </p>
    );
  }
  if (loadFailed) {
    return (
      <div className="flex flex-wrap items-center gap-2 pt-3">
        <p className="text-[14px] font-semibold" style={{ color: "var(--status-red)" }}>
          Chưa tải được bảng lương.
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setLoading(true);
            setVersion((v) => v + 1);
          }}
        >
          Thử lại
        </button>
      </div>
    );
  }

  const total = (record?.base_salary ?? 0) + (record?.items.reduce((sum, it) => sum + it.amount, 0) ?? 0);

  return (
    <div className="flex flex-col gap-4 pt-3">
      {bankInfo && (bankInfo.bank_name || bankInfo.account_number) && (
        <div className="rounded-[10px] p-3 flex items-center gap-2" style={{ background: bankColor(bankInfo.bank_name) }}>
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <span className="text-[13px] font-bold text-white/90">{bankInfo.bank_name || "Ngân hàng"}</span>
            <span className="text-[15px] font-bold text-white font-mono tracking-wide">
              {bankInfo.account_number ? formatAccountNumber(bankInfo.account_number) : "—"}
            </span>
            {bankInfo.account_holder && <span className="text-[13px] text-white/80">{bankInfo.account_holder}</span>}
          </div>
          {bankInfo.qr_image_url && (
            <button type="button" onClick={() => setQrLightboxOpen(true)} className="flex-none" title="Xem mã QR cỡ lớn">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bankInfo.qr_image_url}
                alt="Mã QR chuyển khoản"
                className="rounded-[6px] object-cover"
                style={{ width: 52, height: 52, background: "#fff" }}
              />
            </button>
          )}
        </div>
      )}
      {bankInfo?.qr_image_url && qrLightboxOpen && (
        <ImageLightbox url={bankInfo.qr_image_url} filename="Mã QR chuyển khoản" onClose={() => setQrLightboxOpen(false)} />
      )}

      {changed && record && (
        <p className="text-[14px] font-semibold" role="status" style={{ color: "var(--status-red)" }}>
          Bảng lương vừa được cập nhật. Bạn xem lại số mới ở dưới rồi bấm Xác nhận nhé.
        </p>
      )}

      {!record ? (
        <p className="text-[14px]" style={{ color: "var(--color-neutral-500)" }}>
          Chưa có bảng lương cho tháng này.
        </p>
      ) : (
        <>
          {/* The payslip as emailed (lib/mail.ts sendPayslipEmail) — no
              lương cứng / per-day rate line (sếp Phúc, 4/11/2026). */}
          <div className="flex flex-col gap-1.5 text-[15px]">
            <div className="flex justify-between gap-3">
              <span style={{ color: "var(--color-neutral-600)" }}>
                {record.fixed_amount !== null
                  ? "Lương cứng tháng này"
                  : `Lương theo ngày công${record.work_days !== null ? ` (${record.work_days} ngày)` : ""}`}
              </span>
              <span className="flex-none">{formatVnd(record.base_salary)}</span>
            </div>
            {record.items.map((it, i) => (
              <div key={i} className="flex justify-between gap-3">
                <span style={{ color: "var(--color-neutral-600)" }}>{it.label}</span>
                <span className="flex-none" style={{ color: it.amount < 0 ? "var(--status-red)" : undefined }}>
                  {it.amount < 0 ? "-" : "+"}
                  {formatVnd(Math.abs(it.amount))}
                </span>
              </div>
            ))}
            <div className="flex justify-between gap-3 text-[18px] font-bold pt-2 mt-0.5" style={{ borderTop: "1px solid var(--color-neutral-200)" }}>
              <span>Thực nhận</span>
              <span>{formatVnd(total)}</span>
            </div>
            {record.note && (
              <p className="text-[14px] whitespace-pre-wrap" style={{ color: "var(--color-neutral-700)" }}>
                Ghi chú: {record.note}
              </p>
            )}
            <span className="text-[13px] font-semibold" style={{ color: record.status === "paid" ? "var(--status-green)" : "var(--color-neutral-500)" }}>
              {record.status === "paid" ? "Đã trả" : "Chưa trả"}
            </span>
          </div>

          {confirmation ? (
            <p className="text-[15px] font-bold" role="status" style={{ color: "var(--status-green)" }}>
              ✓ Bạn đã xác nhận lúc {vnDateTime(confirmation.confirmed_at)}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirm}
                className="btn btn-primary w-full"
                style={{ minHeight: 46, fontSize: 16 }}
                disabled={confirming}
              >
                {confirming ? "Đang xác nhận…" : "✓ Xác nhận bảng lương"}
              </button>
              <p className="text-[14px]" style={{ color: "var(--color-neutral-700)" }}>
                Số liệu đúng thì bấm Xác nhận. Chỗ nào chưa đúng thì đừng bấm, nhắn cho quản lý ở ô bên dưới.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-bold tracking-[0.06em]" style={{ color: "var(--color-neutral-500)" }}>
              PHẢN HỒI CỦA BẠN
            </span>
            {feedback.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {feedback.map((f) => (
                  <div key={f.id} className="text-[14px] p-2.5 rounded-[8px]" style={{ background: "var(--color-surface)" }}>
                    <p className="whitespace-pre-wrap">{f.message}</p>
                    <span className="text-[12px]" style={{ color: "var(--color-neutral-500)" }}>
                      {vnDateTime(f.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={submitFeedback} className="flex items-center gap-2">
              <input
                className="input flex-1 min-w-0"
                style={{ padding: "8px 10px", fontSize: 15 }}
                placeholder="Nhắn cho quản lý…"
                aria-label="Nhắn cho quản lý về bảng lương"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm flex-none" disabled={sending || !message.trim()}>
                {sending ? "…" : "Gửi"}
              </button>
            </form>
          </div>
        </>
      )}

      {error && (
        <p className="text-[14px] font-semibold" role="alert" style={{ color: "var(--status-red)" }}>
          {error}
        </p>
      )}
    </div>
  );
}
