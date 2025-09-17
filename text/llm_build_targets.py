import os
import json
import argparse
from pathlib import Path
from typing import Optional, Tuple
import asyncio

from dotenv import load_dotenv

# Local imports (adjust if you package-ify `text/`)
from input_structure import PatientNotesCollection
from data_structure import CancerClinicalAndPathologicalStage, CancerTNMStage, StageItem, Evidence
# add logging 
import logging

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
        if k not in ("type", "properties", "required", "$defs"):
            raw.pop(k, None)
    return raw

# REMOVE build_kernel; REPLACE with build_azure_client
def build_azure_client() -> AsyncAzureOpenAI:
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
        timeout=60,  # base HTTP timeout (per request low-level)
    )

SYSTEM_INSTRUCTIONS = """You are an oncology clinical information extraction assistant.
Task: Extract the best current TNM cancer stage from the provided patient notes for both clinical and pathological staging.
Return ONLY valid JSON (no prose) matching the supplied JSON Schema.
Rules:
- Use the most definitive, most recent evidence for each of T, N, M.
- If not stated or uncertain, set value to "" and evidences to [].
- Use only provided information; do not infer beyond the notes.
- When possible, map evidence to the integer line numbers shown in brackets and include the relevant text snippet.
- If multiple lines support the same conclusion, include them all.
- If a date is available for the note, include it in ISO format (YYYY-MM-DD); otherwise, set date to null.
- If the same note has multiple dates, use the most recent date.
- If the evidence is fragmented across multiple lines, include all relevant line numbers and text
- Prefer recent notes over older ones, which include more context.
- In case of conflicting evidence, prefer the clinically later (more advanced) stage
- If there is conflictting information between dates and content favor the content.
- Prefer numeric line references over copying text unless span is fragmented.
- Do not include irrelevant findings (e.g., staging plans, future intent).
- If contradictory staging appears, choose the clinically later definitive statement; note all supporting evidence lines.
Output must be strict JSON.
"""

def build_user_message(notes_prompt: str, schema: dict) -> str:
    return (
        "JSON_SCHEMA:\n"
        + json.dumps(schema, indent=2)
        + "\n\nPATIENT_NOTES:\n"
        + notes_prompt
        + "\n\nProduce JSON ONLY (no markdown, no preface)."
    )

# REPLACED call_model_for_stage (semantic kernel) WITH Azure OpenAI direct call
async def call_model_for_stage(
    client: AsyncAzureOpenAI,
    user_message: str,
    schema: dict,
    deployment: str,
    timeout: int = 120,
) -> str:
    messages = [
        {"role": "system", "content": SYSTEM_INSTRUCTIONS},
        {"role": "user", "content": user_message},
    ]

    async def _invoke(use_schema: bool):
        kwargs = dict(
            model=deployment,
            messages=messages,
            reasoning_effort= "low",
            max_completion_tokens=10000,
        )
        if use_schema:
            kwargs["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "cancer_tnm_stage",
                    "schema": schema
                }
            }
        return await client.chat.completions.create(**kwargs)

    # Try with schema; fallback if unsupported
    try:
        resp = await asyncio.wait_for(_invoke(True), timeout=timeout)
    except Exception:
        resp = await asyncio.wait_for(_invoke(False), timeout=timeout)

    if not resp or not resp.choices:
        raise RuntimeError("Empty response from Azure OpenAI.")
    content = resp.choices[0].message.content
    return content or "", resp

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
    timeout: int = 600,
) -> CancerTNMStage:

    notes_prompt = notes_collection.notes[-1].to_input_prompt()
    schema = minimal_stage_schema()
    user_msg = build_user_message(notes_prompt, schema)
    logger.info("Sending initial request to model...")
    num_words = len(user_msg.split())
    logger.info(f"User message length: {num_words} words")
    logger.info(f"User message length: {len(user_msg)} characters and {len(notes_collection.notes)} notes")
    logger.info(f"System instructions length: {len(SYSTEM_INSTRUCTIONS)} characters")

    logger.info(f"Using deployment: {deployment}")
    logger.info(f"Timeout per request: {timeout} seconds")
    raw, resp = await call_model_for_stage(client, user_msg, schema, deployment, timeout=timeout)
    logger.info(f"[debug] Raw model output:\n{raw}\n")
    stage, err = try_parse_stage(raw)
    if stage:
        return stage

    repair_prompt = f"""The previous output was invalid JSON or failed validation.
Error: {err}
Return ONLY corrected JSON now. Original instructions still apply.
ORIGINAL OUTPUT:
{raw}
"""
    raw2, resp = await call_model_for_stage(client, repair_prompt, schema, deployment, timeout=timeout)
    stage2, err2 = try_parse_stage(raw2)
    if not stage2:
        raise RuntimeError(f"Model failed twice. Last error: {err2}\nLast raw output:\n{raw2}")
    return stage2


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
    parser.add_argument("file_path", help="Path to patient notes JSONL")
    parser.add_argument("--dotenv", default=".env", help="Optional path to .env file")
    parser.add_argument("--deployment", default="", help="Azure OpenAI chat deployment name")
    parser.add_argument("--timeout", type=int, default=600, help="Per request timeout seconds")
    args = parser.parse_args()

    # NEW: central env load + validation
    load_env(args.dotenv, required=["AZURE_OPENAI_API_KEY", "AZURE_OPENAI_ENDPOINT"])
    deployment = args.deployment or os.getenv("AZURE_OPENAI_CHAT_DEPLOYMENT_NAME")
    if not deployment:
        raise RuntimeError("Specify --deployment or set AZURE_OPENAI_CHAT_DEPLOYMENT_NAME env var.")

    notes_collection = PatientNotesCollection.read_from_jsonl(args.file_path)
    client = build_azure_client()

    stage = await extract_stage_from_notes(notes_collection, client, deployment, timeout=args.timeout)
    print("Extracted Stage (validated):")
    print(stage.model_dump_json(indent=2))

def main():
    asyncio.run(main_async())

if __name__ == "__main__":
    main()