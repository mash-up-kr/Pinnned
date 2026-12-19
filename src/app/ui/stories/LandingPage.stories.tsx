import { AppPreview } from "./app-preview"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Locale } from "@/shared/lib/locale"
import { LandingPage } from "@/pages/landing/ui/LandingPage"

function Preview({ ios = false, language = "ko" as Locale }) {
  return (
    <AppPreview
      path="/"
      component={LandingPage}
      language={language}
      options={{ ios }}
    />
  )
}

const meta = {
  id: "ui-changes-landing",
  title: "Figma 최신화/랜딩 및 로그인",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

/** 2026-10-27 · #156. iOS에선 Apple CTA를 표시한다. */
export const IOS: Story = { name: "iOS 로그인", args: { ios: true } }
export const OtherDevices: Story = { name: "기타 기기 로그인" }
/** 2026-11-29 · #188. 하단 언어 버튼으로 직접 전환할 수 있다. */
export const English: Story = {
  name: "영어 랜딩",
  args: { ios: true, language: "en" },
}
