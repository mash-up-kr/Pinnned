import * as React from "react"

import { fetchScreens } from "../model/pr"
import type { AppScreen } from "../model/pr"

/** 파일이나 토큰 하나를 쓰는 화면들. 아직 모르면 null */
export function useScreens(
  by: "path" | "token",
  id: string
): Array<AppScreen> | null {
  const [screens, setScreens] = React.useState<Array<AppScreen> | null>(null)
  React.useEffect(() => {
    let stale = false
    fetchScreens(by, id)
      .then((found) => !stale && setScreens(found))
      // 목록을 못 받아도 고치는 데는 지장이 없다. 올리기 단계에서 다시 확인한다
      .catch(() => undefined)
    return () => {
      stale = true
    }
  }, [by, id])
  return screens
}
