"""Read only the neutral PNG from each supplied archive. No archive paths are extracted."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
from zipfile import BadZipFile, ZipFile

HERE = Path(__file__).resolve().parent
LIMIT = 20_000_000


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def neutral(archive):
    with ZipFile(archive) as source:
        entries = [e for e in source.infolist()
                   if PurePosixPath(e.filename).name.casefold() == "neutral.png"
                   and "__MACOSX" not in PurePosixPath(e.filename).parts]
        if len(entries) != 1 or not 0 < entries[0].file_size <= LIMIT:
            raise ValueError("Missing, ambiguous or oversized neutral")
        image = source.read(entries[0])
        if not image.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError("Expected PNG")
        return image


def ingest(group, root, output, roster, archives):
    expected = roster[group]
    by_hash = {row["sha256"]: row["key"] for row in roster["original"]}
    by_zip = {value: key for key, value in archives.items()}
    stamps = {row["key"]: row for row in expected}
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    inputs = output / "inputs"
    inputs.mkdir(mode=0o700)
    found, identities, rejected = {}, {}, []
    for path in sorted(root.rglob("*")):
        if path.suffix.casefold() != ".zip" or path.is_symlink() or not path.is_file():
            continue
        try:
            if group == "fresh":
                archive_hash = digest(path)
                key = by_zip.get(archive_hash)
                if key is None:
                    continue
                stamp = stamps[key]
                if (path.name != stamp["file"] or path.parent.name != stamp["group"]
                        or path.stat().st_size != stamp["bytes"]):
                    raise ValueError("Unexpected archive location or size")
            data = neutral(path)
            sha = hashlib.sha256(data).hexdigest()
            if group == "original":
                key = by_hash.get(sha)
                if key is None or key in found:
                    continue
                archive_hash = digest(path)
            elif sha in by_hash or (sha in identities and identities[sha] != key):
                raise ValueError("Duplicate neutral")
            if key in found:
                continue
            identities[sha] = key
            with (inputs / (key + ".png")).open("xb") as target:
                target.write(data)
            found[key] = {"key": key, "name": stamps[key]["name"],
                          "sha256": sha, "archiveSha256": archive_hash}
        except (BadZipFile, ValueError, RuntimeError, OSError) as exc:
            rejected.append({"file": path.name, "reason": type(exc).__name__})
    missing = [row["key"] for row in expected if row["key"] not in found]
    rows = [found[row["key"]] for row in expected if row["key"] in found]
    audit = {"group": group, "matched": len(rows), "missing": missing,
             "rejected": rejected, "inputs": rows, "visualApproval": False}
    (output / "intake.json").write_text(json.dumps(audit, indent=2) + "\n")
    if not missing and not rejected:
        (output / "sample.json").write_text(json.dumps(
            [{"key": r["key"], "name": r["name"]} for r in rows], indent=2) + "\n")
    return audit


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("group", choices=["original", "fresh"])
    parser.add_argument("archives", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if not args.archives.is_dir():
        parser.error("Provide a private folder with ZIP files")
    result = ingest(args.group, args.archives, args.output,
                    json.loads((HERE / "cohorts.json").read_text()),
                    json.loads((HERE / "archives.json").read_text()))
    print(args.group, result["matched"], "matched,", len(result["missing"]), "missing,",
          len(result["rejected"]), "rejected")
    raise SystemExit(int(bool(result["missing"] or result["rejected"])))
