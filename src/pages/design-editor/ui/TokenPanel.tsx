import * as React from "react"
import { X } from "lucide-react"

import { parseHex } from "../model/color"
import { nextStep } from "../model/history"
import { WEIGHTS } from "../model/styles"
import {
  aliasOf,
  aliasTo,
  isSemantic,
  nameProblem,
  newVars,
  ownColor,
  recolor,
  sharersOf,
} from "../model/tokens"
import { NumberField } from "./NumberField"
import { Usage } from "./PrDialog"
import { Field, Hint, IconButton, Section, TokenList } from "./fields"
import { useScreens } from "./useScreens"
import type { DesignTokens, TokenKind, Vars } from "../model/tokens"
import { cn } from "@/shared/lib/utils"

/** step: 숫자 칸이나 색 고르개를 한 번 잡고 바꾼 동안 같은 번호 */
type OnChange = (next: Vars, step?: number) => void

const isPalette = (name: string) => !isSemantic(name)

const SIZES = [
  ["", "Size", "↕", 1, 200, 1],
  ["--line-height", "Line height", "↕", 1, 200, 1],
  ["--letter-spacing", "Letter spacing", "|A|", -10, 50, 0.1],
] as const

const CREATE = {
  semantic: ["Semantic color", "Create variable"],
  palette: ["Color palette", "Create variable"],
  text: ["Text styles", "Create style"],
} as const

/** 이름을 적어 새 토큰을 만든다. 만들면 바로 그 토큰을 연다 */
function Create({
  kind,
  tokens,
  onChange,
  onCreated,
  onClose,
}: {
  kind: TokenKind
  tokens: DesignTokens
  onChange: OnChange
  onCreated: (id: string) => void
  onClose: () => void
}) {
  const [name, setName] = React.useState("")
  const hintId = React.useId()
  const problem = nameProblem(kind, name, tokens)
  const [title, button] = CREATE[kind]
  return (
    <Section
      title={button}
      hint={title}
      action={
        <IconButton label="Close" onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      }
    >
      <form
        className="flex flex-col gap-1.5 pb-1"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          if (problem) return
          onChange(newVars(kind, name, tokens))
          onCreated(`${kind === "text" ? "text" : "color"}-${name}`)
        }}
      >
        <div className="flex gap-2">
          <input
            type="text"
            aria-label="Name"
            aria-describedby={hintId}
            placeholder="Name"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            className="h-6 min-w-0 flex-1 rounded-[5px] border border-transparent bg-bg-neutral-solid px-2 outline-none focus:border-[#0d99ff]"
            value={name}
            onChange={(e) => setName(e.target.value.trim())}
          />
          <button
            type="submit"
            disabled={problem !== ""}
            className="h-6 shrink-0 rounded-[5px] bg-[#0d99ff] px-2 font-semibold text-white disabled:opacity-40"
          >
            Create
          </button>
        </div>
        <p id={hintId} className="min-h-4 text-fg-neutral-solid">
          {problem}
        </p>
      </form>
    </Section>
  )
}

/** 색 코드를 적거나, 앞의 색을 눌러 고르개에서 고른다 */
function HexField({
  value,
  changed,
  onChange,
}: {
  value: string
  changed: boolean
  onChange: (hex: string, step?: number) => void
}) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const step = React.useRef(0)
  return (
    <div className="flex h-6 items-center gap-2 rounded-[5px] border border-transparent bg-bg-neutral-solid px-1 focus-within:border-[#0d99ff] hover:border-stroke-neutral-weak focus-within:hover:border-[#0d99ff]">
      <span
        className="relative size-4 shrink-0 rounded-[3px] border border-stroke-neutral-weak"
        style={{ backgroundColor: value }}
      >
        <input
          type="color"
          aria-label="Color picker"
          title="Color picker"
          className="absolute inset-0 size-full cursor-pointer opacity-0"
          value={value}
          onClick={() => (step.current = nextStep())}
          onChange={(e) => onChange(e.target.value, step.current)}
        />
      </span>
      <input
        type="text"
        aria-label="Hex"
        title="Hex"
        spellCheck={false}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent outline-none",
          changed && "font-semibold text-[#0d99ff]"
        )}
        value={draft ?? value.slice(1).toUpperCase()}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const hex = parseHex(draft ?? "")
          if (hex && hex !== value) onChange(hex)
          setDraft(null)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur()
        }}
      />
    </div>
  )
}

