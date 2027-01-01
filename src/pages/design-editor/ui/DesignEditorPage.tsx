import * as React from "react"
import { createPortal } from "react-dom"
import { ChevronDown, MousePointer2, Play, RotateCcw } from "lucide-react"

import {
  MAIN,
  OWN,
  isSame,
  kindName,
  mergeValues,
  parseTarget,
  partsOf,
  pathOf,
  previewCss,
  selectorOf,
  valuesOn,
  variantsOf,
} from "../model/edits"
import { groupChanges } from "../model/changes"
import { FRAME } from "../model/frame"
import { record, redo, startHistory, undo } from "../model/history"
import {
  VARS_KEY,
  idOf,
  mergeVars,
  parseTokens,
  tokenChanges,
  usageOf,
  withoutMissing,
} from "../model/tokens"
import { describe, findLayer, readLayers } from "../model/layers"
import {
  FOUNDATIONS,
  galleryUrl,
  isFoundation,
  screenOf,
  shownIn,
  systemUrlOf,
  titleOf,
} from "../model/stories"
import { seedSampleData, seedSession } from "../model/sample"
import { flowOf } from "../model/styles"
import { changesKey, itemsOf } from "../model/pr"
import { subjectsOf, takeSnapshot } from "./Comparison"
import { BeforeFrame } from "./BeforeFrame"
import { ChangeReview } from "./ChangeReview"
import { ChangeList } from "./ChangeList"
import { DesignSystemList } from "./DesignSystemList"
import { EditPanel } from "./EditPanel"
import { LayerList } from "./LayerList"
import { PrDialog } from "./PrDialog"
import { SELECT_STYLE } from "./fields"
import { SplitHandle } from "./SplitHandle"
import { TokenPanel } from "./TokenPanel"
import { ResetDialog } from "./ResetDialog"
import { useScreenShots } from "./useScreenShots"
import type { Snapshot } from "./Comparison"
import type { Edit, Prop, Target, Values } from "../model/edits"
import type { Layer } from "../model/layers"
import type { PrForm, UploadedPr } from "../model/pr"
import type { Changes, DesignTokens, TokenKind, Vars } from "../model/tokens"
import { cn } from "@/shared/lib/utils"

// 로그인한 사용자가 처음 만나는 화면. 여기서부터는 앱 안에서 직접 눌러 이동한다
const START = "/map-google"

const STORAGE_KEY = "design-editor-edits"
const SCREEN_KEY = "design-editor-screen"
const FORM_KEY = "design-editor-form"
const PR_KEY = "design-editor-pr"
const EMPTY_FORM: PrForm = { summary: "", reason: "", figma: false }
/** 창보다 크면 줄여서 맞춘다. 숫자는 고른 배율 */
const ZOOMS = ["fit", 0.5, 0.75, 1, 1.5, 2] as const
const PICKING = "data-ds-picking"
const HOVER = "data-ds-hover"
const SELECTED = "data-ds-selected"
const SAME = "data-ds-same"
/** 고르는 동안 붙였다 떼는 표시. 화면이 바뀐 것으로 치지 않는다 */
const MARKS = / data-ds-(?:picking|hover|selected|same)="(?:frame)?"/g
/** Before와 After 사이 */
const GAP = 24
const HIDE_DEVTOOLS = `[data-testid="tanstack_devtools"]{display:none !important}`
// 전환 효과가 남아 있으면 바꾼 직후 읽은 값이 중간값이 된다. Edit에서는 꺼진 버튼, 토스트, 스켈레톤, 지도 핀도 고를 수 있어야 한다
const EDITOR_CSS = `${HIDE_DEVTOOLS}
*{transition:none !important}
html{scrollbar-width:none}
[${PICKING}] :is(:disabled,[role=status],[data-slot=skeleton],gmp-advanced-marker,gmp-advanced-marker *){pointer-events:auto !important}
[${HOVER}]{outline:1px solid #0d99ff !important;outline-offset:-1px}
[${SAME}]{outline:1px dashed #0d99ff !important;outline-offset:-1px}
[${SELECTED}]{outline:2px solid #0d99ff !important;outline-offset:-2px}
:is([${HOVER}=frame],[${SAME}=frame],[${SELECTED}=frame]){outline-offset:0}`

/** 크기가 같은 둥근 틀 안에 있으면 테두리의 모서리가 틀에 잘린다. 그때는 틀의 바깥에 그린다 */
function outline(el: Element, attr: string) {
  const { x, y, width, height } = el.getBoundingClientRect()
  let frame: Element | null = null
  for (let up = el.parentElement; up; up = up.parentElement) {
    const box = up.getBoundingClientRect()
    const fits =
      Math.abs(box.x - x) < 1 &&
      Math.abs(box.y - y) < 1 &&
      Math.abs(box.width - width) < 1 &&
      Math.abs(box.height - height) < 1
    if (!fits) break
    const style = getComputedStyle(up)
    if (style.overflowX !== "visible" && style.borderRadius !== "0px")
      frame = up
  }
  if (frame) frame.setAttribute(attr, "frame")
  else el.setAttribute(attr, "")
}

function load<T>(key: string, empty: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") ?? empty
  } catch {
    return empty
  }
}

/** 예전에 저장한 변경은 가로·세로가 size 하나로 적혀 있다 */
function upgrade(edit: Edit): Edit {
  type Old = Values & { size?: string }
  const split = ({ size, ...rest }: Old) => ({ ...rest, w: size, h: size })
  return (edit.values as Old).size
    ? { ...edit, values: split(edit.values), before: split(edit.before) }
    : edit
}

