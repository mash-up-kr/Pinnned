// 릴리즈 버전 계산 (CI 스크립트 전용, 의존성 없음).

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

/** 공개하지 않을 링크·이메일·멘션·PR 번호를 지운다 */
function clean(text) {
  return text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "")
    .replace(/(^|\s)@[\p{L}\w-]+/gu, "")
    .replace(/\(#\d+\)/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

/** feat 커밋 메시지 → 기능 이름과 설명(본문의 "- " 줄). feat가 아니면 null */
function parseFeature(message) {
  const [title, ...lines] = message.trim().split(/\r?\n/)
  const match = /^feat(?:\([^)]*\))?!?:\s*(.+)$/.exec(title)
  const name = match && clean(match[1])
  if (!name) return null
  // "* " 줄부터는 스쿼시 병합이 붙인 커밋 목록이라 설명이 아니다
  const squashed = lines.findIndex((line) => line.startsWith("* "))
  const details = lines
    .slice(0, squashed === -1 ? undefined : squashed)
    .filter((line) => line.startsWith("- "))
    .map((line) => clean(line.slice(2)))
    .filter(Boolean)
  return { name, details }
}

/**
 * 만들 릴리즈의 태그와 본문. 만들 것이 없으면 null.
 * - tags: 저장소의 모든 태그 / mergedTags: 배포한 커밋에서 닿는 태그 / headTags: 그 커밋에 붙은 태그
 * - messages: 직전 버전 이후의 커밋 메시지 / pastMessages: 직전 버전까지의 커밋 메시지
 */
export function planRelease({
  tags,
  mergedTags,
  headTags,
  messages,
  pastMessages,
  major,
}) {
  const latest = latestTag(tags)
  if (!latest) return { tag: "v1.0", body: "버전 관리를 시작합니다\n" }
  // 더 새로운 커밋이 먼저 릴리즈됐다 (지난 배포를 다시 실행한 경우)
  if (!mergedTags.includes(latest)) return null

  // hotfix를 dev에 다시 옮긴 커밋은 제목만 같고 해시가 달라 이름으로 거른다
  const seen = new Set(pastMessages.map((past) => parseFeature(past)?.name))
  const features = messages.map(parseFeature).filter((feature) => {
    if (!feature || seen.has(feature.name)) return false
    seen.add(feature.name)
    return true
  })
  const list = features.flatMap(({ name, details }) => [
    `- ${name}`,
    ...details.map((detail) => `  - ${detail}`),
  ])
  const body = `## 새로 생긴 것\n\n${list.join("\n")}\n`

  const version = parseTag(latest)
  if (major) {
    if (headTags.some((tag) => parseTag(tag)?.minor === 0)) return null
    const tag = `v${version.major + 1}.0`
    return {
      tag,
      body:
        features.length > 0
          ? body
          : `${latest}까지의 변경을 묶어 ${tag}으로 올립니다\n`,
    }
  }
  if (features.length === 0) return null
  return { tag: `v${version.major}.${version.minor + 1}`, body }
}
