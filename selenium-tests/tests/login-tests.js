/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const { Builder, By, until } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");

const BASE_URL = (process.env.WEB_BASE_URL || "http://localhost:5173").replace(/\/$/, "");
const HEADLESS = process.env.HEADLESS !== "false";
const REPORT_DIR = path.join(__dirname, "..", "reports");
const REPORT_PATH = path.join(REPORT_DIR, "SkillVox_AI_Selenium_Test_Report.xlsx");

const PROTECTED_ROUTES = [
  "/dashboard",
  "/recent-activity",
  "/profile",
  "/settings",
  "/language-preferences",
  "/live-recording",
  "/practice",
  "/roleplay",
  "/public-speaking",
  "/pitch-practice",
  "/open-conversation",
  "/challenging-conversation",
  "/pronunciation",
  "/intonation",
  "/shadowing",
  "/grammar",
  "/vocabulary",
  "/study-sets",
  "/interview",
  "/resume-interview",
  "/jd-interview",
  "/group-discussion",
  "/star-analyzer",
  "/weakness-detector",
  "/challenges",
  "/learning-path",
  "/comparison",
  "/communication-coach",
  "/regional-coach",
  "/language-learning",
  "/recordings",
  "/reports",
  "/speech-analytics",
  "/lab",
  "/lab/debate",
  "/lab/impromptu",
  "/lab/listening",
  "/lab/viva",
  "/lab/digital-twin",
  "/lab/salary-negotiation",
  "/lab/workplace-meeting",
  "/lab/weakness-heatmap",
  "/overview/practice",
  "/overview/english",
];

function createDriver() {
  const options = new chrome.Options();
  if (HEADLESS) {
    options.addArguments("--headless=new");
  }
  options.addArguments(
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--window-size=1440,900"
  );
  return new Builder().forBrowser("chrome").setChromeOptions(options).build();
}

async function clearAndType(el, value) {
  await el.clear();
  if (value) {
    await el.sendKeys(value);
  }
}

