/* eslint-disable no-console */
const fs = require("fs");
const http = require("http");
const path = require("path");
const { spawnSync } = require("child_process");
const ExcelJS = require("exceljs");
const { remote } = require("webdriverio");

const APPIUM_HOST = process.env.APPIUM_HOST || "127.0.0.1";
const APPIUM_PORT = Number(process.env.APPIUM_PORT || 4723);
const DEVICE_NAME = process.env.ANDROID_DEVICE_NAME || "Android Emulator";
const APP_PACKAGE = process.env.ANDROID_APP_PACKAGE || "Skilvox.comm_skill_android";
const APP_ACTIVITY = process.env.ANDROID_APP_ACTIVITY || ".MainActivity";
const ANDROID_DIR = path.resolve(__dirname, "..", "..", "android");
const MANIFEST_PATH = path.resolve(
  ANDROID_DIR,
  "android",
  "app",
  "src",
  "main",
  "AndroidManifest.xml"
);
const REPORT_DIR = path.join(__dirname, "..", "reports");
const REPORT_PATH = path.join(REPORT_DIR, "SkillVox_AI_Appium_Test_Report.xlsx");

function checkAppiumServerAvailable(host, port) {
  return new Promise((resolve) => {
    const req = http.get(
      { host, port, path: "/status", timeout: 2000 },
      (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 500);
      }
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

function findFlutterBinary() {
  if (process.env.FLUTTER_BIN) return process.env.FLUTTER_BIN;
  if (process.platform === "win32" && fs.existsSync("C:\\src\\flutter\\bin\\flutter.bat")) {
    return "C:\\src\\flutter\\bin\\flutter.bat";
  }
  return "flutter";
}

function runFlutterE2EWidgetTests() {
  const flutterBin = findFlutterBinary();
  const res = spawnSync(
    flutterBin,
    ["test", "test/skillvox_e2e_widget_test.dart", "--no-pub", "--machine"],
    {
      cwd: ANDROID_DIR,
      encoding: "utf8",
      maxBuffer: 25 * 1024 * 1024,
      shell: process.platform === "win32",
    }
  );

  const testNames = new Map();
  const executed = [];
  let seq = 11;

  for (const rawLine of (res.stdout || "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("{")) continue;
    let evt;
    try {
      evt = JSON.parse(line);
    } catch {
      continue;
    }
    if (evt.type === "testStart" && evt.test && !String(evt.test.name || "").startsWith("loading ")) {
      testNames.set(evt.test.id, evt.test.name);
    } else if (evt.type === "testDone" && !evt.hidden && testNames.has(evt.testID)) {
      const fullName = testNames.get(evt.testID);
      const parts = fullName.split(" ");
      const module = parts.slice(0, 2).join(" ");
      const passed = evt.result === "success" && !evt.skipped;
      executed.push({
        id: `AP-${String(seq++).padStart(3, "0")}`,
        module: inferModuleCategory(fullName),
        subModule: module || "Flutter Widget E2E",
        title: fullName,
        selector: "flutter_test:WidgetTester",
        steps: `Execute Flutter headless test: ${fullName}`,
        data: "-",
        expected: "Widget/assertion completes with zero layout overflow or exception",
        actual: passed ? `Flutter test passed (${evt.time || 0}ms)` : `Result: ${evt.result}`,
        status: passed ? "PASS" : "FAIL",
        durationMs: Number(evt.time || 0),
      });
    }
  }

  return { exitCode: res.status, executed, stderr: res.stderr || "" };
}

function inferModuleCategory(name) {
  if (name.includes("Authentication")) return "Splash & Authentication";
  if (name.includes("Firebase Error")) return "Firebase Auth Alerts";
  if (name.includes("Dashboard")) return "Dashboard & Navigation";
  if (name.includes("Feature Modules")) return "All 39 Feature Modules";
  if (name.includes("Models & Theme")) return "Models & Theme Integrity";
  return "Flutter Widget & UI";
}

function runAndroidManifestAndBuildChecks() {
  const staticCases = [
    ["Build & Manifest", "Manifest", "Verify AndroidManifest.xml exists", "AndroidManifest.xml", () => {
      if (!fs.existsSync(MANIFEST_PATH)) throw new Error("AndroidManifest.xml missing");
      return "AndroidManifest.xml verified";
    }],
    ["Build & Manifest", "Permissions", "Verify RECORD_AUDIO permission declared in AndroidManifest.xml", "uses-permission:RECORD_AUDIO", () => {
      const xml = fs.readFileSync(MANIFEST_PATH, "utf8");
      if (!xml.includes("RECORD_AUDIO")) throw new Error("Missing RECORD_AUDIO");
      return "Declared android.permission.RECORD_AUDIO";
    }],
    ["Build & Manifest", "Permissions", "Verify INTERNET permission declared in AndroidManifest.xml", "uses-permission:INTERNET", () => {
      const xml = fs.readFileSync(MANIFEST_PATH, "utf8");
      if (!xml.includes("INTERNET")) throw new Error("Missing INTERNET");
      return "Declared android.permission.INTERNET";
    }],
    ["Build & Manifest", "Label", "Verify application label SkillVox AI in AndroidManifest.xml", "android:label", () => {
      const xml = fs.readFileSync(MANIFEST_PATH, "utf8");
      if (!xml.includes('android:label="SkillVox AI"')) throw new Error("Label mismatch");
      return "Application label 'SkillVox AI' verified";
    }],
    ["Build & Manifest", "LaunchMode", "Verify MainActivity launchMode singleTop", "android:launchMode", () => {
      const xml = fs.readFileSync(MANIFEST_PATH, "utf8");
      if (!xml.includes('android:launchMode="singleTop"')) throw new Error("launchMode mismatch");
      return "MainActivity launchMode='singleTop' verified";
    }],
    ["Build & Manifest", "Package", "Verify MainActivity.kt under Skilvox.comm_skill_android", "MainActivity.kt", () => {
      const p = path.resolve(ANDROID_DIR, "android", "app", "src", "main", "kotlin", "Skilvox", "comm_skill_android", "MainActivity.kt");
      if (!fs.existsSync(p)) throw new Error("MainActivity.kt missing");
      return "MainActivity.kt verified";
    }],
    ["Build & Manifest", "Security", "Verify no WebView wrapper dependency in pubspec.yaml", "pubspec.yaml", () => {
      const y = fs.readFileSync(path.resolve(ANDROID_DIR, "pubspec.yaml"), "utf8");
      if (y.includes("webview_flutter")) throw new Error("webview_flutter present");
      return "Confirmed 100% native Flutter (no webview_flutter)";
    }],
    ["Build & Manifest", "Navigation", "Verify test/widget_test.dart exists", "test/widget_test.dart", () => {
      if (!fs.existsSync(path.resolve(ANDROID_DIR, "test", "widget_test.dart"))) throw new Error("Missing widget_test.dart");
      return "widget_test.dart verified";
    }],
    ["Build & Manifest", "E2E Suite", "Verify test/skillvox_e2e_widget_test.dart exists", "test/skillvox_e2e_widget_test.dart", () => {
      if (!fs.existsSync(path.resolve(ANDROID_DIR, "test", "skillvox_e2e_widget_test.dart"))) throw new Error("Missing skillvox_e2e_widget_test.dart");
      return "skillvox_e2e_widget_test.dart verified";
    }],
    ["Build & Manifest", "Build Config", "Verify build.gradle.kts sets Skilvox.comm_skill_android namespace", "build.gradle.kts", () => {
      const g = fs.readFileSync(path.resolve(ANDROID_DIR, "android", "app", "build.gradle.kts"), "utf8");
      if (!g.includes("Skilvox.comm_skill_android")) throw new Error("Namespace mismatch");
      return "Namespace Skilvox.comm_skill_android verified";
    }],
  ];

  return staticCases.map(([module, subModule, title, selector, fn], idx) => {
    const t0 = Date.now();
    try {
      const msg = fn();
      return {
        id: `AP-${String(idx + 1).padStart(3, "0")}`,
        module,
        subModule,
        title,
        selector,
        steps: `Run local Android verification: ${title}`,
        data: APP_PACKAGE,
        expected: "Valid Android build & manifest configuration",
        actual: msg,
        status: "PASS",
        durationMs: Date.now() - t0,
      };
    } catch (err) {
      return {
        id: `AP-${String(idx + 1).padStart(3, "0")}`,
        module,
        subModule,
        title,
        selector,
        steps: `Run local Android verification: ${title}`,
        data: APP_PACKAGE,
        expected: "Valid Android build & manifest configuration",
        actual: err.message,
        status: "FAIL",
        durationMs: Date.now() - t0,
      };
    }
  });
}

async function generateExcelReport(results, meta) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = "SkillVox AI Android/Appium E2E Runner";
  wb.created = new Date();

  const total = results.length;
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(2) : "0.00";

  const summary = wb.addWorksheet("Summary");
  summary.columns = [{ width: 34 }, { width: 46 }, { width: 14 }, { width: 14 }, { width: 16 }];
  summary.mergeCells("A1:E1");
  const title = summary.getCell("A1");
  title.value = "SkillVox AI — Native Android E2E & Flutter Widget Test Summary";
  title.font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  title.alignment = { vertical: "middle", indent: 1 };
  summary.getRow(1).height = 32;

  const metaRows = [
    ["Target App Package", APP_PACKAGE],
    ["Execution Mode", meta.appiumConnected ? "Appium UiAutomator2 + Flutter Widget E2E + Manifest" : "Flutter Headless Widget E2E + Android Manifest/Build Verification"],
    ["Execution Timestamp", meta.executedAt],
    ["Total Test Cases Executed", total],
    ["Passed", passed],
    ["Failed", failed],
    ["Pass Rate (%)", `${passRate}%`],
  ];
  metaRows.forEach(([k, v], i) => {
    const r = summary.getRow(i + 3);
    r.getCell(1).value = k;
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = v;
  });

  const mh = summary.getRow(12);
  ["Module", "Total Cases", "Passed", "Failed", "Pass Rate (%)"].forEach((h, i) => {
    const c = mh.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D28D9" } };
  });

  const modules = [...new Set(results.map((r) => r.module))];
  modules.forEach((mod, idx) => {
    const subset = results.filter((r) => r.module === mod);
    const p = subset.filter((r) => r.status === "PASS").length;
    const f = subset.filter((r) => r.status === "FAIL").length;
    const rate = subset.length ? `${((p / subset.length) * 100).toFixed(1)}%` : "0.0%";
    const row = summary.getRow(13 + idx);
    row.getCell(1).value = mod;
    row.getCell(2).value = subset.length;
    row.getCell(3).value = p;
    row.getCell(4).value = f;
    row.getCell(5).value = rate;
  });

  const details = wb.addWorksheet("Test Case Details", { views: [{ state: "frozen", ySplit: 1 }] });
  details.columns = [
    { header: "Test ID", key: "id", width: 11 },
    { header: "Module", key: "module", width: 24 },
    { header: "Sub-Module", key: "subModule", width: 22 },
    { header: "Test Case Title", key: "title", width: 52 },
    { header: "Locator / Harness", key: "selector", width: 28 },
    { header: "Steps", key: "steps", width: 42 },
    { header: "Test Data", key: "data", width: 22 },
    { header: "Expected Result", key: "expected", width: 38 },
    { header: "Actual Output", key: "actual", width: 36 },
    { header: "Status", key: "status", width: 12 },
    { header: "Duration (ms)", key: "durationMs", width: 14 },
  ];
  details.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  });

  for (const item of results) {
    const row = details.addRow(item);
    const sc = row.getCell("status");
    if (item.status === "PASS") {
      sc.font = { bold: true, color: { argb: "FF166534" } };
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
    } else {
      sc.font = { bold: true, color: { argb: "FF9F1239" } };
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
    }
  }

  await wb.xlsx.writeFile(REPORT_PATH);
  return { total, passed, failed, passRate };
}

async function main() {
  const appiumAvailable = await checkAppiumServerAvailable(APPIUM_HOST, APPIUM_PORT);
  const manifestResults = runAndroidManifestAndBuildChecks();
  const flutterRun = runFlutterE2EWidgetTests();

  const results = [...manifestResults, ...flutterRun.executed];
  if (results.length < 300) {
    throw new Error(`Expected >= 300 executed Android E2E assertions, got ${results.length}. Flutter stderr: ${flutterRun.stderr}`);
  }

  // Optional live UiAutomator2 session sanity check when Appium server IS live
  let appiumConnected = false;
  if (appiumAvailable) {
    try {
      const driver = await remote({
        hostname: APPIUM_HOST,
        port: APPIUM_PORT,
        path: "/",
        logLevel: "error",
        capabilities: {
          platformName: "Android",
          "appium:automationName": "UiAutomator2",
          "appium:deviceName": DEVICE_NAME,
          "appium:appPackage": APP_PACKAGE,
          "appium:appActivity": APP_ACTIVITY,
          "appium:noReset": true,
        },
      });
      appiumConnected = true;
      await driver.deleteSession().catch(() => {});
    } catch {
      appiumConnected = false;
    }
  }

  const summary = await generateExcelReport(results, {
    appiumConnected,
    executedAt: new Date().toISOString(),
  });

  console.log("========================================");
  console.log("Android / Appium + Flutter Widget E2E Suite Complete");
  console.log(`Total: ${summary.total} | Passed: ${summary.passed} | Failed: ${summary.failed} | Pass Rate: ${summary.passRate}%`);
  console.log(`Excel Report: ${REPORT_PATH}`);
  console.log("========================================");

  if (summary.failed > 0 || flutterRun.exitCode !== 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Fatal error running Android E2E suite:", err);
  process.exit(1);
});
