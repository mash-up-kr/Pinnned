import { useState } from "react"
import { OverlayProvider } from "overlay-kit"

import type { ReactNode } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"

import { BottomNav } from "@/widgets/bottom-nav"
import { ButtonCta } from "@/shared/ui/button-cta"
import { copyText } from "@/shared/ui/copy-text"
import { Header } from "@/shared/ui/header"
import { QueryFeedback } from "@/shared/ui/query-feedback"
import { showToast } from "@/shared/ui/toast"

function Screen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[var(--app-vh)] flex-col bg-bg-neutral-subtle">
      <Header title={title} />
      <main className="flex flex-1 flex-col justify-center gap-4 px-4">
        {children}
      </main>
    </div>
  )
}

function AlbumFeedback({
  empty,
  pending,
}: {
  empty?: boolean
  pending?: boolean
}) {
  const [retrying, setRetrying] = useState(Boolean(pending))
  return (
    <Screen title="여행 앨범">
      <QueryFeedback
        message={
          empty
            ? "아직 여행 기록이 없어요. 지도에 첫 기록을 남겨 보세요."
            : "사진을 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요."
        }
        actionLabel={empty ? "지도에 기록하기" : undefined}
        pending={retrying}
        onAction={() => {
          if (empty) return
          setRetrying(true)
          window.setTimeout(() => setRetrying(false), 1400)
        }}
      />
    </Screen>
  )
}

function Alerts() {
  const aboveTabs = "bottom-[calc(max(env(safe-area-inset-bottom),34px)+91px)]"
  return (
    <Screen title="마이페이지">
      <ButtonCta
        onClick={() =>
          void copyText("abc123", "초대코드가 복사됐어요", aboveTabs)
        }
      >
        초대코드 복사
      </ButtonCta>
      <ButtonCta
        variant="secondary"
        onClick={() =>
          showToast({
            message:
              "사진을 불러오지 못했어요. 인터넷 연결 상태를 확인하고 다시 시도해 주세요.",
            icon: "alert",
            className: aboveTabs,
          })
        }
      >
        긴 오류 안내 보기
      </ButtonCta>
      <ButtonCta
        variant="secondary"
        onClick={() => {
          const toast = {
            message: "초대코드가 복사됐어요",
            className: aboveTabs,
          }
          showToast(toast)
          showToast(toast)
        }}
      >
        같은 알림 두 번 호출
      </ButtonCta>
      <div className="fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),34px)]">
        <BottomNav active="my-page" />
      </div>
    </Screen>
  )
}

const screens = {
  "album-error": <AlbumFeedback />,
  "album-retrying": <AlbumFeedback pending />,
  "album-empty": <AlbumFeedback empty />,
  alerts: <Alerts />,
}
type ScreenId = keyof typeof screens

function MobilePreview({
  story,
  screen,
}: {
  story?: string
  screen?: ScreenId
}) {
  const url = new URL("iframe.html", window.location.href)
  const insidePreview = new URLSearchParams(window.location.search).has(
    "mobile-screen"
  )
  if (insidePreview && screen) {
    return <OverlayProvider>{screens[screen]}</OverlayProvider>
  }

  url.searchParams.set("id", story ?? `ui-changes-mobile--${screen}`)
  url.searchParams.set("viewMode", "story")
  if (screen) url.searchParams.set("mobile-screen", "1")
  return (
    <iframe
      title="모바일 UI 미리보기"
      src={url.toString()}
      className="mx-auto block h-[min(812px,var(--app-vh))] w-full max-w-[375px] border-0 bg-bg-neutral-subtle"
    />
  )
}

const meta = {
  id: "ui-changes-mobile",
  title: "Figma 최신화/공통 UI 및 인터랙션/모바일 미리보기",
  component: MobilePreview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof MobilePreview>
export default meta
type Story = StoryObj<typeof meta>

export const AlbumError: Story = {
  name: "앨범 조회 오류",
  args: { screen: "album-error" },
}
export const AlbumRetrying: Story = {
  name: "앨범 재시도 중",
  args: { screen: "album-retrying" },
}
export const AlbumEmpty: Story = {
  name: "앨범 빈 상태",
  args: { screen: "album-empty" },
}
export const AlertsStory: Story = {
  name: "복사와 하단 탭 위 토스트",
  args: { screen: "alerts", story: "ui-changes-mobile--alerts-story" },
}
export const Joining: Story = {
  name: "팟 참여 처리 중",
  args: { story: "ui-changes-ticket--pending" },
}
export const EnglishLanding: Story = {
  name: "영어 랜딩",
  args: { story: "ui-changes-landing--english" },
}
export const LandingLanguage: Story = {
  name: "첫 로그인 화면 언어 선택",
  args: { story: "ui-changes-landing--ios" },
}
export const MyPageLanguage: Story = {
  name: "마이페이지 언어 선택",
  args: { story: "ui-changes-my-page--default" },
}
export const EnglishFeedback: Story = {
  name: "영어 피드백",
  args: { story: "ui-changes-feedback--english" },
}
export const EnglishBlocked: Story = {
  name: "영어 차단 목록",
  args: { story: "ui-changes-blocked-users--english" },
}
export const EnglishTicket: Story = {
  name: "영어 참여 티켓",
  args: { story: "ui-changes-ticket--english" },
}
