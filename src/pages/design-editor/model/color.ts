/** 화면에 나온 색을 #rrggbb와 불투명도(0~1)로 읽는다 */
export function readColor(color: string): { hex: string; alpha: number } {
  let [r = 0, g = 0, b = 0, alpha = 1] = (color.match(/[\d.]+/g) ?? []).map(
    Number
  )
  if (!color.startsWith("rgb")) {
    // bg-…/60은 oklab(… / 0.6)으로 나온다. 불투명하게 칠해 rgb로 읽는다
    alpha = Number(/\/ ([\d.]+)\)$/.exec(color)?.[1] ?? 1)
    const pen = document.createElement("canvas").getContext("2d")
    if (pen) {
      pen.fillStyle = color.replace(/ \/ [\d.]+\)$/, ")")
      pen.fillRect(0, 0, 1, 1)
      ;[r, g, b] = pen.getImageData(0, 0, 1, 1).data
    }
  }
  const hex = [r, g, b]
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")
  return { hex: `#${hex}`, alpha }
}

/** #rrggbb로, 반투명하면 #rrggbbaa로. 투명하면 빈 값 */
export function hexOf(color = ""): string {
  const { hex, alpha } = readColor(color)
  if (alpha === 0) return ""
  const suffix = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0")
  return alpha < 1 ? hex + suffix : hex
}

/** 직접 적은 #rrggbb, #rrggbbaa, rgba(…)를 읽는다. 불투명도(%)는 적었을 때만. 색이 아니면 null */
export function parseColor(
  text: string
): { hex: string; opacity?: number } | null {
  const [, code] =
    /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(text.trim()) ?? []
  if (code) {
    const full = (
      code.length < 6 ? code.replace(/./g, "$&$&") : code
    ).toLowerCase()
    const hex = `#${full.slice(0, 6)}`
    return full.length === 8
      ? { hex, opacity: percent(parseInt(full.slice(6), 16) / 255) }
      : { hex }
  }
  const [, r, g, b, alpha, unit] =
    /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:\s*[,/]\s*(\d*\.?\d+)(%?))?\s*\)$/i.exec(
      text.trim()
    ) ?? []
  if (!r || [r, g, b].some((n) => Number(n) > 255)) return null
  const hex = `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`
  return alpha
    ? { hex, opacity: percent(Number(alpha) / (unit ? 100 : 1)) }
    : { hex }
}

/** Opacity 칸처럼 1~100 */
const percent = (alpha: number) =>
  Math.min(100, Math.max(1, Math.round(alpha * 100)))
