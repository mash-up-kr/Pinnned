import * as React from "react"
import { Component, Plus } from "lucide-react"

import {
  TOKENS,
  baseOf,
  isSafeArea,
  kindName,
  ownerOf,
  pathOf,
} from "../model/edits"
import { colorText, labelsOf } from "../model/changes"
import { readFontSize, readValues } from "../model/read"
import { flowOf } from "../model/styles"
import { isSemantic } from "../model/tokens"
import { AlignmentFields } from "./AlignmentFields"
import { ScreenList } from "./PrDialog"
import { ShadowSection } from "./ShadowSection"
import { SizeFields } from "./SizeFields"
import { TypeSection } from "./TypeSection"
import {
  Field,
  Hint,
  IconButton,
  LOCKED,
  LengthField,
  Section,
  TokenList,
} from "./fields"
import { useScreens } from "./useScreens"
import type { Prop, Target, TokenProp, Values } from "../model/edits"
import type { DesignTokens } from "../model/tokens"
import type { Panel } from "./fields"
import { cn } from "@/shared/lib/utils"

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

const NOTCH =
  "노치 높이는 휴대폰에서 자동으로 더해져요. 노치를 뺀 값을 적어 주세요."
/** 편집기 화면에는 노치·홈 바가 없어, 피그마 값을 그대로 옮기면 어긋난다 */
const SAFE_AREA_HINT = {
  pt: NOTCH,
  mt: NOTCH,
  pb: "홈 바 높이가 포함된 값이에요.",
}

