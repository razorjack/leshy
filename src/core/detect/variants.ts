import type { NamePart, Span } from "../types.ts";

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

// Given names and surnames that are also everyday or technical words. Alone
// they are left to the model, which reads the sentence around them.
const AMBIGUOUS = new Set(
  "will mark grace rose hope faith frank bill page grant chase summer april august june may art dean major price case long young king brown green white black gray grey bush cook baker miller mason carter cooper taylor smith field fields hill wood woods stone banks bond booth cash child church cross day diamond dollar fox gold good hall hardy head holiday house hunt hunter james joy lane law little love marsh max mercy miles moon morning nice noble north olive park parks pace penny pepper piper pope power powers queen ray read reason rich ridge river rivers robin rock rob rush sage sharp short silver sky small snow son south spring star steel storm strong sun swift tab wall ward ware waters wave way weeks wells west wild winter wise wolf worth root user admin test demo null info data table service client server default system core main node react ruby rails java python swift docker jenkins salem alter chance christian dick drew early ford gene gay guy hank harry jack jean jerry jimmy john josh ken lance lee mike nick pat pierce randy skip sandy sue ted terry tony trace victor wade van von der den del las los".split(
    " ",
  ),
);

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
  if (!AMBIGUOUS.has(first)) addOnce(index.lone, first, { identity, word: first, part: "first" });
  if (AMBIGUOUS.has(surname)) return;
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

/** Whether the parts from `position` on spell `words` in order. */
const spelledAt = (input: string, parts: Part[], position: number, words: string[]): boolean => {
  const allowedGap = words.every((word) => AMBIGUOUS.has(word)) ? JOINED_GAP : GAP;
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
    if (!allowedGap.test(gap)) return false;
    spaced &&= SPACE.test(gap);
  }
  return exact || spaced;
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

const compoundsAt = (input: string, parts: Part[], position: number, index: Index): Span[] => {
  const candidates = candidateForms(index, parts[position]!, parts[position + 1]);
  const form = candidates.find(({ words }) => spelledAt(input, parts, position, words));
  if (!form) return [];
  const { seed, kind } = form.identity;
  const matched = parts.slice(position, position + form.words.length);
  if (kind === "compound") return [spanAt(input, seed, matched[0]!.start, matched.at(-1)!.end)];
  return matched.map((range, offset) => namePartSpan(input, seed, range, namePartAt(offset, form)));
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

const isInCode = (input: string, part: Part): boolean => {
  const before = input.slice(Math.max(0, part.start - 2), part.start);
  const after = input.slice(part.end, part.end + 2);
  if (before.endsWith("/") && after.startsWith("/")) return false;
  return (
    /[\p{L}\p{N}_$@\\/]$|[\p{L}\p{N}][.-]$|::$/u.test(before) ||
    /^[\p{L}\p{N}_(=@\\/]|^[-.:][\p{L}\p{N}:]/u.test(after)
  );
};

/** A first name or surname on its own, as a whole word outside code syntax. */
const loneAt = (input: string, part: Part, index: Index): Span[] => {
  const capitalised = /^\p{Lu}/u.test(input[part.start]!);
  let lone = index.lone.get(part.folded);
  if (!lone && capitalised) {
    lone = possibleStems(part.folded)
      .map((stem) => index.loneStems.get(stem))
      .find((candidate) => candidate && isInflected(part.folded, candidate.word));
  }
  if (!lone || part.folded.length < (capitalised ? 3 : 4) || isInCode(input, part)) return [];
  return [namePartSpan(input, lone.identity.seed, part, lone.part)];
};

/** `mnowak`, the usual login for Maria Nowak. */
const loginAt = (input: string, part: Part, index: Index): Span[] => {
  const identity = index.logins.get(part.folded);
  return identity ? [namePartSpan(input, identity.seed, part, "login")] : [];
};

const identityVariants = (input: string, seeds: Span[]): Span[] => {
  const identities = seeds.flatMap((seed) => identityOf(seed) ?? []);
  if (identities.length === 0) return [];
  const index = buildIndex(identities);
  const parts = splitParts(input);
  const variants: Span[] = [];
  for (const [position, part] of parts.entries()) {
    variants.push(
      ...compoundsAt(input, parts, position, index),
      ...gluedAt(input, part, index),
      ...loginAt(input, part, index),
      ...loneAt(input, part, index),
    );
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

export const findVariants = (input: string, seeds: Span[]): Span[] => [
  ...identityVariants(input, seeds),
  ...numberVariants(input, seeds),
];
