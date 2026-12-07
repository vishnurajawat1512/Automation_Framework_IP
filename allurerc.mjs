import os from "node:os";
import "dotenv/config";
import { defineConfig } from "allure";

// Results from every suite (web UI, API, Android) collect in allure-results/ across runs, so one
// report covers them all. Each platform is its own environment tab, chosen by the scenario's
// @ui / @api / @android tag (the reporter records every tag as a "tag" label).
const platform = (tag) => ({ labels }) =>
  labels.some((label) => label.name === "tag" && label.value === tag);

// Only non-secret settings are shown in the report.
const variables = Object.fromEntries(
  Object.entries({
    "Tenant web": process.env.TENANT_BASE_URL,
    "Broker web": process.env.BROKER_BASE_URL,
    API: process.env.API_BASE_URL,
    "CRM web": process.env.CRM_BASE_URL,
    "Android device": process.env.ANDROID_DEVICE_NAME,
    "Headless browser": process.env.HEADLESS,
    Node: process.version,
    OS: `${os.type()} ${os.release()}`
  }).filter(([, value]) => value)
);

export default defineConfig({
  name: "QA Automation Consolidated Report",
  output: "./allure-report",
  // Kept outside allure-results so starting a new session (npm run allure:clean) keeps the trend.
  historyPath: "./test-results/allure-history.jsonl",
  appendHistory: true,
  historyLimit: 30,
  variables,
  environments: {
    web: { name: "Web UI", matcher: platform("@ui") },
    api: { name: "API", matcher: platform("@api") },
    android: { name: "Android", matcher: platform("@android") }
  },
  plugins: {
    awesome: {
      options: {
        // One self-contained index.html that opens directly from disk.
        singleFile: true,
        reportLanguage: "en",
        groupBy: ["feature"]
      }
    }
  }
});
