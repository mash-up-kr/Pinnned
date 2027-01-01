import { TOKENS, classFor, mergeValues } from "./edits"
import { WEIGHTS } from "./styles"
import type { Edit } from "./edits"
import { cn } from "@/shared/lib/utils"

export interface TextToken {
  name: string
  size: string
  lineHeight: string
  weight: string
  letterSpacing: string
}

export interface ColorToken {
  name: string
  value: string
}

/** CSS 변수 이름(앞의 -- 제외) → 코드에 적힌 값 */
export type Vars = Record<string, string>

export interface DesignTokens {
  texts: Array<TextToken>
  colors: Array<ColorToken>
  /** styles.css에 직접 적은 클래스와 그 내용. Tailwind 클래스를 이긴다 */
  rules: Array<[name: string, body: string]>
  /** 모든 변수. 다른 토큰을 가리키는 것은 가리키는 그대로 */
  all: Vars
  /** 그 가운데 편집기에서 고치거나 새로 만든 것 */
  vars: Vars
}

/** 고친 토큰을 적어 두는 localStorage 자리 */
export const VARS_KEY = "design-editor-tokens"

/** 편집기에서 고친 것 전부. 실행 취소도 함께 한다 */
export interface Changes {
  edits: Array<Edit>
  vars: Vars
}

/** 쓰임새가 정해진 색. 기본 팔레트의 색을 가리킨다 */
export const isSemantic = (name: string): boolean =>
  /^(?:bg|fg|stroke)-/.test(name)

/** 쓰임새가 정해진 색은 쓰임새별로, 기본 팔레트는 색상별로 묶는다 */
export function groupColors(
  colors: Array<ColorToken>
): Array<[title: string, colors: Array<ColorToken>]> {
  const groups = new Map<string, Array<ColorToken>>()
  for (const color of colors) {
    const title = color.name.split("-")[0]
    groups.set(title, [...(groups.get(title) ?? []), color])
  }
  return [...groups]
}

/** styles.css의 글자·색상 토큰을 실제 값으로 풀고, 직접 적은 클래스를 모은다. */
export function parseTokens(css: string, changed: Vars = {}): DesignTokens {
  const vars = new Map<string, string>()
  for (const [, name, value] of css.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g))
    // 같은 이름이 뒤에 또 나오면 다크 모드 값이다
    if (!vars.has(name)) vars.set(name, value.trim())
  for (const [name, value] of Object.entries(changed)) vars.set(name, value)
  const resolve = (value: string, depth = 0): string =>
    depth > 5
      ? value
      : value.replace(/var\(--([a-z0-9-]+)\)/g, (all, name: string) =>
          vars.has(name) ? resolve(vars.get(name) ?? all, depth + 1) : all
        )

  const texts: Array<TextToken> = []
  const colors: Array<ColorToken> = []
  for (const [key, value] of vars) {
    if (/^text-[hbe]\d+(-\d+)?$/.test(key))
      texts.push({
        name: key.slice(5),
        size: value,
        lineHeight: vars.get(`${key}--line-height`) ?? "normal",
        weight: vars.get(`${key}--font-weight`) ?? "400",
        letterSpacing: vars.get(`${key}--letter-spacing`) ?? "normal",
      })
    if (
      /^color-(?:(?:bg|fg|stroke)-|(?!chart)[a-z]+-\d+$)/.test(key) &&
      !key.endsWith("-disabled")
    )
      colors.push({ name: key.slice(6), value: resolve(value) })
  }
  // 쓰임새가 정해진 색을 먼저, 기본 팔레트를 뒤에 보여준다
  colors.sort((a, b) => Number(isSemantic(b.name)) - Number(isSemantic(a.name)))
  const rules = Array.from(
    css.matchAll(/^\s*\.([a-z][\w-]*) \{([^}]*)\}/gm),
    ([, name, body]): [string, string] => [name, body]
  )
  return { texts, colors, rules, all: Object.fromEntries(vars), vars: changed }
}

/** 색 토큰이 가리키는 다른 토큰 */
export interface Alias {
  name: string
  /** 불투명도(%) */
  opacity: number
}

/** 다른 토큰을 가리키는 값을 읽는다. 색을 직접 적었으면 null */
export function aliasOf(raw: string): Alias | null {
  const [, plain, mixed, opacity] =
    /^(?:var\(--color-([a-z0-9-]+)\)|color-mix\(in srgb, var\(--color-([a-z0-9-]+)\) (\d+)%, transparent\))$/.exec(
      raw
    ) ?? []
  if (plain) return { name: plain, opacity: 100 }
  return mixed ? { name: mixed, opacity: Number(opacity) } : null
}

export const aliasTo = ({ name, opacity }: Alias): string =>
  opacity === 100
    ? `var(--color-${name})`
    : `color-mix(in srgb, var(--color-${name}) ${opacity}%, transparent)`

