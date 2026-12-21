import { isUncasedPair, normalise } from "../generate/derive.ts";
import { isGivenName } from "../generate/givenNames.ts";
import { diagnosticText } from "./diagnosticText.ts";
import { tradingName } from "./companies.ts";
import { captionRanges, isProcessActor, isServiceLabel } from "./operational.ts";
import { intersects, sortMerged } from "./ranges.ts";
import type { NamePart, Span } from "../types.ts";
import { followsStyle } from "./terminalStyle.ts";
import { isEverydayWord } from "./everydayWords.ts";

/**
 * Other spellings of a value that was already detected: `Anna Nowak` as
 * `nowak_anna.pdf`, `AnnaNowak`, `Anny Nowak` or plain `Anna`, and a phone
 * number with different separators or without its country code.
 */

const PART = /\p{Lu}+(?![\p{Ll}\p{M}])|\p{Lu}?[\p{Ll}\p{M}]+|\p{Lo}+|\d+/gu;
const GAP = /^(?:[_\-.+]|%20|, ?|[ \t\u00a0]{1,3})?$/;
// "will may" is a sentence, "will_may" is a name.
const JOINED_GAP = /^(?:[_\-.+]|%20)?$/;
const SPACE = /^[ \t\u00a0]+$/;

const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .replace(/ø/g, "o")
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae");

interface Part {
  start: number;
  end: number;
  folded: string;
}

const splitParts = (text: string): Part[] =>
  Array.from(text.matchAll(PART), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
    folded: fold(match[0]),
  }));

/** A person, login or company already found, as the words it is made of. */
interface Identity {
  seed: Span;
  kind: "name" | "mailbox" | "compound";
  words: string[];
}

const ORG_FORM =
  /^(?:inc|llc|llp|ltd|corp|co|plc|gmbh|ag|kg|sa|sas|sarl|spa|srl|bv|nv|ab|sp|z|o|oo|spolka|group)$/;

const wordsOf = (text: string): string[] => splitParts(text).map((part) => part.folded);

const identityOf = (seed: Span): Identity | undefined => {
  if (seed.type === "person") {
    const words = wordsOf(seed.text).filter((word) => word.length >= 2 && !/\d/.test(word));
    return words.length >= 2 ? { seed, kind: "name", words } : undefined;
  }
  if (seed.type === "email") {
    const local = seed.text.slice(0, seed.text.indexOf("@")).split("+")[0]!;
    const words = wordsOf(local).filter((word) => word.length >= 3 && !/\d/.test(word));
    return words.length === 2 ? { seed, kind: "mailbox", words } : undefined;
  }
  if (seed.type === "username" || seed.type === "org") {
    const words = wordsOf(seed.text).filter((word) => seed.type !== "org" || !ORG_FORM.test(word));
    const distinctive = words.join("").length >= 6 && (words.length >= 2 || seed.type === "org");
    return distinctive ? { seed, kind: "compound", words } : undefined;
  }
  return undefined;
};

// Splitting identifiers turns GmbH into Gmb and H. Also index the
// complete business name before stripping individual suffix tokens.
const identityForms = (seed: Span): Identity[] => {
  const identity = identityOf(seed);
  const forms = identity ? [identity] : [];
  if (seed.type !== "org" || seed.source !== "key-context" || seed.text.length > 160) return forms;
  const words = wordsOf(tradingName(seed.text));
  // "User Group Ltd" leaves only "User" in the token-based index.
  if (
    words.length >= 2 &&
    words.join("").length >= 6 &&
    words.join(" ") !== identity?.words.join(" ")
  )
    forms.push({ seed, kind: "compound", words });
  return forms;
};

/** Case endings: `Piotra Chrzanowskiego` is `Piotr Chrzanowski`. */
const stemOf = (base: string): string => base.slice(0, Math.max(3, base.length - 2));

const isInflected = (word: string, base: string): boolean =>
  word.startsWith(stemOf(base)) && word.length >= base.length - 1 && word.length <= base.length + 4;

/** Every stem `word` may be an inflection of, longest first. */
const possibleStems = (word: string): string[] => {
  const stems: string[] = [];
  for (let length = word.length; length >= Math.max(3, word.length - 6); length--)
    stems.push(word.slice(0, length));
  return stems;
};

/** One order of an identity's words: `first last`, or `last first`. */
interface Form {
  identity: Identity;
  words: string[];
  reversed: boolean;
}

interface Lone {
  identity: Identity;
  word: string;
  part: NamePart;
}

interface Addressed {
  seed: Span;
  part: "first" | "last";
  shared: boolean;
}

