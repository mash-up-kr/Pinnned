export type Locale = "ko" | "en"

export const LOCALE_COOKIE = "pinnned_locale"

export function getBrowserLocale(): Locale {
  return typeof document !== "undefined" &&
    document.documentElement.lang === "en"
    ? "en"
    : "ko"
}

export function resolveLocale(
  preference: string | undefined,
  country: string | undefined,
  acceptLanguage: string | undefined
): Locale {
  if (preference === "ko" || preference === "en") return preference
  if (country && /^[A-Z]{2}$/i.test(country) && country.toUpperCase() !== "XX")
    return country.toUpperCase() === "KR" ? "ko" : "en"

  const languages = (acceptLanguage ?? "").split(",").map((entry) => {
    const [tag, quality = ""] = entry
      .trim()
      .split(";")
      .map((part) => part.trim())
    return {
      language: tag.toLowerCase().split("-")[0],
      quality: quality.startsWith("q=") ? Number(quality.slice(2)) : 1,
    }
  })
  return languages
    .sort((a, b) => b.quality - a.quality)
    .find(
      ({ language, quality }) =>
        quality > 0 && quality <= 1 && (language === "ko" || language === "en")
    )?.language === "ko"
    ? "ko"
    : "en"
}
