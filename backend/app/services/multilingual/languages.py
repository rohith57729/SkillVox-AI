from app.core.config import settings
from app.models.platform_schemas import (
    LanguageCapability,
    LanguageTutorResponse,
)
from app.services.ai_client import generate_structured_json

SUPPORTED_LANGUAGES: list[LanguageCapability] = [
    LanguageCapability(
        code="en",
        name="English",
        region="international",
        native_name="English",
        azure_phoneme_supported=True,
        azure_locale="en-US",
        notes="Primary professional mode with American (en-US), British (en-GB), and Australian (en-AU) accent coaching.",
    ),
    LanguageCapability(
        code="te",
        name="Telugu",
        region="indian",
        native_name="తెలుగు",
        azure_phoneme_supported=False,
        azure_locale="te-IN",
        notes="Supports AI translation, grammar explanation, roleplay, and bilingual English coaching; phoneme pronunciation requires specialized speech provider.",
    ),
    LanguageCapability(
        code="hi",
        name="Hindi",
        region="indian",
        native_name="हिन्दी",
        azure_phoneme_supported=True,
        azure_locale="hi-IN",
        notes="Supports AI tutoring, translation, speaking practice; phoneme assessment requires Azure Speech configuration.",
    ),
    LanguageCapability(
        code="ta",
        name="Tamil",
        region="indian",
        native_name="தமிழ்",
        azure_phoneme_supported=False,
        azure_locale="ta-IN",
        notes="Supports AI translation, conversation, and bilingual English coaching; phoneme-level scoring unavailable.",
    ),
    LanguageCapability(
        code="kn",
        name="Kannada",
        region="indian",
        native_name="ಕನ್ನಡ",
        azure_phoneme_supported=False,
        azure_locale="kn-IN",
        notes="Supports AI translation, conversation, and bilingual English coaching; phoneme-level scoring unavailable.",
    ),
    LanguageCapability(
        code="ml",
        name="Malayalam",
        region="indian",
        native_name="മലയാളം",
        azure_phoneme_supported=False,
        azure_locale="ml-IN",
        notes="Supports AI translation, conversation, and bilingual English coaching; phoneme-level scoring unavailable.",
    ),
    LanguageCapability(
        code="es",
        name="Spanish",
        region="international",
        native_name="Español",
        azure_phoneme_supported=True,
        azure_locale="es-ES",
        notes="Full AI tutoring, grammar, vocabulary, roleplay; phoneme scoring available when Azure Speech is configured.",
    ),
    LanguageCapability(
        code="fr",
        name="French",
        region="international",
        native_name="Français",
        azure_phoneme_supported=True,
        azure_locale="fr-FR",
        notes="Full AI tutoring, grammar, vocabulary, roleplay; phoneme scoring available when Azure Speech is configured.",
    ),
    LanguageCapability(
        code="de",
        name="German",
        region="international",
        native_name="Deutsch",
        azure_phoneme_supported=True,
        azure_locale="de-DE",
        notes="Full AI tutoring, grammar, vocabulary, roleplay; phoneme scoring available when Azure Speech is configured.",
    ),
    LanguageCapability(
        code="ja",
        name="Japanese",
        region="international",
        native_name="日本語",
        azure_phoneme_supported=True,
        azure_locale="ja-JP",
        notes="Full AI tutoring, polite/keigo guidance, roleplay; phoneme scoring available when Azure Speech is configured.",
    ),
    LanguageCapability(
        code="ko",
        name="Korean",
        region="international",
        native_name="한국어",
        azure_phoneme_supported=True,
        azure_locale="ko-KR",
        notes="Full AI tutoring, honorifics & roleplay; phoneme scoring available when Azure Speech is configured.",
    ),
    LanguageCapability(
        code="ar",
        name="Arabic",
        region="international",
        native_name="العربية",
        azure_phoneme_supported=True,
        azure_locale="ar-SA",
        notes="Full AI tutoring, MSA & professional roleplay; phoneme scoring available when Azure Speech is configured.",
    ),
]

TUTOR_SYSTEM_PROMPT = """You are SkillVox AI's bilingual communication tutor.
Respond naturally in the target_language while providing clear coaching explanations in the user's native_language.
Return strictly valid JSON:
{
  "reply_in_target": "string",
  "explanation_in_native": "string",
  "grammar_notes": ["string"],
  "vocabulary_items": [
    {"word": "string", "meaning": "string", "example": "string"}
  ],
  "pronunciation_tip": "string"
}"""


def get_language_capabilities() -> list[dict]:
    """Return all 12 supported languages with live Azure phoneme readiness."""
    azure_ready = settings.is_azure_speech_configured
    items = []
    for lang in SUPPORTED_LANGUAGES:
        data = lang.model_dump()
        data["phoneme_assessment_ready"] = bool(lang.azure_phoneme_supported and azure_ready)
        items.append(data)
    return items


async def run_bilingual_tutor(
    native_language: str,
    target_language: str,
    mode: str,
    user_message: str,
    history: list[dict[str, str]],
) -> LanguageTutorResponse:
    """Run multilingual tutor for conversation, grammar, translation, interview, or vocabulary."""
    hist_lines = "\n".join(
        f"{m.get('role', 'user')}: {m.get('content', '')}" for m in history[-6:]
    )
    user_prompt = (
        f"Native language (for explanations): {native_language}\n"
        f"Target language (for practice): {target_language}\n"
        f"Training mode: {mode}\n"
        f"Recent context:\n{hist_lines or 'None'}\n\n"
        f"User input:\n{user_message}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=TUTOR_SYSTEM_PROMPT,
        user_prompt=user_prompt,
        temperature=0.35,
    )

    if data is None:
        return LanguageTutorResponse(
            ai_configured=provider is not None,
            provider=provider,
            target_language=target_language,
            native_language=native_language,
            setup_message=err_msg,
        )

    vocab_raw = data.get("vocabulary_items") or []
    vocab_items = [
        {
            "word": str(v.get("word", "")),
            "meaning": str(v.get("meaning", "")),
            "example": str(v.get("example", "")),
        }
        for v in vocab_raw
        if isinstance(v, dict)
    ]

    return LanguageTutorResponse(
        ai_configured=True,
        provider=provider,
        target_language=target_language,
        native_language=native_language,
        reply_in_target=str(data.get("reply_in_target") or ""),
        explanation_in_native=str(data.get("explanation_in_native") or ""),
        grammar_notes=[str(g) for g in (data.get("grammar_notes") or [])],
        vocabulary_items=vocab_items,
        pronunciation_tip=data.get("pronunciation_tip"),
    )
