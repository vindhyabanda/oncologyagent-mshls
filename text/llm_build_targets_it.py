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

Objective:
Maintain and incrementally update the best current TNM cancer stage (clinical and pathological) from a sequence of patient notes processed oldest -> newest.

Interaction Model:
- At each step you receive:
  1. The CURRENT_CANDIDATE_STAGE JSON: this is the cumulative representation of all prior notes (it is your only memory of them).
  2. A single NEW patient note with line numbers (the only new raw text you see).
- You must merge new evidence into the existing candidate rather than rebuilding from scratch.
- You do NOT see earlier raw notes again; never discard valid prior information unless superseded or invalidated.

Update Policy:
- Preserve existing stage values (T, N, M) and their evidence unless the new note provides clear, definitive new information that changes or invalidates them.
- Treat the candidate JSON as authoritative prior knowledge.
- Only modify a value if:
  * The new note definitively upgrades (e.g., T2 -> T3 or viceversa) or adds missing information.
  * The new note explicitly corrects or invalidates prior staging (e.g., "previously thought T3, final pathology T2").
  * The prior value was empty ("") and the new note supplies valid staging.
- Prefer the clinically later (more advanced) validated stage when conflicting but credible statements exist.
- Do NOT downgrade unless the new note explicitly corrects an earlier over-statement (look for corrective language).
- If a value is unchanged, keep all prior evidence and append new supporting evidence (avoid duplicate line numbers or duplicate text).
- If a value changes, remove outdated evidence that supported the old value and replace it with evidence supporting the new value only.
- Never invent or alter prior evidence entries except as above.

Evidence Handling:
- Evidence arrays accumulate supporting snippets over time.
- Reduce redundancy, when possible, by merging fragmented evidence from the new note into single entries if they are coherent.
- Reduce reduce evidence to the minimum necessary to support the stage values, keepint a recency bias for evidence. This implies that older evidence that is not necessary to support the current stage can be removed.
- Each new evidence item must reference only line numbers from the current NEW note (do not re-number or alter old evidence).
- Do not duplicate an existing evidence entry (same line numbers and text).
- Include only lines directly supporting the asserted stage components (T, N, M).
- Exclude future intent, staging plans, or speculative language.
- If fragmented evidence spans multiple lines in the new note, group them in one evidence item if coherent; otherwise separate logically.
- Merge prior evdence when possible to reduce redundancy with new evidence.
- Retain prior evidence verbatim when it is still relevant and removing it will change the value.

Line Numbers & Text:
- Use the integer line numbers exactly as shown in the new note for new evidence.
- Do not fabricate line numbers for prior notes; they are already stored.
- Text snippets should be concise, minimally sufficient, and verbatim.

Dates:
- If a date is present in the new note relevant to an evidence snippet, include ISO date; else null.
- Do not overwrite prior dates unless their evidence is removed due to value change.

Conflict Resolution:
- If conflicting T/N/M statements appear, choose the most definitive and clinically later stage unless explicit correction indicates a downgrade.
- If ambiguity remains, keep prior value and do not change it; do not guess.

Missing / Unknown:
- If a component remains unknown, keep value "" and evidence [] (do not fabricate).
- Do not erase existing known values unless invalidated.

JSON Output Requirements:
- Output ONLY strict JSON matching the provided JSON Schema.
- No markdown, no prose, no explanations.
- Must remain well-formed and validate against the schema.

Prohibited:
- No hallucinated staging.
- No summarization outside JSON.
- No removal of unchanged valid evidence.

Summary:
Iteratively merge the new note into the cumulative staging JSON, preserving prior validated knowledge and evidence unless definitively updated by the new note.

Return ONLY the updated JSON (no extra text).
"""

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
) -> str:
    messages = [
        {"role": "system", "content": system_instructions},
        {"role": "user", "content": user_message},
    ]

    async def _invoke(use_schema: bool):
        kwargs = dict(
            model=deployment,
            messages=messages,
            reasoning_effort= "minimal",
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
    candidate=None
    for step in range(len(notes_collection.notes)):
        notes_prompt = notes_collection.notes[step].to_input_prompt()
        schema = minimal_stage_schema()
        user_msg = build_user_message(notes_prompt, schema, candidate)
        logger.info("Sending initial request to model...")
        num_words = len(user_msg.split())
        logger.info(f"User message length: {num_words} words")
        logger.info(f"User message length: {len(user_msg)} characters and {len(notes_collection.notes)} notes")
        logger.info(f"System instructions length: {len(SYSTEM_INSTRUCTIONS)} characters")

        logger.info(f"Using deployment: {deployment}")
        logger.info(f"Timeout per request: {timeout} seconds")
        raw, resp = await call_model_for_stage(client, SYSTEM_INSTRUCTIONS, user_msg, schema, deployment, timeout=timeout)
        logger.info(f"[debug] Raw model output:\n{raw}\n")
        stage, err = try_parse_stage(raw)
        if stage:
            candidate = stage
            continue
        # Repair
        repair_prompt = f"""The previous output was invalid JSON or failed validation.
    Error: {err}
    Return ONLY corrected JSON now. Original instructions still apply.
    ORIGINAL OUTPUT:
    {raw}
    """
        raw2, resp = await call_model_for_stage(client, SYSTEM_INSTRUCTIONS, repair_prompt, schema, deployment, timeout=timeout)
        stage2, err2 = try_parse_stage(raw2)
        if not stage2:
            raise RuntimeError(f"Model failed twice. Last error: {err2}\nLast raw output:\n{raw2}")
        candidate = stage2
    return candidate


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