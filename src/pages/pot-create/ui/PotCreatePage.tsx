import * as React from "react"
import { useRouter } from "@tanstack/react-router"
import { ArrowLeft, X } from "lucide-react"
import { useTranslation } from "@/shared/lib/locale-context"

import { ButtonCta } from "@/shared/ui/button-cta"
import { ButtonIcon } from "@/shared/ui/button-icon"
import { MobileLayout } from "@/shared/ui/mobile-layout"
import { TextField } from "@/shared/ui/text-field"
import { Tooltip } from "@/shared/ui/tooltip"
import { showToast } from "@/shared/ui/toast"
import { copyText } from "@/shared/ui/copy-text"
import { USE_MOCK } from "@/shared/api/client"
import { showToastWithMapTips } from "@/features/onboarding"
import {
  POT_CAPACITY,
  TicketCard,
  TicketPrintStage,
  inviteLinkFor,
  inviteQrValueFor,
  trackInviteShared,
  useCreateParty,
  usePotStore,
} from "@/entities/travel-pot"
import { useSessionStore } from "@/entities/user"

function CreatedStep({
  name,
  code,
  leaderName,
  onClose,
}: {
  name: string
  code: string
  leaderName: string
  onClose: () => void
}) {
  const t = useTranslation()
  // 시스템 공유 시트(카톡 등) 노출, 미지원 브라우저는 클립보드 복사로 폴백
  const share = async () => {
    const link = inviteLinkFor(code)
    // 데스크톱 등 Web Share API 미지원 환경 감지 (타입상으론 항상 존재)
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: link })
        trackInviteShared("share_sheet", "pot_created")
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError")) {
          showToast({
            message: t(
              "공유하지 못했어요. 다시 시도해 주세요.",
              "Couldn't share the invite. Please try again."
            ),
            icon: "alert",
            className: "bottom-[106px]",
          })
        }
      }
      return
    }
    await copyText(
      link,
      t("초대 링크가 복사됐어요", "Invite link copied"),
      "bottom-[106px]"
    )
    trackInviteShared("copy_link", "pot_created")
  }

  return (
    // 폼 → 완료 화면 교체가 한 프레임에 일어나 하단 CTA가 위로 '확' 튀어 보인다 — 화면째 페이드인
    <MobileLayout className="relative flex min-h-[var(--app-vh)] flex-col bg-bg-neutral-subtle">
      <div className="flex w-full items-center px-4 pt-[calc(var(--safe-top)_+_17px)] pb-[17px]">
        <ButtonIcon aria-label={t("닫기", "Close")} onClick={onClose}>
          <X />
        </ButtonIcon>
      </div>
      <main className="flex flex-1 flex-col">
        <h1 className="px-4 py-1 text-h3-1 text-fg-neutral-bold">
          {name}
          <br />
          {t("여행팟이 만들어졌어요!", "Your travel group is ready!")}
        </h1>
      </main>
      {/* 하단 고정 영역: 툴팁 32 + 간격 25 + CTA 56×2 + 간격 10 */}
      <TicketPrintStage bottomReserve={179} align="center">
        <TicketCard
          name={name}
          leaderName={leaderName}
          seatLabel="01"
          qrValue={inviteQrValueFor(code)}
          // 기울임은 등장 애니메이션 래퍼(TicketPrintStage)가 담당 — 카드는 정방향으로 인쇄
          className="pointer-events-auto rotate-none"
        >
          <p className="sr-only">
            {t("초대코드", "Invite code")}
            {code}
          </p>
          <div aria-hidden="true" className="flex gap-[6px]">
            {code
              .slice(0, 6)
              .split("")
              .map((char, i) => (
                <span
                  key={i}
                  className="flex h-[34px] w-[28px] items-center justify-center rounded-[8px] border border-neutral-200 bg-neutral-100 font-eng text-e3 text-neutral-900"
                >
                  {char}
                </span>
              ))}
          </div>
          <p className="text-h9 text-neutral-900">
            {t(
              "함께 여행할 친구들을 초대해 보세요!",
              "Invite friends to travel with you!"
            )}
          </p>
        </TicketCard>
      </TicketPrintStage>
      <div className="flex w-full flex-col items-center gap-[25px] px-4 pb-[max(env(safe-area-inset-bottom),34px)]">
        {/* 최대 인원 안내 — 첫 생성 후 상시 노출, 자동 사라짐 없음 (Figma 1374-173 #7-2) */}
        <Tooltip direction="bottom">
          {t(
            "최대 6명까지 함께할 수 있어요. (1/6)",
            "Up to 6 people can join. (1/6)"
          )}
        </Tooltip>
        <div className="flex w-full flex-col gap-[10px]">
          <ButtonCta onClick={share}>
            {t("초대코드 공유하기", "Share invite code")}
          </ButtonCta>
          <ButtonCta
            variant="secondary"
            className="shadow-[0px_0px_10px_0px_rgba(142,150,169,0.12)]"
            onClick={onClose}
          >
            {t("홈으로", "Back to home")}
          </ButtonCta>
        </div>
      </div>
    </MobileLayout>
  )
}

