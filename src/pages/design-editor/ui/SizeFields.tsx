import * as React from "react"
import { Link2 } from "lucide-react"

import { canFill } from "../model/styles"
import { NumberField } from "./NumberField"
import {
  Field,
  Hint,
  IconButton,
  LengthField,
  ModeSelect,
  ReadOnly,
} from "./fields"
import type { Axis } from "../model/styles"
import type { Panel } from "./fields"

const AXES = {
  w: { name: "Width", min: "minw", max: "maxw" },
  h: { name: "Height", min: "minh", max: "maxh" },
} as const

const MODES: Record<string, string> = { hug: "Hug", fill: "Fill" }

const isPx = (value = "") => Number(value) > 0

/** 미리보기로 크기가 달라져도 W·H가 따라가게 한다 */
function useSize(el: Element) {
  const [size, setSize] = React.useState({ w: 0, h: 0 })
  React.useEffect(() => {
    // 눌린 버튼처럼 화면에서만 줄여 그린 것은 원래 크기로 잰다
    const observer = new ResizeObserver(([{ borderBoxSize }]) => {
      const [{ inlineSize, blockSize }] = borderBoxSize
      setSize({ w: Math.round(inlineSize), h: Math.round(blockSize) })
    })
    observer.observe(el, { box: "border-box" })
    return () => observer.disconnect()
  }, [el])
  return size
}

/** 피그마의 W·H. 숫자를 적으면 Fixed가 되고, 옆 목록에서 Hug·Fill과 최소·최대를 고른다 */
export function SizeFields({
  panel,
  element,
}: {
  panel: Panel
  element: Element
}) {
  const { original, now, values, locked, set } = panel
  const shown = useSize(element)
  const [linked, setLinked] = React.useState(
    isPx(original.w) && original.w === original.h
  )
  const canLink = isPx(now.w) && now.w === now.h && !locked("w") && !locked("h")
  const isImage = /^(?:img|svg|video|canvas)$/i.test(element.tagName)

  const cell = (axis: Axis) => {
    const { name, min, max } = AXES[axis]
    const icon = axis.toUpperCase()
    const size = now[axis]
    const limits = [min, max].filter((prop) => now[prop] !== "none")
    const options = (["hug", "fill"] as const).filter(
      (mode) =>
        original[axis] === mode ||
        (mode === "hug" ? !isImage : canFill(element, axis))
    )
    return (
      <div className="flex min-w-0 flex-col gap-1">
        {locked(axis) ? (
          <ReadOnly
            icon={icon}
            value={String(shown[axis])}
            title={locked(axis)}
          />
        ) : (
          <div className="flex">
            <NumberField
              icon={icon}
              label={name}
              min={1}
              changed={values[axis] !== undefined}
              // 칸이 좁아 소수는 한 자리만 보인다
              value={isPx(size) ? Number(Number(size).toFixed(1)) : shown[axis]}
              onChange={(n, step) =>
                set(
                  linked && canLink
                    ? { w: String(n), h: String(n) }
                    : { [axis]: String(n) },
                  step
                )
              }
            />
            <ModeSelect
              label={`${name} sizing`}
              short={MODES[size ?? ""] ?? "Fixed"}
              value={isPx(size) ? "fixed" : (size ?? "")}
              changed={values[axis] !== undefined}
              onChange={(mode) => {
                const start = String(shown[axis])
                if (mode === "none") set({ [min]: "none", [max]: "none" })
                else if (mode === min || mode === max) set({ [mode]: start })
                else set({ [axis]: mode === "fixed" ? start : mode })
              }}
            >
              <option value="fixed">Fixed {name.toLowerCase()}</option>
              {options.map((mode) => (
                <option key={mode} value={mode}>
                  {mode === "hug" ? "Hug contents" : "Fill container"}
                </option>
              ))}
              <hr />
              {[min, max]
                .filter((prop) => now[prop] === "none" && !locked(prop))
                .map((prop) => (
                  <option key={prop} value={prop}>
                    Add {prop === min ? "min" : "max"} {name.toLowerCase()}
                  </option>
                ))}
              {limits.length > 0 && !limits.some(locked) && (
                <option value="none">Remove min and max</option>
              )}
            </ModeSelect>
          </div>
        )}
        {limits.map((prop) => (
          <LengthField
            key={prop}
            panel={panel}
            prop={prop}
            icon={prop === min ? "Min" : "Max"}
          />
        ))}
      </div>
    )
  }

  const off = (["w", "h"] as const).filter(
    (axis) =>
      isPx(now[axis]) &&
      shown[axis] > 0 &&
      Math.abs(Number(now[axis]) - shown[axis]) > 1
  )
  return (
    <Field label="Dimensions">
      <div className="flex items-start gap-2">
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
          {cell("w")}
          {cell("h")}
        </div>
        {canLink ? (
          <IconButton
            label="Constrain proportions"
            pressed={linked}
            onClick={() => setLinked(!linked)}
          >
            <Link2 className="size-3.5" />
          </IconButton>
        ) : (
          <span className="size-6 shrink-0" />
        )}
      </div>
      {panel.only(
        ...(["w", "h"] as const),
        ...(["minw", "maxw", "minh", "maxh"] as const).filter(
          (prop) => now[prop] !== "none"
        )
      )}
      {off.map((axis) => (
        <Hint key={axis}>
          화면에서는 {axis.toUpperCase()} {shown[axis]}이에요. 자리가 모자라거나
          Min·Max에 걸렸어요.
        </Hint>
      ))}
      {now.minh !== "none" && !locked("minh") && (
        <Hint>
          Padding을 줄여도 Min height보다 작아지지 않아요. 누르는 곳은 44 이상을
          권해요.
        </Hint>
      )}
    </Field>
  )
}
