import type { CustomDetector, KeyDetector, Span, StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

/**
 * Credential material: passwords, auth headers, cookies, session and CSRF
 * tokens, URL userinfo, private keys. All share `type: 'secret'` — the fake is
 * opaque either way, and one type means one derivation, so the same password
 * seen under two different keys maps to one fake.
 *
 * Header and URL forms need a capture group (the scheme word and the host must
 * survive), which is what `kind: 'custom'` is for: `match` returns the span,
 * not the whole hit.
 */

type Hit = Pick<Span, "start" | "end" | "text">;

// Mirrors the key-context scanner's own guard: a bare literal is not a secret.
const LITERAL = /^(?:null|nil|true|false|undefined|none|\*+|x+|redacted|hidden)$/i;

/** Spans the last capture group, which every pattern here ends on. */
const tail = (input: string, pattern: RegExp): Hit[] => {
  const hits: Hit[] = [];
  for (const match of input.matchAll(pattern)) {
    const text = match[match.length - 1];
    if (text === undefined || text === "" || LITERAL.test(text)) continue;
    const end = match.index + match[0].length;
    hits.push({ start: end - text.length, end, text });
  }
  return hits;
};

export const password: KeyDetector = {
  id: "password",
  label: "Password",
  type: "secret",
  kind: "key",
  enabled: true,
  keys: /pass(?:word|phrase|wd|code)|(?:^|_)(?:pwd(?:$|_)|pass$)/i,
  // `pass: 34` counts passing tests.
  accepts: (value, key) => !/(?:^|_)pass$/i.test(key) || !/^\d{1,3}$/.test(value),
  generate: generators.secret,
};

const SECRET_KEY =
  /secret|tokens?(?:_?(?:hash|digest))?$|credentials?$|(?:^|_)(?:access|private|signing|signature|encryption|decryption|master|account|shared|service|deploy|license|webhook)_?key$|(?:^|_)security_answer$|(?:recovery|backup)_?codes?$/i;
const ONE_TIME_CODE =
  /(?:^|_)(?:pin|otp|totp)$|(?:^|_)(?:otp|mfa|2fa|tfa|sms|verification|confirmation|activation|login|auth|access)_?code$/i;
const OPAQUE_KEY = /(?:^|_)(?:auth|bearer|signature|sig|hmac)$/i;
const ENV_KEY =
  /^(?!(?:.*_)?(?:PRIMARY|FOREIGN|PUBLIC|CACHE|SORT|PARTITION|ROUTING|I18N)_KEY$)[A-Z][A-Z\d_]*_KEY$/;

// Anything under a `*_secret` or `*_token` key. No prefix survives on the fake
// (there is none to keep), so the shape-only secret generator is the right one.
// Language models count tokens, parsers print them.
const COUNT_KEY = /tokens$/i;

export const token: KeyDetector = {
  id: "token",
  label: "Secret / token",
  type: "secret",
  kind: "key",
  enabled: true,
  keys: new RegExp(
    [SECRET_KEY, ONE_TIME_CODE, OPAQUE_KEY].map((pattern) => pattern.source).join("|") + "|_key$",
    "i",
  ),
  // The loose names also label ordinary values, so those must look opaque.
  accepts: (value, key) => {
    if (COUNT_KEY.test(key) && /^\d{1,9}$/.test(value)) return false;
    if (/^(?:EOF|EOL|\W{1,2})$/.test(value)) return false;
    if (SECRET_KEY.test(key)) return true;
    if (ONE_TIME_CODE.test(key)) return /^(?=.*\d)[\w-]{4,12}$/.test(value);
    if (OPAQUE_KEY.test(key)) return /^\S{12,}$/.test(value);
    return ENV_KEY.test(key) && /^\S{12,}$/.test(value);
  },
  generate: generators.secret,
};

export const sessionId: KeyDetector = {
  id: "session-id",
  label: "Session / CSRF token",
  type: "secret",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:session|sess|sid)_?(?:id|key|token)?$|csrf|xsrf/i,
  generate: generators.secret,
};

