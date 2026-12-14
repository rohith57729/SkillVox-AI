from app.services.communication_analysis.speaking_metrics import compute_speaking_metrics
from app.services.pronunciation_analysis.assessor import compute_word_match_ratio


def test_compute_speaking_metrics_optimal_pace_and_fillers() -> None:
    transcript = "Um I basically worked on a backend API project and like improved response time."
    metrics = compute_speaking_metrics(transcript=transcript, duration_seconds=6.0)

    assert metrics.word_count == 14
    assert metrics.words_per_minute == 140.0
    assert metrics.pacing_label == "optimal"
    assert metrics.filler_word_count == 3
    assert "um (1)" in metrics.filler_words_found
    assert "basically (1)" in metrics.filler_words_found
    assert "like (1)" in metrics.filler_words_found


def test_compute_speaking_metrics_zero_duration_is_insufficient() -> None:
    metrics = compute_speaking_metrics(transcript="Hello world", duration_seconds=0.0)
    assert metrics.words_per_minute == 0.0
    assert metrics.pacing_label == "insufficient_data"


def test_word_match_ratio_exact_and_partial() -> None:
    assert compute_word_match_ratio("Clear communication matters.", "Clear communication matters") == 100.0
    partial = compute_word_match_ratio("The quick brown fox", "The quick fox")
    assert 60.0 < partial < 95.0
