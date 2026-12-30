import { FRAME } from "../model/frame"
import { seedSession } from "../model/sample"
import { takeSnapshot } from "./Comparison"
import type { Snapshot } from "./Comparison"

/** 이만큼 조용하면 다 그린 것으로 친다 */
const QUIET = 800
/** 지도처럼 계속 바뀌는 화면은 여기까지만 기다린다 */
const LONGEST = 7000
/** 한꺼번에 여는 수 */
const WORKERS = 3

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

async function capture(path: string): Promise<Snapshot | null> {
  const frame = document.createElement("iframe")
  frame.tabIndex = -1
  frame.setAttribute("aria-hidden", "true")
  // 창 밖에 두면 보일 때 불러오는 사진이 안 뜬다
  frame.style.cssText = `position:fixed;left:0;top:0;opacity:0;pointer-events:none;z-index:-1;width:${FRAME.width}px;height:${FRAME.height}px`
  const loaded = new Promise((done) => (frame.onload = done))
  frame.src = path
  document.body.append(frame)
  try {
    await Promise.race([loaded, wait(LONGEST)])
    const doc = frame.contentDocument
    if (!doc?.body) return null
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

/** 화면들을 보이지 않게 열어 하나씩 떠 온다 */
export async function captureScreens(
  paths: Array<string>,
  onShot: (path: string, shot: Snapshot | null) => void,
  isStopped: () => boolean
) {
  const left = paths.filter((path) => path !== "/")
  const work = async () => {
    for (let path = left.shift(); path; path = left.shift()) {
      if (isStopped()) return
      onShot(path, await capture(path))
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, work))
  if (!paths.includes("/") || isStopped()) return
  // 랜딩만 로그아웃해야 열려 따로 연다
  const session = localStorage.getItem("photato-session-mock")
  seedSession("/")
  try {
    onShot("/", await capture("/"))
  } finally {
    if (session) localStorage.setItem("photato-session-mock", session)
  }
}
