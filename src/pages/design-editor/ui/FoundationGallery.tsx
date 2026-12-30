import * as React from "react"

import { VARS_KEY, groupColors, parseTokens } from "../model/tokens"
import type { DesignTokens, Vars } from "../model/tokens"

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

  return (
    <main className="flex min-h-dvh flex-col gap-8 bg-bg-neutral-weak px-4 py-6 text-fg-neutral-bold">
      {kind === "color" ? (
        <Colors tokens={tokens} />
      ) : (
        <TextStyles tokens={tokens} />
      )}
    </main>
  )
}

function Colors({ tokens }: { tokens: DesignTokens }) {
  return groupColors(tokens.colors).map(([title, colors]) => (
    <section key={title} className="flex flex-col gap-3">
      <h2 className="border-b border-stroke-neutral-weak pb-2 text-[13px] leading-5 font-semibold capitalize">
        {GROUP_NAMES[title] ?? title}
      </h2>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
        {colors.map(({ name, value }) => (
          <div
            key={name}
            data-token={`color-${name}`}
            className="flex flex-col gap-1 rounded-lg p-1"
          >
            {/* 클래스는 비교 화면이 이 색을 쓰는 곳을 찾을 때, 스타일은 앱에서 안 쓰는 색도 보여줄 때 쓴다 */}
            <div
              className={`h-14 rounded-md border border-black/10 bg-${name}`}
              style={{ backgroundColor: `var(--color-${name}, ${value})` }}
            />
            <span className="text-[11px] leading-4 break-words">{name}</span>
          </div>
        ))}
      </div>
    </section>
  ))
}

function TextStyles({ tokens }: { tokens: DesignTokens }) {
  return (
    <div className="flex flex-col gap-1">
      {tokens.texts.map(({ name, size, lineHeight, weight, letterSpacing }) => {
        const id = `text-${name}`
        const isEnglish = name.startsWith("e")
        return (
          <div
            key={name}
            data-token={id}
            className="flex flex-col gap-1 rounded-lg p-2"
          >
            <span className="text-[11px] leading-4 text-fg-neutral-solid">
              {name}
            </span>
            <p
              className={isEnglish ? `font-eng ${id}` : id}
              style={{
                fontSize: `var(--${id}, ${size})`,
                lineHeight: `var(--${id}--line-height, ${lineHeight})`,
                fontWeight: `var(--${id}--font-weight, ${weight})`,
                letterSpacing: `var(--${id}--letter-spacing, ${letterSpacing})`,
              }}
            >
              {isEnglish ? "TRAVEL with Friends" : "친구들과 함께 여행"}
            </p>
          </div>
        )
      })}
    </div>
  )
}
