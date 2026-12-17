import type { EntityType, GenerateContext, LocaleSetting, Span } from "../types.ts";
import { deriveSeed, nameTokens, normalise } from "./derive.ts";
import { localeFor } from "./faker.ts";

/**
 * Synchronous mixer for sub-scope draws such as an email's domain. It takes the
 * SHA-256-derived seed, never a source value or the salt: 32 bits of state are
 * few enough to enumerate, so a salt mixed in here could be bypassed (adr/0002).
 */
const hash32 = (str: string): number => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
};

/** Seeds already derived in this run, keyed by scope + identity. */
export type SeedCache = Map<string, number>;

/** The part of a value that can name a person: a mailbox without its domain. */
const identityOf = (original: string): string => {
  const at = original.lastIndexOf("@");
  return at > 0 ? original.slice(0, at) : original;
};

/**
 * Builds the per-span derivation context. `personSeed` is span-independent
 * (keyed only on salt + name tokens) so a person name and an email local part
 * sharing tokens derive one identity (adr/0002 linked identities).
 *
 * `retry` reseeds every derivation on a collision or charset violation
 * (adr/0002): the engine bumps it until the fake is free. It changes personSeed
 * too, so even person/email fakes make progress — at the cost of breaking their
 * linkage for that one colliding value (an accepted collision consequence).
 *
 * `cache` skips the SHA-256 round trip for a value already seen in the run: a
 * log repeats the same IP thousands of times, and the seed is the same each time.
 */
export interface MakeContextOptions {
  original: string;
  type: EntityType;
  name?: Span["name"];
  salt: string;
  locale?: LocaleSetting;
  retry?: number;
  cache?: SeedCache;
}

export const makeContext = async ({
  original,
  type,
  name,
  salt,
  locale = "auto",
  retry = 0,
  cache,
}: MakeContextOptions): Promise<GenerateContext> => {
  const normalized = normalise(original, type);
  const tag = retry > 0 ? `:retry:${retry}` : "";
  const personTokens = nameTokens(identityOf(name?.of ?? original));
  const personKey = personTokens?.join(" ") ?? normalized;

  const cachedSeed = async (scope: string, key: string): Promise<number> => {
    const cacheKey = `${scope}\0${key}`;
    const cached = cache?.get(cacheKey);
    if (cached !== undefined) return cached;
    const derived = await deriveSeed(salt, scope, key);
    cache?.set(cacheKey, derived);
    return derived;
  };
  const seed = await cachedSeed(`${type}${tag}`, normalized);
  const personSeed = await cachedSeed(`linked-person${tag}`, personKey);

  return {
    original,
    normalized,
    seed,
    personTokens,
    personSeed,
    namePart: name?.part,
    seedFor: (scope) => hash32(`${seed}:${scope}`),
    localeFor: (hint) => (locale === "auto" ? localeFor(hint ?? original) : locale),
  };
};
