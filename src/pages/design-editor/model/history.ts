export interface History<T> {
  past: Array<T>
  now: T
  future: Array<T>
  /** 바로 앞 변경의 key. 이어지는 입력·끌기를 한 번으로 묶는다 */
  last: string
}

// 한 번 잡고 바꾼 것마다 다른 번호. 실행 취소 한 번으로 함께 돌아간다
let lastStep = 0
export const nextStep = (): number => ++lastStep

export const startHistory = <T>(now: T): History<T> => ({
  past: [],
  now,
  future: [],
  last: "",
})

/** key가 같은 변경이 이어지면 실행 취소 한 번으로 함께 돌아간다. */
export function record<T>(h: History<T>, now: T, key = ""): History<T> {
  const merge = key !== "" && h.last === key
  return {
    past: merge ? h.past : [...h.past, h.now],
    now,
    future: [],
    last: key,
  }
}

export function undo<T>(h: History<T>): History<T> {
  const now = h.past.at(-1)
  if (now === undefined) return h
  return {
    past: h.past.slice(0, -1),
    now,
    future: [h.now, ...h.future],
    last: "",
  }
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h
  const [now, ...future] = h.future
  return { past: [...h.past, h.now], now, future, last: "" }
}
