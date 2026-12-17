import type { CustomDetector, StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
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
  // chat export: `[10:24] maya_b: hi`
  /^\[\d{1,2}:\d{2}\] ([a-z][\w.-]{2,}): /dgm,
  /(?:assigned to|reviewed by|mentioned by|requested by|thanks|cc|ping|hi|hey|author|reviewer):? @([A-Za-z][\w-]{2,})(?![\w/.])/dgi,
];

/** Logins that a system tool prints in a fixed place. */
export const systemLogin: CustomDetector = {
  id: "system-login",
  label: "Username",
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
  label: "Hostname",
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

/** The customer's own subdomain at a hosted service. */
export const tenant: CustomDetector = {
  id: "tenant",
  label: "Organization",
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
