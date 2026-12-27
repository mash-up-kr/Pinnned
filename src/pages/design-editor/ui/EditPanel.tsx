import * as React from "react"
import { Component, Plus } from "lucide-react"

import {
  LENGTHS,
  TOKENS,
  classFor,
  cssOf,
  isAuto,
  isLocked,
  isSafeArea,
} from "../model/edits"
import { colorText } from "../model/changes"
import { fetchScreens, pathOf } from "../model/pr"
import { NumberField } from "./NumberField"
import { ScreenList } from "./PrDialog"
import type { AppScreen } from "../model/pr"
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
  "400": "Regular",
  "500": "Medium",
  "600": "SemiBold",
  "700": "Bold",
}

type ColorProp = Exclude<TokenProp, "text">
type BoxName = "padding" | "margin"

/** [기준 쪽, 함께 바꿀 반대쪽, 아이콘, 이름] */
const AXES = {
  padding: [
    ["pl", "pr", "↔", "Horizontal padding"],
    ["pt", "pb", "↕", "Vertical padding"],
  ],
  margin: [
    ["ml", "mr", "↔", "Horizontal margin"],
    ["mt", "mb", "↕", "Vertical margin"],
  ],
} as const

const SIDES = {
  padding: [
    ["pl", "L"],
    ["pt", "T"],
    ["pr", "R"],
    ["pb", "B"],
  ],
  margin: [
    ["ml", "L"],
    ["mt", "T"],
    ["mr", "R"],
    ["mb", "B"],
  ],
} as const

const COLOR_GROUPS: Record<ColorProp, string> = {
  color: "fg-",
  bg: "bg-",
  borderColor: "stroke-",
}

const LOCKED = "상황에 따라 달라지는 값이라 FE에게 요청해 주세요"
const NOTCH =
  "노치 높이는 휴대폰에서 자동으로 더해져요. 노치를 뺀 값을 적어 주세요."
/** 편집기 화면에는 노치·홈 바가 없어, 피그마 값을 그대로 옮기면 어긋난다 */
const SAFE_AREA_HINT = {
  pt: NOTCH,
  mt: NOTCH,
  pb: "홈 바 높이가 포함된 값이에요.",
}

/** 화면에 나온 색을 #rrggbb로, 반투명하면 #rrggbbaa로. 투명하면 빈 값 */
function hexOf(color = ""): string {
  let [r, g, b, a = 1] = (color.match(/[\d.]+/g) ?? []).map(Number)
  if (!color.startsWith("rgb")) {
    // bg-…/60은 oklab(… / 0.6)으로 나온다. 불투명하게 칠해 rgb로 읽는다
    const pen = document.createElement("canvas").getContext("2d")
    if (!pen) return color
    a = Number(/\/ ([\d.]+)\)$/.exec(color)?.[1] ?? 1)
    pen.fillStyle = color.replace(/ \/ [\d.]+\)$/, ")")
    pen.fillRect(0, 0, 1, 1)
    ;[r, g, b] = pen.getImageData(0, 0, 1, 1).data
  }
  if (a === 0) return ""
  return `#${[r, g, b, ...(a < 1 ? [a * 255] : [])]
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")}`
}

/** 화면에 나온 글자 모양. 숫자가 아닌 줄 높이(normal)는 피그마처럼 Auto */
function readType(el: Element) {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el)
  const px = (value = "") => {
    const n = parseFloat(value)
    return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "Auto"
  }
  const weight = style?.fontWeight ?? ""
  return {
    weight: WEIGHTS[weight] ?? weight,
    size: px(style?.fontSize),
    lineHeight: px(style?.lineHeight),
    letterSpacing: `${parseFloat(style?.letterSpacing ?? "") || 0}px`,
  }
}

/**
 * 요소의 지금 값을 읽는다. 코드에 토큰이 적혀 있으면 그 이름을, 없으면(직접
 * 적었거나 바깥에서 물려받았으면) 화면에 나온 값을 쓴다.
 */
function readValues(
  el: Element,
  { cls }: Target,
  { texts, colors }: DesignTokens
): Values {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el)
  const values: Values = {}
  for (const prop of Object.keys(LENGTHS) as Array<LengthProp>) {
    const px = parseFloat(style?.getPropertyValue(cssOf(cls, prop)[0]) ?? "")
    values[prop] = isAuto(el, prop)
      ? "Auto"
      : String(Number.isFinite(px) ? Math.round(px * 100) / 100 : 0)
  }
  const list = cls.split(/\s+/)
  const named = (prop: TokenProp, names: Array<{ name: string }>) =>
    names.find((t) => list.includes(classFor(prop, t.name)))?.name ?? ""
  const type = readType(el)
  values.text =
    named("text", texts) || `${type.weight} · ${type.size}/${type.lineHeight}`
  values.color = named("color", colors) || hexOf(style?.color)
  values.bg = named("bg", colors) || hexOf(style?.backgroundColor)
  values.borderColor =
    named("borderColor", colors) || hexOf(style?.borderTopColor)
  return values
}

