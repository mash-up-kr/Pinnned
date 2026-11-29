import { createContext, useContext } from "react"
import { LOCALE_COOKIE } from "./locale"
import type { Locale } from "./locale"

export const LocaleContext = createContext<Locale>("ko")

export function useLocale() {
  return useContext(LocaleContext)
}

export function useTranslation() {
  return translations[useLocale()]
}

const translations: Record<
  Locale,
  (korean: string, english: string) => string
> = {
  ko: (korean) => korean,
  en: (_, english) => english,
}

export function changeLocale(locale: Locale) {
  const secure = window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
  window.location.reload()
}

export function translateInBrowser(korean: string, english: string) {
  return typeof document !== "undefined" &&
    document.documentElement.lang === "en"
    ? english
    : korean
}
