import * as React from "react"
import { ChevronDown } from "lucide-react"

import { LENGTHS } from "../model/edits"
import { NumberField } from "./NumberField"
import type { LengthProp, Prop, Values } from "../model/edits"
import { cn } from "@/shared/lib/utils"

/** Safari는 선택 칸을 제 모양으로 그려, 화살표까지 직접 그린다 */
export const SELECT_STYLE: React.CSSProperties = {
  appearance: "none",
  backgroundImage: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" stroke="#4e5568" stroke-width="1.5"><path d="m3 4.5 3 3 3-3"/></svg>')}")`,
  backgroundRepeat: "no-repeat",
  backgroundPosition: "right 4px center",
  paddingRight: 20,
}

export const LOCKED = "상황에 따라 달라지는 값이라 FE에게 요청해 주세요"

/** 패널의 칸들이 함께 보는 값과 바꾸는 법 */
export interface Panel {
  original: Values
  now: Values
  /** 고친 값만 */
  values: Values
  /** 고칠 수 없으면 그 까닭 */
  locked: (prop: Prop) => string | undefined
  /** 컴포넌트의 한 종류나 지금 상태에서만 바뀌는 값이면 그렇다는 안내 */
  only: (...props: Array<Prop>) => React.ReactNode
  /** step: 숫자 칸을 한 번 잡고 바꾼 동안 같은 번호 */
  set: (next: Values, step?: number) => void
}

export function Section({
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

export function Field({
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

export const Hint = ({ children }: { children: React.ReactNode }) => (
  <p className="text-fg-neutral-solid">{children}</p>
)

export function ReadOnly({
  icon,
  value,
  title,
  changed,
}: {
  icon?: string
  value: string
  title?: string
  changed?: boolean
}) {
  return (
    <span
      title={title}
      className="flex h-6 w-full min-w-0 items-center gap-2 rounded-[5px] border border-stroke-neutral-weak px-2 text-fg-neutral-solid"
    >
      {icon && <span>{icon}</span>}
      <span
        className={cn("truncate", changed && "font-semibold text-[#0d99ff]")}
      >
        {value}
      </span>
    </span>
  )
}

/** 켜고 끄거나 누르는 작은 아이콘 단추 */
export function IconButton({
  label,
  title = label,
  pressed,
  ...props
}: {
  label: string
  pressed?: boolean
} & Omit<React.ComponentProps<"button">, "type" | "className">) {
  return (
    <button
      {...props}
      type="button"
      aria-label={label}
      title={title}
      aria-pressed={pressed}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-[5px]",
        pressed ? "bg-[#e5f4ff] text-[#0d99ff]" : "hover:bg-bg-neutral-solid"
      )}
    />
  )
}

export function LengthField({
  panel: { now, values, locked, set },
  prop,
  icon,
  name = LENGTHS[prop].label,
  also,
  unit,
}: {
  panel: Panel
  prop: LengthProp
  icon: string
  name?: string
  /** 함께 바꿀 반대쪽 */
  also?: LengthProp
  unit?: number
}) {
  if (now[prop] === "Auto")
    return <ReadOnly icon={icon} value="Auto" title={LOCKED} />
  const props = also ? [prop, also] : [prop]
  const off = props.map(locked).find(Boolean)
  return (
    <NumberField
      icon={icon}
      label={name}
      min={LENGTHS[prop].min}
      unit={unit}
      disabled={Boolean(off)}
      title={off ?? name}
      changed={props.some((p) => values[p] !== undefined)}
      value={Number(now[prop])}
      onChange={(n, step) =>
        set(Object.fromEntries(props.map((p) => [p, String(n)])), step)
      }
    />
  )
}

/** 숫자 칸 옆에서 정해지는 방식(Fixed·Hug·Fill)을 고른다. 고르기 전에는 짧은 이름만 보인다 */
export function ModeSelect({
  label,
  short,
  value,
  changed,
  children,
  onChange,
}: {
  label: string
  short: string
  value: string
  changed: boolean
  children: React.ReactNode
  onChange: (value: string) => void
}) {
  return (
    <span
      className={cn(
        "relative flex h-6 shrink-0 items-center rounded-[5px] border border-transparent pl-1 text-fg-neutral-solid focus-within:border-[#0d99ff] hover:border-stroke-neutral-weak",
        changed && "font-semibold text-[#0d99ff]"
      )}
    >
      <span aria-hidden>{short}</span>
      <ChevronDown aria-hidden className="size-3" />
      <select
        aria-label={label}
        title={label}
        className="absolute inset-0 w-full cursor-pointer opacity-0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </span>
  )
}

/** 색이나 글자 스타일 가운데 하나를 고르는 목록 */
export function TokenList<T extends { name: string; value?: string }>({
  tokens,
  selected,
  onPick,
}: {
  tokens: Array<T>
  selected?: string
  onPick: (token: T) => void
}) {
  const currentRef = React.useRef<HTMLButtonElement>(null)
  // 지금 쓰는 것이 목록 아래쪽에 있어도 바로 보이게 한다
  React.useEffect(() => {
    currentRef.current?.scrollIntoView({ block: "nearest" })
  }, [])
  return (
    <ul className="max-h-56 overflow-y-auto rounded-[5px] border border-stroke-neutral-weak py-1">
      {tokens.map((token) => (
        <li key={token.name}>
          <button
            ref={selected === token.name ? currentRef : undefined}
            type="button"
            aria-pressed={selected ? selected === token.name : undefined}
            className={cn(
              "flex h-7 w-full items-center gap-2 px-2 text-left hover:bg-bg-neutral-solid",
              selected === token.name && "bg-[#e5f4ff]"
            )}
            onClick={() => onPick(token)}
          >
            {token.value && (
              <span
                className="size-4 shrink-0 rounded-full border border-stroke-neutral-weak"
                style={{ backgroundColor: token.value }}
              />
            )}
            <span className="truncate">{token.name}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
