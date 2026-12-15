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

  const s1 = wb.addWorksheet("Load Test Summary");
  s1.columns = [{ width: 34 }, { width: 28 }];
  s1.mergeCells("A1:B1");
  const t = s1.getCell("A1");
  t.value = "SkillVox AI — Baseline Load Test Summary (100 VUs / 60s)";
  t.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  s1.getRow(1).height = 30;

  const kpis = [
    ["Target Base URL", data.target_url],
    ["Executed At (UTC)", data.executed_at],
    ["Concurrent Virtual Users", data.virtual_users],
    ["Continuous Test Duration (sec)", data.duration_seconds],
    ["Total Requests Sent", data.total_requests],
    ["Successful Requests (2xx/3xx)", data.successful_requests],
    ["Failed Requests", data.failed_requests],
    ["Error Rate (%)", `${data.error_rate_pct}%`],
    ["Throughput (Requests Per Second)", `${data.rps} req/sec`],
    ["Average Response Time (ms)", `${data.avg_ms} ms`],
    ["Minimum Response Time (ms)", `${data.min_ms} ms`],
    ["Median Response Time p50 (ms)", `${data.p50_ms} ms`],
    ["95th Percentile p95 (ms)", `${data.p95_ms} ms`],
    ["99th Percentile p99 (ms)", `${data.p99_ms} ms`],
    ["Maximum Response Time (ms)", `${data.max_ms} ms`],
  ];
  kpis.forEach(([label, val], idx) => {
    const r = s1.getRow(idx + 3);
    r.getCell(1).value = label;
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = val;
  });

  const s2 = wb.addWorksheet("Endpoint Breakdown", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.columns = [
    { header: "Endpoint", key: "endpoint", width: 38 },
    { header: "Total Requests", key: "requests", width: 16 },
    { header: "Passed", key: "passed", width: 14 },
    { header: "Failed", key: "failed", width: 14 },
    { header: "RPS", key: "rps", width: 14 },
    { header: "Avg (ms)", key: "avg_ms", width: 14 },
    { header: "Min (ms)", key: "min_ms", width: 14 },
    { header: "p95 (ms)", key: "p95_ms", width: 14 },
    { header: "Max (ms)", key: "max_ms", width: 14 },
  ];
  s2.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D28D9" } };
    c.alignment = { horizontal: "center" };
  });
  for (const row of data.endpoints) {
    s2.addRow(row);
  }

  const outPath = path.join(outDir, "SkillVox_AI_Load_Test_Report.xlsx");
  await wb.xlsx.writeFile(outPath);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
