import * as React from "react"
import { createPortal } from "react-dom"
import { MousePointer2, Play, RotateCcw } from "lucide-react"

import {
  applyToClass,
  isLength,
  parseTarget,
  previewCss,
  selectorOf,
} from "../model/edits"
import { FRAME } from "../model/frame"
import { record, redo, startHistory, undo } from "../model/history"
import { parseTokens } from "../model/tokens"
import { labelOf } from "../model/pr"
import { takeSnapshot } from "./Comparison"
import { EditPanel } from "./EditPanel"
import { PrDialog } from "./PrDialog"
import type { Snapshot } from "./Comparison"
import type { Edit, Prop, Target, Values } from "../model/edits"
import { cn } from "@/shared/lib/utils"

// 로그인한 사용자가 처음 만나는 화면. 여기서부터는 앱 안에서 직접 눌러 이동한다
const START = "/map-google"

const STORAGE_KEY = "design-editor-edits"
const HOVER = "data-ds-hover"
const SELECTED = "data-ds-selected"
const SAME = "data-ds-same"
const HIDE_DEVTOOLS = `[data-testid="tanstack_devtools"]{display:none !important}`
// 전환 효과가 남아 있으면 바꾼 직후 읽은 값이 중간값이 된다. 꺼진 버튼도 고를 수 있어야 한다
const EDITOR_CSS = `${HIDE_DEVTOOLS}
*{transition:none !important}
html{scrollbar-width:none}
:disabled{pointer-events:auto !important}
[${HOVER}]{outline:1px solid #0d99ff !important;outline-offset:-1px}
[${SAME}]{outline:1px dashed #0d99ff !important;outline-offset:-1px}
[${SELECTED}]{outline:2px solid #0d99ff !important;outline-offset:-2px}`

/** 앱 화면이 읽는 가짜 로그인·여행팟. 실제 계정이나 서버와 관련 없다. */
function seedSampleData() {
  const me = { id: "user-1", nickname: "디자이너", profileImageUrl: null }
  localStorage.setItem(
    "photato-session-mock",
    JSON.stringify({
      state: { currentUser: me, isAuthenticated: true },
      version: 0,
    })
  )
  // 팟이 하나라도 있으면 사진이 채워진 "우두머리" 팟이 함께 생긴다 (travel-pot의 pot.store)
  const pot = {
    id: "pot-1",
    name: "제주 여행팟",
    inviteCode: "260610",
    members: [me],
    joinedAt: "2026-06-01",
  }
  localStorage.setItem(
    "photato-pots-mock",
    JSON.stringify({
      state: { pots: [pot], currentPotId: "pot-album-1" },
      version: 0,
    })
  )
  document.cookie = "pinnned_locale=ko; Path=/; SameSite=Lax"
}

function loadEdits(): Array<Edit> {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]")
  } catch {
    return []
  }
}

function describe(el: Element): string {
  const text = el.textContent.trim().replace(/\s+/g, " ")
  const name = text.length > 14 ? `${text.slice(0, 14)}…` : text
  if (/^(?:img|svg)$/i.test(el.tagName)) return "Image"
  const type =
    el.tagName === "BUTTON"
      ? "Button"
      : [...el.childNodes].some((n) => n.nodeType === 3)
        ? "Text"
        : "Frame"
  return name ? `${type} · ${name}` : type
}

