// 디자인 편집기(/design)가 화면 요소와 코드 위치를 잇도록 tsx에 data-ds 속성을 심는다.
// `vite --mode design`에서만 쓰인다. 운영 빌드에는 들어가지 않는다.
//
// data-ds = "<src 기준 경로>:<클래스 문자열의 시작 위치>|<종류>|<클래스 문자열>"
//   s  이 문자열이 요소의 스타일 전부
//   c  cn("...", 조건)이나 cva("...")처럼 뒤에 다른 스타일이 더 붙음
//   p  컴포넌트에 넘기는 className. 컴포넌트가 props를 펼치면 안쪽 요소의 data-ds를 덮어쓴다
// 같은 상수를 쓰는 요소들은 위치가 같으므로 편집기에서 함께 바뀌는 한 묶음이 된다. 그런
// 상수는 지금 화면에 없는 자리도 알 수 있게 종류 뒤에 쓰는 자리의 수를 적는다. (s8, p2)
//
// data-ds-main·data-ds-name = 공통 컴포넌트 자신의 data-ds와 이름. 쓰는 쪽에서 className을
// 넘기면 data-ds가 그쪽 것으로 덮이므로, 원본도 찾아갈 수 있게 따로 남긴다.
//
// 종류·상태마다 다른 스타일은 화면에서만 어느 것이 쓰였는지 알 수 있어, 그 문자열 맨 앞에
// 표시를 적는다. ds=<위치>|<size=sm 같은 종류, 상태면 ?, 늘 붙으면 빈 값>|<문자열> (인코딩한 한 단어)
// openModal(…, { className })이나 inputClassName으로 넘긴 문자열은 종류 자리에 p를 적고,
// 받은 컴포넌트가 이것을 자기 data-ds로 내보여 className으로 넘긴 것과 똑같이 다룬다.
import { readFileSync } from "node:fs"
import { relative } from "node:path"
import ts from "typescript"

import { styleConstants } from "./design-check/lib.mjs"
import { SKIP } from "./design-pr.mjs"
import { readProject } from "./design-project.mjs"

const SERVER = "virtual:design-server"

const isText = (n) => n && ts.isStringLiteralLike(n)

const isCva = (n) =>
  n && ts.isCallExpression(n) && n.expression.getText() === "cva"

const isTable = (n) => n && ts.isObjectLiteralExpression(n)

