# pip install datasets
import re, unicodedata
from collections import Counter
from datasets import load_dataset

TARGET_WORDS = 1_000_000
ds = load_dataset("Salesforce/wikitext", "wikitext-103-raw-v1", split="train")

FIXES = [
    (r" @-@ ", "-"), (r" @,@ ", ","), (r" @\.@ ", "."),
    (r" ([,.;:!?%)\]])", r"\1"),          # no space before punctuation
    (r"([(\[$]) ", r"\1"),                # no space after opening brackets
    (r" (n't|'s|'re|'ve|'ll|'d|'m)\b", r"\1"),
    (r" {2,}", " "),
]
SUBS = {"‘": "'", "’": "'", "“": '"', "”": '"',
        "–": "-", "—": "-", "…": "..."}
ALLOWED = set(chr(i) for i in range(32, 127))   # printable ASCII

def clean(line):
    line = line.strip()
    if not line or re.fullmatch(r"=+ .* =+", line):   # empty line or heading
        return None, 0
    for a, b in FIXES:
        line = re.sub(a, b, line)
    for a, b in SUBS.items():
        line = line.replace(a, b)
    line = unicodedata.normalize("NFKD", line)       # é -> e + accent mark
    kept = "".join(ch for ch in line if ch in ALLOWED)
    return kept.strip() or None, len(line) - len(kept)

lines, seen = [], set()
words = dropped = dups = short = 0
for row in ds:
    c, d = clean(row["text"])
    if c is None:
        continue
    if len(c.split()) < 5:          # broken fragments
        short += 1; continue
    if c in seen:                   # duplicate paragraphs
        dups += 1; continue
    seen.add(c); dropped += d
    lines.append(c); words += len(c.split())
    if words >= TARGET_WORDS:
        break

text = "\n".join(lines)

# ---- quality report ----
chars = sorted(set(text))
print(f"words: {words:,} | chars: {len(text):,} | paragraphs: {len(lines):,}")
print(f"vocab size (chars): {len(chars)}")
print(f"non-ASCII chars dropped: {dropped:,} ({dropped/len(text):.3%})")
print(f"duplicate paragraphs skipped: {dups} | short fragments skipped: {short}")
print("leftover @x@ markers:", len(re.findall(r"@.@", text)))
print("space-before-punct left:", len(re.findall(r" [,.;:]", text)))
print("top chars:", Counter(text).most_common(10))

with open("wiki_1M.txt", "w", encoding="utf-8") as f:
    f.write(text)
