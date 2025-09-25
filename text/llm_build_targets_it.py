import os
import json
import argparse
from pathlib import Path
from typing import Optional, Tuple
from time import sleep
import asyncio
import logging
import time
from openai import APITimeoutError, RateLimitError, APIError , BadRequestError, APIConnectionError

from dotenv import load_dotenv
from prompts.prompts_vars import SYSTEM_INSTRUCTIONS_IT

# Local imports (adjust if you package-ify `text/`)
from input_structure import MultiplePatientNotesCollections, PatientNotesCollection
from data_structure import CancerClinicalAndPathologicalStage

# Retry configuration (env overridable)
MAX_RETRIES = int(os.getenv("AOAI_MAX_RETRIES", "4"))
RETRY_BACKOFF_BASE = float(os.getenv("AOAI_RETRY_BACKOFF_BASE", "2"))

# add logging 
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# NEW: Azure OpenAI async client
try:
    from openai import AsyncAzureOpenAI
except ImportError:
    AsyncAzureOpenAI = None  # Will raise later if missing

def schema() -> dict:
    return CancerClinicalAndPathologicalStage.model_json_schema()

def minimal_stage_schema():
    raw = CancerClinicalAndPathologicalStage.model_json_schema()
    # Optional pruning:
    for k in list(raw.keys()):
        if k not in ("type", "description", "properties", "required", "$defs"):
            raw.pop(k, None)
    return raw

# REMOVE build_kernel; REPLACE with build_azure_client
def build_azure_client(http_timeout: int = 120) -> AsyncAzureOpenAI:  # modified signature
    if AsyncAzureOpenAI is None:
        raise RuntimeError("openai package not installed (pip install openai>=1.0.0).")
    api_key = os.getenv("AZURE_OPENAI_API_KEY")
    endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
    api_version = os.getenv("AZURE_OPENAI_API_VERSION", "2024-02-15-preview")
    if not api_key or not endpoint:
        raise RuntimeError("Environment variables AZURE_OPENAI_API_KEY and AZURE_OPENAI_ENDPOINT must be set.")
    return AsyncAzureOpenAI(
        api_key=api_key,
        azure_endpoint=endpoint,
        api_version=api_version,
        timeout=http_timeout,  # was hardcoded 60
    )


def build_user_message(notes_prompt: str, schema: dict, candidate: CancerClinicalAndPathologicalStage ) -> str:
    if candidate is None:
        return (
            "JSON_SCHEMA:\n"
            + json.dumps(schema, indent=2)
            + "\n\nINITIAL PATIENT_NOTE:\n"
            + notes_prompt
            + "\n\nProduce JSON ONLY (no markdown, no preface)."
        )
    else:
        return (
            "JSON_SCHEMA:\n"
            + json.dumps(schema, indent=2)
            + "\n\nNEW PATIENT_NOTE:\n"
            + notes_prompt
            + "\n\nCURRENT_CANDIDATE_STAGE Before notes updates:\n"
            + candidate.model_dump_json(indent=2)
            + "\n\nProduce UPDATED JSON ONLY (no markdown, no preface)."
        )

# REPLACED call_model_for_stage (semantic kernel) WITH Azure OpenAI direct call
async def call_model_for_stage(
    client: AsyncAzureOpenAI,
    system_instructions: str,
    user_message: str,
    schema: dict,
    deployment: str,
    timeout: int = 120,
    retries: int = MAX_RETRIES,
) -> str:
    messages = [
        {"role": "system", "content": system_instructions},
        {"role": "user", "content": user_message},
    ]

    async def _invoke(use_schema: bool):
        kwargs = dict(
            model=deployment,
            messages=messages,
            # reasoning_effort= "minimal",
            reasoning_effort= "minimal",
            max_completion_tokens=10000,
        )
        if use_schema:
            kwargs["response_format"] = {
                "type": "json_schema",
                "json_schema": {"name": "cancer_tnm_stage", "schema": schema},
            }
        return await client.chat.completions.create(**kwargs)

    last_err = None
    for attempt in range(1, retries + 1):
        use_schema = True
        schema_attempted = True
        start = time.time()
        try:
            try:
                resp = await asyncio.wait_for(_invoke(use_schema), timeout=timeout)
            except Exception as e:
                # Fallback without schema once per attempt if schema failed
                schema_attempted = False
                resp = await asyncio.wait_for(_invoke(False), timeout=timeout)
            if not resp or not resp.choices:
                raise RuntimeError("Empty response from Azure OpenAI.")
            content = resp.choices[0].message.content or ""
            elapsed = time.time() - start
            logger.info(f"Model call succeeded attempt={attempt} elapsed={elapsed:.2f}s schema_used={schema_attempted}")
            return content, resp
        except (APITimeoutError, asyncio.TimeoutError, RateLimitError) as e:
            last_err = e
            logger.warning(f"Retryable error (attempt {attempt}/{retries}): {type(e).__name__}: {e}")
        except APIError as e:
            last_err = e
            # Retry only if status suggests transient (5xx)
            status = getattr(e, "status_code", None)
            if status and 500 <= status < 600:
                logger.warning(f"Transient APIError (attempt {attempt}/{retries}): {e}")
            else:
                raise
        except Exception as e:
            # Non-retryable
            raise
        # Backoff if more attempts
        if attempt < retries:
            backoff = RETRY_BACKOFF_BASE ** (attempt - 1)
            await asyncio.sleep(backoff)
    raise RuntimeError(f"All retries exhausted. Last error: {last_err}")