/** 여행팟 생성 페이지 — 이름 입력 → 티켓 완료 화면. (Figma 1893-12129, 완료 화면 2588-38543) */
export function PotCreatePage() {
  const t = useTranslation()
  const router = useRouter()
  const createPot = usePotStore((s) => s.createPot)
  const createPartyMutation = useCreateParty()
  const currentUser = useSessionStore((s) => s.currentUser)
  const [name, setName] = React.useState("")
  const [created, setCreated] = React.useState<{
    id: string
    name: string
    code: string
  } | null>(null)
  const createSubmitPendingRef = React.useRef(false)
  const [createSubmitPending, setCreateSubmitPending] = React.useState(false)

  // 완료 화면의 닫기·홈으로는 진입 지점(팟 목록 드롭다운/여행팟 시작 온보딩)과 무관하게 항상 지도로 이동.
  // replace — 팟 생성 플로우(이름 입력~완료) 전체를 히스토리에서 걷어내 뒤로가기가
  // 이 화면들로 되돌아가지 않고 바로 이전 맥락(로그인 유저와 동일)으로 향하게 한다
  const goToMap = () => router.navigate({ to: "/map-google", replace: true })
  // 이름 입력 화면의 뒤로가기는 실제 진입 지점(지도 드롭다운/여행팟 시작 온보딩)으로 돌아가야 하므로 history back 사용.
  // 가입 직후엔 카카오 로그인(외부 이동) 이후 전부 replace로 넘어와 되돌아갈 히스토리가 없어
  // back()이 무동작 — 팟 시작 화면으로 보낸다 (팟이 있으면 거기서 지도로 넘겨준다)
  const goBack = () => {
    if (router.history.canGoBack()) {
      router.history.back()
    } else {
      router.navigate({ to: "/pot-start", replace: true })
    }
  }

  const isCreating = createPartyMutation.isPending || createSubmitPending

  const handleCreate = async () => {
    const trimmedName = name.trim()
    if (!trimmedName || isCreating || createSubmitPendingRef.current) return
    createSubmitPendingRef.current = true
    setCreateSubmitPending(true)

    try {
      // 세션 유저를 생성자 멤버로 전달 — 새 팟에서도 내 슬롯이 인식되도록
      const pot = USE_MOCK
        ? createPot(trimmedName, {
            id: currentUser?.id ?? "me",
            nickname: currentUser?.nickname ?? t("나", "Me"),
            profileImageUrl: currentUser?.profileImageUrl ?? null,
          })
        : await createPartyMutation.mutateAsync(trimmedName)

      setCreated({ id: pot.id, name: pot.name, code: pot.inviteCode })
    } catch {
      showToast({
        message: t(
          "여행팟 생성에 실패했어요",
          "Couldn't create the travel group"
        ),
        icon: "alert",
      })
      createSubmitPendingRef.current = false
      setCreateSubmitPending(false)
    }
  }

  if (created) {
    return (
      <CreatedStep
        name={created.name}
        code={created.code}
        leaderName={currentUser?.nickname ?? t("나", "Me")}
        onClose={() => {
          goToMap()
          // 새 팟은 지도 안내 오버레이가 먼저 뜨는 첫 진입이라 기본 위치(하단 34) (Figma 3065-19291 #10).
          // 오버레이 등장에 맞춰 띄운다 — 먼저 뜨면 어색하다
          showToastWithMapTips(created.id, {
            message: t(
              `${created.name}에 참여했어요 (1/${POT_CAPACITY})`,
              `You joined ${created.name} (1/${POT_CAPACITY})`
            ),
            icon: "check",
          })
        }}
      />
    )
  }

  return (
    <MobileLayout className="flex min-h-[var(--app-vh)] flex-col bg-bg-neutral-subtle">
      <div className="flex w-full items-center px-4 pt-[calc(var(--safe-top)_+_17px)] pb-[17px]">
        <ButtonIcon aria-label={t("뒤로 가기", "Go back")} onClick={goBack}>
          <ArrowLeft />
        </ButtonIcon>
      </div>
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault()
          void handleCreate()
        }}
      >
        <main className="flex flex-1 flex-col gap-6 px-4">
          <h1 className="text-h3-1 text-fg-neutral-bold">
            {t("새로운 팟 이름을", "Choose a name")}
            <br />
            {t("정해 주세요", "for your new group")}
          </h1>
          <TextField
            label={t("여행팟 이름", "Travel group name")}
            placeholder={t(
              "우리 팟의 이름을 입력해주세요.",
              "Enter your group name."
            )}
            value={name}
            disabled={isCreating}
            onChange={(e) => setName(e.target.value)}
          />
        </main>
        <div className="w-full px-4 pb-[max(env(safe-area-inset-bottom),34px)]">
          <ButtonCta
            type="button"
            disabled={!name.trim() || isCreating}
            aria-busy={isCreating}
            onClick={() => void handleCreate()}
          >
            {isCreating
              ? t("생성 중...", "Creating…")
              : t("팟 만들기", "Create group")}
          </ButtonCta>
        </div>
      </form>
    </MobileLayout>
  )
}
