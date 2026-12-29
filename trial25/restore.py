"""Recreate local inputs from the owner's ZIP archives, without running their contents."""
import hashlib
import json
import os
import sys
import zipfile
from pathlib import Path


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def restore(root, collection):
    rows = json.loads((root / 'sample.json').read_text(encoding='utf-8'))
    if len(rows) != 50:
        raise ValueError('Expected 50 neutral portraits')
    destination = root / 'src'
    destination.mkdir(mode=0o700, exist_ok=True)
    by_name = {}
    for path in collection.rglob('*.zip'):
        by_name.setdefault(path.stem, []).append(path)
    for n, row in enumerate(rows, 1):
        key = f'{n:02}'
        if row['id'] != key:
            raise ValueError('Unexpected key')
        output = destination / (key + '.png')
        if output.exists():
            if digest(output) != row['sha256']:
                raise ValueError('Different source at ' + key)
            continue
        candidates = by_name.get(row['name'], []) + by_name.get(key, [])
        path = next((p for p in candidates if digest(p) == row['archive']), None)
        if path is None:
            raise ValueError('Missing matching ZIP for ' + key + ' in ' + row['kind'])
        with zipfile.ZipFile(path) as archive:
            entries = [item for item in archive.infolist()
                       if item.filename.split('/')[-1].lower() == 'neutral.png'
                       and '__MACOSX' not in item.filename]
            if len(entries) != 1 or entries[0].file_size > 20_000_000:
                raise ValueError('Invalid neutral count or size')
            data = archive.read(entries[0])
        if hashlib.sha256(data).hexdigest() != row['sha256']:
            raise ValueError('Neutral checksum failure ' + key)
        with output.open('xb') as f:
            f.write(data)
    print('All 50 neutral inputs verified')


if __name__ == '__main__':
    os.umask(0o077)
    restore(Path(sys.argv[1]), Path(sys.argv[2]))
