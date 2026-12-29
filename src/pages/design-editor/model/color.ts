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

/** 직접 적은 색 코드를 #rrggbb로 맞춘다. 색 코드가 아니면 null */
export function parseHex(text: string): string | null {
  const [, hex] = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(text.trim()) ?? []
  if (!hex) return null
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex
  return `#${full.toLowerCase()}`
}
