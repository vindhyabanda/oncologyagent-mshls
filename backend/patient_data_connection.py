import sys
from pathlib import Path
import pandas as pd
import json

# these paths are for within the container, where 'text' is copied into 'backend'
CUR_DIR = Path(__file__).parent

from text.data_structure import CancerClinicalAndPathologicalStage

BACKEND_DATA_DIR = CUR_DIR / "data"
PATIENT_TABLE_FILE = BACKEND_DATA_DIR / "sample_patients.jsonl"
PATIENT_TABLE = pd.read_json(PATIENT_TABLE_FILE, lines=True, orient="records")

FAKE_PTID = "afc6e9fa36331d571d24813bcd0d690b"


def get_patient_data(patient_id: str) -> dict:
    # fake for now, always return the sample patient
    patient_id = FAKE_PTID
    patient_row = PATIENT_TABLE[PATIENT_TABLE["PATIENT_ID"] == patient_id]

    if patient_row.empty:
        raise ValueError(f"Patient ID {patient_id} not found in patient table")

    return patient_row.iloc[0].to_dict()


def get_staging_info(patient_id: str) -> CancerClinicalAndPathologicalStage:
    # fake for now, always return the sample patient
    patient_id = FAKE_PTID
    data_file = BACKEND_DATA_DIR / patient_id / "staging_results.json"
    with open(data_file, "r") as f:
        patient_data = json.load(f)
    return CancerClinicalAndPathologicalStage.model_validate(patient_data)
