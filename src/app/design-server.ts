import { createServerEntry } from "@tanstack/react-start/server-entry"
import { respond } from "virtual:design-server"

import server from "./server"

// 디자인 편집기 배포용 서버 엔트리. `vite --mode design`에서만 쓰인다.
// 목 데이터로 도는 화면의 오류가 운영 QA 기록에 섞이지 않게 한다
delete process.env.NOTION_TOKEN

export default createServerEntry({
  fetch: async (request, ...rest) => {
    const response =
      (await respond(request)) ?? (await server.fetch(request, ...rest))
    // 목 데이터로 도는 화면이 검색에 걸리지 않게 한다
    response.headers.set("X-Robots-Tag", "noindex")
    return response
  },
})
