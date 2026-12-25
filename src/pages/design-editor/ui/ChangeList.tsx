import { groupChanges } from "../model/changes"
import type { Edit, Prop } from "../model/edits"

export function ChangeList({
  edits,
  onOpen,
  onReset,
}: {
  edits: Array<Edit>
  onOpen: (edit: Edit) => void
  onReset: (edit: Edit, props: Array<Prop>) => void
}) {
  return (
    <ul className="flex flex-col gap-3 px-4 pb-3">
      {edits.map((edit) => (
        <li key={edit.target.id}>
          <button
            type="button"
            title="이 레이어로 이동"
            className="block w-full truncate text-left font-semibold hover:underline"
            onClick={() => onOpen(edit)}
          >
            {edit.label}
          </button>
          {groupChanges(edit).map(({ label, props, from, to }) => (
            <p
              key={label}
              className="flex items-center gap-2 text-fg-neutral-solid"
            >
              <span className="min-w-0 flex-1">
                {label} {from} →{" "}
                <b className="font-semibold text-[#0d99ff]">{to}</b>
              </span>
              <button
                type="button"
                className="shrink-0 hover:text-fg-neutral-bold"
                onClick={() => onReset(edit, props)}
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
