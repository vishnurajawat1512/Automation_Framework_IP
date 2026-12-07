---
name: rent-savvy-qa
description: Explore Rent Savvy broker/tenant web pages and Android app screens, add Cucumber UI test cases and page objects for them, and run or extend the broker-to-tenant E2E flow (web or Android, two-phase submit/continue). Use when asked to map new screens, add or extend test cases, automate a Rent Savvy journey, or run the Rent Savvy E2E suites.
---

# Rent Savvy QA automation

TypeScript + Cucumber framework: Playwright for the broker/tenant **web** apps, Appium/WebdriverIO
for the installed broker/tenant **Android** apps. Read `README.md` for setup; this skill covers how
to explore screens, add tests, and run the E2E safely.

## Safety rules (always)

- Sandbox only. The E2E creates properties, Rent Plans and applications, and accepts terms and
  offers on the octopi-labs sandbox. Never point it at other hosts.
- Paying the AED 300 onboarding fee is a charge; it only runs with `E2E_ALLOW_ONBOARDING_PAYMENT=true`,
  passed on the command line for that run. Ask before enabling it and never tap Pay outside the
  test. Never tap "Delete Account Request".
- Never change `.env` without asking; pass one-off settings on the command line.
- Select scenarios with `--tags`, never file paths: `cucumber.js` always loads every feature, so a
  path argument runs the whole suite, including both E2E journeys.
- Don't use `--format` on the command line when results should reach Allure; it replaces the
  configured reporters. Use the npm scripts, or add `--format summary:<file>` alongside them.
- Don't print or copy secrets (passwords, JWTs shown in the app's network inspector).

## Prerequisites for Android work

Emulator booted with both apps installed, and Appium running in its own terminal:

```sh
export ANDROID_HOME="$HOME/Library/Android/sdk"
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
npm run appium:start            # listens on 127.0.0.1:4723
```

Check with `curl -s 127.0.0.1:4723/status`. Android tests run on the visible emulator; `HEADLESS`
only affects the web browser.

New builds arrive as APKs in `~/Downloads/rentSavvy` (`RENT_SAVVY_APK_DIR`); file names don't
identify the app. Run `npm run apps:install` before every Android run: it installs the newest APK
per app when it is newer than the device's build (`-- --force` reinstalls; `-- --fresh` uninstalls first) and prints the
installed versions. After an install, rerun the UI suites to find screens that changed.

## Workflow: add test cases for a screen

1. **Map the screen first, never guess selectors.**
   - Web: `npx ts-node --transpile-only --project tsconfig.json .claude/skills/rent-savvy-qa/scripts/explore-web.ts <broker|tenant> <route>...`
     prints headings, buttons, links and fields. Existing maps live in `docs/*-page-map.md`; update them.
   - Android: `npx ts-node --transpile-only --project tsconfig.json .claude/skills/rent-savvy-qa/scripts/explore-app.ts <broker|tenant> [actions]`
     (actions documented at the top of the script). Chain navigation actions in one call, e.g.
     `explore-app.ts broker fresh wait:3000 desc:Pipeline full`. Take a screenshot with
     `~/Library/Android/sdk/platform-tools/adb exec-out screencap -p > /tmp/s.png` when the tree
     and the screen disagree (dropdown lists are invisible to UiAutomator).
2. **Reuse what exists before writing code.** Android UI checks are mostly data tables with the
   generic steps in `src/steps/android/rent-savvy-app-ui.steps.ts`:
   `I open the "<app>" app "<screen>" screen`, `the app screen should show:`,
   `the app screen should show after scrolling:`, `the app controls should be available:`,
   `I tap "<label>" in the app`. New screens are added to `src/app/pages/rent-savvy-app-navigation.ts`
   (how to open it plus a `readyText` that only that screen shows).
3. **Write the feature** in the matching area file:
   - Android: `features/android/rent-savvy/ui/<broker|tenant>-app-<area>.feature`, tags
     `@android @rent-savvy-app @rent-savvy-app-ui @<broker|tenant>-app`.
   - Web: `features/ui/<broker|tenant>/`, tags `@ui @<broker|tenant>`.
   Assert labels and behaviour, not sandbox data that changes (names, counts, amounts), unless
   the value comes from `.env` (e.g. account emails) or is computed (e.g. calculator maths).
4. **Add page-object methods** only for behaviour the generic steps can't express. Follow
   `src/app/pages/*` (Android, extend `RentSavvyAppScreen`) or `src/ui/pages/*` (web).
5. **Verify:** `npm run typecheck`, `npx eslint src`, a dry run
   (`npx cucumber-js --tags "<tags>" --dry-run`) to catch undefined steps, then run the new
   scenarios by tag and fix until they pass. Report pass/fail counts honestly.

See `reference/android-app-notes.md` before touching Android dropdowns, scrolling, uploads,
login/logout or the E2E flow.

## Running suites

| What | Command |
| --- | --- |
| Web broker/tenant UI | `npm run test:ui:broker`, `npm run test:ui:tenant` |
| Web E2E (sandbox) | `npm run test:ui:rent-savvy-e2e` (`HEADLESS=false` to watch) |
| Android UI checks | `npm run test:android:rent-savvy-ui` |
| Android everything except E2E | `npm run test:android:rent-savvy` |
| Android E2E, both phases | `npm run test:android:rent-savvy-e2e` |
| Android E2E, submit only | `npm run test:android:rent-savvy-e2e-submit` |
| Android E2E, resume saved applications | `npm run test:android:rent-savvy-e2e-continue` |
| Report | `npx allure generate allure-results --clean && open allure-report/index.html` |

Long runs (the E2E waits up to `E2E_APPROVAL_TIMEOUT_MS` per application for the sandbox to
assess it) should run in the background.

## Android E2E structure

`features/android/rent-savvy/rent-savvy-app-e2e.feature`:

- `@rent-savvy-app-e2e-submit` (one example per application): broker creates a property and sends
  a Rent Plan; tenant completes property, bank, employment, expenses, tax, document upload and
  consents, submits, and checks the tracker. Each submission is saved to
  `test-results/rent-savvy-app-applications.json`.
- `@rent-savvy-app-e2e-continue` (one example per application): takes the oldest saved
  application not yet past `offer-accepted`, waits for the sandbox assessment, accepts terms,
  checks and accepts the offer, checks the payment screen, and pays only when opted in. Stages
  (`submitted`, `terms-accepted`, `offer-accepted`, `fee-paid`) are recorded so later runs resume.

To extend the journey past payment: map the next screens with `explore-app.ts` on an application
that reached that stage, add steps to the continue outline, and record a new stage in
`src/utils/rent-savvy-app-state.ts` if later runs must resume from it.
