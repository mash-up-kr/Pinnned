import { hexOf } from "./color"
import { LENGTHS, classFor, cssOf, isAuto, isLimit, ownerOf } from "./edits"
import { round } from "./number"
import { STYLES, WEIGHTS, readStyle } from "./styles"
import type { LengthProp, Target, TokenProp, Values } from "./edits"
import type { StyleProp } from "./styles"
import type { DesignTokens } from "./tokens"

const styleIn = (el: Element) =>
  el.ownerDocument.defaultView?.getComputedStyle(el)

export const readFontSize = (el: Element): number =>
  round(parseFloat(styleIn(el)?.fontSize ?? "") || 0)

/**
 * 요소의 지금 값을 읽는다. 코드에 토큰이 적혀 있으면 그 이름을, 없으면(직접
 * 적었거나 바깥에서 물려받았으면) 화면에 나온 값을 쓴다.
 */
export function readValues(
  el: Element,
  target: Target,
  tokens: Pick<DesignTokens, "texts" | "colors" | "rules">
): Values {
  const { texts, colors } = tokens
  const style = styleIn(el)
  const values: Values = {}
  for (const prop of Object.keys(LENGTHS) as Array<LengthProp>) {
    const { cls } = ownerOf(el, target, prop, tokens) ?? target
    const text = style?.getPropertyValue(cssOf(cls, prop)[0]) ?? ""
    const px = round(parseFloat(text) || 0)
    if (isAuto(el, prop) || (prop === "leading" && text === "normal"))
      values[prop] = "Auto"
    else if (isLimit(prop))
      values[prop] = text.endsWith("px") && px > 0 ? String(px) : "none"
    // rounded-full은 아주 큰 값으로 읽힌다
    else values[prop] = String(prop === "radius" ? Math.min(999, px) : px)
  }
  for (const prop of Object.keys(STYLES) as Array<StyleProp>)
    values[prop] = readStyle(el, prop)

  const list = [...el.classList]
  const named = (prop: TokenProp, names: Array<{ name: string }>) =>
    names.find((t) => list.includes(classFor(prop, t.name)))?.name ?? ""
  const { weight = "", leading } = values
  values.text =
    named("text", texts) ||
    `${WEIGHTS[weight] ?? weight} · ${readFontSize(el)}/${leading}`
  values.color = named("color", colors) || hexOf(style?.color)
  values.bg = named("bg", colors) || hexOf(style?.backgroundColor)
  values.borderColor =
    named("borderColor", colors) || hexOf(style?.borderTopColor)
  return values
}
