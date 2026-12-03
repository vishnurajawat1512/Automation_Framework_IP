# MCP-enabled QA automation framework

A TypeScript-first Cucumber framework for browser UI, REST API, and native Android testing. It uses Playwright for deterministic browser tests, the Playwright MCP server for agent-assisted browser exploration, Appium/WebdriverIO for Android, and Allure for reports. Python is not required.

## Requirements

- Node.js 20 or newer and npm
- Android tests: Android SDK/emulator or device, Appium 2, and the UiAutomator2 driver
- Allure CLI is included as a project dependency

## Quick start

```sh
npm install
npx playwright install chromium
cp .env.example .env
npm run typecheck
npm run lint
```

For authenticated Rent Savvy UI scenarios, set the relevant `TENANT_EMAIL` / `TENANT_PASSWORD` or `BROKER_EMAIL` / `BROKER_PASSWORD` variables in the local `.env` file. Do not commit this file or put credentials in feature examples.

Run the API and web suites separately or together:

```sh
npm run test:api
npm run test:ui:tenant
npm run test:ui:broker
npm test
```

`npm test` excludes `@android` so it can run on a regular development machine. Android tests are opt-in:

```sh
# Appium is a project dev dependency; install its Android driver once.
npx appium driver install uiautomator2

# Appium needs the Android SDK and a JDK (Android Studio bundles one). Start it in its own terminal.
export ANDROID_HOME="$HOME/Library/Android/sdk"
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
npm run appium:start

# Configure ANDROID_APP_PATH (or install the app and configure its package/activity) in .env.
npm run test:android
```

The Rent Savvy Android scenarios (`@rent-savvy-app`) drive the broker and tenant apps already installed on the emulator, switching between them in one Appium session. They sign in with the same `BROKER_*`/`TENANT_*` credentials as the web suite. Override the app ids with `BROKER_APP_PACKAGE`, `BROKER_APP_ACTIVITY`, `TENANT_APP_PACKAGE`, and `TENANT_APP_ACTIVITY`.

New builds are dropped as APKs into `RENT_SAVVY_APK_DIR` (default `~/Downloads/rentSavvy`). `npm run apps:install` reads each APK's package with `aapt`, takes the newest file per app, and installs it with `adb install -r` (app data kept) when the file is newer than the build on the device; builds often keep the same versionCode, so file times decide. Add `-- --force` to reinstall anyway, or `-- --fresh` to uninstall both apps first (clears their data and login) and install clean. Run it before the Android suites whenever a new APK arrives.

- `npm run test:android:rent-savvy-ui` runs the read-only UI validation features in `features/android/rent-savvy/ui/` (one feature per app area: broker home, earnings, pipeline, properties, profile, Rent Plan tools; tenant home, payments, profile).
- `npm run test:android:rent-savvy-e2e` runs the broker-to-tenant journey in two phases. `@rent-savvy-app-e2e-submit` (two examples) has the broker add a property and send a Rent Plan, and the tenant complete and submit the application; each submission is saved to `test-results/rent-savvy-app-applications.json`. `@rent-savvy-app-e2e-continue` (two examples) then takes the oldest saved application that is still waiting (or the one in `E2E_CONTINUE_UNIT_NUMBER`), has the broker upload the tenancy agreement (`E2E_TENANCY_AGREEMENT_PDF_PATH`; rent plan start date `E2E_AGREEMENT_START_DAYS` days ahead, default 7, the earliest the app allows; landlord from `E2E_LANDLORD_FIRST_NAME`/`_LAST_NAME`/`_EMAIL`/`_PHONE`, where the phone has no default), which releases the offer to the tenant, then accepts its terms once the sandbox has assessed it, accepts the offer and checks the AED 300 onboarding fee payment, recording each stage in the same file. Run `npm run test:android:rent-savvy-e2e-continue` on its own to resume later; delete the file to forget saved applications. The fee is only paid when `E2E_ALLOW_ONBOARDING_PAYMENT=true` (card chosen by `E2E_PAYMENT_CARD_LAST_FOUR`, default `4242`; Accept opens an "Accept Offer" dialog whose Pay button leads to the card screen); otherwise that step is reported as skipped. It uses the same sandbox opt-ins and fixtures as the web workflow, plus `E2E_APP_BANK_NAME` and the `E2E_EMPLOYMENT_*`/`E2E_EMPLOYER_*`/`E2E_WORK_*` defaults for a tenant without saved details.
- Every Rent Savvy app scenario signs in through the login form and signs out of each app it used when it ends.
- `npm run test:android:rent-savvy` runs everything except the E2E journey.

