/**
 * Credential formats with a vendor prefix. The prefix stays on the fake, so the
 * reader still sees which service the key belongs to. Extend this list instead
 * of adding an entropy rule: hashes and ids look just as random.
 */
interface VendorKey {
  prefixes: string[];
  /** Regex source of what follows the prefix. */
  body: string;
}

const VENDOR_KEYS: VendorKey[] = [
  // The digit keeps CSS classes and slugs out.
  {
    prefixes: ["sk-ant-", "sk-proj-", "sk-svcacct-", "sk-or-v1-", "sk-"],
    body: "(?=[A-Za-z_-]*\\d)[A-Za-z0-9_-]{20,}",
  },
  { prefixes: ["github_pat_"], body: "[A-Za-z0-9_]{22,}" },
  { prefixes: ["ghp_", "gho_", "ghs_", "ghu_", "ghr_"], body: "[A-Za-z0-9]{36,}" },
  {
    prefixes: ["glpat-", "gldt-", "glrt-", "glcbt-", "glptt-", "gloas-", "glsoat-"],
    body: "[A-Za-z0-9_.-]{20,}",
  },
  {
    prefixes: ["sk_live_", "sk_test_", "pk_live_", "pk_test_", "rk_live_", "rk_test_"],
    body: "[A-Za-z0-9]{16,}",
  },
  { prefixes: ["whsec_"], body: "[A-Za-z0-9+/]{24,}" },
  { prefixes: ["AKIA", "ASIA"], body: "[0-9A-Z]{16}" },
  {
    prefixes: ["xoxb-", "xoxp-", "xoxa-", "xoxr-", "xoxs-", "xoxe.xoxp-", "xoxe-", "xapp-"],
    body: "[A-Za-z0-9-]{10,}",
  },
  { prefixes: ["AIza"], body: "[0-9A-Za-z_-]{35}" },
  { prefixes: ["ya29."], body: "[0-9A-Za-z_-]{20,}" },
  { prefixes: ["GOCSPX-"], body: "[0-9A-Za-z_-]{20,}" },
  { prefixes: ["npm_"], body: "[A-Za-z0-9]{36}" },
  { prefixes: ["pypi-"], body: "[A-Za-z0-9_-]{32,}" },
  { prefixes: ["rubygems_"], body: "[0-9a-f]{48}" },
  { prefixes: ["dckr_pat_", "dckr_oat_"], body: "[A-Za-z0-9_-]{20,}" },
  { prefixes: ["SG."], body: "[A-Za-z0-9_-]{16,}\\.[A-Za-z0-9_-]{16,}" },
  { prefixes: ["key-"], body: "[0-9a-f]{32}" },
  { prefixes: ["SK"], body: "[0-9a-f]{32}" },
  { prefixes: ["shpat_", "shpss_", "shpca_", "shppa_"], body: "[A-Za-z0-9]{32}" },
  { prefixes: ["dop_v1_", "doo_v1_", "dor_v1_"], body: "[0-9a-f]{64}" },
  { prefixes: ["hf_", "r8_", "gsk_", "nvapi-", "xai-", "pplx-"], body: "[A-Za-z0-9_-]{30,}" },
  { prefixes: ["hvs.", "hvb.", "hvr."], body: "[A-Za-z0-9_-]{20,}" },
  { prefixes: ["lin_api_", "lin_oauth_", "ntn_", "figd_"], body: "[A-Za-z0-9_-]{36,}" },
  { prefixes: ["ATATT3", "ATCTT3", "ATBB"], body: "[A-Za-z0-9_=-]{28,}" },
  { prefixes: ["sq0atp-", "sq0csp-"], body: "[A-Za-z0-9_-]{22,}" },
  { prefixes: ["sntrys_", "sntryu_"], body: "[A-Za-z0-9_=+/-]{40,}" },
  { prefixes: ["dapi"], body: "[0-9a-f]{32}" },
  { prefixes: ["PMAK-", "NRAK-"], body: "[A-Za-z0-9-]{24,}" },
  { prefixes: ["pscale_tkn_", "pscale_pw_", "tfp_", "sbp_"], body: "[A-Za-z0-9_-]{32,}" },
  { prefixes: ["pat-na1-", "pat-eu1-"], body: "[0-9a-f-]{36}" },
  { prefixes: ["AGE-SECRET-KEY-1"], body: "[A-Za-z0-9]{50,}" },
];

const escape = (prefix: string): string => prefix.replaceAll(".", "\\.");

const alternatives = VENDOR_KEYS.map(
  ({ prefixes, body }) => `(?:${prefixes.map(escape).join("|")})${body}`,
);

export const VENDOR_KEY = new RegExp(`(?<![A-Za-z0-9])(?:${alternatives.join("|")})`, "g");

/** Longest first, so `sk-ant-` wins over `sk-`. */
export const VENDOR_PREFIXES = VENDOR_KEYS.flatMap((vendor) => vendor.prefixes).sort(
  (left, right) => right.length - left.length,
);
