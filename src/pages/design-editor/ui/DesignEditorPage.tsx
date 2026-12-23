import * as React from "react"
import { createPortal } from "react-dom"

import {
  LENGTHS,
  TOKENS,
  applyToClass,
  isLength,
  parseTarget,
  previewCss,
  selectorOf,
} from "../model/edits"
import { parseTokens } from "../model/tokens"
import { EditPanel } from "./EditPanel"
import type { Edit, Prop, Target, Values } from "../model/edits"
import { cn } from "@/shared/lib/utils"

const SCREENS = [
  ["/my-page", "마이페이지"],
  ["/my-page/profile-edit", "프로필 수정"],
  ["/my-page/feedback", "서비스 피드백"],
  ["/my-page/blocked-users", "차단한 사용자"],
  ["/travel-album", "여행 앨범"],
  ["/pot-create", "여행팟 만들기"],
  ["/pot-join", "여행팟 참여"],
] as const

const STORAGE_KEY = "design-editor-edits"
const HOVER = "data-ds-hover"
const SELECTED = "data-ds-selected"
const SAME = "data-ds-same"
const HIDE_DEVTOOLS = `[data-testid="tanstack_devtools"]{display:none !important}`
// 전환 효과가 남아 있으면 바꾼 직후 읽은 값이 중간값이 된다
const EDITOR_CSS = `${HIDE_DEVTOOLS}
*{transition:none !important}
html{scrollbar-width:none}
[${HOVER}]{outline:1px solid #6cbcf9 !important;outline-offset:-1px}
[${SAME}]{outline:1px dashed #e8453a !important;outline-offset:-1px}
[${SELECTED}]{outline:2px solid #e8453a !important;outline-offset:-2px}`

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
  if (/^(?:img|svg)$/i.test(el.tagName)) return "아이콘·이미지"
  const type =
    el.tagName === "BUTTON"
      ? "버튼"
      : [...el.childNodes].some((n) => n.nodeType === 3)
        ? "글자"
        : "영역"
  return name ? `${type} “${name}”` : type
}

