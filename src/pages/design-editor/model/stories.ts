import * as React from "react"
import { OverlayProvider } from "overlay-kit"

/** 디자인 시스템 화면의 주소. 편집기의 iframe이 연다 */
const GALLERY = "/design"

type Args = Record<string, unknown>

interface Part {
  args?: Args
  render?: (args: Args, context: object) => React.ReactNode
  parameters?: { layout?: string }
  decorators?: Array<
    (story: React.ComponentType, context: object) => React.ReactNode
  >
}

/** 스토리북의 스토리 파일 */
export interface StoryModule {
  default: Part & { component?: React.ComponentType<Args> }
  /** 파일에 적힌 순서 (scripts/design-source.mjs가 넣는다) */
  __namedExportsOrder: Array<string>
  [name: string]: unknown
}

const files = import.meta.glob<StoryModule>("/src/shared/ui/*.stories.tsx")

const nameOf = (file: string) => /([\w-]+)\.stories/.exec(file)?.[1] ?? ""

/** 스토리가 있는 공통 컴포넌트의 파일 이름 */
export const COMPONENTS = Object.keys(files).map(nameOf).sort()

/** 색과 글자 스타일. 스토리 대신 지금 토큰으로 직접 그린다 (FoundationGallery) */
export const FOUNDATIONS = ["color", "typography"]
export const isFoundation = (component: string) =>
  FOUNDATIONS.includes(component)

/** 버튼을 눌러야 나오는 것. 한 번에 하나만 열 수 있어 스토리를 하나씩 보여준다 */
const OPENED = new Set([
  "bottom-sheet",
  "dialog",
  "dropdown-menu",
  "modal",
  "toast",
])
export const isOpened = (component: string) => OPENED.has(component)

/** button-cta → ButtonCta */
export const titleOf = (component: string) =>
  component.replace(/(?:^|-)(\w)/g, (_, first: string) => first.toUpperCase())

/** WithCloseButton → With Close Button */
export const labelOf = (story: string) =>
  story.replace(/([a-z\d])([A-Z])/g, "$1 $2").replaceAll("_", " ")

export const loadStories = (component: string) =>
  files[`/src/shared/ui/${component}.stories.tsx`]()

/** 앱에도 있는 OverlayProvider를 스토리가 또 감싸면 창이 두 겹으로 열린다 */
const withoutProvider = (node: React.ReactNode) =>
  React.isValidElement<React.PropsWithChildren>(node) &&
  node.type === OverlayProvider
    ? node.props.children
    : node

/** 스토리를 스토리북과 같은 규칙으로 합쳐 바로 그릴 수 있는 컴포넌트로 만든다 */
export function composeStories(
  module: StoryModule
): Array<{ name: string; Story: React.ComponentType }> {
  const { default: meta } = module
  return module.__namedExportsOrder.map((name) => {
    const story = module[name] as Part
    const args = { ...meta.args, ...story.args }
    const render = story.render ?? meta.render
    const Base = () =>
      render
        ? render(args, { args })
        : meta.component && React.createElement(meta.component, args)
    const Story = [
      ...(story.decorators ?? []),
      ...(meta.decorators ?? []),
    ].reduce<React.ComponentType>(
      (Inner, decorate) => () => withoutProvider(decorate(Inner, { args })),
      Base
    )
    return { name, Story }
  })
}

export interface Shown {
  component: string
  /** 하나만 볼 때. 없으면 모두 */
  story?: string
}

export const galleryUrl = ({ component, story }: Shown) =>
  `${GALLERY}?${new URLSearchParams({ component, ...(story && { story }) })}`

/** 디자인 시스템 화면이면 무엇을 보고 있는지, 서비스 화면이면 null */
export function shownIn(url: string): Shown | null {
  const { pathname, searchParams } = new URL(url, "http://x")
  const component = searchParams.get("component")
  if (
    pathname !== GALLERY ||
    !component ||
    ![...FOUNDATIONS, ...COMPONENTS].includes(component)
  )
    return null
  return { component, story: searchParams.get("story") ?? undefined }
}

/** 변경을 고친 자리로 돌아올 때 쓸 주소. 컴포넌트 화면은 뒤의 이름까지 있어야 찾는다 */
export const screenOf = ({ pathname, search }: Location) =>
  pathname === GALLERY ? pathname + search : pathname

/** 고친 파일이나 토큰을 디자인 시스템에서 보는 주소. 거기에 없으면 null */
export function systemUrlOf(key: string, screen?: string): string | null {
  // 고친 자리가 디자인 시스템이면 그 모습 그대로 보여준다
  if (screen && shownIn(screen)) return screen
  if (key.startsWith("text-")) return galleryUrl({ component: "typography" })
  if (key.startsWith("color-")) return galleryUrl({ component: "color" })
  const component = /^shared\/ui\/([\w-]+)\.tsx$/.exec(key)?.[1]
  return component && COMPONENTS.includes(component)
    ? galleryUrl({ component })
    : null
}
