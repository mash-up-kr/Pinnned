import * as React from "react"

import { fetchScreens } from "../model/pr"
import { captureScreens } from "./captureScreens"
import type { AppScreen } from "../model/pr"
import type { Snapshot } from "./Comparison"

/** 고치는 손이 이만큼 멈추면 미리 연다 */
const IDLE = 1000

/** 변경을 쓰는 화면과 디자인 시스템 화면(system)을 떠 둔다. 고치는 동안 뒤에서 미리 열어, 미리보기를 열면 바로 보인다 */
export function useScreenShots(
  wanted: Array<[by: "token" | "path", key: string, system: string | null]>,
  isOpen: boolean
) {
  /** 변경 → 쓰는 화면들 */
  const [usage, setUsage] = React.useState<
    Partial<Record<string, Array<AppScreen>>>
  >({})
  /** 주소 → 떠 둔 화면. 못 열었으면 null. 고친 값은 CSS로 입혀 값이 바뀌어도 다시 열지 않는다 */
  const [shots, setShots] = React.useState<
    ReadonlyMap<string, Snapshot | null>
  >(new Map())
  const taken = React.useRef(new Set<string>())
  const keys = JSON.stringify(wanted)

  React.useEffect(() => {
    const stopped = new AbortController()
    const run = async () => {
      const all = JSON.parse(keys) as typeof wanted
      const found = await Promise.all(
        all.map(async ([by, key]) => [
          key,
          await fetchScreens(by, key).catch((): Array<AppScreen> => []),
        ])
      )
      if (stopped.signal.aborted) return
      const next = Object.fromEntries(found) as Record<string, Array<AppScreen>>
      setUsage(next)
      const paths = [
        ...all.map(([, , system]) => system),
        ...Object.values(next).flatMap((screens) => screens.map((x) => x.open)),
      ].flatMap((path) => (path && !taken.current.has(path) ? [path] : []))
      await captureScreens(
        [...new Set(paths)],
        (path, shot) => {
          // 못 연 화면은 다음에 다시 연다
          if (shot) taken.current.add(path)
          setShots((prev) => new Map(prev).set(path, shot))
        },
        () => stopped.signal.aborted,
        // 뒤에서 둘씩 열면 고치는 화면이 자주 끊긴다
        isOpen ? 3 : 1
      )
    }
    const timer = window.setTimeout(() => void run(), isOpen ? 0 : IDLE)
    return () => {
      window.clearTimeout(timer)
      stopped.abort()
    }
  }, [keys, isOpen])

  return { usage, shots }
}