/** 고친 토큰에 새 값을 더한다. 원래 값으로 돌아온 것은 뺀다. */
export const mergeVars = (vars: Vars, next: Vars, base: DesignTokens): Vars =>
  Object.fromEntries(
    Object.entries({ ...vars, ...next }).filter(
      ([name, value]) => base.all[name] !== value
    )
  )

export type TokenKind = "semantic" | "palette" | "text"

/** 종류마다 이름 짓는 규칙 (styles.css) */
const NAMES: Record<TokenKind, [rule: RegExp, hint: string]> = {
  semantic: [
    /^(?:bg|fg|stroke)(?:-[a-z0-9]+){2,}$/,
    "bg-accent-weak처럼 bg·fg·stroke로 시작해 역할과 세기를 적어 주세요.",
  ],
  palette: [
    /^(?!(?:bg|fg|stroke|chart)-)[a-z]+-\d{1,3}$/,
    "mint-500처럼 영어와 숫자로 적어 주세요.",
  ],
  text: [
    /^[hbe]\d{1,2}(?:-\d)?$/,
    "h10이나 b6-1처럼 h·b·e와 숫자로 적어 주세요.",
  ],
}

/** 새 토큰의 이름으로 쓸 수 없는 까닭. 쓸 수 있으면 빈 값 */
export function nameProblem(
  kind: TokenKind,
  name: string,
  { all }: DesignTokens
): string {
  const [rule, hint] = NAMES[kind]
  if (!rule.test(name)) return hint
  if (name.endsWith("-disabled"))
    return "꺼진 상태의 색은 FE에게 요청해 주세요."
  if (kind === "text") return `text-${name}` in all ? TAKEN : ""
  if (`color-${name}` in all) return TAKEN
  // border-b-5처럼 색이 아닌 스타일로 읽히는 이름이면 색끼리 부딪히지 않고 둘 다 남는다
  const isColor = (["color", "bg", "borderColor"] as const).every((prop) => {
    const cls = classFor(prop, name)
    return cn(classFor(prop, "neutral-0"), cls) === cls
  })
  return isColor ? "" : "다른 스타일과 겹치는 이름이에요."
}
const TAKEN = "이미 있는 이름이에요."

/** 글자 스타일 하나를 이루는 변수들. 순서는 styles.css에 적는 순서 */
const TEXT_PARTS = [
  ["", "Size"],
  ["--line-height", "Line height"],
  ["--font-weight", "Weight"],
  ["--letter-spacing", "Letter spacing"],
] as const

/** 새로 만든 토큰의 처음 값. 글자 스타일은 이름이 비슷한 스타일을 따른다 */
export function newVars(
  kind: TokenKind,
  name: string,
  { all, texts }: DesignTokens
): Vars {
  if (kind === "palette") return { [`color-${name}`]: "#ffffff" }
  if (kind === "semantic")
    return { [`color-${name}`]: aliasTo({ name: "neutral-0", opacity: 100 }) }
  // h10은 h9를, b6-1은 b6을 따른다. 코드에 적힌 순서가 큰 글자부터다
  const near =
    texts.find((t) => t.name === name.split("-")[0]) ??
    texts.filter((t) => t.name.startsWith(name[0])).at(-1)
  return Object.fromEntries(
    TEXT_PARTS.map(([end]) => [
      `text-${name}${end}`,
      all[`text-${near?.name}${end}`],
    ])
  )
}

/** 이 팔레트 색을 가리키는, 쓰임새가 정해진 색들 */
export const sharersOf = (name: string, { all }: DesignTokens): Array<string> =>
  Object.keys(all)
    .filter((id) => id.startsWith("color-") && aliasOf(all[id])?.name === name)
    .map((id) => id.slice(6))
    .filter(isSemantic)

/** 이 색만 바꿀 때 가리킬 팔레트 색. 다른 데서 안 쓰는 새 색이면 그대로, 아니면 red-500 → red-510 */
export function ownColor(name: string, tokens: DesignTokens): string {
  if (`color-${name}` in tokens.vars && sharersOf(name, tokens).length === 1)
    return name
  const [family, number] = name.split("-")
  let next = Number(number) + 10
  while (`color-${family}-${next}` in tokens.all) next += 10
  return `${family}-${next}`
}

/** 쓰임새가 정해진 색을 색 코드로 고친다. 늘 팔레트 색을 가리키므로 그 색을 고치거나 새로 만든다 */
export function recolor(
  id: string,
  { hex, opacity }: { hex: string; opacity?: number },
  isAlone: boolean,
  tokens: DesignTokens
): Vars {
  const old = aliasOf(tokens.all[id])
  if (!old) return {}
  const alias = { ...old, opacity: opacity ?? old.opacity }
  // 불투명도는 늘 이 색에만 적용된다
  if (hex === tokens.all[`color-${old.name}`]) return { [id]: aliasTo(alias) }
  if (!isAlone)
    return {
      [`color-${old.name}`]: hex,
      ...(alias.opacity !== old.opacity && { [id]: aliasTo(alias) }),
    }
  const name = ownColor(old.name, tokens)
  return { [id]: aliasTo({ ...alias, name }), [`color-${name}`]: hex }
}