/** 미리보기로 크기가 달라져도 W·H가 따라가게 한다. */
function useSize(el: Element) {
  const [size, setSize] = React.useState({ w: 0, h: 0 })
  React.useEffect(() => {
    const observer = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect()
      setSize({ w: Math.round(width), h: Math.round(height) })
    })
    observer.observe(el, { box: "border-box" })
    return () => observer.disconnect()
  }, [el])
  return size
}

function Section({
  title,
  hint,
  action,
  children,
}: {
  title: string
  hint?: string
  action?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2 border-t border-stroke-neutral-weak px-4 py-3">
      <div className="flex h-6 items-center justify-between">
        <h3 className="font-semibold">
          {title}
          {hint && (
            <span className="ml-1 font-normal text-fg-neutral-solid">
              {hint}
            </span>
          )}
        </h3>
        {action}
      </div>
      {children}
    </section>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-fg-neutral-solid">{label}</span>
      {children}
    </div>
  )
}

function ReadOnly({
  icon,
  value,
  title,
}: {
  icon?: string
  value: string
  title?: string
}) {
  return (
    <span
      title={title}
      className="flex h-6 items-center gap-2 rounded-[5px] border border-stroke-neutral-weak px-2 text-fg-neutral-solid"
    >
      {icon && <span>{icon}</span>}
      <span className="truncate">{value}</span>
    </span>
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
  onOpenScreen,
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
  onOpenScreen: (path: string) => void
  /** step: 숫자 칸을 한 번 잡고 바꾼 동안 같은 번호 */
  onChange: (next: Values, original: Values, step?: number) => void
}) {
  const [original] = React.useState(() =>
    readOriginal(() => readValues(element, target, tokens))
  )
  const [type] = React.useState(() => readOriginal(() => readType(element)))
  const [display] = React.useState(
    () =>
      element.ownerDocument.defaultView?.getComputedStyle(element).display ?? ""
  )
  const [split, setSplit] = React.useState({
    padding: original.pl !== original.pr || original.pt !== original.pb,
    margin: original.ml !== original.mr || original.mt !== original.mb,
  })
  const [openPicker, setOpenPicker] = React.useState<ColorProp | null>(null)
  const { w, h } = useSize(element)
  const path = pathOf({ target })
  const [screens, setScreens] = React.useState<Array<AppScreen>>([])
  React.useEffect(() => {
    let stale = false
    fetchScreens(path)
      .then((found) => !stale && setScreens(found))
      // 목록을 못 받아도 고치는 데는 지장이 없다. 올리기 단계에서 다시 확인한다
      .catch(() => undefined)
    return () => {
      stale = true
    }
  }, [path])

  const now = { ...original, ...values }
  const locked = (prop: Prop) => isLocked(element, target, prop, tokens)

  const isImage = /^(?:img|svg)$/i.test(element.tagName)
  const hasText =
    /^(?:input|textarea|select)$/i.test(element.tagName) ||
    [...element.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent?.trim()
    )
  const isFlex = /flex|grid/.test(display)
  const isShared = target.id.startsWith("shared/")
  const everywhere = screens.some((s) => s.everywhere)
  const named = screens.filter((s) => !s.everywhere)
  const isWide = screens.length > 1 && named.length > 0
  // 고치기 전에는 토큰에 굵기를 덧쓴 곳이 있어 화면에 나온 값을 보여준다
  const textStyle = tokens.texts.find((t) => t.name === values.text)
  const shown = textStyle
    ? {
        weight: WEIGHTS[textStyle.weight] ?? textStyle.weight,
        size: String(parseFloat(textStyle.size)),
        lineHeight: String(parseFloat(textStyle.lineHeight)),
        letterSpacing: textStyle.letterSpacing,
      }
    : type

  const number = (
    prop: LengthProp,
    icon: string,
    name: string = LENGTHS[prop].label,
    also?: LengthProp
  ) => {
    if (now[prop] === "Auto")
      return <ReadOnly key={prop} icon={icon} value="Auto" title={LOCKED} />
    const off = locked(prop) || (also !== undefined && locked(also))
    return (
      <NumberField
        key={prop}
        icon={icon}
        label={name}
        min={LENGTHS[prop].min}
        disabled={off}
        title={off ? LOCKED : name}
        changed={
          values[prop] !== undefined ||
          (also !== undefined && values[also] !== undefined)
        }
        // rounded-full은 아주 큰 값으로 읽힌다
        value={Math.min(999, Number(now[prop]))}
        onChange={(n, step) =>
          onChange(
            { [prop]: String(n), ...(also && { [also]: String(n) }) },
            original,
            step
          )
        }
      />
    )
  }

  const box = (name: BoxName) => {
    // 양쪽 값이 다르면 한 칸으로 보여줄 수 없다
    const same = AXES[name].every(([a, b]) => now[a] === now[b])
    const open = split[name] || !same
    return (
      <div className="flex items-start gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
          {open
            ? SIDES[name].map(([prop, icon]) => number(prop, icon))
            : AXES[name].map(([a, b, icon, title]) =>
                number(a, icon, title, b)
              )}
        </div>
        <button
          type="button"
          aria-label={`Individual ${name}`}
          title={
            same ? `Individual ${name}` : "네 방향 값이 달라 따로 보여줘요"
          }
          aria-pressed={open}
          disabled={!same}
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-[5px]",
            open ? "bg-[#e5f4ff] text-[#0d99ff]" : "hover:bg-bg-neutral-solid"
          )}
          onClick={() => setSplit((s) => ({ ...s, [name]: !open }))}
        >
          <span
            aria-hidden
            className="size-3 rounded-[2px] border border-dashed border-current"
          />
        </button>
      </div>
    )
  }

  const safeAreaHint = (props: Array<keyof typeof SAFE_AREA_HINT>) =>
    props
      .filter((prop) => isSafeArea(target.cls, prop))
      .map((prop) => (
        <p key={prop} className="text-fg-neutral-solid">
          {SAFE_AREA_HINT[prop]}
        </p>
      ))

  const colorRow = (prop: ColorProp) => {
    const token = tokens.colors.find((c) => c.name === now[prop])
    // 토큰을 쓰지 않은 색은 화면에 나온 값으로 보여준다
    const color = token?.value ?? now[prop]
    const open = openPicker === prop
    if (locked(prop)) return <p className="text-fg-neutral-solid">{LOCKED}</p>
    return (
      <>
        {(color || open) && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${TOKENS[prop].label} ${token?.name ?? ""}`}
            className={cn(
              "flex h-6 w-full items-center gap-2 rounded-[5px] border border-transparent bg-bg-neutral-solid px-1 text-left hover:border-stroke-neutral-weak",
              values[prop] !== undefined && "text-[#0d99ff]"
            )}
            onClick={() => setOpenPicker(open ? null : prop)}
          >
            <span
              className="size-4 shrink-0 rounded-[3px] border border-stroke-neutral-weak"
              style={{ backgroundColor: color }}
            />
            <span className="min-w-0 flex-1 truncate">
              {token?.name ?? (color ? "스타일 없음" : "Color style 선택")}
            </span>
            <span className="text-fg-neutral-solid uppercase">
              {color && colorText(color).replace("#", "")}
            </span>
          </button>
        )}
        {open && (
          <ul className="max-h-56 overflow-y-auto rounded-[5px] border border-stroke-neutral-weak py-1">
            {tokens.colors
              .filter(
                (c) =>
                  c.name.startsWith(COLOR_GROUPS[prop]) ||
                  !/^(?:bg|fg|stroke)-/.test(c.name)
              )
              .map((c) => (
                <li key={c.name}>
                  <button
                    type="button"
                    aria-pressed={now[prop] === c.name}
                    className={cn(
                      "flex h-7 w-full items-center gap-2 px-2 text-left hover:bg-bg-neutral-solid",
                      now[prop] === c.name && "bg-[#e5f4ff]"
                    )}
                    onClick={() => onChange({ [prop]: c.name }, original)}
                  >
                    <span
                      className="size-4 shrink-0 rounded-full border border-stroke-neutral-weak"
                      style={{ backgroundColor: c.value }}
                    />
                    <span className="truncate">{c.name}</span>
                  </button>
                </li>
              ))}
          </ul>
        )}
      </>
    )
  }

  const colorSection = (
    prop: ColorProp,
    title: string,
    hint?: string,
    before?: React.ReactNode
  ) => (
    <Section
      title={title}
      hint={hint}
      action={
        !now[prop] &&
        !locked(prop) && (
          <button
            type="button"
            aria-label={`Add ${title.toLowerCase()} ${hint ?? ""}`.trim()}
            className="flex size-6 items-center justify-center rounded-[5px] hover:bg-bg-neutral-solid"
            onClick={() => setOpenPicker(openPicker === prop ? null : prop)}
          >
            <Plus className="size-3.5" />
          </button>
        )
      }
    >
      {before}
      {colorRow(prop)}
    </Section>
  )

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <h2 className="min-w-0 truncate font-semibold" title={label}>
          {label}
        </h2>
        <button
          type="button"
          title="Select parent (Shift+Enter)"
          className="h-6 shrink-0 rounded-[5px] border border-stroke-neutral-weak px-2 hover:bg-bg-neutral-solid"
          onClick={onSelectParent}
        >
          Select parent
        </button>
      </div>
      {(sameCount > 1 || everywhere || isWide || isShared) && (
        <div className="mx-4 mb-3 flex gap-2 rounded-[5px] bg-[#f1e8ff] p-2 text-[#7a2ee6]">
          <Component className="mt-0.5 size-3.5 shrink-0" />
          <div>
            {sameCount > 1 && (
              <p>같은 스타일을 쓰는 레이어 {sameCount}개가 함께 바뀌어요.</p>
            )}
            {isWide && (
              <>
                <p className="py-1">
                  화면 {named.length}개에서 쓰는 스타일이에요.
                </p>
                <ScreenList screens={named} onOpen={onOpenScreen} />
              </>
            )}
            {everywhere && (
              <p>
                앱 공통 요소예요. 이 요소가 보이는 모든 화면에서 함께 바뀌어요.
              </p>
            )}
            {(isShared || everywhere) && (
              <p className="pt-1">FE 확인이 필요해요.</p>
            )}
          </div>
        </div>
      )}

      <Section title={isFlex ? "Auto layout" : "Layout"}>
        {isImage && /\bsize-/.test(target.cls) && !locked("size") ? (
          <Field label="Dimensions">{number("size", "W H")}</Field>
        ) : (
          <Field label="Dimensions">
            <div className="grid grid-cols-2 gap-2 pr-8">
              <ReadOnly icon="W" value={String(w)} />
              <ReadOnly icon="H" value={String(h)} />
            </div>
          </Field>
        )}
        {original.minh !== "0" && /\bmin-h-\d/.test(target.cls) && (
          <Field label="Min height">
            <div className="grid grid-cols-2 gap-2 pr-8">
              {number("minh", "↧")}
            </div>
            <p className="text-fg-neutral-solid">
              Padding을 줄여도 이보다 작아지지 않아요. 누르는 곳은 44 이상을
              권해요.
            </p>
          </Field>
        )}
        {isFlex && (
          <Field label="Gap">
            <div className="grid grid-cols-2 gap-2 pr-8">
              {number("gap", "]·[")}
            </div>
          </Field>
        )}
        {!isImage && (
          <Field label="Padding">
            {box("padding")}
            {safeAreaHint(["pt", "pb"])}
          </Field>
        )}
        <Field label="Margin">
          {box("margin")}
          {safeAreaHint(["mt"])}
        </Field>
      </Section>

      <Section title="Appearance">
        <Field label="Corner radius">
          <div className="grid grid-cols-2 gap-2 pr-8">
            {number("radius", "◜")}
          </div>
        </Field>
      </Section>

      {hasText && (
        <Section title="Typography">
          {locked("text") ? (
            <p className="text-fg-neutral-solid">{LOCKED}</p>
          ) : (
            <select
              aria-label="Text style"
              className={cn(
                "h-6 w-full rounded-[5px] bg-bg-neutral-solid px-1.5",
                values.text !== undefined && "text-[#0d99ff]"
              )}
              value={now.text}
              onChange={(e) => onChange({ text: e.target.value }, original)}
            >
              {!tokens.texts.some((t) => t.name === original.text) && (
                <option value={original.text}>
                  스타일 없음 · {original.text}
                </option>
              )}
              {tokens.texts.map((t) => (
                <option key={t.name} value={t.name}>
                  {`${t.name} · ${WEIGHTS[t.weight] ?? t.weight} · ${parseFloat(t.size)}/${parseFloat(t.lineHeight)}`}
                </option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Weight">
              <ReadOnly value={shown.weight} />
            </Field>
            <Field label="Size">
              <ReadOnly value={shown.size} />
            </Field>
            <Field label="Line height">
              <ReadOnly value={shown.lineHeight} />
            </Field>
            <Field label="Letter spacing">
              <ReadOnly value={shown.letterSpacing} />
            </Field>
          </div>
        </Section>
      )}

      {hasText && colorSection("color", "Fill", "Text")}
      {!isImage &&
        colorSection("bg", "Fill", hasText ? "Background" : undefined)}
      {Number(now.border) > 0 ? (
        colorSection(
          "borderColor",
          "Stroke",
          "Border",
          <Field label="Weight">
            <div className="grid grid-cols-2 gap-2 pr-8">
              {number("border", "☰")}
            </div>
          </Field>
        )
      ) : (
        <Section
          title="Stroke"
          hint="Border"
          action={
            !locked("border") && (
              <button
                type="button"
                aria-label="Add stroke"
                className="flex size-6 items-center justify-center rounded-[5px] hover:bg-bg-neutral-solid"
                onClick={() => onChange({ border: "1" }, original)}
              >
                <Plus className="size-3.5" />
              </button>
            )
          }
        />
      )}
    </div>
  )
}
