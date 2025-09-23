import logging
from typing import Any, Dict, List, Optional, Union, cast, Tuple
from pydantic import BaseModel, Field, field_validator, model_validator
from .prompts.prompts_vars import HISTOLOGY_DESC, CM, CN, C34N, TN, TN34, PT, PN, PM


logger = logging.getLogger(__name__)

# Define the output schema for cancer TNM staging


class Evidence(BaseModel):
    """Evidence extracted from clinical notes."""

    note_id: str = Field(
        description="Note Identifier from which evidence was extracted"
    )
    date: Optional[str] = Field(
        default=None, description="Date associated with the evidence, if available."
    )
    evidence: Optional[List[Tuple[int, str]]] = Field(
        default=None,
        description="Of the form [[line_number, text_snippet], ...] where line_number is the line number in the note and text_snippet is the relevant text from that line. If only one piece of evidence, it can be a single string or a list with one element. Note the lines will be extracted from the line number and compared to your evidence to make sure they match character to character.",
    )

    @classmethod
    def create(
        cls,
        note_id: str,
        evidence: Optional[Union[List[Union[int, str]], str]] = None,
        date: Optional[str] = None,
    ) -> "Evidence":
        """Factory method to create an Evidence instance."""
        if isinstance(evidence, str):
            evidence = [evidence]
        return cls(note_id=note_id, evidence=evidence, date=date)


class StageItem(BaseModel):
    """A single item in the TNM staging system."""

    evidences: List[Optional[Evidence]] = Field(
        default_factory=list,
        description="List of Evidence items each containing note_id, evidence, and date.",
    )
    reasoning: Optional[str] = Field(
        default=None,
        description="Optional reasoning text explaining the staging decision from evidences following the AJCC (American Joint Committee on Cancer) guidelines 7th version if possible.",
    )
    value: Optional[Union[str, int]] = Field(
        default="", description="The value of the stage item, e.g., 'T2', 'N1', 'M0'."
    )

    @classmethod
    def create(
        cls,
        value: Optional[Union[str, int]] = None,
        evidences: List[Optional[Evidence]] = [],
    ) -> "StageItem":
        """Factory method to create a StageItem instance."""
        return cls(value=value, evidences=evidences)


class PathologyTNMStage(BaseModel):
    """Represents the TNM staging system for cancer."""

    t: Optional[StageItem] = Field(default=None, description=PT)
    n: Optional[StageItem] = Field(default=None, description=PN)
    m: Optional[StageItem] = Field(default=None, description=PM)

    @classmethod
    def create(
        cls,
        t: Optional[StageItem] = None,
        n: Optional[StageItem] = None,
        m: Optional[StageItem] = None,
    ) -> "PathologyTNMStage":
        """Factory method to create a CancerTNMStage instance."""
        if t is None:
            t = StageItem(value="", evidences=[])
        if n is None:
            n = StageItem(value="", evidences=[])
        if m is None:
            m = StageItem(value="", evidences=[])
        return cls(t=t, n=n, m=m)


class ClinicalTNMStage(BaseModel):
    """Represents the TNM staging system for cancer."""

    t: Optional[StageItem] = Field(default=None, description=TN34)
    n: Optional[StageItem] = Field(default=None, description=C34N)
    m: Optional[StageItem] = Field(default=None, description=CM)

    @classmethod
    def create(
        cls,
        t: Optional[StageItem] = None,
        n: Optional[StageItem] = None,
        m: Optional[StageItem] = None,
    ) -> "ClinicalTNMStage":
        """Factory method to create a CancerTNMStage instance."""
        if t is None:
            t = StageItem(value="", evidences=[])
        if n is None:
            n = StageItem(value="", evidences=[])
        if m is None:
            m = StageItem(value="", evidences=[])
        return cls(t=t, n=n, m=m)


class CancerClinicalAndPathologicalStage(BaseModel):
    histology: Optional[StageItem] = Field(default=None, description=HISTOLOGY_DESC)
    clinical: Optional[ClinicalTNMStage] = Field(
        default=None, description="Clinical TNM stage of cancer staging."
    )
    pathological: Optional[PathologyTNMStage] = Field(
        default=None, description="Pathological TNM stage of cancer staging."
    )

    @classmethod
    def create(
        cls,
        clinical: Optional[ClinicalTNMStage] = None,
        pathological: Optional[PathologyTNMStage] = None,
    ) -> "CancerClinicalAndPathologicalStage":
        """Factory method to create a CancerClinicalAndPathologicalStage instance."""
        if clinical is None:
            clinical = ClinicalTNMStage.create()
        if pathological is None:
            pathological = PathologyTNMStage.create()
        return cls(clinical=clinical, pathological=pathological)


def minimal_stage_schema():
    raw = CancerClinicalAndPathologicalStage.model_json_schema()
    # Optional pruning:
    for k in list(raw.keys()):
        if k not in ("type", "properties", "required", "$defs"):
            raw.pop(k, None)
    return raw


def main():
    # Example usage
    evidence1 = Evidence.create(
        note_id="note123", evidence=["Tumor size 3cm"], date="2023-10-01"
    )
    stage_item_t = StageItem.create(value="T2", evidences=[evidence1])
    cancer_stage = CancerTNMStage.create(t=stage_item_t)
    evidence2 = Evidence.create(
        note_id="note456", evidence=["No lymph node involvement"], date="2023-10-02"
    )
    stage_item_n = StageItem.create(value="N0", evidences=[evidence2])
    cancer_stage.n = stage_item_n
    cancer_cc = CancerClinicalAndPathologicalStage.create(
        clinical=cancer_stage, pathological=None
    )
    print(cancer_cc.model_dump_json(indent=2))  # Updated to use model_dump_json
    print("---")
    import json

    s = json.dumps(
        cancer_cc.model_dump(), indent=2
    )  # Added to show the dictionary representation
    print(s)
    json_schema = cancer_cc.model_json_schema()  # Updated to use model_json_schema
    s = json.dumps(json_schema, indent=2)
    print("Schema:", s)  # No changes needed here
    print("---")
    s = minimal_stage_schema()
    print("Minimal Schema:", json.dumps(s, indent=2))


if __name__ == "__main__":
    main()
