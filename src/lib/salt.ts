/**
 * Leshy's source is public, so a salt that ships with it would let anyone hash
 * guesses and compare them with a scrubbed document: a birth date has about
 * 25,000 candidates. Every install therefore draws its own (adr/0002).
 */
export const randomSalt = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
};
