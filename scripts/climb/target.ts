import { scanKeyValues } from "../../src/core/detect/keyContext.ts";
import { generators } from "../../src/core/generate/generators.ts";
import { resolveConfig, type ResolvedConfig } from "../../src/core/config.ts";
import { isEverydayWord } from "../../src/core/detect/everydayWords.ts";
import { isGivenName } from "../../src/core/generate/givenNames.ts";
import type { Span } from "../../src/core/types.ts";
import type { Model } from "./predict.ts";

// Nym can label several values as one company. Keep grouping
// punctuation and free-standing slashes outside the replacement ranges.
const separateValues = (span: Span): Span[] => {
  if (span.type !== "org" && span.type !== "person") return [span];
  const values: Span[] = [];
  let cursor = 0;
  const append = (end: number) => {
    const raw = span.text.slice(cursor, end);
    const text = raw.trim();
    if (!text) return;
    const start = span.start + cursor + raw.indexOf(text);
    values.push({ ...span, start, end: start + text.length, text });
  };
  for (const match of span.text.matchAll(/[()]|(?<!\S)\/(?=\s|$)/g)) {
    append(match.index);
    cursor = match.index + 1;
  }
  if (!cursor) return [span];
  append(span.text.length);
  return values.some((value) => !/\p{L}/u.test(value.text)) ? [span] : values;
};

