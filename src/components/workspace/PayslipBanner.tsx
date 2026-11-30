"use client";

import { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { MyPayslip, PAYSLIP_CONFIRMED_EVENT } from "@/components/workspace/MyPayslip";
import { createClient, ensureBrowserSession } from "@/lib/supabase/client";
import { fetchPayslipsToConfirm, payslipMonthName, type PayslipToConfirm } from "@/lib/payslip";

// The reminder under the workspace's top bar while a payslip that's been
// handed out waits for its owner's "Xác nhận". No amounts here — the screen
// may be in plain view; they show once the person opens it.
export function PayslipBanner({ currentUserId, initial }: { currentUserId: string; initial: PayslipToConfirm[] }) {
  const [pending, setPending] = useState(initial);
  // A fresh server render (router.refresh) brings a newer list.
  const [fromServer, setFromServer] = useState(initial);
  if (initial !== fromServer) {
    setFromServer(initial);
    setPending(initial);
  }
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const close = useCallback(() => setOpenMonth(null), []);

  const reload = useCallback(async () => {
    try {
      // A woken iPhone tab can query with no session and get [] back.
      await ensureBrowserSession();
      setPending(await fetchPayslipsToConfirm(createClient(), currentUserId));
    } catch {
      // Keep what's on screen; the next change or return to the app retries.
    }
  }, [currentUserId]);

  // Live: a payslip shown, taken back or recalculated, or confirmed on
  // another device. Coming back to the app re-reads too, in case the socket
  // slept.
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A moment's wait: a director's save changes the payslip first and
    // clears its confirmation right after.
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void reload(), 800);
    };
    const channel = supabase
      .channel(`payslip-banner-${currentUserId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "payroll_records", filter: `profile_id=eq.${currentUserId}` }, soon)
      .on("postgres_changes", { event: "*", schema: "public", table: "payroll_confirmations" }, soon)
      .subscribe();
    const onVisible = () => {
      if (document.visibilityState === "visible") soon();
    };
    const onConfirmed = (e: Event) => {
      setPending((prev) => prev.filter((p) => p.id !== (e as CustomEvent<string>).detail));
      soon();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", soon);
    window.addEventListener(PAYSLIP_CONFIRMED_EVENT, onConfirmed);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", soon);
      window.removeEventListener(PAYSLIP_CONFIRMED_EVENT, onConfirmed);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, reload]);

  const next = pending[0];

  return (
    <>
      {next && (
        <div
          role="status"
          className="no-print flex-none flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-3 py-2 text-center"
          style={{ background: "var(--color-accent-100)", borderBottom: "1px solid var(--color-accent-300)" }}
        >
          <span className="text-[15px] font-semibold" style={{ color: "var(--color-accent-800)" }}>
            💰 Bảng lương {payslipMonthName(next.month)} của bạn đã có
            {pending.length > 1 ? ` (còn ${pending.length - 1} tháng nữa)` : ""}.
          </span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpenMonth(next.month)}>
            Xem và xác nhận
          </button>
        </div>
      )}

      {openMonth && (
        <Modal onClose={close} maxWidth={480} sheetOnPhone>
          <div className="px-4 sm:px-5 pt-4 pb-5">
            <div className="flex items-center justify-between gap-3">
              {/* Body font: the heading font draws "11" like "II". */}
              <h2 className="text-[18px]" style={{ fontFamily: "var(--font-body)" }}>
                💰 Bảng lương {payslipMonthName(openMonth)} {openMonth.slice(0, 4)}
              </h2>
              <button type="button" onClick={close} className="btn-icon flex-none" style={{ width: 36, height: 36, padding: 0 }} aria-label="Đóng">
                ✕
              </button>
            </div>
            <MyPayslip key={openMonth} monthStart={openMonth} />
          </div>
        </Modal>
      )}
    </>
  );
}
