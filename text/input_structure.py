from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date
import json
import argparse


class PatientNote(BaseModel):  # Changed from KernelBaseModel to BaseModel
    note_id: str = Field(..., description="Unique identifier for the note")
    note_date: Optional[str] = Field(None, description="Date of the note in YYYY-MM-DD format")
    content: str = Field(..., description="Content of the patient note")

    # validate note_date format if provided
    def __post_init__(self):
        if self.note_date:
            try:
                date.fromisoformat(self.note_date)
            except ValueError:
                raise ValueError("note_date must be in YYYY-MM-DD format")

    @classmethod
    def create(cls, note_id: str, note_date: Optional[str], content: str) -> "PatientNote":
        return cls(note_id=note_id, note_date=note_date, content=content)
    def to_input_prompt(self) -> str:
        prompt = f"NOTE ID: {self.note_id}\n"
        prompt += f"NOTE DATE: {self.note_date}\n" if self.note_date else ""
        # add numbers as [1], [2], ... for each line on the note content
        lines = self.content.splitlines()
        prompt += f"NOTE CONTENT: \n"
        i = 0
        for _, line in enumerate(lines):
            lines = line.strip()
            # split the lines if large spaces ar found "                    " 
            # specially if with [ ] and :
            if "       " not in line:
                if line.strip():
                    i += 1
                    prompt += f"[{i}] {line.strip()}\n"
                continue
            else:
                for segment in line.split("       "):
                    if segment.strip():
                        i += 1
                        prompt += f"[{i}] {segment.strip()}\n"
        return prompt.strip()


class PatientNotesCollection(BaseModel):  # Changed from KernelBaseModel to BaseModel
    patient_id: str = Field("UNK", description="Identifier for the patient")
    notes: List[PatientNote] = Field(..., description="List of patient notes")

    @classmethod
    def create(cls, patient_id: str, notes: List[PatientNote]) -> "PatientNotesCollection":
        return cls(patient_id=patient_id, notes=notes)

    def sort_notes_by_date(self) -> None:
        self.notes = sorted(self.notes, key=lambda x: x.note_date or "")

    @classmethod
    def read_from_jsonl(cls, file_path: str) -> "PatientNotesCollection":
        notes = []
        patient_id = None
        with open(file_path, 'r') as f:
            for line in f:
                note_data = json.loads(line)
                if patient_id is None:
                    patient_id = note_data.get("pat_id")
                note_data.pop("pat_id", None)  # remove patient_id from note data
                note = PatientNote(note_id=note_data["note_id"],
                                   note_date=note_data.get("date"),
                                   content=note_data["text"])
                notes.append(note)
        notes = sorted(notes, key=lambda x: x.note_date or "")
        patient_id = patient_id or "UNK"
        return cls(patient_id=patient_id, notes=notes)

    def to_input_prompt(self) -> str:
        # This function can be used to convert the notes into a prompt format for LLM input
        prompt = ""
        for note in self.notes:
            prompt += note.to_input_prompt() + "\n\n"
        return prompt.strip()
    # let's define an interator to iterate over notes and generate prompt input for each note
    def __iter__(self):
        prompt = ""
        for note in self.notes:
            note_pmp = note.to_input_prompt() 
            prompt += note_pmp + "\n\n"
            # yield note_pmp # NO
            # right now we only yield the prompt for the full note, 
            # but we can modify this to yield smaller chunks if needed
        yield prompt.strip()

def main():
    arg_parser = argparse.ArgumentParser(description="Process patient notes JSONL file.")
    arg_parser.add_argument("file_path", type=str, help="Path to the patient notes JSONL file")
    args = arg_parser.parse_args() 
    notes_collection = PatientNotesCollection.read_from_jsonl(args.file_path)
    print(f"Patient ID: {notes_collection.patient_id}")
    print(f"Number of notes: {len(notes_collection.notes)}")
    print ("Sample note prompt:")
    print (notes_collection.to_input_prompt())

if __name__ == "__main__":
    main()





