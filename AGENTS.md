# AGENTS.md (Codex entrypoint)

Source of truth is `.claude/`. This file is a map. Do not restate rules here.

## Commands

- dev `pnpm dev` (3000) · storybook `pnpm storybook` (6006)
- verify `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm build` · one test `pnpm vitest run <path>`
- UI screenshots/measure `pnpm ui:shot <route>` → `.ui-shots/` (contract in `.claude/rules/ui.md`; run `pnpm exec playwright install chromium` once)

## Read before substantial work (in order)

1. `.claude/rules/behavior.md`
2. `.claude/rules/simplicity.md`
3. `.claude/rules/front.md` when editing `src/**/*.ts` or `src/**/*.tsx`
4. `.claude/rules/backend.md` for backend integration work
5. `.claude/rules/ui.md` when editing `src/**/*.tsx` or `src/app/styles.css`
6. `.claude/rules/wiki.md` when changing product behavior or backend contracts

## Non-negotiable

- No `git commit` without the user approving that specific commit. Exceptions: `/gone-gaming`, the `weekly-triage` GitHub Actions run (`.github/weekly-triage/PROMPT.md`) after verification passes, and design-fix after the designer approves the before/after.
- On a `design/*` branch, or when the user says they are a designer or asks for a small visual fix as one → follow `.claude/skills/design-fix/SKILL.md` (open the file directly; do not rely on skill discovery).
- Any commit request → follow `.claude/skills/commit/SKILL.md`. Any PR request → `.claude/skills/pr/SKILL.md`. Natural-language skill triggers are unreliable; follow the file regardless.
- Change only what the request requires. Reuse `src/shared` code and design tokens before adding anything new.
- Branch from `dev` and open PRs to `dev` (dev deploy). `main` is production; it only receives the `release-pr.yml` dev → main PR (merge commit) or hotfixes. That PR auto-merges every Monday after automated review and CI, unless login/upload/data-saving files changed or it has the `hold` label.
- Versions: after a successful production deploy, `deploy.yml` creates the tag and GitHub release (two digits, from `v1.0`). A `feat` bumps the second digit; fix-only deploys create nothing, and fixes are not listed in notes. The first digit is bumped only by running `deploy.yml` manually (branch `main`, `major` checked). The title and first `- ` body line of `feat` commits are published as patch notes (feature name and summary), so write both as short Korean noun phrases with only what users will notice (e.g. `해외 여행 기록 지원` / `전 세계 지도에서 나라별로 기록`), and use `ci`/`chore` etc. for anything else.
- Production errors flow `/report-error` → Notion QA DB. Weekly triage prompt: `.github/weekly-triage/PROMPT.md`; Notion CLI: `scripts/qa-notion.mjs`.

## Skills, agents, hooks

- Skills: `.claude/skills/*/SKILL.md`. Codex discovers them through `.agents/skills`, a symlink to `.claude/skills`. On Windows the link checks out as a text file unless `git config core.symlinks true` is set before checkout (`git checkout -- .agents/skills` to repair).
- Codex agent wrappers: `.codex/agents/*.toml` point at `.claude/agents/*/AGENT.md`.
- Hooks: `.codex/hooks.json` mirrors `.claude/settings.json`. The Stop hook runs typecheck + eslint on changed ts/tsx; exit 2 means fix the reported errors and continue.

## Search

- Prefer gitignore-aware search. With `find`/`grep -r`, exclude `node_modules`, `.output`, `storybook-static`, `.ui-shots`.
- Open `node_modules` only for a specific package API, by its direct path. Never scan it.
- If the same search repeats with the same result, stop and change approach or ask.

## Figma

- Given a Figma URL, use Figma MCP first, check existing components and tokens, and match the referenced frame on mobile layout.
