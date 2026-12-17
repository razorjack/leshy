import type { PreserveRule } from "./types.ts";

/** Shared with resolve(), which drops pure-timestamp spans the model returns. */
export const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|\s?[+-]\d{2}:?\d{2})?)?$/;

// Loopback and unspecified IPv4 name the machine itself, not a peer. The IPv6
// forms are validated matches, which outrank preserve rules, so the ipv6
// validator rejects those itself.
const LOOPBACK = /^(?:127\.\d{1,3}\.\d{1,3}\.\d{1,3}|0\.0\.0\.0|localhost(?::\d+)?)$/;

// RFC 5737 TEST-NET ranges — Leshy's fake namespace for public IPv4s.
const TEST_NET = /^(?:192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/;

// RFC 2606 reserved TLD — Leshy's fake namespace for emails and hostnames.
const EXAMPLE_EMAIL = /^[a-z0-9._+-]+@[a-z0-9-]+\.example$/i;
const EXAMPLE_HOST = /^[a-z0-9.-]+\.example(?::\d+)?$/i;

// RFC 3849 documentation prefix — Leshy's fake namespace for IPv6.
const DOC_IPV6 = /^2001:0*db8:/i;

// Local administration alone is common on real devices. Reserve a narrow prefix.
const FAKE_MAC =
  /^(?:02([:-])4C\1(?:53\1)(?:[0-9A-F]{2}\1){2}[0-9A-F]{2}|024c\.?53[\da-f]{2}\.?[\da-f]{4})$/;

/**
 * Country-neutral preserve rules; a country pack contributes its own
 * (src/core/packs, adr/0008). `db-ids` and `timestamps` protect debugging value
 * (TIER.PRESERVE_RULE — a validated checksum still beats them). The `fake-*`
 * rules make scrubbing idempotent (TIER.PRESERVE_FAKE): Leshy's own fakes are
 * drawn from reserved namespaces no real value can occupy, so a second pass
 * recognises and keeps them. See docs/adr/0004-preserve-vs-redact.md.
 */
export const defaultPreserve: PreserveRule[] = [
  {
    // A session or CSRF id is a credential, not a database key: the negative
    // lookahead keeps `session_id` scrubbable while `user_id` stays readable.
    id: "db-ids",
    keys: /^(?!.*(?:session|csrf|xsrf|auth|token|secret|device|advertising|android|visitor|installation|identity|patient|employee|student|member|passport|medical_record|national|tax|insurance))(?:.*_)?(?:id|uuid|guid)$/i,
    match: /^(?:[\w]+|[a-z][\w-]*|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i,
    enabled: true,
  },
  {
    id: "grouped-ids",
    keys: /^(?:trace|order)_id$/i,
    match: /^\d+(?: +\d+)+$/,
    enabled: true,
  },
  {
    id: "timestamps",
    keys: /(?:^|_)(?:created|updated|deleted)_?(?:at|on)$|timestamp/i,
    match: TIMESTAMP,
    enabled: true,
  },
  {
    id: "loopback",
    match: LOOPBACK,
    enabled: true,
  },
  {
    id: "fake-email",
    isFake: (text) => EXAMPLE_EMAIL.test(text),
    enabled: true,
  },
  {
    id: "fake-hostname",
    isFake: (text) => EXAMPLE_HOST.test(text),
    enabled: true,
  },
  {
    id: "fake-ip",
    isFake: (text) => TEST_NET.test(text),
    enabled: true,
  },
  {
    id: "fake-ipv6",
    isFake: (text) => DOC_IPV6.test(text),
    enabled: true,
  },
  {
    id: "fake-mac",
    isFake: (text) => FAKE_MAC.test(text),
    enabled: true,
  },
];
