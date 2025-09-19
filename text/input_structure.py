from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date, datetime, timezone
from pathlib import Path
from collections import defaultdict
import json
import argparse
import pydantic
import re  # added for sentence period detection

# Helper: detect sentence-ending period (exclude abbreviations, decimals, ellipsis mid-points)
SENTENCE_ABBREVIATIONS = {
    "M.R.", "MR.", "M.D.", "Dr.", "Drs.", "vs.", "e.g.", "i.e.", "U.S.", "U.K.", "No.", "Pt.", "Hx."
}

def has_sentence_ending_period(text: str) -> bool:
    for match in re.finditer(r'\.', text):
        i = match.start()
        # skip decimal numbers like 3.5
        if i > 0 and i + 1 < len(text) and text[i-1].isdigit() and text[i+1].isdigit():
            continue
        # extract token containing this period
        start = i
        while start > 0 and not text[start-1].isspace():
            start -= 1
        end = i + 1
        while end < len(text) and not text[end].isspace():
            end += 1
        token = text[start:end]
        if token in SENTENCE_ABBREVIATIONS:
            continue
        # handle ellipsis (...) -> count only final dot
        if i + 1 < len(text) and text[i+1] == '.':
            continue
        return True
    return False

def split_line_in_periods(line: str) -> List[str]:
    segments = []
    current_segment = ""
    i = 0
    while i < len(line):
        char = line[i]
        current_segment += char
        if char == '.':
            # check if this is a sentence-ending period
            if has_sentence_ending_period(current_segment):
                segments.append(current_segment.strip())
                current_segment = ""
        i += 1
    if current_segment.strip():
        segments.append(current_segment.strip())
    return segments

class PatientNote(BaseModel):  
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

    def to_evidence_dict(self) -> dict:
        return {
            self.note_id: {
                "date": self.note_date,
                "lines": dict(self.to_enumerated_lines())
            }
        }

    def line_has_sentence_period(self, line: str) -> bool:
        return has_sentence_ending_period(line)

    def to_enumerated_lines(self) -> list[tuple[str, str]]:
        lines = self.content.splitlines()
        temp: list[tuple[int, str]] = []
        i = 0
        for line in lines:
            if "       " in line:
                for segment in line.split("       "):
                    if segment.strip():
                        if has_sentence_ending_period(segment):
                            for sub_segment in split_line_in_periods(segment):
                                if sub_segment.strip():
                                    i += 1
                                    temp.append((i, sub_segment.strip()))
                        else:
                            i += 1
                            temp.append((i, segment.strip()))
            elif has_sentence_ending_period(line):
                for segment in split_line_in_periods(line):
                    if segment.strip():
                        i += 1
                        temp.append((i, segment.strip()))
            else:
                i += 1 
                temp.append((i, line.strip()))
                continue
        return temp

    def to_input_prompt(self) -> str:
        prompt = f"NOTE ID: {self.note_id}\n"
        prompt += f"NOTE DATE: {self.note_date}\n" if self.note_date else ""
        # add numbers as [1], [2], ... for each line on the note content
        prompt += f"NOTE CONTENT: \n"
        enumerated_lines = self.to_enumerated_lines()
        for idx, line in enumerated_lines:
            prompt += f"[{idx}] {line}\n"
        return prompt.strip()


class PatientNotesCollection(BaseModel):  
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

    def to_evidence_dict(self) -> dict:
        evidence = {}
        for note in self.notes:
            evidence[note.note_id] = {
                "date": note.note_date,
                "lines": dict(note.to_enumerated_lines())
            }
        return evidence  # Added missing return

    def to_input_prompt(self, max_words=10000) -> str:
        # This function can be used to convert the notes into a prompt format for LLM input
        prompt = ""
        notes_word_count = 0
        for note in self.notes:
            note_word_count = len(note.content.split())
            if notes_word_count + note_word_count > max_words:
                break
            notes_word_count += note_word_count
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

