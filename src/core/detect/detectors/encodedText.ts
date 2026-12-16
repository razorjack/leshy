import type { CustomDetector, Span } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

type Hit = Pick<Span, "start" | "end" | "text">;

const BLOB =
  /(?<![A-Za-z0-9+/_-])(?:[A-Za-z0-9+/]{16,20000}|[A-Za-z0-9_-]{16,20000})={0,2}(?![A-Za-z0-9+/_-])/g;

const decodeText = (blob: string): string | undefined => {
  const base64 = blob.replace(/=+$/, "").replaceAll("-", "+").replaceAll("_", "/");
  if (base64.length % 4 === 1) return undefined;
  try {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    // Hashes, images and random ids decode to bytes that are not text.
    return /[^\P{C}\t\r\n]/u.test(text) ? undefined : text;
  } catch {
    return undefined;
  }
};

/** A field, a mailbox, a long number or a capitalised full name. */
const PERSONAL = /["']?[\p{L}_]\w*["']?\s*[:=]\s*\S|\S@\S+\.\S|\d{9}|\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+/u;

/**
 * Base64 that decodes to text. A reader, human or model, can decode it as
 * easily as Leshy, so the whole blob is replaced when its text looks like data
 * about someone. Binary payloads stay.
 */
export const encodedText: CustomDetector = {
  id: "encoded-text",
  label: "Base64 text",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) => {
    const hits: Hit[] = [];
    for (const blob of input.matchAll(BLOB)) {
      const text = decodeText(blob[0]);
      if (text === undefined || !PERSONAL.test(text)) continue;
      hits.push({ start: blob.index, end: blob.index + blob[0].length, text: blob[0] });
    }
    return hits;
  },
  generate: generators.secret,
};
