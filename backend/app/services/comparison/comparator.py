from typing import Any

from app.core.firebase_admin import list_user_records, save_user_record
from app.models.advanced_schemas import (
    ComparisonResponse,
    MetricDelta,
    SessionSnapshot,
)


def _to_iso(val: Any) -> str:
    if hasattr(val, "isoformat"):
        return val.isoformat()
    return str(val or "")


def _build_snapshot(sess: dict[str, Any]) -> SessionSnapshot:
    scores = sess.get("scores") or {}
    metrics = sess.get("speakingMetrics") or {}
    overall = float(scores.get("overall") or scores.get("grammar") or 0.0)
    return SessionSnapshot(
        session_id=str(sess.get("sessionId") or ""),
        created_at=_to_iso(sess.get("createdAt")),
        question=str(sess.get("question") or "Practice Session"),
        overall_score=round(overall, 2),
        words_per_minute=round(float(metrics.get("words_per_minute") or 0.0), 1),
        filler_word_count=int(metrics.get("filler_word_count") or 0),
    )


def _compute_delta(
    label: str,
    prev: float,
    curr: float,
    higher_is_better: bool = True,
) -> MetricDelta:
    delta = round(curr - prev, 2)
    pct: float | None = None
    if prev > 0:
        raw_pct = ((curr - prev) / prev) * 100.0
        pct = round(raw_pct if higher_is_better else -raw_pct, 2)

    improved = delta > 0 if higher_is_better else delta < 0
    return MetricDelta(
        metric=label,
        previous_value=round(prev, 2),
        current_value=round(curr, 2),
        delta=delta,
        improvement_percent=pct,
        improved=improved,
    )


def compare_sessions(
    uid: str,
    previous_session_id: str | None = None,
    latest_session_id: str | None = None,
    save_snapshot: bool = True,
) -> ComparisonResponse:
    """Compare previous vs latest speaking/practice sessions and store comparison history."""
    sessions = list_user_records("practice_sessions", uid, limit=30)
    history = list_user_records("communication_comparisons", uid, limit=10)

    if len(sessions) < 2:
        return ComparisonResponse(
            has_enough_sessions=False,
            summary="Complete at least 2 practice sessions so SkillVox AI can compare your before-and-after progress.",
            history=history,
        )

    by_id = {str(s.get("sessionId")): s for s in sessions}
    latest = by_id.get(latest_session_id or "") or sessions[0]
    previous = by_id.get(previous_session_id or "") or sessions[-1]

    if previous.get("sessionId") == latest.get("sessionId"):
        previous = sessions[1]

    prev_scores = previous.get("scores") or {}
    curr_scores = latest.get("scores") or {}
    prev_metrics = previous.get("speakingMetrics") or {}
    curr_metrics = latest.get("speakingMetrics") or {}

    deltas = [
        _compute_delta(
            "Overall Score (%)",
            float(prev_scores.get("overall") or prev_scores.get("grammar") or 0.0),
            float(curr_scores.get("overall") or curr_scores.get("grammar") or 0.0),
            higher_is_better=True,
        ),
        _compute_delta(
            "Grammar Score (%)",
            float(prev_scores.get("grammar") or 0.0),
            float(curr_scores.get("grammar") or 0.0),
            higher_is_better=True,
        ),
        _compute_delta(
            "Fluency Score (%)",
            float(prev_scores.get("fluency") or 0.0),
            float(curr_scores.get("fluency") or 0.0),
            higher_is_better=True,
        ),
        _compute_delta(
            "Clarity Score (%)",
            float(prev_scores.get("clarity") or 0.0),
            float(curr_scores.get("clarity") or 0.0),
            higher_is_better=True,
        ),
        _compute_delta(
            "Speaking Speed (WPM)",
            float(prev_metrics.get("words_per_minute") or 0.0),
            float(curr_metrics.get("words_per_minute") or 0.0),
            higher_is_better=True,
        ),
        _compute_delta(
            "Filler Words",
            float(prev_metrics.get("filler_word_count") or 0.0),
            float(curr_metrics.get("filler_word_count") or 0.0),
            higher_is_better=False,
        ),
    ]

    improved_areas = [
        f"{d.metric}: {d.previous_value} -> {d.current_value}"
        for d in deltas
        if d.improved
    ]
    weak_areas = [
        f"{d.metric}: {d.previous_value} -> {d.current_value}"
        for d in deltas
        if not d.improved and d.delta != 0
    ]

    summary = (
        f"Compared '{previous.get('question', 'Previous')[:40]}' vs '{latest.get('question', 'Latest')[:40]}'. "
        f"{len(improved_areas)} metric(s) improved."
    )

    prev_snap = _build_snapshot(previous)
    curr_snap = _build_snapshot(latest)

    comparison_id: str | None = None
    if save_snapshot:
        comparison_id = save_user_record(
            "communication_comparisons",
            uid,
            {
                "previousSessionId": prev_snap.session_id,
                "latestSessionId": curr_snap.session_id,
                "metricDeltas": [d.model_dump() for d in deltas],
                "improvedAreas": improved_areas,
                "weakAreas": weak_areas,
                "summary": summary,
            },
            id_field="comparisonId",
        )

    return ComparisonResponse(
        has_enough_sessions=True,
        previous_session=prev_snap,
        latest_session=curr_snap,
        metric_deltas=deltas,
        improved_areas=improved_areas,
        weak_areas=weak_areas,
        summary=summary,
        comparison_id=comparison_id,
        history=history,
    )
