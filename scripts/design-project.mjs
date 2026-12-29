// 디자인 편집기가 고칠 코드를 레포에서 읽는다. 개발 서버와 빌드할 때만 쓰인다.
import { readFileSync, readdirSync } from "node:fs"
import prettier from "prettier"

import { lf } from "./design-pr.mjs"

/** @param {string} src src 폴더의 절대 경로 */
export function readProject(src) {
  /** @type {Record<string, string>} */
  const sources = {}
  for (const entry of readdirSync(src, { recursive: true })) {
    const path = String(entry).replaceAll("\\", "/")
    if (/\.tsx?$/.test(path) && !/\.(?:test|stories)\.|\.gen\./.test(path))
      sources[path] = lf(readFileSync(`${src}/${path}`, "utf8"))
  }
  return {
    sources,
    css: lf(readFileSync(`${src}/app/styles.css`, "utf8")),
    format: async (code, path) => {
      const filepath = `${src}/${path}`
      const config = await prettier.resolveConfig(filepath)
      return prettier.format(code, { ...config, filepath, endOfLine: "lf" })
    },
  }
}
