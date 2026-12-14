from collections import Counter
from datetime import datetime, timezone
from typing import Any

from app.core.firebase_admin import (
    get_user_document,
    list_user_records,
    set_user_document,
)
from app.models.advanced_schemas import (
    RecommendedExerciseItem,
    RepeatedPatternItem,
    WeaknessReportResponse,
)
from app.services.ai_client import generate_structured_json

WEAKNESS_SYSTEM_PROMPT = """You are an AI communication coach analyzing aggregated metrics across a learner's practice sessions.
Return strictly valid JSON:
{
  "strengths": ["string"],
  "weaknesses": ["string"],
  "summary": "string",
  "recommended_exercises": [
    {
      "title": "string",
      "target_weakness": "string",
      "module_route": "/practice | /grammar | /pronunciation | /interview | /star-analyzer | /challenges",
      "description": "string"
    }
  ]
}
Base every claim strictly on the supplied metrics. Keep recommendations actionable for students and job seekers."""


def _aggregate_session_patterns(sessions: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute real cross-session metrics, filler frequencies, and repeated grammar patterns."""
    score_totals: dict[str, list[float]] = {
        "grammar": [],
        "fluency": [],
        "vocabulary": [],
        "clarity": [],
        "relevance": [],
        "overall": [],
    }
    wpm_values: list[float] = []
    filler_counter: Counter[str] = Counter()
    grammar_patterns: Counter[str] = Counter()
    pronunciation_low_count = 0

    for sess in sessions:
        scores = sess.get("scores") or {}
        for key in score_totals:
            if isinstance(scores.get(key), (int, float)):
                score_totals[key].append(float(scores[key]))

        metrics = sess.get("speakingMetrics") or {}
        if isinstance(metrics.get("words_per_minute"), (int, float)) and metrics["words_per_minute"] > 0:
            wpm_values.append(float(metrics["words_per_minute"]))

        for filler_entry in metrics.get("filler_words_found") or []:
            # Format: "um (2)"
            text = str(filler_entry)
            word = text.split("(")[0].strip()
            count = 1
            if "(" in text and ")" in text:
                try:
                    count = int(text.split("(")[1].split(")")[0])
                except ValueError:
                    count = 1
            if word:
                filler_counter[word] += count

        feedback = sess.get("feedback") or {}
        for err in (feedback.get("grammarErrors") or feedback.get("errors") or []):
            if isinstance(err, dict):
                desc = str(err.get("explanation") or err.get("original") or "").strip()
                if desc:
                    grammar_patterns[desc[:90]] += 1

        if sess.get("type") == "pronunciation":
            acc = scores.get("accuracy") or scores.get("overall")
            if isinstance(acc, (int, float)) and float(acc) < 75:
                pronunciation_low_count += 1

    averages = {
        k: round(sum(vals) / len(vals), 2)
        for k, vals in score_totals.items()
        if vals
    }
    avg_wpm = round(sum(wpm_values) / len(wpm_values), 1) if wpm_values else 0.0
    total_fillers = sum(filler_counter.values())

    repeated: list[RepeatedPatternItem] = []
    for word, cnt in filler_counter.most_common(4):
        if cnt >= 2:
            repeated.append(
                RepeatedPatternItem(
                    category="filler_words",
                    pattern=f"Repeated filler word '{word}'",
                    occurrences=cnt,
                    severity="high" if cnt >= 6 else "medium",
                )
            )
    for err_desc, cnt in grammar_patterns.most_common(4):
        if cnt >= 1:
            repeated.append(
                RepeatedPatternItem(
                    category="grammar",
                    pattern=err_desc,
                    occurrences=cnt,
                    severity="high" if cnt >= 3 else ("medium" if cnt == 2 else "low"),
                )
            )
    if avg_wpm > 0 and (avg_wpm < 105 or avg_wpm > 165):
        repeated.append(
            RepeatedPatternItem(
                category="fluency",
                pattern=f"Average speaking pace ({avg_wpm} WPM) outside 115-160 WPM ideal range",
                occurrences=len(wpm_values),
                severity="medium",
            )
        )
    if pronunciation_low_count > 0:
        repeated.append(
            RepeatedPatternItem(
                category="pronunciation",
                pattern="Pronunciation drills below 75% accuracy",
                occurrences=pronunciation_low_count,
                severity="high" if pronunciation_low_count >= 2 else "medium",
            )
        )

    return {
        "sessions_analyzed": len(sessions),
        "average_scores": averages,
        "average_wpm": avg_wpm,
        "total_filler_words": total_fillers,
        "repeated_mistakes": repeated,
    }


def _default_recommendations(averages: dict[str, float], total_fillers: int) -> tuple[list[str], list[str], list[RecommendedExerciseItem]]:
    strengths: list[str] = []
    weaknesses: list[str] = []
    exercises: list[RecommendedExerciseItem] = []

    for skill, val in sorted(averages.items(), key=lambda kv: kv[1], reverse=True):
        if skill == "overall":
            continue
        if val >= 75:
            strengths.append(f"Strong {skill} performance ({val}% average).")
        else:
            weaknesses.append(f"{skill.title()} needs improvement ({val}% average).")

    if total_fillers >= 4:
        weaknesses.append(f"High filler-word usage ({total_fillers} detected across sessions).")
        exercises.append(
            RecommendedExerciseItem(
                title="Pause-Instead-of-Filler Speaking Drill",
                target_weakness="filler_words",
                module_route="/practice",
                description="Answer a 45-second prompt focusing on silent 1-second pauses instead of 'um' or 'like'.",
            )
        )

    if averages.get("grammar", 100) < 75:
        exercises.append(
            RecommendedExerciseItem(
                title="Sentence Correction & Tense Drill",
                target_weakness="grammar",
                module_route="/grammar",
                description="Complete 3 targeted sentence-correction exercises to eliminate recurring grammar slips.",
            )
        )

    if averages.get("clarity", 100) < 75 or averages.get("relevance", 100) < 75:
        exercises.append(
            RecommendedExerciseItem(
                title="STAR Structure Clarity Practice",
                target_weakness="clarity",
                module_route="/star-analyzer",
                description="Rewrite a past interview answer into Situation, Task, Action, and Result.",
            )
        )

    if not exercises:
        exercises.append(
            RecommendedExerciseItem(
                title="Adaptive Daily Communication Challenge",
                target_weakness="general",
                module_route="/challenges",
                description="Maintain momentum with today's adaptive speaking and vocabulary challenge.",
            )
        )

    return strengths, weaknesses, exercises


async def build_and_save_weakness_report(uid: str) -> WeaknessReportResponse:
    """Analyze user sessions, detect weaknesses, optionally enrich with AI, and store report."""
    sessions = list_user_records("practice_sessions", uid, limit=30)
    agg = _aggregate_session_patterns(sessions)

    if agg["sessions_analyzed"] == 0:
        return WeaknessReportResponse(
            ai_configured=False,
            sessions_analyzed=0,
            summary="No practice sessions found yet. Complete at least 1 speaking, grammar, or interview exercise to generate your personalized weakness report.",
        )

    strengths, weaknesses, exercises = _default_recommendations(
        agg["average_scores"], agg["total_filler_words"]
    )
    summary = (
        f"Analyzed {agg['sessions_analyzed']} session(s). "
        f"Average WPM: {agg['average_wpm']}; total fillers: {agg['total_filler_words']}."
    )

    prompt = (
        f"Sessions analyzed: {agg['sessions_analyzed']}\n"
        f"Average scores: {agg['average_scores']}\n"
        f"Average WPM: {agg['average_wpm']}\n"
        f"Total filler words: {agg['total_filler_words']}\n"
        f"Repeated patterns: {[r.model_dump() for r in agg['repeated_mistakes']]}"
    )

    provider, ai_data, err_msg = await generate_structured_json(
        system_prompt=WEAKNESS_SYSTEM_PROMPT,
        user_prompt=prompt,
    )

    if ai_data is not None:
        strengths = [str(s) for s in (ai_data.get("strengths") or strengths)]
        weaknesses = [str(w) for w in (ai_data.get("weaknesses") or weaknesses)]
        summary = str(ai_data.get("summary") or summary)
        raw_ex = ai_data.get("recommended_exercises") or []
        parsed_ex = [
            RecommendedExerciseItem(
                title=str(item.get("title", "Targeted Practice")),
                target_weakness=str(item.get("target_weakness", "communication")),
                module_route=str(item.get("module_route", "/practice")),
                description=str(item.get("description", "")),
            )
            for item in raw_ex
            if isinstance(item, dict)
        ]
        if parsed_ex:
            exercises = parsed_ex

    now_iso = datetime.now(timezone.utc).isoformat()
    report = WeaknessReportResponse(
        ai_configured=ai_data is not None,
        provider=provider,
        sessions_analyzed=agg["sessions_analyzed"],
        average_scores=agg["average_scores"],
        average_wpm=agg["average_wpm"],
        total_filler_words=agg["total_filler_words"],
        repeated_mistakes=agg["repeated_mistakes"],
        strengths=strengths,
        weaknesses=weaknesses,
        recommended_exercises=exercises,
        summary=summary,
        setup_message=err_msg if ai_data is None else None,
        updated_at=now_iso,
    )

    set_user_document("weakness_reports", uid, report.model_dump())
    return report


def get_saved_weakness_report(uid: str) -> WeaknessReportResponse | None:
    """Return previously saved weakness_reports/{uid} if available."""
    doc = get_user_document("weakness_reports", uid)
    if not doc:
        return None
    doc.pop("userId", None)
    doc.pop("updatedAt", None)
    return WeaknessReportResponse(**doc)
