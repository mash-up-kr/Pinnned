import * as React from "react"
import { Check, GitPullRequest, TriangleAlert, X } from "lucide-react"

import { fetchPreview, itemsOf } from "../model/pr"
import { Comparison, checkLayout } from "./Comparison"
import type { Edit } from "../model/edits"
import type { AppScreen, PrForm, PrPreview } from "../model/pr"
import type { DesignTokens } from "../model/tokens"
import type { Snapshot, Subject } from "./Comparison"
import { cn } from "@/shared/lib/utils"

const STEPS = ["변경 확인", "설명 쓰기", "자동 검사", "PR 미리보기"]
const REVIEWER = "2YH02"

const VERDICT = {
  pass: {
    title: "스타일 값만 바뀌었어요",
    note: "안전한 수정이에요. FE가 한 번 보고 반영해요.",
    tone: "bg-[#e6f7ec] text-[#0a7a35]",
  },
  review: {
    title: "올릴 수 있지만 FE 확인이 필요해요",
    note: "아래 이유로 FE가 꼼꼼히 본 뒤 반영해요.",
    tone: "bg-[#fff4d9] text-[#8a5a00]",
  },
  blocked: {
    title: "여기서 고칠 수 있는 범위를 넘었어요",
    note: "올릴 수 없어요. FE에게 요청해 주세요.",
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

function Diff({ files }: { files: PrPreview["files"] }) {
  return files.map(({ path, diff }) => (
    <div
      key={path}
      className="mb-3 overflow-hidden rounded-lg border border-stroke-neutral-weak last:mb-0"
    >
      <p className="border-b border-stroke-neutral-weak bg-bg-neutral-solid px-3 py-2 font-mono">
        {path}
      </p>
      <pre className="py-1 font-mono break-words whitespace-pre-wrap">
        {diff.map((line, i) => (
          <div
            key={i}
            className={cn(
              "px-3",
              line.startsWith("+") && "bg-[#e6f7ec]",
              line.startsWith("-") && "bg-[#ffe9e7]",
              line.startsWith("@@") && "text-fg-neutral-solid"
            )}
          >
            {line}
          </div>
        ))}
      </pre>
    </div>
  ))
}

/** PR 본문(마크다운)에서 우리가 쓰는 제목·목록·표만 그린다. */
function Body({
  body,
  screenshots,
}: {
  body: string
  screenshots: React.ReactNode
}) {
  return body
    .split(/^## /m)
    .filter(Boolean)
    .map((section) => {
      const [title, ...lines] = section.split("\n")
      return (
        <section key={title} className="flex flex-col gap-1.5">
          <h4 className="border-b border-stroke-neutral-weak pb-1 text-[15px] leading-6 font-semibold">
            {title}
          </h4>
          {lines
            .filter((l) => /^\s*- /.test(l))
            .map((l, i) => (
              <p
                key={i}
                className={cn(
                  l.startsWith(" ") ? "pl-7" : "pl-3",
                  l.includes("**") && "font-semibold"
                )}
              >
                • {l.replace(/^\s*- /, "").replaceAll("**", "")}
              </p>
            ))}
          {title.includes("스크린샷") && screenshots}
        </section>
      )
    })
}

export function PrDialog({
  subjects,
  edits,
  tokens,
  base,
  snapshots,
  form,
  onFormChange: setForm,
  onOpenScreen,
  onClose,
}: {
  subjects: Array<Subject>
  edits: Array<Edit>
  tokens: DesignTokens
  /** 고치기 전 토큰 */
  base: DesignTokens
  snapshots: Record<string, Snapshot>
  /** 창을 닫았다 열어도 쓰던 설명이 남도록 바깥에서 들고 있다 */
  form: PrForm
  onFormChange: (form: PrForm) => void
  onOpenScreen: (path: string) => void
  onClose: () => void
}) {
  const [step, setStep] = React.useState(0)
  const [preview, setPreview] = React.useState<PrPreview | null>(null)
  const [error, setError] = React.useState("")
  /** 고친 뒤 깨진 곳. 다 재기 전에는 null */
  const [warnings, setWarnings] = React.useState<Array<string> | null>(null)
  const dialogRef = React.useRef<HTMLDialogElement>(null)
  const items = React.useMemo(
    () => itemsOf(edits, tokens, base),
    [edits, tokens, base]
  )

  React.useEffect(() => dialogRef.current?.showModal(), [])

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
    fetchPreview({ edits, vars: tokens.vars }, items, form, warnings)
      .then((data) => {
        if (stale) return
        setPreview(data)
        setError("")
      })
      .catch((e: unknown) => {
        if (!stale) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      stale = true
    }
  }, [edits, tokens, items, form, warnings])

  const comparison = (
    <Comparison
      subjects={subjects}
      edits={edits}
      tokens={tokens}
      snapshots={snapshots}
    />
  )
  const canNext =
    preview !== null &&
    !error &&
    (step !== 1 || form.summary.trim() !== "") &&
    (step !== 2 || preview.verdict !== "blocked")

  const pages = [
    () => (
      <>
        <h3 className="text-[15px] leading-6 font-semibold">
          이렇게 바뀌어요. 맞는지 확인해 주세요.
        </h3>
        <p className="text-fg-neutral-solid">
          화면 이름을 누르면 바뀐 모습을 바로 볼 수 있어요. 점선은 앱에서 직접
          들어가야 해요.
        </p>
        <ul className="flex flex-col gap-3">
          {items.map(({ id, key, label, changes }) => {
            const screens = preview?.screens[key] ?? []
            return (
              <li
                key={id}
                className="flex flex-col gap-2 rounded-lg border border-stroke-neutral-weak p-3"
              >
                <div>
                  <p className="font-semibold">{label}</p>
                  <p className="text-fg-neutral-solid">{changes.join(", ")}</p>
                </div>
                {screens.length > 0 && (
                  <Usage screens={screens} onOpen={onOpenScreen} />
                )}
              </li>
            )
          })}
        </ul>
        {comparison}
      </>
    ),
    () => (
      <>
        <h3 className="text-[15px] leading-6 font-semibold">
          무엇을 바꿨는지 한 줄로 적어 주세요.
        </h3>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">무엇을 바꿨나요?</span>
          <input
            type="text"
            maxLength={60}
            placeholder="예: 마이페이지 메뉴 간격 넓힘"
            className="h-9 rounded-lg border border-stroke-neutral-weak px-3 text-[13px] outline-none focus:border-[#0d99ff]"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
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
            onChange={(e) => setForm({ ...form, figma: e.target.checked })}
          />
          피그마 시안도 같은 값으로 바꿨어요
        </label>
      </>
    ),
    () =>
      preview && (
        <>
          <div
            className={cn(
              "flex gap-3 rounded-lg p-4",
              VERDICT[preview.verdict].tone
            )}
          >
            {preview.verdict === "pass" ? (
              <Check className="size-5 shrink-0" />
            ) : (
              <TriangleAlert className="size-5 shrink-0" />
            )}
            <div>
              <h3 className="text-[15px] leading-5 font-semibold">
                {VERDICT[preview.verdict].title}
              </h3>
              <p className="pt-1">{VERDICT[preview.verdict].note}</p>
              <ul className="pt-1">
                {preview.reasons.map((reason) => (
                  <li key={reason}>• {reason}</li>
                ))}
              </ul>
            </div>
          </div>
          <div>
            <h3 className="pb-2 font-semibold">실제로 바뀌는 코드</h3>
            <Diff files={preview.files} />
          </div>
        </>
      ),
    () =>
      preview && (
        <>
          <div className="rounded-lg bg-[#e5f4ff] p-3 text-[#0768ad]">
            <p className="font-semibold">
              미리보기예요. 아직 실제로 올라가지 않아요.
            </p>
            <p>
              올리면 GitHub에 아래처럼 만들어져요. 스크린샷은 올릴 때 자동으로
              첨부돼요.
            </p>
          </div>
          <article className="flex flex-col gap-4 rounded-lg border border-stroke-neutral-weak p-5">
            <header className="flex flex-col gap-2 border-b border-stroke-neutral-weak pb-3">
              <h3 className="text-[18px] leading-7 font-semibold">
                {preview.title}
              </h3>
              <p className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 rounded-full bg-[#1f883d] px-2.5 py-1 font-semibold text-white">
                  <GitPullRequest className="size-3.5" /> Open
                </span>
                <code className="rounded bg-[#e5f4ff] px-1.5 text-[#0768ad]">
                  {preview.base}
                </code>
                ←
                <code className="rounded bg-[#e5f4ff] px-1.5 text-[#0768ad]">
                  {preview.branch}
                </code>
                <span className="text-fg-neutral-solid">
                  Reviewer {REVIEWER}
                </span>
              </p>
            </header>
            <Body body={preview.body} screenshots={comparison} />
            <section className="flex flex-col gap-2">
              <h4 className="text-[15px] leading-6 font-semibold">
                Files changed {preview.files.length}
              </h4>
              <Diff files={preview.files} />
            </section>
          </article>
          <section>
            <h3 className="pb-1 font-semibold">올린 다음에는</h3>
            <ol className="list-decimal pl-4">
              <li>FE가 PR을 확인하고 머지해요.</li>
              <li>dev.pinnned.co.kr에 반영돼요.</li>
              <li>다음 배포 때 실제 서비스에 나가요.</li>
            </ol>
          </section>
        </>
      ),
  ]

  return (
    <dialog
      ref={dialogRef}
      aria-label="수정 PR 올리기"
      className="m-auto h-[90dvh] w-[min(760px,94vw)] flex-col rounded-xl bg-bg-neutral-weak text-[12px] leading-[18px] text-fg-neutral-bold shadow-xl backdrop:bg-black/40 open:flex"
      onClose={onClose}
    >
      <header className="flex shrink-0 items-center gap-4 border-b border-stroke-neutral-weak px-5 py-3">
        <ol className="flex flex-1 gap-4">
          {STEPS.map((name, i) => (
            <li
              key={name}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "flex items-center gap-1.5",
                i === step ? "font-semibold" : "text-fg-neutral-solid"
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full",
                  i <= step ? "bg-[#0d99ff] text-white" : "bg-bg-neutral-solid"
                )}
              >
                {i + 1}
              </span>
              {name}
            </li>
          ))}
        </ol>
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
        key={step}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5"
      >
        {warnings && warnings.length > 0 && step === 0 && (
          <div
            role="alert"
            className={cn("rounded-lg p-3", VERDICT.review.tone)}
          >
            <p className="font-semibold">화면을 다시 확인해 주세요.</p>
            {warnings.map((warning) => (
              <p key={warning}>• {warning}</p>
            ))}
          </div>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-[#ffe9e7] p-3 text-[#c02b1f]"
          >
            {error}
          </p>
        )}
        {pages[step]()}
      </div>
      <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-stroke-neutral-weak px-5 py-3">
        {step > 0 && (
          <button
            type="button"
            className="h-8 rounded-lg border border-stroke-neutral-weak px-4 hover:bg-bg-neutral-solid"
            onClick={() => setStep(step - 1)}
          >
            이전
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            disabled={!canNext}
            className="h-8 rounded-lg bg-[#0d99ff] px-4 font-semibold text-white disabled:opacity-40"
            onClick={() => setStep(step + 1)}
          >
            다음
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="h-8 rounded-lg bg-[#0d99ff] px-4 font-semibold text-white disabled:opacity-40"
          >
            수정 PR 올리기 (준비 중)
          </button>
        )}
      </footer>
    </dialog>
  )
}
