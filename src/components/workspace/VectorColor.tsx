"use client";

import { ColorDot, CustomColor, SwatchChips } from "./ColorPickParts";

// Colours of the lines in the file. The hexes are the screen colours Illustrator
// shows for the printing inks (M 100 is the die-line pink of the sticker tool).
const SWATCHES: { hex: string; name: string; hint?: string }[] = [
  { hex: "#000000", name: "Đen", hint: "Mực đen K 100%" },
  { hex: "#EC008C", name: "Hồng khuôn cắt", hint: "Hồng của đường khuôn cắt trong tool Tạo viền sticker (magenta 100%)" },
  { hex: "#ED1C24", name: "Đỏ" },
  { hex: "#00A651", name: "Xanh lá" },
  { hex: "#00AEEF", name: "Xanh lơ" },
  { hex: "#2E3192", name: "Xanh dương" },
  { hex: "#FFFFFF", name: "Trắng", hint: "Viền trắng — xem trước hiện trên nền xám" },
];

type Props = {
  auto: boolean; // the file takes the colour of the lines in the picture
  color: string; // the colour the file will have
  detected: string; // the colour of the lines in the picture
  hasImage: boolean;
  onAuto: (on: boolean) => void;
  onPick: (hex: string) => void;
};

export function VectorColor({ auto, color, detected, hasImage, onAuto, onPick }: Props) {
  const lower = color.toLowerCase();
  const custom = !auto && !SWATCHES.some((s) => s.hex.toLowerCase() === lower);

  return (
    <div className="card elev-sm p-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[15px] font-bold">Màu viền</span>
        <span className="flex items-center gap-2 text-[14px] font-semibold tabular-nums" style={{ color: "var(--color-neutral-600)" }}>
          <ColorDot color={color} size={20} />
          {color.toUpperCase()}
        </span>
      </div>

      <label className="flex items-start gap-2.5 text-[15px]">
        <input type="checkbox" className="mt-1" style={{ width: 20, height: 20, flexShrink: 0 }} checked={auto} onChange={(e) => onAuto(e.target.checked)} />
        <span>
          <span className="font-semibold">Theo màu trong ảnh</span>
          <span className="block text-[14px]" style={{ color: "var(--color-neutral-600)" }}>
            {!hasImage ? (
              "Chọn file xong web tự nhận màu nét. Muốn màu khác thì bấm 1 ô màu bên dưới."
            ) : auto ? (
              <>
                Đang lấy màu của nét trong ảnh <ColorDot color={detected} size={14} /> {detected.toUpperCase()}. Bỏ tick hoặc bấm 1 ô màu bên dưới để tự chọn.
              </>
            ) : (
              <>
                Đang dùng màu tự chọn. Tick lại để lấy màu như trong ảnh <ColorDot color={detected} size={14} /> {detected.toUpperCase()}.
              </>
            )}
          </span>
        </span>
      </label>

      <SwatchChips swatches={SWATCHES} picked={auto ? null : color} onPick={onPick} />
      <CustomColor color={color} active={custom} onPick={onPick} />

      <p className="text-[14px]" style={{ color: "var(--color-neutral-600)" }}>
        Màu đen xuất ra mực đen K 100% (không pha 4 màu). Hồng khuôn cắt đặt tên nhóm CutContour trong SVG, giống file khuôn của tool Tạo viền sticker.
      </p>
    </div>
  );
}