The apps' dropdown options expose no accessibility labels, so the page objects tap them by position relative to the field (measured on a 1080x2400 emulator) and verify the selected value afterwards; a layout change fails with a clear message. Adding `testID`/accessibility labels to the dropdown options and header icons in the apps would remove these positional taps. Select features by tag (`--tags`), not by file path: `cucumber.js` always loads every feature path.

`npm run test:ui:tenant` and `npm run test:ui:broker` run the user-specific UI suites independently. `npm test` runs both, so configure both user types in `.env` before using it.

The Rent Savvy broker-to-tenant sandbox workflow creates a property and Rent Plan, signs into the tenant account, completes the application, uploads synthetic PDF fixtures, submits the application, tracks it, and reviews the generated documents. It stops before accepting the separate Rent Plan terms or offer and before payment. Creating listings and submitting applications are real sandbox actions, so this workflow is explicitly opt-in:

1. Copy `.env.example` to `.env` and set tenant/broker credentials plus the required sandbox-only test data.
2. Set `RENT_SAVVY_SANDBOX=true`, `E2E_ALLOW_SANDBOX_SUBMISSIONS=true`, `E2E_ACCEPT_SANDBOX_DECLARATIONS=true`, and `E2E_ACCEPT_SANDBOX_TERMS=true` only for an approved sandbox.
3. Configure property address/street/landmark, a local property image, approved sandbox bank/reference fixtures, and tax declarations. The default PDF fixtures are in `test-data/rent-savvy/documents/`; they are visibly labeled synthetic test data and must only be used in the approved sandbox. Override their paths with `E2E_OFFER_LETTER_PDF_PATH` and `E2E_SALARY_CERTIFICATE_PDF_PATH` if needed.
4. Run `npm run test:ui:rent-savvy-e2e`. The scenario creates a uniquely named property/unit and runs through document review; a second tagged scenario validates the local PDF fixtures.

The workflow refuses to run unless both configured app URLs use the expected `octopi-labs.com` sandbox hosts and all explicit opt-in flags, test data, image, and PDF fixtures are present. Never configure production URLs or real financial details for this scenario. The PDF fixtures are not valid employment evidence and must never be used outside sandbox testing.

The Android example targets the Appium ApiDemos sample app (`io.appium.android.apis`). Set `ANDROID_APP_PATH`, `ANDROID_APP_PACKAGE`, and `ANDROID_APP_ACTIVITY` for your application. Ensure the emulator/device is booted and reachable by Appium before starting the suite.

### SND CRM: job scheduling and dispatch

`npm run test:ui:crm-jobs` runs [crm-job-scheduling.feature](./features/ui/crm/crm-job-scheduling.feature)
against the CRM staging site. Use `HEADLESS=false` to watch it. The scenarios cover:

- booking a job;
- technician daily capacity (SCRUM-287);
- the schedule's Day, Week and Month views and drag-and-drop;
- assigning and reassigning technicians;
- status changes;
- live dashboard and report updates (SCRUM-300);
- the jobs list's sorting, filters, date range and search.

What it changes on staging (Admin Franchisee only, never production):

- It books "QASched" test jobs 3 to 6 days ahead in Seattle, WA.
- It uses two QA subcontractors, `QASched TechA` and `QASched TechB` (`@example.com` emails, 555 phone numbers).
  It creates them if they are missing and changes their daily capacity.

