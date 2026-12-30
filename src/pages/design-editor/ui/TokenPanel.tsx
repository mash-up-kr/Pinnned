import * as React from "react"
import { ChevronLeft, Plus } from "lucide-react"

import { parseHex } from "../model/color"
import { nextStep } from "../model/history"
import { WEIGHTS } from "../model/styles"
import {
  aliasOf,
  aliasTo,
  idOf,
  isSemantic,
  nameProblem,
  newVars,
  textNote,
  valueText,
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

function Create({
  kind,
  title,
  button,
  tokens,
  children,
  onChange,
  onOpen,
}: {
  kind: TokenKind
  title: string
  button: string
  tokens: DesignTokens
  children: React.ReactNode
  onChange: OnChange
  onOpen: (id: string) => void
}) {
  const [name, setName] = React.useState<string | null>(null)
  const hintId = React.useId()
  const problem = nameProblem(kind, name ?? "", tokens)
  return (
    <Section
      title={title}
      action={
        <IconButton
          label={`${button} (${title})`}
          title={button}
          aria-expanded={name !== null}
          onClick={() => setName(name === null ? "" : null)}
        >
          <Plus className="size-3.5" />
        </IconButton>
      }
    >
      {name !== null && (
        <form
          className="flex flex-col gap-1.5 pb-1"
          onSubmit={(e) => {
            e.preventDefault()
            if (problem) return
            onChange(newVars(kind, name, tokens))
            onOpen(`${kind === "text" ? "text" : "color"}-${name}`)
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
              {button}
            </button>
          </div>
          <p id={hintId} className="min-h-4 text-fg-neutral-solid">
            {problem}
          </p>
        </form>
      )}
      {children}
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
  onBack,
  onOpenScreen,
  onChange,
}: {
  id: string
  tokens: DesignTokens
  onBack: () => void
  onOpenScreen: (path: string) => void
  onChange: OnChange
}) {
  const { all, vars, colors } = tokens
  const screens = useScreens("token", id)
  const name = id.replace(/^(?:color|text)-/, "")
  const isText = id.startsWith("text-")
  const alias = aliasOf(all[id]) ?? { name: "", opacity: 100 }
  const weight = `${id}--font-weight`

  return (
    <div>
      <div className="flex items-center gap-1 px-2 py-3">
        <IconButton label="Back" autoFocus onClick={onBack}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <h2 className="min-w-0 truncate font-semibold" title={name}>
          {name}
        </h2>
      </div>
      <div className="px-4 pb-3">
        {screens?.length === 0 && (
          <Hint>
            아직 쓰는 화면이 없어요. Pages에서 레이어를 골라 {name}을(를) 고르면
            화면에 나와요.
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

/** 색과 글자 스타일 자체를 고치고 새로 만든다. 쓰는 화면이 모두 함께 바뀐다 */
export function TokenPanel({
  kind,
  tokens,
  open,
  onOpen,
  onOpenScreen,
  onChange,
}: {
  /** 목록으로 보여줄 것. 없으면 열어 둔 토큰만 */
  kind?: string
  tokens: DesignTokens
  /** 열어 둔 토큰의 CSS 변수 이름 */
  open: string | null
  onOpen: (id: string | null) => void
  onOpenScreen: (path: string) => void
  onChange: OnChange
}) {
  // 새로 만든 것을 실행 취소하면 없는 토큰이 된다
  if (open && open in tokens.all)
    return (
      <Detail
        key={open}
        id={open}
        tokens={tokens}
        onBack={() => onOpen(null)}
        onOpenScreen={onOpenScreen}
        onChange={onChange}
      />
    )
  const changed = new Set(Object.keys(tokens.vars).map(idOf))
  const colorSection = (
    of: TokenKind,
    title: string,
    has: (name: string) => boolean
  ) => (
    <Create
      kind={of}
      title={title}
      button="Create variable"
      tokens={tokens}
      onChange={onChange}
      onOpen={onOpen}
    >
      <TokenList
        tokens={tokens.colors.filter((c) => has(c.name))}
        noteOf={({ name }) => valueText(tokens.all[`color-${name}`])}
        isChanged={({ name }) => changed.has(`color-${name}`)}
        onPick={({ name }) => onOpen(`color-${name}`)}
      />
    </Create>
  )
  if (kind === "color")
    return (
      <>
        {colorSection("semantic", "Semantic color", isSemantic)}
        {colorSection("palette", "Color palette", isPalette)}
      </>
    )
  return (
    kind === "typography" && (
      <Create
        kind="text"
        title="Text styles"
        button="Create style"
        tokens={tokens}
        onChange={onChange}
        onOpen={onOpen}
      >
        <TokenList
          tokens={tokens.texts}
          noteOf={textNote}
          isChanged={({ name }) => changed.has(`text-${name}`)}
          onPick={({ name }) => onOpen(`text-${name}`)}
        />
      </Create>
    )
  )
}
