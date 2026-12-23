import * as React from "react"

import { LENGTHS, TOKENS, classFor, isOverridden } from "../model/edits"
import type {
  LengthProp,
  Prop,
  Target,
  TokenProp,
  Values,
} from "../model/edits"
import type { DesignTokens } from "../model/tokens"
import { cn } from "@/shared/lib/utils"

const WEIGHTS: Record<string, string> = {
  "400": "보통",
  "500": "중간",
  "600": "조금 굵게",
  "700": "굵게",
}

const SIDES = {
  padding: [
    ["pt", "위"],
    ["pb", "아래"],
    ["pl", "왼쪽"],
    ["pr", "오른쪽"],
  ],
  margin: [
    ["mt", "위"],
    ["mb", "아래"],
    ["ml", "왼쪽"],
    ["mr", "오른쪽"],
  ],
} as const

const OPPOSITE: Partial<Record<LengthProp, LengthProp>> = {
  pt: "pb",
  pb: "pt",
  pl: "pr",
  pr: "pl",
}

const COLOR_GROUPS: Record<Exclude<TokenProp, "text">, string> = {
  color: "fg-",
  bg: "bg-",
  borderColor: "stroke-",
}

/** 요소의 지금 값을 읽는다. 토큰은 코드에 적힌 이름만 믿는다. */
function readValues(
  el: Element,
  { cls }: Target,
  { texts, colors }: DesignTokens
): Values {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el)
  const values: Values = {}
  for (const prop of Object.keys(LENGTHS) as Array<LengthProp>) {
    const px = parseFloat(style?.getPropertyValue(LENGTHS[prop].css) ?? "")
    values[prop] = String(Number.isFinite(px) ? Math.round(px * 100) / 100 : 0)
  }
  const list = cls.split(/\s+/)
  const named = (prop: TokenProp, names: Array<{ name: string }>) =>
    names.find((t) => list.includes(classFor(prop, t.name)))?.name ?? ""
  values.text = named("text", texts)
  values.color = named("color", colors)
  values.bg = named("bg", colors)
  values.borderColor = named("borderColor", colors)
  return values
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2 border-t border-stroke-neutral-weak py-4">
      <h3 className="text-h8">{title}</h3>
      {children}
    </section>
  )
}

