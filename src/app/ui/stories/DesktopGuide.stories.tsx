import { OverlayProvider } from "overlay-kit"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { DesktopGuide } from "@/widgets/desktop-guide"
import { BottomNav } from "@/widgets/bottom-nav"
import { ButtonCta } from "@/shared/ui/button-cta"
import { MobileLayout } from "@/shared/ui/mobile-layout"
import { Header } from "@/shared/ui/header"
import { showToast } from "@/shared/ui/toast"

function Preview({ albumDisabled = false }) {
  return (
    <OverlayProvider>
      <DesktopGuide
        bottomNav={
          <div className="fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),34px)] z-10">
            <BottomNav
              active="my-page"
              albumDisabled={albumDisabled}
              onGlobeClick={() => {}}
            />
          </div>
        }
      >
        <MobileLayout className="bg-bg-neutral-subtle">
          <Header title="마이페이지" icon={false} />
          <div className="px-4 pt-4">
            <ButtonCta
              onClick={() =>
                showToast({
                  message: "소중한 의견 감사드립니다!",
                  icon: "check",
                  className:
                    "bottom-[calc(max(env(safe-area-inset-bottom),34px)+91px)]",
                })
              }
            >
              피드백 완료 토스트 보기
            </ButtonCta>
          </div>
        </MobileLayout>
      </DesktopGuide>
    </OverlayProvider>
  )
}

const meta = {
  id: "ui-changes-phone-frame",
  title: "Figma 최신화/공통 UI 및 인터랙션/폰 프레임과 하단 내비",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

/** 2026-11-05~12-12 · #167 #172 #205. 데스크톱에서 가상 상태바, 홈 인디케이터, 내비 위 토스트를 확인한다. */
export const Frame: Story = { name: "데스크톱 폰 프레임과 토스트" }
export const AlbumDisabled: Story = {
  name: "앨범 비활성",
  args: { albumDisabled: true },
}
