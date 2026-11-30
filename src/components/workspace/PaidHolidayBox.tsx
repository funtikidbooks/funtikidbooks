"use client";

import { formatDayLabel } from "@/lib/constants/attendance";
import type { PaidHolidayInfo } from "@/lib/actions/paidHoliday";

// The "Nghỉ có lương" tick in the calendar's dialog for a "Nghỉ" day, with
// where that day stands and what pressing Lưu will do. Only Giám đốc and
// PM are shown it.
export function PaidHolidayBox({
  checked,
  disabled,
  onChange,
  loading,
  loadError,
  info,
  paidDate,
  date,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
  loading: boolean;
  loadError: string | null;
  // How the day stands, when it was looked up and is still the day picked.
  info: PaidHolidayInfo | null;
  // The day this tick has paid so far, and the day now picked.
  paidDate: string | null;
  date: string;
}) {
  const standing = !info
    ? null
    : info.paid >= info.team
      ? `Đang tính công cho cả ${info.team} bạn.`
      : info.paid > 0
        ? `Đang tính công cho ${info.paid}/${info.team} bạn.`
        : "Chưa tính công cho bạn nào.";
  const onSave =
    checked && paidDate !== date
      ? paidDate
        ? `Bấm Lưu để chuyển ngày công từ ${formatDayLabel(paidDate)} sang ngày này.`
        : "Bấm Lưu để tính công."
      : !checked && paidDate
        ? "Bấm Lưu để bỏ ngày công đã tính."
        : !checked && !info
          ? "Không tick thì ngày nghỉ này không tính công."
          : null;

  return (
    <div
      className="flex flex-col gap-1.5 rounded-[10px] px-3.5 py-3"
      style={{
        border: `1.5px solid ${checked ? "var(--color-accent-500)" : "var(--color-neutral-200)"}`,
        background: checked ? "var(--color-accent-100)" : "transparent",
      }}
    >
      <label className="flex items-start gap-2.5 text-[15px] font-semibold cursor-pointer">
        <input
          type="checkbox"
          className="mt-[3px] flex-none"
          style={{ width: 17, height: 17 }}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled || loading || !!loadError}
        />
        <span>Nghỉ có lương — cả công ty được tính 1 ngày công</span>
      </label>
      <p className="text-[14px]" style={{ color: "var(--color-neutral-700)" }} aria-live="polite">
        {loading
          ? "Đang xem ngày công…"
          : loadError
            ? `${loadError} Bấm Lưu lúc này thì ngày công không đổi.`
            : [standing, onSave].filter(Boolean).join(" ")}
      </p>
      {info && info.cameIn.length > 0 && (
        <p className="text-[14px]" style={{ color: "var(--color-neutral-700)" }}>
          Giữ nguyên chấm công của {info.cameIn.join(", ")} (có đi làm hôm đó).
        </p>
      )}
    </div>
  );
}
