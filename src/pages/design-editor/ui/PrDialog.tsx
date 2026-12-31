import * as React from "react"
import { Check, TriangleAlert, X } from "lucide-react"

import {
  SUMMARY_MAX,
  changesKey,
  fetchReady,
  fetchVerdict,
  itemsOf,
  submitPr,
  summaryOf,
} from "../model/pr"
import { ChangeShots, findShots } from "./ChangeShots"
import { checkLayout } from "./Comparison"
import { PrProgress, usePrStatus } from "./PrProgress"
import type { AppScreen, PrForm, PrVerdict, UploadedPr } from "../model/pr"
import type { ShotSource } from "./ChangeShots"
import type { Subject } from "./Comparison"
import { cn } from "@/shared/lib/utils"

const VERDICT = {
  pass: {
    title: "문제없어요",
    note: "스타일 값만 바뀌었어요. FE가 한 번 보고 반영해요.",
    tone: "bg-[#e6f7ec] text-[#0a7a35]",
  },
  review: {
    title: "FE 확인이 필요해요",
    note: "올릴 수 있어요. 아래 이유로 FE가 꼼꼼히 본 뒤 반영해요.",
    tone: "bg-[#fff4d9] text-[#8a5a00]",
  },
  blocked: {
    title: "올릴 수 없어요",
    note: "여기서 고칠 수 있는 범위를 넘었어요. FE에게 요청해 주세요.",
    tone: "bg-[#ffe9e7] text-[#c02b1f]",
  },
}