const addAddressed = (
  names: Map<string, Addressed>,
  word: string,
  seed: Span,
  part: Addressed["part"],
) => {
  const prior = names.get(word);
  if (!prior) names.set(word, { seed, part, shared: false });
  else if (
    prior.part !== part ||
    normalise(prior.seed.text, "person") !== normalise(seed.text, "person")
  )
    prior.shared = true;
};

/**
 * Lookups keyed by whole words, so a paste with thousands of people costs one
 * lookup per word instead of one comparison per person.
 */
interface Index {
  /** By the first two words, or by the only one. */
  forms: Map<string, Form[]>;
  stems: Map<string, Form[]>;
  firstStems: Set<string>;
  glued: Map<string, Form>;
  logins: Map<string, Identity>;
  addressed: Map<string, Addressed>;
  lone: Map<string, Lone>;
  loneStems: Map<string, Lone>;
}

const MIN_SURNAME_LOGIN = 4;
const MIN_INFLECTED = 6;

// People whose names start alike share a bucket. The cap keeps an export with
// thousands of near-identical names linear.
const MAX_BUCKET = 50;

const addForm = (forms: Map<string, Form[]>, key: string, form: Form): void => {
  const bucket = forms.get(key);
  if (!bucket) forms.set(key, [form]);
  else if (bucket.length < MAX_BUCKET) bucket.push(form);
};

const addOnce = <Value>(map: Map<string, Value>, key: string, value: Value): void => {
  if (!map.has(key)) map.set(key, value);
};

/** `last first` as well as `first last`; companies and logins keep their order. */
const formsOf = (identity: Identity): Form[] => {
  const inOrder = { identity, words: identity.words, reversed: false };
  if (identity.kind === "compound") return [inOrder];
  const reversed = [identity.words.at(-1)!, ...identity.words.slice(0, -1)];
  return [inOrder, { identity, words: reversed, reversed: true }];
};

const addPerson = (index: Index, identity: Identity): void => {
  const first = identity.words[0]!;
  const surname = identity.words.at(-1)!;
  if (surname.length >= MIN_SURNAME_LOGIN)
    addOnce(index.logins, first.charAt(0) + surname, identity);
  if (identity.kind !== "name") return;
  if (!isEverydayWord(first)) addOnce(index.lone, first, { identity, word: first, part: "first" });
  else if (identity.seed.source === "key-context" && isGivenName(first)) {
    addAddressed(index.addressed, first, identity.seed, "first");
  }
  if (isEverydayWord(surname)) return;
  const lone: Lone = { identity, word: surname, part: "last" };
  addOnce(index.lone, surname, lone);
  if (surname.length >= MIN_INFLECTED) addOnce(index.loneStems, stemOf(surname), lone);
};

const buildIndex = (identities: Identity[]): Index => {
  const index: Index = {
    forms: new Map(),
    stems: new Map(),
    firstStems: new Set(),
    glued: new Map(),
    logins: new Map(),
    addressed: new Map(),
    lone: new Map(),
    loneStems: new Map(),
  };
  for (const identity of identities) {
    for (const form of formsOf(identity)) {
      addForm(index.forms, form.words.slice(0, 2).join(" "), form);
      addOnce(index.glued, form.words.join(""), form);
      if (identity.kind === "compound") continue;
      const [first, second] = form.words.map(stemOf);
      addForm(index.stems, `${first} ${second}`, form);
      index.firstStems.add(first!);
    }
    if (identity.kind !== "compound") addPerson(index, identity);
  }
  return index;
};

const TECHNICAL_WORD = /^(?:admin|client|server|service|system|user|test|data|default)$/;

// A company such as "System Service LLC" can sign a message with
// its short name. Require an organization field and both exact words.
const isTradingLabel = ({ identity, words }: Form) =>
  identity.seed.type === "org" &&
  identity.seed.source === "key-context" &&
  words.length === 2 &&
  (isServiceLabel(words.join(" ")) || words.every((word) => TECHNICAL_WORD.test(word)));

/** Whether the parts from position on spell the identity's words in order. */
const spelledAt = (input: string, parts: Part[], position: number, form: Form): boolean => {
  const { words } = form;
  const common = words.every(isEverydayWord);
  const company = common && isTradingLabel(form);
  const allowedGap = common ? JOINED_GAP : GAP;
  let spaced = true;
  let exact = true;
  for (let offset = 0; offset < words.length; offset++) {
    const part = parts[position + offset];
    if (!part) return false;
    const word = words[offset]!;
    if (part.folded !== word) exact = false;
    if (part.folded !== word && !isInflected(part.folded, word)) return false;
    if (offset === 0) continue;
    const gap = input.slice(parts[position + offset - 1]!.end, part.start);
    if (!allowedGap.test(gap) && !(company && SPACE.test(gap))) return false;
    spaced &&= SPACE.test(gap);
  }
  return exact || (!common && spaced);
};

