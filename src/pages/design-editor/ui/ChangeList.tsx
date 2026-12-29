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
    <ul className="flex flex-col gap-3 px-4 pb-3">
      {items.map(({ id, label: name, title, onOpen, changes }) => (
        <li key={id}>
          <button
            type="button"
            title={title}
            className="block w-full truncate text-left font-semibold hover:underline"
            onClick={onOpen}
          >
            {name}
          </button>
          {changes.map(({ label, from, to, onReset }) => (
            <p
              key={label}
              className="flex items-center gap-2 text-fg-neutral-solid"
            >
              <span className="min-w-0 flex-1">
                {label} {from && `${from} → `}
                <b className="font-semibold text-[#0d99ff]">{to}</b>
              </span>
              <button
                type="button"
                className="shrink-0 hover:text-fg-neutral-bold"
                onClick={onReset}
              >
                Reset
              </button>
            </p>
          ))}
        </li>
      ))}
    </ul>
  )
}