export function EditPanel({
  element,
  target,
  label,
  component,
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
  component?: {
    name: string
    isMain: boolean
    /** 원본이면 쓰는 곳, 쓰는 곳이면 원본. 덧붙인 스타일이 없으면 둘이 같다 */
    other?: Target
    onSwitch: () => void
  }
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
  const [flow] = React.useState(() => readOriginal(() => flowOf(element)))
  const [fontSize] = React.useState(() =>
    readOriginal(() => readFontSize(element))
  )
  const [display] = React.useState(
    () =>
      element.ownerDocument.defaultView?.getComputedStyle(element).display ?? ""
  )
  const [split, setSplit] = React.useState({
    padding: original.pl !== original.pr || original.pt !== original.pb,
    margin: original.ml !== original.mr || original.mt !== original.mb,
  })
  const [openPicker, setOpenPicker] = React.useState<ColorProp | null>(null)
  const screens = useScreens("path", pathOf({ target })) ?? []

  const now = {
    ...baseOf(original, values, tokens.texts),
    ...values,
  }
  const other = component?.other
  const switchName = component?.isMain
    ? "Return to instance"
    : "Go to main component"
  const owner = (prop: Prop) => ownerOf(element, target, prop, tokens)
  const locked = (prop: Prop) => {
    if (owner(prop)) return undefined
    return other && ownerOf(element, other, prop, tokens)
      ? `${switchName}를 누르면 고칠 수 있어요`
      : LOCKED
  }
  const only = (...props: Array<Prop>) => {
    const kinds = new Map<string, Array<Prop>>()
    for (const prop of props) {
      const on = owner(prop)
      const name = on && kindName(on)
      if (name) kinds.set(name, [...(kinds.get(name) ?? []), prop])
    }
    return [...kinds].map(([name, own]) => (
      <Hint key={name}>
        {own.length < props.length && `${labelsOf(own).join(", ")}: `}
        {name}에서만 바뀌어요.
      </Hint>
    ))
  }
  const panel: Panel = {
    original,
    now,
    values,
    locked,
    only,
    set: (next, step) => onChange(next, original, step),
  }

  const isImage = /^(?:img|svg)$/i.test(element.tagName)
  const isInput = /^(?:input|textarea|select)$/i.test(element.tagName)
  const hasText =
    isInput ||
    [...element.childNodes].some(
      (n) => n.nodeType === 3 && n.textContent?.trim()
    )
  const isFlex = /flex|grid/.test(display)
  const isShared = target.id.startsWith("shared/")
  const everywhere = screens.some((s) => s.everywhere)
  const named = screens.filter((s) => !s.everywhere)
  const isWide = screens.length > 1 && named.length > 0
  const { uses = 1 } = target
  const together =
    uses > sameCount
      ? `지금 안 보이는 곳까지 ${uses}곳이 함께 바뀌어요.`
      : sameCount > 1 &&
        `같은 스타일을 쓰는 레이어 ${sameCount}개가 함께 바뀌어요.`
  const box = (name: BoxName) => {
    // 양쪽 값이 다르면 한 칸으로 보여줄 수 없다
    const same = AXES[name].every(([a, b]) => now[a] === now[b])
    const open = split[name] || !same
    return (
      <div className="flex items-start gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
          {open
            ? SIDES[name].map(([prop, icon]) => (
                <LengthField key={prop} panel={panel} prop={prop} icon={icon} />
              ))
            : AXES[name].map(([a, b, icon, title]) => (
                <LengthField
                  key={title}
                  panel={panel}
                  prop={a}
                  also={b}
                  icon={icon}
                  name={title}
                />
              ))}
        </div>
        <IconButton
          label={`Individual ${name}`}
          title={
            same ? `Individual ${name}` : "네 방향 값이 달라 따로 보여줘요"
          }
          pressed={open}
          disabled={!same}
          onClick={() => setSplit((old) => ({ ...old, [name]: !open }))}
        >
          <span
            aria-hidden
            className="size-3 rounded-[2px] border border-dashed border-current"
          />
        </IconButton>
      </div>
    )
  }

  const safeAreaHint = (props: Array<keyof typeof SAFE_AREA_HINT>) =>
    props
      .filter((prop) => isSafeArea((owner(prop) ?? target).cls, prop))
      .map((prop) => <Hint key={prop}>{SAFE_AREA_HINT[prop]}</Hint>)

  const colorRow = (prop: ColorProp) => {
    const token = tokens.colors.find((c) => c.name === now[prop])
    // 토큰을 쓰지 않은 색은 화면에 나온 값으로 보여준다
    const color = token?.value ?? now[prop]
    const open = openPicker === prop
    if (locked(prop)) return <Hint>{locked(prop)}</Hint>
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
        {(color || open) && only(prop)}
        {open && (
          <TokenList
            tokens={tokens.colors.filter(
              (c) =>
                c.name.startsWith(COLOR_GROUPS[prop]) || !isSemantic(c.name)
            )}
            selected={now[prop]}
            onPick={(c) => panel.set({ [prop]: c.name })}
          />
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
          <IconButton
            label={`Add ${title.toLowerCase()} ${hint ?? ""}`.trim()}
            onClick={() => setOpenPicker(openPicker === prop ? null : prop)}
          >
            <Plus className="size-3.5" />
          </IconButton>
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
      {(component || together || everywhere || isWide || isShared) && (
        <div className="mx-4 mb-3 flex gap-2 rounded-[5px] bg-[#f1e8ff] p-2 text-[#7a2ee6]">
          <Component className="mt-0.5 size-3.5 shrink-0" />
          <div>
            {component && (
              <>
                <p className="font-semibold">
                  {component.name}
                  {component.isMain && " · Main component"}
                </p>
                <p>
                  {component.isMain
                    ? "이 컴포넌트를 쓰는 곳이 모두 함께 바뀌어요."
                    : "여기서 고치면 원본은 그대로 있어요."}
                </p>
              </>
            )}
            {other && (
              <button
                type="button"
                className="my-1 h-6 rounded-[5px] border border-current px-2 hover:underline"
                onClick={component.onSwitch}
              >
                {switchName}
              </button>
            )}
            {together && !component?.isMain && <p>{together}</p>}
            {isWide && (
              <>
                <p className="py-1">
                  화면 {named.length}개에서 쓰는 스타일이에요.
                </p>
                <ScreenList screens={named} onOpen={onOpenScreen} />
              </>
            )}
            {everywhere && !component?.isMain && (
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
        <SizeFields panel={panel} element={element} />
        {isFlex && <AlignmentFields panel={panel} own={flow.own} />}
        {!isImage && (
          <Field label="Padding">
            {box("padding")}
            {only("pt", "pr", "pb", "pl")}
            {safeAreaHint(["pt", "pb"])}
          </Field>
        )}
        <Field label="Margin">
          {box("margin")}
          {only("mt", "mr", "mb", "ml")}
          {safeAreaHint(["mt"])}
        </Field>
      </Section>

      <Section title="Appearance">
        <Field label="Corner radius">
          <div className="grid grid-cols-2 gap-2 pr-8">
            <LengthField panel={panel} prop="radius" icon="◜" />
          </div>
          {only("radius")}
        </Field>
      </Section>

      {hasText && (
        <TypeSection
          panel={panel}
          texts={tokens.texts}
          size={fontSize}
          isInput={isInput}
          isFlex={isFlex}
        />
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
              <LengthField panel={panel} prop="border" icon="☰" />
            </div>
            {only("border")}
          </Field>
        )
      ) : (
        <Section
          title="Stroke"
          hint="Border"
          action={
            !locked("border") && (
              <IconButton
                label="Add stroke"
                onClick={() => panel.set({ border: "1" })}
              >
                <Plus className="size-3.5" />
              </IconButton>
            )
          }
        />
      )}
      <ShadowSection panel={panel} colors={tokens.colors} />
    </div>
  )
}
