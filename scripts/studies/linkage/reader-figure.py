"""Draw the matched third-author control from the archived decisions."""
import csv
import sys
from html import escape
from pathlib import Path

root = Path(sys.argv[1])
with (root / "outsider-summary.csv").open(newline="", encoding="utf-8") as src:
    data = {(r["pipeline"], r["method"]): r for r in csv.DictReader(src)
            if r["salt"] == "0" and r["style"] == "full" and r["subset"] == "both" and r["omit"] == "none"}

title = "Can the reader tell who replied?"
labels = {"Template": "Known templates", "Search": "Any word pair", "Distinct": "Ignore shared pairs"}
assert len(data) == 6
size, = {int(r["blocks"]) for r in data.values()}
layouts, = {int(r["layouts"]) for r in data.values()}
assert all(r["wrong"] == "0" for r in data.values())
summary = []
for method, label in labels.items():
    for pipeline in ("desktop", "demo"):
        row = data[pipeline, method]
        summary.append(f'{label}, {pipeline}, {row["right"]} of {size*2} correct, '
                       f'{row["false"]} of {size} unrelated replies assigned to an operator.')

print('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="420" viewBox="0 0 900 420" role="img" aria-labelledby="title description">')
print(f'<title id="title">{title}</title>')
print('<desc id="description">' + escape(" ".join(summary)) + '</desc>')
print('<rect width="900" height="420" fill="white"/>')
print('<g font-family="Helvetica, Arial, sans-serif" font-size="17" fill="#16293a">')


def text(x, y, label, style=""):
    print(f'<text x="{x}" y="{y}"{style}>{escape(str(label))}</text>')


def bar(x, y, width, n, total, color):
    print(f'<rect x="{x}" y="{y-13}" width="{width}" height="13" rx="2" fill="#edf1f3"/>')
    if n:
        print(f'<rect x="{x}" y="{y-13}" width="{n*width/total:.2f}" height="13" rx="2" fill="{color}"/>')
    text(x+width+43, y, n, ' text-anchor="end" font-weight="bold"')


bold = ' font-weight="bold"'
muted = ' fill="#476071"'
text(24, 34, title, ' font-size="23"'+bold)
text(24, 61, f"{size} synthetic cases from {layouts} layouts, each with two operators and three possible replies", muted)
text(24, 101, "Reader", bold)
text(209, 101, "Pipeline", bold)
text(314, 101, "Operator replied", bold)
text(624, 101, "Someone else replied", bold)
text(314, 126, f"Correct choices out of {size*2}", muted)
text(624, 126, f"False choices out of {size}", muted)
for i, (method, label) in enumerate(labels.items()):
    y = 141 + 76*i
    print(f'<path d="M24 {y}H876" stroke="#cfdbde"/>')
    text(24, y+43, label)
    for j, pipeline in enumerate(("desktop", "demo")):
        row = data[pipeline, method]
        line = y + 29 + j*28
        text(209, line, pipeline.title())
        bar(314, line, 225, int(row["right"]), 2*size, "#087569")
        bar(624, line, 205, int(row["false"]), size, "#ac4625")
print('<path d="M24 369H876" stroke="#cfdbde"/>')
text(24, 398, "Both workers covered every name used in the comparison. All other answers were abstentions.", muted)
print('</g>\n</svg>')
