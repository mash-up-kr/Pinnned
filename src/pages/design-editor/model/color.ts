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