export function EditPanel({
  element,
  target,
  label,
  sameCount,
  tokens,
  values,
  readOriginal,
  onSelectParent,
  onChange,
}: {
  element: Element
  target: Target
  label: string
  sameCount: number
  tokens: DesignTokens
  values: Values
  readOriginal: <T>(read: () => T) => T
  onSelectParent: () => void
  onChange: (next: Values, original: Values) => void
}) {
  const [original] = React.useState(() =>
    readOriginal(() => readValues(element, target, tokens))
  )
  const [style] = React.useState(() => {
    const cs = element.ownerDocument.defaultView?.getComputedStyle(element)
    return { display: cs?.display ?? "" }
  })
  const now = { ...original, ...values }
  const classList = [...element.classList]
  const locked = (prop: Prop) =>
    isOverridden(
      target,
      classList,
      prop,
      prop === "text" ? "b6" : prop in TOKENS ? "neutral-0" : "4"
    )
  const lockedNote = (
    <p className="text-b7 text-fg-neutral-solid">
      상태에 따라 달라지는 값이라 여기서는 못 바꿔요. FE에게 요청해 주세요.
    </p>
  )

  const isImage = /^(?:img|svg)$/i.test(element.tagName)
  const hasText =
    /^(?:input|textarea|select)$/i.test(element.tagName) ||
    [...element.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent?.trim()
    )
  const isFlex = /flex|grid/.test(style.display)
  const isShared = target.id.startsWith("shared/")
  const isPage = target.id.startsWith("pages/")

  const setLength = (prop: LengthProp, value: string) => {
    if (value === "" || !Number.isFinite(Number(value))) return
    const next: Values = { [prop]: value }
    const other = OPPOSITE[prop]
    // 마주 보는 여백이 같았으면 계속 같게 유지한다
    if (other && now[other] === now[prop] && !locked(other)) next[other] = value
    onChange(next, original)
  }

  const lengthInput = (prop: LengthProp, name: string) => {
    const off = locked(prop)
    return (
      <label
        key={prop}
        className="flex items-center justify-between gap-2 text-b7"
        title={
          off ? "상태에 따라 달라지는 값이라 FE에게 요청해 주세요" : undefined
        }
      >
        <span className={cn("text-fg-neutral-solid", off && "line-through")}>
          {name}
        </span>
        <span className="flex items-center gap-1">
          <input
            type="number"
            aria-label={LENGTHS[prop].label}
            min={LENGTHS[prop].min}
            max={999}
            disabled={off}
            value={Number(now[prop]) >= 999 ? 999 : now[prop]}
            className={cn(
              "h-8 w-16 rounded-lg border border-stroke-neutral-weak px-2 text-right disabled:opacity-40",
              values[prop] !== undefined && "border-fg-brand-solid font-bold"
            )}
            onChange={(e) => {
              const n = e.target.valueAsNumber
              if (Number.isFinite(n))
                setLength(
                  prop,
                  String(
                    Math.min(999, Math.max(LENGTHS[prop].min, Math.round(n)))
                  )
                )
            }}
          />
          px
        </span>
      </label>
    )
  }

  const colorPicker = (prop: Exclude<TokenProp, "text">, title: string) => (
    <Section title={title}>
      {locked(prop) ? (
        lockedNote
      ) : (
        <>
          <p className="text-b7 text-fg-neutral-solid">
            {now[prop] || "따로 정하지 않음"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {tokens.colors
              .filter(
                (c) =>
                  c.name.startsWith(COLOR_GROUPS[prop]) ||
                  !/^(?:bg|fg|stroke)-/.test(c.name)
              )
              .map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-label={c.name}
                  aria-pressed={now[prop] === c.name}
                  title={`${c.name} ${c.value}`}
                  style={{ backgroundColor: c.value }}
                  className={cn(
                    "size-6 rounded-md border border-stroke-neutral-weak",
                    now[prop] === c.name &&
                      "ring-2 ring-fg-brand-solid ring-offset-1"
                  )}
                  onClick={() => onChange({ [prop]: c.name }, original)}
                />
              ))}
          </div>
        </>
      )}
    </Section>
  )

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 text-h7 break-words">{label}</h2>
        <button
          type="button"
          className="h-8 shrink-0 rounded-lg border border-stroke-neutral-weak px-2 text-b7"
          onClick={onSelectParent}
        >
          바깥 영역 고르기
        </button>
      </div>
      {(sameCount > 1 || !isPage) && (
        <ul className="mt-3 flex flex-col gap-1 rounded-xl bg-bg-brand-weak p-3 text-b7">
          {sameCount > 1 && (
            <li>이 화면에서 같은 모양 {sameCount}곳이 함께 바뀌어요.</li>
          )}
          {!isPage && (
            <li>
              다른 화면에서도 쓰는 부품이라 거기서도 함께 바뀌어요.
              {isShared && " FE 확인이 필요해요."}
            </li>
          )}
        </ul>
      )}

      <div className="mt-4">
        {hasText && (
          <Section title="글자 크기·굵기">
            {locked("text") ? (
              lockedNote
            ) : (
              <select
                aria-label="글자 크기·굵기"
                className="h-9 w-full rounded-lg border border-stroke-neutral-weak bg-bg-neutral-weak px-2"
                value={now.text}
                onChange={(e) => onChange({ text: e.target.value }, original)}
              >
                {!original.text && <option value="">따로 정하지 않음</option>}
                {tokens.texts.map((t) => (
                  <option key={t.name} value={t.name}>
                    {`${t.size} · ${WEIGHTS[t.weight] ?? t.weight} · 줄 ${t.lineHeight} (${t.name})`}
                  </option>
                ))}
              </select>
            )}
          </Section>
        )}
        {hasText && colorPicker("color", "글자 색")}
        {isImage && original.size !== "0" && (
          <Section title="크기">{lengthInput("size", "가로·세로")}</Section>
        )}
        {!isImage && (
          <Section title="안쪽 여백">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {SIDES.padding.map(([prop, name]) => lengthInput(prop, name))}
            </div>
          </Section>
        )}
        {isFlex && (
          <Section title="안쪽 요소 사이 간격">
            {lengthInput("gap", "간격")}
          </Section>
        )}
        {original.minh !== "0" && /\bmin-h-\d/.test(target.cls) && (
          <Section title="최소 높이">
            {lengthInput("minh", "높이")}
            <p className="text-b7 text-fg-neutral-solid">
              여백을 줄여도 이 높이보다 작아지지 않아요. 누르는 곳은 44px 이상을
              권하고, 바꾸면 FE 확인이 필요해요.
            </p>
          </Section>
        )}
        <Section title="바깥 여백">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {SIDES.margin.map(([prop, name]) => lengthInput(prop, name))}
          </div>
        </Section>
        <Section title="모서리·테두리">
          {lengthInput("radius", "둥글기")}
          {lengthInput("border", "테두리 굵기")}
        </Section>
        {Number(now.border) > 0 && colorPicker("borderColor", "테두리 색")}
        {!isImage && colorPicker("bg", "배경 색")}
      </div>
    </div>
  )
}
