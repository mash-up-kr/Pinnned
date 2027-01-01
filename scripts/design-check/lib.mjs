// 디자이너 수정(design/* 브랜치)의 범위 판정. git·파일 접근 없는 순수 함수만 둔다.
//   pass    스타일 값만 바뀜
//   review  가능하지만 FE가 봐야 함 (공용 컴포넌트, 문구, 순서, 조건부 스타일, 토큰 밖 값)
//   blocked 디자이너 작업 범위를 넘음 (로직, 새 파일, 설정)
// 모르는 것은 통과시키지 않는다: 모르는 클래스는 review, 모르는 구조 변경은 blocked.
import ts from "typescript"

export const MAX_FILES = 5
export const MAX_LINES = 50

const RANK = { pass: 0, review: 1, blocked: 2 }
const worst = (levels) =>
  levels.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), "pass")

/** styles.css에서 색상·타이포 토큰 이름을 읽는다. */
export function parseTokens(css) {
  const names = (prefix) =>
    new Set(
      [...css.matchAll(new RegExp(`--${prefix}-([a-z0-9-]+?)\\s*:`, "g"))]
        .map((m) => m[1])
        .filter((n) => !n.includes("--"))
    )
  return { colors: names("color"), texts: names("text") }
}

// ---------- 클래스 ----------
const LEN = String.raw`(?:\d+(?:\.\d+)?|px|\[-?\d+(?:\.\d+)?px\])`
const PASS_CLASS = [
  new RegExp(`^-?(?:p|m)[trblxyse]?-${LEN}$`),
  new RegExp(`^(?:gap(?:-[xy])?|-?space-[xy]|size|w|h)-${LEN}$`),
  new RegExp(`^border(?:-[trblxyse])?(?:-${LEN})?$`),
  /^border-(?:solid|dashed|dotted|none)$/,
  new RegExp(
    `^rounded(?:-(?:[trblse]|tl|tr|bl|br|ss|se|es|ee))?(?:-(?:none|xs|sm|md|lg|xl|2xl|3xl|4xl|full|\\[\\d+(?:\\.\\d+)?px\\]))?$`
  ),
  /^font-(?:normal|medium|semibold|bold)$/,
  /^leading-(?:none|tight|snug|normal|relaxed|loose|\d+(?:\.\d+)?|\[\d+(?:\.\d+)?(?:px)?\])$/,
  /^tracking-(?:tighter|tight|normal|wide|wider|\[-?\d+(?:\.\d+)?px\])$/,
  /^text-(?:left|center|right)$/,
]

