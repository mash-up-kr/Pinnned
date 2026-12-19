import { userEvent, within } from "storybook/test"
import { AppPreview } from "./app-preview"
import type { Meta, StoryObj } from "@storybook/react-vite"
import type { Locale } from "@/shared/lib/locale"
import { MyFeedbackPage } from "@/pages/my-page/ui/MyFeedbackPage"

function Preview({
  outcome = "success",
  language = "ko",
}: {
  outcome?: "success" | "failure" | "pending"
  language?: Locale
}) {
  return (
    <AppPreview
      path="/my-page/feedback"
      component={MyFeedbackPage}
      language={language}
      options={{ authenticated: true, outcome }}
    />
  )
}

const meta = {
  id: "ui-changes-feedback",
  title: "Figma 최신화/마이페이지 및 피드백/피드백 작성",
  component: Preview,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

const fillDraft: NonNullable<Story["play"]> = async ({ canvasElement }) => {
  const canvas = within(canvasElement)
  await userEvent.click(await canvas.findByRole("button", { name: "4점" }))
  await userEvent.type(
    canvas.getByRole("textbox"),
    "지도에서 여행을 다시 볼 수 있어 좋았어요."
  )
}

/** 2026-11-05 · #167. 별점, 5,000자 입력, 하단 CTA. */
export const Form: Story = { name: "기본 작성 폼" }
export const English: Story = { name: "영어", args: { language: "en" } }
/** Figma 4200-19654. 작성 중 뒤로 가면 초안을 버릴지 묻는다. */
export const Discard: Story = {
  name: "작성 취소 팝업",
  play: async (context) => {
    await fillDraft(context)
    await userEvent.click(
      within(context.canvasElement).getByRole("button", { name: "뒤로 가기" })
    )
  },
}
export const Pending: Story = {
  name: "전송 중",
  args: { outcome: "pending" },
  play: async (context) => {
    await fillDraft(context)
    await userEvent.click(
      within(context.canvasElement).getByRole("button", {
        name: "피드백 보내기",
      })
    )
  },
}
export const Success: Story = { name: "전송 성공", play: Pending.play }
export const Failure: Story = {
  name: "전송 실패",
  args: { outcome: "failure" },
  play: Pending.play,
}
