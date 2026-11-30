"use client";

import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { createClient } from "@/lib/supabase/client";
import { createCalendarEvent, deleteCalendarEvent, updateCalendarEvent } from "@/lib/actions/calendar";
import { getPaidHoliday, setPaidHoliday, type PaidHolidayInfo } from "@/lib/actions/paidHoliday";
import { PaidHolidayBox } from "@/components/workspace/PaidHolidayBox";
import { EVENT_CATEGORIES, categoryOf, holidayOn } from "@/lib/constants/calendar";
import { formatDayLabel, toVnDateString, vnToday } from "@/lib/constants/attendance";
import { paidHolidayNotice, paidHolidaySteps } from "@/lib/paidHoliday";
import type { CalendarEvent, EventCategory } from "@/lib/types";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toDateInputValue(iso: string) {
  const d = new Date(iso);
  return dateKey(d);
}

function toTimeInputValue(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Explicit timeZone — without it this reads the server's own timezone
// (UTC on Vercel) instead of Vietnam's, a real hydration-mismatch source
// since it's rendered directly in the always-visible month grid below;
// see MeetingHub.tsx's own comment on the same fix.
function formatTime(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}

// Same fix, for grouping a real event timestamp into its Vietnam
// calendar day — distinct from `dateKey` above, which is only ever fed a
// pure calendar Date object (grid cells) and is safe to read locally.
function vnEventDateKey(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
}

function monthGrid(viewDate: Date): Date[] {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - firstWeekday);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

const MONTH_LABELS = [
  "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
  "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
];

export function CalendarView({ currentUserId, isDirector, canPayHoliday, initialEvents }: {
  currentUserId: string;
  isDirector: boolean;
  // Giám đốc and PM: may count a "Nghỉ" day as paid for everyone.
  canPayHoliday: boolean;
  initialEvents: CalendarEvent[];
}) {
  const [events, setEvents] = useState(initialEvents);
  // What the last save did to pay, shown until closed.
  const [notice, setNotice] = useState<string | null>(null);
  // Same reasoning as `today` below: builds off vnToday()'s explicit
  // Vietnam-timezone date instead of a bare `new Date()`, whose month/year
  // could otherwise come out a day off between server and client right
  // around a month boundary.
  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = vnToday().split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
  const [enabledCategories, setEnabledCategories] = useState<Set<EventCategory>>(
    () => new Set(EVENT_CATEGORIES.map((c) => c.id)),
  );
  const [createDate, setCreateDate] = useState<Date | null>(null);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      if (!enabledCategories.has(ev.category)) continue;
      // "Nghỉ" events don't get a pill in the list — they turn the whole
      // day cell red instead, same as the fixed public holidays.
      if (ev.category === "off") continue;
      const key = vnEventDateKey(ev.start_at);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.start_at.localeCompare(b.start_at));
    return map;
  }, [events, enabledCategories]);

  // Any "Nghỉ" (day off) event marks its whole day the same way a fixed
  // public holiday does — keyed by day so a day with both just shows one.
  const offDayByKey = useMemo(() => {
    const map = new Map<string, CalendarEvent>();
    if (!enabledCategories.has("off")) return map;
    for (const ev of events) {
      if (ev.category !== "off") continue;
      map.set(vnEventDateKey(ev.start_at), ev);
    }
    return map;
  }, [events, enabledCategories]);

  const grid = useMemo(() => monthGrid(viewDate), [viewDate]);
  // vnToday() (an explicit Asia/Ho_Chi_Minh formatted string), not
  // `new Date()` — plain `new Date()` here read "today" using whatever
  // timezone the *runtime* happens to be in, which meant the server
  // (Vercel, UTC) and a browser in Vietnam (UTC+7) genuinely disagreed on
  // which calendar date was "today" for roughly 7 hours out of every day —
  // exactly the gap between UTC's midnight and Vietnam's. That's what the
  // "today" highlight below is compared against, so server-rendered HTML
  // and the client's own hydration render could land on two different
  // cells for a large chunk of each day, not just some rare instant at
  // midnight — the recurring "Minified React error #418" on this page.
  const today = vnToday();

  function changeMonth(delta: number) {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + delta, 1));
  }

  function toggleCategory(id: EventCategory) {
    setEnabledCategories((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // As soon as the event is saved, before anything else the dialog still
  // has to do.
  function handleStored(ev: CalendarEvent) {
    setEvents((prev) => (prev.some((x) => x.id === ev.id) ? prev.map((x) => (x.id === ev.id ? ev : x)) : [...prev, ev]));
  }

  function closeDialog(message?: string) {
    setCreateDate(null);
    setEditingEvent(null);
    if (message) setNotice(message);
  }

  // The company calendar is exactly the kind of shared view several people
  // glance at (or add a meeting to) at once — an event someone else just
  // created/edited/deleted shows up immediately instead of needing a reload.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("calendar-events-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "calendar_events" }, (payload) => {
        const row = payload.new as CalendarEvent;
        setEvents((prev) => (prev.some((e) => e.id === row.id) ? prev : [...prev, row]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "calendar_events" }, (payload) => {
        const row = payload.new as CalendarEvent;
        setEvents((prev) => prev.map((e) => (e.id === row.id ? row : e)));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "calendar_events" }, (payload) => {
        const old = payload.old as { id: string };
        setEvents((prev) => prev.filter((e) => e.id !== old.id));
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  function handleDeleted(id: string) {
    setEvents((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="flex items-start justify-between gap-4 mb-1">
        <div>
          <h1 className="text-xl">Lịch</h1>
          <p className="text-sm mt-1" style={{ color: "var(--color-neutral-600)" }}>
            Theo dõi lịch trình và các hoạt động chung của công ty
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm flex-none" onClick={() => setCreateDate(new Date())}>
          + Tạo sự kiện
        </button>
      </div>

      {notice && (
        // Sticks to the top, so it shows even when the calendar was scrolled.
        <div
          role="status"
          className="sticky top-2 z-10 mt-4 flex items-start gap-3 rounded-[10px] px-3.5 py-2.5 text-[15px] font-semibold elev-sm"
          style={{
            background: "linear-gradient(rgba(63, 158, 82, 0.14), rgba(63, 158, 82, 0.14)), var(--color-panel)",
            border: "1.5px solid rgba(63, 158, 82, 0.45)",
          }}
        >
          <span className="flex-1">✓ {notice}</span>
          <button type="button" className="btn-icon flex-none" style={{ width: 26, height: 26, padding: 0 }} onClick={() => setNotice(null)} aria-label="Đóng thông báo">
            ✕
          </button>
        </div>
      )}

      <div className="grid gap-5 mt-5 lg:grid-cols-[1fr_260px]">
        <div className="card elev-sm overflow-hidden">
          <div className="flex items-center justify-between gap-2 p-3" style={{ borderBottom: "1px solid var(--color-neutral-200)" }}>
            <div className="flex items-center gap-1.5">
              <button type="button" className="btn-icon" style={{ width: 30, height: 30, padding: 0 }} onClick={() => changeMonth(-1)} aria-label="Tháng trước">
                ‹
              </button>
              <button type="button" className="btn-icon" style={{ width: 30, height: 30, padding: 0 }} onClick={() => changeMonth(1)} aria-label="Tháng sau">
                ›
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const d = new Date();
                  d.setDate(1);
                  setViewDate(d);
                }}
              >
                Hôm nay
              </button>
            </div>
            <span className="text-base font-bold">
              {MONTH_LABELS[viewDate.getMonth()]}, {viewDate.getFullYear()}
            </span>
            <span style={{ width: 30 }} aria-hidden />
          </div>

          <div className="grid grid-cols-7" style={{ borderBottom: "1px solid var(--color-neutral-200)" }}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-center text-xs font-bold py-2" style={{ color: "var(--color-neutral-500)" }}>
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {grid.map((day) => {
              const inMonth = day.getMonth() === viewDate.getMonth();
              const isToday = dateKey(day) === today;
              const dayEvents = eventsByDay.get(dateKey(day)) ?? [];
              const offEvent = offDayByKey.get(dateKey(day));
              const holiday = holidayOn(day) ?? (offEvent ? { label: offEvent.title } : undefined);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => setCreateDate(day)}
                  className="flex flex-col items-start gap-1 p-1.5 text-left"
                  style={{
                    minHeight: 100,
                    borderRight: "1px solid var(--color-neutral-200)",
                    borderBottom: "1px solid var(--color-neutral-200)",
                    background: holiday ? "rgba(192, 82, 79, 0.07)" : inMonth ? "var(--color-panel)" : "var(--color-surface)",
                    opacity: inMonth ? 1 : 0.55,
                  }}
                >
                  <span
                    className="text-sm font-bold flex items-center justify-center flex-none"
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      background: isToday ? "var(--color-accent-500)" : "transparent",
                      color: isToday ? "#fff" : holiday ? "var(--status-red)" : "var(--color-text)",
                    }}
                  >
                    {day.getDate()}
                  </span>
                  {holiday && (
                    <span
                      role={offEvent ? "button" : undefined}
                      tabIndex={offEvent ? 0 : undefined}
                      onClick={
                        offEvent
                          ? (e) => {
                              e.stopPropagation();
                              setEditingEvent(offEvent);
                            }
                          : undefined
                      }
                      className="rounded-[4px] px-1 py-0.5 text-[11.5px] font-bold truncate w-full"
                      style={{ background: "rgba(192, 82, 79, 0.12)", color: "var(--status-red)" }}
                      title={holiday.label}
                    >
                      {offEvent ? holiday.label : `🎉 ${holiday.label}`}
                    </span>
                  )}
                  <div className="flex flex-col gap-0.5 w-full">
                    {dayEvents.slice(0, 3).map((ev) => {
                      const cat = categoryOf(ev.category);
                      return (
                        <span
                          key={ev.id}
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingEvent(ev);
                          }}
                          className="flex items-center gap-1 rounded-[4px] px-1 py-0.5 text-[11.5px] font-semibold truncate w-full"
                          style={{ background: "var(--color-surface)" }}
                        >
                          <span className="rounded-full flex-none" style={{ width: 6, height: 6, background: cat.color }} />
                          <span className="truncate">
                            {ev.all_day ? "Cả ngày" : formatTime(ev.start_at)} {ev.title}
                          </span>
                        </span>
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <span className="text-[11.5px] font-semibold" style={{ color: "var(--color-neutral-500)" }}>
                        +{dayEvents.length - 3} khác
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="card elev-sm p-4">
            <h3 className="text-sm font-bold mb-3">Danh mục</h3>
            <div className="flex flex-col gap-2">
              {EVENT_CATEGORIES.map((cat) => (
                <label key={cat.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabledCategories.has(cat.id)}
                    onChange={() => toggleCategory(cat.id)}
                    style={{ accentColor: cat.color }}
                  />
                  <span className="rounded-full flex-none" style={{ width: 8, height: 8, background: cat.color }} />
                  {cat.label}
                </label>
              ))}
            </div>
          </div>

          <div className="card elev-sm p-4">
            <h3 className="text-sm font-bold mb-2 flex items-center gap-1.5">🎉 Ngày nghỉ lễ</h3>
            <p className="text-xs" style={{ color: "var(--color-neutral-600)" }}>
              4 ngày lễ dương lịch cố định (1/1, 30/4, 1/5, 2/9) được đánh dấu tự động. Tết Nguyên Đán, Giỗ Tổ Hùng
              Vương và ngày nghỉ khác: bấm &quot;+ Tạo sự kiện&quot;, chọn danh mục Nghỉ.
            </p>
            {canPayHoliday && (
              <p className="text-xs mt-2 font-semibold">
                Ngày nghỉ muốn tính công (kể cả 4 ngày cố định): tick &quot;Nghỉ có lương&quot; trong sự kiện Nghỉ đó.
              </p>
            )}
          </div>
        </div>
      </div>

      {createDate && (
        <EventDialog
          date={createDate}
          canPayHoliday={canPayHoliday}
          onClose={closeDialog}
          onStored={handleStored}
        />
      )}

      {editingEvent && (
        <EventDialog
          event={editingEvent}
          date={new Date(editingEvent.start_at)}
          canEdit={isDirector || editingEvent.created_by === currentUserId}
          canPayHoliday={canPayHoliday}
          onClose={closeDialog}
          onStored={handleStored}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  );
}

const reason = (err: unknown) => (err instanceof Error ? err.message : "Có lỗi xảy ra");

function EventDialog({
  event,
  date,
  canEdit = true,
  canPayHoliday,
  onClose,
  onStored,
  onDeleted,
}: {
  event?: CalendarEvent;
  date: Date;
  canEdit?: boolean;
  canPayHoliday: boolean;
  onClose: (message?: string) => void;
  onStored: (ev: CalendarEvent) => void;
  onDeleted?: (id: string) => void;
}) {
  // The event as saved so far: if saving pay fails after the event was
  // created, pressing Lưu again updates it instead of making a second one.
  const [saved, setSaved] = useState(event);
  // "Nghỉ có lương": looked up for the day an existing "Nghỉ" event is on.
  const offDate = event?.category === "off" ? toVnDateString(event.start_at) : null;
  const [lookup, setLookup] = useState<{ loading: boolean; day: string | null; info: PaidHolidayInfo | null; error: string | null }>({
    loading: canPayHoliday && offDate !== null,
    day: offDate,
    info: null,
    error: null,
  });
  const [wantPaid, setWantPaid] = useState(false);
  // The day the tick has paid right now, kept current between attempts.
  const [paidDate, setPaidDate] = useState<string | null>(null);
  const [title, setTitle] = useState(event?.title ?? "");
  const [category, setCategory] = useState<EventCategory>(event?.category ?? "meeting");
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [dateValue, setDateValue] = useState(event ? toDateInputValue(event.start_at) : dateKey(date));
  const [timeValue, setTimeValue] = useState(event ? toTimeInputValue(event.start_at) : "09:00");
  const [note, setNote] = useState(event?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canPayHoliday || !offDate) return;
    let gone = false;
    getPaidHoliday(offDate)
      .then((info) => {
        if (gone) return;
        setLookup({ loading: false, day: offDate, info, error: null });
        setWantPaid(info.byCalendar);
        setPaidDate(info.byCalendar ? offDate : null);
      })
      .catch(() => {
        // No server message here or below: a live build swaps it for a
        // long English one.
        if (!gone) setLookup({ loading: false, day: offDate, info: null, error: "Chưa xem được ngày công." });
      });
    return () => {
      gone = true;
    };
  }, [canPayHoliday, offDate]);

  // Pays, or takes back, one day; returns what to tell the director.
  async function payDay(day: string, on: boolean) {
    const info = await setPaidHoliday(day, on);
    setPaidDate(on ? day : null);
    setLookup({ loading: false, day, info, error: null });
    return paidHolidayNotice(formatDayLabel(day), on, info);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    const startAt = new Date(`${dateValue}T${allDay ? "00:00" : timeValue}:00`).toISOString();
    try {
      const stored = saved
        ? await updateCalendarEvent(saved.id, { title, note, category, startAt, allDay })
        : await createCalendarEvent({ title, note, category, startAt, allDay });
      setSaved(stored);
      onStored(stored);

      const messages: string[] = [];
      if (canPayHoliday && !lookup.error) {
        const wanted = category === "off" && wantPaid ? toVnDateString(stored.start_at) : null;
        try {
          for (const step of paidHolidaySteps(paidDate, wanted)) messages.push(await payDay(step.date, step.on));
        } catch {
          setError("Lịch đã lưu, nhưng chưa cập nhật được ngày công. Bấm Lưu để thử lại.");
          return;
        }
      }
      onClose(messages.join(" ") || undefined);
    } catch (err) {
      setError(reason(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!saved || !onDeleted) return;
    const alsoPay = paidDate ? " Ngày công nghỉ lễ đã tính cho ngày này cũng sẽ được bỏ." : "";
    if (!confirm(`Xoá sự kiện "${saved.title}"? Không thể hoàn tác.${alsoPay}`)) return;
    setDeleting(true);
    setError(null);
    try {
      const message = paidDate ? await payDay(paidDate, false) : undefined;
      await deleteCalendarEvent(saved.id);
      onDeleted(saved.id);
      onClose(message);
    } catch {
      setError("Chưa xoá được sự kiện. Bấm Xoá để thử lại.");
      setDeleting(false);
    }
  }

  return (
    <Modal onClose={onClose} maxWidth={440}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg">{event ? (canEdit ? "Sửa sự kiện" : "Chi tiết sự kiện") : "Tạo sự kiện"}</h2>
          <button type="button" onClick={() => onClose()} className="btn-icon" aria-label="Đóng">
            ✕
          </button>
        </div>

        <div className="field">
          <label htmlFor="ev-title">Tên sự kiện</label>
          <input id="ev-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} disabled={!canEdit} required />
        </div>

        <div className="field">
          <label htmlFor="ev-cat">Danh mục</label>
          <select
            id="ev-cat"
            className="input"
            value={category}
            onChange={(e) => {
              const next = e.target.value as EventCategory;
              setCategory(next);
              if (next === "off") setAllDay(true);
            }}
            disabled={!canEdit}
          >
            {EVENT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-3">
          <div className="field flex-1">
            <label htmlFor="ev-date">Ngày</label>
            <input id="ev-date" type="date" className="input" value={dateValue} onChange={(e) => setDateValue(e.target.value)} disabled={!canEdit} required />
          </div>
          {!allDay && (
            <div className="field flex-1">
              <label htmlFor="ev-time">Giờ</label>
              <input id="ev-time" type="time" className="input" value={timeValue} onChange={(e) => setTimeValue(e.target.value)} disabled={!canEdit} required />
            </div>
          )}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} disabled={!canEdit} />
          Sự kiện cả ngày
        </label>

        {canPayHoliday && category === "off" && (
          <PaidHolidayBox
            checked={wantPaid}
            disabled={!canEdit || saving}
            onChange={setWantPaid}
            loading={lookup.loading}
            loadError={lookup.error}
            info={lookup.day === dateValue ? lookup.info : null}
            paidDate={paidDate}
            date={dateValue}
          />
        )}
        {canPayHoliday && category !== "off" && paidDate && (
          <p className="text-[14px] font-semibold" style={{ color: "var(--status-red)" }}>
            Đổi khỏi danh mục Nghỉ rồi bấm Lưu thì ngày công nghỉ lễ đã tính sẽ được bỏ.
          </p>
        )}

        <div className="field">
          <label htmlFor="ev-note">Ghi chú</label>
          <textarea
            id="ev-note"
            className="input"
            rows={3}
            placeholder="Ghi chú thêm cho sự kiện này…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!canEdit}
          />
        </div>

        {error && (
          <p className="text-sm font-semibold" style={{ color: "var(--status-red)" }}>
            {error}
          </p>
        )}

        {canEdit ? (
          <div className="flex items-center gap-2">
            <button type="submit" className="btn btn-primary flex-1" disabled={saving || lookup.loading || !title.trim()}>
              {saving ? "Đang lưu…" : "Lưu"}
            </button>
            {event && onDeleted && (
              <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting || lookup.loading}>
                {deleting ? "…" : "🗑 Xoá"}
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs" style={{ color: "var(--color-neutral-500)" }}>
            Chỉ người tạo hoặc giám đốc mới sửa/xoá được sự kiện này.
          </p>
        )}
      </form>
    </Modal>
  );
}