/** 바뀐 클래스 하나를 판정한다. 통과면 null, 아니면 FE가 볼 이유. */
export function classReason(cls, tokens) {
  if (cls.includes(":"))
    return `눌렸거나 꺼졌을 때처럼 상태에 따라 달라지는 스타일이 바뀜: \`${cls}\``
  if (PASS_CLASS.some((re) => re.test(cls))) return null
  const color = /^(?:text|bg|border(?:-[trblxyse])?)-(.+)$/.exec(cls)
  if (color && tokens.colors.has(color[1])) return null
  const text = /^text-(.+)$/.exec(cls)
  if (text && tokens.texts.has(text[1])) return null
  if (/^text-\[\d/.test(cls)) return `토큰에 없는 글자 크기 \`${cls}\``
  if (/^(?:text|bg|border)-\[/.test(cls)) return `토큰에 없는 색상 \`${cls}\``
  return `자동 판정 대상이 아닌 스타일 \`${cls}\``
}

function classDiff(before, after) {
  const a = before.split(/\s+/).filter(Boolean)
  const b = after.split(/\s+/).filter(Boolean)
  return [
    ...a.filter((c) => !b.includes(c)),
    ...b.filter((c) => !a.includes(c)),
  ]
}

// ---------- 코드 구조 비교 ----------
const TEXT_ATTRS = new Set(["aria-label", "alt", "title", "placeholder"])
const SIZE_ATTRS = new Set(["size", "width", "height", "strokeWidth"])
const CLASS_NAME = /^className$|ClassName$|Cls$/

const isText = (n) =>
  ts.isStringLiteral(n) ||
  n.kind === ts.SyntaxKind.NoSubstitutionTemplateLiteral
const isTemplatePart = (n) =>
  ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)
const calleeName = (n) =>
  ts.isCallExpression(n) && ts.isIdentifier(n.expression)
    ? n.expression.text
    : null

const unwrap = (n) =>
  ts.isParenthesizedExpression(n) ? unwrap(n.expression) : n

/** 괄호·끝 쉼표처럼 prettier가 줄바꿈하며 넣고 빼는 것과 공백뿐인 JSX 텍스트는 무시한다. */
function childrenOf(node, sf) {
  const kids = node.getChildren(sf).map(unwrap)
  return kids.filter((k, i) => {
    if (ts.isJsxText(k)) return k.text.trim() !== ""
    if (k.kind !== ts.SyntaxKind.CommaToken || i !== kids.length - 1)
      return true
    // 배열의 끝 쉼표 앞이 비어 있으면(`[a,,]`) 길이가 달라진다
    return i > 0 && ts.isOmittedExpression(kids[i - 1])
  })
}

/**
 * 문자열이 어떤 맥락에 있는지 자식에게 물려준다: class | condClass | copy | size | style | null
 * @param styles 이름에 className이 없어도 스타일인 상수 (styleConstants)
 */
function contextFor(parent, child, ctx, styles = new Map()) {
  if (ts.isJsxAttribute(parent)) {
    if (child === parent.name) return null
    const name = parent.name.getText()
    if (CLASS_NAME.test(name)) return "class"
    if (TEXT_ATTRS.has(name)) return "copy"
    if (SIZE_ATTRS.has(name)) return "size"
    if (name === "style") return "style"
    return null
  }
  if (ts.isVariableDeclaration(parent) && child === parent.initializer) {
    if (!ts.isIdentifier(parent.name)) return null
    const { text } = parent.name
    return CLASS_NAME.test(text) ? "class" : (styles.get(text) ?? null)
  }
  if (ts.isCallExpression(parent)) {
    if (child === parent.expression) return null
    const name = calleeName(parent)
    if (name === "cn") return ctx === "condClass" ? ctx : "class"
    if (name === "cva") return "condClass"
    if (name === "t") return "copy"
    return null
  }
  // openModal(…, { className: "…" })처럼 요소 밖에서 넘기는 스타일
  if (ts.isPropertyAssignment(parent)) {
    if (child === parent.name) return null
    return CLASS_NAME.test(parent.name.getText()) && ctx !== "condClass"
      ? "class"
      : ctx
  }
  if (ctx === null) return null
  const isClass = ctx === "class" || ctx === "condClass"
  if (ts.isConditionalExpression(parent)) {
    if (child === unwrap(parent.condition)) return null
    return isClass ? "condClass" : null
  }
  if (ts.isBinaryExpression(parent)) {
    const logical = [
      ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.QuestionQuestionToken,
    ].includes(parent.operatorToken.kind)
    return isClass && logical && child === unwrap(parent.right)
      ? "condClass"
      : null
  }
  if (ts.isTemplateExpression(parent) || ts.isTemplateSpan(parent)) {
    if (!isClass) return null
    return ts.isTemplateSpan(parent) && child === unwrap(parent.expression)
      ? null
      : "condClass"
  }
  // sizes[size]처럼 종류마다 다른 스타일을 모아 둔 표
  if (ts.isElementAccessExpression(parent))
    return isClass && child === parent.expression ? "condClass" : null
  if (ts.isFunctionLike(parent)) return null
  return ctx
}

/**
 * 이 파일에서 className·cn()에만 쓰이는 상수와 그 맥락. 이름과 상관없이 스타일이다.
 * 밖으로 내보낸 것은 다른 데 쓰일 수 있어 뺀다.
 */
export function styleConstants(sf) {
  const uses = new Map()
  const use = (name, ctx) => uses.set(name, [...(uses.get(name) ?? []), ctx])
  const visit = (n, ctx) => {
    if (
      ts.isVariableDeclaration(n) &&
      ts.getCombinedModifierFlags(n) & ts.ModifierFlags.Export
    )
      use(n.name.getText(), null)
    const owner = n.kind === ts.SyntaxKind.SyntaxList ? n.parent : n
    for (const k of childrenOf(n, sf)) {
      if (ts.isVariableDeclaration(n) && k === n.name) continue
      const next = contextFor(owner, k, ctx)
      if (ts.isIdentifier(k)) use(k.text, next)
      else visit(k, next)
    }
  }
  visit(sf, null)
  const found = new Map()
  for (const [name, all] of uses)
    if (all.every((ctx) => ctx === "class" || ctx === "condClass"))
      found.set(name, all.includes("condClass") ? "condClass" : "class")
  return found
}

const classAttrOf = (attrs) =>
  attrs.find(
    (a) =>
      ts.isJsxAttribute(a) &&
      a.name.getText() === "className" &&
      a.initializer &&
      ts.isStringLiteral(a.initializer)
  )

const comments = (sf) => {
  const found = new Map()
  const visit = (n) => {
    if (ts.isJsxText(n)) return
    for (const r of [
      ...(ts.getLeadingCommentRanges(sf.text, n.pos) ?? []),
      ...(ts.getTrailingCommentRanges(sf.text, n.end) ?? []),
    ])
      found.set(r.pos, sf.text.slice(r.pos, r.end).replace(/\s+/g, " "))
    n.getChildren(sf).forEach(visit)
  }
  visit(sf)
  return [...found.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1])
}

