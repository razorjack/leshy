import { subtract } from "../../../src/core/detect/ranges.ts";

import { isEverydayWord } from "../../../src/core/detect/everydayWords.ts";

import type { ResolvedConfig } from "../../../src/core/config.ts";

import { isGivenName } from "../../../src/core/generate/givenNames.ts";
import { generators } from "../../../src/core/generate/generators.ts";

import type { Span } from "../../../src/core/types.ts";
import userConfig from "../../../leshy.config.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { cutoff, nymPolicy, type Candidate } from "../pipeline.ts";

const humanName = /^\p{L}[\p{L}\p{M}’'-]{1,35}(?:[ \t]+\p{L}[\p{L}\p{M}.’'-]{0,40}){1,4}$/u;
const technicalSuffix =
  /\b(?:Error|Service|Version|Status|Manager|Request|Agent|Connection|Queue|Mode|Support|Team|Group|Desk|Department|Office|Help|Center|Automation|Account|Records|Permissions|Notification|Administrator|Bot|Daemon|Scheduler|Subsystem|Module|Configuration)$/i;
const legalForm =
  / (?:Inc\.?|Corp\.?|LLC|Ltd\.?|PLC|GmbH(?: & Co\. KG)?|AG|KG|OHG|SE|S\.?A\.?|S\.?K\.?A\.?|(?:sp\. )?z o\.o\.?|sp\. (?:[jk]\.|komandytowa)|s\.c\.|e\.K\.|UG|GbR)$/iu;
