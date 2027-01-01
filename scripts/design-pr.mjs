// 디자인 편집기에서 고친 값으로 만들 PR의 내용을 계산한다. 파일·git은 바꾸지 않는다. (올리기는 design-github.mjs)
// 배포된 서버에는 레포가 없으므로 파일을 직접 읽지 않고 project로 받는다. (design-server.mjs)
import { posix } from "node:path"

import { judge } from "./design-check/lib.mjs"

/** 라우트 파일 이름 → 디자이너가 아는 화면 이름. open은 편집기에서 바로 열 수 있는 주소 */
const SCREENS = {
  index: { name: "랜딩", open: "/" },
  signup: { name: "회원가입", open: "/signup" },
  "map-google": { name: "지도", open: "/map-google" },
  "travel-album.index": { name: "여행 앨범", open: "/travel-album" },
  "travel-album.$region": { name: "여행 앨범 상세" },
  "my-page": { name: "마이페이지", open: "/my-page" },
  "my-page.profile-edit": {
    name: "프로필 수정",
    open: "/my-page/profile-edit",
  },
  "my-page.feedback": { name: "서비스 피드백", open: "/my-page/feedback" },
  "my-page.blocked-users": {
    name: "차단한 사용자",
    open: "/my-page/blocked-users",
  },
  "my-page.pot.$potId": { name: "여행팟 상세" },
  "pot-start": { name: "여행팟 시작" },
  "pot-create": { name: "여행팟 만들기", open: "/pot-create" },
  "pot-join": { name: "여행팟 참여", open: "/pot-join" },
  "i.$code": { name: "초대 링크" },
  "login.callback": { name: "로그인 처리" },
  "login.app-start": { name: "앱 로그인" },
  __root: { name: "앱 공통 (보이는 모든 화면)", everywhere: true },
}

// 편집기 자신과, 앱 화면을 감싸는 데스크톱 틀은 고칠 대상이 아니다
export const SKIP = /^(?:pages\/design-editor|widgets\/desktop-guide)\//

export const lf = (text) => text.replace(/\r\n/g, "\n")

/**
 * @param {string | Array<string>} paths
 * @param {Record<string, string>} sources src 기준 경로 → 코드
 */
