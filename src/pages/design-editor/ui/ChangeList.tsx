import { ArrowRight, Undo2 } from "lucide-react"

import { cn } from "@/shared/lib/utils"

export interface ChangeItem {
  id: string
  label: string
  /** 이름을 눌렀을 때 하는 일 */
  title: string
  onOpen: () => void
  changes: Array<{
    label: string
    /** 새로 만든 것은 빈 값 */
    from: string
    to: string
    onReset: () => void
  }>
}

export function ChangeList({ items }: { items: Array<ChangeItem> }) {
  return (
    <ul className="divide-y divide-stroke-neutral-weak border-t border-stroke-neutral-weak">
      {items.map(({ id, label: name, title, onOpen, changes }) => (
        <li key={id} className="flex flex-col gap-2 py-3 pr-2 pl-4">
          <button
            type="button"
            title={`${name} — ${title}`}
            className="truncate pr-2 text-left text-[12px] font-semibold hover:underline"
            onClick={onOpen}
          >
            {name}
          </button>
          {changes.map(({ label, from, to, onReset }) => (
            <div key={label} className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <p className="truncate text-fg-neutral-solid">{label}</p>
                <p
                  title={from ? `${from} → ${to}` : to}
                  className="flex items-center gap-1 text-[12px]"
                >
                  {from && (
                    <>
                      <span className="min-w-0 truncate text-fg-neutral-solid">
                        {from}
                      </span>
                      <ArrowRight
                        aria-label="→"
                        className="size-3 shrink-0 text-fg-neutral-subtle"
                      />
                    </>
                  )}
                  {/* 자리가 모자라면 이전 값부터 줄인다 */}
                  <b
                    className={cn(
                      "truncate font-semibold text-[#0d99ff]",
                      from && "max-w-[70%] shrink-0"
                    )}
                  >
                    {to}
                  </b>
                </p>
              </div>
              <button
                type="button"
                aria-label={`Reset ${label}`}
                title="이 값만 되돌리기"
                className="flex size-7 shrink-0 items-center justify-center rounded-[5px] text-fg-neutral-solid hover:bg-bg-neutral-solid hover:text-fg-neutral-bold"
                onClick={onReset}
              >
                <Undo2 className="size-3.5" />
              </button>
            </div>
          ))}
        </li>
      ))}
    </ul>
  )
}
