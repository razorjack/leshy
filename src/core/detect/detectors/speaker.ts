import { isDisplayName, isTechnicalLabel } from "../names.ts";
import type { CustomDetector, Span } from "../../types.ts";
import { isGivenName } from "../../generate/givenNames.ts";
import { generators } from "../../generate/generators.ts";
import { isEverydayWord } from "../everydayWords.ts";

type Hit = Pick<Span, "start" | "end" | "text">;

// `Piotr: hej`, `[10:24] Kasia: ok`, and the same inside a quoted message.
const TURN =
  /^([ \t>*-]*["']?(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?[ \t]+)?)(\p{Lu}[\p{Ll}\p{M}'’-]{1,24}):[ \t]+\S/u;

// One of these beside a name means a form or a header block, not a conversation.
const FIELD_WORD =
  /^(?:accept|account|action|address|amount|author|body|branch|cause|city|code|comment|connection|content|cookie|count|country|customer|date|description|details|duration|email|environment|error|event|expires|file|from|host|id|info|key|level|line|location|message|method|mode|name|note|notes|order|origin|output|path|phone|port|priority|query|reason|referer|request|response|result|role|server|source|state|status|step|subject|summary|time|title|to|total|type|url|user|value|version|warning)$/i;

interface Turn extends Hit {
  line: number;
}

const findTurns = (input: string, pattern: RegExp): Turn[] => {
  const turns: Turn[] = [];
  let offset = 0;
  for (const [line, text] of input.split("\n").entries()) {
    const match = pattern.exec(text);
    if (match) {
      const start = offset + match[1]!.length;
      turns.push({ line, start, end: start + match[2]!.length, text: match[2]! });
    }
    offset += text.length + 1;
  }
  return turns;
};

/** Runs of turns on neighbouring lines. */
const conversations = (turns: Turn[]): Turn[][] => {
  const blocks: Turn[][] = [];
  for (const turn of turns) {
    const block = blocks.at(-1);
    if (block && turn.line - block.at(-1)!.line === 1) block.push(turn);
    else blocks.push([turn]);
  }
  return blocks;
};

const isName = (turn: Turn): boolean =>
  isGivenName(turn.text) && !isEverydayWord(turn.text) && !FIELD_WORD.test(turn.text);

/**
 * A nickname such as Kasia is in no list, but a known name on the next line
 * shows that the labels are people.
 */
const speakersIn = (block: Turn[]): Turn[] => {
  const named = block.filter(isName);
  if (named.length === 0 || block.some((turn) => FIELD_WORD.test(turn.text))) return named;
  return block;
};

// Multi-word log headings resemble speakers. Require conversational
// punctuation or a clock and corroborate unfamiliar names with another turn.
const FULL_TURN =
  /(?:^|["'])[ \t]*(?:\p{Extended_Pictographic}\uFE0F?[ \t]+)?(\[?\d{1,2}:\d\d(?::\d\d)?\]?[ \t]+)?((\p{L}[\p{L}\p{M}'’-]{1,35})(?:[ \t]+\p{L}[\p{L}\p{M}'’-]{1,40}){1,3}):[ \t]+(?=\S)/dgmu;
const REPLY =
  /^[^\r\n]*\r?\n[ \t]*(?:\[?\d\d?:\d\d(?::\d\d)?\]?[ \t]+)?(?:support|agent|operator|customer|user|assistant|moderator|konsultant|klient|kunde|berater):[ \t]/iu;

const fullSpeakers = (input: string): Hit[] => {
  const turns: Hit[] = [];
  for (const match of input.matchAll(FULL_TURN)) {
    const clock = match[1];
    const text = match[2]!;
    const first = match[3]!.normalize("NFC");
    if (FIELD_WORD.test(first) || isTechnicalLabel(text)) continue;
    const message = match.index + match[0].length;
    const following = input.slice(message, message + 512);
    if (!clock && !/^[^\r\n]{1,200}[!?](?:\s|["']|$)/u.test(following)) continue;
    if (!REPLY.test(following) && (isEverydayWord(first) || !isGivenName(first))) continue;
    const [start, end] = match.indices![2]!;
    turns.push({ start, end, text });
  }
  return turns;
};

// IRC-style angle labels need another speaker on an adjacent line.
// A lone tag or a tag with an HTML attribute is weak evidence.
const ANGLE_TURN =
  /^([ \t]*(?:(?:\[[^\]\r\n]{1,60}\]|\d\d?:\d\d(?::\d\d)?)[ \t]+)?<)([\p{L}\p{M}\d_’'. -]{1,100})>[ \t]+\S/u;
const MARKUP =
  /^(?:button|option|input|form|textarea|video|audio|select|script|details|dialog|section|div|span|link|html|img|table|body|header|footer|p|a|label|style|title|nav|main|article|iframe)\b/i;
const ATTRIBUTE =
  /\b(?:disabled|hidden|autofocus|selected|checked|readonly|required|open|multiple)$/i;

const bracketSpeakers = (input: string): Turn[] => {
  if (!input.includes("<")) return [];
  const turns = findTurns(input, ANGLE_TURN);
  return conversations(turns).flatMap((block) => {
    if (!block.some((turn) => turn.text !== block[0]!.text)) return [];
    return block.filter(
      ({ text }) =>
        isDisplayName(text) &&
        !MARKUP.test(text) &&
        !ATTRIBUTE.test(text) &&
        !isTechnicalLabel(text),
    );
  });
};

/** A name that opens a chat line. The model drops these as field names. */
export const speaker: CustomDetector = {
  id: "speaker",
  label: "Person name in a chat",
  type: "person",
  kind: "custom",
  enabled: true,
  heuristic: true,
  match: (input) => [
    ...conversations(findTurns(input, TURN)).flatMap(speakersIn),
    ...bracketSpeakers(input),
    ...fullSpeakers(input),
  ],
  generate: generators.person,
};