export function screensUsing(paths, sources) {
  const usedBy = new Map()
  const resolve = (from, spec) => {
    const base = spec.startsWith("@/")
      ? spec.slice(2)
      : spec.startsWith(".")
        ? posix.join(posix.dirname(from), spec)
        : null
    return (
      base &&
      ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
        .map((end) => base + end)
        .find((p) => p in sources)
    )
  }
  for (const [file, code] of Object.entries(sources))
    for (const [, spec] of code.matchAll(
      /(?:\bfrom|\bimport\(|\bimport)\s*["']([^"']+)["']/g
    )) {
      const to = resolve(file, spec)
      if (to) usedBy.set(to, [...(usedBy.get(to) ?? []), file])
    }
  const seen = new Set([paths].flat())
  for (const file of seen) for (const up of usedBy.get(file) ?? []) seen.add(up)
  return [...seen]
    .filter((f) => f.startsWith("app/routes/"))
    .map((f) => f.slice("app/routes/".length).replace(/\.tsx?$/, ""))
    .map((route) => SCREENS[route] ?? { name: route })
}

/** 편집기가 만드는 노치·홈 바 계산식 (model/edits.ts의 keepSafeArea) */
const SAFE_AREA =
  /^[pm][tb]-\[(?:calc\()?(?:var\(--safe-top\)|max\(env\(safe-area-inset-bottom\),[\d.]+px\))(?:_[+-]_[\d.]+px\))?\]$/

/** 편집기가 만드는 그림자 (model/styles.ts의 shadowStyle) */
const SHADOW =
  /^shadow-\[(?:-?[\d.]+px_){4}rgba\(\d{1,3},\d{1,3},\d{1,3},[\d.]+\)\]$/

const isStyle = (cls) =>
  /^-?[a-z][\w.[\]-]*$/.test(cls) || SAFE_AREA.test(cls) || SHADOW.test(cls)

/** 한 파일의 코드에서 스타일 문자열만 바꾼다. 위치가 어긋나면 고치지 않고 멈춘다. */
export function applyEdits(source, edits) {
  let code = lf(source)
  const stale = edits.filter(
    ({ at, from }) =>
      !/["'`]/.test(code[at]) ||
      code.slice(at + 1, at + 1 + from.length) !== from
  )
  if (stale.length > 0)
    throw new Error(
      `그 사이 코드가 바뀌었어요. Changes에서 Reset한 뒤 다시 골라 주세요: ${stale.map((e) => e.label).join(", ")}`
    )
  for (const { at, from, to } of [...edits].sort((a, b) => b.at - a.at)) {
    const start = at + 1
    const own = new Set(from.split(/\s+/))
    const added = to.split(/\s+/).filter((c) => c && !own.has(c))
    // 따옴표나 중괄호가 끼면 스타일이 아니라 코드가 된다
    if (!added.every(isStyle))
      throw new Error("스타일로 쓸 수 없는 값이 있어요.")
    code = code.slice(0, start) + to + code.slice(start + from.length)
  }
  return code
}

/** 편집기가 고치거나 새로 만드는 토큰의 이름과 값 (model/tokens.ts) */
const PALETTE = /^color-(?!(?:bg|fg|stroke|chart)-)[a-z]+-\d{1,3}$/
const SEMANTIC = /^color-(?:bg|fg|stroke)(?:-[a-z0-9]+)+$/
const ALIAS =
  /^(?:var\(--(color-[a-z0-9-]+)\)|color-mix\(in srgb, var\(--(color-[a-z0-9-]+)\) \d{1,3}%, transparent\))$/
const TEXT =
  /^text-[hbe]\d{1,2}(?:-\d)?(|--line-height|--font-weight|--letter-spacing)$/
const TEXT_VALUE = {
  "": /^\d{1,3}(?:\.\d{1,2})?px$/,
  "--line-height": /^\d{1,3}(?:\.\d{1,2})?px$/,
  "--font-weight": /^[1-9]00$/,
  "--letter-spacing": /^-?\d{1,2}(?:\.\d{1,2})?px$/,
}

/** 다른 코드가 끼어들 수 없게 정해진 모양만 받는다. 쓰임새 색은 있는 팔레트만 가리킨다 */
function isToken(name, value, has) {
  if (PALETTE.test(name)) return /^#[\da-f]{6}$/.test(value)
  if (SEMANTIC.test(name)) {
    const to = ALIAS.exec(value)?.slice(1).find(Boolean)
    return to !== undefined && PALETTE.test(to) && has(to)
  }
  const part = TEXT.exec(name)?.[1]
  return part !== undefined && TEXT_VALUE[part].test(value)
}

const groupOf = (name) =>
  PALETTE.test(name)
    ? "palette"
    : /^(?:text|color-(?:bg|fg|stroke))-/.exec(name)?.[0]

/** 새 토큰을 넣을 줄. 이름 앞부분이 가장 많이 겹치는 것들 사이에서 숫자 순서를 따른다 */
function placeFor(name, declared) {
  const partsOf = (text) => text.match(/[a-z]+|\d+/g)
  const parts = partsOf(name)
  const near = declared.map(({ at, name: other }) => {
    const theirs = partsOf(other)
    const diff = parts.findIndex((part, i) => part !== theirs[i])
    const same = diff < 0 ? parts.length : diff
    return { at, same, isAfter: Number(theirs[same]) > Number(parts[same]) }
  })
  const most = Math.max(...near.map((n) => n.same))
  const family = near.filter((n) => n.same === most)
  const last = family.findLast((n) => !n.isAfter)
  return { at: last ? last.at + 1 : family[0].at, isFirst: most === 1 }
}

/** styles.css에서 토큰 값만 바꾼다. 없던 토큰은 비슷한 이름 곁에 넣는다. */
export function applyVars(css, vars) {
  const lines = lf(css).split("\n")
  // 토큰은 `@theme {` 안에 있다. 그 앞의 `@theme inline`과 다크 모드 값은 두고 간다
  const start = lines.indexOf("@theme {")
  const declared = () =>
    lines.slice(0, lines.indexOf("}", start)).flatMap((line, at) => {
      const name = at > start && /^\s*--([a-z0-9-]+):/.exec(line)?.[1]
      return name ? [{ name, at }] : []
    })
  const known = new Set([
    ...declared().map((d) => d.name),
    ...Object.keys(vars),
  ])
  for (const [name, value] of Object.entries(vars)) {
    if (!isToken(name, value, (to) => known.has(to)))
      throw new Error("토큰으로 쓸 수 없는 이름이나 값이 있어요.")
    const now = declared()
    const own = now.find((d) => d.name === name)
    if (own) {
      lines[own.at] = lines[own.at].replace(/:.*;/, () => `: ${value};`)
      continue
    }
    const { at, isFirst } = placeFor(
      name,
      now.filter((d) => groupOf(d.name) === groupOf(name))
    )
    // 팔레트는 색 계열마다 한 줄씩 띄어 둔다
    const gap = isFirst && PALETTE.test(name) ? [""] : []
    lines.splice(at, 0, ...gap, `    --${name}: ${value};`)
  }
  return lines.join("\n")
}

/** 토큰을 쓰는 파일들. 이 토큰을 가리키는 토큰과 styles.css에 직접 적은 클래스까지 따라간다 */
export function filesUsing(id, sources, css) {
  if (!/^[a-z0-9-]+$/.test(id)) return []
  const names = new Set([id])
  for (const name of names)
    for (const [, user] of css.matchAll(
      new RegExp(`--([a-z0-9-]+):[^;]*var\\(--${name}\\)`, "g")
    ))
      names.add(user)
  const isIn = (body) =>
    [...names].some((name) =>
      new RegExp(`var\\(--${name}(?:\\)|--)`).test(body)
    )
  const written = [...css.matchAll(/^\s*\.([a-z][\w-]*) \{([^}]*)\}/gm)]
    .filter(([, , body]) => isIn(body))
    .map(([, name]) => `\\b${name}`)
  // bg-blue-500처럼 앞에 쓰임새가 붙는다
  const used = [...names]
    .map((name) =>
      name.startsWith("color-") ? name.replace("color", "[a-z]") : `\\b${name}`
    )
    .concat(written)
    .map((pattern) => new RegExp(`${pattern}(?![\\w-])`))
  return Object.keys(sources).filter(
    (path) => !SKIP.test(path) && used.some((re) => re.test(sources[path]))
  )
}

/** 바뀐 줄과 위아래 두 줄씩. git diff -U2와 같은 모양이다 */
export function diffOf(before, after) {
  const [a, b] = [before, after].map((text) => text.split("\n"))
  let head = 0
  while (head < a.length && head < b.length && a[head] === b[head]) head++
  let tail = 0
  while (
    tail < Math.min(a.length, b.length) - head &&
    a.at(-1 - tail) === b.at(-1 - tail)
  )
    tail++
  const old = a.slice(head, a.length - tail)
  const now = b.slice(head, b.length - tail)
  // same[i][j]: old의 i줄부터, now의 j줄부터 끝까지 같은 줄의 최대 개수
  const same = old.map(() => new Uint16Array(now.length + 1))
  same.push(new Uint16Array(now.length + 1))
  for (let i = old.length - 1; i >= 0; i--)
    for (let j = now.length - 1; j >= 0; j--)
      same[i][j] =
        old[i] === now[j]
          ? same[i + 1][j + 1] + 1
          : Math.max(same[i + 1][j], same[i][j + 1])
  const lines = a.slice(0, head).map((l) => ` ${l}`)
  for (let i = 0, j = 0; i < old.length || j < now.length; ) {
    if (i < old.length && j < now.length && old[i] === now[j]) {
      lines.push(` ${old[i]}`)
      i++
      j++
    } else if (
      i < old.length &&
      (j === now.length || same[i + 1][j] >= same[i][j + 1])
    )
      lines.push(`-${old[i++]}`)
    else lines.push(`+${now[j++]}`)
  }
  lines.push(...a.slice(a.length - tail).map((l) => ` ${l}`))

  const near = lines.map((_, at) =>
    lines.slice(Math.max(0, at - 2), at + 3).some((l) => l[0] !== " ")
  )
  const found = []
  let [from, to] = [1, 1]
  lines.forEach((line, at) => {
    if (near[at]) {
      if (!near[at - 1]) {
        const end = near.indexOf(false, at)
        const hunk = lines.slice(at, end < 0 ? undefined : end)
        const count = (skip) => hunk.filter((l) => l[0] !== skip).length
        found.push(`@@ -${from},${count("+")} +${to},${count("-")} @@`)
      }
      found.push(line)
    }
    if (line[0] !== "+") from++
    if (line[0] !== "-") to++
  })
  return found
}

function bodyOf({ items, screens, reasons, summary, reason, figma }) {
  return [
    "## 📝 작업 내용",
    "",
    `- **${summary}**`,
    ...items.flatMap(({ key, label, changes }) => [
      `- **${label}**`,
      ...changes.map((c) => `  - ${c}`),
      `  - 쓰는 화면: ${screens[key].map((x) => x.name).join(", ") || "아직 없음"}`,
    ]),
    "",
    "<br/>",
    "",
    "## 📸 스크린샷",
    "",
    "- 없음 (바뀐 값은 위 작업 내용에 있음)",
    "",
    "<br/>",
    "",
    "## 💬 추가 설명",
    "",
    ...(reason ? [`- 이유: ${reason}`] : []),
    `- 자동 검사: ${reasons.length === 0 ? "스타일 값만 바뀜" : "FE 확인 필요"}`,
    ...reasons.map((r) => `  - ${r}`),
    `- Figma: ${figma ? "반영됨" : "아직 반영 안 됨"}`,
    "- 디자인 편집기로 만든 PR",
    "",
    "<br/>",
    "",
    "## 🔗 연결 이슈",
    "",
    "- 없음",
  ].join("\n")
}

/** 파일이나 토큰 하나를 쓰는 화면들 */
export const screensFor = ({ sources, css }, { path, token }) =>
  screensUsing(token ? filesUsing(token, sources, css) : path, sources)

/** 코드 검사에 화면 검사를 더한다. 깨지거나 앱 전체에 퍼지면 안전하다고 하지 않는다. */
export function verdictOf({ verdict, findings }, screens, warnings) {
  const everywhere = Object.values(screens)
    .flat()
    .some((s) => s.everywhere)
  const reasons = [
    ...new Set([
      ...warnings,
      ...(everywhere ? ["앱의 모든 화면에 나오는 부분이 바뀜"] : []),
      ...findings.map((f) => f.reason),
    ]),
  ]
  return {
    verdict: verdict === "pass" && reasons.length > 0 ? "review" : verdict,
    reasons,
  }
}

/**
 * @param {{
 *   sources: Record<string, string>
 *   css: string
 *   format: (code: string, path: string) => Promise<string>
 * }} project src 기준 경로 → 코드, styles.css, 코드 정리
 * @param request vars: 고친 토큰, items: PR에 적을 변경 목록, warnings: 편집기가 화면을 재서 찾은 깨진 곳
 */
export async function previewPr(
  { sources, css: before, format },
  { edits, vars = {}, items, summary, reason, figma, warnings = [] }
) {
  const paths = [...new Set(edits.map((e) => e.path))]
  const files = []
  for (const path of paths) {
    // 목록에 있는 파일만 연다. 요청에 담긴 경로를 그대로 믿지 않는다
    if (!Object.hasOwn(sources, path)) throw new Error(`없는 파일: ${path}`)
    const code = sources[path]
    const after = await format(
      applyEdits(
        code,
        edits.filter((e) => e.path === path)
      ),
      path
    )
    files.push({
      path: `src/${path}`,
      status: "M",
      before: code,
      after,
      diff: diffOf(code, after),
    })
  }
  // 글자 스타일 하나는 변수 네 개다
  const ids = [...new Set(Object.keys(vars).map((v) => v.replace(/--.*/, "")))]
  const after = {
    ...sources,
    ...Object.fromEntries(paths.map((path, i) => [path, files[i].after])),
  }
  const css = applyVars(before, vars)
  // 토큰 파일은 줄을 맞춰 두지 않아, 다듬으면 고치지 않은 줄까지 바뀐다
  if (ids.length > 0)
    files.push({
      path: "src/app/styles.css",
      status: "M",
      before,
      after: css,
      diff: diffOf(before, css),
    })
  const lines = files
    .flatMap((f) => f.diff)
    .filter((l) => l.startsWith("+")).length
  const checked = judge({ files, lines, css })
  const screens = Object.fromEntries([
    ...paths.map((p) => [p, screensUsing(p, sources)]),
    ...ids.map((id) => [id, screensUsing(filesUsing(id, after, css), sources)]),
  ])
  const { verdict, reasons } = verdictOf(checked, screens, warnings)
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "")
  const area = paths.length > 0 ? paths[0].split("/")[1] : "tokens"
  return {
    title: `style: ${summary}`,
    branch: `design/${date}-${area}`,
    base: "dev",
    body: bodyOf({ items, screens, reasons, summary, reason, figma }),
    verdict,
    reasons,
    screens,
    files: files.map(({ path, diff, after: code }) => ({
      path,
      diff,
      after: code,
    })),
  }
}
