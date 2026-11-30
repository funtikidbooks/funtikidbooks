// One border colour picked by staff for every sticker, instead of each border
// following its own art. Kept both ways: ink percentages for CMYK files (what
// the printer gets) and the screen colour for RGB files and the preview.

export type Cmyk = [number, number, number, number]; // 0–100 %
export type BorderColor = { hex: string; cmyk: Cmyk };

// Exact inks; each hex is how Photoshop shows that ink on screen.
export const BORDER_SWATCHES: (BorderColor & { name: string })[] = [
  { name: "Trắng", hex: "#FFFFFF", cmyk: [0, 0, 0, 0] },
  { name: "Đen", hex: "#000000", cmyk: [0, 0, 0, 100] },
  { name: "Vàng", hex: "#FFF200", cmyk: [0, 0, 100, 0] },
  { name: "Cam", hex: "#F7941D", cmyk: [0, 50, 100, 0] },
  { name: "Đỏ", hex: "#ED1C24", cmyk: [0, 100, 100, 0] },
  { name: "Hồng", hex: "#EC008C", cmyk: [0, 100, 0, 0] },
  { name: "Xanh lơ", hex: "#00AEEF", cmyk: [100, 0, 0, 0] },
  { name: "Xanh lá", hex: "#00A651", cmyk: [100, 0, 100, 0] },
  { name: "Xanh dương", hex: "#2E3192", cmyk: [100, 100, 0, 0] },
];

export const white = (): BorderColor => ({ hex: "#FFFFFF", cmyk: [0, 0, 0, 0] });

const percent = (v: number) => Math.round(Math.min(100, Math.max(0, v)));

// "#RRGGBB" → 0–255 per channel.
export function rgbOfHex(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0) as [number, number, number];
}

// Plain conversion, without a print profile; greys and black go to the K plate.
export function cmykOfHex(hex: string): Cmyk {
  const [r, g, b] = rgbOfHex(hex).map((v) => v / 255);
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return [0, 0, 0, 100];
  const ink = (v: number) => percent(((1 - v - k) / (1 - k)) * 100);
  return [ink(r), ink(g), ink(b), percent(k * 100)];
}

export function hexOfCmyk([c, m, y, k]: Cmyk): string {
  const light = (ink: number) => Math.round(255 * (1 - ink / 100) * (1 - k / 100));
  return ("#" + [c, m, y].map((v) => light(v).toString(16).padStart(2, "0")).join("")).toUpperCase();
}

// A screen colour that was clicked, picked or typed ("#RRGGBB"). A swatch's
// own colour keeps its exact inks.
export function colorFromHex(hex: string): BorderColor {
  const h = hex.toUpperCase();
  const s = BORDER_SWATCHES.find((x) => x.hex === h);
  return { hex: h, cmyk: s ? [...s.cmyk] : cmykOfHex(h) };
}

// Ink percentages that were typed.
export function colorFromCmyk(cmyk: Cmyk): BorderColor {
  const inks = cmyk.map(percent) as Cmyk;
  const s = swatchOfInks(inks);
  return { hex: s ? s.hex : hexOfCmyk(inks), cmyk: inks };
}

const swatchOfInks = (inks: Cmyk) => BORDER_SWATCHES.find((s) => s.cmyk.every((v, i) => v === inks[i]));

// The swatch this colour is, if it is exactly one of them.
export function swatchOf(color: BorderColor) {
  const s = swatchOfInks(color.cmyk);
  return s && s.hex === color.hex ? s : null;
}

// The colour's bytes the way the file stores them: CMYK inks are inverted
// (255 = no ink).
export function fileBytes(color: BorderColor, cmyk: boolean): number[] {
  return cmyk ? color.cmyk.map((v) => Math.round(255 - (v * 255) / 100)) : rgbOfHex(color.hex);
}

// A choice read back from this browser — anything odd becomes white.
export function savedColor(value: unknown): BorderColor {
  const v = value as Partial<BorderColor> | null | undefined;
  if (!v || typeof v.hex !== "string" || !/^#[0-9a-f]{6}$/i.test(v.hex)) return white();
  if (!Array.isArray(v.cmyk) || v.cmyk.length !== 4 || !v.cmyk.every((n) => Number.isFinite(n))) return colorFromHex(v.hex);
  return { hex: v.hex.toUpperCase(), cmyk: v.cmyk.map(percent) as Cmyk };
}

// A border this close to the die line's own pink would hide the line in the
// preview.
export function hidesPinkLine(hex: string): boolean {
  const [r, g, b] = rgbOfHex(hex);
  return Math.hypot(r - 236, g, b - 140) < 80;
}
