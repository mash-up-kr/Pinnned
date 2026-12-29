import { Field, LengthField, ModeSelect, ReadOnly } from "./fields"
import type { Direction } from "../model/styles"
import type { Panel } from "./fields"
import { cn } from "@/shared/lib/utils"

const SIDES = ["start", "center", "end"] as const
type Side = (typeof SIDES)[number]

const NAMES = {
  x: { start: "left", center: "center", end: "right" },
  y: { start: "top", center: "center", end: "bottom" },
}

/** 피그마처럼 "Align top left", 가운데는 한 번만 적는다 */
function nameOf(x: Side | null, y: Side | null): string {
  const names = [y && NAMES.y[y], x && NAMES.x[x]].filter(Boolean)
  return `Align ${[...new Set(names)].join(" ")}`
}

/** 안에 든 것을 어디로 모을지. 양끝 배치(Gap Auto)면 놓는 방향으로는 고를 것이 없다 */
function AlignmentBox({ panel, own }: { panel: Panel; own: Direction }) {
  const { original, now, values, locked, set } = panel
  const isRow = own === "row"
  const isSpread = now.justify === "between"
  const off = locked("items") ?? locked("justify")
  const main = isSpread ? [null] : SIDES
  const [xs, ys] = isRow ? [main, SIDES] : [SIDES, main]
  // 따로 정하지 않은 정렬은 안에 든 것을 늘려 채운다. 같은 쪽을 고르면 그대로 둔다
  const sideOf = (value = "") => (value === "stretch" ? "start" : value)
  const isChanged = values.items !== undefined || values.justify !== undefined

  return (
    <div
      role="group"
      aria-label="Alignment"
      title={off}
      className={cn(
        "grid h-14 rounded-[5px] bg-bg-neutral-solid p-1",
        off && "opacity-40"
      )}
      style={{ gridTemplateColumns: `repeat(${xs.length}, 1fr)` }}
    >
      {ys.flatMap((y) =>
        xs.map((x) => {
          const [items, justify] = isRow ? [y, x] : [x, y]
          const isOn =
            sideOf(now.items) === items &&
            (justify === null || sideOf(now.justify) === justify)
          const name = nameOf(x, y)
          return (
            <button
              key={name}
              type="button"
              aria-label={name}
              title={off ?? name}
              aria-pressed={isOn}
              disabled={Boolean(off)}
              className={cn(
                "flex items-center justify-center rounded-[3px] text-fg-neutral-solid",
                !off && "hover:bg-bg-neutral-weak",
                isOn && (isChanged ? "text-[#0d99ff]" : "text-fg-neutral-bold")
              )}
              onClick={() =>
                set({
                  items:
                    items === sideOf(original.items)
                      ? original.items
                      : (items ?? undefined),
                  ...(justify && { justify }),
                })
              }
            >
              <span
                aria-hidden
                className={cn(
                  "rounded-full bg-current",
                  isOn ? "h-2.5 w-2 rounded-[2px]" : "size-0.5"
                )}
              />
            </button>
          )
        })
      )}
    </div>
  )
}

/** 정렬과 간격. 격자(grid)는 간격만 고칠 수 있다 */
export function AlignmentFields({
  panel,
  own,
}: {
  panel: Panel
  own: Direction
}) {
  const { original, now, values, locked, set } = panel
  const isSpread = now.justify === "between"
  const isChanged = values.justify !== undefined && isSpread
  const gap = isSpread ? (
    <ReadOnly
      icon="]·["
      value="Auto"
      title="양끝에 붙이고 남는 자리를 나눠요"
      changed={isChanged}
    />
  ) : (
    <LengthField panel={panel} prop="gap" icon="]·[" />
  )
  return (
    <>
      <div className="grid grid-cols-2 gap-2 pr-8">
        {own && (
          <Field label="Alignment">
            <AlignmentBox panel={panel} own={own} />
          </Field>
        )}
        <Field label="Gap">
          <div className="flex">
            {gap}
            {own && !locked("justify") && (
              <ModeSelect
                label="Gap mode"
                short={isSpread ? "" : "Fixed"}
                value={isSpread ? "auto" : "fixed"}
                changed={isChanged}
                onChange={(mode) =>
                  set({
                    justify:
                      mode === "auto"
                        ? "between"
                        : original.justify === "between"
                          ? "start"
                          : original.justify,
                  })
                }
              >
                <option value="fixed">Fixed gap</option>
                <option value="auto">Auto (양끝 배치)</option>
              </ModeSelect>
            )}
          </div>
        </Field>
      </div>
      {panel.only(...(own ? (["items", "justify"] as const) : []), "gap")}
    </>
  )
}
