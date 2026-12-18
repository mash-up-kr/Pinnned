import { AppPreview, PREVIEW_CODE } from "./app-preview"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Locale } from "@/shared/lib/locale"
import { PotJoinPage } from "@/pages/pot-join/ui/PotJoinPage"

function PotJoinPreview() {
  return <PotJoinPage initialCode={PREVIEW_CODE} />
}

function Preview({ language = "ko" as Locale }) {
  return (
    <AppPreview
      path="/pot-join"
      component={PotJoinPreview}
      language={language}
      options={{ authenticated: true, ios: true }}
    />
  )
}

const meta = {
  id: "ui-changes-invite-dialog",
  title: "Figma 최신화/팟 초대 및 티켓/iPhone 초대 팝업",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

/** 2026-12-02 · #194. 앱 열기, 설치·업데이트, 웹으로 계속하기. */
export const Korean: Story = { name: "한국어" }
export const English: Story = { name: "영어", args: { language: "en" } }
