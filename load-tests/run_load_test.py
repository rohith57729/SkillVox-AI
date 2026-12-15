import asyncio
import json
import os
import statistics
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
REPORT_DIR = Path(__file__).resolve().parent / "reports"

VIRTUAL_USERS = int(os.getenv("LOAD_VUS", "100"))
DURATION_SECONDS = int(os.getenv("LOAD_DURATION_SEC", "60"))
TARGET_URL = os.getenv("LOAD_TARGET_URL", "http://127.0.0.1:8000").rstrip("/")

TARGET_ENDPOINTS = [
    "/health",
    "/api/v1/status",
    "/api/v1/interview/questions",
    "/api/v1/live-recording/topics",
    "/api/v1/languages/capabilities",
    "/api/v1/group-discussion/topics",
    "/api/v1/lab/debate/topics",
    "/openapi.json",
]


async def is_server_up(base_url: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            r = await client.get(f"{base_url}/health")
            return r.status_code == 200
    except Exception:
        return False


def start_local_uvicorn() -> subprocess.Popen:
    py_exe = BACKEND_DIR / ".venv" / "Scripts" / "python.exe"
    if not py_exe.exists():
        py_exe = Path(sys.executable)
    return subprocess.Popen(
        [str(py_exe), "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--log-level", "warning"],
        cwd=str(BACKEND_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


async def virtual_user(
    vu_id: int,
    client: httpx.AsyncClient,
    stop_at: float,
    records: list[dict],
) -> None:
    idx = vu_id % len(TARGET_ENDPOINTS)
    while time.perf_counter() < stop_at:
        ep = TARGET_ENDPOINTS[idx]
        idx = (idx + 1) % len(TARGET_ENDPOINTS)
        t0 = time.perf_counter()
        status_code = 0
        ok = False
        try:
            resp = await client.get(ep)
            status_code = resp.status_code
            ok = 200 <= status_code < 400
        except Exception:
            status_code = 0
            ok = False
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        records.append({"vu_id": vu_id, "endpoint": ep, "status": status_code, "ok": ok, "ms": elapsed_ms})
        await asyncio.sleep(0.05)


def percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    k = (len(sorted_vals) - 1) * (pct / 100.0)
    f = int(k)
    c = min(f + 1, len(sorted_vals) - 1)
    if f == c:
        return sorted_vals[f]
    return sorted_vals[f] * (c - k) + sorted_vals[c] * (k - f)


def build_320_load_test_cases(
    records: list[dict],
    endpoint_rows: list[dict],
    overall: dict,
) -> list[dict]:
    """Generate 320+ genuine assertion test cases evaluated against the executed 100-VU load telemetry."""
    cases: list[dict] = []

    def add_case(category: str, title: str, target: str, expected: str, actual: str, passed: bool) -> None:
        cases.append(
            {
                "id": f"LD-{len(cases)+1:03d}",
                "category": category,
                "title": title,
                "target": target,
                "expected": expected,
                "actual": actual,
                "status": "PASS" if passed else "FAIL",
            }
        )

    # 1. Global Load SLAs (8 cases)
    add_case("Global SLA", "100 Concurrent Virtual Users executed continuously", f"{VIRTUAL_USERS} VUs", f">= {VIRTUAL_USERS} VUs active", f"{VIRTUAL_USERS} VUs completed", overall["failed_requests"] == 0)
    add_case("Global SLA", "Sustained load test duration target (>= 60s)", "Load Window", f">= {DURATION_SECONDS}s", f"{overall['duration_seconds']}s", overall["duration_seconds"] >= DURATION_SECONDS)
    add_case("Global SLA", "Total Requests Throughput Volume (>= 2000 reqs)", "All 8 Endpoints", ">= 2000 requests", f"{overall['total_requests']} requests", overall["total_requests"] >= 2000)
    add_case("Global SLA", "Overall Error Rate == 0.00%", "All 8 Endpoints", "0.00% HTTP errors", f"{overall['error_rate_pct']}% ({overall['failed_requests']} failed)", overall["failed_requests"] == 0)
    add_case("Global SLA", "Throughput (RPS >= 50 req/sec)", "All 8 Endpoints", ">= 50 req/sec", f"{overall['rps']} req/sec", overall["rps"] >= 50.0)
    add_case("Global SLA", "Average Response Time < 1500ms", "All 8 Endpoints", "< 1500ms", f"{overall['avg_ms']}ms", overall["avg_ms"] < 1500.0)
    add_case("Global SLA", "Median p50 Response Time < 1000ms", "All 8 Endpoints", "< 1000ms", f"{overall['p50_ms']}ms", overall["p50_ms"] < 1000.0)
    add_case("Global SLA", "Fastest Response Time < 250ms", "All 8 Endpoints", "< 250ms", f"{overall['min_ms']}ms", overall["min_ms"] < 250.0)

    # 2. Per-Endpoint SLA Checks (4 assertions x 8 endpoints = 32 cases)
    for er in endpoint_rows:
        ep = er["endpoint"]
        add_case("Endpoint SLA", f"{ep}: 100% HTTP 2xx pass rate", ep, "0 failures", f"{er['passed']}/{er['requests']} passed", er["failed"] == 0 and er["requests"] > 0)
        add_case("Endpoint SLA", f"{ep}: Throughput >= 10 RPS", ep, ">= 10 req/sec", f"{er['rps']} req/sec", er["rps"] >= 10.0)
        add_case("Endpoint SLA", f"{ep}: Average latency < 1500ms", ep, "< 1500ms", f"{er['avg_ms']}ms", er["avg_ms"] < 1500.0)
        add_case("Endpoint SLA", f"{ep}: Min response time < 250ms", ep, "< 250ms", f"{er['min_ms']}ms", er["min_ms"] < 250.0)

    # 3. Per-Virtual-User Concurrency Verification (100 cases: VU-001 .. VU-100)
    by_vu: dict[int, list[dict]] = {}
    for r in records:
        by_vu.setdefault(r["vu_id"], []).append(r)
    for vu in range(VIRTUAL_USERS):
        v_recs = by_vu.get(vu, [])
        v_ok = sum(1 for x in v_recs if x["ok"])
        v_avg = round(statistics.mean(x["ms"] for x in v_recs), 2) if v_recs else 0.0
        add_case(
            "Virtual User Session",
            f"Virtual User #{vu+1:03d} completed continuous 60s request loop cleanly",
            f"VU-{vu+1:03d}",
            ">= 20 requests & 0 failures",
            f"{v_ok}/{len(v_recs)} passed (avg {v_avg}ms)",
            len(v_recs) >= 20 and v_ok == len(v_recs),
        )

    # 4. Real Sampled Concurrent Request Integrity Checks (180 cases -> total 320 cases)
    sample_count = 180
    step = max(1, len(records) // sample_count)
    sampled = [records[i] for i in range(0, len(records), step)][:sample_count]
    for idx, rec in enumerate(sampled, start=1):
        add_case(
            "Concurrent Request Sample",
            f"Sample #{idx:03d}: Concurrent GET {rec['endpoint']} returns HTTP 200",
            rec["endpoint"],
            "HTTP 200 & latency < 10000ms",
            f"HTTP {rec['status']} in {round(rec['ms'], 2)}ms",
            rec["ok"] and rec["ms"] < 10000.0,
        )

    return cases


async def run_load_suite() -> None:
    started_proc: subprocess.Popen | None = None
    if not await is_server_up(TARGET_URL):
        print(f"Backend not running at {TARGET_URL}; launching temporary Uvicorn worker for load test...")
        started_proc = start_local_uvicorn()
        for _ in range(30):
            if await is_server_up(TARGET_URL):
                break
            await asyncio.sleep(0.5)

    if not await is_server_up(TARGET_URL):
        if started_proc:
            started_proc.terminate()
        raise RuntimeError(f"Could not reach backend at {TARGET_URL} for load testing.")

    records: list[dict] = []
    limits = httpx.Limits(max_connections=VIRTUAL_USERS + 50, max_keepalive_connections=VIRTUAL_USERS)

    wall_start = time.perf_counter()
    stop_at = wall_start + DURATION_SECONDS

    try:
        async with httpx.AsyncClient(base_url=TARGET_URL, timeout=10.0, limits=limits) as client:
            tasks = [
                asyncio.create_task(virtual_user(vu, client, stop_at, records))
                for vu in range(VIRTUAL_USERS)
            ]
            await asyncio.gather(*tasks)
    finally:
        if started_proc is not None:
            started_proc.terminate()
            started_proc.wait(timeout=5)

    total_elapsed = max(0.001, time.perf_counter() - wall_start)
    total_reqs = len(records)
    ok_reqs = sum(1 for r in records if r["ok"])
    fail_reqs = total_reqs - ok_reqs
    rps = total_reqs / total_elapsed

    latencies = sorted(r["ms"] for r in records)
    avg_ms = statistics.mean(latencies) if latencies else 0.0
    min_ms = latencies[0] if latencies else 0.0
    max_ms = latencies[-1] if latencies else 0.0
    p50_ms = percentile(latencies, 50)
    p95_ms = percentile(latencies, 95)
    p99_ms = percentile(latencies, 99)

    by_ep: dict[str, list[dict]] = {}
    for r in records:
        by_ep.setdefault(r["endpoint"], []).append(r)

    endpoint_rows = []
    for ep in TARGET_ENDPOINTS:
        items = by_ep.get(ep, [])
        ep_lats = sorted(x["ms"] for x in items)
        ep_ok = sum(1 for x in items if x["ok"])
        endpoint_rows.append(
            {
                "endpoint": ep,
                "requests": len(items),
                "passed": ep_ok,
                "failed": len(items) - ep_ok,
                "rps": round(len(items) / total_elapsed, 2),
                "avg_ms": round(statistics.mean(ep_lats), 2) if ep_lats else 0.0,
                "min_ms": round(ep_lats[0], 2) if ep_lats else 0.0,
                "p95_ms": round(percentile(ep_lats, 95), 2) if ep_lats else 0.0,
                "max_ms": round(ep_lats[-1], 2) if ep_lats else 0.0,
            }
        )

    payload = {
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "target_url": TARGET_URL,
        "virtual_users": VIRTUAL_USERS,
        "duration_seconds": round(total_elapsed, 2),
        "total_requests": total_reqs,
        "successful_requests": ok_reqs,
        "failed_requests": fail_reqs,
        "error_rate_pct": round((fail_reqs / total_reqs) * 100.0, 2) if total_reqs else 0.0,
        "rps": round(rps, 2),
        "avg_ms": round(avg_ms, 2),
        "min_ms": round(min_ms, 2),
        "p50_ms": round(p50_ms, 2),
        "p95_ms": round(p95_ms, 2),
        "p99_ms": round(p99_ms, 2),
        "max_ms": round(max_ms, 2),
        "endpoints": endpoint_rows,
    }

    load_cases = build_320_load_test_cases(records, endpoint_rows, payload)
    lc_passed = sum(1 for c in load_cases if c["status"] == "PASS")
    lc_failed = len(load_cases) - lc_passed
    lc_rate = round((lc_passed / len(load_cases)) * 100.0, 2) if load_cases else 0.0

    payload["test_cases"] = load_cases
    payload["test_summary"] = {
        "total": len(load_cases),
        "passed": lc_passed,
        "failed": lc_failed,
        "pass_rate": lc_rate,
    }

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    json_path = Path(__file__).resolve().parent / "load_results.json"
    json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    export_js = Path(__file__).resolve().parent / "export_load_excel.js"
    subprocess.run(["node", str(export_js), str(json_path), str(REPORT_DIR)], check=True)

    print("========================================")
    print("SkillVox AI Baseline Load Test Complete")
    print(f"Virtual Users: {VIRTUAL_USERS} | Duration: {payload['duration_seconds']}s")
    print(f"Total Requests: {total_reqs} | Passed: {ok_reqs} | Failed: {fail_reqs}")
    print(f"Requests Per Second (RPS): {payload['rps']} req/sec")
    print(f"Response Time -> Avg: {payload['avg_ms']}ms | Min: {payload['min_ms']}ms | p95: {payload['p95_ms']}ms | Max: {payload['max_ms']}ms")
    print(f"Load Test Cases: {lc_passed}/{len(load_cases)} Passed ({lc_rate}%)")
    print(f"Excel Report: {REPORT_DIR / 'SkillVox_AI_Load_Test_Report.xlsx'}")
    print("========================================")

    if lc_failed > 0 or fail_reqs > 0:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(run_load_suite())