/** tsx 수정 전/후를 비교해 finding 목록을 돌려준다. */
export function compareTsx(before, after, tokens) {
  const parse = (text) =>
    ts.createSourceFile(
      "f.tsx",
      text,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX
    )
  const A = parse(before)
  const B = parse(after)
  const findings = []
  const add = (node, level, reason) =>
    findings.push({
      level,
      reason,
      line: B.getLineAndCharacterOfPosition(node.getStart(B)).line + 1,
    })
  if (B.parseDiagnostics.length > 0) {
    add(B, "blocked", "코드 문법이 깨짐")
    return findings
  }

  const diffClasses = (node, x, y, ctx) => {
    for (const cls of new Set(classDiff(x, y))) {
      if (ctx === "condClass")
        add(
          node,
          "review",
          `눌렸거나 꺼졌을 때처럼 상태에 따라 달라지는 스타일이 바뀜: \`${cls}\``
        )
      else {
        const reason = classReason(cls, tokens)
        if (reason) add(node, "review", reason)
      }
    }
  }
  const styles = styleConstants(A)
  const logic = (node) => add(node, "blocked", "동작·구조 코드가 바뀜")
  const shape = (n, sf) => n.getText(sf).replace(/\s+/g, " ").trim()

  const walk = (a, b, ctx) => {
    if (a.kind !== b.kind) return logic(b)

    if (ts.isJsxText(a)) {
      if (shape(a, A) !== shape(b, B)) add(b, "review", "문구가 바뀜")
      return
    }
    if (isText(a) || isTemplatePart(a)) {
      if (a.text === b.text) return
      if (ctx === "class" || ctx === "condClass")
        return diffClasses(b, a.text, b.text, ctx)
      if (ctx === "copy") return add(b, "review", "문구가 바뀜")
      if (ctx === "style") return add(b, "review", "인라인 스타일이 바뀜")
      return logic(b)
    }
    if (ts.isNumericLiteral(a)) {
      if (a.text === b.text) return
      if (ctx === "size") return add(b, "review", "크기 속성이 바뀜")
      if (ctx === "style") return add(b, "review", "인라인 스타일이 바뀜")
      return logic(b)
    }

    const ka = childrenOf(a, A)
    const kb = childrenOf(b, B)
    if (ka.length === 0 && kb.length === 0) {
      if (a.getText(A) !== b.getText(B)) logic(b)
      return
    }

    // 스타일이 없던 요소에 className="..."을 새로 붙이거나 떼는 경우
    if (a.parent && ts.isJsxAttributes(a.parent) && ka.length !== kb.length) {
      const ca = classAttrOf(ka)
      const cb = classAttrOf(kb)
      if (Boolean(ca) !== Boolean(cb)) {
        diffClasses(
          cb ?? b,
          ca?.initializer.text ?? "",
          cb?.initializer.text ?? "",
          "class"
        )
        const ra = ka.filter((k) => k !== ca)
        const rb = kb.filter((k) => k !== cb)
        if (ra.length !== rb.length) return logic(b)
        ra.forEach((k, i) => walk(k, rb[i], null))
        return
      }
    }

    // 같은 요소들의 순서만 바뀐 경우
    const inJsx =
      a.parent && (ts.isJsxElement(a.parent) || ts.isJsxFragment(a.parent))
    if (inJsx && ka.length === kb.length) {
      const sa = ka.map((k) => shape(k, A))
      const sb = kb.map((k) => shape(k, B))
      if (
        sa.join("\0") !== sb.join("\0") &&
        [...sa].sort().join("\0") === [...sb].sort().join("\0")
      )
        return add(b, "review", "요소 순서가 바뀜")
    }

    if (ka.length !== kb.length) return logic(b)
    ka.forEach((k, i) => {
      // SyntaxList(인자·속성 목록)는 부모의 맥락을 그대로 잇는다
      const owner = a.kind === ts.SyntaxKind.SyntaxList ? a.parent : a
      walk(k, kb[i], contextFor(owner, k, ctx, styles))
    })
  }
  walk(A, B, null)

  if (comments(A).join("\n") !== comments(B).join("\n"))
    add(B, "review", "주석이 바뀜")
  return findings
}

