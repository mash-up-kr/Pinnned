import * as React from "react"
import type { ReactNode } from "react"
import { setPendingInviteCode } from "@/entities/travel-pot"
import { useTranslation } from "@/shared/lib/locale-context"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/shared/ui/dialog"

/** iPhone 웹의 초대 진입에서만 앱 열기를 제안한다. 인증 이동보다 먼저 표시한다. */
export function InviteAppGate({
  inviteCode,
  children,
}: {
  inviteCode?: string
  children: ReactNode
}) {
  const t = useTranslation()
  const [invitePrompt, setInvitePrompt] = React.useState<
    "checking" | "open" | "continue"
  >("checking")
  const [appOpenAttempted, setAppOpenAttempted] = React.useState(false)

  React.useEffect(() => {
    if (inviteCode) setPendingInviteCode(inviteCode)
    let dismissed = false
    try {
      dismissed =
        sessionStorage.getItem("pinnned:invite-app-prompt-dismissed") === "1"
    } catch {
      /* Storage can be unavailable in private browsers. */
    }
    const isIPhoneBrowser =
      /iPhone/i.test(navigator.userAgent) &&
      !/PinnnedApp/i.test(navigator.userAgent) &&
      !("ReactNativeWebView" in window)
    setInvitePrompt(
      inviteCode && isIPhoneBrowser && !dismissed ? "open" : "continue"
    )
  }, [inviteCode])

  const continueOnWeb = () => {
    try {
      sessionStorage.setItem("pinnned:invite-app-prompt-dismissed", "1")
    } catch {
      /* Continue even when browser storage is unavailable. */
    }
    setInvitePrompt("continue")
  }

  return (
    <>
      {invitePrompt === "continue" && children}
      <Dialog
        open={invitePrompt === "open"}
        onOpenChange={(open) => {
          if (!open) continueOnWeb()
        }}
      >
        <DialogContent>
          <div className="flex flex-col gap-3 pr-6">
            <DialogTitle>
              {t("Pinnned 앱에서 볼까요?", "Open in Pinnned?")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "앱에서 초대받은 여행팟을 확인해 보세요.",
                "View your travel group invitation in the app."
              )}
            </DialogDescription>
          </div>
          <div className="flex flex-col gap-3">
            <Button asChild size="xl" radius="full">
              <a
                href={`https://www.pinnned.co.kr/pot-start?inviteCode=${encodeURIComponent(inviteCode ?? "")}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  // 새 탭이 웹으로 열려도 팝업을 반복하지 않는다.
                  try {
                    sessionStorage.setItem(
                      "pinnned:invite-app-prompt-dismissed",
                      "1"
                    )
                  } catch {
                    /* The link still works without browser storage. */
                  }
                  setAppOpenAttempted(true)
                }}
              >
                {t("앱에서 보기", "Open in app")}
              </a>
            </Button>
            <Button
              variant="secondary"
              size="xl"
              radius="full"
              onClick={continueOnWeb}
            >
              {t("웹으로 계속하기", "Continue on web")}
            </Button>
            {appOpenAttempted && (
              <p role="status" className="text-b8 text-fg-neutral-subtle">
                {t(
                  "앱이 열리지 않으면 브라우저 메뉴에서 외부 브라우저로 열어주세요. 앱이 없다면 웹으로 계속할 수 있어요.",
                  "If the app does not open, use your browser menu to open in an external browser. You can also continue on the web without the app."
                )}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
