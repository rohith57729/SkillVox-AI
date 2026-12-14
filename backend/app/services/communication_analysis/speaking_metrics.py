import re
from app.models.schemas import SpeakingMetrics

FILLER_PATTERNS = [
    "you know",
    "kind of",
    "sort of",
    "i mean",
    "basically",
    "actually",
    "literally",
    "um",
    "uh",
    "er",
    "ah",
    "like",
    "so",
    "well",
]


def compute_speaking_metrics(transcript: str, duration_seconds: float) -> SpeakingMetrics:
    """Compute word count, speaking speed (WPM), and filler-word frequency."""
    clean_text = transcript.strip()
    words = re.findall(r"\b[\w']+\b", clean_text)
    word_count = len(words)

    normalized = clean_text.lower()
    filler_hits: list[str] = []
    filler_count = 0

    for phrase in FILLER_PATTERNS:
        pattern = rf"\b{re.escape(phrase)}\b"
        matches = re.findall(pattern, normalized)
        if matches:
            filler_count += len(matches)
            filler_hits.append(f"{phrase} ({len(matches)})")

    safe_duration = max(duration_seconds, 0.0)
    if safe_duration <= 0 or word_count == 0:
        wpm = 0.0
        pacing_label = "insufficient_data"
        pacing_feedback = (
            "Speaking duration was not provided or no speech was detected; "
            "record timed audio to measure speaking pace."
        )
    else:
        wpm = round((word_count / safe_duration) * 60.0, 1)
        if wpm < 105:
            pacing_label = "too_slow"
            pacing_feedback = (
                f"Your pace is {wpm} WPM, which is slightly slow. "
                "Aim for 120-155 WPM for clear, engaging delivery."
            )
        elif wpm <= 165:
            pacing_label = "optimal"
            pacing_feedback = (
                f"Your pace is {wpm} WPM, which falls in the ideal 120-165 WPM conversational range."
            )
        else:
            pacing_label = "too_fast"
            pacing_feedback = (
                f"Your pace is {wpm} WPM, which is fast. "
                "Pause briefly between ideas to improve listener comprehension."
            )

    return SpeakingMetrics(
        duration_seconds=round(safe_duration, 2),
        word_count=word_count,
        words_per_minute=wpm,
        filler_word_count=filler_count,
        filler_words_found=filler_hits,
        pacing_label=pacing_label,
        pacing_feedback=pacing_feedback,
    )
