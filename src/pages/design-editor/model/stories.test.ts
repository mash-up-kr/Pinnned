import * as React from "react"
import { OverlayProvider } from "overlay-kit"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  COMPONENTS,
  composeStories,
  galleryUrl,
  labelOf,
  shownIn,
  systemUrlOf,
  titleOf,
} from "./stories"
import type { StoryModule } from "./stories"

const html = (module: StoryModule) =>
  composeStories(module).map(
    ({ name, Story }) =>
      `${name}:${renderToStaticMarkup(React.createElement(Story))}`
  )

describe("스토리", () => {
  it("파일 순서대로, 스토리의 값이 공통 값을 덮고 감싸는 것은 안쪽부터 입힌다", () => {
    const wrap = (tag: string) => (Inner: React.ComponentType) =>
      React.createElement(tag, null, React.createElement(Inner))
    expect(
      html({
        default: {
          component: ({ text }) => React.createElement("b", null, String(text)),
          args: { text: "공통" },
          decorators: [wrap("main")],
        },
        __namedExportsOrder: ["Second", "First"],
        First: { render: ({ text }: Record<string, unknown>) => `r-${text}` },
        Second: { args: { text: "따로" }, decorators: [wrap("p")] },
      })
    ).toEqual([
      "Second:<main><p><b>따로</b></p></main>",
      "First:<main>r-공통</main>",
    ])
  })

  it("앱에 이미 있는 OverlayProvider는 다시 감싸지 않는다", () => {
    const [{ Story }] = composeStories({
      default: {
        decorators: [
          (Inner) =>
            React.createElement(
              OverlayProvider,
              null,
              React.createElement(Inner)
            ),
        ],
      },
      __namedExportsOrder: ["Only"],
      Only: { render: () => "안쪽" },
    })
    const node = (Story as () => React.ReactElement)()
    expect(node.type).not.toBe(OverlayProvider)
    expect(renderToStaticMarkup(node)).toBe("안쪽")
  })

  it("이름을 읽기 좋게 바꾼다", () => {
    expect(titleOf("button-cta")).toBe("ButtonCta")
    expect(labelOf("WithCloseButton")).toBe("With Close Button")
    expect(labelOf("기준_모바일")).toBe("기준 모바일")
  })

  it("주소에서 보고 있는 컴포넌트를 되찾고, 서비스 화면이나 없는 이름은 null이다", () => {
    expect(COMPONENTS).toContain("button")
    for (const shown of [
      { component: "button", story: undefined },
      { component: "modal", story: "Alert" },
      { component: "color", story: undefined },
      { component: "typography", story: undefined },
    ])
      expect(shownIn(galleryUrl(shown))).toEqual(shown)
    expect(shownIn("/my-page")).toBeNull()
    expect(shownIn("/design?component=없음")).toBeNull()
  })
})

describe("systemUrlOf", () => {
  it("토큰과 공통 컴포넌트는 디자인 시스템 주소로 바꾼다", () => {
    expect(systemUrlOf("color-red-500")).toBe("/design?component=color")
    expect(systemUrlOf("text-h6")).toBe("/design?component=typography")
    expect(systemUrlOf("shared/ui/button-cta.tsx")).toBe(
      "/design?component=button-cta"
    )
  })

  it("디자인 시스템에서 고쳤으면 고친 그 화면을 쓴다", () => {
    const screen = "/design?component=dialog&story=Default"
    expect(systemUrlOf("shared/ui/button.tsx", screen)).toBe(screen)
    expect(systemUrlOf("shared/ui/button.tsx", "/my-page")).toBe(
      "/design?component=button"
    )
  })

  it("디자인 시스템에 없는 것은 null이다", () => {
    expect(systemUrlOf("pages/my-page/ui/MyPage.tsx", "/my-page")).toBeNull()
  })
})
