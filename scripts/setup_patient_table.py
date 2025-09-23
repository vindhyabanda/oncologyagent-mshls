# %%
import sys
import json
from pathlib import Path

import pandas as pd

# add repo root to path to get 'text' package
REPO_ROOT = Path(__file__).parent.parent
sys.path.append(str(REPO_ROOT))

from text.data_structure import CancerClinicalAndPathologicalStage

# %%

HOME = str(Path.home())
DATA_ROOT_DIR = Path(HOME) / "data"
OUT_DIR = DATA_ROOT_DIR / "hack2025oncoagent" / "protege" / "nsclc_staging_cohort"
PATIENT_TABLE = OUT_DIR / "nsclc_staging_cohort_patients.jsonl.gz"

PROCESSED_DATA = (
    OUT_DIR
    / "processed"
    / "nsclc_staging_cohort_clinital_notes.all.mini.1shot.patientId.jsonl"
)

BACKEND_DATA_DIR = REPO_ROOT / "backend" / "data"
if not BACKEND_DATA_DIR.exists():
    raise ValueError(f"Backend data directory not found: {BACKEND_DATA_DIR}")

COLS_TO_KEEP = [
    "PTID",
    "DX_CODE",
    # "INITIAL_DX_INTERVAL",
    "INITIAL_DX_YEAR",
    "INITIAL_AJCC_STAGE",
    "INITIAL_T_STAGE",
    "INITIAL_N_STAGE",
    "INITIAL_M_STAGE",
    # "METDX_INTERVAL",
    "METS_AJCC_STAGE",
    "METS_T_STAGE",
    "METS_N_STAGE",
    "METS_M_STAGE",
    "ANATOMIC_SITE",
    "HISTOLOGY",
    "GRADE",
    "AGE",
    "SEX",
    "RACE",
    "ETHNICITY",
    # "ADI",
    # "STATE",
    # "HEIGHT",
    # "WEIGHT",
    # "SMOKING_STATUS",
    # "SMOKING_PACKYEARS",
    # "ALCOHOL_STATUS",
    # "GRAVIDITY",
    # "PARITY",
    # "MENOPAUSE_STATUS",
    # "FAM_HX",
    # "FAM_HX_SIDE",
    # "FAM_HX_MEMBER",
    # "VITAL_STATUS",
    # "DEATH_INTERVAL",
    # "CAUSE_OF_DEATH",
    # "LAST_ALIVE_INTERVAL",
    # "HOSPICE_INTERVAL",
]
IDS_TO_KEEP = ["afc6e9fa36331d571d24813bcd0d690b"]
pat_df = pd.read_json(PATIENT_TABLE, lines=True, orient="records", compression="gzip")
pat_table_df = pat_df[pat_df["PTID"].isin(IDS_TO_KEEP)]
pat_table_df = pat_table_df[COLS_TO_KEEP]
pat_table_df = pat_table_df.rename(columns={"PTID": "PATIENT_ID"})

# %%
out_file = BACKEND_DATA_DIR / "sample_patients.jsonl"
pat_table_df.to_json(out_file, lines=True, orient="records")

# %%
# setup processed data


with open(PROCESSED_DATA, "r") as f:
    lines = f.readlines()
    processed_data = [json.loads(line) for line in lines]

# COMMAND ----------
d = processed_data[0]
patient_id = d["patient_id"]
print(patient_id)
print(json.dumps(d["output"], indent=2))
# COMMAND ----------
print(json.dumps(d["evidences"], indent=2))

# COMMAND ----------
for d in processed_data:
    ob = CancerClinicalAndPathologicalStage.model_validate(d["output"])
    patient_id = d["patient_id"]
    pat_out_dir = BACKEND_DATA_DIR / patient_id
    pat_out_dir.mkdir(exist_ok=True, parents=True)
    out_file = pat_out_dir / f"staging_results.json"
    with open(out_file, "w") as f:
        json.dump(ob.model_dump(), f, indent=2)

# COMMAND ----------
