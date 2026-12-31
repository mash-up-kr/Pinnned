import * as React from "react"
import { Check, Circle, Loader2, Minus, X } from "lucide-react"

import { fetchStatus, overallOf } from "../model/pr"
import type { PrStatus, PrStep } from "../model/pr"
import { cn } from "@/shared/lib/utils"

/** 검사가 도는 동안과, 다 끝나고 FE를 기다리는 동안 다시 묻는 간격 */
const POLL = 5000
const POLL_IDLE = 30000

/** 올린 PR의 상태를 계속 읽는다. 병합하거나 닫으면 멈춘다 */
export function usePrStatus(number: number | undefined, sha?: string) {
  const [found, setFound] = React.useState<{
    key: string
    status: PrStatus
  } | null>(null)
  const [error, setError] = React.useState("")
  const key = `${number}:${sha}`
  React.useEffect(() => {
    if (number === undefined) return
    let timer = 0
    let stale = false
    const ask = async () => {
      let delay = POLL
      try {
        const status = await fetchStatus(number)
        if (stale) return
        setFound({ key, status })
        setError("")
        if (status.state !== "open") return
        if (overallOf(status) !== "running") delay = POLL_IDLE
      } catch (e) {
        if (stale) return
        setError(e instanceof Error ? e.message : String(e))
      }
      timer = window.setTimeout(() => void ask(), delay)
    }
    void ask()
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [number, key])
  // 다시 올린 직후에 앞 커밋의 결과를 보여주지 않는다
  return { status: found?.key === key ? found.status : null, error }
}

const TEXT = {
  running: {
    title: "올렸어요. 검사하고 있어요",
    note: "보통 1~2분 걸려요. 창을 닫아도 검사는 계속돼요.",
    tone: "bg-bg-neutral-solid",
  },
  passed: {
    title: "검사를 통과했어요",
    note: "FE가 확인하면 반영돼요.",
    tone: "bg-[#e6f7ec] text-[#0a7a35]",
  },
  failed: {
    title: "통과하지 못한 검사가 있어요",
    note: "더 할 일은 없어요. FE가 원인을 보고 알려줘요.",
    tone: "bg-[#fff4d9] text-[#8a5a00]",
  },
  merged: {
    title: "FE가 확인하고 합쳤어요",
    note: "다음 배포 때 서비스에 나가요. 새로 고치려면 먼저 Changes에서 Reset all을 눌러 주세요.",
    tone: "bg-[#e6f7ec] text-[#0a7a35]",
  },
  closed: {
    title: "반영하지 않고 닫은 PR이에요",
    note: "까닭은 GitHub에서 보거나 FE에게 물어봐 주세요.",
    tone: "bg-bg-neutral-solid",
  },
}

const STEP = {
  waiting: { icon: Circle, text: "기다리는 중", tone: "text-fg-neutral-solid" },
  running: {
    icon: Loader2,
    text: "진행 중",
    tone: "text-[#0768ad] [&>svg]:animate-spin",
  },
  done: { icon: Check, text: "완료", tone: "text-[#0a7a35]" },
  failed: { icon: X, text: "실패", tone: "text-[#c02b1f]" },
  skipped: { icon: Minus, text: "하지 않음", tone: "text-fg-neutral-solid" },
}

const lengthOf = (ms: number) => {
  const all = Math.max(0, Math.round(ms / 1000))
  const min = Math.floor(all / 60)
  return min > 0 ? `${min}분 ${all % 60}초` : `${all}초`
}

function Step({ step, now }: { step: PrStep; now: number }) {
  const { icon: Icon, text, tone } = STEP[step.state]
  const end = step.finishedAt ? Date.parse(step.finishedAt) : now
  const isTimed = step.startedAt && ["running", "done"].includes(step.state)
  return (
    <li className="flex items-center gap-2 px-4 py-2.5">
      <span className={cn("flex", tone)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="flex-1">{step.name}</span>
      <span className="text-fg-neutral-solid tabular-nums">
        {text}
        {isTimed && ` · ${lengthOf(end - Date.parse(step.startedAt ?? ""))}`}
      </span>
    </li>
  )
}

/** 올린 PR에서 실제로 도는 검사를 보여준다 */
export function PrProgress({
  url,
  number,
  status,
  error,
}: {
  url: string
  number: number
  status: PrStatus | null
  error: string
}) {
  const [now, setNow] = React.useState(Date.now)
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const overall = status ? overallOf(status) : "running"
  const { title, note, tone } = TEXT[overall]
  const steps: Array<PrStep> = [
    ...(status?.steps ?? []),
    {
      name: "FE 확인",
      state: overall === "merged" ? "done" : "waiting",
      startedAt: null,
      finishedAt: null,
    },
  ]
  return (
    <section className="flex flex-col gap-3">
      <div
        role="status"
        className={cn("flex items-start gap-3 rounded-lg p-4", tone)}
      >
        <div className="flex-1">
          <h3 className="text-[15px] leading-5 font-semibold">{title}</h3>
          <p className="pt-1">{note}</p>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 font-semibold underline-offset-2 hover:underline"
        >
          GitHub에서 보기 (#{number})
        </a>
      </div>
      {error && (
        <p role="alert" className="text-[#c02b1f]">
          지금 상태를 읽지 못했어요. 잠시 뒤 다시 읽을게요.
        </p>
      )}
      {status ? (
        overall !== "closed" && (
          <ul
            aria-label="검사"
            className="divide-y divide-stroke-neutral-weak rounded-lg border border-stroke-neutral-weak"
          >
            {steps.map((step) => (
              <Step key={step.name} step={step} now={now} />
            ))}
          </ul>
        )
      ) : (
        <p className="text-fg-neutral-solid">검사 상태를 읽고 있어요…</p>
      )}
    </section>
  )
}
