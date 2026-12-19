import { printedStyle } from "../terminalStyle.ts";
import type { CustomDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const USERINFO = /:\/\/[^\s/@]*:$/;

// RFC 5321 allows 64 characters before the @. Without a bound, a base64 blob
// is rescanned from every position.
const ADDRESS =
  /[\p{L}\p{N}._%+-][\p{L}\p{M}\p{N}._%+'’-]{0,63}@(?:[\p{L}\p{N}][\p{L}\p{M}\p{N}-]*\.)+[\p{L}]{2,}/gu;
const styleEnd = new RegExp(printedStyle + "$");

// A printed color such as ESC[32m can supply the start of the local
// part. Require a complete style and a nonempty address after it.
const address = (input: string, match: RegExpExecArray) => {
  const text = match[0],
    start = match.index,
    end = start + text.length;
  const prefix = text.match(/^\d{0,3}m(?='?[\p{L}\p{N}._%+-])/u)?.[0];
  if (!prefix) return { text, start, end };
  const after = start + prefix.length;
  if (!styleEnd.test(input.slice(Math.max(0, after - 80), after))) return { text, start, end };
  const quoted = input[after] === "'" && input[end] === "'";
  const first = quoted ? after + 1 : after;
  return { text: input.slice(first, end), start: first, end };
};

export const email: CustomDetector = {
  id: "email",
  label: "Email address",
  type: "email",
  kind: "custom",
  enabled: true,
  match: (input) => Array.from(input.matchAll(ADDRESS), (match) => address(input, match)),
  keys: /^e?[-_]?mail(?:[-_]?address)?$|_e?mail$/i,
  // `scheme://user:pass@host` reads as the email `pass@host`. That span belongs
  // to url-credentials, which keeps the host readable; a plausibility check
  // only, so the tier stays structural.
  heuristic: true,
  validate: (_text, input, start) => !USERINFO.test(input.slice(Math.max(0, start - 256), start)),
  generate: generators.email,
};