How it runs:

- **Sign-in limit.** The CRM allows 10 sign-ins per account every 15 minutes. The suite signs in once
  through the API, caches the session in `test-results/.crm-sessions.json` until shortly before it
  expires, and gives that session to every browser.
- **Credentials and fixtures.** Credentials come from the `CRM_*` settings in `.env`. The `CRM_JOB_*`
  settings override the service area, address and job type fixtures.

To run every feature, including Android, use `npm run test:all`. A failed Android run will report an Appium/device connection error rather than silently skipping the scenario.

## Reports

Cucumber writes Allure result files into `allure-results/` on every run, and they build up across
runs, so one consolidated report covers web UI, API and Android together. The report
(`allure-report/index.html`) is a single self-contained HTML file. You can open it straight from
disk or share it.

```sh
npm run test:report -- --tags @ui     # run any tags, then regenerate the consolidated report
npm run allure:generate               # regenerate the report from allure-results/
npm run allure:open                   # serve the report in the browser
npm run allure:report                 # generate and open
npm run allure:clean                  # start a new reporting session (empties allure-results/)
npm run report:summary                # shareable summary for chat apps (see below)
```

`report:summary` writes two files for sharing on WhatsApp or similar:

- `test-results/report-summary.txt`: a short text to paste into the chat.
- `test-results/report-summary.pdf`: totals by platform and feature, plus each failure's step,
  error, stack and screenshots.

Phones can't open the HTML report well, so send these and attach `allure-report/index.html` as a
document for laptop viewers.

For one suite's report with its bug list, pass a tag and a findings file, for example:

```sh
node scripts/report-summary.mjs --tag @crm-jobs --title "CRM Job Scheduling & Dispatch - Test Report" \
  --notes docs/crm/job-scheduling-findings.json --name crm-job-scheduling-report
```

- **Scenarios.** The report lists every scenario in the suite.
- **Bugs.** The bugs in the findings file come first, with their severity.
- **Screenshots.** Failure screenshots are shown full size.

- **Environments.** The report has an environment switcher with one tab per platform: **Web UI**
  (`@ui`), **API** (`@api`) and **Android** (`@android`), plus **All**.
- **Reruns.** A rerun of the same scenario shows as a retry of that test, so each test shows its
  latest result.
- **Run details.** The report header lists the non-secret settings: base URLs, Android device,
  headless mode, Node and OS.
- **Trends.** Every generation appends to `test-results/allure-history.jsonl` (last 30 runs).
  `allure:clean` keeps this file, so the trend carries over into new sessions.
- **Config.** [allurerc.mjs](./allurerc.mjs) holds the report settings.

`allure-results/`, `allure-report/` and `test-results/` are local build outputs and are ignored by Git.

## Playwright MCP

The workspace MCP server is configured in [.vscode/mcp.json](./.vscode/mcp.json). VS Code can start the Playwright MCP server with `npx` when the MCP server is enabled; the first start may download `@playwright/mcp`.

The MCP server is intended for agent-assisted exploration and browser interaction. Cucumber UI scenarios use Playwright's library directly so their actions, assertions, retries, and Allure results remain deterministic and do not depend on an LLM tool session.

## Configuration

Copy [.env.example](./.env.example) to `.env` and set values for the target system:

