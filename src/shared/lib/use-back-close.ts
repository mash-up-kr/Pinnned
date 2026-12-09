import * as React from "react"

// 화면 위에 뜬 시트·팝업·뷰어를 기기 뒤로가기로 닫는다. 안드로이드 앱은 뒤로가기를 WebView goBack으로만
// 처리하므로, 히스토리 항목 없이 뜬 오버레이는 뒤로가기에 아래 페이지만 움직이고(깜빡임) 그대로 남는다.
// 열릴 때 같은 주소의 항목을 하나 쌓고, 그 항목에서 벗어나면 닫는다. 버튼으로 닫히면 쌓은 항목을 걷어낸다.

const ENTRY_KEY = "__pinnnedOverlay"
// 새로고침 전 세션이 남긴 항목보다 항상 큰 id — 위아래 판정이 id 크기 비교라서
let lastId = Date.now()
/** 열려 있는 오버레이의 항목 id → 닫기 */
const openEntries = new Map<number, () => void>()
let listening = false

function currentEntryId(): number | undefined {
  const state: unknown = window.history.state
  if (typeof state !== "object" || state === null || !(ENTRY_KEY in state))
    return undefined
  const id = state[ENTRY_KEY]
  return typeof id === "number" ? id : undefined
}

function handlePopState() {
  const current = currentEntryId()
  // 지금 위치보다 위에 쌓였던 오버레이는 뒤로가기로 빠졌다
  for (const [id, onBack] of openEntries) {
    if (current !== undefined && id <= current) continue
    openEntries.delete(id)
    onBack()
  }
  // 이미 닫힌 오버레이의 항목에 내려앉았으면 건너뛴다 (닫으면서 다른 화면으로 갔다가 돌아온 경우 등)
  if (current !== undefined && !openEntries.has(current)) window.history.back()
}

function openEntry(onBack: () => void): number {
  if (!listening) {
    window.addEventListener("popstate", handlePopState)
    listening = true
  }
  lastId += 1
  const id = lastId
  const state: unknown = window.history.state
  // 라우터가 덧씌운 pushState를 피해 원본을 쓴다 — 라우터가 알면 같은 주소 이동으로 처리해 스크롤을 건드린다.
  // 기존 state(라우터 키·화면 진입 정보)는 그대로 두고 표시만 더한다
  History.prototype.pushState.call(
    window.history,
    { ...(typeof state === "object" ? state : {}), [ENTRY_KEY]: id },
    ""
  )
  openEntries.set(id, onBack)
  return id
}

function closeEntry(id: number) {
  // 뒤로가기로 닫혔으면 항목은 이미 빠졌다
  if (!openEntries.delete(id)) return
  // 닫으면서 바로 다른 화면·오버레이로 넘어가면(수정하기 등) 그 이동이 먼저 반영되도록 한 틱 미루고,
  // 그때도 이 항목 위에 있을 때만 걷어낸다. 아니면 나중에 뒤로가기로 내려앉을 때 handlePopState가 건너뛴다
  setTimeout(() => {
    if (currentEntryId() === id) window.history.back()
  })
}

/** open인 동안 기기 뒤로가기를 onBack(닫기)으로 받는다. */
export function useBackClose(open: boolean, onBack: () => void) {
  const onBackRef = React.useRef(onBack)
  React.useEffect(() => {
    onBackRef.current = onBack
  })

  React.useEffect(() => {
    if (!open) return
    const id = openEntry(() => onBackRef.current())
    return () => closeEntry(id)
  }, [open])
}
