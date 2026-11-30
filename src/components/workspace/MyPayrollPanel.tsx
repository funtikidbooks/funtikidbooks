"use client";

import { useState } from "react";
import { MyPayslip } from "@/components/workspace/MyPayslip";

// Collapsed by default on the workspace Chấm công page — a quiet link to
// "what did I actually get paid this month", not something that competes
// with the attendance calendar for attention. The payslip is only fetched
// once it's opened.
export function MyPayrollPanel({ monthStart }: { monthStart: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="card elev-sm" style={{ maxWidth: 480 }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <span className="text-[15px] font-bold flex items-center gap-2">💰 Bảng lương tháng này</span>
        <span aria-hidden style={{ color: "var(--color-neutral-400)" }}>
          {open ? "▲" : "▼"}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4" style={{ borderTop: "1px solid var(--color-neutral-100)" }}>
          <MyPayslip key={monthStart} monthStart={monthStart} />
        </div>
      )}
    </div>
  );
}