| Variable                            | Purpose                                                | Default                                     |
| ----------------------------------- | ------------------------------------------------------ | ------------------------------------------- |
| `TENANT_BASE_URL`                   | Tenant application base URL                            | `https://rent-savvy-tenant.octopi-labs.com` |
| `HEADLESS`                          | Set to `false` to show Chromium                        | `true`                                      |
| `TENANT_EMAIL`                      | Tenant account for authenticated UI scenarios          | unset                                       |
| `TENANT_PASSWORD`                   | Tenant account password for authenticated UI scenarios | unset                                       |
| `BROKER_BASE_URL`                   | Broker application base URL                            | `https://rent-savy.octopi-labs.com`         |
| `BROKER_EMAIL`                      | Broker account for authenticated UI scenarios          | unset                                       |
| `BROKER_PASSWORD`                   | Broker account password for authenticated UI scenarios | unset                                       |
| `E2E_OFFER_LETTER_PDF_PATH` | Clearly labeled synthetic sandbox offer-letter PDF | `test-data/rent-savvy/documents/sandbox-offer-letter.pdf` |
| `E2E_SALARY_CERTIFICATE_PDF_PATH` | Clearly labeled synthetic sandbox salary-certificate PDF | `test-data/rent-savvy/documents/sandbox-salary-certificate.pdf` |
| `API_BASE_URL`                      | API base URL                                           | `https://jsonplaceholder.typicode.com`      |
| `API_TIMEOUT_MS`                    | API request timeout                                    | `15000`                                     |
| `APPIUM_SERVER_URL`                 | Appium server URL                                      | `http://127.0.0.1:4723`                     |
| `ANDROID_APP_PATH`                  | Local APK path; optional for an already-installed app  | unset                                       |
| `ANDROID_APP_PACKAGE`               | Android application package                            | `io.appium.android.apis`                    |
| `ANDROID_APP_ACTIVITY`              | Android launch activity                                | `.ApiDemos`                                 |
| `ANDROID_DEVICE_NAME`               | Appium device name                                     | `Android Emulator`                          |
| `ANDROID_PLATFORM_VERSION`          | Android version; optional                              | unset                                       |

The API default is a public demonstration service. Tenant and broker UI defaults point to the respective Rent Savvy apps inspected for this framework. Override these with approved test environments and data before using the framework in a project pipeline.

For inspected routes and selectors, see [docs/tenant-app-page-map.md](./docs/tenant-app-page-map.md) and [docs/broker-app-page-map.md](./docs/broker-app-page-map.md). Keep role-specific credentials only in the local, ignored `.env` file; never add them to features or JSON fixtures.

## Project layout

```text
features/ui/tenant/       Tenant Cucumber scenarios (tenant-prefixed files)
features/ui/broker/       Broker Cucumber scenarios (broker-prefixed files)
features/api/             API Cucumber scenarios
features/android/         Android Cucumber scenarios
docs/                     Application route and selector inventories
src/
  app/                    Appium Android page objects and components
  config/                 Environment configuration
  steps/                  Cucumber step definitions by test layer
    ui/broker/            Broker-prefixed step definitions
    ui/tenant/            Tenant-prefixed step definitions
  support/                Per-scenario World and lifecycle hooks
  ui/                     Broker- and tenant-prefixed Playwright page objects/components
  utils/                  API client, JSON loader, payload builder
test-data/api/            JSON request payloads
.vscode/mcp.json          Playwright MCP server configuration
cucumber.js               Cucumber, TypeScript, and Allure configuration
```

Each Cucumber scenario gets its own World and browser/device session. UI and Android page objects compose reusable component objects, keeping locators and actions out of step definitions. API inputs are named JSON fixtures; the payload builder clones each fixture before use to prevent test mutation from leaking between scenarios.

## Adding tests

1. Add a tagged feature under `features/ui`, `features/api`, or `features/android`, using `Scenario Outline` and `Examples` for data-driven cases.
2. Add or reuse a typed step definition under the matching `src/steps` folder.
3. Keep UI/app selectors and interactions in page/component classes. Keep request payloads in `test-data/api/*.json`.
4. Run the focused `npm run test:<layer>` command, then `npm run typecheck` and `npm run lint`.

Use `@ui`, `@broker`, `@tenant`, `@api`, or `@android` to select suites and per-scenario setup. Android and non-authenticated UI failures attach screenshots to Allure. Authenticated tenant/broker UI scenarios suppress screenshots to avoid capturing personal or financial data.
