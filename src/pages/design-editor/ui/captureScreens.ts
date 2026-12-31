import { FRAME } from "../model/frame"
import { seedSession, skipMapTips } from "../model/sample"
import { shownIn } from "../model/stories"
import { takeSnapshot } from "./Comparison"
import type { Snapshot } from "./Comparison"

/** 이만큼 조용하면 다 그린 것으로 친다 */
const QUIET = 800
/** 디자인 시스템 화면은 코드를 다 받은 뒤에야 그려져, 그때까지 기다린다 */
const SLOWEST = 20000
/** 지도처럼 계속 바뀌는 화면은 여기까지만 기다린다 */
const LONGEST = 7000
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** 화면에 따로 줄 저장소. 뒤에서 연 화면이 앱의 로그인이나 데이터를 바꾸지 못한다 */
function copyStorage(): Storage {
  const items = new Map<string, string>(Object.entries(localStorage))
  return {
    get length() {
      return items.size
    },
    key: (i) => [...items.keys()][i] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  }
}

async function capture(path: string): Promise<Snapshot | null> {
  const frame = document.createElement("iframe")
  frame.tabIndex = -1
  frame.setAttribute("aria-hidden", "true")
  // 창 밖에 두면 보일 때 불러오는 사진이 안 뜬다
  frame.style.cssText = `position:fixed;left:0;top:0;opacity:0;pointer-events:none;z-index:-1;width:${FRAME.width}px;height:${FRAME.height}px`
  const loaded = new Promise((done) => (frame.onload = done))
  frame.src = path
  document.body.append(frame)
  const storage = copyStorage()
  seedSession(path, storage)
  skipMapTips(storage)
  // 같은 출처면 빈 창의 window가 그대로 이어져, 화면의 코드가 돌기 전에 바꿔 둘 수 있다
  const win = frame.contentWindow as (Window & typeof globalThis) | null
  if (win) {
    Object.defineProperty(win, "localStorage", { value: storage })
    // 화면이 스스로 입력 칸을 잡아도, 편집기에서 쓰던 칸을 빼앗지 않는다
    win.HTMLElement.prototype.focus = () => undefined
  }
  try {
    await Promise.race([loaded, wait(LONGEST)])
    // window가 이어지지 않는 브라우저에서는 로그인한 채라 랜딩이 열리지 않는다
    if (path === "/" && frame.contentWindow?.localStorage !== storage)
      return null
    const doc = frame.contentDocument
    if (!doc?.body) return null
    if (shownIn(path)) {
      const isEmpty = () => !doc.querySelector("main > *")
      const until = performance.now() + SLOWEST
      while (isEmpty() && performance.now() < until) await wait(100)
      if (isEmpty()) return null
    }
    let last = performance.now()
    const start = last
    const observer = new MutationObserver(() => (last = performance.now()))
    observer.observe(doc, { childList: true, subtree: true, attributes: true })
    const isPlaying = () =>
      [...doc.querySelectorAll("video")].some((v) => !v.paused && !v.ended)
    while (
      (performance.now() - last < QUIET || isPlaying()) &&
      performance.now() - start < LONGEST
    )
      await wait(100)
    observer.disconnect()
    return takeSnapshot(doc)
  } catch {
    return null
  } finally {
    frame.remove()
  }
}

/** 여는 중인 화면. 미리 여는 동안 미리보기를 열어도 두 번 열지 않는다 */
const opening = new Map<string, Promise<Snapshot | null>>()

function captureOnce(path: string) {
  const shot =
    opening.get(path) ?? capture(path).finally(() => opening.delete(path))
  opening.set(path, shot)
  return shot
}

/** 화면들을 보이지 않게 열어 한꺼번에 workers개씩 떠 온다 */
export async function captureScreens(
  paths: Array<string>,
  onShot: (path: string, shot: Snapshot | null) => void,
  isStopped: () => boolean,
  workers: number
) {
  const left = [...paths]
  const work = async () => {
    for (let path = left.shift(); path; path = left.shift()) {
      if (isStopped()) return
      onShot(path, await captureOnce(path))
    }
  }
  await Promise.all(Array.from({ length: workers }, work))
}
