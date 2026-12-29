"""Read the verified expression PNGs as data. Never extract paths or run archive contents."""
import hashlib
import json
import os
import sys
import zipfile
from pathlib import Path

EXPRESSIONS = "wary sad happy afraid surprised thoughtful amused determined embarrassed smug angry".split()


def collect(root, archives, target):
    roster = json.loads((root / "sample.json").read_text(encoding="utf-8"))
    if len(roster) != 50:
        raise ValueError("Wrong roster")
    target.mkdir(mode=0o700)
    for i, row in enumerate(roster, 1):
        key = f"{i:02}"
        path = archives / (key + ".zip")
        with path.open("rb") as stream:
            if key != row["id"] or hashlib.file_digest(stream, "sha256").hexdigest() != row["archive"]:
                raise ValueError("Wrong archive " + key)
        receipt = {}
        with zipfile.ZipFile(path) as archive:
            for name in ["neutral", *EXPRESSIONS]:
                hits = [e for e in archive.infolist() if e.filename.split("/")[-1].lower() == name + ".png"
                        and "__MACOSX" not in e.filename]
                if len(hits) != 1 or hits[0].file_size > 20_000_000:
                    raise ValueError("Invalid reference " + key)
                data = archive.read(hits[0])
                if data[:8] != b"\x89PNG\r\n\x1a\n":
                    raise ValueError("Expected PNG")
                digest = hashlib.sha256(data).hexdigest()
                if name == "neutral":
                    if digest != row["sha256"]:
                        raise ValueError("Source mismatch")
                else:
                    with (target / f"{key}-{name}.png").open("xb") as output:
                        output.write(data)
                receipt[name] = digest
        (target / (key + ".json")).write_text(json.dumps(receipt), encoding="utf-8")
    print("Verified", len(roster), "archives and", len(roster) * len(EXPRESSIONS), "alternate expressions")


if __name__ == "__main__":
    os.umask(0o077)
    collect(*map(Path, sys.argv[1:]))
