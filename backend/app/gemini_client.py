import logging
import time

from google import genai
from google.genai import types
from google.genai.errors import APIError
from pydantic import ValidationError

from app.config import settings
from app.schemas import EvaluationLLMOut, EvaluationTextLLMOut, MaterialDigestLLMOut

logger = logging.getLogger(__name__)

MAX_HISTORY_MESSAGES = 20
REQUEST_TIMEOUT_MS = 30_000
EVAL_TIMEOUT_MS = 30_000
OPENING_TIMEOUT_MS = 10_000  # Gemini API enforces a 10s minimum server-side deadline.


class GeminiClientError(Exception):
    """Clean, HTTP-mappable error raised when Gemini fails."""

    def __init__(self, status_code: int, code: str, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.code = code
        self.detail = detail


def _get_client(timeout_ms: int = REQUEST_TIMEOUT_MS) -> genai.Client:
    if not settings.GEMINI_API_KEY.strip():
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_API_KEY is not configured on the server",
        )
    return genai.Client(
        api_key=settings.GEMINI_API_KEY.strip(),
        http_options=types.HttpOptions(timeout=timeout_ms),
    )


def _is_rate_limit_error(exc: APIError) -> bool:
    return exc.code == 429 or "RESOURCE_EXHAUSTED" in str(exc)


def _is_transient_error(exc: APIError) -> bool:
    return exc.code in (429, 500, 502, 503, 504) or _is_rate_limit_error(exc)


def _build_contents(
    history: list[tuple[str, str]],
    user_message: str,
) -> list[types.Content]:
    """Convert bounded DB message history + new user message into Gemini Content objects."""
    contents: list[types.Content] = []
    for role, text in history[-MAX_HISTORY_MESSAGES:]:
        gemini_role = "model" if role == "student" else "user"
        wrapped = f"<user_explanation>{text}</user_explanation>" if gemini_role == "user" else text
        contents.append(
            types.Content(
                role=gemini_role,
                parts=[types.Part.from_text(text=wrapped)],
            )
        )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=f"<user_explanation>{user_message}</user_explanation>")],
        )
    )
    return contents


def _generate_with_retry(
    *,
    model_name: str,
    contents: list[types.Content] | str,
    config: types.GenerateContentConfig,
    op_name: str,
    timeout_ms: int = REQUEST_TIMEOUT_MS,
    retry_delay_s: float | None = None,
) -> str:
    """Call Gemini generate_content with one retry on 429/transient errors."""
    client = _get_client(timeout_ms=timeout_ms)
    last_exc: Exception | None = None

    for attempt in range(2):
        start = time.monotonic()
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            latency_ms = int((time.monotonic() - start) * 1000)
            usage = getattr(response, "usage_metadata", None)
            logger.info(
                "Gemini %s model=%s latency_ms=%d prompt_tokens=%s output_tokens=%s",
                op_name,
                model_name,
                latency_ms,
                getattr(usage, "prompt_token_count", None),
                getattr(usage, "candidates_token_count", None),
            )
            text = (response.text or "").strip()
            if not text:
                raise GeminiClientError(
                    status_code=502,
                    code="ai_bad_output",
                    detail="Gemini returned an empty response",
                )
            return text
        except GeminiClientError:
            raise
        except APIError as exc:
            last_exc = exc
            logger.warning("Gemini %s APIError attempt %d: code=%s", op_name, attempt + 1, exc.code)
            if attempt == 0 and _is_transient_error(exc):
                # Wait 2.5s after 429 or 504 (Deadline Exceeded) before retrying.
                default_delay = 2.5 if (_is_rate_limit_error(exc) or exc.code == 504) else 1.5
                delay = retry_delay_s if retry_delay_s is not None else default_delay
                time.sleep(delay)
                continue
            if _is_rate_limit_error(exc):
                raise GeminiClientError(
                    status_code=429,
                    code="ai_rate_limited",
                    detail="AI rate limit reached. Please wait a moment and try again.",
                ) from exc
            raise GeminiClientError(
                status_code=503,
                code="ai_unavailable",
                detail="AI service is temporarily unavailable. Please try again.",
            ) from exc
        except Exception as exc:
            last_exc = exc
            logger.warning(
                "Gemini %s transient error attempt %d: %s", op_name, attempt + 1, type(exc).__name__
            )
            if attempt == 0:
                time.sleep(retry_delay_s if retry_delay_s is not None else 1.5)
                continue
            raise GeminiClientError(
                status_code=503,
                code="ai_unavailable",
                detail="AI service is temporarily unavailable. Please try again.",
            ) from exc

    raise GeminiClientError(
        status_code=503,
        code="ai_unavailable",
        detail="AI service failed after retry",
    ) from last_exc