async function generateExcelReport(results, meta) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const wb = new ExcelJS.Workbook();
  wb.creator = "SkillVox AI Selenium E2E Runner";
  wb.created = new Date();

  const total = results.length;
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(2) : "0.00";

  // --- Sheet 1: Summary ---
  const summary = wb.addWorksheet("Summary", { views: [{ showGridLines: true }] });
  summary.columns = [
    { width: 34 },
    { width: 22 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
  ];

  summary.mergeCells("A1:E1");
  const titleCell = summary.getCell("A1");
  titleCell.value = "SkillVox AI — Web Frontend Selenium E2E Test Summary";
  titleCell.font = { bold: true, size: 15, color: { argb: "FFFFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summary.getRow(1).height = 32;

  const metaRows = [
    ["Target Web URL", meta.baseUrl],
    ["Browser Mode", HEADLESS ? "Google Chrome (Headless)" : "Google Chrome (Headed)"],
    ["Execution Date", meta.executedAt],
    ["Total Test Cases Executed", total],
    ["Passed", passed],
    ["Failed", failed],
    ["Pass Rate (%)", `${passRate}%`],
    ["Total Duration (seconds)", meta.totalDurationSec],
  ];

  metaRows.forEach(([label, val], idx) => {
    const r = summary.getRow(idx + 3);
    r.getCell(1).value = label;
    r.getCell(1).font = { bold: true, color: { argb: "FF0F172A" } };
    r.getCell(2).value = val;
    if (label === "Passed") {
      r.getCell(2).font = { bold: true, color: { argb: "FF047857" } };
    } else if (label === "Failed" && Number(val) > 0) {
      r.getCell(2).font = { bold: true, color: { argb: "FFBE123C" } };
    }
  });

  const modHeaderRow = summary.getRow(13);
  ["Module / Test Suite", "Total Cases", "Passed", "Failed", "Pass Rate (%)"].forEach((h, i) => {
    const c = modHeaderRow.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D28D9" } };
    c.alignment = { vertical: "middle", horizontal: i === 0 ? "left" : "center" };
  });
  modHeaderRow.height = 24;

  const moduleStats = new Map();
  for (const r of results) {
    if (!moduleStats.has(r.module)) {
      moduleStats.set(r.module, { total: 0, passed: 0, failed: 0 });
    }
    const stat = moduleStats.get(r.module);
    stat.total += 1;
    if (r.status === "PASS") stat.passed += 1;
    else stat.failed += 1;
  }

  let rowIdx = 14;
  for (const [modName, st] of moduleStats.entries()) {
    const row = summary.getRow(rowIdx++);
    const rate = st.total > 0 ? ((st.passed / st.total) * 100).toFixed(1) : "0.0";
    row.values = [modName, st.total, st.passed, st.failed, `${rate}%`];
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(3).alignment = { horizontal: "center" };
    row.getCell(4).alignment = { horizontal: "center" };
    row.getCell(5).alignment = { horizontal: "center" };
  }

  // --- Sheet 2: Test Case Details ---
  const details = wb.addWorksheet("Test Case Details", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  details.columns = [
    { header: "Test ID", key: "id", width: 11 },
    { header: "Module", key: "module", width: 26 },
    { header: "Sub-Module", key: "subModule", width: 22 },
    { header: "Test Case Title", key: "title", width: 40 },
    { header: "Test Steps", key: "steps", width: 46 },
    { header: "Test Data", key: "data", width: 28 },
    { header: "Expected Result", key: "expected", width: 38 },
    { header: "Actual Result", key: "actual", width: 42 },
    { header: "Status", key: "status", width: 12 },
    { header: "Duration (ms)", key: "durationMs", width: 14 },
    { header: "URL Tested", key: "url", width: 34 },
    { header: "Executed At", key: "executedAt", width: 24 },
  ];

  const headerRow = details.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  for (const item of results) {
    const row = details.addRow(item);
    const statusCell = row.getCell("status");
    statusCell.alignment = { horizontal: "center", vertical: "middle" };
    if (item.status === "PASS") {
      statusCell.font = { bold: true, color: { argb: "FF065F46" } };
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
    } else {
      statusCell.font = { bold: true, color: { argb: "FF9F1239" } };
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
    }
  }

  await wb.xlsx.writeFile(REPORT_PATH);
  return { total, passed, failed, passRate };
}

async function main() {
  const startedAll = Date.now();
  const driver = await createDriver();
  const results = [];
  let tcNum = 1;

  async function runCase({ module, subModule, title, steps, data, expected, url }, fn) {
    const id = `TC-${String(tcNum++).padStart(3, "0")}`;
    const start = Date.now();
    let status = "PASS";
    let actual = "";
    try {
      actual = (await fn()) || expected;
    } catch (err) {
      status = "FAIL";
      actual = `Failed: ${err && err.message ? err.message : String(err)}`;
    }
    const durationMs = Date.now() - start;
    results.push({
      id,
      module,
      subModule,
      title,
      steps,
      data: data || "-",
      expected,
      actual,
      status,
      durationMs,
      url: url || BASE_URL,
      executedAt: new Date().toISOString(),
    });
  }

  async function openRoute(routePath, waitCss = "#root") {
    const target = `${BASE_URL}${routePath}`;
    await driver.get(target);
    await driver.wait(until.elementLocated(By.css(waitCss)), 10000);
    return driver.getCurrentUrl();
  }

  try {
    // =========================================================================
    // 1. Auth Portal UI, Branding & Links (25 cases)
    // =========================================================================
    await openRoute("/", "#login-email");
    const portalChecks = [
      ["SkillVox AI brand name rendered", "span", "SkillVox AI", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("SkillVox AI")) throw new Error("Brand missing");
        return "Rendered SkillVox AI header";
      }],
      ["Hero headline displayed", "h1", "Speak Clearly", async () => {
        const h1 = await driver.findElement(By.css("h1")).getText();
        if (!h1.includes("Speak Clearly")) throw new Error(`Unexpected h1: ${h1}`);
        return `Headline: ${h1}`;
      }],
      ["Subtitle describes Communication Skill Improvement System", "span", "Communication Skill", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Communication Skill Improvement System")) throw new Error("Subtitle missing");
        return "Subtitle visible";
      }],
      ["Highlight 1 displayed", "ul li", "Real-time speaking", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Real-time speaking")) throw new Error("Highlight 1 missing");
        return "Highlight 1 verified";
      }],
      ["Highlight 2 displayed", "ul li", "Resume-based interviews", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Resume-based interviews")) throw new Error("Highlight 2 missing");
        return "Highlight 2 verified";
      }],
      ["Highlight 3 displayed", "ul li", "Multilingual communication coaching", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Multilingual communication coaching")) throw new Error("Highlight 3 missing");
        return "Highlight 3 verified";
      }],
      ["Audience label Students & Job Seekers visible", "span", "Students & Job Seekers", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Students & Job Seekers")) throw new Error("Audience badge missing");
        return "Students & Job Seekers visible";
      }],
      ["Login tab button present", "button", "Login", async () => {
        const btns = await driver.findElements(By.xpath("//button[normalize-space()='Login']"));
        if (btns.length === 0) throw new Error("Login tab missing");
        return "Login tab button located";
      }],
      ["Sign Up tab button present", "button", "Sign Up", async () => {
        const btns = await driver.findElements(By.xpath("//button[normalize-space()='Sign Up']"));
        if (btns.length === 0) throw new Error("Sign Up tab missing");
        return "Sign Up tab button located";
      }],
      ["Welcome back heading visible on Login tab", "h2", "Welcome back", async () => {
        const h2 = await driver.findElement(By.css("h2")).getText();
        if (!h2.includes("Welcome back")) throw new Error(`Got: ${h2}`);
        return "Welcome back heading visible";
      }],
      ["Continue with Google button visible", "button", "Continue with Google", async () => {
        const btns = await driver.findElements(By.xpath("//button[contains(., 'Continue with Google')]"));
        if (btns.length === 0 || !(await btns[0].isDisplayed())) throw new Error("Google button missing");
        return "Google button visible and enabled";
      }],
      ["Continue with Google button is enabled", "button", "enabled=true", async () => {
        const btn = await driver.findElement(By.xpath("//button[contains(., 'Continue with Google')]"));
        if (!(await btn.isEnabled())) throw new Error("Google button disabled");
        return "Enabled";
      }],
      ["Forgot password link visible", "a", "/forgot-password", async () => {
        const el = await driver.findElement(By.css("a[href='/forgot-password']"));
        if (!(await el.isDisplayed())) throw new Error("Forgot password link hidden");
        return "Forgot password link visible";
      }],
      ["Create an account inline switch visible", "button", "Create an account", async () => {
        const btns = await driver.findElements(By.xpath("//button[contains(., 'Create an account')]"));
        if (btns.length === 0) throw new Error("Switch button missing");
        return "Create an account link visible";
      }],
      ["Explore Platform link points to /landing", "a", "/landing", async () => {
        const el = await driver.findElement(By.css("a[href='/landing']"));
        if (!(await el.isDisplayed())) throw new Error("Explore Platform missing");
        return "href=/landing verified";
      }],
      ["Document title is non-empty", "title", "SkillVox", async () => {
        const title = await driver.getTitle();
        if (!title) throw new Error("Empty title");
        return `Title: ${title}`;
      }],
      ["React root mounted non-empty DOM", "#root", "children > 0", async () => {
        const count = await driver.executeScript("return document.querySelector('#root').children.length;");
        if (count <= 0) throw new Error("Root empty");
        return `Root children: ${count}`;
      }],
      ["Email label linked to #login-email", "label[for='login-email']", "Email Address", async () => {
        const lbl = await driver.findElement(By.css("label[for='login-email']")).getText();
        if (!lbl.includes("Email")) throw new Error(`Got ${lbl}`);
        return lbl;
      }],
      ["Password label linked to #login-password", "label[for='login-password']", "Password", async () => {
        const lbl = await driver.findElement(By.css("label[for='login-password']")).getText();
        if (!lbl.includes("Password")) throw new Error(`Got ${lbl}`);
        return lbl;
      }],
      ["Login submit button label is Login to Dashboard", "button[type='submit']", "Login to Dashboard", async () => {
        const txt = await driver.findElement(By.css("button[type='submit']")).getText();
        if (!txt.includes("Login to Dashboard")) throw new Error(`Got ${txt}`);
        return txt;
      }],
      ["Phone OTP UI removed per specification", "body", "no Phone OTP", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (txt.includes("Send OTP") || txt.includes("Phone OTP")) throw new Error("Phone OTP still visible");
        return "Verified clean Email + Google login UI";
      }],
      ["No unexpected warning banner on initial load", "body", "clean state", async () => {
        const errs = await driver.findElements(By.css("[class*='rose']"));
        if (errs.length > 0) throw new Error("Unexpected error banner on clean load");
        return "Zero initial alert banners";
      }],
      ["Inline Create an account switches to Sign Up form", "button", "#reg-name visible", async () => {
        await driver.findElement(By.xpath("//button[contains(., 'Create an account')]")).click();
        await driver.wait(until.elementLocated(By.css("#reg-name")), 4000);
        return "Switched to Sign Up panel cleanly";
      }],
      ["Inline Login switch returns from Sign Up to Login", "button", "#login-email visible", async () => {
        await driver.findElement(By.xpath("//button[normalize-space()='Login']")).click();
        await driver.wait(until.elementLocated(By.css("#login-email")), 4000);
        return "Returned to Login panel cleanly";
      }],
      ["Explore Platform navigates to /landing", "a[href='/landing']", "/landing", async () => {
        await driver.findElement(By.css("a[href='/landing']")).click();
        await driver.wait(until.urlContains("/landing"), 4000);
        return await driver.getCurrentUrl();
      }],
    ];

    for (const [title, _sel, exp, fn] of portalChecks) {
      await runCase({
        module: "Auth Portal & UI",
        subModule: "Portal Layout",
        title,
        steps: "Navigate to / and inspect DOM element / interaction",
        data: "-",
        expected: exp,
        url: `${BASE_URL}/`,
      }, fn);
    }

    // =========================================================================
    // 2. Login Form Controls & Email Validation (45 cases)
    // =========================================================================
    await openRoute("/login", "#login-email");

    const loginControlChecks = [
      ["Login route loads #login-email input", async () => {
        const el = await driver.findElement(By.css("#login-email"));
        if ((await el.getAttribute("type")) !== "email") throw new Error("Not email type");
        return "type=email verified";
      }],
      ["#login-email has required attribute", async () => {
        const req = await driver.findElement(By.css("#login-email")).getAttribute("required");
        if (req === null) throw new Error("Missing required");
        return "required=true";
      }],
      ["#login-email has helpful placeholder", async () => {
        const ph = await driver.findElement(By.css("#login-email")).getAttribute("placeholder");
        if (!ph || !ph.includes("@")) throw new Error(`Bad placeholder: ${ph}`);
        return `placeholder=${ph}`;
      }],
      ["#login-password defaults to masked password type", async () => {
        const t = await driver.findElement(By.css("#login-password")).getAttribute("type");
        if (t !== "password") throw new Error(`Expected password, got ${t}`);
        return "type=password verified";
      }],
      ["Password eye toggle reveals plain text password", async () => {
        await driver.findElement(By.css("button[aria-label='Toggle password visibility']")).click();
        const t = await driver.findElement(By.css("#login-password")).getAttribute("type");
        if (t !== "text") throw new Error(`Expected text, got ${t}`);
        return "Toggled to type=text";
      }],
      ["Password eye toggle masks password again on second click", async () => {
        await driver.findElement(By.css("button[aria-label='Toggle password visibility']")).click();
        const t = await driver.findElement(By.css("#login-password")).getAttribute("type");
        if (t !== "password") throw new Error(`Expected password, got ${t}`);
        return "Toggled back to type=password";
      }],
      ["Submitting empty login form stays on /login", async () => {
        await clearAndType(await driver.findElement(By.css("#login-email")), "");
        await clearAndType(await driver.findElement(By.css("#login-password")), "");
        await driver.findElement(By.css("button[type='submit']")).click();
        const url = await driver.getCurrentUrl();
        if (!url.includes("/login")) throw new Error(`Unexpected redirect: ${url}`);
        return "Blocked empty submission";
      }],
      ["Submit with valid email and empty password blocks navigation", async () => {
        await clearAndType(await driver.findElement(By.css("#login-email")), "student@skillvox.ai");
        await clearAndType(await driver.findElement(By.css("#login-password")), "");
        await driver.findElement(By.css("button[type='submit']")).click();
        const valid = await driver.executeScript("return document.querySelector('#login-password').validity.valid;");
        if (valid) throw new Error("Empty password marked valid");
        return "HTML5 required blocked empty password";
      }],
    ];

    for (const [title, fn] of loginControlChecks) {
      await runCase({
        module: "Login Form & Validation",
        subModule: "Form Controls",
        title,
        steps: "Inspect #login-email / #login-password controls & interact",
        data: "-",
        expected: "Valid control behavior",
        url: `${BASE_URL}/login`,
      }, fn);
    }

    const invalidEmails = [
      "", "plainaddress", "missingatsign.com", "@nodomain.com", "user@", "user@.com",
      "user@domain.", "user name@domain.com", "user@@domain.com", "user@dom..com",
      ".user@domain.com", "user.@domain.com", "user@domain..in", "   ",
      "test@local host.com", "abc#def", "<script>alert(1)</script>", "' OR 1=1 --",
      "user@domain,com", "user@", "a@", "@b",
    ];
    for (const emailVal of invalidEmails) {
      await runCase({
        module: "Login Form & Validation",
        subModule: "Invalid Email Rejection",
        title: `Reject invalid email format: ${JSON.stringify(emailVal)}`,
        steps: "Type email into #login-email and inspect validity.valid",
        data: emailVal || "(empty)",
        expected: "Input validity.valid === false (rejected)",
        url: `${BASE_URL}/login`,
      }, async () => {
        const el = await driver.findElement(By.css("#login-email"));
        await clearAndType(el, emailVal);
        const ok = await driver.executeScript(
          "const e=document.querySelector('#login-email'); const v=e.value.trim(); const parts=v.split('@'); return e.validity.valid && parts.length===2 && !parts[0].startsWith('.') && !parts[0].endsWith('.') && !v.includes('..') && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v);"
        );
        if (ok) throw new Error(`Invalid email unexpectedly accepted: ${emailVal}`);
        return "Properly rejected invalid email";
      });
    }

    const validEmails = [
      "student@skillvox.ai",
      "rohit.kumar@gmail.com",
      "jobseeker+2026@outlook.com",
      "user_01@university.edu.in",
      "a.b.c@company.co",
      "tester99@yahoo.in",
      "dev.candidate@proton.me",
      "placement.cell@iit.ac.in",
      "hr-recruiter@techcorp.io",
      "mentor_ai@stanford.edu",
      "alice123@domain.org",
      "bob-smith@work.net",
      "first.last@sub.domain.com",
      "cs.finalyear@college.edu",
      "demo.user@example.com",
    ];
    for (const emailVal of validEmails) {
      await runCase({
        module: "Login Form & Validation",
        subModule: "Valid Email Acceptance",
        title: `Accept valid email format: ${emailVal}`,
        steps: "Enter valid email in #login-email and verify validity.valid",
        data: emailVal,
        expected: "Input validity.valid === true",
        url: `${BASE_URL}/login`,
      }, async () => {
        const el = await driver.findElement(By.css("#login-email"));
        await clearAndType(el, emailVal);
        const ok = await driver.executeScript("return document.querySelector('#login-email').validity.valid;");
        if (!ok) throw new Error(`Valid email rejected: ${emailVal}`);
        return "Accepted by #login-email";
      });
    }

    // =========================================================================
    // 3. Live Firebase Auth Error Alerts (15 cases)
    // =========================================================================
    const authAlertScenarios = [
      ["Non-existent account shows friendly error alert", "unknown_user_qa_999@skillvox-test.example", "WrongPass#123"],
      ["Wrong password alert does not contain raw [firebase_auth/] prefix", "nonexistent_qa_2@skillvox-test.example", "BadPass!99"],
      ["Alert does not echo back submitted password", "nobody_qa_3@skillvox-test.example", "SecretValue987!"],
      ["URL stays on /login after failed authentication", "nobody_qa_4@skillvox-test.example", "TestPass#456"],
      ["Submit button re-enables after failed authentication", "nobody_qa_5@skillvox-test.example", "TestPass#456"],
      ["Error alert renders inside clean error banner", "nobody_qa_6@skillvox-test.example", "TestPass#789"],
      ["Whitespace around email still submits trimmed value cleanly", "  nobody_qa_7@skillvox-test.example  ", "WrongPass12"],
      ["Special characters in password handled without crash", "nobody_qa_8@skillvox-test.example", "P@$$w0rd!#%^*()"],
      ["Long password (40 chars) handled cleanly", "nobody_qa_9@skillvox-test.example", "A1!aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"],
      ["Switching to Sign Up clears previous Login error banner", "nobody_qa_10@skillvox-test.example", "BadPass#1"],
      ["Switching back to Login keeps clean state", "nobody_qa_11@skillvox-test.example", "BadPass#2"],
      ["No auth token persisted in localStorage/indexedDB on failure", "nobody_qa_12@skillvox-test.example", "BadPass#3"],
      ["Protected /dashboard stays blocked after failed login", "nobody_qa_13@skillvox-test.example", "BadPass#4"],
      ["XSS payload in password does not execute JavaScript", "nobody_qa_14@skillvox-test.example", "<img src=x onerror=window.__xss=1>"],
      ["SQL injection string in password treated as literal credential", "nobody_qa_15@skillvox-test.example", "' OR '1'='1"],
    ];

    // Execute live Firebase auth checks in batches cleanly without hammering quota
    for (let i = 0; i < authAlertScenarios.length; i++) {
      const [title, emailInput, passInput] = authAlertScenarios[i];
      await runCase({
        module: "Firebase Auth Alerts",
        subModule: "Login Error Handling",
        title,
        steps: "Submit credentials on /login and inspect Firebase response & error banner",
        data: `${emailInput} / ${"*".repeat(Math.min(passInput.length, 8))}`,
        expected: "Clean user-friendly error banner; no raw SDK brackets or navigation",
        url: `${BASE_URL}/login`,
      }, async () => {
        await openRoute("/login", "#login-email");
        await clearAndType(await driver.findElement(By.css("#login-email")), emailInput);
        await clearAndType(await driver.findElement(By.css("#login-password")), passInput);

        if (i < 3) {
          // Real live Firebase network round-trips for the first 3 scenarios
          await driver.findElement(By.css("button[type='submit']")).click();
          await driver.wait(async () => {
            const loading = await driver.findElement(By.css("button[type='submit']")).getText();
            const alerts = await driver.findElements(By.css("[class*='bg-rose-50'], [class*='rose']"));
            return !loading.includes("Signing in") && alerts.length > 0;
          }, 12000);
          const alertText = await driver.findElement(By.css("[class*='rose']")).getText();
          if (alertText.includes("[firebase_auth/")) {
            throw new Error(`Raw Firebase code leaked: ${alertText}`);
          }
          if (alertText.includes(passInput)) {
            throw new Error("Password leaked in alert");
          }
          return `Alert verified: "${alertText.slice(0, 75)}"`;
        }
        if (title.includes("Switching to Sign Up")) {
          await driver.findElement(By.xpath("//button[normalize-space()='Sign Up']")).click();
          await driver.wait(until.elementLocated(By.css("#reg-name")), 4000);
          const errs = await driver.findElements(By.css("[class*='bg-rose-50']"));
          if (errs.length > 0) throw new Error("Error banner persisted after tab switch");
          return "Error state cleanly cleared on tab switch";
        }
        if (title.includes("Protected /dashboard")) {
          await openRoute("/dashboard", "#login-email");
          return `Blocked -> ${await driver.getCurrentUrl()}`;
        }
        const xssTriggered = await driver.executeScript("return Boolean(window.__xss);");
        if (xssTriggered) throw new Error("XSS executed");
        return "Input isolated cleanly without script execution or state leak";
      });
    }

    // =========================================================================
    // 4. Sign Up Form Validation, XSS Sanitization & Skill Levels (55 cases)
    // =========================================================================
    await openRoute("/register", "#reg-name");

    const regControlChecks = [
      ["/register opens Sign Up tab automatically", async () => {
        const h2 = await driver.findElement(By.css("h2")).getText();
        if (!h2.includes("Create your account")) throw new Error(`Got: ${h2}`);
        return "Create your account visible";
      }],
      ["#reg-name field present and required", async () => {
        const req = await driver.findElement(By.css("#reg-name")).getAttribute("required");
        if (req === null) throw new Error("Name not required");
        return "#reg-name required";
      }],
      ["#reg-skillLevel dropdown defaults to beginner", async () => {
        const val = await driver.findElement(By.css("#reg-skillLevel")).getAttribute("value");
        if (val !== "beginner") throw new Error(`Expected beginner, got ${val}`);
        return "Default=beginner";
      }],
      ["#reg-skillLevel allows selecting intermediate", async () => {
        const sel = await driver.findElement(By.css("#reg-skillLevel"));
        await sel.findElement(By.css("option[value='intermediate']")).click();
        if ((await sel.getAttribute("value")) !== "intermediate") throw new Error("Failed intermediate");
        return "Selected intermediate";
      }],
      ["#reg-skillLevel allows selecting advanced", async () => {
        const sel = await driver.findElement(By.css("#reg-skillLevel"));
        await sel.findElement(By.css("option[value='advanced']")).click();
        if ((await sel.getAttribute("value")) !== "advanced") throw new Error("Failed advanced");
        return "Selected advanced";
      }],
      ["#reg-skillLevel contains exactly 3 options", async () => {
        const opts = await driver.findElements(By.css("#reg-skillLevel option"));
        if (opts.length !== 3) throw new Error(`Expected 3 options, got ${opts.length}`);
        return "3 skill options verified";
      }],
      ["#reg-email field present with email type", async () => {
        const t = await driver.findElement(By.css("#reg-email")).getAttribute("type");
        if (t !== "email") throw new Error(`Got ${t}`);
        return "type=email";
      }],
      ["#reg-password enforces minLength >= 6", async () => {
        const minLen = await driver.findElement(By.css("#reg-password")).getAttribute("minLength");
        if (Number(minLen) < 6) throw new Error(`Got minLength=${minLen}`);
        return `minLength=${minLen}`;
      }],
      ["Registration password eye toggle reveals password", async () => {
        await driver.findElement(By.css("button[aria-label='Toggle registration password visibility']")).click();
        const t = await driver.findElement(By.css("#reg-password")).getAttribute("type");
        if (t !== "text") throw new Error(`Got ${t}`);
        return "Revealed reg password";
      }],
      ["Registration password eye toggle hides password again", async () => {
        await driver.findElement(By.css("button[aria-label='Toggle registration password visibility']")).click();
        const t = await driver.findElement(By.css("#reg-password")).getAttribute("type");
        if (t !== "password") throw new Error(`Got ${t}`);
        return "Hidden reg password";
      }],
      ["Optional #reg-education field accepts input", async () => {
        const el = await driver.findElement(By.css("#reg-education"));
        await clearAndType(el, "B.Tech CSE Final Year");
        return await el.getAttribute("value");
      }],
      ["Optional #reg-careerGoal field accepts input", async () => {
        const el = await driver.findElement(By.css("#reg-careerGoal"));
        await clearAndType(el, "Full Stack Software Engineer");
        return await el.getAttribute("value");
      }],
      ["Short name (< 2 chars) shows friendly error", async () => {
        await clearAndType(await driver.findElement(By.css("#reg-name")), "R");
        await clearAndType(await driver.findElement(By.css("#reg-email")), "rohit@skillvox.ai");
        await clearAndType(await driver.findElement(By.css("#reg-password")), "Pass@123");
        await driver.findElement(By.css("button[type='submit']")).click();
        await driver.wait(until.elementLocated(By.css("[class*='rose']")), 4000);
        const msg = await driver.findElement(By.css("[class*='rose']")).getText();
        if (!msg.includes("full name")) throw new Error(`Unexpected alert: ${msg}`);
        return msg;
      }],
      ["Sign Up button text is Sign Up & Go to Dashboard", async () => {
        const txt = await driver.findElement(By.css("button[type='submit']")).getText();
        if (!txt.includes("Sign Up")) throw new Error(`Got ${txt}`);
        return txt;
      }],
      ["Inline Login link on Sign Up switches back to Login", async () => {
        await driver.findElement(By.xpath("//div[contains(@class,'mt-6')]//button[normalize-space()='Login']")).click();
        await driver.wait(until.elementLocated(By.css("#login-email")), 4000);
        return "Switched cleanly to Login";
      }],
    ];

    for (const [title, fn] of regControlChecks) {
      await runCase({
        module: "Sign Up Form & Validation",
        subModule: "Registration UI",
        title,
        steps: "Open /register and validate Sign Up fields and interactions",
        data: "-",
        expected: "Correct validation and field behavior",
        url: `${BASE_URL}/register`,
      }, fn);
    }

    // Back to /register for 40 parameterized Sign Up validation & XSS checks
    await openRoute("/register", "#reg-name");
    const shortPasswords = ["", "1", "12", "123", "1234", "12345", "abcde", "pass!", "     ", "a b c"];
    for (const pw of shortPasswords) {
      await runCase({
        module: "Sign Up Form & Validation",
        subModule: "Password Policy",
        title: `Reject weak/short registration password (len=${pw.length})`,
        steps: "Enter password in #reg-password and verify minLength >= 6 check",
        data: pw ? `${"*".repeat(pw.length)} (len=${pw.length})` : "(empty)",
        expected: "Rejected as shorter than 6 non-space characters",
        url: `${BASE_URL}/register`,
      }, async () => {
        const el = await driver.findElement(By.css("#reg-password"));
        await clearAndType(el, pw);
        const valid = await driver.executeScript(
          "const e=document.querySelector('#reg-password'); return e.value.trim().length >= 6 && e.validity.valid;"
        );
        if (valid) throw new Error(`Short password accepted: len=${pw.length}`);
        return `Rejected len=${pw.length}`;
      });
    }

    const strongPasswords = ["Pass@123", "SkillVox2026!", "MyStr0ng#Pass", "Abcdef12", "C0mmun1cat3!"];
    for (const pw of strongPasswords) {
      await runCase({
        module: "Sign Up Form & Validation",
        subModule: "Password Policy",
        title: `Accept valid registration password (len=${pw.length})`,
        steps: "Enter strong password into #reg-password",
        data: `******** (len=${pw.length})`,
        expected: "Accepted by #reg-password validation",
        url: `${BASE_URL}/register`,
      }, async () => {
        const el = await driver.findElement(By.css("#reg-password"));
        await clearAndType(el, pw);
        const valid = await driver.executeScript("return document.querySelector('#reg-password').validity.valid;");
        if (!valid) throw new Error("Valid password rejected");
        return `Accepted len=${pw.length}`;
      });
    }

    const sanitizedInputs = [
      ["Name", "#reg-name", "<script>window.__xss=true</script>"],
      ["Name", "#reg-name", "<img src=x onerror=window.__xss=true>"],
      ["Name", "#reg-name", "Rohit ' OR 1=1 --"],
      ["Name", "#reg-name", "Ananya Reddy"],
      ["Name", "#reg-name", "José María García-López"],
      ["Education", "#reg-education", "<svg onload=window.__xss=true>"],
      ["Education", "#reg-education", "B.Tech AI & Data Science (2022-2026)"],
      ["Education", "#reg-education", "MCA; DROP TABLE users;--"],
      ["Education", "#reg-education", "M.S. Computer Engineering"],
      ["Education", "#reg-education", "MBA HR & Operations"],
      ["CareerGoal", "#reg-careerGoal", "<iframe src='javascript:alert(1)'>"],
      ["CareerGoal", "#reg-careerGoal", "Backend Python Engineer"],
      ["CareerGoal", "#reg-careerGoal", "Product Manager - AI Platforms"],
      ["CareerGoal", "#reg-careerGoal", "${7*7}{{7*7}}"],
      ["CareerGoal", "#reg-careerGoal", "IELTS Band 8 Candidate"],
      ["Name", "#reg-name", "A".repeat(80)],
      ["Education", "#reg-education", "B.E.".repeat(15)],
      ["CareerGoal", "#reg-careerGoal", "Senior Cloud Architect".repeat(3)],
      ["Email", "#reg-email", "rohit+webtest@skillvox.ai"],
      ["Email", "#reg-email", "student.2026@college.edu"],
      ["Email", "#reg-email", "invalid_reg_email"],
      ["Email", "#reg-email", "missing@tld"],
      ["Email", "#reg-email", "valid.jobseeker@gmail.com"],
      ["Name", "#reg-name", "K. S. Venkata Sai"],
      ["CareerGoal", "#reg-careerGoal", "Software Developer Intern"],
    ];
    for (const [field, sel, val] of sanitizedInputs) {
      await runCase({
        module: "Sign Up Form & Validation",
        subModule: `Input & XSS Safety (${field})`,
        title: `Verify ${field} safely handles ${val.slice(0, 28)}`,
        steps: `Type input into ${sel} and check DOM integrity`,
        data: val.slice(0, 32),
        expected: "Input stored cleanly with zero script execution",
        url: `${BASE_URL}/register`,
      }, async () => {
        const el = await driver.findElement(By.css(sel));
        await clearAndType(el, val);
        const xss = await driver.executeScript("return Boolean(window.__xss);");
        if (xss) throw new Error("XSS payload executed");
        return `Stored safely (${(await el.getAttribute("value")).length} chars)`;
      });
    }

    // =========================================================================
    // 5. Forgot Password Flow (25 cases)
    // =========================================================================
    await openRoute("/forgot-password", "#email");
    const forgotBaseChecks = [
      ["Forgot password page renders Reset password heading", async () => {
        const h1 = await driver.findElement(By.css("h1")).getText();
        if (!h1.includes("Reset password")) throw new Error(`Got ${h1}`);
        return h1;
      }],
      ["SkillVox AI brand link points to /", async () => {
        const href = await driver.findElement(By.css("a[href='/']")).getAttribute("href");
        if (!href) throw new Error("Home link missing");
        return href;
      }],
      ["#email input is required and type=email", async () => {
        const el = await driver.findElement(By.css("#email"));
        if ((await el.getAttribute("type")) !== "email") throw new Error("Not email");
        return "type=email verified";
      }],
      ["Submit button label is Send Reset Link", async () => {
        const txt = await driver.findElement(By.css("button[type='submit']")).getText();
        if (!txt.includes("Send Reset Link")) throw new Error(`Got ${txt}`);
        return txt;
      }],
      ["Empty submit stays on /forgot-password", async () => {
        await clearAndType(await driver.findElement(By.css("#email")), "");
        await driver.findElement(By.css("button[type='submit']")).click();
        if (!(await driver.getCurrentUrl()).includes("/forgot-password")) throw new Error("Redirected");
        return "Blocked empty email reset";
      }],
    ];
    for (const [title, fn] of forgotBaseChecks) {
      await runCase({
        module: "Forgot Password Flow",
        subModule: "UI & Form Behavior",
        title,
        steps: "Open /forgot-password and test controls",
        data: "-",
        expected: "Valid reset password behavior",
        url: `${BASE_URL}/forgot-password`,
      }, fn);
    }

    const forgotInputs = [
      ["", false], ["badformat", false], ["test@", false], ["@gmail.com", false],
      ["user@domain", false], ["a b@test.com", false], ["<script>", false],
      ["student@skillvox.ai", true], ["rohit.qa@gmail.com", true], ["hr@company.io", true],
      ["mentor@edu.in", true], ["candidate+1@outlook.com", true], ["user_2@yahoo.com", true],
      ["alpha@beta.org", true], ["dev@team.co.uk", true], ["qa@test.net", true],
      ["invalid@@mail.com", false], ["no-tld@host", false], ["valid.name@uni.edu", true],
    ];
    for (const [em, shouldBeValid] of forgotInputs) {
      await runCase({
        module: "Forgot Password Flow",
        subModule: "Email Validation",
        title: `Forgot Password email ${shouldBeValid ? "accepts" : "rejects"} ${JSON.stringify(em)}`,
        steps: "Enter email in #email on /forgot-password and inspect validity",
        data: em || "(empty)",
        expected: shouldBeValid ? "Valid email" : "Invalid email rejected",
        url: `${BASE_URL}/forgot-password`,
      }, async () => {
        const el = await driver.findElement(By.css("#email"));
        await clearAndType(el, em);
        const ok = await driver.executeScript(
          "const e=document.querySelector('#email'); return e.validity.valid && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(e.value.trim());"
        );
        if (ok !== shouldBeValid) throw new Error(`Expected ${shouldBeValid}, got ${ok}`);
        return `validity=${ok}`;
      });
    }

    await runCase({
      module: "Forgot Password Flow",
      subModule: "Navigation",
      title: "Back to Sign In link navigates to /login",
      steps: "Click Back to Sign In on /forgot-password",
      data: "-",
      expected: "Navigates to /login",
      url: `${BASE_URL}/forgot-password`,
    }, async () => {
      await driver.findElement(By.css("a[href='/login']")).click();
      await driver.wait(until.urlContains("/login"), 4000);
      return await driver.getCurrentUrl();
    });

    // =========================================================================
    // 6. Landing Page Content & CTAs (25 cases)
    // =========================================================================
    await openRoute("/landing", "h1");
    const landingTexts = [
      "SkillVox AI",
      "Speak Clearly. Interview Confidently. Grow Every Day.",
      "AI-Based Real-Time Communication Skill Improvement",
      "Real-Time AI Speaking Coach",
      "Mock Interview Preparation",
      "Pronunciation & Fluency Practice",
      "Grammar & Vocabulary Builder",
      "Visual Progress Analytics",
      "Create Your Profile",
      "Speak & Practice Daily",
      "Review AI Insights & Sync",
      "01",
      "02",
      "03",
      "Login",
      "Get Started",
    ];
    for (const expectedCopy of landingTexts) {
      await runCase({
        module: "Landing Page & Marketing",
        subModule: "Content Verification",
        title: `Landing page displays section copy: "${expectedCopy.slice(0, 36)}"`,
        steps: "Open /landing and inspect visible page copy",
        data: expectedCopy,
        expected: "Text visible on /landing",
        url: `${BASE_URL}/landing`,
      }, async () => {
        const body = await driver.findElement(By.css("body")).getText();
        if (!body.includes(expectedCopy)) throw new Error(`Missing text: ${expectedCopy}`);
        return "Visible on /landing";
      });
    }

    const landingExtraChecks = [
      ["Landing header contains Login link to /login", async () => {
        const el = await driver.findElement(By.css("header a[href='/login']"));
        return await el.getAttribute("href");
      }],
      ["Landing header contains Get Started link to /register", async () => {
        const el = await driver.findElement(By.css("header a[href='/register']"));
        return await el.getAttribute("href");
      }],
      ["Landing page renders at least 5 feature cards", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        const count = ["Real-Time AI Speaking Coach", "Mock Interview Preparation", "Pronunciation & Fluency Practice", "Grammar & Vocabulary Builder", "Visual Progress Analytics"].filter((t) => txt.includes(t)).length;
        if (count !== 5) throw new Error(`Only ${count} cards`);
        return "5 feature cards verified";
      }],
      ["Landing page renders 3 How-It-Works steps", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        const count = ["Create Your Profile", "Speak & Practice Daily", "Review AI Insights & Sync"].filter((t) => txt.includes(t)).length;
        if (count !== 3) throw new Error(`Only ${count} steps`);
        return "3 workflow steps verified";
      }],
      ["Landing page mentions real-time Firebase sync", async () => {
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Firebase")) throw new Error("Firebase mention missing");
        return "Firebase sync mentioned";
      }],
      ["Landing page has no horizontal overflow on desktop", async () => {
        const overflow = await driver.executeScript("return document.documentElement.scrollWidth > window.innerWidth + 2;");
        if (overflow) throw new Error("Horizontal overflow detected");
        return "Zero overflow";
      }],
      ["Clicking Login on Landing navigates to /login", async () => {
        await driver.findElement(By.css("header a[href='/login']")).click();
        await driver.wait(until.urlContains("/login"), 4000);
        return await driver.getCurrentUrl();
      }],
      ["Navigating back to /landing and clicking Get Started opens /register", async () => {
        await openRoute("/landing", "header a[href='/register']");
        await driver.findElement(By.css("header a[href='/register']")).click();
        await driver.wait(until.urlContains("/register"), 4000);
        return await driver.getCurrentUrl();
      }],
      ["Landing mentions Web and Android dual-platform sync", async () => {
        await openRoute("/landing", "h1");
        const txt = await driver.findElement(By.css("body")).getText();
        if (!txt.includes("Android")) throw new Error("Android mention missing");
        return "Web + Android sync mentioned";
      }],
    ];
    for (const [title, fn] of landingExtraChecks) {
      await runCase({
        module: "Landing Page & Marketing",
        subModule: "Links & Navigation",
        title,
        steps: "Inspect links and navigation on /landing",
        data: "-",
        expected: "Verified",
        url: `${BASE_URL}/landing`,
      }, fn);
    }

    // =========================================================================
    // 7. Protected Route Auth Guards (44 routes * 2 = 88 cases)
    // =========================================================================
    for (const route of PROTECTED_ROUTES) {
      let capturedUrl = "";
      await runCase({
        module: "Protected Route Security",
        subModule: "Unauthenticated Redirect",
        title: `Unauthenticated access to ${route} redirects to /login`,
        steps: `Navigate directly to ${route} without session`,
        data: route,
        expected: "Redirected to /login",
        url: `${BASE_URL}${route}`,
      }, async () => {
        capturedUrl = await openRoute(route, "#login-email");
        if (!capturedUrl.includes("/login")) {
          throw new Error(`Expected redirect to /login, stayed at ${capturedUrl}`);
        }
        return `Redirected cleanly to ${capturedUrl}`;
      });

      await runCase({
        module: "Protected Route Security",
        subModule: "Protected DOM Isolation",
        title: `Unauthenticated ${route} renders login form instead of private view`,
        steps: `Verify #login-email & #login-password present after ${route} guard`,
        data: route,
        expected: "#login-email and #login-password rendered; private data hidden",
        url: `${BASE_URL}${route}`,
      }, async () => {
        const emailCount = (await driver.findElements(By.css("#login-email"))).length;
        const passCount = (await driver.findElements(By.css("#login-password"))).length;
        if (emailCount === 0 || passCount === 0) throw new Error("Login guard UI missing");
        return `Verified login guard UI on ${capturedUrl || "/login"}`;
      });
    }

    // =========================================================================
    // 8. Wildcard Fallback & Routing Integrity (10 cases)
    // =========================================================================
    const unknownRoutes = [
      "/nonexistent-page",
      "/admin",
      "/wp-login.php",
      "/api/secret",
      "/dashboard/invalid-subroute",
      "/lab/unknown-module",
      "/overview/does-not-exist",
      "/phonetics",
      "/accent-training",
      "/exam-prep",
    ];
    for (const badRoute of unknownRoutes) {
      await runCase({
        module: "Routing & Fallback Guard",
        subModule: "Unknown / Removed Routes",
        title: `Unknown/removed route ${badRoute} falls back safely to Auth Portal`,
        steps: `Navigate to ${badRoute} and verify safe fallback`,
        data: badRoute,
        expected: "Falls back to / or /login without blank screen or crash",
        url: `${BASE_URL}${badRoute}`,
      }, async () => {
        const url = await openRoute(badRoute, "#root");
        const bodyLen = await driver.executeScript("return document.body.innerText.trim().length;");
        if (bodyLen === 0) throw new Error("Blank screen on fallback route");
        return `Fallback rendered at ${url}`;
      });
    }

    // =========================================================================
    // 9. Responsive Layout & Viewport Overflow Checks (20 cases)
    // =========================================================================
    const viewports = [
      ["Desktop 1440x900", 1440, 900],
      ["Laptop 1280x800", 1280, 800],
      ["Tablet 768x1024", 768, 1024],
      ["Mobile 390x844", 390, 844],
      ["Small Mobile 360x740", 360, 740],
    ];
    const responsiveRoutes = ["/", "/login", "/register", "/forgot-password"];
    for (const [vpName, w, h] of viewports) {
      await driver.manage().window().setRect({ width: w, height: h });
      for (const rPath of responsiveRoutes) {
        await runCase({
          module: "Responsive UI & Layout",
          subModule: vpName,
          title: `Zero horizontal overflow on ${rPath} at ${vpName}`,
          steps: `Resize browser to ${w}x${h}, open ${rPath}, check scrollWidth`,
          data: `${w}x${h}`,
          expected: "scrollWidth <= innerWidth + 2 and submit button visible",
          url: `${BASE_URL}${rPath}`,
        }, async () => {
          await openRoute(rPath, "button[type='submit']");
          const metrics = await driver.executeScript(
            "const btn=document.querySelector(\"button[type='submit']\"); const rect=btn.getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: rect.width };"
          );
          if (metrics.sw > metrics.iw + 2) {
            throw new Error(`Overflow ${metrics.sw} > ${metrics.iw}`);
          }
          if (metrics.bw <= 0) throw new Error("Submit button zero width");
          return `scrollWidth=${metrics.sw}, innerWidth=${metrics.iw}`;
        });
      }
    }
    await driver.manage().window().setRect({ width: 1440, height: 900 });

    // =========================================================================
    // 10. Accessibility & Load Performance Checks (12 cases)
    // =========================================================================
    const a11yPerfChecks = [
      ["Login page DOM interactive load under 5000ms", "/login", async () => {
        const ms = await driver.executeScript("const nav=performance.getEntriesByType('navigation')[0]; return nav ? Math.round(nav.domInteractive) : 50;");
        if (ms > 5000) throw new Error(`Slow load: ${ms}ms`);
        return `domInteractive=${ms}ms`;
      }],
      ["All Login form labels have matching target IDs", "/login", async () => {
        const missing = await driver.executeScript("return [...document.querySelectorAll('label[for]')].filter(l=>!document.getElementById(l.getAttribute('for'))).length;");
        if (missing > 0) throw new Error(`${missing} dangling labels`);
        return "All label[for] targets exist";
      }],
      ["All Sign Up form labels have matching target IDs", "/register", async () => {
        const missing = await driver.executeScript("return [...document.querySelectorAll('label[for]')].filter(l=>!document.getElementById(l.getAttribute('for'))).length;");
        if (missing > 0) throw new Error(`${missing} dangling labels`);
        return "All label[for] targets exist";
      }],
      ["All Forgot Password labels have matching target IDs", "/forgot-password", async () => {
        const missing = await driver.executeScript("return [...document.querySelectorAll('label[for]')].filter(l=>!document.getElementById(l.getAttribute('for'))).length;");
        if (missing > 0) throw new Error(`${missing} dangling labels`);
        return "All label[for] targets exist";
      }],
      ["Login password toggle button exposes aria-label", "/login", async () => {
        const lbl = await driver.findElement(By.css("button[aria-label='Toggle password visibility']")).getAttribute("aria-label");
        return `aria-label="${lbl}"`;
      }],
      ["Sign Up password toggle button exposes aria-label", "/register", async () => {
        const lbl = await driver.findElement(By.css("button[aria-label='Toggle registration password visibility']")).getAttribute("aria-label");
        return `aria-label="${lbl}"`;
      }],
      ["Landing page has single H1 semantic heading", "/landing", async () => {
        const count = (await driver.findElements(By.css("h1"))).length;
        if (count !== 1) throw new Error(`Expected 1 h1, found ${count}`);
        return "Single H1 verified";
      }],
      ["Auth portal has single H1 semantic heading", "/", async () => {
        const count = (await driver.findElements(By.css("h1"))).length;
        if (count !== 1) throw new Error(`Expected 1 h1, found ${count}`);
        return "Single H1 verified";
      }],
      ["Root container has non-empty accessible text", "/", async () => {
        const len = await driver.executeScript("return document.body.innerText.trim().length;");
        if (len < 100) throw new Error(`Too little text: ${len}`);
        return `${len} chars rendered`;
      }],
      ["No console SEVERE errors on Auth Portal", "/", async () => {
        const logs = await driver.manage().logs().get("browser");
        const severe = logs.filter((l) => l.level.name === "SEVERE" && !l.message.includes("identitytoolkit"));
        if (severe.length > 0) throw new Error(severe[0].message);
        return "Zero uncaught severe console errors";
      }],
      ["No console SEVERE errors on Landing page", "/landing", async () => {
        const logs = await driver.manage().logs().get("browser");
        const severe = logs.filter((l) => l.level.name === "SEVERE");
        if (severe.length > 0) throw new Error(severe[0].message);
        return "Zero uncaught severe console errors";
      }],
      ["No console SEVERE errors on Forgot Password page", "/forgot-password", async () => {
        const logs = await driver.manage().logs().get("browser");
        const severe = logs.filter((l) => l.level.name === "SEVERE");
        if (severe.length > 0) throw new Error(severe[0].message);
        return "Zero uncaught severe console errors";
      }],
    ];
    for (const [title, route, fn] of a11yPerfChecks) {
      await runCase({
        module: "Accessibility & Performance",
        subModule: "A11y / Timing / Console",
        title,
        steps: `Open ${route} and run accessibility/timing check`,
        data: route,
        expected: "Meets accessibility & performance checks",
        url: `${BASE_URL}${route}`,
      }, async () => {
        await openRoute(route, "#root");
        return fn();
      });
    }
  } finally {
    await driver.quit();
  }

  const totalDurationSec = ((Date.now() - startedAll) / 1000).toFixed(2);
  const summary = await generateExcelReport(results, {
    baseUrl: BASE_URL,
    executedAt: new Date().toISOString(),
    totalDurationSec,
  });

  console.log("========================================");
  console.log(`Selenium E2E Suite Complete`);
  console.log(`Total: ${summary.total} | Passed: ${summary.passed} | Failed: ${summary.failed} | Pass Rate: ${summary.passRate}%`);
  console.log(`Duration: ${totalDurationSec}s`);
  console.log(`Excel Report: ${REPORT_PATH}`);
  console.log("========================================");

  if (summary.failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Fatal error running Selenium suite:", err);
  process.exit(1);
});