class MultiplePatientNotesCollections(BaseModel):  
    collections: List[PatientNotesCollection] = Field(..., description="List of patient notes collections")
    @classmethod
    def create(cls, collections: List[PatientNotesCollection]) -> "MultiplePatientNotesCollections":
        return cls(collections=collections)
    @classmethod
    def read_from_jsonl(cls, file_path: str) -> "MultiplePatientNotesCollections":
        patient_entries = defaultdict(list)
        # is the file path jsonl or json.gz?
        path = Path(file_path)
        if not path.is_file():
            raise FileNotFoundError(f"Input file not found: {file_path}")
        if path.suffix == ".gz":
            import gzip
            open_func = gzip.open
            mode = 'rt'
        else:
            open_func = open
            mode = 'r'
        # read the jsonl file and group notes by patient_id
        with open_func(file_path, mode) as f:
            for line in f:
                note_data = json.loads(line)
                patient_id = note_data.get("pat_id", "UNK")
                if patient_id is None:
                    raise ValueError("Each note entry must have a 'pat_id' field.")
                note_data.pop("pat_id", None)  # remove patient_id from note data
                patient_entries[patient_id].append(note_data)
        collections = []
        for patient_id, notes_data in patient_entries.items():
            notes = []
            for note_data in notes_data:
                date = note_data.get("date")
                # standardize date if it's a timestamp in milliseconds
                if isinstance(date, int):
                    dt_utc = datetime.fromtimestamp(date / 1000, tz=timezone.utc)
                    date = dt_utc.date().isoformat()
                elif isinstance(date, str):
                    date = date.fromisoformat(date)
                elif date is not None:
                    raise ValueError("date must be either an integer timestamp in milliseconds or a string in YYYY-MM-DD format")
                date_str = date
                try: 
                    note = PatientNote(note_id=note_data["note_id"], note_date=date_str, content=note_data["text"])
                except pydantic.ValidationError as e:
                    is_note_missing = note_data.get("text") is None
                    is_id_missing = note_data.get("note_id") is None
                    is_date_invalid = date_str is not None and not isinstance(date_str, str)
                    print(f"Skipping invalid note entry for patient {patient_id} is missing text: {is_note_missing}, missing id: {is_id_missing}, invalid date: {is_date_invalid}")
                    print(f"Validation error: {e}")
                    continue
                notes.append(note)
            notes = sorted(notes, key=lambda x: x.note_date or "")
            collection = PatientNotesCollection(patient_id=patient_id, notes=notes)
            collections.append(collection)
        return cls(collections=collections)

def main():
    arg_parser = argparse.ArgumentParser(description="Process patient notes JSONL file.")
    arg_parser.add_argument("file_path", type=str, help="Path to the patient notes JSONL file")
    arg_parser.add_argument("--multiple", action="store_true", help="Indicate if the file contains multiple patient entries")
    args = arg_parser.parse_args() 
    if args.multiple:
        notes_collection = MultiplePatientNotesCollections.read_from_jsonl(args.file_path)
        print(f"Number of patient collections: {len(notes_collection.collections)}")
        for collection in notes_collection.collections:
            print(f"Patient ID: {collection.patient_id}, Number of notes: {len(collection.notes)}")
            for note in collection.notes[:1]:  # print only first note for brevity
                print(f"  Note ID: {note.note_id}, Note Date: {note.note_date}")
        print("\n" + "="*40 + "\n")
        print("Sample note prompt:")
        print(notes_collection.collections[0].to_input_prompt())
        print("\n" + "="*40 + "\n")
        print(f"Number of patient collections: {len(notes_collection.collections)}")

    else: 
        notes_collection = PatientNotesCollection.read_from_jsonl(args.file_path)
        print(f"Patient ID: {notes_collection.patient_id}")
        print(f"Number of notes: {len(notes_collection.notes)}")
        print("Sample note prompt:")
        print(notes_collection.to_input_prompt())       

if __name__ == "__main__":
    main()





