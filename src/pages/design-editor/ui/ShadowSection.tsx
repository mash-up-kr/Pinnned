import * as React from "react"
import { Minus, Plus } from "lucide-react"

import { joinShadow, parseShadow } from "../model/styles"
import { NumberField } from "./NumberField"
import { Field, Hint, IconButton, Section, TokenList } from "./fields"
import type { Shadow } from "../model/styles"
import type { ColorToken } from "../model/tokens"
import type { Panel } from "./fields"

/** 앱에서 가장 많이 쓰는 그림자 */
const USUAL = "0 0 20 0 #8e96a9 12"

const SIZES = [
  ["x", "X", -100],
  ["y", "Y", -100],
  ["blur", "Blur", 0],
  ["spread", "Spread", -100],
] as const

export function ShadowSection({
  panel: { original, now, values, locked, only, set },
  colors,
}: {
  panel: Panel
  colors: Array<ColorToken>
}) {
  const [open, setOpen] = React.useState(false)
  const value = now.shadow ?? ""
  if (locked("shadow"))
    return (
      <Section title="Effects">
        <Hint>{locked("shadow")}</Hint>
      </Section>
    )
  if (value === "none")
    return (
      <Section
        title="Effects"
        action={
          <IconButton
            label="Add drop shadow"
            onClick={() => set({ shadow: USUAL })}
          >
            <Plus className="size-3.5" />
          </IconButton>
        }
      />
    )

  const shadow = parseShadow(value)
  const old =
    !original.shadow || original.shadow === "none"
      ? null
      : parseShadow(original.shadow)
  const change = (next: Partial<Shadow>, step?: number) =>
    set({ shadow: joinShadow({ ...shadow, ...next }) }, step)
  // 그림자 색은 한 가지로 칠한 것만 쓸 수 있다
  const solid = colors.filter((c) => /^#[\da-f]{6}$/i.test(c.value))
  const token = solid.find((c) => c.value.toLowerCase() === shadow.hex)
  const isChanged = (key: keyof Shadow) =>
    values.shadow !== undefined && old?.[key] !== shadow[key]

  return (
    <Section
      title="Effects"
      hint="Drop shadow"
      action={
        <IconButton
          label="Remove drop shadow"
          onClick={() => set({ shadow: "none" })}
        >
          <Minus className="size-3.5" />
        </IconButton>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {SIZES.map(([key, name, min]) => (
          <Field key={key} label={name}>
            <NumberField
              icon="↔"
              label={`Shadow ${name.toLowerCase()}`}
              min={min}
              max={100}
              changed={isChanged(key)}
              value={shadow[key]}
              onChange={(n, step) => change({ [key]: n }, step)}
            />
          </Field>
        ))}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Shadow color ${token?.name ?? shadow.hex}`}
          className="flex h-6 min-w-0 flex-1 items-center gap-2 rounded-[5px] border border-transparent bg-bg-neutral-solid px-1 text-left hover:border-stroke-neutral-weak"
          onClick={() => setOpen(!open)}
        >
          <span
            className="size-4 shrink-0 rounded-[3px] border border-stroke-neutral-weak"
            style={{ backgroundColor: shadow.hex }}
          />
          <span
            className={
              isChanged("hex") ? "truncate text-[#0d99ff]" : "truncate"
            }
          >
            {token?.name ?? shadow.hex.toUpperCase()}
          </span>
        </button>
        <div className="flex w-16">
          <NumberField
            icon="%"
            label="Shadow opacity"
            min={0}
            max={100}
            changed={isChanged("alpha")}
            value={shadow.alpha}
            onChange={(alpha, step) => change({ alpha }, step)}
          />
        </div>
      </div>
      {open && (
        <TokenList
          tokens={solid}
          selected={token?.name}
          onPick={(c) => change({ hex: c.value.toLowerCase() })}
        />
      )}
      {only("shadow")}
    </Section>
  )
}
