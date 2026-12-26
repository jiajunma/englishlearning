"""Check the additional course extracts against the source files, without network access."""
import hashlib
import json
from pathlib import Path
import re
import sys

here = Path(__file__).parent
sources = json.loads((here / 'sources.json').read_text())
index = []
for name in ('extension.tsv', 'reading.tsv'):
    index.extend((here / name).read_text().splitlines()[1:])
texts = {}
for row in index:
    book, offset, quote = row.split('\t')
    if book not in texts:
        raw = (Path(sys.argv[1]) / book).read_bytes()
        if hashlib.sha256(raw).hexdigest() != sources[book]['sha256']:
            raise ValueError(f'Edition changed for {book}')
        texts[book] = raw.decode('utf-8-sig').replace('\r', '')
    pattern = r'\s+'.join(map(re.escape, quote.split()))
    if not re.compile(pattern).match(texts[book], int(offset)):
        raise ValueError(f'Excerpt mismatch in {book} at {offset}')
print(f'Checked {len(index)} excerpts from {len(texts)} editions.')
