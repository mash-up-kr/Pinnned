# udumeoli-web

TanStack Start(SSR) · React 19 · TS strict · Tailwind 4 · shadcn/ui · pnpm. FSD 레이어: `src/app · pages · widgets · features · entities · shared`.

## Commands

- dev: `pnpm dev` (3000) · storybook: `pnpm storybook` (6006)
- verify: `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm build`
- 단일 테스트: `pnpm vitest run <path>`
- 디자이너용 화면 편집기: `pnpm dev:design` → http://localhost:3100/design (`src/pages/design-editor`, 코드 위치 표시는 `scripts/design-source.mjs`). 운영 빌드에는 안 들어간다.
- UI 확인: `pnpm ui:shot <route> [--measure "<sel>"]` → `.ui-shots/` (규칙·뷰포트는 `.claude/rules/ui.md`). 첫 사용 전 1회 `pnpm exec playwright install chromium`

## Branches

- 작업 브랜치는 `dev`에서 따고 `dev`로 PR(→ dev.pinnned.co.kr). `main`은 운영(→ www, 앱 WebView)이며 `release-pr.yml`의 dev → main PR(merge commit)로만 반영. 매주 월요일 자동 검토·CI 통과 시 자동 병합되고, 로그인·업로드·저장 파일이 바뀌면 사람이 병합한다(보류는 `hold` 라벨). hotfix만 main 직행 후 dev에 병합.
- 버전: 운영 배포가 성공하면 `deploy.yml`이 태그·GitHub 릴리즈를 만든다(`v1.0`부터 두 자리). `feat`가 있으면 뒷자리를 올리고, 수정만 있으면 만들지 않는다(본문에도 싣지 않음). 앞자리는 `deploy.yml` 수동 실행(main, major 체크)으로만. `feat` 커밋의 제목과 본문의 첫 `- ` 줄이 패치노트의 기능 이름과 설명으로 그대로 공개되니, 둘 다 사용자가 겪는 변화의 핵심만 짧은 명사형으로 적고(예: `해외 여행 기록 지원` / `전 세계 지도에서 나라별로 기록`) 그런 변화가 아니면 `ci`·`chore` 등으로 적는다.

## Rules (`.claude/rules`, 자동 로드)

- `behavior.md` · `simplicity.md`: 항상 · `front.md`: `src/**/*.ts(x)` 작업 시 · `ui.md`: `src/**/*.tsx`·`styles.css` 작업 시 · `backend.md`: BE 연동 작업 · `wiki.md`: 제품 동작·BE 계약 작업 시

## Skills (`.claude/skills`)

- `design/*` 브랜치이거나 디자이너의 화면 수정 요청이면 `/design-fix` 절차를 따른다.
- 커밋·PR 요청은 자연어여도 반드시 `/commit` · `/pr` 절차를 따른다 (자동 트리거 불신).
- TanStack Start/Router API가 불확실하면 `/tanstack-docs`.

## Search

- 파일·내용 검색은 Grep·Glob 도구(gitignore 준수)를 쓴다. Bash `find`/`grep -r`를 쓰면 `node_modules`, `.output`, `storybook-static`, `.ui-shots`를 제외한다.
- `node_modules` 안은 특정 패키지의 API·타입을 확인할 때만 그 패키지 경로를 직접 연다. 전체 탐색 금지.
- 같은 검색을 두 번 해서 같은 결과면 멈추고 접근을 바꾸거나 사용자에게 묻는다.

## Gotchas

- Stop 훅이 변경된 ts/tsx에 typecheck + eslint를 돌린다. 실패하면 턴이 끝나지 않는다. 에러를 고치거나, 내 변경과 무관한 기존 에러면 그 사실을 보고한다.
- 커밋 시 lint-staged가 `eslint --fix` + prettier로 재포맷한다. 커밋 후 diff를 다시 확인한다.
- nitro dev의 `ssr is unavailable` · `getBuiltins` 타임아웃은 dev 서버 재시작으로 해결된다. 코드·env 문제가 아니다.
- `AGENTS.md`는 Codex용 미러다. 원본은 `.claude/`.
- 운영 에러는 `/report-error` 서버 라우트 → 노션 QA DB로 간다. 주간 트리아지 프롬프트는 `.github/weekly-triage/PROMPT.md`(급증하면 `error-burst.yml`이 그날 바로 실행), 노션 조작은 `scripts/qa-notion.mjs`.