export function DesignEditorPage({ css }: { css: string }) {
  const tokens = React.useMemo(() => parseTokens(css), [css])
  const [startUrl] = React.useState(() => {
    seedSampleData()
    return START
  })
  const [picking, setPicking] = React.useState(false)
  const [showBefore, setShowBefore] = React.useState(false)
  const [history, setHistory] = React.useState(() => startHistory(loadEdits()))
  const edits = history.now
  /** key가 같은 변경이 이어지면 실행 취소 한 번으로 묶인다 */
  const setEdits = (
    update: (prev: Array<Edit>) => Array<Edit>,
    key?: string
  ) => {
    const at = Date.now()
    setHistory((h) => record(h, update(h.now), at, key))
  }
  const [submitting, setSubmitting] = React.useState(false)
  /** 고친 요소마다 그때의 화면. 올리기 전 비교에 쓴다 */
  const [snapshots, setSnapshots] = React.useState<Record<string, Snapshot>>({})
  const [selected, setSelected] = React.useState<Element | null>(null)

  const frameRef = React.useRef<HTMLIFrameElement>(null)
  const [sheets, setSheets] = React.useState<{
    editor: CSSStyleSheet
    preview: CSSStyleSheet
  } | null>(null)

  const select = React.useCallback((el: Element | null) => {
    const doc = frameRef.current?.contentDocument
    doc?.querySelector(`[${SELECTED}]`)?.removeAttribute(SELECTED)
    for (const e of doc?.querySelectorAll(`[${SAME}]`) ?? [])
      e.removeAttribute(SAME)
    if (el) {
      const on = parseTarget(el.getAttribute("data-ds") ?? "")
      for (const e of doc?.querySelectorAll(selectorOf(on)) ?? [])
        e.setAttribute(SAME, "")
      el.setAttribute(SELECTED, "")
    }
    setSelected(el)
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
    setSelected(null)
    setSheets({ editor, preview })
  }

  React.useLayoutEffect(() => {
    if (!sheets) return
    sheets.preview.replaceSync(previewCss(edits, tokens))
    sheets.preview.disabled = showBefore
  }, [sheets, edits, tokens, showBefore])

  React.useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(edits))
  }, [edits])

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
    setSheets(null)
    setSubmitting(false)
    setShowBefore(false)
    frameRef.current?.contentWindow?.location.assign(path)
  }

  /** 새로고침으로 사라진 비교 화면은 지금 보이는 화면에서 다시 뜬다. */
  const submit = () => {
    const doc = frameRef.current?.contentDocument
    const found = edits.filter(
      ({ target: t }) =>
        !(t.id in snapshots) && doc?.querySelector(selectorOf(t))
    )
    if (doc && found.length > 0) {
      const now = takeSnapshot(doc)
      setSnapshots({
        ...snapshots,
        ...Object.fromEntries(found.map((e) => [e.target.id, now])),
      })
    }
    setSubmitting(true)
  }

  const restart = () => {
    select(null)
    setSheets(null)
    seedSampleData()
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
        setShowBefore(false)
        return
      }
      if ((e.target as Element).closest("input,select,textarea")) return
      if (e.key === "Escape") select(null)
      else if (e.key === "Enter" && e.shiftKey) {
        const parent = selected?.parentElement?.closest("[data-ds]")
        if (!parent) return
        e.preventDefault()
        select(parent)
      } else if (e.code === "KeyV" && !e.ctrlKey && !e.metaKey) setPicking(true)
      else if (e.code === "KeyP" && !e.ctrlKey && !e.metaKey) setPicking(false)
    }
    const win = frameRef.current?.contentWindow
    window.addEventListener("keydown", onKey)
    win?.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      win?.removeEventListener("keydown", onKey)
    }
  }, [sheets, selected, select])

  // 고르기 모드에서는 앱이 클릭을 받지 못하게 먼저 가로챈다
  React.useEffect(() => {
    const win = frameRef.current?.contentWindow
    if (!sheets || !win || !picking) return
    const doc = win.document
    const markOf = (e: Event) => (e.target as Element).closest("[data-ds]")
    const clearHover = () =>
      doc.querySelector(`[${HOVER}]`)?.removeAttribute(HOVER)
    const block = (e: Event) => {
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    // 꺼진 버튼은 click이 오지 않아 누르는 순간에 고른다
    const onDown = (e: PointerEvent) => {
      block(e)
      if (e.button === 0) select(markOf(e))
    }
    const onOver = (e: Event) => {
      clearHover()
      markOf(e)?.setAttribute(HOVER, "")
    }
    const blocked = ["pointerup", "mousedown", "mouseup", "click"]
    for (const type of blocked) win.addEventListener(type, block, true)
    win.addEventListener("pointerdown", onDown, true)
    win.addEventListener("pointerover", onOver, true)
    doc.documentElement.addEventListener("mouseleave", clearHover)
    return () => {
      for (const type of blocked) win.removeEventListener(type, block, true)
      win.removeEventListener("pointerdown", onDown, true)
      win.removeEventListener("pointerover", onOver, true)
      doc.documentElement.removeEventListener("mouseleave", clearHover)
      clearHover()
      select(null)
    }
  }, [sheets, picking, select])

  const target = React.useMemo(
    () =>
      selected ? parseTarget(selected.getAttribute("data-ds") ?? "") : null,
    [selected]
  )
  const isSame = (a: Target, b: Target) => a.id === b.id && a.cls === b.cls

  const change = (el: Element, on: Target, next: Values, original: Values) => {
    const same = el.ownerDocument.querySelectorAll(selectorOf(on)).length
    if (!(on.id in snapshots))
      setSnapshots({ ...snapshots, [on.id]: takeSnapshot(el.ownerDocument) })
    const props = Object.keys(next) as Array<Prop>
    // 색·글자 스타일은 하나씩, 숫자는 이어서 바꾼 만큼 한 번에 되돌린다
    const key = props.every(isLength) ? `${on.id} ${props.join()}` : undefined
    setEdits((prev) => {
      const old = prev.find((e) => isSame(e.target, on))
      const before = { ...original, ...old?.before }
      const values = { ...old?.values, ...next }
      // 원래 값으로 돌아온 항목은 변경에서 뺀다
      for (const prop of Object.keys(values) as Array<Prop>)
        if (values[prop] === before[prop]) delete values[prop]
      const edit = {
        target: on,
        label:
          old?.label ?? describe(el) + (same > 1 ? ` 외 ${same - 1}곳` : ""),
        values,
        before,
      }
      const rest = prev.filter((e) => e !== old)
      if (Object.keys(values).length === 0) return rest
      return old ? prev.map((e) => (e === old ? edit : e)) : [...prev, edit]
    }, key)
  }

  /** 미리보기를 잠깐 끄고 원래 값을 읽는다. */
  const readOriginal = <T,>(read: () => T): T => {
    if (!sheets) return read()
    const { disabled } = sheets.preview
    sheets.preview.disabled = true
    try {
      return read()
    } finally {
      sheets.preview.disabled = disabled
    }
  }

  const textOf = (value: string | undefined) =>
    value === undefined || value === "" ? "없음" : value
  const changeCount = edits.reduce(
    (n, e) => n + Object.keys(e.values).length,
    0
  )
  const segment = "h-6 flex-1 rounded-[5px] disabled:opacity-40"

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex bg-bg-neutral-solid text-[11px] leading-4 text-fg-neutral-bold">
      <style>{HIDE_DEVTOOLS}</style>
      <aside className="flex w-52 shrink-0 flex-col border-r border-stroke-neutral-weak bg-bg-neutral-weak">
        <h1 className="border-b border-stroke-neutral-weak px-4 py-3 text-[13px] font-semibold">
          Pinnned
        </h1>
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
        <section className="min-h-0 flex-1 overflow-y-auto">
          <div className="flex h-12 items-center justify-between px-4">
            <h2 className="font-semibold">Changes {changeCount}</h2>
            {changeCount > 0 && (
              <button
                type="button"
                className="text-fg-neutral-solid hover:text-fg-neutral-bold"
                onClick={() => {
                  if (window.confirm("바꾼 것을 모두 되돌릴까요?"))
                    setEdits(() => [])
                }}
              >
                Reset all changes
              </button>
            )}
          </div>
          <ul className="flex flex-col gap-3 px-4 pb-3">
            {edits.map((edit) => (
              <li
                key={edit.target.id}
                title={applyToClass(edit.target.cls, edit.values)}
              >
                <p className="truncate font-semibold">{edit.label}</p>
                {(Object.keys(edit.values) as Array<Prop>).map((prop) => (
                  <p
                    key={prop}
                    className="flex items-center gap-2 text-fg-neutral-solid"
                  >
                    <span className="min-w-0 flex-1">
                      {labelOf(prop)} {textOf(edit.before[prop])} →{" "}
                      <b className="font-semibold text-[#0d99ff]">
                        {textOf(edit.values[prop])}
                      </b>
                    </span>
                    <button
                      type="button"
                      className="shrink-0 hover:text-fg-neutral-bold"
                      onClick={() =>
                        setEdits((prev) =>
                          prev.flatMap((e) => {
                            if (e !== edit) return [e]
                            const values = { ...e.values }
                            delete values[prop]
                            return Object.keys(values).length > 0
                              ? [{ ...e, values }]
                              : []
                          })
                        )
                      }
                    >
                      Reset
                    </button>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </section>
        <div className="border-t border-stroke-neutral-weak p-3">
          <button
            type="button"
            disabled={changeCount === 0}
            className="h-8 w-full rounded-lg bg-[#0d99ff] font-semibold text-white disabled:opacity-40"
            onClick={submit}
          >
            수정 PR 올리기
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 overflow-auto p-5">
        <div className="m-auto shrink-0">
          <p className="pb-1 text-fg-neutral-solid">
            {FRAME.width} × {FRAME.height}
          </p>
          <iframe
            ref={frameRef}
            src={startUrl}
            title="고칠 화면"
            style={FRAME}
            className="block bg-bg-neutral-weak"
            onLoad={handleLoad}
          />
        </div>
      </main>

      <aside className="flex w-[272px] shrink-0 flex-col border-l border-stroke-neutral-weak bg-bg-neutral-weak">
        <div className="flex shrink-0 items-center justify-between border-b border-stroke-neutral-weak px-4 py-2">
          <h2 className="font-semibold">Design</h2>
          <div className="flex w-32 rounded-[7px] bg-bg-neutral-solid p-0.5">
            {([true, false] as const).map((value) => (
              <button
                key={String(value)}
                type="button"
                aria-pressed={showBefore === value}
                disabled={changeCount === 0}
                className={cn(
                  segment,
                  showBefore === value
                    ? "bg-bg-neutral-weak font-semibold"
                    : "text-fg-neutral-solid"
                )}
                onClick={() => setShowBefore(value)}
              >
                {value ? "Before" : "After"}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {selected && target ? (
            <EditPanel
              key={target.id}
              element={selected}
              target={target}
              label={describe(selected)}
              sameCount={
                selected.ownerDocument.querySelectorAll(selectorOf(target))
                  .length
              }
              tokens={tokens}
              values={edits.find((e) => isSame(e.target, target))?.values ?? {}}
              readOriginal={readOriginal}
              onOpenScreen={openScreen}
              onSelectParent={() => {
                const parent = selected.parentElement?.closest("[data-ds]")
                if (parent) select(parent)
              }}
              onChange={(next, original) => {
                setShowBefore(false)
                change(selected, target, next, original)
              }}
            />
          ) : (
            <p className="p-4 text-fg-neutral-solid">
              {picking
                ? "고칠 레이어를 화면에서 선택해 주세요."
                : "앱을 실제처럼 눌러 고칠 화면으로 이동한 뒤, 왼쪽에서 Edit(V)을 눌러 레이어를 선택해 주세요."}
            </p>
          )}
        </div>
      </aside>
      {submitting && (
        <PrDialog
          edits={edits}
          tokens={tokens}
          snapshots={snapshots}
          onOpenScreen={openScreen}
          onClose={() => setSubmitting(false)}
        />
      )}
    </div>,
    document.body
  )
}
