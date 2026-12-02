import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { setPendingInviteCode } from "@/entities/travel-pot"
import { useTranslation } from "@/shared/lib/locale-context"
import { AppSplash } from "@/shared/ui/app-splash"
import { ctaVariants } from "@/shared/ui/button-cta"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"

/** SPEC-04 §2: 유효한 초대 링크의 iPhone 웹 진입에서만 앱 열기를 제안한다. */
export function InviteAppPrompt({
  inviteCode,
  children,
}: {
  inviteCode?: string
  children: ReactNode
}) {
  const t = useTranslation()
  const [decision, setDecision] = useState<"checking" | "prompt" | "web">(
    "checking"
  )

  useEffect(() => {
    // 로그인으로 이동하기 전에 보관한다. 참여 화면은 마운트 후 이 값을 소비한다.
    if (inviteCode && /^[a-z0-9]{6}$/i.test(inviteCode)) {
      setPendingInviteCode(inviteCode.toLowerCase())
    }
    const isIphoneWeb =
      /iPhone/.test(navigator.userAgent) &&
      !navigator.userAgent.includes("PinnnedApp")
    let dismissed = false
    try {
      dismissed =
        sessionStorage.getItem(`invite-app-prompt:${inviteCode}`) === "web"
    } catch {
      // 저장소가 차단되어도 현재 화면의 선택은 state로 유지한다.
    }
    setDecision(
      isIphoneWeb && /^[a-z0-9]{6}$/i.test(inviteCode ?? "") && !dismissed
        ? "prompt"
        : "web"
    )
  }, [inviteCode])

  function continueOnWeb() {
    try {
      sessionStorage.setItem(`invite-app-prompt:${inviteCode}`, "web")
    } catch {
      // 저장소 없이도 웹 참여를 계속할 수 있다.
    }
    setDecision("web")
  }

  if (decision === "web") return children
  return (
    <>
      <AppSplash />
      <Dialog
        open={decision === "prompt"}
        onOpenChange={(open) => !open && continueOnWeb()}
      >
        <DialogContent
          showCloseButton={false}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (event.target instanceof HTMLElement) event.target.focus()
          }}
          className="gap-4 rounded-[32px] p-4"
        >
          <DialogHeader className="gap-2.5 py-2 text-center">
            <DialogTitle className="text-h5-1 text-fg-neutral-bold">
              {t(
                "앱에서 초대에 참여해 보세요",
                "Join your invitation in the app"
              )}
            </DialogTitle>
            <DialogDescription className="text-b6 text-fg-neutral-subtle">
              {t(
                "초대 화면이 열리지 않으면 앱을 최신 버전으로 업데이트해 주세요.",
                "If the invitation doesn't open, update to the latest app version."
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <a
              className={ctaVariants()}
              href={`pinnned://pot-start?inviteCode=${encodeURIComponent(inviteCode?.toLowerCase() ?? "")}`}
            >
              {t("앱에서 열기", "Open in app")}
            </a>
            <a
              className={ctaVariants({ variant: "secondary" })}
              href="https://apps.apple.com/app/id6826485099"
            >
              {t("설치 / 업데이트", "Install / Update")}
            </a>
            <button
              type="button"
              className="min-h-11 text-b6 text-fg-neutral-subtle underline underline-offset-4"
              onClick={continueOnWeb}
            >
              {t("웹으로 계속하기", "Continue on web")}
            </button>
          </div>
          <p className="text-center text-b8 text-fg-neutral-subtle">
            {t(
              "설치 후에는 초대 링크를 다시 눌러 주세요.",
              "After installing, open the invitation link again."
            )}
          </p>
        </DialogContent>
      </Dialog>
    </>
  )
}
