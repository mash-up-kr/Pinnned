import * as React from "react"
import { createFileRoute, notFound } from "@tanstack/react-router"

// 디자이너용 화면 편집기. `vite --mode design`에서만 열리고, 운영 빌드에는 코드가 들어가지 않는다.
function DesignRoute() {
  const [Editor, setEditor] = React.useState<React.ComponentType | null>(null)
  // 편집기는 iframe·localStorage를 바로 쓰므로 서버에서 그리지 않고 브라우저에서만 불러온다
  React.useEffect(() => {
    if (import.meta.env.MODE !== "design") return
    void import("@/app/ui/DesignEditor").then((m) => setEditor(() => m.default))
  }, [])
  return Editor && <Editor />
}

export const Route = createFileRoute("/design")({
  beforeLoad: () => {
    if (import.meta.env.MODE !== "design") throw notFound()
  },
  component: DesignRoute,
})
