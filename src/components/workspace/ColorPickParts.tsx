"use client";

import { useState } from "react";
import { normalizeHex } from "@/lib/vector/color";

// The pieces of a "Màu viền" card, shared by the sticker and vector tools.

export function ColorDot({ color, size }: { color: string; size: number }) {
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full align-middle"
      style={{ width: size, height: size, background: color, border: "1.5px solid var(--color-neutral-300)" }}
    />
  );
}

type Swatch = { hex: string; name: string; hint?: string };

export function SwatchChips({ swatches, picked, onPick }: { swatches: Swatch[]; picked: string | null; onPick: (hex: string) => void }) {
  const chosen = picked?.toLowerCase();
  return (
    <div role="group" aria-label="Chọn màu viền" className="flex flex-wrap gap-2">
      {swatches.map((s) => {
        const on = chosen === s.hex.toLowerCase();
        return (
          <button
            key={s.hex}
            type="button"
            aria-pressed={on}
            title={s.hint}
            onClick={() => onPick(s.hex)}
            className="flex items-center gap-1.5 rounded-full pl-2 pr-3 text-[14px] font-semibold"
            style={{
              minHeight: 40,
              background: on ? "var(--color-accent-100)" : "var(--color-surface)",
              color: on ? "var(--color-accent-800)" : "var(--color-text)",
              border: `2px solid ${on ? "var(--color-accent-700)" : "var(--color-neutral-200)"}`,
            }}
          >
            <ColorDot color={s.hex} size={20} />
            {s.name}
            {on && <span aria-hidden>✓</span>}
          </button>
        );
      })}
    </div>
  );
}

// "Màu khác": the browser's colour picker and a hex box.
export function CustomColor({ color, active, onPick }: { color: string; active: boolean; onPick: (hex: string) => void }) {
  // What is being typed in the hex box; null while it is not being edited.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    const hex = normalizeHex(draft ?? "");
    if (hex) onPick(hex);
    setDraft(null);
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2"
      style={{
        background: active ? "var(--color-accent-100)" : "var(--color-surface)",
        border: `2px solid ${active ? "var(--color-accent-700)" : "var(--color-neutral-200)"}`,
      }}
    >
      <span className="text-[14px] font-semibold" style={{ color: active ? "var(--color-accent-800)" : "var(--color-text)" }}>
        Màu khác {active && "✓"}
      </span>
      <input
        type="color"
        aria-label="Chọn màu khác"
        value={color.toLowerCase()}
        onChange={(e) => onPick(e.target.value.toUpperCase())}
        style={{ width: 52, height: 40, padding: 2, flexShrink: 0 }}
      />
      <input
        type="text"
        aria-label="Mã màu, ví dụ #EC008C"
        className="input tabular-nums"
        style={{ width: 116, fontSize: 16, padding: "6px 10px", minHeight: 40 }}
        maxLength={7}
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        value={draft ?? color.toUpperCase()}
        onChange={(e) => {
          setDraft(e.target.value);
          const full = /^#?[0-9a-f]{6}$/i.test(e.target.value.trim()) ? normalizeHex(e.target.value) : null;
          if (full) onPick(full);
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
      />
    </div>
  );
}
