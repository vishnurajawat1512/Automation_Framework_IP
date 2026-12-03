// Runs cucumber-js with the given arguments, then regenerates the consolidated Allure report
// from everything in allure-results/ (this run plus earlier ones) and exits with cucumber's code.
// `allure run` is not used because its report only covers the results of that one run.
import { spawnSync } from "node:child_process";

const run = (command, args) =>
  spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" }).status ?? 1;

const testStatus = run("npx", ["cucumber-js", ...process.argv.slice(2)]);
const reportStatus = run("npx", ["allure", "generate", "allure-results", "--clean"]);
if (reportStatus === 0) {
  console.log("Consolidated Allure report: allure-report/index.html (npm run allure:open to serve it)");
}
process.exit(testStatus || reportStatus);