/** 파일 안의 문자열·cva·표 상수 목록. 같은 이름이 둘이면 어느 쪽인지 모르므로 뺀다. */
function classConstants(sf) {
  const found = new Map()
  const visit = (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
      const isConst = n.parent.flags & ts.NodeFlags.Const
      const known = found.has(n.name.text)
      found.set(
        n.name.text,
        isConst &&
          !known &&
          [isText, isCva, isTable].some((is) => is(n.initializer))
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

const entriesOf = (table) =>
  isTable(table)
    ? table.properties
        .filter(ts.isPropertyAssignment)
        .map((p) => [p.name.text, p.initializer])
    : []

/** className 값에 들어가는 문자열을 모두 찾는다. name: size=sm 같은 종류, 상태에 따라 붙으면 ?, 늘 붙으면 빈 값 */
function stringsOf(e, { constants, styles }, name = "") {
  const inside = (n, to = name) => stringsOf(n, { constants, styles }, to)
  if (isText(e)) return e.text.trim() ? [{ literal: e, name }] : []
  if (ts.isParenthesizedExpression(e)) return inside(e.expression)
  if (ts.isConditionalExpression(e))
    return [e.whenTrue, e.whenFalse].flatMap((n) => inside(n, name || "?"))
  if (ts.isBinaryExpression(e)) {
    const isAnd = e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    return (isAnd ? [e.right] : [e.left, e.right]).flatMap((n) =>
      inside(n, name || "?")
    )
  }
  if (ts.isCallExpression(e)) {
    if (e.expression.getText() === "cn")
      return e.arguments.flatMap((n) => inside(n))
    const made = constants.get(e.expression.getText())
    if (!isCva(made)) return []
    const [base, options] = made.arguments
    const { variants } = Object.fromEntries(entriesOf(options))
    return [
      ...(isText(base) ? inside(base) : []),
      ...entriesOf(variants).flatMap(([axis, kinds]) =>
        entriesOf(kinds).flatMap(([kind, n]) => inside(n, `${axis}=${kind}`))
      ),
    ]
  }
  // 다른 데도 쓰이는 상수에 표시를 적으면 앱의 동작이 달라질 수 있다
  const isPick = ts.isElementAccessExpression(e)
  const constant = isPick ? e.expression : e
  const found =
    ts.isIdentifier(constant) &&
    styles.has(constant.text) &&
    constants.get(constant.text)
  if (isPick) {
    const axis = /\w+$/.exec(e.argumentExpression.getText()) ?? "?"
    return entriesOf(found).flatMap(([kind, n]) => inside(n, `${axis}=${kind}`))
  }
  return isText(found) ? inside(found) : []
}

/** 파일 안에서 이름마다 쓰인 횟수. 선언은 세지 않는다 */
function usesIn(sf) {
  const uses = new Map()
  const visit = (n) => {
    if (ts.isIdentifier(n)) uses.set(n.text, (uses.get(n.text) ?? -1) + 1)
    ts.forEachChild(n, visit)
  }
  visit(sf)
  return uses
}

/** 요소에 바로 적지 않고 넘긴 스타일. 그런 자리가 아니면 빈 값 */
function passedOf(node) {
  if (ts.isPropertyAssignment(node))
    return (
      node.name.getText() === "className" &&
      ts.isCallExpression(node.parent.parent) &&
      node.initializer
    )
  return (
    ts.isJsxAttribute(node) &&
    /.ClassName$/.test(node.name.getText()) &&
    (node.initializer?.expression ?? node.initializer)
  )
}

/** 받은 className에서 p 표시를 꺼내는 코드. 여럿이면 뒤의 것이 이긴다 */
const PASSED = String.raw`decodeURIComponent(/.*\bds=(\S+?%7Cp\d*%7C\S*)/.exec(className)?.[1] ?? "")`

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
  const styles = styleConstants(sf)
  const uses = usesIn(sf)
  const kindOf = (kind, { parent }) => {
    const n = ts.isVariableDeclaration(parent) && uses.get(parent.name.text)
    return n > 1 ? `${kind}${n}` : kind
  }
  /** @type {Array<{ at: number, text: string }>} */
  const inserts = []
  /** 같은 상수를 여러 요소가 쓰기도 한다 */
  const extras = new Map()
  const visit = (node) => {
    const passed = passedOf(node)
    if (passed)
      for (const extra of stringsOf(passed, { constants, styles }, "p"))
        extras.set(extra.literal, kindOf(extra.name, extra.literal))
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attr = node.attributes.properties.find(
        (a) => ts.isJsxAttribute(a) && a.name.getText() === "className"
      )
      const target = attr && editable(attr.initializer, constants)
      if (target) {
        const isHost = /^[a-z]/.test(node.tagName.getText())
        const kind = kindOf(
          target.mixed ? "c" : isHost ? "s" : "p",
          target.literal
        )
        const id = `${path}:${target.literal.getStart()}`
        const mark = JSON.stringify(`${id}|${kind}|${target.literal.text}`)
        const name = target.mixed && componentOf(node, attr)
        const isReceiver =
          name &&
          attr.initializer.expression.arguments.some(
            (a) => a.getText() === "className"
          )
        // 태그 이름 바로 뒤에 넣어야 뒤따르는 {...props}가 덮어쓸 수 있다
        inserts.push({
          at: node.typeArguments
            ? node.typeArguments.end + 1
            : node.tagName.end,
          text:
            ` data-ds={${isReceiver ? `${PASSED} || ` : ""}${mark}}` +
            (name ? ` data-ds-name="${name}" data-ds-main={${mark}}` : ""),
        })
        if (target.mixed)
          for (const extra of stringsOf(attr.initializer.expression, {
            constants,
            styles,
          }))
            if (extra.literal !== target.literal)
              extras.set(extra.literal, extra.name)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  for (const [literal, name] of extras) {
    const mark = `${path}:${literal.getStart()}|${name}|${literal.text}`
    inserts.push({
      at: literal.getStart() + 1,
      text: `ds=${encodeURIComponent(mark).replaceAll("'", "%27")} `,
    })
  }

  let out = code
  for (const { at, text } of inserts.sort((a, b) => b.at - a.at))
    out = out.slice(0, at) + text + out.slice(at)
  return out
}

/** 스토리북처럼 스토리 파일에 적힌 순서를 함께 내보낸다 */
export const withOrder = (code) => {
  const names = [...code.matchAll(/^export const ([^\s:=]+)/gm)].map(
    (m) => m[1]
  )
  return `${code}\nexport const __namedExportsOrder = ${JSON.stringify(names)}\n`
}

/** @returns {import("vite").Plugin} */
export function designSource() {
  let root = ""
  let src = ""
  let isDev = false
  return {
    name: "pinnned-design-source",
    enforce: "pre",
    configResolved(config) {
      root = config.root.replaceAll("\\", "/")
      src = `${root}/src`
      isDev = config.command === "serve"
    },
    // 서버(src/app/design-server.ts)가 쓸 코드. 배포된 서버에는 레포가 없어 빌드할 때 담아 둔다
    resolveId(id) {
      return id === SERVER ? `\0${SERVER}` : null
    },
    load(id) {
      if (id !== `\0${SERVER}`) return null
      const at = (file) => JSON.stringify(`${root}/scripts/${file}`)
      const answer = `import { respond as answer } from ${at("design-server.mjs")}\n`
      if (isDev)
        return `${answer}import { readProject } from ${at("design-project.mjs")}
export const respond = (request) =>
  answer(request, () => readProject(${JSON.stringify(src)}))`
      const { sources, css } = readProject(src)
      const { plugins, tailwindStylesheet, tailwindFunctions, ...style } =
        JSON.parse(readFileSync(`${root}/.prettierrc`, "utf8"))
      // ponytail: 배포판은 클래스 순서를 정렬하지 않는다. 결과는 같고 줄 모양만 다르다. PR을 실제로 만들 때 정리한다
      return `${answer}import { format } from "prettier/standalone"
import * as estree from "prettier/plugins/estree"
import * as typescript from "prettier/plugins/typescript"
const project = {
  sources: ${JSON.stringify(sources)},
  css: ${JSON.stringify(css)},
  format: (code) => format(code, { ...${JSON.stringify(style)}, parser: "typescript", plugins: [estree, typescript] }),
}
export const respond = (request) =>
  answer(request, () => project)`
    },
    transform(code, id) {
      const [file, query = ""] = id.split("?")
      if (!file.endsWith(".tsx") || /\b(?:raw|url)\b/.test(query)) return null
      const path = relative(src, file).replaceAll("\\", "/")
      if (path.startsWith("..") || SKIP.test(path)) return null
      // 스토리는 보여주기만 한다. 불러온 뒤에는 적힌 순서를 알 수 없어 따로 적어 둔다
      if (/\.stories\./.test(path)) return { code: withOrder(code), map: null }
      return { code: annotate(code, path), map: null }
    },
  }
}