def try_parse_stage(raw_json: str) -> Tuple[Optional[CancerClinicalAndPathologicalStage], Optional[str]]:
    raw = raw_json.strip()
    # Handle accidental fenced code blocks
    if raw.startswith("```"):
        # Remove all backticks and possible language tag
        raw = raw.strip("`")
        if raw.startswith("json"):
            raw = raw[4:].lstrip()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as e:
        return None, f"JSON decode error: {e}"

    try:
        # Pydantic v2
        if hasattr(CancerClinicalAndPathologicalStage, "model_validate"):
            stage = CancerClinicalAndPathologicalStage.model_validate(data)
        else:  # Pydantic v1 fallback
            stage = CancerClinicalAndPathologicalStage(**data)
        return stage, None
    except Exception as e:
        return None, f"Pydantic validation error: {e}"


async def extract_stage_from_notes(
    notes_collection: PatientNotesCollection,
    client: AsyncAzureOpenAI,
    deployment: str,
    max_words: int,
    system_instructions: str = SYSTEM_INSTRUCTIONS_IT,
    timeout: int = 600,
) -> CancerClinicalAndPathologicalStage:
    candidate=None
    failed_note = False
    evidences = {}
    for step in range(len(notes_collection.notes)):
        sleep(60)
        notes_prompt = notes_collection.notes[step].to_input_prompt()
        evicences_note = notes_collection.notes[step].to_evidence_dict()
        schema = minimal_stage_schema()
        user_msg = build_user_message(notes_prompt, schema, candidate)
        num_words = len(user_msg.split())
        logger.info(f"Processing patient ID: {notes_collection.patient_id} . User message length: {num_words} words dated {notes_collection.notes[step].note_date}")
        logger.info(f"User message length: {num_words} words, system instructions length: {len(system_instructions)} characters")
        try:
            raw, resp = await call_model_for_stage(client, system_instructions, user_msg, schema, deployment, timeout=timeout)
        except BadRequestError as e:
            logger.error("BadRequest error JSON:", e.response.json())
            return None, evidences
        except APIConnectionError as e:
            sleep(60)
            return None, evidences
        # Safer token logging
        usage = getattr(resp, "usage", None)
        if usage:
            details = getattr(usage, "completion_tokens_details", None)
            reasoning_tokens = getattr(details, "reasoning_tokens", None) if details else None
            logger.info(
                f"Tokens prompt={getattr(usage,'prompt_tokens',None)} completion={getattr(usage,'completion_tokens',None)} "
                f"reasoning={reasoning_tokens} total={getattr(usage,'total_tokens',None)}"
            )
        logger.info(f"Finish reason: {resp.choices[0].finish_reason}")
        stage, err = try_parse_stage(raw)
        if stage:
            evidences.update(evicences_note)
            candidate = stage
        logger.warning(f"Initial parse failed: {err}. Attempting repair.")
        logger.info(f"Used completion tokens: {resp.usage.completion_tokens}, Reasoning tokens: {resp.usage.completion_tokens_details.reasoning_tokens} prompt tokens: {resp.usage.prompt_tokens}, total tokens: {resp.usage.total_tokens}")
        logger.info(f"Finish reason: {resp.choices[0].finish_reason}")
        repair_prompt = f"""The previous output was invalid JSON or failed validation.
Error: {err}
Return ONLY corrected JSON now. Original instructions still apply.
ORIGINAL OUTPUT:
{raw}
"""
        logger.info(f"Used completion tokens: {resp.usage.completion_tokens}, prompt tokens: {resp.usage.prompt_tokens}, total tokens: {resp.usage.total_tokens}")
        try:
            raw2, resp = await call_model_for_stage(client, system_instructions, repair_prompt, schema, deployment, timeout=timeout)
        except BadRequestError as e:
            logger.error("BadRequest error JSON:", e.response.json())
            return None, evidences
        except APIConnectionError as e:
            sleep(60)
            return None, evidences
        stage2, err2 = try_parse_stage(raw2)
        if stage2:
            evidences.update(evicences_note)
            candidate = stage2
        else:
            if failed_note:
                logger.error(f"Model failed twice on note dated {notes_collection.notes[step].note_date}. Last error: {err2}\nLast raw output:\n{raw2}")
                return None, evidences
            failed_note = True
    return candidate, evidences