const namePartAt = (position: number, form: Form): NamePart => {
  const count = form.words.length;
  const index = form.reversed ? (position + 1) % count : position;
  if (index === 0) return "first";
  return index === count - 1 ? "last" : "middle";
};

const spanAt = (input: string, seed: Span, start: number, end: number): Span => ({
  ...seed,
  start,
  end,
  text: input.slice(start, end),
});

const namePartSpan = (input: string, seed: Span, range: Part, part: NamePart): Span => ({
  ...spanAt(input, seed, range.start, range.end),
  type: part === "login" ? "username" : "person",
  detector: part === "login" ? "username" : "person",
  name: { of: seed.text, part },
});

const candidateForms = (index: Index, part: Part, next: Part | undefined): Form[] => {
  const pair = next ? `${part.folded} ${next.folded}` : part.folded;
  const exact = [...(index.forms.get(pair) ?? []), ...(index.forms.get(part.folded) ?? [])];
  if (exact.length > 0 || !next) return exact;
  return possibleStems(part.folded)
    .filter((stem) => index.firstStems.has(stem))
    .flatMap((first) =>
      possibleStems(next.folded).flatMap((second) => index.stems.get(`${first} ${second}`) ?? []),
    );
};

// A model span can start on the final m of an SGR command. Terminal
// projection drops it from the whole name. Only give the same owner to
// a complete styled repeat, never to a surname or login in isolation.
const projectedOwner = (input: string, seed: Span, first: Part, last: Part) => {
  if (
    seed.type !== "person" ||
    seed.source !== "semantic" ||
    !seed.text.startsWith("m") ||
    last.end - first.start !== seed.text.length - 1 ||
    !followsStyle(input, seed.start + 1) ||
    !followsStyle(input, first.start) ||
    input.slice(first.start, last.end) !== seed.text.slice(1)
  )
    return seed;
  return { ...seed, start: seed.start + 1, text: seed.text.slice(1) };
};

const compoundsAt = (input: string, parts: Part[], position: number, index: Index): Span[] => {
  const candidates = candidateForms(index, parts[position]!, parts[position + 1]);
  const form = candidates.find((candidate) => spelledAt(input, parts, position, candidate));
  if (!form) return [];
  const { seed, kind } = form.identity;
  const matched = parts.slice(position, position + form.words.length);
  if (kind === "compound") return [spanAt(input, seed, matched[0]!.start, matched.at(-1)!.end)];
  const owner = form.reversed ? seed : projectedOwner(input, seed, matched[0]!, matched.at(-1)!);
  return matched.map((range, offset) =>
    namePartSpan(input, owner, range, namePartAt(offset, form)),
  );
};

/** `annanowak`: one lowercase run that holds the whole name. */
const gluedAt = (input: string, part: Part, index: Index): Span[] => {
  const form = index.glued.get(part.folded);
  if (!form || part.end - part.start !== part.folded.length) return [];
  const { seed, kind } = form.identity;
  if (kind === "compound") return [spanAt(input, seed, part.start, part.end)];
  let start = part.start;
  return form.words.map((word, offset) => {
    const range = { start, end: start + word.length, folded: word };
    start = range.end;
    return namePartSpan(input, seed, range, namePartAt(offset, form));
  });
};

