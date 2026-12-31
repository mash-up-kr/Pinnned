import * as React from "react"
import { Plus } from "lucide-react"

import { VARS_KEY, groupColors, noteOf, parseTokens } from "../model/tokens"
import type { DesignTokens, TokenKind, Vars } from "../model/tokens"

const GROUP_NAMES: Record<string, string> = {
  bg: "Background",
  fg: "Text · Icon",
  stroke: "Stroke",
}

const readVars = (): Vars =>
  JSON.parse(localStorage.getItem(VARS_KEY) ?? "null") ?? {}

/** 편집기의 가운데 창에 뜨는, 색이나 글자 스타일만 모은 화면. 누르면 편집기가 그 토큰을 연다 */
export function FoundationGallery({
  css,
  kind,
}: {
  css: string
  kind: string
}) {
  const [vars, setVars] = React.useState(readVars)
  // 바깥의 편집기에서 새로 만든 토큰도 바로 보여준다
  React.useEffect(() => {
    const sync = () => setVars(readVars())
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [])
  const tokens = parseTokens(css, vars)
  const base = parseTokens(css)

  return (
    <main className="flex min-h-dvh flex-col gap-8 bg-bg-neutral-weak px-4 py-6 text-fg-neutral-bold">
      {kind === "color" ? (
        <Colors tokens={tokens} base={base} />
      ) : (
        <TextStyles tokens={tokens} base={base} />
      )}
    </main>
  )
}

/** 새로 만들기 버튼이 붙은 묶음 제목. 누르면 편집기가 오른쪽에 이름 칸을 연다 */
function Title({
  children,
  kind,
  action,
}: {
  children: string
  kind: TokenKind
  action: string
}) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-base font-bold">{children}</h2>
      <button
        type="button"
        data-create={kind}
        className="flex h-8 items-center gap-1 rounded-lg border border-stroke-neutral-weak px-2.5 text-xs font-semibold"
      >
        <Plus className="size-3.5" />
        {action}
      </button>
    </div>
  )
}

/** 고친 이름은 파랗게. 고친 값과 색은 미리보기 CSS(previewCss)가 넣어 Before에는 나오지 않는다 */
const NAME = { color: "var(--note-color, inherit)" }

/** 새로 만든 토큰은 Before에서 자리만 비워 둔다 */
const shownIn = (base: DesignTokens, id: string): React.CSSProperties =>
  id in base.all ? {} : { visibility: "var(--note-shown, hidden)" as "visible" }

function Note({ children }: { children: string }) {
  return (
    <span
      data-note={children}
      className="text-fg-neutral-solid before:content-[var(--note,attr(data-note))]"
    />
  )
}

/** 앱에서 아직 안 쓰는 색은 CSS 변수가 없어, 가리키는 색까지 원래 값을 함께 적는다 */
const swatch = (name: string, { all, colors }: DesignTokens) =>
  `var(--color-${name}, ${all[`color-${name}`].replace(
    /var\(--color-([a-z0-9-]+)\)/,
    (_, to: string) =>
      `var(--color-${to}, ${colors.find((c) => c.name === to)?.value})`
  )})`

type Props = { tokens: DesignTokens; base: DesignTokens }

function Colors({ tokens, base }: Props) {
  const groups = groupColors(tokens.colors)
  const parts = [
    [
      "semantic",
      "Semantic color",
      groups.filter(([name]) => name in GROUP_NAMES),
    ],
    [
      "palette",
      "Color palette",
      groups.filter(([name]) => !(name in GROUP_NAMES)),
    ],
  ] as const
  return parts.map(([kind, label, members]) => (
    <section key={kind} className="flex flex-col gap-6">
      <Title kind={kind} action="Create variable">
        {label}
      </Title>
      {members.map(([title, colors]) => (
        <section key={title} className="flex flex-col gap-3">
          <h3 className="border-b border-stroke-neutral-weak pb-2 text-[13px] leading-5 font-semibold capitalize">
            {GROUP_NAMES[title] ?? title}
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
            {colors.map(({ name }) => (
              <button
                key={name}
                type="button"
                data-token={`color-${name}`}
                style={shownIn(base, `color-${name}`)}
                className="flex flex-col gap-1 rounded-lg p-1 text-left text-[11px] leading-4 break-words"
              >
                {/* 클래스는 비교 화면이 이 색을 쓰는 곳을 찾을 때, 스타일은 앱에서 안 쓰는 색도 보여줄 때 쓴다 */}
                <span
                  className={`h-14 w-full rounded-md border border-black/10 bg-${name}`}
                  style={{
                    backgroundColor: swatch(
                      name,
                      `color-${name}` in base.all ? base : tokens
                    ),
                  }}
                />
                <span className="w-full" style={NAME}>
                  {name}
                </span>
                <Note>
                  {noteOf(
                    `color-${name}`,
                    `color-${name}` in base.all ? base : tokens
                  )}
                </Note>
              </button>
            ))}
          </div>
        </section>
      ))}
    </section>
  ))
}

function TextStyles({ tokens, base }: Props) {
  return (
    <>
      <Title kind="text" action="Create style">
        Text styles
      </Title>
      <div className="flex flex-col gap-1">
        {tokens.texts.map((token) => {
          const { name } = token
          const { size, lineHeight, weight, letterSpacing } =
            base.texts.find((text) => text.name === name) ?? token
          const id = `text-${name}`
          const isEnglish = name.startsWith("e")
          return (
            <button
              key={name}
              type="button"
              data-token={id}
              style={shownIn(base, id)}
              className="flex flex-col gap-1 rounded-lg p-2 text-left"
            >
              <span className="flex gap-2 text-[11px] leading-4">
                <span style={NAME}>{name}</span>
                <Note>{noteOf(id, id in base.all ? base : tokens)}</Note>
              </span>
              <span
                className={isEnglish ? `font-eng ${id}` : id}
                style={{
                  fontSize: `var(--${id}, ${size})`,
                  lineHeight: `var(--${id}--line-height, ${lineHeight})`,
                  fontWeight: `var(--${id}--font-weight, ${weight})`,
                  letterSpacing: `var(--${id}--letter-spacing, ${letterSpacing})`,
                }}
              >
                {isEnglish ? "TRAVEL with Friends" : "친구들과 함께 여행"}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
