from collections import Counter
from typing import Any, Literal

from app.core.firebase_admin import (
    get_firestore_client,
    get_user_document,
    list_user_records,
    save_user_record,
    set_user_document,
)
from app.models.lab_schemas import DigitalTwinResponse, HeatmapDimension
from app.services.ai_client import generate_structured_json

TWIN_COACH_PROMPT = """You are building a Personal Communication Digital Twin summary strictly for educational coaching (never voice/identity cloning).
Return strictly valid JSON:
{
  "vocabulary_level": "developing | intermediate | strong",
  "personalized_coach_directive": "string (2 sentences guiding future AI sessions)",
  "recommended_activities": [
    {"title": "string", "route": "/lab/debate | /lab/impromptu | /lab/listening | /lab/viva | /lab/salary-negotiation | /lab/workplace-meeting | /practice | /grammar", "reason": "string"}
  ]
}"""


def _status_for_score(score: float, has_data: bool) -> Literal["strong", "developing", "needs_attention", "no_data"]:
    if not has_data:
        return "no_data"
    if score >= 78:
        return "strong"
    if score >= 60:
        return "developing"
    return "needs_attention"


def _avg(values: list[float]) -> float:
    return round(sum(values) / len(values), 1) if values else 0.0


def _trend_delta(values: list[float]) -> float:
    """Compare newest value against oldest value (values ordered newest-first)."""
    if len(values) < 2:
        return 0.0
    return round(values[0] - values[-1], 1)