/** 그사이 코드에 반영된 토큰과, 없어진 토큰을 쓰는 변경은 뺀다 */
const loadChanges = (css: string, base: DesignTokens): Changes =>
  withoutMissing(
    {
      edits: load<Array<Edit>>(STORAGE_KEY, []).map(upgrade),
      vars: mergeVars(load<Vars>(VARS_KEY, {}), {}, base),
    },
    css
  )

export function DesignEditorPage({ css }: { css: string }) {
  /** 코드에 적힌 토큰 */
  const base = React.useMemo(() => parseTokens(css), [css])
  const [startUrl] = React.useState(() => {
    seedSampleData()
    // 새로고침하거나 탭을 닫았다 열어도 보던 화면에서 이어간다
    const last = localStorage.getItem(SCREEN_KEY)
    const url = last?.startsWith("/") ? last : START
    seedSession(url)
    return url
  })
  /** Design system에서 보고 있는 것. 서비스 화면이면 null */
  const [shown, setShown] = React.useState(() => shownIn(startUrl))
  /** 창에 실제로 열려 있는 것이 Design system인지. 새 화면이 열릴 때까지는 앞의 화면이 남아 있다 */
  const [isSystemOpen, setSystemOpen] = React.useState(!!shown)
  const foundation = !!shown && isFoundation(shown.component)
  /** Design system과 Service를 오갈 때 다시 열 화면 */
  const last = React.useRef({
    system: shown ? startUrl : galleryUrl({ component: FOUNDATIONS[0] }),
    page: shown ? START : startUrl,
  })
  const [isEditing, setPicking] = React.useState(false)
  /** 디자인 시스템 화면은 눌러 이동할 것이 없어 늘 고치는 상태다 */
  const picking = !!shown || isEditing
  /** 고친 화면 왼쪽에 고치기 전 화면을 나란히 둔다 */
  const [wantsBefore, setWantsBefore] = React.useState(true)
  /** 지금 화면의 고치기 전 모습 */
  const [still, setStill] = React.useState<Snapshot | null>(null)
  const [reviewing, setReviewing] = React.useState(false)
  const [isResetting, setResetting] = React.useState(false)
  const [history, setHistory] = React.useState(() =>
    startHistory(loadChanges(css, base))
  )
  const { edits, vars } = history.now
  /** 고치거나 새로 만든 것까지 더한 토큰 */
  const tokens = React.useMemo(() => parseTokens(css, vars), [css, vars])
  /** key가 같은 변경이 이어지면 실행 취소 한 번으로 묶인다 */
  const setChanges = (update: (prev: Changes) => Changes, key?: string) => {
    setHistory((h) => record(h, update(h.now), key))
  }
  const setEdits = (
    update: (prev: Array<Edit>) => Array<Edit>,
    key?: string
  ) => {
    setChanges((prev) => ({ ...prev, edits: update(prev.edits) }), key)
  }
  /** 오른쪽 패널에 열어 둔 토큰의 CSS 변수 이름 */
  const [tokenId, setTokenId] = React.useState<string | null>(null)
  /** 오른쪽 패널에서 새로 만드는 토큰의 종류 */
  const [creating, setCreating] = React.useState<TokenKind | null>(null)
  const setOpenToken = React.useCallback((id: string | null) => {
    setTokenId(id)
    setCreating(null)
  }, [])
  // 새로 만든 것을 실행 취소하면 없는 토큰이 된다
  const openToken = tokenId && tokenId in tokens.all ? tokenId : null
  const [form, setForm] = React.useState(() =>
    load<PrForm>(FORM_KEY, EMPTY_FORM)
  )
  React.useEffect(() => {
    localStorage.setItem(FORM_KEY, JSON.stringify(form))
  }, [form])
  const [uploaded, setUploaded] = React.useState(() =>
    load<UploadedPr | null>(PR_KEY, null)
  )
  React.useEffect(() => {
    localStorage.setItem(PR_KEY, JSON.stringify(uploaded))
  }, [uploaded])
  /** 왼쪽 패널에서 Layers가 차지하는 몫. 나머지는 Changes */
  const [layersShare, setLayersShare] = React.useState(0.5)
  /** Design system에서는 거의 다 눌러서 고를 수 있어 접어 두고 Changes를 넓게 쓴다 */
  const [openLayers, setOpenLayers] = React.useState({
    system: false,
    page: true,
  })
  const [layers, setLayers] = React.useState<Array<Layer>>([])
  /** Changes에서 눌러 찾아가는 레이어. 화면이 열리면 고른다 */
  const wanted = React.useRef<Target | null>(null)
  /** 화면을 열어도 보이지 않는 변경. 메뉴나 창을 직접 열어야 한다 */
  const [hidden, setHidden] = React.useState<Edit | null>(null)
  const pressed = React.useRef({ screen: "", names: [] as Array<string> })
  const [submitting, setSubmitting] = React.useState(false)
  /** 고친 요소나 토큰마다 그때의 화면. 올리기 전 비교에 쓴다 */
  const [snapshots, setSnapshots] = React.useState<Record<string, Snapshot>>({})
  const subjects = React.useMemo(
    () => subjectsOf(edits, tokens, base),
    [edits, tokens, base]
  )
  const { usage, shots } = useScreenShots(
    itemsOf(edits, tokens, base).map(({ id, key }) => [
      id === key ? "token" : "path",
      key,
      systemUrlOf(key, edits.find((e) => e.target.id === id)?.screen),
    ]),
    reviewing || submitting
  )
  const isSplit =
    wantsBefore &&
    picking &&
    !!still &&
    subjects.some(({ selector }) => still.root.querySelector(selector))
  const [selected, setSelected] = React.useState<Element | null>(null)
  /** 고를 표시. 공통 컴포넌트는 쓰는 곳(OWN)과 원본(MAIN)을 오갈 수 있다 */
  const [mark, setMark] = React.useState(OWN)

  const frameRef = React.useRef<HTMLIFrameElement>(null)
  const mainRef = React.useRef<HTMLElement>(null)
  const [zoom, setZoom] = React.useState<(typeof ZOOMS)[number]>("fit")
  /** 화면 하나를 놓을 수 있는 자리 */
  const [room, setRoom] = React.useState(FRAME)
  const fit = Math.max(
    0.3,
    Math.min(
      1,
      room.width / FRAME.width,
      // 디자인 시스템은 높이가 정해져 있지 않다
      shown ? 1 : room.height / FRAME.height
    )
  )
  const scale = zoom === "fit" ? fit : zoom
  const size = shown
    ? {
        width: Math.max(FRAME.width, Math.floor(room.width / scale)),
        height: Math.floor(room.height / scale),
      }
    : FRAME
  React.useEffect(() => {
    const main = mainRef.current
    if (!main) return
    const observer = new ResizeObserver(([{ contentRect }]) =>
      setRoom({
        width: isSplit ? (contentRect.width - GAP) / 2 : contentRect.width,
        // 화면 위에 이름과 배율을 적는 줄
        height: contentRect.height - 28,
      })
    )
    observer.observe(main)
    return () => observer.disconnect()
  }, [isSplit])

  React.useEffect(() => {
    const save = () => {
      const at = frameRef.current?.contentWindow?.location
      if (at) localStorage.setItem(SCREEN_KEY, at.pathname + at.search)
    }
    window.addEventListener("pagehide", save)
    return () => window.removeEventListener("pagehide", save)
  }, [])

  const [sheets, setSheets] = React.useState<{
    editor: CSSStyleSheet
    preview: CSSStyleSheet
  } | null>(null)

  const select = React.useCallback((el: Element | null, attr = OWN) => {
    const doc = frameRef.current?.contentDocument
    doc?.querySelector(`[${SELECTED}]`)?.removeAttribute(SELECTED)
    for (const e of doc?.querySelectorAll(`[${SAME}]`) ?? [])
      e.removeAttribute(SAME)
    if (el) {
      wanted.current = null
      setHidden(null)
      setOpenToken(null)
      const on = parseTarget(el.getAttribute(attr) ?? "")
      for (const e of doc?.querySelectorAll(selectorOf(on)) ?? [])
        outline(e, SAME)
      outline(el, SELECTED)
    }
    setSelected(el)
    setMark(attr)
  }, [])

  const handleLoad = () => {
    const win = frameRef.current?.contentWindow as
      | (Window & typeof globalThis)
      | null
    if (!win) return
    const editor = new win.CSSStyleSheet()
    const preview = new win.CSSStyleSheet()
    editor.replaceSync(EDITOR_CSS)
    win.document.adoptedStyleSheets = [editor, preview]
    const opened = shownIn(win.location.href)
    setShown(opened)
    setSystemOpen(!!opened)
    setSelected(null)
    setSheets({ editor, preview })
  }

  React.useLayoutEffect(() => {
    const doc = frameRef.current?.contentDocument
    if (!sheets || !doc) return
    let drawn: string | null = null
    const draw = () => {
      const next = previewCss(edits, tokens, doc)
      if (next !== drawn) sheets.preview.replaceSync(next)
      drawn = next
    }
    draw()
    // 뒤에 붙어 이기는 스타일은 화면에 새로 나온 요소마다 다르다
    if (!edits.some((e) => /[cv]/.test(e.target.kind))) return
    const observer = new MutationObserver(draw)
    observer.observe(doc, {
      childList: true,
      subtree: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [sheets, edits, tokens])

  React.useEffect(() => {
    // 다른 탭이 새 토큰을 모르는 채로 그것을 쓰는 변경부터 받지 않게 토큰을 먼저 적는다
    localStorage.setItem(VARS_KEY, JSON.stringify(vars))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(edits))
  }, [edits, vars])

  // 다른 탭에서 고친 것도 받아 온다. 받지 않으면 나중에 고친 탭이 먼저 고친 것을 지운다
  React.useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === VARS_KEY)
        setHistory((h) => record(h, loadChanges(css, base)))
    }
    window.addEventListener("storage", sync)
    return () => window.removeEventListener("storage", sync)
  }, [css, base])

  // 폭이 달라지면 자리가 바뀐다. 고치던 것이 화면 밖으로 나가지 않게 한다
  React.useEffect(() => {
    frameRef.current?.contentDocument
      ?.querySelector(`[${SELECTED}]`)
      ?.scrollIntoView({ block: "nearest" })
  }, [size.width])

  // 화면을 옮기거나 창이 닫혀 사라진 레이어는 선택을 푼다
  React.useEffect(() => {
    if (!selected) return
    const observer = new MutationObserver(() => {
      if (!selected.isConnected) select(null)
    })
    observer.observe(selected.ownerDocument.body, {
      childList: true,
      subtree: true,
    })
    return () => observer.disconnect()
  }, [selected, select])

  const openScreen = (path: string) => {
    select(null)
    wanted.current = null
    setHidden(null)
    seedSession(path)
    // 화면을 새로 열면 열어 둔 메뉴나 창도 닫힌다
    pressed.current = { screen: "", names: [] }
    setSheets(null)
    setSubmitting(false)
    setReviewing(false)
    const win = frameRef.current?.contentWindow
    const next = shownIn(path)
    if (win && !!next !== !!shown)
      last.current[shown ? "system" : "page"] =
        win.location.pathname + win.location.search
    setShown(next)
    win?.location.assign(path)
  }

  /** 편집기를 다시 열어 사라진 비교 화면은 지금 보이는 화면에서 다시 뜬다. */
  const submit = () => {
    const doc = frameRef.current?.contentDocument
    const found = subjects.filter(
      ({ id, selector }) => !(id in snapshots) && doc?.querySelector(selector)
    )
    if (doc && found.length > 0) {
      const now = takeSnapshot(doc)
      setSnapshots({
        ...snapshots,
        ...Object.fromEntries(found.map(({ id }) => [id, now])),
      })
    }
    setSubmitting(true)
  }

  const openEdit = (edit: Edit) => {
    const doc = frameRef.current?.contentDocument
    const el = doc && findLayer(doc, edit.target)
    if (!el && edit.screen) openScreen(edit.screen)
    setHidden(null)
    setReviewing(false)
    setOpenToken(null)
    setPicking(true)
    wanted.current = edit.target
    // 이미 Edit이면 바로, 아니면 레이어를 읽은 뒤 고른다
    if (el && picking) showWanted(doc)
    // 화면이 열릴 시간을 주고도 못 찾으면 여는 법을 알려준다
    window.setTimeout(() => {
      if (wanted.current === edit.target) setHidden(edit)
    }, 1500)
  }

  const showWanted = React.useCallback(
    (doc: Document | null | undefined) => {
      const on = wanted.current
      const el = on && doc && findLayer(doc, on)
      if (!el) return
      wanted.current = null
      const own = parseTarget(el.getAttribute(OWN) ?? "")
      const isOwn = [own, ...variantsOf(el, own)].some((t) => isSame(t, on))
      select(el, isOwn ? OWN : MAIN)
      el.scrollIntoView({ block: "center" })
    },
    [select]
  )

  // Edit에서만 레이어를 읽는다. 지도처럼 계속 바뀌는 화면은 잠잠해질 때 읽는다
  React.useEffect(() => {
    const doc = frameRef.current?.contentDocument
    if (!sheets || !picking || !doc) return
    let timer = 0
    const read = () => {
      timer = 0
      setLayers(readLayers(doc))
      const now = takeSnapshot(doc)
      now.html = now.html.replace(MARKS, "")
      setStill((prev) => (prev?.html === now.html ? prev : now))
      showWanted(doc)
    }
    const readSoon = () => {
      if (!timer) timer = window.setTimeout(read, 300)
    }
    const observer = new MutationObserver(readSoon)
    // 서서히 나타나는 창은 도중에 읽으면 안 보이는 것으로 친다
    doc.addEventListener("animationend", readSoon)
    observer.observe(doc.body, {
      childList: true,
      subtree: true,
      attributeFilter: ["class", "style"],
    })
    timer = window.setTimeout(read)
    return () => {
      observer.disconnect()
      doc.removeEventListener("animationend", readSoon)
      window.clearTimeout(timer)
      setLayers([])
      setStill(null)
    }
  }, [sheets, picking, showWanted])

  const restart = () => {
    select(null)
    setSheets(null)
    wanted.current = null
    setHidden(null)
    seedSampleData()
    seedSession(START)
    setPicking(false)
    frameRef.current?.contentWindow?.location.assign(START)
  }

  // 피그마 단축키: Ctrl+Z 실행 취소, Ctrl+Shift+Z 다시 실행, V 고르기, P 앱 눌러보기, Shift+Enter 바깥 레이어, Esc 선택 해제
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && /^Key[ZY]$/.test(e.code)) {
        const el = e.target as Element
        // 앱 화면이나 PR 설명에 글을 쓰는 중이면 그 글을 되돌린다
        const isWriting =
          el.closest("input,textarea") &&
          (el.ownerDocument !== document || el.closest("dialog"))
        if (isWriting || document.querySelector("dialog[open]")) return
        e.preventDefault()
        // 숫자 칸에 쓰다 만 값이 되돌린 값을 가리지 않게 한다
        if (document.activeElement instanceof HTMLInputElement)
          document.activeElement.blur()
        setHistory(e.code === "KeyY" || e.shiftKey ? redo : undo)
        return
      }
      if ((e.target as Element).closest("input,select,textarea")) return
      const isPlain = !e.ctrlKey && !e.metaKey && !shown
      if (e.key === "Escape" && reviewing) setReviewing(false)
      else if (reviewing) return
      else if (e.key === "Escape") select(null)
      else if (e.key === "Enter" && e.shiftKey) {
        const parent = selected?.parentElement?.closest("[data-ds]")
        if (!parent) return
        e.preventDefault()
        select(parent)
      } else if (e.code === "KeyV" && isPlain) setPicking(true)
      else if (e.code === "KeyP" && isPlain) setPicking(false)
    }
    const win = frameRef.current?.contentWindow
    window.addEventListener("keydown", onKey)
    win?.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      win?.removeEventListener("keydown", onKey)
    }
  }, [sheets, selected, select, shown, reviewing])

  // 오른쪽에 열어 둔 토큰을 가운데의 색·글자 목록에도 표시한다
  React.useEffect(() => {
    if (!sheets) return
    const token = `[data-token="${openToken}"]`
    sheets.editor.replaceSync(
      `${EDITOR_CSS}\n${token}{outline:2px solid #0d99ff}`
    )
    frameRef.current?.contentDocument
      ?.querySelector(token)
      ?.scrollIntoView({ block: "nearest" })
  }, [sheets, openToken, size.width])

  // 메뉴나 창 안의 레이어를 나중에 다시 찾을 수 있게, 무엇을 눌러 열었는지 기억한다
  React.useEffect(() => {
    const win = frameRef.current?.contentWindow
    if (!sheets || !win || picking) return
    const remember = (e: Event) => {
      const el = (e.target as Element).closest("button,a,[role=button]")
      if (!el) return
      const screen = screenOf(win.location)
      const before =
        pressed.current.screen === screen ? pressed.current.names : []
      // 창 안의 창까지 세 번이면 닿는다
      pressed.current = { screen, names: [...before, describe(el)].slice(-3) }
    }
    // 드롭다운은 누르는 순간 열려 click이 다른 곳으로 간다
    win.addEventListener("pointerdown", remember, true)
    return () => win.removeEventListener("pointerdown", remember, true)
  }, [sheets, picking])

  // 고르기 모드에서는 앱이 클릭을 받지 못하게 먼저 가로챈다
  React.useEffect(() => {
    const win = frameRef.current?.contentWindow
    if (!sheets || !win || !picking) return
    const doc = win.document
    const markOf = (e: Event) =>
      (e.target as Element).closest("[data-ds],[data-token],[data-create]")
    const pick = (e: Event) => {
      const el = markOf(e)
      const token = el?.getAttribute("data-token") ?? null
      const kind = el?.getAttribute("data-create") as TokenKind | null
      select(foundation ? null : el)
      if (foundation) {
        setOpenToken(token)
        setCreating(kind)
      }
    }
    const clearHover = () =>
      doc.querySelector(`[${HOVER}]`)?.removeAttribute(HOVER)
    const block = (e: Event) => {
      // 컴포넌트 화면이 메뉴나 창을 스스로 여는 것은 막지 않는다
      if (!e.isTrusted) return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    // 꺼진 버튼은 click이 오지 않아 누르는 순간에 고른다
    const onDown = (e: PointerEvent) => {
      if (!e.isTrusted) return
      block(e)
      // 클릭을 막으면 숫자 칸이 닫히지 않아 쓰던 계산식이 사라진다
      if (document.activeElement instanceof HTMLInputElement)
        document.activeElement.blur()
      if (e.button === 0) pick(e)
    }
    // 키보드(Tab, Enter)로 누르면 pointerdown 없이 click만 온다
    const onClick = (e: MouseEvent) => {
      if (!e.isTrusted) return
      block(e)
      if (e.detail === 0) pick(e)
    }
    const onOver = (e: Event) => {
      clearHover()
      const el = markOf(e)
      if (el) outline(el, HOVER)
    }
    doc.documentElement.setAttribute(PICKING, "")
    const blocked = ["pointerup", "mousedown", "mouseup"]
    for (const type of blocked) win.addEventListener(type, block, true)
    win.addEventListener("click", onClick, true)
    win.addEventListener("pointerdown", onDown, true)
    win.addEventListener("pointerover", onOver, true)
    doc.documentElement.addEventListener("mouseleave", clearHover)
    return () => {
      for (const type of blocked) win.removeEventListener(type, block, true)
      win.removeEventListener("click", onClick, true)
      win.removeEventListener("pointerdown", onDown, true)
      win.removeEventListener("pointerover", onOver, true)
      doc.documentElement.removeEventListener("mouseleave", clearHover)
      doc.documentElement.removeAttribute(PICKING)
      clearHover()
      select(null)
    }
  }, [sheets, picking, foundation, select, setOpenToken])

  const target = React.useMemo(
    () => (selected ? parseTarget(selected.getAttribute(mark) ?? "") : null),
    [selected, mark]
  )
  const component = selected?.getAttribute("data-ds-name")
  const isMain = selected?.getAttribute(MAIN) === selected?.getAttribute(mark)
  const otherMark = selected?.getAttribute(isMain ? OWN : MAIN)
  const other =
    otherMark && otherMark !== selected?.getAttribute(mark)
      ? parseTarget(otherMark)
      : undefined
  /** 고른 레이어에 지금 붙어 있는 문자열들. 종류마다 다른 스타일까지 */
  const stringsOf = (on?: Target | null | false) =>
    selected && on ? [on, ...variantsOf(selected, on)] : []
  const own = [...stringsOf(target), ...stringsOf(isMain && other)]
  /** 고른 레이어의 원래 값에 이미 들어 있는 변경. 원본 값에는 쓰는 곳에서 고친 것이 들지 않는다 */
  const beneath = edits.filter((e) => !own.some((t) => isSame(e.target, t)))

  const change = (
    el: Element,
    from: Target,
    next: Values,
    original: Values,
    step?: number
  ) => {
    const doc = el.ownerDocument
    const screen = screenOf(doc.location)
    const parts = partsOf(el, from, next, tokens)
    // 되돌린 뒤 다시 고치면 다른 화면일 수 있어 새로 뜬다
    const unseen = parts.filter(
      ([on]) =>
        !(on.id in snapshots) || !edits.some((e) => isSame(e.target, on))
    )
    if (unseen.length > 0) {
      const now = takeSnapshot(doc)
      setSnapshots({
        ...snapshots,
        ...Object.fromEntries(unseen.map(([on]) => [on.id, now])),
      })
    }
    const flow = flowOf(el)
    const under = el.getAttribute(MAIN)
    // 색·글자 스타일은 하나씩, 숫자는 한 번 잡고 바꾼 만큼 한 번에 되돌린다
    const key =
      step === undefined
        ? undefined
        : `${from.id} ${Object.keys(next).join()} ${step}`
    const changeOne = (prev: Array<Edit>, [on, part]: [Target, Values]) => {
      const props = Object.keys(part) as Array<Prop>
      const old = prev.find((e) => isSame(e.target, on))
      // 그사이 원본이나 바깥이 바뀌었을 수 있어, 지금 고치는 값은 새로 읽은 것과 견준다
      const fresh = Object.fromEntries(props.map((p) => [p, original[p]]))
      const before = { ...original, ...old?.before, ...fresh }
      const values = mergeValues(old?.values ?? {}, part, before, tokens.texts)
      const same = doc.querySelectorAll(selectorOf(on)).length
      const name =
        component && isMain
          ? component
          : describe(el) + (same > 1 ? ` 외 ${same - 1}곳` : "")
      const edit = {
        target: on,
        label: old?.label ?? [name, kindName(on)].filter(Boolean).join(" · "),
        values,
        before,
        // 같은 스타일이 다른 방향으로 놓인 곳도 있어, 크기를 고친 곳의 방향을 따른다
        flow: old?.flow && !part.w && !part.h ? old.flow : flow,
        main: under ? pathOf({ target: parseTarget(under) }) : undefined,
        screen: old?.screen ?? screen,
        path: old
          ? old.path
          : pressed.current.screen === screen
            ? pressed.current.names
            : [],
      }
      const rest = prev.filter((e) => e !== old)
      if (Object.keys(values).length === 0) return rest
      return old ? prev.map((e) => (e === old ? edit : e)) : [...prev, edit]
    }
    setEdits((prev) => parts.reduce(changeOne, prev), key)
  }

  const changeToken = (next: Vars, step?: number) => {
    const names = Object.keys(next)
    const id = idOf(names[0])
    const doc = frameRef.current?.contentDocument
    const isFirst = !Object.keys(vars).some((name) => idOf(name) === id)
    if (
      (isFirst || !(id in snapshots)) &&
      doc?.querySelector(usageOf(id, tokens))
    )
      setSnapshots({ ...snapshots, [id]: takeSnapshot(doc) })
    setChanges(
      (prev) => ({ ...prev, vars: mergeVars(prev.vars, next, base) }),
      step === undefined ? undefined : `${names.join()} ${step}`
    )
  }

  /** 고른 레이어에서 고친 것만 잠깐 빼고 원래 값을 읽는다. */
  const readOriginal = <T,>(read: () => T): T => {
    const doc = frameRef.current?.contentDocument
    if (!sheets || !doc) return read()
    const { preview } = sheets
    const { disabled } = preview
    preview.replaceSync(previewCss(beneath, tokens, doc))
    preview.disabled = false
    try {
      return read()
    } finally {
      preview.replaceSync(previewCss(edits, tokens, doc))
      preview.disabled = disabled
    }
  }

  const items = [
    ...edits.map((edit) => ({
      id: edit.target.id,
      label: edit.label,
      title: "이 레이어로 이동",
      onOpen: () => openEdit(edit),
      changes: groupChanges(edit).map(({ props, ...text }) => ({
        ...text,
        onReset: () =>
          setEdits((prev) =>
            prev.flatMap((e) => {
              if (e !== edit) return [e]
              const left = { ...e.values }
              for (const prop of props) delete left[prop]
              const values = mergeValues(left, {}, e.before, tokens.texts)
              return Object.keys(values).length > 0 ? [{ ...e, values }] : []
            })
          ),
      })),
    })),
    ...tokenChanges(tokens, base).map(({ id, name, changes }) => ({
      id,
      label: name,
      title: "이 토큰 열기",
      onOpen: () => {
        select(null)
        setHidden(null)
        setReviewing(false)
        setOpenToken(id)
      },
      changes: changes.map(({ vars: names, ...text }) => ({
        ...text,
        onReset: () =>
          setChanges((prev) => {
            const left = { ...prev.vars }
            for (const each of names) delete left[each]
            return withoutMissing({ ...prev, vars: left }, css)
          }),
      })),
    })),
  ]
  const changeCount = items.reduce((n, { changes }) => n + changes.length, 0)
  /** 색·글자 목록에는 고를 레이어가 없다 */
  const hasLayers = picking && !foundation
  const mode = shown ? "system" : "page"
  const isLayersOpen = hasLayers && openLayers[mode]
  const segment = "h-6 flex-1 rounded-[5px] disabled:opacity-40"

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex bg-bg-neutral-solid text-[11px] leading-4 text-fg-neutral-bold">
      <style>{HIDE_DEVTOOLS}</style>
      <aside className="flex w-60 shrink-0 flex-col border-r border-stroke-neutral-weak bg-bg-neutral-weak">
        <h1 className="border-b border-stroke-neutral-weak px-4 py-3 text-[13px] font-semibold">
          Pinnned
        </h1>
        <div className="border-b border-stroke-neutral-weak p-2">
          <div className="flex rounded-[7px] bg-bg-neutral-solid p-0.5">
            {(
              [
                [true, "Design system", "색·글자 스타일·공통 컴포넌트 고치기"],
                [false, "Service", "서비스 화면에서 고치기"],
              ] as const
            ).map(([value, name, title]) => (
              <button
                key={name}
                type="button"
                title={title}
                aria-pressed={!!shown === value}
                className={cn(
                  segment,
                  !!shown === value
                    ? "bg-bg-neutral-weak font-semibold"
                    : "text-fg-neutral-solid"
                )}
                onClick={() => {
                  if (!!shown === value) return
                  setOpenToken(null)
                  setPicking(false)
                  openScreen(last.current[value ? "system" : "page"])
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        {!shown && (
          <div className="flex flex-col gap-1 border-b border-stroke-neutral-weak p-2">
            {(
              [
                [false, "Preview", Play, "앱을 실제처럼 눌러 이동하기 (P)"],
                [
                  true,
                  "Edit",
                  MousePointer2,
                  "지금 화면에서 고칠 레이어 선택 (V)",
                ],
              ] as const
            ).map(([value, name, Icon, title]) => (
              <button
                key={name}
                type="button"
                title={title}
                aria-pressed={picking === value}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-lg px-3",
                  picking === value
                    ? "bg-[#0d99ff] text-white"
                    : "hover:bg-bg-neutral-solid"
                )}
                onClick={() => setPicking(value)}
              >
                <Icon className="size-4" />
                {name}
              </button>
            ))}
            <button
              type="button"
              title="처음 화면부터 다시 (고친 내용은 그대로 남아요)"
              className="flex h-8 items-center gap-1.5 rounded-lg px-3 hover:bg-bg-neutral-solid"
              onClick={restart}
            >
              <RotateCcw className="size-4" />
              Restart
            </button>
          </div>
        )}
        {hasLayers && (
          <section
            className={cn(
              isLayersOpen
                ? "min-h-0 basis-0 overflow-y-auto"
                : "shrink-0 border-b border-stroke-neutral-weak"
            )}
            style={{ flexGrow: isLayersOpen ? layersShare : 0 }}
          >
            <h2 className="sticky top-0 bg-bg-neutral-weak font-semibold">
              <button
                type="button"
                aria-expanded={isLayersOpen}
                className="flex h-10 w-full items-center justify-between pr-3 pl-4 hover:bg-bg-neutral-solid"
                onClick={() =>
                  setOpenLayers({ ...openLayers, [mode]: !isLayersOpen })
                }
              >
                Layers
                <ChevronDown
                  className={cn("size-4", !isLayersOpen && "-rotate-90")}
                />
              </button>
            </h2>
            {isLayersOpen && (
              <LayerList
                layers={layers}
                selected={selected}
                onSelect={(el) => {
                  select(el)
                  el.scrollIntoView({ block: "nearest" })
                }}
                onHover={(el) => {
                  const doc = frameRef.current?.contentDocument
                  doc?.querySelector(`[${HOVER}]`)?.removeAttribute(HOVER)
                  if (el) outline(el, HOVER)
                }}
              />
            )}
          </section>
        )}
        {isLayersOpen && (
          <SplitHandle share={layersShare} onChange={setLayersShare} />
        )}
        <section
          className="min-h-0 basis-0 overflow-y-auto"
          style={{ flexGrow: isLayersOpen ? 1 - layersShare : 1 }}
        >
          <div className="sticky top-0 flex h-10 items-center justify-between bg-bg-neutral-weak pr-2 pl-4">
            <h2 className="flex items-center gap-1.5 font-semibold">
              Changes
              {changeCount > 0 && (
                <span className="min-w-4 rounded-full bg-[#0d99ff] px-1 text-center text-[10px] text-white">
                  {changeCount}
                </span>
              )}
            </h2>
            {changeCount > 0 && (
              <button
                type="button"
                title="바꾼 것 모두 되돌리기"
                className="h-7 rounded-[5px] border border-stroke-neutral-weak px-2 font-semibold text-fg-danger-solid hover:bg-bg-neutral-solid"
                onClick={() => setResetting(true)}
              >
                Reset all
              </button>
            )}
          </div>
          <ChangeList items={items} />
        </section>
        <div className="flex flex-col gap-2 border-t border-stroke-neutral-weak p-3">
          <button
            type="button"
            title="수정마다 바뀌는 화면을 Before·After로 나란히 보기"
            aria-pressed={reviewing}
            disabled={changeCount === 0}
            className={cn(
              "h-8 w-full rounded-lg border font-semibold disabled:opacity-40",
              reviewing
                ? "border-[#0d99ff] bg-[#0d99ff]/10 text-[#0d99ff]"
                : "border-stroke-neutral-weak enabled:hover:bg-bg-neutral-solid"
            )}
            onClick={() => setReviewing(!reviewing)}
          >
            바뀌는 곳 미리보기
          </button>
          <button
            type="button"
            disabled={changeCount === 0}
            className="h-8 w-full rounded-lg bg-[#0d99ff] font-semibold text-white disabled:opacity-40"
            onClick={submit}
          >
            {uploaded?.changes === changesKey({ edits, vars })
              ? "올린 PR 보기"
              : "수정 PR 만들기"}
          </button>
        </div>
      </aside>

      {shown && (
        <DesignSystemList
          shown={shown}
          onOpen={(next) => {
            setOpenToken(null)
            openScreen(galleryUrl(next))
          }}
        />
      )}

      <main ref={mainRef} className="flex min-w-0 flex-1 overflow-auto p-5">
        <div className="m-auto flex shrink-0" style={{ gap: GAP }}>
          {isSplit && (
            <div>
              <p className="flex h-7 items-center font-semibold">Before</p>
              <BeforeFrame
                snapshot={still}
                scale={scale}
                size={size}
                live={frameRef}
              />
            </div>
          )}
          <div>
            <div className="flex h-7 items-center justify-between text-fg-neutral-solid">
              {isSplit ? (
                <span className="font-semibold text-fg-neutral-bold">
                  After
                </span>
              ) : (
                <span>
                  {shown
                    ? titleOf(shown.component)
                    : `${FRAME.width} × ${FRAME.height}`}
                </span>
              )}
              <select
                style={SELECT_STYLE}
                aria-label="Zoom"
                className="h-6 rounded-[5px] bg-transparent hover:bg-bg-neutral-weak"
                value={zoom}
                onChange={(e) =>
                  setZoom(
                    ZOOMS.find((z) => String(z) === e.target.value) ?? "fit"
                  )
                }
              >
                {ZOOMS.map((z) => (
                  <option key={z} value={z}>
                    {z === "fit"
                      ? `Fit · ${Math.round(fit * 100)}%`
                      : `${z * 100}%`}
                  </option>
                ))}
              </select>
            </div>
            <div
              className="overflow-hidden bg-bg-neutral-weak"
              style={{
                width: size.width * scale,
                height: size.height * scale,
              }}
            >
              <iframe
                ref={frameRef}
                src={startUrl}
                title="고칠 화면"
                style={{ ...size, transform: `scale(${scale})` }}
                className={cn(
                  "block max-w-none origin-top-left bg-bg-neutral-weak",
                  isSystemOpen !== !!shown && "invisible"
                )}
                onLoad={handleLoad}
              />
            </div>
          </div>
        </div>
      </main>

      <aside className="flex w-[272px] shrink-0 flex-col border-l border-stroke-neutral-weak bg-bg-neutral-weak">
        <div className="flex shrink-0 items-center justify-between border-b border-stroke-neutral-weak px-4 py-2">
          <h2 className="font-semibold">Design</h2>
          <label className="flex h-7 items-center gap-1.5">
            <input
              type="checkbox"
              checked={wantsBefore}
              onChange={(e) => setWantsBefore(e.target.checked)}
            />
            Before 나란히 보기
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {selected && target ? (
            <EditPanel
              key={JSON.stringify([
                stringsOf(target),
                vars,
                beneath.map((e) => e.values),
              ])}
              element={selected}
              target={target}
              label={describe(selected)}
              component={
                component
                  ? {
                      name: component,
                      isMain,
                      other,
                      onSwitch: () => select(selected, isMain ? OWN : MAIN),
                    }
                  : undefined
              }
              sameCount={
                selected.ownerDocument.querySelectorAll(selectorOf(target))
                  .length
              }
              tokens={tokens}
              values={valuesOn(selected, target, edits, tokens)}
              readOriginal={readOriginal}
              onOpenScreen={openScreen}
              onSelectParent={() => {
                const parent = selected.parentElement?.closest("[data-ds]")
                if (parent) select(parent)
              }}
              onChange={(next, original, step) => {
                change(selected, target, next, original, step)
              }}
            />
          ) : (
            <>
              {!openToken && !creating && (
                <p className="p-4 text-fg-neutral-solid">
                  {hidden && shown
                    ? `"${hidden.label}"은(는) 지금 화면에 없어요. 왼쪽 목록에서 그 컴포넌트를 다시 열어 주세요.`
                    : hidden
                      ? `"${hidden.label}"은(는) 지금 화면에 없어요. Preview(P)에서 ${hidden.path?.length ? `${hidden.path.map((name) => `"${name}"`).join(" → ")}을(를) 누른` : "메뉴나 창을 열거나 상태를 바꾼"} 뒤 Edit(V)을 누르면 바로 선택돼요.`
                      : foundation
                        ? "고칠 것을 가운데에서 선택해 주세요. 쓰는 화면이 모두 함께 바뀌어요."
                        : picking
                          ? "고칠 레이어를 화면에서 선택해 주세요."
                          : "앱을 실제처럼 눌러 고칠 화면으로 이동한 뒤, 왼쪽에서 Edit(V)을 눌러 레이어를 선택해 주세요."}
                </p>
              )}
              <TokenPanel
                tokens={tokens}
                base={base}
                open={openToken}
                creating={creating}
                onOpen={setOpenToken}
                onClose={() => setOpenToken(null)}
                onOpenScreen={openScreen}
                onChange={changeToken}
              />
            </>
          )}
        </div>
      </aside>
      {isResetting && (
        <ResetDialog
          count={changeCount}
          onReset={() => {
            setChanges(() => ({ edits: [], vars: {} }))
            // 앞 수정에 쓴 제목이 다음 수정에 남지 않게 한다
            setForm(EMPTY_FORM)
            setResetting(false)
          }}
          onClose={() => setResetting(false)}
        />
      )}
      {reviewing && (
        <ChangeReview
          css={css}
          subjects={subjects}
          edits={edits}
          tokens={tokens}
          base={base}
          snapshots={snapshots}
          usage={usage}
          shots={shots}
          onOpenScreen={openScreen}
          onClose={() => setReviewing(false)}
        />
      )}
      {submitting && (
        <PrDialog
          css={css}
          subjects={subjects}
          edits={edits}
          tokens={tokens}
          base={base}
          snapshots={snapshots}
          usage={usage}
          shots={shots}
          form={form}
          onFormChange={setForm}
          uploaded={uploaded}
          onUpload={setUploaded}
          onOpenScreen={openScreen}
          onOpenReview={() => {
            setSubmitting(false)
            setReviewing(true)
          }}
          onClose={() => setSubmitting(false)}
        />
      )}
    </div>,
    document.body
  )
}
