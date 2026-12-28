"""Validate all reserved archives and pin the neutral member before any recognition."""
import hashlib
import json
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1] / "trial19"


def intake(zips, out):
    roster = json.loads((ROOT / "cohorts.json").read_text())
    pins = json.loads((ROOT / "archives.json").read_text())
    used = {row["sha256"] for row in roster["original"]}
    assert len(used) == len(roster["fresh"]) == len(pins) == 50
    receipts = []
    out.mkdir(mode=0o700)
    for index, row in enumerate(roster["fresh"], 1):
        key = f"{index:02}"
        if key != row["key"]:
            raise ValueError("Roster changed")
        with (zips / (key + ".zip")).open("rb") as f:
            if f.seek(0, 2) != row["bytes"]:
                raise ValueError("Wrong length at " + key)
            f.seek(0)
            if hashlib.file_digest(f, "sha256").hexdigest() != pins[key]:
                raise ValueError("Wrong archive at " + key)
            with zipfile.ZipFile(f) as z:
                options = [a for a in z.infolist() if a.filename.split("/")[-1].lower() == "neutral.png"]
                if len(options) != 1 or options[0].file_size > 20000000:
                    raise ValueError("Ambiguous neutral at " + key)
                data = z.read(options[0])
        digest = hashlib.sha256(data).hexdigest()
        if digest in used or not data.startswith(bytes.fromhex("89504e470d0a1a0a")):
            raise ValueError("Repeated or invalid neutral at " + key)
        used.add(digest)
        (out / (key + ".png")).write_bytes(data)
        receipts.append({**row, "archiveSha256": pins[key], "neutralSha256": digest})
    (out / "intake.json").write_text(json.dumps(receipts, indent=2) + "\n")
    print("Verified", len(receipts), "source archives and", len(used), "distinct neutrals across both groups")


if __name__ == "__main__":
    intake(Path(sys.argv[1]), Path(sys.argv[2]))
