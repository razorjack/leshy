import type { CustomDetector, StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { PUBLIC_HOST } from "../codeNoise.ts";
import { captures } from "./captures.ts";
import { NOT_A_PERSON } from "./username.ts";

const LOGIN = String.raw`([a-z_][\w.-]*[\w$])`;
// After one backslash these letters may be an escape such as \n.
const DOMAIN_LOGIN = String.raw`(?<![\w\\:.])[A-Z][A-Z\d-]{1,14}(?:\\\\([A-Za-z][\w.-]+)|\\([ac-eg-mo-qsv-zA-Z][\w.-]+))(?![\\\w])`;

const LOGIN_PATTERNS = [
  // ssh key comment: `ssh-rsa AAAA... maya@laptop`
  /\b(?:ssh-(?:rsa|dss|ed25519)|ecdsa-sha2-[\w-]+) AAAA[\w+/=]+ ([\w.-]+)/dg,
  // Common Log Format: `1.2.3.4 - maya [10/Oct/...`
  /^\S+ \S+ ([\w.@-]*[A-Za-z][\w.@-]*) \[\d{1,2}\/\p{L}{3}\//dgmu,
  new RegExp(
    String.raw`\b(?:Accepted|Failed|Postponed) [\w/-]+ for (?:invalid user )?${LOGIN} from`,
    "dg",
  ),
  new RegExp(String.raw`\b[Ii]nvalid user ${LOGIN}`, "dg"),
  new RegExp(String.raw`\bsession (?:opened|closed) for (?:user )?${LOGIN}`, "dg"),
  new RegExp(String.raw`\b(?:uid|euid|auid)=\d+\(${LOGIN}\)`, "dg"),
  new RegExp(String.raw`\bsudo: +${LOGIN} : (?:TTY|\d+ incorrect)`, "dg"),
  new RegExp(String.raw`(?:^|[\s"'=(])~${LOGIN}\/`, "dgm"),
  new RegExp(String.raw`\/var\/(?:spool\/)?(?:mail|cron(?:\/crontabs|\/tabs)?)\/${LOGIN}`, "dg"),
  // ls -l: mode, links, owner
  new RegExp(String.raw`^[bcdlps-][rwxsStT-]{9}[@+.]? +\d+ ${LOGIN} +\S+ +\d`, "dgm"),
  // shell prompt: `maya@laptop ~ %`, `maya@web-1:/srv$`
  /^\[?([a-z_][\w.-]*)@[\w.-]+(?::| )(?:~|\/)\S*\]? ?[%$#](?: |$)/dgm,
  // mailbox written with a login: `maya_b <maya@...>`
  /(?<![\w.@/-])(?!(?:from|email|contact|via) )([a-z][\w.-]{2,40}) <[^\s<>@]+@[^\s<>@]+>/dg,
  // chat export: `[10:24] maya_b: hi`
  /^\[\d{1,2}:\d{2}\] ([a-z][\w.-]{2,}): /dgm,
  /(?:assigned to|reviewed by|mentioned by|requested by|thanks|cc|ping|hi|hey|author|reviewer):? @([A-Za-z][\w-]{2,})(?![\w/.])/dgi,
];

/** Logins that a system tool prints in a fixed place. */
export const systemLogin: CustomDetector = {
  id: "system-login",
  label: "Username in system output",
  type: "username",
  kind: "custom",
  enabled: true,
  match: (input) => {
    const domainLogins = Array.from(input.matchAll(new RegExp(DOMAIN_LOGIN, "dg")), (match) => {
      const [start, end] = match.indices![1] ?? match.indices![2]!;
      return { start, end, text: input.slice(start, end) };
    });
    return [...captures(input, LOGIN_PATTERNS), ...domainLogins].filter(
      (hit) => !NOT_A_PERSON.test(hit.text),
    );
  },
  generate: generators.username,
};

const OCTET = String.raw`(?:25[0-5]|2[0-4]\d|1?\d?\d)`;
const DASHED_IP = String.raw`${OCTET}(?:-${OCTET}){3}`;
const HOST_PATTERNS = [
  // ec2-52-12-34-56.compute-1.amazonaws.com, 83-12-44-9.dynamic.isp.test
  new RegExp(
    String.raw`(?<![\w.-])((?:[a-z][a-z\d]*[-.]){0,3}${DASHED_IP}(?:[-.][a-z\d]+)*\.[a-z]{2,})(?![\w-])`,
    "dgi",
  ),
  new RegExp(String.raw`(?<![\w.-])(ip-${DASHED_IP})(?![\w-]|\.\w)`, "dgi"),
  // Three labels or more: `config.local` is a file name.
  /(?<![\w./@-])((?!host\.docker\.)[a-z\d][a-z\d-]*(?:\.[a-z\d-]+){1,5}\.(?:internal|local|lan|corp|intranet|localdomain))(?![\w(-]|\.\w)/dgi,
  // The laptop in a shell prompt or ssh key comment usually carries a name.
  /^\[?[a-z_][\w.-]*@([\w.-]+)(?::| )(?:~|\/)\S*\]? ?[%$#](?: |$)/dgm,
  /\b(?:ssh-(?:rsa|dss|ed25519)|ecdsa-sha2-[\w-]+) AAAA[\w+/=]+ [\w.-]+@([\w.-]+)/dg,
];

export const systemHost: CustomDetector = {
  id: "system-host",
  label: "Internal hostname",
  type: "hostname",
  kind: "custom",
  enabled: true,
  match: (input) =>
    captures(input, HOST_PATTERNS).filter(
      // Kubernetes service names describe the cluster, not a customer.
      (hit) => !/\.svc(?:\.cluster)?\.local$|\.example$|^localhost/i.test(hit.text),
    ),
  generate: generators.hostname,
};

const HOST = String.raw`((?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.){1,6}[a-z]{2,24})(?![\w-]|\.\w)`;
const REMOTE_HOSTS = [
  new RegExp(String.raw`(?<![\w./@\\-])${HOST}(?=:\d{2,5}(?!\d|:\d))`, "dgi"),
  new RegExp(
    String.raw`\b(?:connect(?:ed|ing|ion)? (?:to|from)|could not resolve(?: host)?:?|resolv(?:e|ing)|ENOTFOUND|EAI_AGAIN|lookup|ping|telnet|ssh|nslookup|dig|upstream|vhost|certificate for|handshake with|hostname|host) ["'\`]?${HOST}(?!\()`,
    "dgi",
  ),
];

// \`main.go:42\` is a source position. Some of these are also country domains,
// which then need a third label to count as a host. Poland is common enough to
// also accept a well-known port: `wrzos.pl:443`.
const FILE_EXTENSION =
  /\.(?:c|cc|cfg|conf|cpp|cs|css|csv|erl|ex|exs|gem|go|h|hpp|html?|java|js|json|jsx|kt|lock|log|lua|md|mjs|php|pl|py|rb|rs|sass|scala|scss|sh|sql|svelte|swift|tf|toml|ts|tsx|txt|vue|xml|ya?ml)$/i;
const COUNTRY_DOMAIN = /\.(?:cc|md|pl|py|rs|sh)$/i;
const SERVICE_PORT =
  /^:(?:21|22|25|53|80|110|143|389|443|465|587|636|993|995|1433|1521|3306|3389|5432|5671|5672|6379|6443|8000|8080|8443|9092|9200|11211|27017)(?!\d)/;

const isHost = (host: string, after: string): boolean => {
  if (PUBLIC_HOST.test(host) || /(?:^|\.)example(?:\.(?:com|net|org))?$|\.svc(?:\.|$)/i.test(host))
    return false;
  if (!FILE_EXTENSION.test(host)) return true;
  if (host.split(".").length > 2) return COUNTRY_DOMAIN.test(host);
  return host.endsWith(".pl") && SERVICE_PORT.test(after);
};

/**
 * A server somebody connects to. Its domain often is the customer's name. Hosts
 * of well-known services stay, and so does a host that appears only in a URL:
 * most of those are the application's own address.
 */
export const remoteHost: CustomDetector = {
  id: "remote-host",
  label: "Remote hostname",
  type: "hostname",
  kind: "custom",
  enabled: true,
  match: (input) =>
    captures(input, REMOTE_HOSTS).filter((hit) =>
      isHost(hit.text, input.slice(hit.end, hit.end + 7)),
    ),
  generate: generators.hostname,
};

/** The customer's own subdomain at a hosted service. */
export const tenant: CustomDetector = {
  id: "tenant",
  label: "Organization in a service address",
  type: "org",
  kind: "custom",
  enabled: true,
  match: (input) =>
    captures(input, [
      /(?<![\w.-])([a-z\d][a-z\d-]{2,})\.(?:slack|zendesk|atlassian|myshopify|freshdesk|okta|auth0|salesforce|my\.salesforce|sharepoint|onmicrosoft|service-now|workday|bamboohr|pagerduty|statuspage|intercom|helpscout|hubspot|notion)\.(?:com|net|io|site)\b/dgi,
    ]).filter(
      (hit) =>
        !/^(?:www|api|app|hooks|status|docs|help|support|files|edge|login|developer|developers|community|id)$/i.test(
          hit.text,
        ),
    ),
  generate: generators.org,
};

/** The three middle numbers identify a Windows machine or domain. */
export const windowsSid: StructuralDetector = {
  id: "windows-sid",
  label: "Windows SID",
  type: "identifier",
  kind: "structural",
  enabled: true,
  match: /(?<=\bS-1-5-21-)\d{6,10}-\d{6,10}-\d{6,10}(?:-\d{3,10})?/g,
  generate: generators.identifier,
};