// ---------- 파일 ----------
function checkFile(file, tokens) {
  const { path, status, before, after } = file
  const one = (level, reason) => [{ level, reason, line: null }]
  if (/^src\/shared\/assets\/.+\.(svg|png|jpg|webp)$/.test(path))
    return one("review", "이미지·아이콘 파일이 바뀜")
  if (status !== "M")
    return one("blocked", "파일을 새로 만들거나 지우거나 옮김")
  if (path === "src/app/styles.css")
    return one("review", "여러 화면이 함께 쓰는 색이나 글자 스타일이 바뀜")
  if (!/^src\/.+\.tsx$/.test(path))
    return one("blocked", "화면 스타일이 아닌 파일이 바뀜")
  if (/\.test\.tsx$/.test(path)) return one("blocked", "테스트 파일이 바뀜")

  const findings = compareTsx(before, after, tokens)
  if (/^src\/(shared|app)\//.test(path))
    findings.push({
      level: "review",
      reason: "여러 화면이 함께 쓰는 공통 요소가 바뀜",
      line: null,
    })
  return findings
}

/**
 * @param files [{ path, status, before, after }] status는 git name-status의 첫 글자
 * @param lines 바뀐 줄 수
 * @param css   기준 브랜치의 styles.css
 */
export function judge({ files, lines, css }) {
  const tokens = parseTokens(css)
  const findings = files.flatMap((f) =>
    checkFile(f, tokens).map((x) => ({ ...x, path: f.path }))
  )
  const big = (reason) =>
    findings.push({ level: "review", reason, path: null, line: null })
  if (files.length > MAX_FILES)
    big(`파일 ${files.length}개 변경 (기준 ${MAX_FILES}개)`)
  if (lines > MAX_LINES) big(`${lines}줄 변경 (기준 ${MAX_LINES}줄)`)
  return { verdict: worst(findings.map((f) => f.level)), findings }
}

const TITLE = {
  pass: "✅ 스타일 값만 바뀌었어요",
  review: "⚠️ FE 리뷰가 필요해요",
  blocked: "⛔ 디자이너 작업 범위를 넘었어요",
}
const NOTE = {
  pass: "자동 머지 기준을 만족해요. 지금은 시험 기간이라 머지는 FE가 해요.",
  review: "아래 항목을 FE가 확인한 뒤 머지해 주세요.",
  blocked: "⛔ 항목을 되돌리고 FE에게 이슈로 전달해 주세요.",
}

export function toMarkdown({ verdict, findings }) {
  const seen = new Set()
  const rows = [...findings]
    .sort((a, b) => RANK[b.level] - RANK[a.level])
    .map((f) => {
      const where = f.path
        ? ` — \`${f.path}${f.line ? `:${f.line}` : ""}\``
        : ""
      return `- ${f.level === "blocked" ? "⛔" : "⚠️"} ${f.reason}${where}`
    })
    .filter((r) => !seen.has(r) && seen.add(r))
  return [
    `## ${TITLE[verdict]}`,
    "",
    NOTE[verdict],
    ...(rows.length ? ["", ...rows] : []),
  ].join("\n")
}
