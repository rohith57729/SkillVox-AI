import re
from collections import Counter

from app.models.platform_schemas import (
    DetectedIssueTimestamp,
    SpeechAnalyticsResponse,
)
from app.services.communication_analysis.speaking_metrics import FILLER_PATTERNS

HEDGING_PHRASES = [
    "i think",
    "i guess",
    "kind of",
    "sort of",
    "maybe",
    "probably",
    "perhaps",
    "a little bit",
    "just wanted to",
    "might be",
]


def analyze_speech_detailed(
    transcript: str,
    duration_seconds: float,
    target_duration_seconds: float | None = None,
) -> SpeechAnalyticsResponse:
    """Compute Yoodli-inspired speech analytics with approximate timestamps per issue."""
    clean = transcript.strip()
    words = re.findall(r"\b[\w']+\b", clean)
    word_count = len(words)
    sentences = [s.strip() for s in re.split(r"[.!?]+", clean) if s.strip()]
    sentence_count = max(1, len(sentences)) if word_count > 0 else 0
    avg_sentence_len = round(word_count / sentence_count, 1) if sentence_count > 0 else 0.0

    safe_duration = max(0.0, duration_seconds)
    wpm = round((word_count / safe_duration) * 60.0, 1) if (safe_duration > 0 and word_count > 0) else 0.0

    def approx_time(word_idx: int) -> float | None:
        if safe_duration <= 0 or word_count <= 0:
            return None
        return round((word_idx / word_count) * safe_duration, 1)

    normalized = clean.lower()
    detected_issues: list[DetectedIssueTimestamp] = []

    # 1. Filler words
    filler_found: list[str] = []
    filler_count = 0
    for phrase in FILLER_PATTERNS:
        matches = list(re.finditer(rf"\b{re.escape(phrase)}\b", normalized))
        if matches:
            filler_count += len(matches)
            filler_found.append(f"{phrase} ({len(matches)})")
            for m in matches[:5]:
                word_pos = len(re.findall(r"\b[\w']+\b", normalized[: m.start()]))
                detected_issues.append(
                    DetectedIssueTimestamp(
                        type="filler_word",
                        phrase=phrase,
                        word_position=word_pos,
                        approx_timestamp_seconds=approx_time(word_pos),
                    )
                )

    # 2. Hedging language
    hedging_found: list[str] = []
    hedging_count = 0
    for hedge in HEDGING_PHRASES:
        matches = list(re.finditer(rf"\b{re.escape(hedge)}\b", normalized))
        if matches:
            hedging_count += len(matches)
            hedging_found.append(f"{hedge} ({len(matches)})")
            for m in matches[:3]:
                word_pos = len(re.findall(r"\b[\w']+\b", normalized[: m.start()]))
                detected_issues.append(
                    DetectedIssueTimestamp(
                        type="hedging",
                        phrase=hedge,
                        word_position=word_pos,
                        approx_timestamp_seconds=approx_time(word_pos),
                    )
                )

    # 3. Repeated words (adjacent duplicates or high non-stopword repeats)
    lower_words = [w.lower() for w in words]
    repeated_words: list[str] = []
    for i in range(1, len(lower_words)):
        if lower_words[i] == lower_words[i - 1] and len(lower_words[i]) > 1:
            repeated_words.append(f"'{lower_words[i]}' repeated consecutively")
            detected_issues.append(
                DetectedIssueTimestamp(
                    type="repetition",
                    phrase=f"{lower_words[i]} {lower_words[i]}",
                    word_position=i,
                    approx_timestamp_seconds=approx_time(i),
                )
            )
    word_freq = Counter(w for w in lower_words if len(w) > 4)
    for w, cnt in word_freq.most_common(3):
        if cnt >= 4:
            repeated_words.append(f"'{w}' used {cnt} times")

    # 4. Pause risk based on WPM
    if safe_duration <= 0 or word_count == 0:
        pause_risk = "unknown"
    elif wpm < 95:
        pause_risk = "high"
    elif wpm < 115:
        pause_risk = "moderate"
    else:
        pause_risk = "low"

    # 5. Deterministic conciseness & clarity estimate
    filler_penalty = min(35.0, filler_count * 4.5)
    hedge_penalty = min(20.0, hedging_count * 4.0)
    sentence_penalty = 10.0 if avg_sentence_len > 28 else 0.0
    conciseness = round(max(20.0, 100.0 - filler_penalty - hedge_penalty - sentence_penalty), 1)
    clarity = round(max(25.0, 95.0 - filler_penalty * 0.8 - (10.0 if pause_risk == "high" else 0.0)), 1)

    structure_notes: list[str] = []
    if sentence_count <= 1 and word_count > 35:
        structure_notes.append("Break long continuous speech into shorter, crisp sentences.")
    else:
        structure_notes.append(f"Average sentence length is {avg_sentence_len} words across {sentence_count} sentence(s).")

    if target_duration_seconds and safe_duration > 0:
        diff = round(safe_duration - target_duration_seconds, 1)
        if abs(diff) <= 15:
            structure_notes.append("Excellent pacing — stayed close to your target speaking duration.")
        elif diff < 0:
            structure_notes.append(f"Ended {abs(diff)}s earlier than target duration; consider expanding with an example.")
        else:
            structure_notes.append(f"Exceeded target duration by {diff}s; trim filler or repetition.")

    detected_issues.sort(key=lambda item: item.word_position)

    return SpeechAnalyticsResponse(
        duration_seconds=round(safe_duration, 2),
        word_count=word_count,
        sentence_count=sentence_count,
        avg_sentence_length=avg_sentence_len,
        words_per_minute=wpm,
        filler_word_count=filler_count,
        filler_words_found=filler_found,
        hedging_count=hedging_count,
        hedging_phrases_found=hedging_found,
        repeated_words=repeated_words,
        estimated_pause_risk=pause_risk,
        conciseness_score=conciseness,
        clarity_estimate=clarity,
        structure_notes=structure_notes,
        detected_issues=detected_issues[:20],
    )