/** 토큰 값을 피그마에서 보던 말로 적는다 */
export function valueText(raw: string): string {
  const alias = aliasOf(raw)
  if (!alias) return WEIGHTS[raw] ?? raw.replace(/px$/, "")
  return alias.name + (alias.opacity === 100 ? "" : ` ${alias.opacity}%`)
}

/** Bold · 18/28 */
export const textNote = ({ weight, size, lineHeight }: TextToken): string =>
  `${WEIGHTS[weight] ?? weight} · ${parseFloat(size)}/${parseFloat(lineHeight)}`

/** 토큰 이름 옆에 적는 값. 색은 가리키는 색이나 색 코드, 글자는 굵기와 크기 */
export const noteOf = (id: string, { all, texts }: DesignTokens): string => {
  const text = texts.find(({ name }) => id === `text-${name}`)
  return text ? textNote(text) : valueText(all[id])
}

/** 글자 스타일 하나를 이루는 네 변수는 앞부분이 같다 */
export const idOf = (name: string): string => name.replace(/--.*/, "")

export interface TokenChange {
  /** CSS 변수 이름. 글자 스타일은 네 변수가 함께 쓰는 앞부분 */
  id: string
  name: string
  changes: Array<{
    label: string
    /** 함께 되돌릴 변수들 */
    vars: Array<string>
    /** 새로 만든 것은 빈 값 */
    from: string
    to: string
  }>
}

/** 고친 토큰마다 무엇이 어떻게 바뀌었는지 */
export function tokenChanges(
  { all, vars, texts }: DesignTokens,
  base: DesignTokens
): Array<TokenChange> {
  return [...new Set(Object.keys(vars).map(idOf))].map((id) => {
    const isText = id.startsWith("text-")
    const parts = isText
      ? TEXT_PARTS.map(([end, label]) => ({ key: id + end, label }))
      : [{ key: id, label: "Value" }]
    const name = id.replace(/^(?:color|text)-/, "")
    if (id in base.all)
      return {
        id,
        name,
        changes: parts
          .filter(({ key }) => key in vars)
          .map(({ key, label }) => ({
            label,
            vars: [key],
            from: valueText(base.all[key]),
            to: valueText(all[key]),
          })),
      }
    const style = isText && texts.find((t) => t.name === name)
    const made = {
      label: isText ? "New style" : "New variable",
      vars: parts.map(({ key }) => key),
      from: "",
      to: style
        ? `${textNote(style)} · ${parseFloat(style.letterSpacing)}`
        : valueText(all[id]),
    }
    return { id, name, changes: [made] }
  })
}

/** 변경 하나만 적용한 토큰. 새로 만든 것은 그 변경이 가리킬 수 있어 남긴다 */
export const tokensOnly = (
  id: string,
  css: string,
  vars: Vars,
  base: DesignTokens
): DesignTokens =>
  parseTokens(
    css,
    Object.fromEntries(
      Object.entries(vars).filter(
        ([name]) => idOf(name) === id || !(name in base.all)
      )
    )
  )

/** 화면에서 이 토큰을 쓰는 요소를 찾는 선택자. 이 토큰을 가리키는 토큰을 쓰는 것도 찾는다 */
export function usageOf(id: string, { all }: DesignTokens): string {
  if (id.startsWith("text-")) return `[class~="${id}"]`
  const names = new Set([id])
  for (const name of names)
    for (const [user, value] of Object.entries(all))
      if (value.includes(`var(--${name})`)) names.add(user)
  // 이름 바로 뒤가 끝·빈칸·투명도(/)여야 그 토큰이다. neutral-50은 neutral-500에도 들어 있다
  return [...names]
    .map((name) => name.replace(/^color/, ""))
    .flatMap((n) => [`[class$="${n}"]`, `[class*="${n} "]`, `[class*="${n}/"]`])
    .join()
}

/** 없어진 토큰을 쓰던 변경을 뺀다. 남아 있으면 없는 스타일이 코드에 적힌다 */
export function withoutMissing({ edits, vars }: Changes, css: string): Changes {
  const { all } = parseTokens(css, vars)
  const left = Object.fromEntries(
    Object.entries(vars).filter(([, raw]) => {
      const alias = aliasOf(raw)
      return !alias || `color-${alias.name}` in all
    })
  )
  const now = parseTokens(css, left)
  return {
    vars: left,
    edits: edits.flatMap((edit) => {
      const kept = Object.entries(edit.values).filter(
        ([prop, name]) =>
          !(prop in TOKENS) ||
          `${prop === "text" ? "text" : "color"}-${name}` in now.all
      )
      if (kept.length === Object.keys(edit.values).length) return [edit]
      const values = mergeValues(
        Object.fromEntries(kept),
        {},
        edit.before,
        now.texts
      )
      return Object.keys(values).length > 0 ? [{ ...edit, values }] : []
    }),
  }
}
