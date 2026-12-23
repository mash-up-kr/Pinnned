#!/usr/bin/env node
// 디자이너 수정 범위 검사. 판정 기준은 scripts/design-check/lib.mjs.
//   pnpm design:check                      작업 중인 변경을 origin/dev와 비교
//   node scripts/design-check.mjs --base <ref> --head <ref>   커밋끼리 비교 (CI). head 코드는 읽기만 하고 실행하지 않는다
// 종료 코드: 0 통과·FE 리뷰, 1 범위 초과, 2 검사 자체가 실패
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"

import { judge, toMarkdown } from "./design-check/lib.mjs"

const opt = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? def : process.argv[i + 1]
}
const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 1 << 26,
    stdio: ["ignore", "pipe", "pipe"], // 줄바꿈 경고가 판정 결과에 섞이지 않게
  })

try {
  const head = opt("head", null)
  const base = git(
    "merge-base",
    opt("base", "origin/dev"),
    head ?? "HEAD"
  ).trim()
  const range = head ? [base, head] : [base]
  const show = (ref, path) => git("show", `${ref}:${path}`)

  // -z: 한글·공백 경로를 그대로 받는다. --no-renames: 이동은 삭제+추가로 본다
  const parts = git("diff", "--name-status", "--no-renames", "-z", ...range)
    .split("\0")
    .filter(Boolean)
  const files = []
  for (let i = 0; i < parts.length; i += 2)
    files.push({ status: parts[i][0], path: parts[i + 1] })
  if (!head)
    for (const path of git("ls-files", "--others", "--exclude-standard", "-z")
      .split("\0")
      .filter(Boolean))
      files.push({ status: "A", path })

  for (const f of files)
    if (f.status === "M" && f.path.endsWith(".tsx")) {
      f.before = show(base, f.path)
      f.after = head
        ? show(head, f.path)
        : existsSync(f.path)
          ? readFileSync(f.path, "utf8")
          : ""
    }

  const lines = git("diff", "--numstat", "--no-renames", ...range)
    .split("\n")
    .filter(Boolean)
    .reduce((sum, row) => {
      const [added, deleted] = row.split("\t").map((n) => Number(n) || 0)
      return sum + Math.max(added, deleted)
    }, 0)

  const result = judge({
    files,
    lines,
    css: show(base, "src/app/styles.css"),
  })
  console.log(toMarkdown(result))
  process.exitCode = result.verdict === "blocked" ? 1 : 0
} catch (e) {
  console.error(`[design-check] 검사 실패: ${e.message}`)
  process.exitCode = 2
}