def generate_opening_message(system_prompt: str, opening_instruction: str) -> str:
    """Generate an in-character opening line with a short 8s timeout and at most one retry."""
    model_name = settings.GEMINI_MODEL.strip()
    if not model_name:
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_MODEL is not configured on the server",
        )

    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.8,
    )
    return _generate_with_retry(
        model_name=model_name,
        contents=opening_instruction,
        config=config,
        op_name="opening_message",
        timeout_ms=OPENING_TIMEOUT_MS,
        retry_delay_s=0.5,
    )


def chat_reply(
    system_prompt: str,
    history: list[tuple[str, str]],
    user_message: str,
) -> str:
    """Send a chat turn to Gemini with one retry on 429/transient errors."""
    model_name = settings.GEMINI_MODEL.strip()
    if not model_name:
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_MODEL is not configured on the server",
        )

    contents = _build_contents(history, user_message)
    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.7,
    )
    return _generate_with_retry(
        model_name=model_name,
        contents=contents,
        config=config,
        op_name="chat_reply",
    )


def _evaluate_with_model(
    model_name: str,
    system_instruction: str,
    evaluation_input: str,
) -> EvaluationLLMOut:
    """Run structured JSON evaluation with a specific Gemini model and validate via Pydantic."""
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=EvaluationLLMOut,
        temperature=0.3,
    )

    last_exc: Exception | None = None
    for parse_attempt in range(2):
        raw_json = _generate_with_retry(
            model_name=model_name,
            contents=evaluation_input,
            config=config,
            op_name="evaluate",
            timeout_ms=EVAL_TIMEOUT_MS,
        )
        try:
            return EvaluationLLMOut.model_validate_json(raw_json)
        except ValidationError as exc:
            last_exc = exc
            logger.warning("Gemini evaluate JSON validation failed on attempt %d", parse_attempt + 1)

    raise GeminiClientError(
        status_code=502,
        code="ai_bad_output",
        detail="AI returned invalid evaluation format. Please try again.",
    ) from last_exc


def evaluate(system_instruction: str, evaluation_input: str) -> tuple[EvaluationLLMOut, bool]:
    """
    Run structured JSON evaluation with GEMINI_MODEL_EVAL (2 attempts with 30s timeout).
    If both fail with a transient/504/429 error, fall back to GEMINI_MODEL (faster model).
    Returns (EvaluationLLMOut, evaluated_with_fallback).
    """
    primary_model = settings.eval_model
    if not primary_model:
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_MODEL_EVAL / GEMINI_MODEL is not configured on the server",
        )

    try:
        return _evaluate_with_model(primary_model, system_instruction, evaluation_input), False
    except GeminiClientError as primary_exc:
        fallback_model = settings.GEMINI_MODEL.strip()
        if (
            primary_exc.code in ("ai_unavailable", "ai_rate_limited")
            and fallback_model
            and fallback_model != primary_model
        ):
            logger.warning(
                "Primary eval model %s failed (%s); falling back to %s",
                primary_model,
                primary_exc.code,
                fallback_model,
            )
            return _evaluate_with_model(fallback_model, system_instruction, evaluation_input), True
        raise


