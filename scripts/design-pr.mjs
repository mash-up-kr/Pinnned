// 디자인 편집기에서 고친 값으로 만들어질 PR을 미리 계산한다. 파일·git은 바꾸지 않는다.
import { execFileSync } from "node:child_process"
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, posix } from "node:path"
import prettier from "prettier"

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

const lf = (text) => text.replace(/\r\n/g, "\n")

/** @param {Record<string, string>} sources src 기준 경로 → 코드 */
export function screensUsing(path, sources) {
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
  const seen = new Set([path])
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

function diffOf(before, after) {
  const dir = mkdtempSync(join(tmpdir(), "design-pr-"))
  try {
    writeFileSync(join(dir, "a"), before)
    writeFileSync(join(dir, "b"), after)
    execFileSync("git", ["diff", "--no-index", "--no-color", "-U2", "a", "b"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
    return []
  } catch (e) {
    // 차이가 있으면 git이 1로 끝난다
    if (e.status !== 1) throw e
    return e.stdout
      .slice(e.stdout.indexOf("@@"))
      .split("\n")
      .filter((l) => l && !l.startsWith("\\"))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function bodyOf({ edits, screens, reasons, summary, reason, figma }) {
  return [
    "## 📝 작업 내용",
    "",
    `- **${summary}**`,
    ...edits.flatMap((e) => [
      `- **${e.label}**`,
      ...e.changes.map((c) => `  - ${c}`),
      `  - 쓰는 화면: ${screens[e.path].map((x) => x.name).join(", ")}`,
    ]),
    "",
    "<br/>",
    "",
    "## 📸 스크린샷",
    "",
    "| Before | After |",
    "| --- | --- |",
    "| (올릴 때 자동 첨부) | (올릴 때 자동 첨부) |",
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

function readSources(src) {
  /** @type {Record<string, string>} */
  const sources = {}
  for (const entry of readdirSync(src, { recursive: true })) {
    const path = String(entry).replaceAll("\\", "/")
    if (/\.tsx?$/.test(path) && !/\.(?:test|stories)\.|\.gen\./.test(path))
      sources[path] = lf(readFileSync(`${src}/${path}`, "utf8"))
  }
  return sources
}

export const screensFor = (src, path) => screensUsing(path, readSources(src))

/** 코드 검사에 화면 검사를 더한다. 깨지거나 앱 전체에 퍼지면 안전하다고 하지 않는다. */
export function verdictOf({ verdict, findings }, screens, warnings) {
  const everywhere = Object.values(screens)
    .flat()
    .some((s) => s.everywhere)
  const reasons = [
    ...new Set([
      ...warnings,
      ...(everywhere ? ["앱 여러 화면에 함께 나오는 공통 요소"] : []),
      ...findings.map((f) => f.reason),
    ]),
  ]
  return {
    verdict: verdict === "pass" && reasons.length > 0 ? "review" : verdict,
    reasons,
  }
}

/**
 * @param {string} src src 폴더의 절대 경로
 * @param request warnings: 편집기가 화면을 재서 찾은 깨진 곳
 */
export async function previewPr(
  src,
  { edits, summary, reason, figma, warnings = [] }
) {
  const sources = readSources(src)
  const paths = [...new Set(edits.map((e) => e.path))]
  const files = []
  for (const path of paths) {
    // 목록에 있는 파일만 연다. 요청에 담긴 경로를 그대로 믿지 않는다
    if (!Object.hasOwn(sources, path)) throw new Error(`없는 파일: ${path}`)
    const before = sources[path]
    const filepath = `${src}/${path}`
    const after = await prettier.format(
      applyEdits(
        before,
        edits.filter((e) => e.path === path)
      ),
      { ...(await prettier.resolveConfig(filepath)), filepath, endOfLine: "lf" }
    )
    files.push({
      path: `src/${path}`,
      status: "M",
      before,
      after,
      diff: diffOf(before, after),
    })
  }
  const lines = files
    .flatMap((f) => f.diff)
    .filter((l) => l.startsWith("+")).length
  const checked = judge({
    files,
    lines,
    css: readFileSync(`${src}/app/styles.css`, "utf8"),
  })
  const screens = Object.fromEntries(
    paths.map((p) => [p, screensUsing(p, sources)])
  )
  const { verdict, reasons } = verdictOf(checked, screens, warnings)
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "")
  const area = paths[0].split("/")[1] ?? "ui"
  return {
    title: `style: ${summary}`,
    branch: `design/${date}-${area}`,
    base: "dev",
    body: bodyOf({ edits, screens, reasons, summary, reason, figma }),
    verdict,
    reasons,
    screens,
    files: files.map(({ path, diff }) => ({ path, diff })),
  }
}
