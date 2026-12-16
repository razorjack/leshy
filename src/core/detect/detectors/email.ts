import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const USERINFO = /:\/\/[^\s/@]*:$/;

export const email: StructuralDetector = {
  id: "email",
  label: "Email address",
  type: "email",
  kind: "structural",
  enabled: true,
  // RFC 5321 allows 64 characters before the @. Without a bound, a base64 blob
  // is rescanned from every position.
  match:
    /[\p{L}\p{N}._%+-][\p{L}\p{M}\p{N}._%+'’-]{0,63}@(?:[\p{L}\p{N}][\p{L}\p{M}\p{N}-]*\.)+[\p{L}]{2,}/gu,
  keys: /^e?[-_]?mail(?:[-_]?address)?$|_e?mail$/i,
  // `scheme://user:pass@host` reads as the email `pass@host`. That span belongs
  // to url-credentials, which keeps the host readable; a plausibility check
  // only, so the tier stays structural.
  heuristic: true,
  validate: (_text, input, start) => !USERINFO.test(input.slice(Math.max(0, start - 256), start)),
  generate: generators.email,
};
