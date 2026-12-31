#!/usr/bin/env node
// 배포한 커밋(HEAD)에 붙일 릴리즈를 정한다 (deploy.yml·로컬 공용, 의존성 없음). 규칙은 release/lib.mjs
//   node scripts/release.mjs <본문 파일> [--major]
// 만들 릴리즈가 있으면 본문을 파일에 쓰고 태그를 출력한다. 없으면 아무것도 출력하지 않는다.
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"

import { latestTag, planRelease } from "./release/lib.mjs"

const args = process.argv.slice(2)
const notesFile = args.find((arg) => !arg.startsWith("--"))
if (!notesFile) {
  console.error("본문을 쓸 파일 경로가 없다")
  process.exit(1)
}

const git = (...command) =>
  execFileSync("git", command, { encoding: "utf8", maxBuffer: 64 * 1024 ** 2 })
const listTags = (...options) => git("tag", ...options).split("\n")
// 제목과 본문 사이에 빈 줄이 없는 커밋은 %s가 본문까지 이어 붙이므로 첫 줄만 쓴다
const listTitles = (range) =>
  git("log", "--no-merges", "--format=%B%x00", range)
    .split("\0")
    .map((message) => message.trim().split("\n")[0].trim())

const tags = listTags()
const latest = latestTag(tags)
const release = planRelease({
  tags,
  mergedTags: listTags("--merged", "HEAD"),
  headTags: listTags("--points-at", "HEAD"),
  titles: latest ? listTitles(`${latest}..HEAD`) : [],
  pastTitles: latest ? listTitles(latest) : [],
  major: args.includes("--major"),
})

if (release) {
  writeFileSync(notesFile, release.body)
  console.log(release.tag)
}
