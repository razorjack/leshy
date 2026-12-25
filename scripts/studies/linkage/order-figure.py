"""Draw the one-card attribution test from the Desktop interface receipts."""
import json
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[3]
data = json.loads((root / "docs/research/linkage/controls.json").read_text(encoding="utf-8"))


def fields(record):
    lines = record.splitlines()
    assert all(line.startswith("first_name=") for line in lines)
    return tuple(line.split("=", 1)[1] for line in lines)


cards = {fields(r["input"]): fields(r["result"]) for r in data["releases"]
         if r["salt"] == 0 and r["copied"] and r["input"].startswith("first_name=")}
target, other = "Wera", "Ines"
known, = cards[target,]
assert cards[other,] == (known,)

print('<svg xmlns="http://www.w3.org/2000/svg" width="780" height="406" viewBox="0 0 780 406" role="img" aria-labelledby="title description">')
print(f'<title id="title">Which line belongs to {target}?</title>')
print(f'<desc id="description">An earlier record for {target} reads {known}. In each two-line export only the first line matches. After reversal that line belongs to {other}.</desc>')
print('<rect width="780" height="406" fill="white"/>')
print('<g font-family="Helvetica, Arial, sans-serif" font-size="21" fill="#16293a">')


def text(x, y, value, style=""):
    print(f'<text x="{x}" y="{y}"{style}>{escape(value)}</text>')


bold = ' font-weight="bold"'
muted = ' font-size="17" fill="#476071"'
text(24, 37, "Which line belongs to " + target + "?", ' font-size="26"' + bold)
text(24, 71, f"The reader knows one earlier record. {target} appeared as {known}.")
text(24, 119, "Input order", muted)
text(213, 119, "Source (hidden)", muted)
text(421, 119, "Export", muted)
text(590, 119, "Reader’s choice", muted)
for i, names in enumerate(((target, other), (other, target))):
    display = cards[names]
    assert len(display) == 2 and display.count(known) == 1
    selected = display.index(known)
    correct = names[selected] == target
    ink, tint = ("#005449", "#d9eeea") if correct else ("#823721", "#f7e6df")
    y = 131 + i * 114
    print(f'<path d="M24 {y}h732" stroke="#bbc9cf"/>')
    text(24, y+64, names[0] + " first", bold)
    for j, (source, fake) in enumerate(zip(names, display, strict=True)):
        line = y + 41 + 46*j
        style = ""
        if j == selected:
            style = f' fill="{ink}"' + bold
            print(f'<rect x="198" y="{line-27}" width="558" height="40" rx="5" fill="{tint}"/>')
            text(590, line, "Correct" if correct else "Wrong", style)
        text(213, line, source)
        print(f'<path d="M354 {line-7}h34m-8 -7l8 7 -8 7" fill="none" stroke="#627584" stroke-width="2"/>')
        text(421, line, fake, style)
text(24, 388, "Selected collision · Leshy Desktop 0.9.2 · Same salt throughout", muted)
print('</g></svg>')
