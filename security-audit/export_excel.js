const fs = require("fs");
const path = require("path");

// Reuse exceljs installed in selenium-tests or root node_modules
let ExcelJS;
try {
  ExcelJS = require("exceljs");
} catch {
  ExcelJS = require(path.resolve(__dirname, "..", "selenium-tests", "node_modules", "exceljs"));
}

async function writeSecurityWorkbook(data, outFile) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "SkillVox AI Security Audit";
  wb.created = new Date();

  // Sheet 1: Security Findings
  const s1 = wb.addWorksheet("Security Findings", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.columns = [
    { header: "Finding ID", key: "id", width: 12 },
    { header: "Severity", key: "severity", width: 12 },
    { header: "Vulnerability Type", key: "vulnerability_type", width: 30 },
    { header: "File Path", key: "file_path", width: 34 },
    { header: "Endpoint", key: "endpoint", width: 30 },
    { header: "Description", key: "description", width: 46 },
    { header: "Exploitation Scenario", key: "exploitation_scenario", width: 40 },
    { header: "Impact", key: "impact", width: 36 },
    { header: "Recommended Fix", key: "recommended_fix", width: 46 },
  ];
  s1.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  });
  for (const f of data.findings) {
    const row = s1.addRow(f);
    const sc = row.getCell("severity");
    sc.font = { bold: true };
    if (f.severity === "Critical" || f.severity === "High") {
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
      sc.font = { bold: true, color: { argb: "FF9F1239" } };
    } else if (f.severity === "Medium") {
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
      sc.font = { bold: true, color: { argb: "FF92400E" } };
    } else {
      sc.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE0F2FE" } };
      sc.font = { bold: true, color: { argb: "FF075985" } };
    }
  }

  // Sheet 2: Endpoint Inventory
  const s2 = wb.addWorksheet("Endpoint Inventory", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.columns = [
    { header: "Endpoint", key: "endpoint", width: 42 },
    { header: "HTTP Method", key: "method", width: 14 },
    { header: "Authentication Required", key: "auth_required", width: 28 },
    { header: "Expected Roles", key: "expected_roles", width: 32 },
    { header: "Controller/File Path", key: "controller_file", width: 42 },
  ];
  s2.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6D28D9" } };
  });
  for (const ep of data.endpoints) {
    s2.addRow(ep);
  }

  // Sheet 3: Dependency Vulnerabilities
  const s3 = wb.addWorksheet("Dependency Vulnerabilities", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.columns = [
    { header: "Package", key: "package", width: 28 },
    { header: "Installed Version", key: "installed_version", width: 18 },
    { header: "Scope", key: "declared_in_requirements", width: 16 },
    { header: "Severity", key: "severity", width: 12 },
    { header: "Status / Remediation Guidance", key: "risk_status", width: 52 },
  ];
  s3.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };
  });
  for (const dep of data.dependencies) {
    s3.addRow(dep);
  }

  // Sheet 4: Risk Summary
  const s4 = wb.addWorksheet("Risk Summary");
  s4.columns = [{ width: 34 }, { width: 28 }];
  s4.mergeCells("A1:B1");
  s4.getCell("A1").value = "SkillVox AI — Security Risk Summary";
  s4.getCell("A1").font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  s4.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F2557" } };

  const summaryRows = [
    ["Audit Timestamp", data.generated_at],
    ["Overall Security Score (/100)", data.security_score],
    ["Total Endpoints Discovered", data.endpoints.length],
    ["Critical Findings", data.severity_counts.Critical || 0],
    ["High Findings", data.severity_counts.High || 0],
    ["Medium Findings", data.severity_counts.Medium || 0],
    ["Low Findings", data.severity_counts.Low || 0],
    ["DAST Checks Passed", `${data.dast_checks.filter((c) => c.passed).length} / ${data.dast_checks.length}`],
    ["Dependencies Reviewed", data.dependencies.length],
  ];
  summaryRows.forEach(([k, v], i) => {
    const r = s4.getRow(i + 3);
    r.getCell(1).value = k;
    r.getCell(1).font = { bold: true };
    r.getCell(2).value = v;
  });

  await wb.xlsx.writeFile(outFile);
}

async function main() {
  const [, , jsonPath, outDir] = process.argv;
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  fs.mkdirSync(outDir, { recursive: true });
  await writeSecurityWorkbook(data, path.join(outDir, "findings.xlsx"));
  await writeSecurityWorkbook(data, path.join(outDir, "endpoint-inventory.xlsx"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
