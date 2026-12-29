// 디자인 편집기(/design)가 화면 요소와 코드 위치를 잇도록 tsx에 data-ds 속성을 심는다.
// `vite --mode design`에서만 쓰인다. 운영 빌드에는 들어가지 않는다.
//
// data-ds = "<src 기준 경로>:<클래스 문자열의 시작 위치>|<종류>|<클래스 문자열>"
//   s  이 문자열이 요소의 스타일 전부
//   c  cn("...", 조건)이나 cva("...")처럼 뒤에 다른 스타일이 더 붙음
//   p  컴포넌트에 넘기는 className. 컴포넌트가 props를 펼치면 안쪽 요소의 data-ds를 덮어쓴다
// 같은 상수를 쓰는 요소들은 위치가 같으므로 편집기에서 함께 바뀌는 한 묶음이 된다.
//
// data-ds-main·data-ds-name = 공통 컴포넌트 자신의 data-ds와 이름. 쓰는 쪽에서 className을
// 넘기면 data-ds가 그쪽 것으로 덮이므로, 원본도 찾아갈 수 있게 따로 남긴다.
import { relative } from "node:path"
import ts from "typescript"

import { previewPr, screensFor } from "./design-pr.mjs"

// 편집기 자신과, 앱 화면을 감싸는 데스크톱 틀은 고칠 대상이 아니다
const SKIP = /^(?:pages\/design-editor|widgets\/desktop-guide)\//

const isText = (n) => n && ts.isStringLiteralLike(n)

const isCva = (n) =>
  n && ts.isCallExpression(n) && n.expression.getText() === "cva"

/** 파일 안의 `const xxxCls = "..."`와 `const xxxVariants = cva("...")` 목록. 같은 이름이 둘이면 어느 쪽인지 모르므로 뺀다. */
function classConstants(sf) {
  const found = new Map()
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
      const isConst = n.parent.flags & ts.NodeFlags.Const
      const known = found.has(n.name.text)
      found.set(
        n.name.text,
        isConst && !known && (isText(n.initializer) || isCva(n.initializer))
          ? n.initializer
          : null
      )
    }
    // 함수 인자가 상수와 이름이 같을 수 있다
    if (ts.isBindingElement(n) || ts.isParameter(n))
      if (ts.isIdentifier(n.name)) found.set(n.name.text, null)
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return found
}

/** className 값에서 고칠 문자열을 찾는다. 확실하지 않으면 null (편집기에서 고를 수 없다). */
function editable(initializer, constants) {
  const literalOf = (e) => {
    const found = e && ts.isIdentifier(e) ? constants.get(e.text) : e
    return isText(found) ? found : null
  }
  /** cva로 만든 버튼은 모든 종류가 함께 쓰는 첫 문자열만 고칠 수 있다 */
  const baseOf = (e) => {
    if (!e || !ts.isCallExpression(e) || !ts.isIdentifier(e.expression))
      return null
    const made = constants.get(e.expression.text)
    return isCva(made) && isText(made.arguments[0]) ? made.arguments[0] : null
  }
  if (isText(initializer)) return { literal: initializer, mixed: false }
  const e =
    initializer && ts.isJsxExpression(initializer) && initializer.expression
  if (!e) return null
  const isCn = ts.isCallExpression(e) && e.expression.getText() === "cn"
  const first = isCn ? e.arguments[0] : e
  const base = baseOf(first)
  if (base) return { literal: base, mixed: true }
  const literal = literalOf(first)
  return literal ? { literal, mixed: isCn && e.arguments.length > 1 } : null
}

/** 받은 className을 뒤에 붙이고 props를 펼치는 요소의 컴포넌트 이름. 그런 요소가 아니면 null */
function componentOf(node, attr) {
  if (
    !/\bclassName\b/.test(attr.initializer.getText()) ||
    !node.attributes.properties.some(ts.isJsxSpreadAttribute)
  )
    return null
  for (let n = node.parent; n; n = n.parent)
    if (
      (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n)) &&
      /^[A-Z]\w*$/.test(n.name?.getText() ?? "")
    )
      return n.name.getText()
  return null
}

/** @param {string} source @param {string} path src 기준 경로 */
export function annotate(source, path) {
  // GitHub의 파일은 LF다. 위치를 그 기준으로 맞춘다.
  const code = source.replace(/\r\n/g, "\n")
  const sf = ts.createSourceFile(
    path,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  )
  const constants = classConstants(sf)
  /** @type {Array<{ at: number, text: string }>} */
  const inserts = []
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attr = node.attributes.properties.find(
        (a) => ts.isJsxAttribute(a) && a.name.getText() === "className"
      )
      const target = attr && editable(attr.initializer, constants)
      if (target) {
        const isHost = /^[a-z]/.test(node.tagName.getText())
        const kind = target.mixed ? "c" : isHost ? "s" : "p"
        const id = `${path}:${target.literal.getStart()}`
        const mark = `{${JSON.stringify(`${id}|${kind}|${target.literal.text}`)}}`
        const name = target.mixed && componentOf(node, attr)
        // 태그 이름 바로 뒤에 넣어야 뒤따르는 {...props}가 덮어쓸 수 있다
        inserts.push({
          at: node.typeArguments
            ? node.typeArguments.end + 1
            : node.tagName.end,
          text:
            ` data-ds=${mark}` +
            (name ? ` data-ds-name="${name}" data-ds-main=${mark}` : ""),
        })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  let out = code
  for (const { at, text } of inserts.sort((a, b) => b.at - a.at))
    out = out.slice(0, at) + text + out.slice(at)
  return out
}

/** @returns {import("vite").Plugin} */
export function designSource() {
  let src = ""
  return {
    name: "pinnned-design-source",
    enforce: "pre",
    configResolved(config) {
      src = `${config.root}/src`
    },
    // 편집기가 쓰는 주소. 읽고 계산만 하며 코드나 GitHub를 바꾸지 않는다
    configureServer(server) {
      server.middlewares.use("/__design", async (req, res) => {
        const reply = (status, data) => {
          res.statusCode = status
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(JSON.stringify(data))
        }
        try {
          const url = new URL(req.url ?? "/", "http://localhost")
          if (url.pathname === "/screens")
            return reply(200, screensFor(src, url.searchParams.get("path")))
          if (url.pathname !== "/pr" || req.method !== "POST")
            return reply(404, { message: "없는 주소" })
          let body = ""
          for await (const chunk of req) body += chunk
          reply(200, await previewPr(src, JSON.parse(body)))
        } catch (e) {
          reply(400, { message: e instanceof Error ? e.message : String(e) })
        }
      })
    },
    transform(code, id) {
      const [file, query = ""] = id.split("?")
      if (!file.endsWith(".tsx") || /\b(?:raw|url)\b/.test(query)) return null
      const path = relative(src, file).replaceAll("\\", "/")
      if (path.startsWith("..") || SKIP.test(path)) return null
      return { code: annotate(code, path), map: null }
    },
  }
}