// `Authorization: Bearer x`, `"authorization": "x"`, `authorization=x`. The
// header name and the scheme word stay; only the credential is replaced.
const AUTH_HEADER =
  /\b(?:proxy-)?authorization["']?\s*[:=]\s*["']?(?:(?:(?:bearer|basic|token|apikey|hmac|negotiate|ntlm|ssws|sso-key)|[A-Za-z][\w-]{1,20}(?=\s+[^\s"',;=]{16}))\s+)?(?!(?:digest|signature|oauth|hawk|aws4-hmac-sha256|token)\s)([^\s"',;}\])]+)/gi;

// Some schemes carry named parameters instead of one credential.
const PARAMETER_HEADER =
  /\b(?:proxy-)?authorization["']?\s*[:=]\s*["']?(?:digest|signature|oauth|hawk|aws4-hmac-sha256|token)\s+([^\r\n]*)/gi;
const AUTH_PARAMETER =
  /\b(?:username|response|c?nonce|opaque|credential|signature|token|id|mac|keyid|oauth_(?:token|signature|consumer_key|nonce))=\\?["']?([^\s"'\\,;]+)/gi;

// A scheme word alone still names a credential. Requiring a digit keeps prose
// ("Basic authentication is required") out.
const BARE_SCHEME = /\b(?:bearer|basic)\s+(?=[^\s"']*\d)([A-Za-z0-9+/=_.~-]{16,})/gi;

const authParameters = (input: string): Hit[] => {
  const hits: Hit[] = [];
  for (const header of input.matchAll(PARAMETER_HEADER)) {
    const offset = header.index + header[0].length - header[1]!.length;
    for (const hit of tail(header[1]!, AUTH_PARAMETER))
      hits.push({ ...hit, start: hit.start + offset, end: hit.end + offset });
  }
  return hits;
};

export const authHeader: CustomDetector = {
  id: "auth-header",
  label: "Auth credential",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) => [
    ...tail(input, AUTH_HEADER),
    ...authParameters(input),
    ...tail(input, BARE_SCHEME),
  ],
  generate: generators.secret,
};

// Links that act as a login: the token in the path or query is the credential.
const LINK_PATH =
  /\/(?:reset[-_]?password|password[-_]?resets?|password\/(?:reset|edit)|invit(?:e|ation)s?|confirm(?:ation)?s?|verify|verification|activat(?:e|ion)|magic[-_]?links?|unsubscribe)\/((?=[\w.-]*\d)[\w-]{16,}(?:\.[\w-]+)*)/gi;
const LINK_CODE = /[?&](?:code|key|ticket|samlresponse|assertion)=([^\s&#"'<>]{8,})/gi;

export const linkToken: CustomDetector = {
  id: "link-token",
  label: "Login or invite link",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) => [...tail(input, LINK_PATH), ...tail(input, LINK_CODE)],
  generate: generators.secret,
};

const SECRET_FLAG =
  /\s--?(?:password|passwd|pass|pwd|token|auth-token|secret|api-?key|access-?key|secret-?key)(?:=|\s+)["']?([^\s"'=-][^\s"']*)/gi;
// `docker run -u 1000:1000` passes a uid and gid.
const USER_FLAG =
  /\s(?:-u|--user|--proxy-user)[=\s]?\s*["']?(?!\d+:\d+(?:\s|$))([^\s:"'/]+:[^\s"']+)/g;
const MYSQL_FLAG = /\b(?:mysql\w*|mariadb)\b[^\r\n|;]{0,200}?\s-p["']?([^\s"']+)/g;
const SSHPASS_FLAG = /\bsshpass\s+-p\s*["']?([^\s"']+)/g;
const CONNECTION_STRING = /;\s*(?:password|pwd)\s*=\s*([^;"'\r\n]+)/gi;

/** Credentials passed on a command line or in an ADO-style connection string. */
export const commandSecret: CustomDetector = {
  id: "command-secret",
  label: "Command-line credential",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) =>
    [SECRET_FLAG, USER_FLAG, MYSQL_FLAG, SSHPASS_FLAG, CONNECTION_STRING].flatMap((pattern) =>
      tail(input, pattern),
    ),
  generate: generators.secret,
};

// "password is required" is prose, "password is Hunter22" is not: a stated
// password has a digit, a symbol inside, or capitals past the first letter.
const STATED_PASSWORD =
  /\b(?:password|passcode|passwort|kennwort|has[łl]o)(?:\s+(?:is|was|to|ist|lautet)|\s*:)?\s+["'\x60]?((?=\S*(?:\d|[!@#$%^&*]|[^\s\p{Lu}]\p{Lu}))[^\s"'\x60=:]{6,64})(?=$|[\s"'\x60.,])/giu;
const STATED_CODE =
  /\b(?:verification|security|confirmation|login|one[- ]time|authentication|authorization|2fa|mfa|otp|g|weryfikacyjny|autoryzacyjny)[- ]?(?:code|pin|password|passcode|kod)?\b(?:\s+(?:is|to|ist|for\s+\S+\s+is))?\s*:?\s*((?:[A-Z]{1,2}-)?\d{4,8})(?![\d.:-])/gi;

export const statedSecret: CustomDetector = {
  id: "stated-secret",
  label: "Password or code in text",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) => [...tail(input, STATED_PASSWORD), ...tail(input, STATED_CODE)],
  generate: generators.secret,
};

const PASSWORD_HASH =
  /\$(?:2[abxy]\$\d\d\$[./A-Za-z0-9]{53}|argon2(?:id|i|d)\$[^\s"',;]+|[156]\$[^\s"',;$]+\$[./A-Za-z0-9]{20,})/g;

export const passwordHash: StructuralDetector = {
  id: "password-hash",
  label: "Password hash",
  type: "secret",
  kind: "structural",
  enabled: true,
  match: PASSWORD_HASH,
  validate: () => true,
  generate: generators.secret,
};

const BOT_TOKEN =
  /(?<![\w-])(?:\d{8,10}:AA[\w-]{32,33}|[MNO][\w-]{23,25}\.[\w-]{6}\.[\w-]{27,})(?![\w-])/g;

export const botToken: StructuralDetector = {
  id: "bot-token",
  label: "Telegram or Discord bot token",
  type: "secret",
  kind: "structural",
  enabled: true,
  match: BOT_TOKEN,
  validate: () => true,
  generate: generators.secret,
};

const COOKIE_HEADER = /\b(?:set-)?cookie["']?\s*[:=]\s*["']?([^\r\n"']*)/gi;
const COOKIE_PAIR = /([^=;\s]+)=([^;]*)/g;
// Attributes describe the cookie, they are not its value — scrubbing `Path=/`
// would cost debugging information and hide nothing.
const COOKIE_ATTR =
  /^(?:path|domain|expires|max-age|secure|httponly|samesite|version|comment|priority|partitioned)$/i;

export const cookie: CustomDetector = {
  id: "cookie",
  label: "Cookie value",
  type: "secret",
  kind: "custom",
  enabled: true,
  // A header printed as `{"name":"Cookie","value":"…"}` has no header line.
  keys: /^(?:set_)?cookies?_value$/i,
  match: (input) => {
    const hits: Hit[] = [];
    for (const header of input.matchAll(COOKIE_HEADER)) {
      const headerValue = header[1];
      if (headerValue === undefined) continue;
      const valueStart = header.index + header[0].length - headerValue.length;
      for (const pair of headerValue.matchAll(COOKIE_PAIR)) {
        const [, name, sourceValue] = pair;
        if (name === undefined || sourceValue === undefined || COOKIE_ATTR.test(name)) continue;
        const text = sourceValue.trimEnd();
        if (text === "" || LITERAL.test(text)) continue;
        const start = valueStart + pair.index + name.length + 1;
        hits.push({ start, end: start + text.length, text });
      }
    }
    return hits;
  },
  generate: generators.secret,
};

// Incoming webhook URLs are bearer credentials in disguise: the path is the
// secret. Only the path is spanned, so the host still says which service it was.
const WEBHOOK =
  /\bhttps:\/\/(?:hooks\.slack\.com\/services\/|discord(?:app)?\.com\/api\/webhooks\/)([A-Za-z0-9_/-]{20,})/g;

export const webhook: CustomDetector = {
  id: "webhook",
  label: "Webhook URL",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) => tail(input, WEBHOOK),
  validate: () => true, // the host is the proof
  generate: generators.secret,
};

// An AWS secret access key has no prefix: 40 base64 characters. Requiring
// mixed case and a digit keeps hex digests (a git SHA-1 is also 40 chars) and
// plain words out, but the shape only makes a candidate plausible.
const AWS_SECRET = /(?<![A-Za-z0-9/+])[A-Za-z0-9/+]{40}(?![A-Za-z0-9/+=])/g;

export const awsSecret: StructuralDetector = {
  id: "aws-secret",
  label: "AWS secret key",
  type: "secret",
  kind: "structural",
  enabled: true,
  match: AWS_SECRET,
  heuristic: true,
  validate: (text) => /[a-z]/.test(text) && /[A-Z]/.test(text) && /\d/.test(text),
  generate: generators.secret,
};

// RFC 3986 userinfo: `scheme://user:pass@host`. Only `user:pass` is spanned, so
// the host stays readable (and stays available to the IP and email detectors).
const URL_USERINFO = /\b[a-z][a-z0-9+.-]{0,30}:\/\/([^\s/@:"']*:[^\s/@"']+)(?=@)/gi;
// A lone long user part is a token: a Sentry DSN, a git remote.
const URL_TOKEN = /\bhttps?:\/\/([\w-]{16,})(?=@)/gi;
// Database drivers accept unescaped `/` and `@` in a password, so the last @
// before the host ends it.
const DATABASE_USERINFO =
  /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|s?ftp):\/\/([^\s:"'/@]*:[^\s"'<>]+)(?=@[\w.-]+(?:[:/?,\s"']|$))/gi;

export const urlCredentials: CustomDetector = {
  id: "url-credentials",
  label: "URL credentials",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) =>
    [URL_USERINFO, URL_TOKEN, DATABASE_USERINFO].flatMap((pattern) => tail(input, pattern)),
  generate: generators.secret,
};

// One span per base64 body line: the BEGIN/END markers survive, so the reader
// still sees a key was there, and no generator has to emit a newline.
const PEM = /(-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----)([\s\S]*?)(?=-----END|$)/g;
// Inside a JSON string the line break is a literal `\n`, whose n is not key text.
const PEM_BODY = /(?<!\\)[A-Za-z0-9+/=]{8,}/g;

export const privateKey: CustomDetector = {
  id: "private-key",
  label: "Private key",
  type: "secret",
  kind: "custom",
  enabled: true,
  match: (input) => {
    const hits: Hit[] = [];
    for (const block of input.matchAll(PEM)) {
      const body = block[2];
      if (body === undefined) continue;
      const bodyStart = block.index + (block[1]?.length ?? 0);
      for (const line of body.matchAll(PEM_BODY)) {
        hits.push({
          start: bodyStart + line.index,
          end: bodyStart + line.index + line[0].length,
          text: line[0],
        });
      }
    }
    return hits;
  },
  generate: generators.secret,
};