export function DesignEditorPage({ css }: { css: string }) {
  const tokens = React.useMemo(() => parseTokens(css), [css])
  const [screen, setScreen] = React.useState<string>(() => {
    seedSampleData()
    return SCREENS[0][0]
  })
  const [picking, setPicking] = React.useState(true)
  const [showBefore, setShowBefore] = React.useState(false)
  const [edits, setEdits] = React.useState(loadEdits)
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
    const onClick = (e: Event) => {
      block(e)
      select(markOf(e))
    }
    const onOver = (e: Event) => {
      clearHover()
      markOf(e)?.setAttribute(HOVER, "")
    }
    const blocked = ["pointerdown", "pointerup", "mousedown", "mouseup"]
    for (const type of blocked) win.addEventListener(type, block, true)
    win.addEventListener("click", onClick, true)
    win.addEventListener("mouseover", onOver, true)
    doc.documentElement.addEventListener("mouseleave", clearHover)
    return () => {
      for (const type of blocked) win.removeEventListener(type, block, true)
      win.removeEventListener("click", onClick, true)
      win.removeEventListener("mouseover", onOver, true)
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

  const change = (el: Element, on: Target, next: Values, original: Values) =>
    setEdits((prev) => {
      const old = prev.find((e) => isSame(e.target, on))
      const before = { ...original, ...old?.before }
      const values = { ...old?.values, ...next }
      // 원래 값으로 돌아온 항목은 변경에서 뺀다
      for (const prop of Object.keys(values) as Array<Prop>)
        if (values[prop] === before[prop]) delete values[prop]
      const edit = {
        target: on,
        label: old?.label ?? describe(el),
        values,
        before,
      }
      const rest = prev.filter((e) => e !== old)
      if (Object.keys(values).length === 0) return rest
      return old ? prev.map((e) => (e === old ? edit : e)) : [...prev, edit]
    })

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

  const textOf = (prop: Prop, value: string | undefined) =>
    value === undefined || value === ""
      ? "기본값"
      : isLength(prop)
        ? `${value}px`
        : value
  const changeCount = edits.reduce(
    (n, e) => n + Object.keys(e.values).length,
    0
  )
  const modeButton = "h-9 rounded-lg px-3 text-h8-1 transition-colors"

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex flex-col bg-bg-neutral-solid text-b6 text-fg-neutral-bold">
      <style>{HIDE_DEVTOOLS}</style>
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-stroke-neutral-weak bg-bg-neutral-weak px-5 py-3">
        <h1 className="text-h6">화면 고치기</h1>
        <select
          aria-label="화면 고르기"
          className="h-9 rounded-lg border border-stroke-neutral-weak bg-bg-neutral-weak px-2"
          value={screen}
          onChange={(e) => {
            select(null)
            setSheets(null)
            setScreen(e.target.value)
          }}
        >
          {SCREENS.map(([path, name]) => (
            <option key={path} value={path}>
              {name}
            </option>
          ))}
        </select>
        <div className="flex rounded-xl bg-bg-neutral-solid p-1">
          {[
            [true, "고르기"],
            [false, "눌러보기"],
          ].map(([value, name]) => (
            <button
              key={String(name)}
              type="button"
              aria-pressed={picking === value}
              className={cn(
                modeButton,
                picking === value
                  ? "bg-bg-neutral-weak"
                  : "text-fg-neutral-solid"
              )}
              onClick={() => setPicking(Boolean(value))}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="ml-auto flex rounded-xl bg-bg-neutral-solid p-1">
          {[
            [true, "수정 전"],
            [false, "수정 후"],
          ].map(([value, name]) => (
            <button
              key={String(name)}
              type="button"
              aria-pressed={showBefore === value}
              disabled={changeCount === 0}
              className={cn(
                modeButton,
                "disabled:opacity-40",
                showBefore === value
                  ? "bg-bg-neutral-weak"
                  : "text-fg-neutral-solid"
              )}
              onClick={() => setShowBefore(Boolean(value))}
            >
              {name}
            </button>
          ))}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 items-center justify-center p-5">
          <iframe
            key={screen}
            ref={frameRef}
            src={screen}
            title="고칠 화면"
            className="h-full max-h-[812px] w-[375px] shrink-0 rounded-[24px] bg-bg-neutral-weak"
            onLoad={handleLoad}
          />
        </div>

        <aside className="flex w-[340px] shrink-0 flex-col border-l border-stroke-neutral-weak bg-bg-neutral-weak">
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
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
                values={
                  edits.find((e) => isSame(e.target, target))?.values ?? {}
                }
                readOriginal={readOriginal}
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
              <p className="py-10 text-center text-fg-neutral-solid">
                {picking
                  ? "화면에서 고칠 곳을 눌러 주세요."
                  : "실제 앱처럼 눌러볼 수 있어요. 고치려면 위에서 ‘고르기’를 눌러 주세요."}
              </p>
            )}
          </div>

          <section className="max-h-[40%] shrink-0 overflow-y-auto border-t border-stroke-neutral-weak p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-h8">바꾼 것 {changeCount}개</h2>
              {changeCount > 0 && (
                <button
                  type="button"
                  className="text-b7 text-fg-neutral-solid underline"
                  onClick={() => {
                    if (window.confirm("바꾼 것을 모두 되돌릴까요?"))
                      setEdits([])
                  }}
                >
                  모두 되돌리기
                </button>
              )}
            </div>
            <ul className="mt-2 flex flex-col gap-3">
              {edits.map((edit) => (
                <li
                  key={edit.target.id}
                  title={applyToClass(edit.target.cls, edit.values)}
                >
                  <p className="truncate text-h8-1">{edit.label}</p>
                  {(Object.keys(edit.values) as Array<Prop>).map((prop) => (
                    <p key={prop} className="flex items-center gap-2 text-b7">
                      <span className="min-w-0 flex-1">
                        {isLength(prop)
                          ? LENGTHS[prop].label
                          : TOKENS[prop].label}{" "}
                        {textOf(prop, edit.before[prop])} →{" "}
                        <b>{textOf(prop, edit.values[prop])}</b>
                      </span>
                      <button
                        type="button"
                        className="shrink-0 text-fg-neutral-solid underline"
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
                        되돌리기
                      </button>
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>,
    document.body
  )
}
