from io import BytesIO
from fastapi import HTTPException, status
from docx import Document
from pypdf import PdfReader

from app.core.firebase_admin import list_user_records, save_user_record
from app.models.advanced_schemas import (
    ResumeAnswerFeedback,
    ResumeAnswerInput,
    ResumeEvaluateResponse,
    ResumePrepareResponse,
    ResumeProfileExtracted,
    ResumeQuestionItem,
)
from app.services.ai_client import generate_structured_json

MAX_RESUME_BYTES = 5 * 1024 * 1024

PREPARE_SYSTEM_PROMPT = """You are an expert technical recruiter and interview coach.
Analyze the candidate's resume text and target job description. Return strictly valid JSON:
{
  "candidate_profile": {
    "skills": ["string"],
    "qualifications": ["string"],
    "experience_summary": "string",
    "skill_gaps": ["string"]
  },
  "questions": [
    {
      "id": "q1",
      "question": "string",
      "focus_area": "string",
      "expected_points": ["string"]
    }
  ]
}
Generate exactly 5 realistic job-specific interview questions grounded in the resume and job description."""

EVALUATE_SYSTEM_PROMPT = """You are an AI interview evaluator grading a candidate's answers against a job description and resume skills.
Return strictly valid JSON:
{
  "answer_evaluations": [
    {
      "question": "string",
      "relevance_score": number (0-100),
      "clarity_score": number (0-100),
      "completeness_score": number (0-100),
      "communication_score": number (0-100),
      "missing_points": ["string"],
      "feedback": "string"
    }
  ],
  "weak_areas": ["string"],
  "overall_feedback": "string"
}
Evaluate every answer strictly and honestly."""


def extract_resume_text(file_bytes: bytes, filename: str) -> str:
    """Validate and extract plain text from a PDF or DOCX resume."""
    lower_name = (filename or "").lower()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded resume file is empty.",
        )
    if len(file_bytes) > MAX_RESUME_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Resume file must be 5 MB or smaller.",
        )

    try:
        if lower_name.endswith(".pdf"):
            reader = PdfReader(BytesIO(file_bytes))
            pages = [page.extract_text() or "" for page in reader.pages]
            text = "\n".join(pages).strip()
        elif lower_name.endswith(".docx"):
            doc = Document(BytesIO(file_bytes))
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_text:
                        paragraphs.append(row_text)
            text = "\n".join(paragraphs).strip()
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported resume format. Please upload a .pdf or .docx file.",
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse resume file '{filename}': {exc}",
        ) from exc

    if len(text) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract readable text from the resume. Ensure it is not a scanned image-only PDF.",
        )
    return text


async def prepare_resume_interview(
    resume_bytes: bytes,
    filename: str,
    job_description: str,
) -> ResumePrepareResponse:
    """Extract resume text and generate job-specific interview questions."""
    resume_text = extract_resume_text(resume_bytes, filename)
    user_prompt = (
        f"Resume Text:\n{resume_text[:8000]}\n\n"
        f"Target Job Description:\n{job_description[:5000]}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=PREPARE_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return ResumePrepareResponse(
            ai_configured=provider is not None,
            provider=provider,
            resume_filename=filename,
            extracted_characters=len(resume_text),
            setup_message=err_msg,
        )

    raw_profile = data.get("candidate_profile") or {}
    profile = ResumeProfileExtracted(
        skills=[str(s) for s in (raw_profile.get("skills") or [])],
        qualifications=[str(q) for q in (raw_profile.get("qualifications") or [])],
        experience_summary=str(raw_profile.get("experience_summary") or ""),
        skill_gaps=[str(g) for g in (raw_profile.get("skill_gaps") or [])],
    )

    questions = [
        ResumeQuestionItem(
            id=str(q.get("id") or f"q{idx + 1}"),
            question=str(q.get("question") or ""),
            focus_area=str(q.get("focus_area") or "Role Fit"),
            expected_points=[str(p) for p in (q.get("expected_points") or [])],
        )
        for idx, q in enumerate(data.get("questions") or [])
        if isinstance(q, dict) and q.get("question")
    ]

    return ResumePrepareResponse(
        ai_configured=True,
        provider=provider,
        resume_filename=filename,
        extracted_characters=len(resume_text),
        candidate_profile=profile,
        questions=questions,
    )


def _clamp(val: object) -> float:
    try:
        return round(max(0.0, min(100.0, float(val))), 2)
    except (TypeError, ValueError):
        return 0.0


async def evaluate_resume_interview(
    uid: str,
    job_description: str,
    resume_skills: list[str],
    answers: list[ResumeAnswerInput],
    save_session: bool = True,
) -> ResumeEvaluateResponse:
    """Evaluate all answers from a resume + JD interview and persist report to Firestore."""
    answers_block = "\n\n".join(
        f"Question {i + 1}: {a.question}\n"
        f"Expected points: {', '.join(a.expected_points) or 'Not specified'}\n"
        f"Candidate answer ({a.duration_seconds}s): {a.answer_transcript}"
        for i, a in enumerate(answers)
    )
    user_prompt = (
        f"Job Description:\n{job_description[:4000]}\n"
        f"Candidate Skills: {', '.join(resume_skills) or 'Not specified'}\n\n"
        f"Answers:\n{answers_block}"
    )

    provider, data, err_msg = await generate_structured_json(
        system_prompt=EVALUATE_SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )

    if data is None:
        return ResumeEvaluateResponse(
            ai_configured=provider is not None,
            provider=provider,
            setup_message=err_msg,
        )

    evaluations = [
        ResumeAnswerFeedback(
            question=str(item.get("question") or ""),
            relevance_score=_clamp(item.get("relevance_score")),
            clarity_score=_clamp(item.get("clarity_score")),
            completeness_score=_clamp(item.get("completeness_score")),
            communication_score=_clamp(item.get("communication_score")),
            missing_points=[str(m) for m in (item.get("missing_points") or [])],
            feedback=str(item.get("feedback") or ""),
        )
        for item in (data.get("answer_evaluations") or [])
        if isinstance(item, dict)
    ]

    overall = 0.0
    if evaluations:
        per_answer_avg = [
            (e.relevance_score + e.clarity_score + e.completeness_score + e.communication_score) / 4.0
            for e in evaluations
        ]
        overall = round(sum(per_answer_avg) / len(per_answer_avg), 2)

    weak_areas = [str(w) for w in (data.get("weak_areas") or [])]
    overall_feedback = str(data.get("overall_feedback") or "")

    interview_id: str | None = None
    if save_session:
        interview_id = save_user_record(
            "resume_interviews",
            uid,
            {
                "jobDescriptionSnippet": job_description[:300],
                "resumeSkills": resume_skills,
                "overallScore": overall,
                "answerEvaluations": [e.model_dump() for e in evaluations],
                "weakAreas": weak_areas,
                "overallFeedback": overall_feedback,
            },
            id_field="interviewId",
        )

    return ResumeEvaluateResponse(
        ai_configured=True,
        provider=provider,
        overall_score=overall,
        answer_evaluations=evaluations,
        weak_areas=weak_areas,
        overall_feedback=overall_feedback,
        interview_id=interview_id,
    )


def list_resume_interviews(uid: str) -> list[dict]:
    """Return past resume-based interview reports for uid."""
    return list_user_records("resume_interviews", uid, limit=20)
