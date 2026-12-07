// Builds shareable summaries of the latest Allure results for chat apps such as WhatsApp:
//   test-results/<name>.txt  - short text to paste into the chat (WhatsApp *bold* markup)
//   test-results/<name>.pdf  - totals per platform plus details and screenshots of failures
// Each test counts once, with its latest result, as in the consolidated Allure report.
// Options (all optional):
//   --tag @crm-jobs        only tests with this tag (a single suite's report, listing every scenario)
//   --title "..."          report title
//   --notes file.json      { "scope": ["line", ...], "findings": [{ "severity", "title", "details" }] }
//   --name report-summary  output file name, without extension
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const option = (flag) => {
  const index = process.argv.indexOf(flag);
  return index > 0 ? process.argv[index + 1] : undefined;
};
const onlyTag = option("--tag");
const title = option("--title") ?? "QA Automation Report";
const notes = option("--notes") ? JSON.parse(fs.readFileSync(option("--notes"), "utf8")) : {};
const outName = option("--name") ?? "report-summary";
const resultsDir = "allure-results";
const outDir = "test-results";
const platforms = { "@ui": "Web UI", "@api": "API", "@android": "Android" };
const failing = new Set(["failed", "broken"]);

const latest = new Map();
for (const file of fs.readdirSync(resultsDir).filter((name) => name.endsWith("-result.json"))) {
  const result = JSON.parse(fs.readFileSync(path.join(resultsDir, file), "utf8"));
  if (onlyTag && !result.labels.some((entry) => entry.name === "tag" && entry.value === onlyTag)) {
    continue;
  }
  const key = result.historyId || result.fullName;
  if (!latest.has(key) || latest.get(key).stop < result.stop) {
    latest.set(key, result);
  }
}
const results = [...latest.values()];
if (results.length === 0) {
  console.error(`No results in ${resultsDir}/. Run some tests first.`);
  process.exit(1);
}

const allSteps = (steps = []) => steps.flatMap((step) => [step, ...allSteps(step.steps)]);

// Hook attachments (the After hook's failure screenshot) live in container files, keyed by test.
const hookAttachments = new Map();
for (const file of fs.readdirSync(resultsDir).filter((name) => name.endsWith("-container.json"))) {
  const container = JSON.parse(fs.readFileSync(path.join(resultsDir, file), "utf8"));
  const attachments = (container.afters ?? []).flatMap((after) => [after, ...allSteps(after.steps)]).flatMap((entry) => entry.attachments ?? []);
  for (const child of container.children ?? []) {
    hookAttachments.set(child, [...(hookAttachments.get(child) ?? []), ...attachments]);
  }
}

const label = (result, name) => result.labels.find((entry) => entry.name === name)?.value ?? "";
const platformOf = (result) =>
  platforms[result.labels.find((entry) => entry.name === "tag" && platforms[entry.value])?.value] ?? "Other";
const duration = (ms) => (ms >= 60_000 ? `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s` : `${Math.round(ms / 1000)}s`);
const firstLine = (text = "") => text.split("\n").find((line) => line.trim())?.trim() ?? "";
const escape = (text = "") => text.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);

