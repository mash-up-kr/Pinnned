const NUM = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)(?:px)?`
const FORMULA = new RegExp(String.raw`^${NUM}(?:\s*[+\-*/]\s*${NUM})*$`, "i")

/** 피그마처럼 소수(12.5), 단위(10px), 계산식(8+4)을 px로 읽는다. 읽을 수 없으면 null */
export function parseLength(text: string): number | null {
  if (!FORMULA.test(text.trim())) return null
  // 곱하기·나누기를 먼저 계산해 두고 마지막에 더한다
  const terms = [0]
  for (const [, op, num] of text
    .replace(/px|\s/gi, "")
    .matchAll(/([+\-*/]?)([+-]?[\d.]+)/g)) {
    const n = Number(num)
    const last = terms.length - 1
    if (op === "*") terms[last] *= n
    else if (op === "/") terms[last] /= n
    else terms.push(op === "-" ? -n : n)
  }
  const px = terms.reduce((a, b) => a + b)
  return Number.isFinite(px) ? round(px) : null
}

export const round = (px: number): number => Math.round(px * 100) / 100
