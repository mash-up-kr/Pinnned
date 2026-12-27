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

export interface DesignTokens {
  texts: Array<TextToken>
  colors: Array<ColorToken>
  /** styles.css에 직접 적은 클래스와 그 내용. Tailwind 클래스를 이긴다 */
  rules: Array<[name: string, body: string]>
}

/** styles.css의 글자·색상 토큰을 실제 값으로 풀고, 직접 적은 클래스를 모은다. */
export function parseTokens(css: string): DesignTokens {
  const vars = new Map<string, string>()
  for (const [, name, value] of css.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g))
    // 같은 이름이 뒤에 또 나오면 다크 모드 값이다
    if (!vars.has(name)) vars.set(name, value.trim())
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
  const isPalette = (c: ColorToken) => /-\d+$/.test(c.name)
  colors.sort((a, b) => Number(isPalette(a)) - Number(isPalette(b)))
  const rules = Array.from(
    css.matchAll(/^\s*\.([a-z][\w-]*) \{([^}]*)\}/gm),
    ([, name, body]): [string, string] => [name, body]
  )
  return { texts, colors, rules }
}