const counts = (list) => {
  const tally = { total: list.length, passed: 0, failed: 0, broken: 0, skipped: 0 };
  for (const result of list) tally[result.status] = (tally[result.status] ?? 0) + 1;
  return tally;
};
const byPlatform = Object.groupBy(results, platformOf);
const total = counts(results);
const failures = results
  .filter((result) => failing.has(result.status))
  .map((result) => {
    const steps = allSteps(result.steps);
    const failedStep = steps.find((step) => failing.has(step.status));
    const screenshots = [result, ...steps]
      .flatMap((entry) => entry.attachments ?? [])
      .concat(hookAttachments.get(result.uuid) ?? [])
      .filter((attachment) => attachment.type === "image/png")
      .map((attachment) => path.join(resultsDir, attachment.source))
      .filter((file) => fs.existsSync(file));
    return {
      name: result.name,
      feature: label(result, "feature"),
      platform: platformOf(result),
      status: result.status,
      step: failedStep?.name ?? "",
      message: firstLine(result.statusDetails?.message).replace(/^(Error|AssertionError \[ERR_ASSERTION\]): /, ""),
      trace: (result.statusDetails?.trace ?? "")
        .split("\n")
        .slice(1)
        .filter((line) => line.trim().startsWith("at ") && !/node:internal|node_modules/.test(line))
        .slice(0, 6)
        .join("\n")
        .replaceAll(`${process.cwd()}/`, ""),
      finished: new Date(result.stop).toLocaleString(),
      duration: duration(result.stop - result.start),
      screenshots
    };
  });
const passRate = ((total.passed / total.total) * 100).toFixed(1);
const lastRun = new Date(Math.max(...results.map((result) => result.stop))).toLocaleString();

// WhatsApp text
const text = [
  `*${title}* (${lastRun})`,
  `Total ${total.total} | ✅ ${total.passed} passed | ❌ ${total.failed + total.broken} failed | ⏭️ ${total.skipped} skipped | ${passRate}% pass`,
  "",
  ...Object.entries(byPlatform).map(([name, list]) => {
    const tally = counts(list);
    return `• ${name}: ${tally.passed}/${tally.total} passed${tally.failed + tally.broken ? `, ${tally.failed + tally.broken} failed` : ""}`;
  }),
  ...(notes.findings?.length
    ? ["", "*Bugs found*", ...notes.findings.map((finding, index) => `${index + 1}. [${finding.severity}] ${finding.title}`)]
    : []),
  ...(failures.length
    ? ["", "*Failed scenarios*", ...failures.map((failure, index) =>
        `${index + 1}. ${failure.name} (${failure.platform})\n   Step: ${failure.step}\n   Error: ${failure.message}`)]
    : ["", "No failures 🎉"]),
  "",
  "Details and screenshots in the attached PDF."
].join("\n");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `${outName}.txt`), `${text}\n`);

// PDF
const platformRows = Object.entries(byPlatform)
  .map(([name, list]) => {
    const tally = counts(list);
    return `<tr><td>${name}</td><td>${tally.total}</td><td class="ok">${tally.passed}</td><td class="bad">${tally.failed + tally.broken}</td><td>${tally.skipped}</td></tr>`;
  })
  .join("");
const featureRows = Object.entries(Object.groupBy(results, (result) => `${platformOf(result)}|${label(result, "feature")}`))
  .map(([key, list]) => {
    const [platform, feature] = key.split("|");
    const tally = counts(list);
    return `<tr><td>${platform}</td><td>${escape(feature)}</td><td>${tally.total}</td><td class="ok">${tally.passed}</td><td class="bad">${tally.failed + tally.broken}</td></tr>`;
  })
  .join("");
const findingRows = (notes.findings ?? [])
  .map(
    (finding, index) =>
      `<tr><td>${index + 1}</td><td class="sev sev-${escape(finding.severity.toLowerCase())}">${escape(finding.severity)}</td><td><b>${escape(finding.title)}</b><br><span class="muted">${escape(finding.details ?? "")}</span></td></tr>`
  )
  .join("");
const scenarioRows = onlyTag
  ? [...results]
      .sort((a, b) => a.start - b.start)
      .map(
        (result) =>
          `<tr><td>${escape(result.name)}</td><td class="${result.status === "passed" ? "ok" : failing.has(result.status) ? "bad" : ""}">${result.status}</td><td>${duration(result.stop - result.start)}</td></tr>`
      )
      .join("")
  : "";
