import type { CustomDetector, KeyDetector, StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { afterLabel } from "./labelled.ts";

// Candidates: "+" international form, or separator-grouped digit runs.
// The validator enforces plausible digit counts and rejects date/time shapes,
// the classic false positive in debugging output.
export const phone: StructuralDetector = {
  id: "phone",
  label: "Phone number",
  type: "phone",
  kind: "structural",
  enabled: true,
  match:
    /(?:(?<![\d/.-]|\d:)(?:\+\d{1,3}[ .\u00a0-]?)?(?:\(\d{1,4}\)[ .\u00a0-]?)?\d{2,4}(?:[ .\u00a0-]\d{2,8}){1,4}(?!\d|[./-]\d)|(?<![\d/.-])\+\d{7,15}(?!\d|[./-]\d))(?:[ \t]*(?:ext\.?|x|extension)[ :]*\d{1,6}\b)?/gi,
  keys: /phone|mobile|whatsapp|(?:^|_)(?:cell|gsm|tel(?:_?no)?|fax|msisdn(?:_\w+)?|callback|(?:contact|recipient|sender|caller|sms)_?(?:number|no))(?:_?(?:number|no))?$/i,
  // `mobile: "yes"` is a flag.
  accepts: (value) => !/^(?:yes|no|on|off|mobile|home|work|cell|true|false)$/i.test(value),
  // Digit counts and date/time shapes only make a candidate plausible, so a
  // match does not outrank preserve rules — a grouped `trace_id` stays put.
  heuristic: true,
  validate: (text, input, start) => {
    const main = text.split(/(?:ext|x)/i)[0]!;
    const digits = main.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) return false;
    if (/^\d{4}-\d{2}-\d{2}/.test(text)) return false;
    // The last digits of an object ID and a file mode form a
    // plausible phone number on a Git diff's index line.
    if (/^\d{3,4} (?:100644|100755|120000|160000)$/.test(text)) {
      const end = start + text.length;
      const line = input.slice(Math.max(0, start - 144), end + 1);
      if (/(?:^|[\r\n])index [a-f\d]{7,64}\.\.[a-f\d]{7,64} \d{6}[\r\n]?$/.test(line)) return false;
    }
    return !/\d:\d/.test(input.slice(Math.max(0, start - 1), start + text.length + 1));
  },
  generate: generators.phone,
};

/** `to`, `from` and `caller` hold many things; only a number makes them a phone. */
export const phoneParty: KeyDetector = {
  id: "phone-party",
  label: "Phone number of a sender or recipient",
  type: "phone",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:to|from|caller|callee|recipient|sender|destination|contact|number)$/i,
  accepts: (value, key) =>
    /^\+?\d[\d ().-]{7,18}\d$/.test(value) && (!/number$/i.test(key) || value.startsWith("+")),
  generate: generators.phone,
};

const CUE = String.raw`\b(?:(?:reach|call|text|ring)(?: \w+)? (?:at|on)|call(?:ed|ing)?|caller|text(?:ed)?|sms|ring|rang|dial(?:ed|ing)?|fax|contact|tel(?:ephone)?|phone|mobile|mobil|cell|callback|whatsapp|t[ée]l|number(?: is)?|(?:sms |message )?(?:sent|sending|delivered) to)\.?`;
// After a cue even a short or compact number is a phone. Four digits or fewer
// between separators keep dates and amounts out.
const NUMBER = String.raw`(?:\+|00)?\(?\d(?:[ ()./\u00a0-]{0,2}\d){6,14}(?![\d:]|[./-]\d)(?:[ \t]*(?:ext\.?|x|extension)[ :]*\d{1,6}\b)?`;
const LINK = /(?:\bwa\.me\/|\b(?:tel|sms|callto|whatsapp|sip):)(\+?\d{7,15})(?!\d)/dg;
const INTERNATIONAL = /(?<![\w.+/-])00[1-9]\d{8,13}(?![\w.]|-\d)/g;
const AREA_CODE = /(?<![\w(])\(\d{2,4}\)[ .-]?\d{3,4}[ .-]?\d{3,4}(?!\d)/g;
const TRUNK_ZERO = /(?<![\w.])\+\d{1,3}[ .-]?\(0\)[ .-]?\d(?:[ ./-]?\d){6,12}(?!\d)/g;

const isDate = (text: string): boolean =>
  /^(?:\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{2,4})/.test(text);

/** Numbers the surrounding text marks as a phone, whatever their layout. */
export const statedPhone: CustomDetector = {
  id: "stated-phone",
  label: "Phone number in text",
  type: "phone",
  kind: "custom",
  enabled: true,
  match: (input) => {
    const links = Array.from(input.matchAll(LINK), (match) => {
      const [start, end] = match.indices![1]!;
      return { start, end, text: match[1]! };
    });
    const shapes = [INTERNATIONAL, AREA_CODE, TRUNK_ZERO].flatMap((shape) =>
      Array.from(input.matchAll(shape), (match) => ({
        start: match.index,
        end: match.index + match[0].length,
        text: match[0],
      })),
    );
    const stated = afterLabel(input, CUE, NUMBER).filter((hit) => !isDate(hit.text));
    return [...links, ...shapes, ...stated];
  },
  generate: generators.phone,
};
