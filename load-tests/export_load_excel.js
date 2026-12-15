const fs = require("fs");
const path = require("path");

let ExcelJS;
try {
  ExcelJS = require("exceljs");
} catch {
  ExcelJS = require(path.resolve(__dirname, "..", "selenium-tests", "node_modules", "exceljs"));
}

async function main() {
  const [, , jsonPath, outDir] = process.argv;
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  fs.mkdirSync(outDir, { recursive: true });

  const wb = new ExcelJS.Workbook();
  wb.creator = "SkillVox AI Baseline Load Tester";
  wb.created = new Date();

  const ts = data.test_summary || { total: 0, passed: 0, failed: 0, pass_rate: 0 };

  const s1 = wb.addWorksheet("Load Test Summary");
  s1.columns = [{ width: 38 }, { width: 32 }];
  s1.mergeCells("A1:B1");
  s1.getCell("A1").value = "SkillVox AI — Baseline Load Test Summary (100 Virtual Users / 60s)";
  s1.getCell("A1").font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  s1.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  s1.getRow(1).height = 30;

  const summaryRows = [
    ["Execution Timestamp", data.executed_at],
    ["Target API Base URL", data.target_url],
    ["Virtual Users (Concurrent)", data.virtual_users],
    ["Test Duration (Seconds)", `${data.duration_seconds}s`],
    ["Total Requests Sent", data.total_requests],
    ["Successful Requests", data.successful_requests],
    ["Failed Requests", data.failed_requests],
    ["Error Rate (%)", `${data.error_rate_pct}%`],
    ["Throughput (RPS)", `${data.rps} req/sec`],
    ["Average Response Time", `${data.avg_ms} ms`],
    ["Min Response Time", `${data.min_ms} ms`],
    ["Median (p50) Response Time", `${data.p50_ms} ms`],
    ["95th Percentile (p95)", `${data.p95_ms} ms`],
    ["99th Percentile (p99)", `${data.p99_ms} ms`],
    ["Max Response Time", `${data.max_ms} ms`],
    ["Total Load Assertion Cases", ts.total],
    ["Passed Cases", ts.passed],
    ["Failed Cases", ts.failed],
    ["Pass Rate (%)", `${Number(ts.pass_rate).toFixed(2)}%`],
  ];
  summaryRows.forEach(([k, v], i) => {
    const r = s1.getRow(i + 3);
    r.getCell(1).value = k;
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = v;
  });

  const s2 = wb.addWorksheet("Endpoint Breakdown", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.columns = [
    { header: "Endpoint", key: "endpoint", width: 38 },
    { header: "Requests", key: "requests", width: 12 },
    { header: "Passed", key: "passed", width: 12 },
    { header: "Failed", key: "failed", width: 12 },
    { header: "RPS", key: "rps", width: 12 },
    { header: "Avg (ms)", key: "avg_ms", width: 12 },
    { header: "Min (ms)", key: "min_ms", width: 12 },
    { header: "p95 (ms)", key: "p95_ms", width: 12 },
    { header: "Max (ms)", key: "max_ms", width: 12 },
  ];
  s2.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D28D9" } };
  });
  for (const ep of data.endpoints) {
    s2.addRow(ep);
  }

  // Sheet 3: 320+ Load Test Cases
  const s3 = wb.addWorksheet("Load Test Cases", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.columns = [
    { header: "Test ID", key: "id", width: 12 },
    { header: "Category", key: "category", width: 26 },
    { header: "Test Case Title", key: "title", width: 52 },
    { header: "Target", key: "target", width: 32 },
    { header: "Expected SLA", key: "expected", width: 28 },
    { header: "Actual Measurement", key: "actual", width: 36 },
    { header: "Status", key: "status", width: 12 },
  ];
  s3.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  });
  for (const c of data.test_cases || []) {
    const row = s3.addRow(c);
    const sc = row.getCell("status");
    if (c.status === "PASS") {
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCFCE7" } };
      sc.font = { bold: true, color: { argb: "FF166534" } };
    } else {
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
      sc.font = { bold: true, color: { argb: "FF9F1239" } };
    }
  }

  await wb.xlsx.writeFile(path.join(outDir, "SkillVox_AI_Load_Test_Report.xlsx"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