// Speaker labels are often classified as field keys. Extend the single-name
// rule when a known given name or an adjacent turn supports it.
const fullSpeakers = (input: string) => {
  const turns =
    /(?:^|["'])[ \t]*(?:\p{Extended_Pictographic}\uFE0F?[ \t]+)?(\[?\d{1,2}:\d\d(?::\d\d)?\]?[ \t]+)?((\p{L}[\p{L}\p{M}'’-]{1,30})(?:[ \t]+\p{L}[\p{L}\p{M}'’-]{1,40}){1,2}):[ \t]+(?=\S)/dgmu;
  const matches = [];
  for (const turn of input.matchAll(turns)) {
    const [clock, text, given] = turn.slice(1);
    const message = turn.index + turn[0].length;
    if (!clock && !/^[^\r\n]{1,200}[!?](?:\s|["']|$)/u.test(input.slice(message, message + 202)))
      continue;
    const first = given!.normalize("NFC");
    if (isEverydayWord(first) || technicalSuffix.test(text!)) continue;
    if (!isGivenName(first)) {
      const following = input.slice(message, message + 512);
      if (
        !clock ||
        !/^[^\r\n]*\r?\n\[?\d\d?:\d\d(?::\d\d)?\]?[ \t]+(?:support|agent|operator|customer|user|assistant|moderator|konsultant|klient|kunde|berater):[ \t]/iu.test(
          following,
        )
      )
        continue;
    }
    const [start, end] = turn.indices![2]!;
    matches.push({ start, end, text: text! });
  }
  return matches;
};

const humanName = /^\p{L}[\p{L}\p{M}'’.-]*(?:[ \t]+\p{L}[\p{L}\p{M}'’.-]*){1,4}$/u;

// A display value can name a UI element. Only accept it inside a
// serialized record whose type denotes an individual.
const displayNames = (input: string) => {
  const matches = [];
  for (const record of input.matchAll(
    /\b(?:person|customer|employee|user|patient|member|contact)\s*[({]([^(){}\r\n]*)[)}]/dgiu,
  )) {
    for (const pair of scanKeyValues(record[1]!)) {
      if (!/^display$/i.test(pair.key) || !humanName.test(pair.value)) continue;
      const start = record.indices![1]![0] + pair.valueStart;
      matches.push({ start, end: start + pair.value.length, text: pair.value });
    }
  }
  return matches;
};

const technicalSuffix =
  /\b(?:size|status|team|time|title|support|group|service|version|agent|manager|account|request|response|connection|error|failure|inquiries|department|desk|resources|hours)$/i;
const likelyName = (value: string) => {
  const first = value.split(/[ \t]/)[0]!.normalize("NFC");
  if (isEverydayWord(first) || technicalSuffix.test(value)) return false;
  return humanName.test(value) && isGivenName(first);
};

// Model scores are unreliable for lower-case names. A role label plus
// a recognized given name can disambiguate them from technical values.
const roleNames = (input: string) => {
  const pattern =
    /(?<![\p{L}\d_])(?:contact|kontakt|assignee|recipient|sender|actor|owner|author|reporter|approver|reviewer|requester|beneficiary|payee|signatory|employee|patient|customer|buyer|manager)["']?[ \t]*[:=][ \t]*(?:\\{0,7}["'])?([\p{L}\p{M}'’.-]+(?: +[\p{L}\p{M}'’.-]+){1,4})(?=[ \t]*(?:\\{0,7}["']|[|,;\r\n<}\]]|$))/dgiu;
  const matches = [];
  for (const match of input.matchAll(pattern)) {
    const text = match[1]!;
    const after = input.slice(match.indices![1]![1], match.indices![1]![1] + 256);
    const mailbox = /^(?:\\{0,7}["'])?[ \t]+<[^<>\s@]+@[^<>\s@]+>/.test(after);
    if (!likelyName(text) && !(mailbox && humanName.test(text) && !technicalSuffix.test(text)))
      continue;
    const [start, end] = match.indices![1]!;
    matches.push({ start, end, text });
  }
  // Mail headers and exception messages may omit the colon. Require
  // a complete mailbox before considering an unlabelled word sequence.
  const mailboxLabel =
    /(?<![\p{L}\d_])(?:contact|kontakt|recipient|sender|author)[ \t]+([\p{L}\p{M}'’.-]+(?: +[\p{L}\p{M}'’.-]+){1,4})[ \t]+<[^<>\s@]+@[^<>\s@]+>/dgiu;
  for (const match of input.matchAll(mailboxLabel)) {
    const text = match[1]!;
    if (!humanName.test(text) || technicalSuffix.test(text)) continue;
    const [start, end] = match.indices![1]!;
    matches.push({ start, end, text });
  }
  return matches;
};

type NameHit = Pick<Span, "start" | "end" | "text">;

// Keep context labels outside names in timestamped logs and mailboxes.
const statedNames = (input: string, hits: NameHit[]) =>
  hits.flatMap((hit) => {
    if (
      /^(?:HTTP|RPC|Database|Network|Server|Client) (?:Request|Response|Connection|Error|Status)$/i.test(
        hit.text,
      ) &&
      /^:[ \t]/.test(input.slice(hit.end, hit.end + 2))
    )
      return [];
    const label = /^(?:Contact|Kontakt|Recipient|Sender|Author|Customer) (?=\S+ \S+)/.exec(
      hit.text,
    );
    if (!label || !/^"? <[^<>\s]+@/.test(input.slice(hit.end, hit.end + 256))) return [hit];
    const start = hit.start + label[0].length;
    return [{ ...hit, start, text: input.slice(start, hit.end) }];
  });

// A name repeated as the title and visible text of a mail link
// identifies the person even when Nym only recognizes the email.
const mailboxNames = (input: string) => {
  const links = /<a\b([^<>]{1,2048})>([^<>\r\n]{3,120})<\/a>/dgiu;
  const matches = [];
  for (const link of input.matchAll(links)) {
    const attributes = link[1]!;
    if (!/\bhref\s*=\s*["']mailto:[^<>"'\s]+@/i.test(attributes)) continue;
    const text = link[2]!;
    if (
      !humanName.test(text) ||
      technicalSuffix.test(text) ||
      /^(?:email|send|contact|write|mail|message|get|click|request|report|support|open|help|kontakt|schreiben|wyślij|napisz)\b/iu.test(
        text,
      )
    )
      continue;
    const title = scanKeyValues(attributes).find(
      (pair) => /^(?:title|aria-label)$/i.test(pair.key) && pair.value === text,
    );
    if (!title) continue;
    const [start, end] = link.indices![2]!;
    const label = link.indices![1]![0] + title.valueStart;
    matches.push({ start, end, text }, { start: label, end: label + text.length, text });
  }
  return matches;
};

// Candidate policy runs after the cache. Use the desktop defaults for GLiNER
// and the edition-one score floor for the experimental Nym adapters.
export const policy = (model: Model, base?: ResolvedConfig) => {
  const defaults = () =>
    model === "nym-small" ? resolveConfig({ semantic: { threshold: 0.15 } }) : resolveConfig();
  const config = base ? { ...base, detectors: [...base.detectors] } : defaults();
  if (model === "nym-small") {
    config.detectors.push({
      id: "record-person",
      kind: "custom",
      type: "person",
      label: "Person in a record",
      enabled: config.detectors.some((detector) => detector.id === "person" && detector.enabled),
      heuristic: true,
      match: (input: string) => [
        ...displayNames(input),
        ...mailboxNames(input),
        ...roleNames(input),
      ],
      generate: generators.person,
    });
    config.detectors = config.detectors.map((detector) => {
      if (detector.id === "person") {
        return {
          ...detector,
          accepts: (value: string, key: string) => {
            if (detector.accepts?.(value, key) ?? true) return true;
            return likelyName(value);
          },
        };
      }
      if (detector.kind === "custom" && detector.id === "stated-person") {
        return { ...detector, match: (input: string) => statedNames(input, detector.match(input)) };
      }
      if (detector.kind !== "custom" || detector.id !== "speaker") return detector;
      return {
        ...detector,
        heuristic: true,
        match: (input: string) => [...detector.match(input), ...fullSpeakers(input)],
      };
    });
  }
  const enabled = config.detectors.filter(
    (detector) => detector.kind === "semantic" && detector.enabled,
  );
  const thresholds = new Map(
    enabled.map((detector) => {
      let threshold = 0.15;
      if (model === "gliner-x-small" && detector.kind === "semantic") {
        threshold = detector.threshold ?? config.semantic.threshold;
        if (threshold < 0.15) throw new Error("Requested cutoff below cached GLiNER floor");
      }
      return [detector.id, threshold];
    }),
  );
  return {
    config,
    filter: (spans: Span[]) => {
      const accepted = spans.filter(
        (span) => span.score >= (thresholds.get(span.detector) ?? Infinity),
      );
      return model === "nym-small" ? accepted.flatMap(separateValues) : accepted;
    },
  };
};