const isInCode = (input: string, part: Pick<Part, "start" | "end">): boolean => {
  const before = input.slice(Math.max(0, part.start - 2), part.start);
  const after = input.slice(part.end, part.end + 2);
  if (before.endsWith("/") && after.startsWith("/")) return false;
  return (
    /[\p{L}\p{N}_$@\\/]$|[\p{L}\p{N}][.-]$|::$/u.test(before) ||
    /^[\p{L}\p{N}_(=@\\/]|^[-.:][\p{L}\p{N}:]/u.test(after)
  );
};

// A declared first name can also be a month, verb or service. Limit
// these matches to direct thanks and reports of personal contact.
const CONTACT =
  /\b(?:ask(?:ed)?|contact(?:ed)?|(?:spoke|speak|talk|talked) (?:to|with)|tell|told|messaged|notified|notify)[ \t]+$/i;
const isAddressed = (input: string, part: Pick<Part, "start" | "end">): boolean => {
  const before = input.slice(Math.max(0, part.start - 48), part.start);
  const after = input.slice(part.end, part.end + 30);
  const end = /^[!,.?]|^[ \t]*[\r\n]/.test(after) || part.end === input.length;
  if (/\b(?:thanks|thank you),?[ \t]+$/i.test(before)) return end;
  return (
    CONTACT.test(before) &&
    (end ||
      /^[ \t]+(?:to|if|about|when|who|whether|again|before|after|today|yesterday|tomorrow)\b/i.test(
        after,
      ))
  );
};

const addressedSpan = (input: string, part: Part, alias: Addressed) => {
  // A shared reference identifies no single owner. Derive a separate fake.
  if (alias.shared) return spanAt(input, alias.seed, part.start, part.end);
  return namePartSpan(input, alias.seed, part, alias.part);
};

// The identifier splitter separates some vowel marks from their letters.
// Index complete uncased components without removing diacritics.
export const uncasedReferences = (input: string, seeds: Span[]): Span[] => {
  const names = new Map<string, Addressed>();
  for (const seed of seeds) {
    if (seed.type !== "person" || seed.source !== "key-context") continue;
    const words = seed.text.normalize("NFC").split(/[ \t]+/);
    if (!isUncasedPair(words)) continue;
    addAddressed(names, words[0], seed, "first");
    addAddressed(names, words[1], seed, "last");
  }
  if (!names.size) return [];
  const variants: Span[] = [];
  for (const match of input.matchAll(/\p{Lo}[\p{Lo}\p{M}]*/gu)) {
    const folded = match[0].normalize("NFC");
    const alias = names.get(folded);
    if (!alias) continue;
    const part = { start: match.index, end: match.index + match[0].length, folded };
    if (!isInCode(input, part) && isAddressed(input, part))
      variants.push(addressedSpan(input, part, alias));
  }
  return variants;
};

// A model may already have covered the exact word. Gap filling then has
// nothing to add, but the explicit reference still identifies the person.
export const linkReferences = (spans: Span[], references: Span[]): Span[] => {
  if (!references.length) return spans;
  const byStart = new Map(references.map((reference) => [reference.start, reference]));
  return spans.map((span) => {
    if (span.type !== "person" || span.source !== "semantic" || span.validated) return span;
    const reference = byStart.get(span.start);
    if (!reference?.name || reference.end !== span.end) return span;
    return { ...span, name: reference.name };
  });
};

// Both passes visit spans in source order. Count separators in disjoint
// slices so a long paste with many references takes one scan per pass.
const located = (input: string, spans: Span[]) => {
  let line = 0,
    paragraph = 0,
    cursor = 0;
  return spans.map((span) => {
    const gap = input.slice(cursor, span.start);
    line += gap.match(/\n/g)?.length ?? 0;
    paragraph += gap.match(/\n[ \t\r]*\n/g)?.length ?? 0;
    cursor = span.start;
    return { span, line, paragraph };
  });
};

const declaredOwners = (input: string, declarations: Span[]) => {
  const lines = new Map<string, Addressed>();
  const paragraphs = new Map<string, Addressed>();
  for (const { span, line, paragraph } of located(input, declarations)) {
    const words = normalise(span.text, "person").split(" ");
    if (words.length !== 2 || !words.every((word) => /^\p{L}[\p{L}\p{M}]*$/u.test(word))) continue;
    for (const [index, word] of words.entries()) {
      const part = index === 0 ? "first" : "last";
      addAddressed(lines, line + ":" + word, span, part);
      addAddressed(paragraphs, paragraph + ":" + word, span, part);
    }
  }
  return { lines, paragraphs };
};

// Correct only the owner of a whole word already proposed as a repeat.
// A direct address can refer to a different person in the same paste.
export const localContacts = (input: string, spans: Span[], seeds: Span[], repeats: Span[]) => {
  const proposed = new Map<number, Span>();
  for (const repeat of repeats) {
    if (
      repeat.type === "person" &&
      repeat.name &&
      isAddressed(input, repeat) &&
      !isInCode(input, repeat)
    )
      proposed.set(repeat.start, repeat);
  }
  if (!proposed.size) return spans;
  const declarations = seeds.filter(
    (span) => span.type === "person" && span.source === "key-context",
  );
  if (!declarations.length) return spans;
  const { lines, paragraphs } = declaredOwners(input, declarations);
  return located(input, spans).map(({ span, line, paragraph }) => {
    if (span.detector !== "person" || span.type !== "person" || span.validated) return span;
    const match = proposed.get(span.start);
    if (!match || match.end !== span.end) return span;
    const word = normalise(span.text, "person");
    const owner = lines.get(line + ":" + word) ?? paragraphs.get(paragraph + ":" + word);
    if (
      !owner ||
      owner.shared ||
      owner.part !== match.name?.part ||
      owner.seed.text === span.name?.of
    )
      return span;
    return { ...span, name: { of: owner.seed.text, part: owner.part } };
  });
};

const loneName = (index: Index, part: Part, capitalised: boolean) => {
  const exact = index.lone.get(part.folded);
  if (exact || !capitalised) return exact;
  return possibleStems(part.folded)
    .map((stem) => index.loneStems.get(stem))
    .find((candidate) => candidate && isInflected(part.folded, candidate.word));
};

/** A first name or surname on its own, as a whole word outside code syntax. */
const loneAt = (input: string, part: Part, index: Index): Span[] => {
  const capitalised = /^\p{Lu}/u.test(input[part.start]!);
  const lone = loneName(index, part, capitalised);
  const addressed = capitalised ? index.addressed.get(part.folded) : undefined;
  if (!lone && !addressed) return [];
  if (part.folded.length < (capitalised ? 3 : 4) || isInCode(input, part)) return [];
  if (lone) return [namePartSpan(input, lone.identity.seed, part, lone.part)];
  if (!addressed || !isAddressed(input, part)) return [];
  return [addressedSpan(input, part, addressed)];
};

/** `mnowak`, the usual login for Maria Nowak. */
const loginAt = (input: string, part: Part, index: Index): Span[] => {
  const identity = index.logins.get(part.folded);
  return identity ? [namePartSpan(input, identity.seed, part, "login")] : [];
};

const identityVariants = (input: string, seeds: Span[], processEnds: Set<number>): Span[] => {
  const identities = seeds.flatMap(identityForms);
  if (identities.length === 0) return [];
  const index = buildIndex(identities);
  const captions = index.lone.size ? sortMerged(captionRanges(input)) : [];
  const fixed = index.lone.size ? diagnosticText(input) : [];
  const parts = splitParts(input);
  const variants: Span[] = [];
  for (const [position, part] of parts.entries()) {
    variants.push(
      ...compoundsAt(input, parts, position, index),
      ...gluedAt(input, part, index),
      ...loginAt(input, part, index),
    );
    // A surname can match one word of a caption or service name. Retain
    // complete name matches, including reversed and inflected forms.
    if (intersects(fixed, part)) continue;
    const single = loneAt(input, part, index);
    if (
      single[0]?.name?.part === "last" &&
      (intersects(captions, part) || processEnds.has(part.end) || isProcessActor(input, part))
    )
      continue;
    variants.push(...single);
  }
  return variants;
};

const NUMBER = /(?<![\d.])\+?\d(?:[ ()./\u00a0-]{0,2}\d){6,18}(?!\d)/g;
const NUMERIC = new Set(["phone", "ssn", "pesel", "iban", "credit-card", "account"]);
const SHARED_DIGITS = 7;
const MAX_PREFIX = 4;

/** The same digits in another layout, with or without a country code. */
const numberVariants = (input: string, seeds: Span[]): Span[] => {
  const bySuffix = new Map<string, Array<{ digits: string; seed: Span }>>();
  for (const seed of seeds) {
    const digits = seed.text.replace(/\D/g, "");
    if (!NUMERIC.has(seed.type) || digits.length < SHARED_DIGITS) continue;
    const suffix = digits.slice(-SHARED_DIGITS);
    bySuffix.set(suffix, [...(bySuffix.get(suffix) ?? []), { digits, seed }]);
  }
  if (bySuffix.size === 0) return [];

  const variants: Span[] = [];
  for (const match of input.matchAll(NUMBER)) {
    const digits = match[0].replace(/\D/g, "");
    const known = bySuffix.get(digits.slice(-SHARED_DIGITS))?.find((candidate) => {
      if (candidate.digits === digits) return true;
      const [shorter, longer] = [candidate.digits, digits].sort((a, b) => a.length - b.length);
      const extra = longer!.length - shorter!.length;
      return candidate.seed.type === "phone" && extra <= MAX_PREFIX && longer!.endsWith(shorter!);
    });
    if (!known || match[0] === known.seed.text) continue;
    const end = match.index + match[0].length;
    variants.push({ ...known.seed, start: match.index, end, text: match[0] });
  }
  return variants;
};

export const findVariants = (input: string, seeds: Span[], processEnds: Set<number>): Span[] => [
  ...identityVariants(input, seeds, processEnds),
  ...numberVariants(input, seeds),
];