function Detail({
  id,
  tokens,
  onClose,
  onOpenScreen,
  onChange,
}: {
  id: string
  tokens: DesignTokens
  onClose: () => void
  onOpenScreen: (path: string) => void
  onChange: OnChange
}) {
  const { all, vars, colors } = tokens
  const screens = useScreens("token", id)
  const name = id.replace(/^(?:color|text)-/, "")
  const isText = id.startsWith("text-")
  const alias = aliasOf(all[id]) ?? { name: "", opacity: 100 }
  const weight = `${id}--font-weight`
  const [isAlone, setAlone] = React.useState(false)
  const palette = `color-${alias.name}`
  const sharers = sharersOf(alias.name, tokens)

  return (
    <div>
      <div className="flex items-center justify-between gap-1 py-3 pr-2 pl-4">
        <h2 className="min-w-0 truncate font-semibold" title={name}>
          {name}
        </h2>
        <IconButton label="Close" autoFocus onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      <div className="px-4 pb-3">
        {screens?.length === 0 && (
          <Hint>
            아직 쓰는 화면이 없어요. Service에서 레이어를 골라 {name}을(를)
            고르면 화면에 나와요.
          </Hint>
        )}
        {screens && screens.length > 0 && (
          <Usage screens={screens} onOpen={onOpenScreen}>
            <p>쓰는 곳이 모두 함께 바뀌어요. FE 확인이 필요해요.</p>
          </Usage>
        )}
      </div>
      {isText && (
        <Section title="Properties">
          <p
            className="truncate"
            style={{
              fontSize: all[id],
              lineHeight: all[`${id}--line-height`],
              fontWeight: all[weight],
              letterSpacing: all[`${id}--letter-spacing`],
            }}
          >
            가나다 Abc 123
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Weight">
              <select
                aria-label="Weight"
                className={cn(
                  "h-6 w-full min-w-0 rounded-[5px] bg-bg-neutral-solid px-1.5",
                  weight in vars && "font-semibold text-[#0d99ff]"
                )}
                value={all[weight]}
                onChange={(e) => onChange({ [weight]: e.target.value })}
              >
                {Object.entries(WEIGHTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            {SIZES.map(([end, label, icon, min, max, unit]) => (
              <Field key={label} label={label}>
                <NumberField
                  icon={icon}
                  label={label}
                  min={min}
                  max={max}
                  unit={unit}
                  changed={id + end in vars}
                  value={parseFloat(all[id + end])}
                  onChange={(n, step) =>
                    onChange({ [id + end]: `${n}px` }, step)
                  }
                />
              </Field>
            ))}
          </div>
        </Section>
      )}
      {!isText && isPalette(name) && (
        <Section title="Value">
          <HexField
            value={all[id]}
            changed={id in vars}
            onChange={(hex, step) => onChange({ [id]: hex }, step)}
          />
        </Section>
      )}
      {!isText && isSemantic(name) && (
        <Section title="Value">
          {alias.name && (
            <HexField
              value={all[palette]}
              changed={palette in vars}
              onChange={(hex, step) =>
                onChange(recolor(id, hex, isAlone, tokens), step)
              }
            />
          )}
          {sharers.length > 1 && (
            <fieldset className="flex flex-col gap-1.5 pb-1">
              <legend className="sr-only">색을 바꿀 범위</legend>
              {(
                [
                  [
                    false,
                    `${alias.name} 바꾸기`,
                    `함께 바뀌는 색: ${sharers.join(", ")}`,
                  ],
                  [
                    true,
                    "이 색만 바꾸기",
                    `새로 만들어 연결할 색: ${ownColor(alias.name, tokens)}`,
                  ],
                ] as const
              ).map(([value, label, note]) => (
                <label key={label} className="flex cursor-pointer gap-1.5">
                  <input
                    type="radio"
                    name="scope"
                    className="mt-0.5 size-3 shrink-0 accent-[#0d99ff]"
                    checked={isAlone === value}
                    onChange={() => setAlone(value)}
                  />
                  <span>
                    {label}
                    <span className="block text-fg-neutral-solid">{note}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <TokenList
            tokens={colors.filter((c) => isPalette(c.name))}
            selected={alias.name}
            onPick={(c) =>
              onChange({ [id]: aliasTo({ ...alias, name: c.name }) })
            }
          />
          <Field label="Opacity">
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                icon="%"
                label="Opacity"
                min={1}
                max={100}
                disabled={!alias.name}
                changed={id in vars}
                value={alias.opacity}
                onChange={(n, step) =>
                  onChange(
                    { [id]: aliasTo({ ...alias, opacity: Math.round(n) }) },
                    step
                  )
                }
              />
            </div>
          </Field>
        </Section>
      )}
    </div>
  )
}

/** 가운데에서 고른 색이나 글자 스타일을 고치거나 새로 만든다. 쓰는 화면이 모두 함께 바뀐다 */
export function TokenPanel({
  tokens,
  open,
  creating,
  onOpen,
  onClose,
  onOpenScreen,
  onChange,
}: {
  tokens: DesignTokens
  /** 열어 둔 토큰의 CSS 변수 이름 */
  open: string | null
  creating: TokenKind | null
  onOpen: (id: string) => void
  onClose: () => void
  onOpenScreen: (path: string) => void
  onChange: OnChange
}) {
  if (open)
    return (
      <Detail
        key={open}
        id={open}
        tokens={tokens}
        onClose={onClose}
        onOpenScreen={onOpenScreen}
        onChange={onChange}
      />
    )
  return (
    creating && (
      <Create
        key={creating}
        kind={creating}
        tokens={tokens}
        onChange={onChange}
        onCreated={onOpen}
        onClose={onClose}
      />
    )
  )
}
