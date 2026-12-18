import { useLayoutEffect, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router"
import { OverlayProvider } from "overlay-kit"
import type { ReactNode } from "react"

import type { Locale } from "@/shared/lib/locale"
import { BlockedUsersPage } from "@/pages/my-page/ui/BlockedUsersPage"
import { MyFeedbackPage } from "@/pages/my-page/ui/MyFeedbackPage"
import { MyPagePage } from "@/pages/my-page/ui/MyPagePage"
import { AppBottomNav } from "@/app/ui/AppBottomNav"
import { useSessionStore } from "@/entities/user"
import { usePotStore } from "@/entities/travel-pot"
import { clearTokens } from "@/shared/api/token-storage"
import { APP_LOGIN_MARKER } from "@/shared/lib/app-login"
import { LocaleContext } from "@/shared/lib/locale-context"
import { AppBottomNavProvider } from "@/shared/ui/app-bottom-nav-context"

export const PREVIEW_USER = {
  id: "storybook-ui-review",
  nickname: "우두머리",
  profileImage: 1,
  profileImageUrl: null,
}
export const PREVIEW_CODE = "sb1234"
const author = { id: "storybook-author", nickname: "서연" }
const exampleParty = {
  id: "storybook-party",
  name: "서울 여행팟",
  inviteCode: PREVIEW_CODE,
  createdAt: "2026-12-12",
  owner: PREVIEW_USER,
  members: [PREVIEW_USER],
}

type Options = {
  authenticated?: boolean
  ios?: boolean
  blocked?: "list" | "empty" | "error"
  potStatus?: "ready" | "empty" | "error"
  partyCount?: number
  outcome?: "success" | "failure" | "pending"
  members?: number
  pendingJoin?: boolean
}

function installPreview(options: Options) {
  const previousFetch = window.fetch
  const userAgent = Object.getOwnPropertyDescriptor(navigator, "userAgent")
  const platform = Object.getOwnPropertyDescriptor(navigator, "platform")
  const session = useSessionStore.getState()
  const { pots, currentPotId } = usePotStore.getState()
  const savedKeys = [
    [localStorage, "udumeoli:access-token"],
    [localStorage, "udumeoli:refresh-token"],
    [localStorage, `pinnned-blocked-authors:${PREVIEW_USER.id}`],
    [sessionStorage, APP_LOGIN_MARKER],
    [sessionStorage, "udumeoli:pending-invite-code"],
    [sessionStorage, `invite-app-prompt:${PREVIEW_CODE}`],
  ] as const
  const snapshots = savedKeys.map(([storage, key]) => ({
    storage,
    key,
    value: storage.getItem(key),
  }))

  Object.defineProperties(navigator, {
    userAgent: {
      configurable: true,
      value: options.ios ? "iPhone" : "Storybook",
    },
    platform: {
      configurable: true,
      value: options.ios ? "iPhone" : "Storybook",
    },
  })
  clearTokens()
  usePotStore.setState({ pots: [], currentPotId: "" })
  if (options.authenticated) useSessionStore.getState().login(PREVIEW_USER)
  else useSessionStore.getState().logout()
  localStorage.setItem(
    `pinnned-blocked-authors:${PREVIEW_USER.id}`,
    options.blocked === "error"
      ? "invalid-json"
      : JSON.stringify(options.blocked === "list" ? [author] : [])
  )
  sessionStorage.removeItem(`invite-app-prompt:${PREVIEW_CODE}`)
  sessionStorage.removeItem("udumeoli:pending-invite-code")
  sessionStorage.removeItem(APP_LOGIN_MARKER)

  const members = ["정민", "서연", "현우", "유지"]
    .slice(0, options.members ?? 1)
    .map((nickname, index) => ({
      ...PREVIEW_USER,
      id: `storybook-member-${index}`,
      nickname,
    }))
  const error = () =>
    Response.json({
      errors: [
        {
          message: "Storybook example",
          extensions: { code: "UNAUTHENTICATED" },
        },
      ],
    })
  const data = (value: object) => Response.json({ data: value })
  window.fetch = async (input, init) => {
    const request = new Request(input, init)
    if (request.method !== "POST") {
      const url = new URL(request.url)
      if (
        request.method === "GET" &&
        url.origin === location.origin &&
        url.pathname.startsWith("/")
      ) {
        return previousFetch(input, init)
      }
      return error()
    }
    const body = (await request.json().catch(() => null)) as {
      operationName?: string
      query?: string
    } | null
    const operation =
      body?.operationName ??
      body?.query?.match(/(?:query|mutation)\s+(\w+)/)?.[1]
    switch (operation) {
      case "Me":
        return data({ me: PREVIEW_USER })
      case "MyParties":
        return options.potStatus === "error"
          ? error()
          : data({
              myParties:
                options.potStatus === "empty"
                  ? []
                  : Array.from(
                      { length: options.partyCount ?? 1 },
                      (_, index) =>
                        index === 0
                          ? exampleParty
                          : {
                              ...exampleParty,
                              id: `storybook-party-${index}`,
                              name: `여행팟 ${index + 1}`,
                            }
                    ),
            })
      case "PartyPreview":
        return data({
          partyPreview: {
            name: exampleParty.name,
            memberCount: members.length,
            members,
          },
        })
      case "JoinParty":
        await new Promise((resolve) =>
          setTimeout(resolve, options.pendingJoin ? 15000 : 400)
        )
        return data({
          joinParty: { ...exampleParty, members: [...members, PREVIEW_USER] },
        })
      case "SubmitFeedback":
        await new Promise((resolve) =>
          setTimeout(resolve, options.outcome === "pending" ? 15000 : 650)
        )
        return options.outcome === "failure"
          ? error()
          : data({ submitFeedback: true })
      default:
        return error()
    }
  }

  return () => {
    window.fetch = previousFetch
    if (userAgent) Object.defineProperty(navigator, "userAgent", userAgent)
    else Reflect.deleteProperty(navigator, "userAgent")
    if (platform) Object.defineProperty(navigator, "platform", platform)
    else Reflect.deleteProperty(navigator, "platform")
    useSessionStore.setState({
      currentUser: session.currentUser,
      isAuthenticated: session.isAuthenticated,
    })
    usePotStore.setState({ pots, currentPotId })
    for (const { storage, key, value } of snapshots) {
      if (value === null) storage.removeItem(key)
      else storage.setItem(key, value)
    }
  }
}

export function AppPreview({
  path,
  component,
  language = "ko",
  options,
}: {
  path:
    | "/"
    | "/my-page"
    | "/my-page/feedback"
    | "/my-page/blocked-users"
    | "/pot-join"
  component: () => ReactNode
  language?: Locale
  options: Options
}) {
  const [locale, setLocale] = useState<Locale>(language)
  useLayoutEffect(() => {
    const previous = document.documentElement.lang
    document.documentElement.lang = locale
    return () => {
      document.documentElement.lang = previous
    }
  }, [locale])
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const cleanup = installPreview(options)
    setReady(true)
    return cleanup
  }, [options])

  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, refetchOnWindowFocus: false },
        },
      })
  )
  const [router] = useState(() => {
    const root = createRootRoute({
      component: () => (
        <>
          <Outlet />
          <AppBottomNav />
        </>
      ),
    })
    const pages = {
      "/": () => null,
      "/my-page": MyPagePage,
      "/my-page/feedback": MyFeedbackPage,
      "/my-page/blocked-users": BlockedUsersPage,
      "/my-page/profile-edit": () => null,
      "/my-page/pot/$potId": () => null,
      "/map-google": () => null,
      "/pot-join": () => null,
      "/travel-album": () => null,
    }
    const nodes = Object.entries({ ...pages, [path]: component }).map(
      ([url, Page]) =>
        createRoute({
          getParentRoute: () => root,
          path: url,
          component: () => <Page />,
          validateSearch: (search: Record<string, unknown>) => search,
        })
    )
    const history = createMemoryHistory({
      initialEntries: [path],
    })
    return createRouter({ routeTree: root.addChildren(nodes), history })
  })

  if (!ready) return null
  return (
    <div
      onClickCapture={(event) => {
        if (!(event.target instanceof Element)) return
        const target = event.target.closest("button, a")
        if (!target) return
        const label = target.textContent.trim()
        const href = target.getAttribute("href")
        if (path === "/" && (label === "English" || label === "한국어")) {
          event.stopPropagation()
          setLocale(label === "English" ? "en" : "ko")
        } else if (
          (path === "/" && target.tagName === "BUTTON") ||
          href?.startsWith("pinnned:") ||
          href?.startsWith("https://apps.apple.com")
        ) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      onChangeCapture={(event) => {
        if (event.target instanceof HTMLSelectElement) {
          event.stopPropagation()
          setLocale(event.target.value === "en" ? "en" : "ko")
        }
      }}
    >
      <LocaleContext.Provider value={locale}>
        <QueryClientProvider client={client}>
          <OverlayProvider>
            <AppBottomNavProvider>
              <RouterProvider router={router} />
            </AppBottomNavProvider>
          </OverlayProvider>
        </QueryClientProvider>
      </LocaleContext.Provider>
    </div>
  )
}
