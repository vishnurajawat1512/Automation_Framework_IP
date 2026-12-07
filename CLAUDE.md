# Automation Framework (Rent Savvy QA)

TypeScript Cucumber framework: Playwright web tests (`features/ui`, `src/ui`), Appium Android tests
(`features/android`, `src/app`), API tests (`features/api`). Setup and commands are in `README.md`.

For exploring Rent Savvy screens, adding test cases, or running/extending the E2E flows, use the
`rent-savvy-qa` skill (`.claude/skills/rent-savvy-qa/SKILL.md`). For SND CRM staging testing, test
reports and filing bugs in Jira, use the `crm-qa` skill (`.claude/skills/crm-qa/SKILL.md`).

## Rules

- Run scenarios by tag (`--tags` or the npm scripts), never by feature file path: `cucumber.js`
  loads every feature, so a path argument runs the whole suite including the sandbox E2E flows.
- The E2E flows make real changes on the octopi-labs sandbox. Paying the onboarding fee is a
  charge and needs `E2E_ALLOW_ONBOARDING_PAYMENT=true` for that run only; confirm with the user first.
- Don't edit `.env`; pass one-off settings on the command line.
- Before any Android run, `npm run apps:install` installs new APKs dropped into
  `~/Downloads/rentSavvy` (newest file per app; it skips builds already installed).
- Android work needs the emulator and Appium (`npm run appium:start`, with `ANDROID_HOME` and
  `JAVA_HOME` set as in the README). Android runs are visible on the emulator; `HEADLESS` only
  affects web tests.
- Rent Savvy app scenarios keep both apps signed in and switch between them (only signing in
  when an app shows its login screen); set `RENT_SAVVY_KEEP_SIGNED_IN=false` to sign in and out
  per scenario (After hook in `src/support/hooks.ts`).
- Never delete anything in Jira (issues, comments, attachments, links), by any means, even issues
  created by mistake; ask the user to do it. File bugs only when asked (`scripts/jira-create-bugs.mjs`).
- Secrets go in `.env` only; `.env.example` is tracked by git and keeps blank values.
- Before finishing a change: `npm run typecheck`, `npx eslint src`, a `--dry-run` of the affected
  tags, then run them and report the real pass/fail counts.
