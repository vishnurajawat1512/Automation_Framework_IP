// Installs the newest broker and tenant APKs from the drop folder onto the connected device.
// APK file names vary, so each file's package is read with aapt. Builds often keep the same
// versionCode, so an APK counts as new when its file is newer than the device's last install.
//
// Usage: npm run apps:install [-- --force | --fresh]
//   --force  reinstall over the current build even when it looks up to date
//   --fresh  uninstall each app first (clears its data and login), then install
//   RENT_SAVVY_APK_DIR  folder the APKs are dropped into (default ~/Downloads/rentSavvy)
//   ANDROID_HOME        Android SDK (default ~/Library/Android/sdk)
//   ANDROID_SERIAL      device to install on when several are attached (read by adb)
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { environment } from "../src/config/environment";

interface Apk {
  file: string;
  modified: Date;
  appPackage: string;
  versionCode: string;
  versionName: string;
}

const sdk = process.env.ANDROID_HOME || path.join(os.homedir(), "Library/Android/sdk");
const apkDir = process.env.RENT_SAVVY_APK_DIR || path.join(os.homedir(), "Downloads/rentSavvy");
const adb = path.join(sdk, "platform-tools/adb");
const fresh = process.argv.includes("--fresh");
const force = fresh || process.argv.includes("--force");

function run(command: string, args: string[]): string {
  return execFileSync(command, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function aaptPath(): string {
  const buildTools = path.join(sdk, "build-tools");
  const newest = readdirSync(buildTools).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();
  if (!newest) {
    throw new Error(`No Android build-tools found in ${buildTools}.`);
  }
  return path.join(buildTools, newest, "aapt2");
}

function readApks(): Apk[] {
  const aapt = aaptPath();
  return readdirSync(apkDir)
    .filter((name) => name.toLowerCase().endsWith(".apk"))
    .map((name) => {
      const file = path.join(apkDir, name);
      const badging = run(aapt, ["dump", "badging", file]).split("\n")[0];
      const attribute = (key: string) => badging.match(new RegExp(`${key}='([^']*)'`))?.[1] ?? "";
      return {
        file,
        modified: statSync(file).mtime,
        appPackage: attribute("name"),
        versionCode: attribute("versionCode"),
        versionName: attribute("versionName")
      };
    });
}

// The emulator reports local time without a zone; it shares the Mac's timezone.
function installedBuild(appPackage: string): { version: string; updated: Date } | undefined {
  const dump = run(adb, ["shell", "dumpsys", "package", appPackage]);
  const updated = dump.match(/lastUpdateTime=(\S+ \S+)/)?.[1];
  if (!updated) {
    return undefined;
  }
  const versionCode = dump.match(/versionCode=(\d+)/)?.[1];
  const versionName = dump.match(/versionName=(\S+)/)?.[1];
  return { version: `${versionName} (${versionCode})`, updated: new Date(updated.replace(" ", "T")) };
}

function main(): void {
  const apks = readApks();
  for (const [app, { appPackage }] of Object.entries(environment.rentSavvyApps)) {
    const newest = apks
      .filter((apk) => apk.appPackage === appPackage)
      .sort((a, b) => b.modified.getTime() - a.modified.getTime())[0];
    if (!newest) {
      console.log(`${app}: no APK for ${appPackage} in ${apkDir}`);
      continue;
    }
    const before = installedBuild(appPackage);
    if (!force && before && before.updated >= newest.modified) {
      console.log(`${app}: up to date (${before.version}, installed ${before.updated.toLocaleString()})`);
      continue;
    }
    if (fresh && before) {
      console.log(`${app}: uninstalling ${appPackage} (${before.version})...`);
      run(adb, ["uninstall", appPackage]);
    }
    console.log(`${app}: installing ${path.basename(newest.file)} (${newest.versionName} (${newest.versionCode}))...`);
    // -r keeps app data; -d allows a build with a lower versionCode.
    run(adb, fresh ? ["install", newest.file] : ["install", "-r", "-d", newest.file]);
    const after = installedBuild(appPackage);
    console.log(`${app}: installed ${after?.version}, ${after?.updated.toLocaleString()}`);
  }
}

main();
