import { createFileRoute } from "@tanstack/react-router"
import { PotStartPage } from "@/pages/pot-start/ui/PotStartPage"

// 초대 링크(/pot-start?inviteCode=xxx) 코드 — 영문+숫자 6자리 외 값은 무시하고 일반 진입
const INVITE_CODE_PATTERN = /^[a-z0-9]{6}$/i

export const Route = createFileRoute("/pot-start")({
  validateSearch: (search): { inviteCode?: string } => {
    // 숫자로만 된 코드는 라우터가 숫자로 넘긴다 — 문자열로 되돌린다
    const raw = search.inviteCode
    const code = typeof raw === "number" ? String(raw) : raw
    // 형식이 틀리면 키를 명시적으로 지운다 — {}만 돌려주면 원본 값이 그대로 남는다
    return {
      inviteCode:
        typeof code === "string" && INVITE_CODE_PATTERN.test(code)
          ? code
          : undefined,
    }
  },
  component: PotStartRoute,
})

function PotStartRoute() {
  const { inviteCode } = Route.useSearch()
  return <PotStartPage inviteCode={inviteCode} />
}
