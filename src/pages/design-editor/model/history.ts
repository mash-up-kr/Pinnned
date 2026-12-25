import type { Edit } from "./edits"

export interface History {
  past: Array<Array<Edit>>
  now: Array<Edit>
  future: Array<Array<Edit>>
  /** 바로 앞 변경. 이어지는 입력·끌기를 한 번으로 묶는다 */
  last: { key: string; at: number } | null
}

const MERGE_MS = 800

export const startHistory = (now: Array<Edit>): History => ({
  past: [],
  now,
  future: [],
  last: null,
})

/** key가 같은 변경이 바로 이어지면 실행 취소 한 번으로 함께 돌아간다. */
export function record(
  h: History,
  now: Array<Edit>,
  at: number,
  key = ""
): History {
  const merge = key !== "" && h.last?.key === key && at - h.last.at < MERGE_MS
  return {
    past: merge ? h.past : [...h.past, h.now],
    now,
    future: [],
    last: { key, at },
  }
}

export function undo(h: History): History {
  const now = h.past.at(-1)
  if (!now) return h
  return {
    past: h.past.slice(0, -1),
    now,
    future: [h.now, ...h.future],
    last: null,
  }
}

export function redo(h: History): History {
  if (h.future.length === 0) return h
  const [now, ...future] = h.future
  return { past: [...h.past, h.now], now, future, last: null }
}
