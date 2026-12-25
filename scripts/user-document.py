"""Read bounded, text-based uploads from stdin without opening links or macros."""
import io
import sys
import zipfile
import unicodedata
import xml.etree.ElementTree as ET

raw = sys.stdin.buffer.read(2097153)
if len(raw) > 2097152:
    raise ValueError()
kind = sys.argv[1]
if kind == 'pdf':
    from pypdf import PdfReader
    pdf = PdfReader(io.BytesIO(raw))
    if pdf.is_encrypted or len(pdf.pages) > 100:
        raise ValueError()
    text = '\n'.join(p.extract_text() or '' for p in pdf.pages)
    # Chrome PDF font maps can encode ordinary Chinese characters as Kangxi radicals.
    text = ''.join(unicodedata.normalize('NFKC', c) if '\u2f00' <= c <= '\u2fd5' else c for c in text).replace('⻛', '风')
elif kind == 'docx':
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        with z.open('word/document.xml') as f:
            xml = f.read(4000001)
    if len(xml) > 4000000 or b'<!DOCTYPE' in xml:
        raise ValueError()
    text = '\n'.join(''.join(p.itertext()) for p in ET.fromstring(xml).iterfind('.//{*}p'))
elif kind in ('txt', 'md'):
    text = raw.decode('utf-8-sig')
else:
    raise ValueError()
if '\x00' in text or len(text) > 100000:
    raise ValueError()
print(text)