def load_env(dotenv_path: Optional[str], required: Optional[list[str]] = None) -> None:
    """
    Load environment variables from a .env file (if provided) and ensure required vars exist.
    Does not overwrite already-set environment variables.
    """
    if dotenv_path:
        if not os.path.isfile(dotenv_path):
            raise FileNotFoundError(f".env file not found at: {dotenv_path}")
        load_dotenv(dotenv_path, override=False)
    if required:
        missing = [k for k in required if not os.getenv(k)]
        if missing:
            raise RuntimeError(f"Missing required environment variables: {', '.join(missing)}")


async def main_async():
    parser = argparse.ArgumentParser(description="Extract TNM staging from patient notes via Azure OpenAI (openai package).")
    parser.add_argument("file_path", help="Path to patients notes JSONL file")
    parser.add_argument("file_output", help="Path to output JSONL file")
    parser.add_argument("--dotenv", default=".env", help="Optional path to .env file")
    parser.add_argument("--deployment", default="", help="Azure OpenAI chat deployment name")
    parser.add_argument("--timeout", type=int, default=600, help="Per request timeout seconds")
    parser.add_argument("--max_words", type=int, default=10000, help="Maximum number of words from notes to include in prompt")
    parser.add_argument("--http-timeout", type=int, default=120, help="HTTP client timeout seconds (low-level request timeout)")
    parser.add_argument("--patient-id", default="", type=str, help="Process only this patient ID (for testing)")
    parser.add_argument("-n", default=1, type=int, help="Maximum Number of patients to process ")
    args = parser.parse_args()

    # NEW: central env load + validation
    load_env(args.dotenv, required=["AZURE_OPENAI_API_KEY", "AZURE_OPENAI_ENDPOINT"])
    deployment = args.deployment or os.getenv("AZURE_OPENAI_CHAT_DEPLOYMENT_NAME")
    if not deployment:
        raise RuntimeError("Specify --deployment or set AZURE_OPENAI_CHAT_DEPLOYMENT_NAME env var.")

    patient_notes_collection = MultiplePatientNotesCollections.read_from_jsonl(args.file_path)
    client = build_azure_client(http_timeout=args.http_timeout)
    with open(args.file_output, "w", encoding="utf-8") as fout:
        for idx, notes_colleciton in enumerate(patient_notes_collection.collections):
            if args.patient_id and notes_colleciton.patient_id != args.patient_id:
                continue  # skip non-matching patient IDs
            if idx >= args.n and args.patient_id == "":  # enforce limit before processing
                logger.info(f"Processed maximum of {args.n} patients. Stopping.") 
                break
        
            logger.info(f"Processing patient ID: {notes_colleciton.patient_id} with {len(notes_colleciton.notes)} notes")
            stage, evidences = await extract_stage_from_notes(notes_colleciton, client, deployment, args.max_words, system_instructions=SYSTEM_INSTRUCTIONS_IT, timeout=args.timeout)
            if not stage:
                logger.error(f"Failed to extract stage for patient ID: {notes_colleciton.patient_id}. Skipping.")
                continue
            output_dict = {'output': stage.model_dump(), 'evidences': evidences, 'patient_id': notes_colleciton.patient_id}
            output_str = json.dumps(output_dict, ensure_ascii=False)  # fixed variable name
            fout.write(output_str + "\n")
            logger.info(f"Wrote output for patient ID: {notes_colleciton.patient_id} to {args.file_output}")
            # Non-blocking delay (short; prevents hammering API). Cap at 5s.
            await asyncio.sleep(min(5, args.timeout / 10))

def main():
    asyncio.run(main_async())

if __name__ == "__main__":
    main()
