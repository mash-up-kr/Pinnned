import { OverlayProvider } from "overlay-kit"
import { userEvent, within } from "storybook/test"
import { useEffect } from "react"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { openPhotoViewer } from "@/features/photo-gallery"
import { useSessionStore } from "@/entities/user"
import { ButtonCta } from "@/shared/ui/button-cta"

const account = {
  id: "storybook-photo-review",
  nickname: "우두머리",
  profileImageUrl: null,
}

function Preview({ own = false }) {
  useEffect(() => {
    const previous = useSessionStore.getState()
    const previousLanguage = document.documentElement.lang
    document.documentElement.lang = "ko"
    const key = `pinnned-blocked-authors:${account.id}`
    localStorage.removeItem(key)
    useSessionStore.getState().login(account)
    return () => {
      document.documentElement.lang = previousLanguage
      localStorage.removeItem(key)
      useSessionStore.setState({
        currentUser: previous.currentUser,
        isAuthenticated: previous.isAuthenticated,
      })
    }
  }, [])
  return (
    <OverlayProvider>
      <ButtonCta
        className="w-auto"
        onClick={() =>
          openPhotoViewer({
            photos: [
              {
                id: "preview-photo",
                imageUrl: "/og-image.jpg",
                comment: "함께 남긴 여행 기록",
                reportTarget: { tripId: "preview-trip" },
                uploader: {
                  id: own ? account.id : "storybook-other-author",
                  nickname: own ? account.nickname : "서연",
                  profileImageUrl: null,
                  isMe: own,
                },
              },
            ],
            onEdit: () => {},
            onDelete: () => {},
          })
        }
      >
        사진 열기
      </ButtonCta>
    </OverlayProvider>
  )
}

const meta = {
  id: "ui-changes-photo-menu",
  title: "Figma 최신화/사진 신고 및 차단/사진 더보기",
  component: Preview,
} satisfies Meta<typeof Preview>
export default meta
type Story = StoryObj<typeof meta>

const openMenu: NonNullable<Story["play"]> = async ({ canvasElement }) => {
  await userEvent.click(
    within(canvasElement).getByRole("button", { name: "사진 열기" })
  )
  const screen = within(canvasElement.ownerDocument.body)
  await userEvent.click(await screen.findByRole("button", { name: "더보기" }))
}

/** 2026-11-06 · #168. 본인 사진은 수정·삭제를 표시한다. */
export const Own: Story = {
  name: "내 기록 메뉴",
  args: { own: true },
  play: openMenu,
}
export const Other: Story = { name: "다른 사람 기록 메뉴", play: openMenu }
export const Block: Story = {
  name: "차단 확인 팝업",
  play: async (context) => {
    await openMenu(context)
    const screen = within(context.canvasElement.ownerDocument.body)
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "차단하기" })
    )
  },
}
