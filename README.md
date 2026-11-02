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

Run the API and web suites separately or together:

```sh
npm run test:api
npm run test:ui
npm test
```

`npm test` excludes `@android` so it can run on a regular development machine. Android tests are opt-in:

```sh
# Install Appium and its Android driver once on the test machine.
npm install --global appium
appium driver install uiautomator2
appium

# Configure ANDROID_APP_PATH (or install the app and configure its package/activity) in .env.
npm run test:android
```

The Android example targets the Appium ApiDemos sample app (`io.appium.android.apis`). Set `ANDROID_APP_PATH`, `ANDROID_APP_PACKAGE`, and `ANDROID_APP_ACTIVITY` for your application. Ensure the emulator/device is booted and reachable by Appium before starting the suite.

To run every feature, including Android, use `npm run test:all`. A failed Android run will report an Appium/device connection error rather than silently skipping the scenario.

## Reports

Cucumber writes Allure result files into `allure-results/` on every run:

```sh
npm run allure:generate
npm run allure:open
```

`allure-results/` and the generated `allure-report/` are local build outputs and are ignored by Git.

## Playwright MCP

The workspace MCP server is configured in [.vscode/mcp.json](./.vscode/mcp.json). VS Code can start the Playwright MCP server with `npx` when the MCP server is enabled; the first start may download `@playwright/mcp`.

The MCP server is intended for agent-assisted exploration and browser interaction. Cucumber UI scenarios use Playwright's library directly so their actions, assertions, retries, and Allure results remain deterministic and do not depend on an LLM tool session.

## Configuration

Copy [.env.example](./.env.example) to `.env` and set values for the target system:

| Variable | Purpose | Default |
| --- | --- | --- |
| `UI_BASE_URL` | Web application base URL | `https://the-internet.herokuapp.com` |
| `HEADLESS` | Set to `false` to show Chromium | `true` |
| `API_BASE_URL` | API base URL | `https://jsonplaceholder.typicode.com` |
| `API_TIMEOUT_MS` | API request timeout | `15000` |
| `APPIUM_SERVER_URL` | Appium server URL | `http://127.0.0.1:4723` |
| `ANDROID_APP_PATH` | Local APK path; optional for an already-installed app | unset |
| `ANDROID_APP_PACKAGE` | Android application package | `io.appium.android.apis` |
| `ANDROID_APP_ACTIVITY` | Android launch activity | `.ApiDemos` |
| `ANDROID_DEVICE_NAME` | Appium device name | `Android Emulator` |
| `ANDROID_PLATFORM_VERSION` | Android version; optional | unset |

The API and UI defaults are public demonstration systems. Replace them with owned test environments and test data before using this framework in a project pipeline.

## Project layout

```text
features/                 Cucumber Gherkin feature files (Scenario Outline/Examples)
src/
  app/                    Appium Android page objects and components
  config/                 Environment configuration
  steps/                  Cucumber step definitions by test layer
  support/                Per-scenario World and lifecycle hooks
  ui/                     Playwright page objects and reusable components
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

Use `@ui`, `@api`, or `@android` to select the correct per-scenario setup and teardown. Failed UI and Android scenarios attach screenshots to the Allure results.
