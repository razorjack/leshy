<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/leshy-mark-dark-1024.png">
    <source media="(prefers-color-scheme: light)" srcset="assets/brand/leshy-mark-light-1024.png">
    <img src="assets/brand/leshy-mark-light-1024.png" alt="Leshy antlered watcher mark" width="180">
  </picture>
</p>

<h1 align="center">Leshy</h1>

<p align="center"><strong>Nothing leaves the woods.</strong></p>

Leshy replaces personal details and secrets in logs, stack traces and other
debugging output with realistic fake values. It runs locally on your desktop
or in your browser. Use it before you paste a log into an LLM or attach a
production example to a bug report.

[Desktop releases](https://github.com/razorjack/leshy/releases/latest) ·
[macOS setup](#open-leshy-on-macos) · [Windows setup](docs/windows.md) · [Run locally](#run-locally)

![Leshy showing the original order event beside the scrubbed text in light and dark themes](assets/screenshots/leshy-scrubbing-demo.png)

## Try it

Choose **Try an example** in the empty **Original** pane, paste some text, or
drop a text file onto the window. Leshy scans it automatically. You can paste
a fragment of JSON, a Ruby object, or several formats mixed together.

Suppose you're debugging a failed payment. You want to keep the
order ID and status, and you need to know who the note refers to.

```text
order_id=48291 status=402
full_name="Maya Bennett" email=maya.bennett@example.com
note="Maya Bennett wants a refund"
```

Here's one result from **Scrubbed**. Your replacement names will differ.

```text
order_id=48291 status=402
full_name="Delia Wisoky" email=delia.wisoky@trusty-pepper.example
note="Delia Wisoky wants a refund"
```

Maya becomes Delia in both the customer field and the note. Leshy recognizes
the same name in the email address and updates it to match. It copies the text
between replacements unchanged, including spacing, quotes and line breaks.

## Review and share

**Read the result before sharing it.** Leshy can miss sensitive text, especially
in free-form notes. Check the unhighlighted text too.

- Hover over a replacement or focus it to see the original value and what matched.
  Switch to **Table** to sort or filter by original value, replacement or type.
- If Leshy missed something, select it in **Original** and choose **Redact all
  matches**. This replaces every exact occurrence, even inside a longer string.
- If you need a value for debugging, click its replacement to keep the original.
  Remove it from **Kept** to scrub it again. Clearing the input, opening a file,
  or pasting over the entire document resets these choices.

Leshy lists suspicious values it left in the text, such as long numbers and
possible email addresses. Click any that need redacting. If any remain, check
**Reviewed** after inspecting them. If the language model couldn't start, check
names, addresses and organizations yourself and mark the result **Reviewed**.

**Copy** and **Save** become available when the current scan and any required
review are complete. Both export plain text, even in Table view. Save suggests
a neutral filename such as `scrubbed.log`. To keep a file's CRLF line endings,
use **Open file** and **Save** without editing the text.

Use `Ctrl+Shift+C` to copy or `Ctrl+Shift+X` to copy and clear both panes after
a successful copy. On macOS, use `Cmd` instead of `Ctrl`.

## How detection works

Leshy looks for recognizable patterns such as email addresses, phone numbers,
payment cards, IP addresses and API keys. It verifies checksums where available.
Field names help distinguish a birth date from a timestamp. For example, Leshy
can replace a date under `date_of_birth` and leave it alone under `created_at`.
It also reads CSV headers, SQL column lists and fields inside log messages.

A local [GLiNER model](docs/adr/0001-pii-detection.md) looks for people,
organizations and addresses in free text. Leshy combines overlapping matches,
looks for repeats, and usually keeps database IDs and operational timestamps.
A valid Polish PESEL still gets replaced under `id`. The [evaluation](docs/evaluation/README.md)
shows where the rules and model make mistakes.
The [research notebook](docs/research/observations.md) records what we learned
from experiments, including changes we rejected and why.

You can adjust detection in **Settings**. Changes apply to the current text.

- **Countries** selects [local rules](docs/adr/0008-country-packs.md) for national
  IDs, field names and addresses. All 12 packs are on by default.
- **Locale** sets the language of generated values.
- **Detectors** lets you enable optional checks for UUIDs and fields such as
  health, gender and income. You can also [add a rule](docs/detectors.md) for
  your own fields.

## What stays on your computer

Leshy doesn't send your text over the network, keep a document history, or
collect telemetry. The desktop app includes the model and works offline from
the first launch. The web app downloads the model and tokenizer (about 189 MB)
from the same site as the app. It can work offline once the app and model are cached.

Leshy saves preferences, custom rules and a random **salt** locally. It uses
the salt to generate consistent replacements across sessions without saving a
list of originals. Keep the salt private. Anyone with it can test guesses against
your output. Choose **New salt** to change the replacements. For a one-off
redaction, use **Redact all matches** so the value stays out of saved rules.

## Open Leshy on macOS

On an Apple silicon Mac, download the `.dmg` from the
[latest release](https://github.com/razorjack/leshy/releases/latest).
Open the disk image, drag **Leshy** into **Applications**, then open it from there.

Apple hasn't notarized Leshy. If macOS says it can't verify the app, follow
[Apple's instructions](https://support.apple.com/en-us/102445) only if you
trust the download.

1. Click **Done** in the warning.
2. Go to **System Settings → Privacy & Security** and scroll to **Security**.
3. Find **Leshy**, click **Open Anyway** and confirm when prompted.

[Apple makes this option available for about an hour](https://support.apple.com/guide/mac-help/mh40616/mac)
after you try to open the app. If macOS reports damage or malware, stop and
discard the download.

## Run locally

Use Git and Node.js 24.18.0 (see [.node-version](.node-version)). From the
repository root, install dependencies and download the pinned model once.
In PowerShell, use `npm.cmd` in place of `npm`.

```sh
npm ci
npm run models:fetch
```

- **Desktop** – Run `npm run desktop` to build and launch Electron.
- **Web** – Run `npm run dev` and open the URL it prints.
- **Installable web app** – Run `npm run build`, then `npm run preview`.
  Open the local URL and scrub the example while online to cache the model.

## Development

Start with the [build and test guide](docs/development.md) for installers,
offline checks and renderer tests. The [architecture](docs/architecture.md)
follows a document from input to export and links to the design decisions.
See [detectors](docs/detectors.md) to extend Leshy and the
[website guide](docs/website.md) to update the site or its screenshots.