const partnership =
  /^\p{Lu}[\p{L}\p{M}'’.-]+(?:, \p{Lu}[\p{L}\p{M}'’.-]+)*(?: (?:and|und|&|i) | *- *)\p{Lu}[\p{L}\p{M}'’.-]+$/u;

// Frame suppression hides semantic guesses inside exception arguments.
// Read complete quoted literals, leaving the function and punctuation alone.
const quotedArguments = (input: string, type: "person" | "org") => {
  const matches = [];
  for (const call of input.matchAll(/(?<![\w$.])[\w$.]{1,160}\(([^()\r\n]{1,2048})\)/dg)) {
    const args = call[1]!;
    const literals = Array.from(
      args.matchAll(
        /(?:^|,)[ \t]*(["'])(\p{L}(?:[\p{L}\p{M} .,‘’&-]|'(?=\p{L})){1,127})\1(?=[ \t]*(?:,|$))/dgu,
      ),
      (hit) => {
        const text = hit[2]!;
        const start = call.indices![1]![0] + hit.indices![2]![0];
        return { text, start, end: start + text.length };
      },
    );
    if (!literals.length) continue;
    const possible = (text: string) =>
      humanName.test(text) && !technicalSuffix.test(text) && !legalForm.test(text);
    const known = (text: string) =>
      possible(text) && isGivenName(text.split(/[ \t]/)[0]!.normalize("NFC"));
    const hasPerson = literals.some(({ text }) => known(text));
    const framed = /^[ \t]*(?:File "[^"\n]+", line \d+|at [\w$.]+\(|Traceback \()/m.test(
      input.slice(Math.max(0, call.index - 300), call.index + call[0].length + 300),
    );
    const hasPair =
      framed &&
      literals.some(({ text }) => possible(text)) &&
      literals.some(
        ({ text }) =>
          legalForm.test(text) || partnership.test(text) || / (?:Group|Gruppe)$/u.test(text),
      );
    for (const hit of literals) {
      const company =
        legalForm.test(hit.text) ||
        ((hasPerson || hasPair) &&
          (partnership.test(hit.text) || / (?:Group|Gruppe)$/u.test(hit.text)));
      const person = !company && (known(hit.text) || (hasPair && possible(hit.text)));
      if (type === "org" ? company : person) matches.push(hit);
    }
  }
  return matches;
};

// Chat exports often use angle brackets for speakers. A sequence of turns
// distinguishes those labels from markup or a comparison in source code.
const bracketSpeakers = (input: string) => {
  if (!input.includes("<")) return [];
  const turns = Array.from(
    input.matchAll(/^[ \t]*(?:\[[^\]\r\n]{1,60}\][ \t]+)?<([^<>\r\n]{1,100})>[ \t]+(?=\S)/dgm),
  );
  const labels = new Set(turns.map((turn) => turn[1]));
  if (labels.size < 2 || input.includes("</")) return [];
  return turns.flatMap((turn) => {
    const text = turn[1]!;
    if (
      /^(?:button|option|input|form|textarea|video|audio|select|script|details|dialog|section|div|span|link|html|img|table|body|header|footer|p|a)\s/i.test(
        text,
      )
    )
      return [];
    if (!humanName.test(text) || technicalSuffix.test(text) || legalForm.test(text)) return [];
    const [start, end] = turn.indices![1]!;
    return [{ text, start, end }];
  });
};

// Email-adjacent display names also occur in exported rows without headers.
const mailboxContacts = (input: string) => {
  if (!input.includes("@")) return [];
  const matches = [];
  const names =
    /(?:^|[(;|\t[]|["'])(\p{L}[\p{L}\p{M}’'.-]*(?: +\p{L}[\p{L}\p{M}’'.-]*){1,4})["']?(?= *(?:<|[,;|\t]|\]\(mailto:))/dgimu;
  for (const hit of input.matchAll(names)) {
    const text = hit[1]!;
    if (!humanName.test(text) || technicalSuffix.test(text) || legalForm.test(text)) continue;
    const [start, end] = hit.indices![1]!;
    if (
      /^(?:please|click|contact|e?mail|notify|send|forward|write|reply|request|report|more|go|visit|kontakt|schreiben|wyślij|napisz)\b/iu.test(
        text,
      )
    )
      continue;
    const unquoted = start === hit.index;
    if (unquoted && !isGivenName(text.split(" ")[0]!.normalize("NFC"))) continue;
    const after = input.slice(hit.index + hit[0].length, end + 256);
    const direct =
      /^ *(?:<|\]\(mailto:|[,;|\t] *["']?)[^\s<>@"',;|]+@[^\s<>@"',;|]+\.[a-z]{2,}/i.test(after);
    if (!direct) {
      const next = /^ *[;|\t] *([^;|\t\r\n]+?) *[;|\t] *[^\s<>@;|]+@[^\s<>@;|]+\.[a-z]{2,}/i.exec(
        after,
      );
      if (
        !next ||
        !(
          legalForm.test(next[1]!) ||
          partnership.test(next[1]!) ||
          isGivenName(text.split(" ")[0]!.normalize("NFC"))
        )
      )
        continue;
    }
    matches.push({ start, end, text });
  }
  return matches;
};

// Human-readable component names share the displayName field with people.
// Require both terms to have infrastructure meanings.
const component =
  /^(?:application|background|build|cache|cluster|connection|database|debug|deployment|event|feature|file|http|job|message|network|process|query|request|resource|service|session|storage|system|traffic|access|audit|auth|error|memory|queue|task|thread|worker) (?:agent|broker|buffer|cache|client|config|console|controller|daemon|dispatcher|engine|filter|flag|gateway|handler|history|index|listener|loader|log|logger|manager|monitor|panel|pool|processor|queue|report|router|runner|scheduler|server|service|settings|status|store|task|toggle|tracker|viewer|worker)$/i;
const protectComponents = (config: ResolvedConfig) => {
  config.detectors = config.detectors.map((detector) => {
    if (detector.id !== "person") return detector;
    return {
      ...detector,
      accepts: (value: string, key: string) => {
        if (/^display_?name$/i.test(key) && component.test(value)) return false;
        if (
          /^(?:contact(?:_person)?|patient|employee|signatory|guest|beneficiary|attendee|passenger|physician)$/i.test(
            key,
          ) &&
          humanName.test(value) &&
          !technicalSuffix.test(value) &&
          !component.test(value)
        )
          return true;
        return detector.accepts?.(value, key) ?? true;
      },
    };
  });
};
const removeTechnicalLabels = (input: string, spans: Span[]) =>
  spans.filter((span) => {
    const left = input.slice(Math.max(0, span.start - 60), span.start);
    const right = input.slice(span.end, span.end + 60);
    if (
      /(?:full_?name|company|customer|recipient|person|employer)["']?\s*[:=]\s*["']?$/i.test(left)
    )
      return true;
    if (enumValue(left, span.text, right)) return false;
    if (/^(?:GET|HEAD|PUT|POST|DELETE|PATCH|OPTIONS)$/.test(span.text) && /^ +\//.test(right))
      return false;
    if (isAddressPrompt(left, span.text, right)) return false;
    const value =
      (left.match(/[\w-]+ $/)?.[0] ?? "") + span.text + (right.match(/^ [\w-]+/)?.[0] ?? "");
    return ![value, span.text].some((label) =>
      component.test(
        label.replace(/^(?:FAIL(?:ED)?|PASS(?:ED)?|SKIP(?:PED)?|ERROR|WARN|INFO|DEBUG) +/, ""),
      ),
    );
  });

const enumValue = (left: string, text: string, right: string) => {
  if (
    !/(?:^|[^\w])(?:state|status|phase|result|outcome|kind|level|mode)["']?[ \t]*[:=][ \t]*["']?[A-Z_]*$/i.test(
      left,
    )
  )
    return false;
  const word = (left.match(/[A-Z_]+$/)?.[0] ?? "") + text + (right.match(/^[A-Z_]+/)?.[0] ?? "");
  return /^(?:BLOCKED|CANCELED|CANCELLED|DONE|ENABLED|DISABLED|PENDING|QUEUED|FAILED|SKIPPED|SUCCESS|RUNNING|COMPLETED|STOPPED|RETRY|ERROR|OFFLINE|ONLINE|ACTIVE|INACTIVE|OPEN|CLOSED|UNKNOWN|CLIENT|SERVER|INTERNAL|EXTERNAL|DEBUG|WARN|INFO|FATAL|READ_ONLY|READ_WRITE)$/.test(
    word,
  );
};

const namedLiteral = (text: string) => {
  const first = text.split(/[ \t]/)[0]!.normalize("NFC");
  return (
    humanName.test(text) &&
    isGivenName(first) &&
    !isEverydayWord(first) &&
    !technicalSuffix.test(text) &&
    !legalForm.test(text) &&
    !component.test(text)
  );
};

const textNames = (input: string) => {
  const matches = [];
  for (const literal of input.matchAll(
    /(["'])([\p{L}\p{M}’'. -]{3,110})\\{0,3}\1(?!\s*(?:[:=]|=>))/dgu,
  )) {
    const text = literal[2]!;
    if (!namedLiteral(text)) continue;
    const [start, end] = literal.indices![2]!;
    matches.push({ start, end, text });
  }
  return matches;
};

const splitColumns = (spans: Span[]) =>
  spans.flatMap((span) => {
    if (!/[;|→←⇒]/u.test(span.text)) return [span];
    const parts = [];
    for (const piece of span.text.matchAll(/[^;|→←⇒]+/gu)) {
      const text = piece[0].trim();
      if (!text) continue;
      const start = span.start + piece.index + piece[0].indexOf(text);
      parts.push({ ...span, start, end: start + text.length, text });
    }
    return parts;
  });

// A model may start at the n of a newline escape. Keep each escape
// outside a replacement if its boundary would split the escape.
const preserveEscapes = (input: string, spans: Span[]) => {
  if (!input.includes("\\") || !/^\s*[[{]/.test(input)) return spans;
  const boundaries = new Map<number, { left: number; right: number }>();
  for (const escape of input.matchAll(/\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/g)) {
    const left = escape.index;
    const right = left + escape[0].length;
    for (let i = left + 1; i < right; i++) boundaries.set(i, { left, right });
  }
  return spans.flatMap((span) => {
    const start = boundaries.get(span.start)?.right ?? span.start;
    const end = boundaries.get(span.end)?.left ?? span.end;
    if (start >= end) return [];
    return [{ ...span, start, end, text: input.slice(start, end) }];
  });
};

const normalize = (input: string, spans: Span[]) =>
  preserveEscapes(
    input,
    removeTechnicalLabels(
      input,
      stackSyntax(
        input,
        splitColumns(spans).map((span) => trimContact(input, span)),
      ),
    ),
  );

const companyName = (text: string) =>
  legalForm.test(text) || partnership.test(text) || / (?:Group|Gruppe)$/u.test(text);
const personalLabel = (text: string) =>
  humanName.test(text) &&
  !technicalSuffix.test(text) &&
  !component.test(text) &&
  !companyName(text);

const assignments = (input: string, type: "person" | "org") => {
  const labels =
    /(?:^|[^\p{L}])(?:(?:re)?assigned to|delegated to|transferred to|forwarded to|responsible|assigned by|przypisano do|przydzielono do|przekazano do|zugewiesen an|weitergeleitet an|zuständig|on[-_ ]?call|assignee|attendee|reviewer)(?:[ \t]{0,8}[:=][ \t]{0,8}|[ \t]{1,8})(\p{L}[\p{L}\p{M}’'. -]{1,108}[\p{L}\p{M}])(?:[ \t]{1,16}[[(]([^\r\n\])]{2,130})[\])])?(?=[ \t]*(?:[.!?][ \t]*$|$|[|;,]))/dgimu;
  const matches = [];
  for (const hit of input.matchAll(labels)) {
    const person = hit[1]!;
    if (!personalLabel(person)) continue;
    const company = hit[2];
    const paired = company && companyName(company);
    if (!paired && !namedLiteral(person)) continue;
    if (type === "org" && !paired) continue;
    const index = type === "org" ? 2 : 1;
    const [start, end] = hit.indices![index]!;
    matches.push({ start, end, text: hit[index]! });
  }
  return matches;
};

const extendConfig = (config: ResolvedConfig) => {
  protectComponents(config);
  for (const type of ["person", "org"] as const) {
    config.detectors.push({
      id: "context-" + type,
      kind: "custom",
      type,
      label: "Contextual " + type,
      enabled: true,
      heuristic: true,
      match: (input: string) => {
        const matches = [
          ...quotedArguments(input, type),
          ...assignments(input, type),
          ...partyPairs(input, type),
          ...activity(input, type),
          ...transferValues(input, type),
        ];
        if (type === "org") return matches.concat(businessCells(input));
        return matches.concat(
          bracketSpeakers(input),
          mailboxContacts(input),
          contactBlocks(input),
          textNames(input),
          unquotedNames(input),
        );
      },
      generate: generators[type],
    });
  }
};

// A complete cell ending in a legal form is stronger evidence than one
// token inside the cell. Require corroboration for ambiguous joined surnames.
const businessCells = (input: string) => {
  const matches = [];
  const cells =
    /(?:^|[[(;|"=\t]|[ \t]')[ \t]{0,8}(\p{Lu}(?:[\p{L}\p{M}’., &-]|'(?=\p{L})){1,125}[\p{L}\p{M}.])(?=[ \t]{0,8}(?:$|\\?["']|[\]);|\t]|[→←]))/dgmu;
  for (const hit of input.matchAll(cells)) {
    const text = hit[1]!;
    if (!companyName(text) || component.test(text)) continue;
    const [start, end] = hit.indices![1]!;
    if (!legalForm.test(text)) {
      const near = input.slice(Math.max(start - 160, 0), end + 160);
      if (
        !/(?:[\w.+-]+@[\w.-]+\.|(?:employer|corporation|organization|company|business|seller|merchant|vendor|partner|supplier|client|customer)["']?\s*[:,=])/i.test(
          near,
        )
      )
        continue;
    }
    matches.push({ start, end, text });
  }
  return matches;
};

// Unquoted field scanners can stop after the given name. Take the rest
// only up to the next field, delimiter or line ending.
const unquotedNames = (input: string) => {
  const matches = [];
  const fields =
    /(?<![\p{L}\d_])((?:full|display|customer|billing|contact|recipient|legal|user)[_-]?name|on[-_]?call|assignee|attendee|reviewer|signatory|cn)[ \t]{0,8}[:=][ \t]{0,8}(\p{L}[\p{L}\p{M}’'. -]{1,108}?[\p{L}\p{M}])(?=[ \t]{0,8}(?:$|[;,|)\]}]|\w[\w.-]{0,64}=))/dgimu;
  for (const hit of input.matchAll(fields)) {
    const text = hit[2]!;
    if (
      /^(?:round robin|load balancing|fail over|not assigned|not available|no one|all users)$/i.test(
        text,
      )
    )
      continue;
    if (!personalLabel(text)) continue;
    if (
      /^cn$/i.test(hit[1]!) &&
      !/(?:\bdn:|[,;]\s*(?:ou?|dc)=|\bmail:)/i.test(
        input.slice(Math.max(0, hit.index - 80), hit.index + 256),
      )
    )
      continue;
    const [start, end] = hit.indices![2]!;
    matches.push({ start, end, text });
  }
  return matches;
};

const contactBlocks = (input: string) => {
  if (!input.includes("@")) return [];
  const matches = [];
  const block =
    /^[ \t]{0,8}(\p{L}[^\r\n]{2,100}?) *(?=\r?\n[ \t]{0,8}([^\r\n]{3,120}?) *\r?\n)/dgmu;
  for (const hit of input.matchAll(block)) {
    const text = hit[1]!;
    if (!personalLabel(text) || !companyName(hit[2]!)) continue;
    if (
      /^(?:best|kind|regards|warm|thanks?|many thanks|sincerely|mit freundlichen|liebe|beste|viele|pozdrawiam|z poważaniem|contact|welcome|customer|technical|reach|send)\b/iu.test(
        text,
      )
    )
      continue;
    const contact = input.slice(hit.indices![2]![1], hit.indices![2]![1] + 420);
    if (
      !/^(?:\r?\n[^\r\n]{0,160}){0,3}\r?\n[ \t]*(?:(?:e-?mail|mail)\s*:[ \t]*)?[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(
        contact,
      )
    )
      continue;
    const [start, end] = hit.indices![1]!;
    matches.push({ start, end, text });
  }
  return matches;
};

// Escaped line breaks hide frames from line-based filtering. A model
// span can cross a heading, so keep any neighboring payload eligible.
const stackSyntax = (input: string, spans: Span[]) => {
  if (!/(?:\bat\s|Unhandled|Uncaught|@@)/i.test(input)) return spans;
  const syntax =
    /(?:^|\\[rn])[ \t]*(?:(?:unhandled|uncaught)(?: +(?:promise|runtime|application|async))? +(?:exception|error|rejection)\b|at +(?:async +|new +)?[\w$.<>[\]/ #-]{1,160}\([^\r\n()]{1,256}:\d+(?::\d+)?\)|@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@)/gim;
  const ranges = Array.from(input.matchAll(syntax), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  if (!ranges.length) return spans;
  return spans.flatMap((span) =>
    subtract(ranges, span).flatMap((range) => {
      if (range.start === span.start && range.end === span.end) return [span];
      const raw = input.slice(range.start, range.end);
      const text = raw.replace(/^[\s:;,=-]+|[\s:;,=-]+$/g, "");
      if (!text) return [];
      const start = range.start + raw.indexOf(text);
      return [{ ...span, text, start, end: start + text.length }];
    }),
  );
};

// An explicit company and a full name are often separated by a
// directional marker or written together as "individual / company".
const partyPairs = (input: string, type: "person" | "org") => {
  const matches = [];
  const records =
    /(?:^|[:"'\]=])[ \t]{0,8}(\p{L}[\p{L}\p{M}’'., &-]{1,125}) +(?:→|->|\/) +(\p{L}[\p{L}\p{M}’'., &-]{1,125}?)(?= *(?:$|["';|([]))/dgmu;
  for (const hit of input.matchAll(records)) {
    const left = hit[1]!,
      right = hit[2]!;
    const leftCompany = companyName(left);
    const person = leftCompany ? right : left;
    const company = leftCompany ? left : right;
    if (!companyName(company) || !personalLabel(person)) continue;
    if (
      !legalForm.test(company) &&
      !namedLiteral(person) &&
      !/\d/.test(input.slice(hit.index + hit[0].length, hit.index + hit[0].length + 100))
    )
      continue;
    const index = leftCompany === (type === "org") ? 1 : 2;
    const [start, end] = hit.indices![index]!;
    matches.push({ start, end, text: hit[index]! });
  }
  return matches;
};

// Audit and mail logs often put an actor before a verb, without a field
// label. Require independent evidence elsewhere on the same line.
const activity = (input: string, type: "person" | "org") => {
  const matches = [];
  const actors =
    /^[ \t]{0,8}(?:>[ \t]{0,8}|\[[^\]\r\n]{1,60}\][ \t]{1,8})?(\p{L}[\p{L}\p{M}’'. -]{1,100}?) +(?:works?|joined|sent|wrote|opened|reported|replied|forwarded|arbeitet|schreibt|meldet|antwortet|pracuje|pisze|wysyła|zgłasza|odpowiada)\b([^\r\n]{1,250})/dgimu;
  for (const hit of input.matchAll(actors)) {
    const person = hit[1]!;
    if (!personalLabel(person)) continue;
    const rest = hit[2]!;
    const phrase =
      /(?:^| )(?:at|for|with|by|bei|mit|dla|w|z) +(\p{Lu}[\p{L}\p{M}’'., &-]{1,130}?)(?=[.!?](?:\s|$)|$)/du.exec(
        rest,
      );
    const paired = phrase && companyName(phrase[1]!);
    if (type === "person") {
      if (!paired && !/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(rest)) continue;
      const [start, end] = hit.indices![1]!;
      matches.push({ start, end, text: person });
    } else if (paired) {
      const start = hit.indices![2]![0] + phrase.indices![1]![0];
      matches.push({ start, end: start + phrase[1]!.length, text: phrase[1]! });
    }
  }
  return matches;
};

// Transfers may encode counterparties as two nested objects or as
// an escaped object. Require an organization in one side of the change.
const transferValues = (input: string, type: "person" | "org") => {
  const matches = [];
  const fields =
    /(?:^|[{\s,])(?:\\?")?(from|to|before|after|source|destination|sender|recipient|old|new)(?:\\?")?[ \t]{0,8}(?:[:=][ \t]{0,8})?(?:\{[ \t]{0,8}(?:\\?")?(?:label|title|name|displayName)(?:\\?")?[ \t]{0,8}[:=][ \t]{0,8})?\\?"([^"\\\r\n]{3,110})\\?"/dgiu;
  const roles = new Map([
    ["from", "to"],
    ["before", "after"],
    ["source", "destination"],
    ["sender", "recipient"],
    ["old", "new"],
  ]);
  let previous: RegExpExecArray | undefined;
  for (const field of input.matchAll(fields)) {
    const first = previous;
    previous = field;
    if (!first || roles.get(first[1]!.toLowerCase()) !== field[1]!.toLowerCase()) continue;
    if (
      !/^[\s},]{1,24}$/.test(
        input.slice(first.index + first[0].length, field.indices![1]![0]).replaceAll(/\\?"/g, ""),
      )
    )
      continue;
    const orgFirst = companyName(first[2]!);
    const person = orgFirst ? field : first;
    const company = orgFirst ? first : field;
    if (!personalLabel(person[2]!) || !companyName(company[2]!)) continue;
    if (
      !legalForm.test(company[2]!) &&
      /^[\p{L}]+-[\p{L}]+$/u.test(company[2]!) &&
      !namedLiteral(person[2]!) &&
      !(person[0].includes("{") && company[0].includes("{"))
    )
      continue;
    const hit = type === "org" ? company : person;
    const [start, end] = hit.indices![2]!;
    matches.push({ start, end, text: hit[2]! });
  }
  return matches;
};

// Address prompts can be tagged as part of the address. Suppress only
// label spans before an explicit separator with a numeric address nearby.
const isAddressPrompt = (left: string, text: string, right: string) => {
  if (!/^[\p{L} ]+$/u.test(text)) return false;
  const prefix = left.match(/\p{L}+ $/u)?.[0] ?? "";
  const suffix = right.match(/^ \p{L}+/u)?.[0] ?? "";
  if (!/^[ \t]*(?::|→|->)[^;\n]{0,50}\d/.test(right.slice(suffix.length))) return false;
  const prompt =
    /^(?:(?:new|old|previous|current|shipping|delivery|billing) (?:location|address|destination)|(?:neue[rns]?|alte[rns]?|aktuelle[rns]?) (?:adresse|standort|anschrift)|(?:now[ay]|star[ay]|aktualn[ay]) (?:lokalizacja|adres))$/iu;
  return prompt.test(text + suffix) || prompt.test(prefix + text + suffix);
};

// A display name can include the preceding instruction in a model
// prediction. Only trim it when the whole name precedes a mailbox.
const trimContact = (input: string, span: Span) => {
  if (span.type !== "person") return span;
  const label = /^(?:contact|notify|email|kontakt|benachrichtigen|powiadom) +/i.exec(span.text);
  if (!label || !/^ *<[^<>\s@]+@[^<>\s@]+>/.test(input.slice(span.end, span.end + 255)))
    return span;
  const text = span.text.slice(label[0].length);
  if (!personalLabel(text)) return span;
  return { ...span, text, start: span.start + label[0].length };
};

export const candidate: Candidate = {
  defaults: { addressFloor: 0.35, trigger: 0.9, ambiguity: 0.45, rescue: 0.4, nymFloor: 0.25 },
  build: (settings) => {
    const { config: context, filter } = nymPolicy();
    const config = resolveConfig(userConfig);
    config.detectors = config.detectors.map((detector) => {
      const other = context.detectors.find((item) => item.id === detector.id)!;
      if (detector.id === "person") return { ...detector, accepts: other.accepts };
      return detector.kind === "custom" ? other : detector;
    });
    config.detectors.push(context.detectors.find((item) => item.id === "record-person")!);
    extendConfig(config);
    return {
      config,
      select: (input, read) => {
        const primary = read("gliner").filter(
          (span) => span.type !== "address" || span.score >= settings.addressFloor!,
        );
        const confident = primary.some((span) => span.score >= settings.trigger!);
        // A confident primary span can sit next to a weak prediction for
        // another entity. Use the second model to resolve that uncertainty.
        const ambiguous = primary.some(
          (span) => span.score < settings.ambiguity! && /\p{L}/u.test(span.text),
        );
        if (confident && !ambiguous && primary.some((span) => span.type === "person"))
          return normalize(input, primary);
        const secondary = filter(cutoff(read("nym"), settings.nymFloor!));
        const rescue = confident
          ? secondary.filter(
              (span) =>
                span.score >= settings.rescue! &&
                (span.type === "person" || (ambiguous && /[\p{L}]{2,}/u.test(span.text))),
            )
          : secondary;
        return normalize(input, [...primary, ...rescue]);
      },
    };
  },
};
