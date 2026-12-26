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

print('<svg xmlns="http://www.w3.org/2000/svg" width="544" height="364" viewBox="0 0 544 364" role="img" aria-labelledby="title description">')
print(f'<title id="title">Which line belongs to {target}?</title>')
print(f'<desc id="description">The program picks the only {known} in each file. In the upper file it correctly finds {target}. In the lower file from the example it picks {other}. Source names and order are hidden from the program.</desc>')
print('<rect width="544" height="364" fill="white"/>')
print('<g font-family="Helvetica, Arial, sans-serif" font-size="21" fill="#16293a">')


def text(x, y, value, style=""):
    print(f'<text x="{x}" y="{y}"{style}>{escape(value)}</text>')


bold = ' font-weight="bold"'
muted = ' font-size="18" fill="#476071"'
text(24, 36, "Which line belongs to " + target + "?", ' font-size="25"' + bold)
text(24, 68, f"Earlier record for {target}  →  {known}")
text(24, 113, "Hidden input", muted)
text(224, 113, "Export", muted)
text(410, 113, "Score", muted)
for i, names in enumerate(((target, other), (other, target))):
    display = cards[names]
    assert len(display) == 2 and display.count(known) == 1
    selected = display.index(known)
    correct = names[selected] == target
    ink, tint = ("#005449", "#d9eeea") if correct else ("#823721", "#f7e6df")
    y = 124 + i * 116
    print(f'<path d="M12 {y}h520" stroke="#bbc9cf"/>')
    for j, (source, fake) in enumerate(zip(names, display, strict=True)):
        line = y + 42 + 47*j
        style = ""
        if j == selected:
            style = f' fill="{ink}"' + bold
            print(f'<rect x="12" y="{line-28}" width="520" height="41" rx="5" fill="{tint}"/>')
            text(410, line, "Correct" if correct else "Wrong", style)
        text(24, line, source)
        print(f'<path d="M150 {line-7}h34m-8 -7l8 7 -8 7" fill="none" stroke="#627584" stroke-width="2"/>')
        text(224, line, fake, style)
print('</g></svg>')
