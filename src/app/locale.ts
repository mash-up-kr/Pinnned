import { createServerFn } from "@tanstack/react-start"
import {
  getCookie,
  getRequestHeader,
  setResponseHeader,
} from "@tanstack/react-start/server"
import { LOCALE_COOKIE, resolveLocale } from "@/shared/lib/locale"

export const getLocale = createServerFn({ method: "GET" }).handler(() => {
  setResponseHeader("Cache-Control", "private, no-store")
  return resolveLocale(
    getCookie(LOCALE_COOKIE),
    getRequestHeader("x-vercel-ip-country"),
    getRequestHeader("accept-language")
  )
})