async def rebuild_digital_twin_and_heatmap(uid: str, use_ai: bool = True) -> DigitalTwinResponse:
    """Aggregate practice_sessions & lab_reports into Digital Twin + 8-dimension Heatmap."""
    practice = list_user_records("practice_sessions", uid, limit=30)
    labs = list_user_records("lab_reports", uid, limit=30)
    total_sessions = len(practice) + len(labs)

    dim_lists: dict[str, list[float]] = {
        "pronunciation": [],
        "grammar": [],
        "vocabulary": [],
        "fluency": [],
        "listening": [],
        "speaking_speed_score": [],
        "filler_control_score": [],
        "answer_structure": [],
    }
    wpm_vals: list[float] = []
    filler_vals: list[int] = []
    mistake_counter: Counter[str] = Counter()
    history_points: list[dict[str, Any]] = []

    for s in practice:
        scores = s.get("scores") or {}
        metrics = s.get("speakingMetrics") or {}
        if isinstance(scores.get("grammar"), (int, float)):
            dim_lists["grammar"].append(float(scores["grammar"]))
        if isinstance(scores.get("vocabulary"), (int, float)):
            dim_lists["vocabulary"].append(float(scores["vocabulary"]))
        if isinstance(scores.get("fluency"), (int, float)):
            dim_lists["fluency"].append(float(scores["fluency"]))
        if isinstance(scores.get("relevance"), (int, float)):
            dim_lists["answer_structure"].append(float(scores["relevance"]))
        if isinstance(scores.get("accuracy") or scores.get("pronunciation"), (int, float)):
            dim_lists["pronunciation"].append(float(scores.get("accuracy") or scores.get("pronunciation")))

        wpm = metrics.get("words_per_minute")
        if isinstance(wpm, (int, float)) and wpm > 0:
            wpm_vals.append(float(wpm))
            speed_score = 92.0 if 115 <= wpm <= 160 else max(45.0, 90.0 - abs(wpm - 135) * 0.6)
            dim_lists["speaking_speed_score"].append(round(speed_score, 1))

        fillers = metrics.get("filler_word_count")
        if isinstance(fillers, (int, float)):
            filler_vals.append(int(fillers))
            dim_lists["filler_control_score"].append(max(20.0, 100.0 - float(fillers) * 10.0))
            for f_item in metrics.get("filler_words_found") or []:
                mistake_counter[f"Filler: {str(f_item).split('(')[0].strip()}"] += 1

        fb = s.get("feedback") or {}
        for err in (fb.get("grammarErrors") or fb.get("errors") or []):
            if isinstance(err, dict) and err.get("explanation"):
                mistake_counter[str(err["explanation"])[:70]] += 1

        history_points.append(
            {
                "label": str(s.get("question") or s.get("type") or "Session")[:22],
                "overall": round(float(scores.get("overall") or scores.get("grammar") or 0), 1),
                "grammar": round(float(scores.get("grammar") or 0), 1),
                "fluency": round(float(scores.get("fluency") or 0), 1),
            }
        )

    for lr in labs:
        scores = lr.get("scores") or {}
        mod = lr.get("module")
        if mod == "listening" and isinstance(lr.get("overallScore"), (int, float)):
            dim_lists["listening"].append(float(lr["overallScore"]))
        if isinstance(scores.get("grammar"), (int, float)):
            dim_lists["grammar"].append(float(scores["grammar"]))
        if isinstance(scores.get("vocabulary"), (int, float)):
            dim_lists["vocabulary"].append(float(scores["vocabulary"]))
        if isinstance(scores.get("clarity"), (int, float)):
            dim_lists["fluency"].append(float(scores["clarity"]))
        if isinstance(scores.get("structure") or scores.get("completeness"), (int, float)):
            dim_lists["answer_structure"].append(
                float(scores.get("structure") or scores.get("completeness"))
            )

    heatmap_specs = [
        ("Pronunciation", "pronunciation", "Word & sound articulation accuracy"),
        ("Grammar", "grammar", "Sentence correctness & tense usage"),
        ("Vocabulary", "vocabulary", "Word variety & professional phrasing"),
        ("Fluency", "fluency", "Smooth delivery & clarity"),
        ("Listening", "listening", "Active comprehension accuracy"),
        ("Speaking Speed", "speaking_speed_score", "Ideal conversational pace (115-160 WPM)"),
        ("Filler Words", "filler_control_score", "Freedom from 'um', 'uh', 'like'"),
        ("Answer Structure", "answer_structure", "Logical framing & relevance"),
    ]

    heatmap: list[HeatmapDimension] = []
    strengths: list[str] = []
    weaknesses: list[str] = []

    for label, key, detail in heatmap_specs:
        vals = dim_lists[key]
        has_data = len(vals) > 0
        avg_val = _avg(vals)
        status = _status_for_score(avg_val, has_data)
        heatmap.append(
            HeatmapDimension(
                dimension=label,
                score=avg_val,
                status=status,
                trend_delta=_trend_delta(vals),
                detail=detail,
            )
        )
        if status == "strong":
            strengths.append(f"{label} ({avg_val}%)")
        elif status == "needs_attention":
            weaknesses.append(f"{label} ({avg_val}%)")

    avg_wpm = _avg(wpm_vals)
    avg_fillers = round(sum(filler_vals) / len(filler_vals), 1) if filler_vals else 0.0
    repeated = [f"{k} ({v}x)" for k, v in mistake_counter.most_common(5)]

    vocab_avg = _avg(dim_lists["vocabulary"])
    vocab_level = "strong" if vocab_avg >= 78 else ("intermediate" if vocab_avg >= 60 else "developing")
    directive = (
        "Focus next sessions on reducing filler words and structuring answers clearly."
        if total_sessions > 0
        else "Complete a speaking or lab activity so your Digital Twin can personalize coaching."
    )
    recs = [
        {
            "title": "60-Second Impromptu Challenge",
            "route": "/lab/impromptu",
            "reason": "Builds quick organization, pacing, and filler-word control.",
        },
        {
            "title": "Active Listening Trainer",
            "route": "/lab/listening",
            "reason": "Improves comprehension and concise verbal recall.",
        },
    ]

    ai_ok = False
    provider: str | None = None
    setup_msg: str | None = None

    if use_ai and total_sessions > 0:
        provider, ai_data, err = await generate_structured_json(
            system_prompt=TWIN_COACH_PROMPT,
            user_prompt=(
                f"Sessions: {total_sessions}, Avg WPM: {avg_wpm}, Avg Fillers: {avg_fillers}\n"
                f"Strengths: {strengths}, Weaknesses: {weaknesses}, Repeated: {repeated}"
            ),
        )
        if ai_data is not None:
            ai_ok = True
            vocab_level = str(ai_data.get("vocabulary_level") or vocab_level)
            directive = str(ai_data.get("personalized_coach_directive") or directive)
            raw_recs = ai_data.get("recommended_activities") or []
            parsed = [
                {
                    "title": str(r.get("title", "Practice")),
                    "route": str(r.get("route", "/practice")),
                    "reason": str(r.get("reason", "")),
                }
                for r in raw_recs
                if isinstance(r, dict)
            ]
            if parsed:
                recs = parsed
        else:
            setup_msg = err

    twin = DigitalTwinResponse(
        ai_configured=ai_ok,
        provider=provider,
        sessions_analyzed=total_sessions,
        vocabulary_level=vocab_level,
        average_wpm=avg_wpm,
        filler_word_average=avg_fillers,
        repeated_mistakes=repeated,
        strengths=strengths,
        weaknesses=weaknesses,
        recommended_activities=recs,
        personalized_coach_directive=directive,
        heatmap=heatmap,
        session_history_points=list(reversed(history_points[:10])),
        setup_message=setup_msg,
    )

    set_user_document("digital_twins", uid, twin.model_dump())
    return twin


def get_saved_digital_twin(uid: str) -> DigitalTwinResponse | None:
    doc = get_user_document("digital_twins", uid)
    if not doc:
        return None
    doc.pop("userId", None)
    doc.pop("updatedAt", None)
    return DigitalTwinResponse(**doc)


def save_lab_report(uid: str, module: str, payload: dict[str, Any]) -> str:
    return save_user_record(
        "lab_reports",
        uid,
        {"module": module, **payload},
        id_field="reportId",
    )


def list_lab_reports(uid: str, module: str | None = None) -> list[dict[str, Any]]:
    items = list_user_records("lab_reports", uid, limit=40)
    if module and module != "all":
        items = [i for i in items if i.get("module") == module]
    return items


def delete_lab_report(uid: str, report_id: str) -> bool:
    db = get_firestore_client()
    ref = db.collection("lab_reports").document(report_id)
    snap = ref.get()
    if not snap.exists or (snap.to_dict() or {}).get("userId") != uid:
        return False
    ref.delete()
    return True
