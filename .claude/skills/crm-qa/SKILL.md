---
name: crm-qa
description: Test the SND CRM ("Send A Lead") on staging and report the results - explore its screens and API, write and run Cucumber/Playwright suites (e.g. job scheduling and dispatch, @crm-jobs), build a shareable PDF/WhatsApp test report, and file the bugs found as Jira issues linked to the QA ticket. Use when asked to test a CRM ticket, run or extend the CRM suites, share a CRM test report, or log CRM bugs in Jira.
---

# SND CRM QA: test, report, file bugs

The CRM is a React app on staging (web `CRM_BASE_URL`, GraphQL API `CRM_API_URL`, credentials
`CRM_*` in `.env`). Routes are scoped by franchisee id: `/<franchiseeId>/dashboard/...`; every API
request carries the franchisee in an `x-franchisee-id` header (and usually a `franchiseeId`
variable). Jira is `devsanketbenade.atlassian.net`, project `SCRUM`.

## Rules (always)

- **Never delete a Jira issue** - no bug, story, task, sub-task, comment, attachment or issue link,
  by any means (script, API call, curl, browser). Not even an issue this session created by
  mistake or a duplicate: tell the user and let them delete it. Allowed Jira actions are reading,
  creating issues, attaching files, adding links, and (only when asked) adding comments or
  editing fields. `scripts/jira-create-bugs.mjs` refuses DELETE requests; don't work around it.
- File bugs only when the user asks, and show the list first (the script's dry run) unless they
  already said which bugs to file. A bug must reproduce; if a retest fails, say so and let the user
  decide (file as intermittent, or hold).
- Never click an action button (Turn off, Suspend, Unassign, Release, Revoke, Delete...) on a
  record this session didn't create, not even to look at its confirmation dialog: some act at once
  with no confirmation and no undo (Super Admin > Notifications "Turn off" deactivated another
  team's banner this way). Read dialogs' wording from the app's code instead, or try the action on
  QA-owned data only.
- Staging only, never production. Test data is prefixed `QASched` (another team's automation
  creates `QA-AUTO ...` / `QaTech...` data on the same staging - don't touch it).
- The CRM allows **10 sign-ins per account per 15 minutes** (HTTP 429). Never sign in per
  scenario: `crmSession()` in `src/utils/crm-api.ts` signs in once and caches the session in
  `test-results/.crm-sessions.json`; `CrmAppPage.signInAs()` gives it to any browser.
- Secrets stay in `.env` (gitignored). `.env.example` is tracked by git: keep its `CRM_*`/`JIRA_*`
  values blank, and if a secret lands there, move it to `.env` and tell the user.
- Run by tag (`--tags @crm-jobs`), visible with `HEADLESS=false`. Before finishing a change:
  `npm run typecheck`, `npx eslint src`, a `--dry-run`, then a real run with real pass/fail counts.

## 1. Explore before writing tests

- The app's code is the map: download `/assets/index-*.js` from `CRM_BASE_URL/login` and every
  chunk it references, then grep for routes (`path:"/[slug]/dashboard/..."`), GraphQL operations
  (`query X` / `mutation X`) and UI strings. This found the override dialog's wording, that drag
  and drop wasn't implemented, and the 2FA endpoints.
- Walk screens with a throwaway Playwright script in the scratchpad that imports `CrmAppPage` (run
  with `NODE_PATH=$PWD/node_modules npx ts-node --transpile-only -P tsconfig.json <script>`), and
  record the GraphQL requests (operation, variables) each action sends.
- Widget notes for this app:
  - cmdk comboboxes: type part of the option name and click the option; the field showing the
    full name proves the pick (`chooseFromCombobox`). Never press Enter inside the Book Job form.
  - Multi-select pickers (profile job types / service areas): items are `[cmdk-item][data-value]`,
    ticked state is in `aria-label` ("X, not selected"); Escape doesn't close them, the trigger does.
  - Dates: use the calendar (`td button[data-day="M/D/YYYY"]`); CRM days are America/Los_Angeles
    (`src/utils/crm-dates.ts`), not the machine's timezone.
  - The CRM polls constantly, so `networkidle` never settles - wait for the specific GraphQL
    response instead.
  - Jobs list column headers open an Asc/Desc menu from the keyboard (Enter).

## 2. Suites

`features/ui/crm/crm-job-scheduling.feature` (`@crm-jobs`, `npm run test:ui:crm-jobs`): booking,
technician daily capacity, schedule views, assign/reassign, statuses, live dashboard updates,
jobs list. Page objects in `src/ui/pages/crm-*.page.ts`, steps in `src/steps/ui/crm/`. A scenario
that checks a requirement the product doesn't meet should fail with a message that explains the
gap - that failure is the evidence for the bug.

## 3. Shareable report

```sh
node scripts/report-summary.mjs --tag @crm-jobs --title "CRM Job Scheduling & Dispatch - Test Report" \
  --notes docs/crm/job-scheduling-findings.json --name crm-job-scheduling-report
```

Writes `test-results/<name>.pdf` (scope, totals, bugs found with severity, every scenario, failed
scenarios with screenshots) and `<name>.txt` (WhatsApp text). The findings file holds `scope`
lines and `findings` ({severity, title, details}). Copy both to the Desktop with a dated name for
the user to share. Mark anything not reproduced on retest as "To verify".

## 4. File bugs in Jira

Needs `JIRA_EMAIL` and `JIRA_API_TOKEN` (an Atlassian API token from
https://id.atlassian.com/manage-profile/security/api-tokens) in `.env`. Passkeys can't be used by
automation; ask the user for a token.

1. Write the bugs into a JSON file like `docs/crm/jira-bugs.json`: per bug `id`, `summary`
   (prefixed e.g. `[Job Scheduling]`), `priority`, `links` (related stories), `steps`, `expected`,
   `actual`, `notes`, `evidence` (screenshot paths; copy failure screenshots from the After hook's
   attachments in `allure-results/*-container.json` into `docs/crm/evidence/`).
2. Find the QA ticket key to link every bug to (JQL search by summary), e.g. SCRUM-436.
3. Dry run, show the user: `node scripts/jira-create-bugs.mjs docs/crm/jira-bugs.json`
4. Create: `node scripts/jira-create-bugs.mjs docs/crm/jira-bugs.json --create --link SCRUM-436`
   (`--only id,id` for a subset). It skips summaries that already exist, sets the Bug type,
   priority and labels, attaches the evidence and adds "Relates" links.
5. Read the issues back (type, priority, labels, attachments, links) and report the keys and URLs.
