// 릴리즈 버전 계산 (CI 스크립트 전용, 의존성 없음).

const FIXED_TYPES = ["fix", "hotfix", "perf"]

function parseTag(tag) {
  const match = /^v(\d+)\.(\d+)$/.exec(tag)
  return match && { tag, major: Number(match[1]), minor: Number(match[2]) }
}

/** 버전 태그 중 가장 높은 것. 없으면 undefined */
export function latestTag(tags) {
  return tags
    .map(parseTag)
    .filter(Boolean)
    .sort((a, b) => b.major - a.major || b.minor - a.minor)[0]?.tag
}

/** 커밋 제목 → 종류와 공개할 문장. 종류를 알 수 없으면 null (병합 커밋 포함) */
function parseTitle(title) {
  const match = /^(\w+)(?:\([^)]*\))?!?:\s*(.+)$/.exec(title)
  if (!match) return null
  const text = match[2]
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "")
    .replace(/(^|\s)@[\p{L}\w-]+/gu, "")
    .replace(/\(#\d+\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
  return text ? { type: match[1], text } : null
}

function section(heading, lines) {
  if (lines.length === 0) return []
  return [`## ${heading}\n\n${lines.map((line) => `- ${line}`).join("\n")}\n`]
}

/**
 * 만들 릴리즈의 태그와 본문. 만들 것이 없으면 null.
 * - tags: 저장소의 모든 태그 / mergedTags: 배포한 커밋에서 닿는 태그 / headTags: 그 커밋에 붙은 태그
 * - titles: 직전 버전 이후의 커밋 제목 / pastTitles: 직전 버전까지의 커밋 제목
 */
export function planRelease({
  tags,
  mergedTags,
  headTags,
  titles,
  pastTitles,
  major,
}) {
  const latest = latestTag(tags)
  if (!latest) return { tag: "v1.0", body: "버전 관리를 시작합니다\n" }
  // 더 새로운 커밋이 먼저 릴리즈됐다 (지난 배포를 다시 실행한 경우)
  if (!mergedTags.includes(latest)) return null

  // hotfix를 dev에 다시 옮긴 커밋은 제목만 같고 해시가 달라 제목으로 거른다
  const seen = new Set(pastTitles.map((title) => parseTitle(title)?.text))
  const changes = titles.map(parseTitle).filter((change) => {
    if (!change || seen.has(change.text)) return false
    seen.add(change.text)
    return true
  })
  const added = changes.filter(({ type }) => type === "feat")
  const fixed = changes.filter(({ type }) => FIXED_TYPES.includes(type))
  const body = [
    ...section(
      "새로 생긴 것",
      added.map(({ text }) => text)
    ),
    ...section(
      "고친 것",
      fixed.map(({ text }) => text)
    ),
  ].join("\n")

  const version = parseTag(latest)
  if (major) {
    if (headTags.some((tag) => parseTag(tag)?.minor === 0)) return null
    const tag = `v${version.major + 1}.0`
    return {
      tag,
      body: body || `${latest}까지의 변경을 묶어 ${tag}으로 올립니다\n`,
    }
  }
  if (added.length === 0) return null
  return { tag: `v${version.major}.${version.minor + 1}`, body }
}