const failureSections = failures
  .map(
    (failure, index) => `
    <section class="failure">
      <h3>${index + 1}. ${escape(failure.name)}</h3>
      <p><b>Platform:</b> ${failure.platform} &nbsp; <b>Feature:</b> ${escape(failure.feature)} &nbsp; <b>Status:</b> ${failure.status}</p>
      <p><b>Finished:</b> ${failure.finished} &nbsp; <b>Duration:</b> ${failure.duration}</p>
      <p><b>Failed step:</b> ${escape(failure.step)}</p>
      <p class="bad"><b>Error:</b> ${escape(failure.message)}</p>
      ${failure.trace ? `<pre>${escape(failure.trace)}</pre>` : ""}
      ${failure.screenshots.map((file) => `<img src="data:image/png;base64,${fs.readFileSync(file).toString("base64")}">`).join("")}
    </section>`
  )
  .join("");
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { font: 12px -apple-system, Helvetica, Arial, sans-serif; color: #222; margin: 28px; }
  h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 15px; margin-top: 22px; } h3 { font-size: 13px; margin: 0 0 6px; }
  .muted { color: #666; } .ok { color: #1a7f37; } .bad { color: #cf222e; }
  .tiles { display: flex; gap: 10px; margin: 14px 0; } .tile { border: 1px solid #ddd; border-radius: 6px; padding: 8px 14px; }
  .tile b { display: block; font-size: 18px; }
  .sev { font-weight: 600; white-space: nowrap; } .sev-high { color: #cf222e; } .sev-medium { color: #bc4c00; } .sev-low, .sev-minor { color: #6e7781; }
  ul.scope { margin: 6px 0 0 18px; padding: 0; }
  table { border-collapse: collapse; width: 100%; } td, th { border-bottom: 1px solid #eee; padding: 4px 6px; text-align: left; }
  .failure { border: 1px solid #f0c0c0; border-radius: 6px; padding: 10px; margin: 10px 0; page-break-inside: avoid; }
  pre { background: #f6f8fa; padding: 8px; white-space: pre-wrap; font-size: 10px; }
  img { max-width: ${onlyTag ? "100%" : "260px"}; margin: 6px 6px 0 0; border: 1px solid #ddd; }
</style></head><body>
  <h1>${escape(title)}</h1>
  <div class="muted">Latest result per test, as of ${lastRun}</div>
  ${notes.scope?.length ? `<ul class="scope">${notes.scope.map((line) => `<li>${escape(line)}</li>`).join("")}</ul>` : ""}
  <div class="tiles">
    <div class="tile"><b>${total.total}</b>Total</div>
    <div class="tile ok"><b>${total.passed}</b>Passed</div>
    <div class="tile bad"><b>${total.failed + total.broken}</b>Failed</div>
    <div class="tile"><b>${total.skipped}</b>Skipped</div>
    <div class="tile"><b>${passRate}%</b>Pass rate</div>
  </div>
  <h2>By platform</h2>
  <table><tr><th>Platform</th><th>Total</th><th>Passed</th><th>Failed</th><th>Skipped</th></tr>${platformRows}</table>
  ${findingRows ? `<h2>Bugs found (${notes.findings.length})</h2><table><tr><th>#</th><th>Severity</th><th>Finding</th></tr>${findingRows}</table>` : ""}
  ${scenarioRows ? `<h2>All scenarios (${results.length})</h2><table><tr><th>Scenario</th><th>Result</th><th>Duration</th></tr>${scenarioRows}</table>` : ""}
  <h2>Failed scenarios (${failures.length})</h2>
  ${failureSections || "<p>No failures.</p>"}
  ${onlyTag ? "" : `<h2>By feature</h2>
  <table><tr><th>Platform</th><th>Feature</th><th>Total</th><th>Passed</th><th>Failed</th></tr>${featureRows}</table>`}
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html);
await page.pdf({ path: path.join(outDir, `${outName}.pdf`), format: "A4", printBackground: true });
await browser.close();

console.log(text);
console.log(`\nSaved ${outDir}/${outName}.txt and ${outDir}/${outName}.pdf`);