def _translate_with_model(
    model_name: str,
    system_instruction: str,
    translation_input: str,
) -> EvaluationTextLLMOut:
    """Translate evaluation prose with a specific Gemini model and validate via Pydantic."""
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=EvaluationTextLLMOut,
        temperature=0.1,
    )

    last_exc: Exception | None = None
    for parse_attempt in range(2):
        raw_json = _generate_with_retry(
            model_name=model_name,
            contents=translation_input,
            config=config,
            op_name="translate_evaluation",
            timeout_ms=EVAL_TIMEOUT_MS,
        )
        try:
            return EvaluationTextLLMOut.model_validate_json(raw_json)
        except ValidationError as exc:
            last_exc = exc
            logger.warning("Gemini translate JSON validation failed on attempt %d", parse_attempt + 1)

    raise GeminiClientError(
        status_code=502,
        code="ai_bad_output",
        detail="AI returned invalid translation format. Please try again.",
    ) from last_exc


def translate_evaluation(
    system_instruction: str,
    translation_input: str,
) -> tuple[EvaluationTextLLMOut, bool]:
    """Translate evaluation prose with the same model/fallback policy as evaluate()."""
    primary_model = settings.eval_model
    if not primary_model:
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_MODEL_EVAL / GEMINI_MODEL is not configured on the server",
        )

    try:
        return _translate_with_model(primary_model, system_instruction, translation_input), False
    except GeminiClientError as primary_exc:
        fallback_model = settings.GEMINI_MODEL.strip()
        if (
            primary_exc.code in ("ai_unavailable", "ai_rate_limited")
            and fallback_model
            and fallback_model != primary_model
        ):
            logger.warning(
                "Primary eval model %s failed (%s); falling back to %s for translation",
                primary_model,
                primary_exc.code,
                fallback_model,
            )
            return _translate_with_model(fallback_model, system_instruction, translation_input), True
        raise


def extract_from_bytes(
    *,
    data: bytes,
    mime_type: str,
    instruction: str,
    timeout_ms: int = 60_000,
) -> str:
    """Extract text/transcript from PDF, image, or audio bytes via Gemini."""
    model_name = settings.GEMINI_MODEL.strip()
    if not model_name:
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_MODEL is not configured on the server",
        )

    contents = [
        types.Content(
            role="user",
            parts=[
                types.Part.from_bytes(data=data, mime_type=mime_type),
                types.Part.from_text(text=instruction),
            ],
        )
    ]
    config = types.GenerateContentConfig(temperature=0.1)
    return _generate_with_retry(
        model_name=model_name,
        contents=contents,
        config=config,
        op_name="extract_from_bytes",
        timeout_ms=timeout_ms,
    )


def build_materials_digest(system_instruction: str, input_text: str) -> MaterialDigestLLMOut:
    """Run one structured-JSON Gemini call to filter/condense materials for the topic."""
    model_name = settings.GEMINI_MODEL.strip()
    if not model_name:
        raise GeminiClientError(
            status_code=503,
            code="ai_unavailable",
            detail="GEMINI_MODEL is not configured on the server",
        )

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=MaterialDigestLLMOut,
        temperature=0.1,
    )

    last_exc: Exception | None = None
    for parse_attempt in range(2):
        raw_json = _generate_with_retry(
            model_name=model_name,
            contents=input_text,
            config=config,
            op_name="materials_digest",
            timeout_ms=25_000,
        )
        try:
            return MaterialDigestLLMOut.model_validate_json(raw_json)
        except ValidationError as exc:
            last_exc = exc
            logger.warning("Gemini materials_digest JSON validation failed attempt %d", parse_attempt + 1)

    raise GeminiClientError(
        status_code=502,
        code="ai_bad_output",
        detail="AI returned invalid digest format",
    ) from last_exc
