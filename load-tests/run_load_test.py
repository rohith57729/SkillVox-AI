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
        records.append({"endpoint": ep, "status": status_code, "ok": ok, "ms": elapsed_ms})
        await asyncio.sleep(0.05)


def percentile(sorted_vals: list[float], pct: float) -> float:
    if not sorted_vals:
        return 0.0
    k = int(round((pct / 100.0) * (len(sorted_vals) - 1)))
    return sorted_vals[max(0, min(k, len(sorted_vals) - 1))]


async def run_load_suite() -> None:
    started_proc: subprocess.Popen | None = None
    if not await is_server_up(TARGET_URL):
        print(f"Backend not running at {TARGET_URL}; launching temporary Uvicorn worker for load test...")
        started_proc = start_local_uvicorn()
        for _ in range(30):
            if await is_server_up(TARGET_URL):
                break
            await asyncio.sleep(0.5)

    records: list[dict] = []
    limits = httpx.Limits(max_connections=VIRTUAL_USERS + 50, max_keepalive_connections=VIRTUAL_USERS)

    wall_start = time.perf_counter()
    stop_at = wall_start + DURATION_SECONDS

    try:
        async with httpx.AsyncClient(base_url=TARGET_URL, limits=limits, timeout=10.0) as client:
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
    print(f"Excel Report: {REPORT_DIR / 'SkillVox_AI_Load_Test_Report.xlsx'}")
    print("========================================")


if __name__ == "__main__":
    asyncio.run(run_load_suite())
