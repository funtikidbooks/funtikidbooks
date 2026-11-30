"use client";

import { useState } from "react";
import { BORDER_SWATCHES, colorFromCmyk, colorFromHex, swatchOf, type BorderColor, type Cmyk } from "@/lib/sticker/color";
import { ColorDot, CustomColor, SwatchChips } from "./ColorPickParts";

const INKS = ["C", "M", "Y", "K"] as const;
const inkText = (cmyk: Cmyk) => INKS.map((n, i) => `${n}${cmyk[i]}`).join(" ");

const CHIPS = BORDER_SWATCHES.map((s) => ({ hex: s.hex, name: s.name, hint: inkText(s.cmyk) }));

// One ink percentage; free to clear and retype.
function InkBox({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="flex flex-col items-center gap-1 text-[14px] font-semibold min-w-0">
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={100}
        step={1}
        className="input tabular-nums text-center"
        style={{ width: "100%", minWidth: 0, fontSize: 16, padding: "6px 4px", minHeight: 40 }}
        value={draft ?? String(value)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          const n = Number(text);
          if (text.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 100) onChange(n);
        }}
        onBlur={() => setDraft(null)}
      />
    </label>
  );
}

type Props = {
  className?: string;
  auto: boolean; // each border follows its own art
  color: BorderColor; // the colour for every border when auto is off
  deepen: number;
  cmykFile: boolean; // show the ink percentages the file will get
  onAuto: (on: boolean) => void;
  onPick: (color: BorderColor) => void;
  onDeepen: (v: number) => void;
};

export function StickerColor({ className = "", auto, color, deepen, cmykFile, onAuto, onPick, onDeepen }: Props) {
  const swatch = swatchOf(color);
  const pickHex = (hex: string) => onPick(colorFromHex(hex));
  const muted = { color: "var(--color-neutral-600)" };

  return (
    <div className={`card elev-sm p-4 flex flex-col gap-3.5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="text-[15px] font-bold">Màu viền</span>
        {!auto && (
          <span className="flex items-center gap-2 text-[14px] font-semibold tabular-nums" style={muted}>
            <ColorDot color={color.hex} size={20} />
            {cmykFile ? inkText(color.cmyk) : color.hex}
          </span>
        )}
      </div>

      <label className="flex items-start gap-2.5 text-[15px]">
        <input type="checkbox" className="mt-1" style={{ width: 20, height: 20, flexShrink: 0 }} checked={auto} onChange={(e) => onAuto(e.target.checked)} />
        <span>
          <span className="font-semibold">Theo màu từng hình</span>
          <span className="block text-[14px]" style={muted}>
            {auto
              ? "Mỗi món có viền theo màu của chính nó, chỗ da thì viền trắng. Muốn mọi món chung một màu thì bấm 1 ô màu bên dưới."
              : "Mọi sticker đang dùng chung một màu viền. Tick lại để viền theo màu từng hình."}
          </span>
        </span>
      </label>

      {auto && (
        <label className="flex flex-col gap-1">
          <span className="flex items-center justify-between gap-3 text-[14px] font-semibold">
            Đậm hơn màu hình
            <span className="tabular-nums" style={muted}>
              {deepen <= 1 ? "như màu hình" : `đậm ${deepen.toFixed(1)}×`}
            </span>
          </span>
          <input type="range" min={1} max={2.5} step={0.1} value={deepen} onChange={(e) => onDeepen(Number(e.target.value))} />
        </label>
      )}

      <SwatchChips swatches={CHIPS} picked={!auto && swatch ? swatch.hex : null} onPick={pickHex} />
      <CustomColor color={color.hex} active={!auto && !swatch} onPick={pickHex} />

      {!auto && cmykFile && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[14px] font-semibold">Mực in CMYK (%)</span>
          <div className="grid grid-cols-4 gap-2">
            {INKS.map((ink, k) => (
              <InkBox
                key={ink}
                label={ink}
                value={color.cmyk[k]}
                onChange={(v) => onPick(colorFromCmyk(color.cmyk.map((old, i) => (i === k ? v : old)) as Cmyk))}
              />
            ))}
          </div>
          <span className="text-[14px]" style={muted}>
            File tải về dùng đúng số mực này. Màu chọn theo màn hình được đổi gần đúng; có số của nhà in thì gõ vào đây.
          </span>
        </div>
      )}
    </div>
  );
}
