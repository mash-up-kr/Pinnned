import * as React from "react"
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react"

import { WEIGHTS, WRAPS } from "../model/styles"
import { textNote } from "../model/tokens"
import { NumberField } from "./NumberField"
import {
  Field,
  Hint,
  IconButton,
  LengthField,
  ReadOnly,
  SELECT_STYLE,
  Section,
} from "./fields"
import type { TextToken } from "../model/tokens"
import type { Prop } from "../model/edits"
import type { Panel } from "./fields"
import { cn } from "@/shared/lib/utils"

const ALIGNS = [
  ["left", "Align left", AlignLeft],
  ["center", "Align center", AlignCenter],
  ["right", "Align right", AlignRight],
] as const

function Select({
  label,
  panel: { now, values, locked, set },
  prop,
  children,
}: {
  label: string
  panel: Panel
  prop: Prop
  children: React.ReactNode
}) {
  const off = locked(prop)
  return (
    <select
      style={SELECT_STYLE}
      aria-label={label}
      title={off ?? label}
      disabled={Boolean(off)}
      className={cn(
        "h-6 w-full min-w-0 rounded-[5px] bg-bg-neutral-solid px-1.5 disabled:opacity-40",
        values[prop] !== undefined && "font-semibold text-[#0d99ff]"
      )}
      value={now[prop]}
      onChange={(e) => set({ [prop]: e.target.value })}
    >
      {children}
    </select>
  )
}

/** 글자 모양. 크기는 Text style에서만 고르고, 나머지는 하나씩 덧쓸 수 있다 */
export function TypeSection({
  panel,
  texts,
  size,
  isInput,
  isFlex,
}: {
  panel: Panel
  texts: Array<TextToken>
  /** 고치기 전 글자 크기 */
  size: number
  /** 입력창에는 줄바꿈과 말줄임이 없다 */
  isInput: boolean
  /** 안을 나란히 놓는 상자의 글자는 Alignment로 정렬한다 */
  isFlex: boolean
}) {
  const { original, now, values, locked, set } = panel
  const style = texts.find((t) => t.name === now.text)
  const lines = Number(now.clamp) || 0
  return (
    <Section title="Typography">
      {locked("text") ? (
        <Hint>{locked("text")}</Hint>
      ) : (
        <Select label="Text style" panel={panel} prop="text">
          {!texts.some((t) => t.name === original.text) && (
            <option value={original.text}>스타일 없음 · {original.text}</option>
          )}
          {texts.map((t) => (
            <option key={t.name} value={t.name}>
              {`${t.name} · ${textNote(t)}`}
            </option>
          ))}
        </Select>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Weight">
          <Select label="Weight" panel={panel} prop="weight">
            {[...new Set([...Object.keys(WEIGHTS), now.weight ?? ""])].map(
              (weight) => (
                <option key={weight} value={weight}>
                  {WEIGHTS[weight] ?? weight}
                </option>
              )
            )}
          </Select>
        </Field>
        <Field label="Size">
          <ReadOnly
            value={String(
              values.text !== undefined && style ? parseFloat(style.size) : size
            )}
            title="Text style에서 골라 주세요"
          />
        </Field>
        <Field label="Line height">
          <LengthField panel={panel} prop="leading" icon="↕" />
        </Field>
        <Field label="Letter spacing">
          <LengthField panel={panel} prop="tracking" icon="|A|" unit={0.1} />
        </Field>
        {!isFlex && !locked("align") && (
          <Field label="Alignment">
            <div className="flex gap-1">
              {ALIGNS.map(([value, label, Icon]) => (
                <IconButton
                  key={value}
                  label={label}
                  pressed={now.align === value}
                  onClick={() => set({ align: value })}
                >
                  <Icon className="size-3.5" />
                </IconButton>
              ))}
            </div>
          </Field>
        )}
        {!isInput && (
          <Field label="Wrap style">
            {lines === 1 ? (
              <ReadOnly
                value={WRAPS.nowrap}
                title="Max lines가 1이면 줄을 나누지 않아요"
              />
            ) : (
              <Select label="Wrap style" panel={panel} prop="wrap">
                {Object.entries(WRAPS)
                  .filter(([value]) => value !== "nowrap" || lines === 0)
                  .map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
        )}
      </div>
      {!isInput && !isFlex && !locked("clamp") && (
        <div className="flex h-6 items-center gap-2">
          <label className="flex flex-1 items-center gap-1.5">
            <input
              type="checkbox"
              checked={lines > 0}
              onChange={(e) =>
                set({
                  clamp: !e.target.checked
                    ? "none"
                    : original.clamp === "none"
                      ? "1"
                      : original.clamp,
                })
              }
            />
            <span
              className={cn(
                values.clamp !== undefined && "font-semibold text-[#0d99ff]"
              )}
            >
              Truncate text
            </span>
          </label>
          {lines > 0 && (
            <div className="flex w-28 items-center gap-2">
              <span className="shrink-0 text-fg-neutral-solid">Max lines</span>
              <NumberField
                icon="≡"
                label="Max lines"
                min={1}
                max={20}
                changed={values.clamp !== undefined}
                value={lines}
                onChange={(n, step) =>
                  set({ clamp: String(Math.round(n)) }, step)
                }
              />
            </div>
          )}
        </div>
      )}
      {panel.only(
        "text",
        "weight",
        "leading",
        "tracking",
        "align",
        "wrap",
        "clamp"
      )}
    </Section>
  )
}