export function ScreenList({
  screens,
  onOpen,
}: {
  screens: Array<AppScreen>
  onOpen: (path: string) => void
}) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {screens.map(({ name, open }) => (
        <li key={name}>
          {open ? (
            <button
              type="button"
              title="이 화면을 열어 확인하기"
              className="h-6 rounded-[5px] border border-current px-2 hover:underline"
              onClick={() => onOpen(open)}
            >
              {name}
            </button>
          ) : (
            <span
              title="앱에서 직접 들어가 확인해 주세요"
              className="flex h-6 items-center rounded-[5px] border border-dashed border-current px-2"
            >
              {name}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** 고친 파일이나 토큰을 쓰는 화면. 눌러서 바뀐 모습을 볼 수 있다 */
export function Usage({
  screens,
  children,
  onOpen,
}: {
  screens: Array<AppScreen>
  children?: React.ReactNode
  onOpen: (path: string) => void
}) {
  const named = screens.filter((s) => !s.everywhere)
  return (
    <div className="flex flex-col gap-1.5 rounded-[5px] bg-[#f1e8ff] p-2 text-[#7a2ee6]">
      {children}
      {named.length < screens.length && (
        <p>앱 공통 요소가 보이는 모든 화면도 함께 바뀌어요.</p>
      )}
      {named.length > 0 && (
        <>
          <p>쓰는 화면 {named.length}개</p>
          <ScreenList screens={named} onOpen={onOpen} />
        </>
      )}
    </div>
  )
}

export function PrDialog({
  css,
  subjects,
  edits,
  tokens,
  base,
  snapshots,
  usage,
  shots,
  form,
  uploaded,
  onFormChange: setForm,
  onUpload,
  onOpenScreen,
  onOpenReview,
  onClose,
}: ShotSource & {
  subjects: Array<Subject>
  /** 창을 닫았다 열어도 쓰던 설명이 남도록 바깥에서 들고 있다 */
  form: PrForm
  onFormChange: (form: PrForm) => void
  /** 앞서 올린 PR */
  uploaded: UploadedPr | null
  onUpload: (pr: UploadedPr) => void
  onOpenScreen: (path: string) => void
  /** 바뀌는 곳 미리보기를 연다 */
  onOpenReview: () => void
  onClose: () => void
}) {
  /** 제목을 쓰는 동안의 글. 다 지우고 나가면 채워 둔 제목으로 돌아간다 */
  const [draft, setDraft] = React.useState<string | null>(null)
  const [checked, setChecked] = React.useState<PrVerdict | null>(null)
  const [error, setError] = React.useState("")
  /** 고친 뒤 깨진 곳. 다 재기 전에는 null */
  const [warnings, setWarnings] = React.useState<Array<string> | null>(null)
  /** 이 편집기에서 올릴 수 있는지. 확인하기 전에는 null */
  const [isReady, setReady] = React.useState<boolean | null>(null)
  const [password, setPassword] = React.useState("")
  const [isSending, setSending] = React.useState(false)
  const [failure, setFailure] = React.useState("")
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const items = React.useMemo(
    () => itemsOf(edits, tokens, base),
    [edits, tokens, base]
  )

  const now = changesKey({ edits, vars: tokens.vars })
  const isUploaded = uploaded?.changes === now
  const { status, error: statusError } = usePrStatus(
    uploaded?.number,
    uploaded?.sha
  )
  // 올린 것을 더 고쳤으면 그 PR을 바꾼다. 병합했거나 다른 것을 고쳤으면 새로 만든다
  const old =
    uploaded &&
    status?.state !== "merged" &&
    status?.state !== "closed" &&
    items.some(({ id }) => uploaded.ids.includes(id))
      ? uploaded
      : null

  React.useEffect(() => dialogRef.current?.showModal(), [])

  React.useEffect(() => {
    fetchReady()
      .then(({ ready }) => setReady(ready))
      .catch(() => setReady(false))
  }, [])

  const upload = async () => {
    setSending(true)
    setFailure("")
    try {
      const pr = await submitPr(
        {
          ...form,
          summary: form.summary || summaryOf(items),
          password,
          ...(old && { pr: { number: old.number, sha: old.sha } }),
        },
        { edits, vars: tokens.vars },
        items,
        warnings ?? []
      )
      onUpload({ ...pr, changes: now, ids: items.map(({ id }) => id) })
      dialogRef.current?.querySelector("[data-scroll]")?.scrollTo(0, 0)
    } catch (e) {
      setFailure(e instanceof Error ? e.message : String(e))
    }
    setSending(false)
  }

  React.useEffect(() => {
    let stale = false
    checkLayout(subjects, edits, tokens, snapshots)
      .catch(() => ["화면이 깨지는지 확인하지 못했어요"])
      .then((found) => !stale && setWarnings(found))
    return () => {
      stale = true
    }
  }, [subjects, edits, tokens, snapshots])

  React.useEffect(() => {
    if (!warnings) return
    let stale = false
    fetchVerdict({ edits, vars: tokens.vars }, items, warnings)
      .then((data) => {
        if (stale) return
        setChecked(data)
        setError("")
      })
      .catch((e: unknown) => {
        if (!stale) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      stale = true
    }
  }, [edits, tokens, items, warnings])

  const verdict = checked && VERDICT[checked.verdict]

  return (
    <dialog
      ref={dialogRef}
      aria-label="수정 PR 만들기"
      className="m-auto h-[90dvh] w-[min(760px,94vw)] flex-col rounded-xl bg-bg-neutral-weak text-[12px] leading-[18px] text-fg-neutral-bold shadow-xl backdrop:bg-black/40 open:flex"
      onClose={onClose}
    >
      <header className="flex shrink-0 items-center gap-4 border-b border-stroke-neutral-weak px-5 py-3">
        <h2 className="flex-1 text-[13px] font-semibold">수정 PR 만들기</h2>
        <button
          type="button"
          aria-label="닫기"
          className="flex size-7 items-center justify-center rounded-[5px] hover:bg-bg-neutral-solid"
          onClick={onClose}
        >
          <X className="size-4" />
        </button>
      </header>
      <div
        data-scroll
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5"
      >
        {isUploaded ? (
          <PrProgress
            url={uploaded.url}
            number={uploaded.number}
            status={status}
            error={statusError}
          />
        ) : (
          <>
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-[#ffe9e7] p-3 text-[#c02b1f]"
              >
                {error}
              </p>
            )}
            <div
              role="status"
              className={cn(
                "flex gap-3 rounded-lg p-4",
                verdict ? verdict.tone : "bg-bg-neutral-solid"
              )}
            >
              {verdict ? (
                <>
                  {checked.verdict === "pass" ? (
                    <Check className="size-5 shrink-0" />
                  ) : (
                    <TriangleAlert className="size-5 shrink-0" />
                  )}
                  <div>
                    <h3 className="text-[15px] leading-5 font-semibold">
                      {verdict.title}
                    </h3>
                    <p className="pt-1">{verdict.note}</p>
                    <ul className="pt-1">
                      {checked.reasons.map((reason) => (
                        <li key={reason}>• {reason}</li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <p>
                  {error ? "검사하지 못했어요." : "자동으로 검사하고 있어요…"}
                </p>
              )}
            </div>
            <section className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">무엇을 바꿨나요?</span>
                <input
                  type="text"
                  maxLength={SUMMARY_MAX}
                  className="h-9 rounded-lg border border-stroke-neutral-weak px-3 text-[13px] outline-none focus:border-[#0d99ff]"
                  value={draft ?? (form.summary || summaryOf(items))}
                  onChange={(e) => {
                    setDraft(e.target.value)
                    setForm({ ...form, summary: e.target.value.trim() })
                  }}
                  onBlur={() => setDraft(null)}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-semibold">왜 바꿨나요? (선택)</span>
                <input
                  type="text"
                  maxLength={120}
                  placeholder="예: 메뉴끼리 붙어 보여서"
                  className="h-9 rounded-lg border border-stroke-neutral-weak px-3 text-[13px] outline-none focus:border-[#0d99ff]"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.figma}
                  onChange={(e) =>
                    setForm({ ...form, figma: e.target.checked })
                  }
                />
                피그마 시안도 같은 값으로 바꿨어요
              </label>
            </section>
          </>
        )}
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="text-[15px] leading-6 font-semibold">
              바뀐 내용 {items.length}개
            </h3>
            <p className="text-fg-neutral-solid">
              화면 이름을 누르면 바뀐 모습을 바로 볼 수 있어요. 점선은 앱에서
              직접 들어가야 해요.
            </p>
          </div>
          <ol className="flex flex-col gap-6">
            {items.map(({ id, key, label, changes }, i) => {
              const subject = subjects.find((x) => x.id === id)
              const screens = usage[key] ?? []
              const found =
                subject &&
                findShots(
                  { id, key, subject },
                  { css, edits, tokens, base, snapshots, usage, shots }
                )
              return (
                <li
                  key={id}
                  className="flex flex-col gap-4 rounded-xl border border-stroke-neutral-subtle p-4"
                >
                  <div>
                    <p className="text-[15px] leading-6 font-semibold">
                      {i + 1}. {label}
                    </p>
                    <p className="text-fg-neutral-solid">
                      {changes.join(", ")}
                    </p>
                  </div>
                  {found && (
                    // 창이 너무 길어지지 않게 앱 화면은 하나만 보여준다
                    <ChangeShots
                      found={found}
                      max={1}
                      onOpenScreen={onOpenScreen}
                    />
                  )}
                  {found &&
                    !found.isDone &&
                    !found.systemUrl &&
                    found.opened.length === 0 && (
                      <p className="text-fg-neutral-solid">
                        쓰는 화면을 여는 중이에요…
                      </p>
                    )}
                  {found && found.opened.length > 1 && (
                    <button
                      type="button"
                      className="w-fit font-semibold text-[#0768ad] hover:underline"
                      onClick={onOpenReview}
                    >
                      나머지 화면 {found.opened.length - 1}개도 Before·After로
                      보기
                    </button>
                  )}
                  {screens.length > 0 && (
                    <Usage screens={screens} onOpen={onOpenScreen} />
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      </div>
      {!isUploaded && (
        <form
          className="flex shrink-0 flex-col gap-2 border-t border-stroke-neutral-weak px-5 py-3"
          onSubmit={(e) => {
            e.preventDefault()
            void upload()
          }}
        >
          {failure && (
            <p role="alert" className="text-right text-[#c02b1f]">
              {failure}
            </p>
          )}
          <div className="flex items-center justify-end gap-3">
            <p className="flex-1 text-fg-neutral-solid">
              {isReady === false
                ? "아직 올릴 수 없어요. 지금은 고쳐 보기만 할 수 있어요."
                : old &&
                  `앞서 올린 PR(#${old.number})을 지금 Changes에 있는 내용으로 바꿔요.`}
            </p>
            {isReady && (
              <input
                type="password"
                aria-label="팀 비밀번호"
                placeholder="팀 비밀번호"
                autoComplete="current-password"
                className="h-8 w-40 rounded-lg border border-stroke-neutral-weak px-3 outline-none focus:border-[#0d99ff]"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
            <button
              type="submit"
              disabled={
                !isReady ||
                !checked ||
                checked.verdict === "blocked" ||
                !password ||
                isSending
              }
              className="h-8 rounded-lg bg-[#0d99ff] px-4 font-semibold text-white disabled:opacity-40"
            >
              {isSending ? "올리는 중…" : "올리기"}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
