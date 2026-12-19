import { qualifiedRanges } from "./qualified.ts";
import { isLegalForm } from "./companies.ts";
import { diagnosticRanges } from "./diagnostics.ts";
import { COMPONENT } from "./operational.ts";
import type { Span } from "../types.ts";
import type { Range } from "./ranges.ts";

/**
 * Names that belong to the program, not to a person. The model was trained on
 * prose and reads `OrderService` or `Redis` as an organisation.
 */

// Text a tool prints in a fixed form. Only that part is claimed, so an error
// message on the same line is still read.
const ENTRY_POINT = String.raw`(?:app|client|config|index|lib|main|server)\.(?:c|cpp|go|java|js|jsx|php|py|rb|rs|ts|tsx)`;
const FRAMES = [
  new RegExp(String.raw`^diff --git a/(${ENTRY_POINT}) b/\1$`, "gm"),
  new RegExp(String.raw`^(?:--- a/|\+\+\+ b/)${ENTRY_POINT}$`, "gm"),
  // Git object IDs are syntax only in their documented positions.
  // Leave branch names, paths, authors and commit messages to the detectors.
  /^(?:(?:commit|parent|tree) |(?:GIT_COMMIT|CI_COMMIT_SHA)=)(?:[a-f\d]{40}|[a-f\d]{64})(?=$| \()/gm,
  /^commit (?:[a-f\d]{40}|[a-f\d]{64}) \(HEAD(?= -> |,|\))/gm,
  /^\^?(?:[a-f\d]{40}|[a-f\d]{64})(?= (?:\S+ +)?\([^\r\n()]{1,96} +\d{4}-\d\d-\d\d )/gm,
  /^index [a-f\d]{7,64}\.\.[a-f\d]{7,64}(?: (?:100644|100755|120000|160000))?$/gm,
  // JS and Java: `at OrderList.render (/app/src/OrderList.tsx:42:13)`
  /^[ \t]*at (?:async |new )?[\w$.<>[\]/ #-]{1,200}\((?:[^()\n,'"]{1,300}:\d+(?::\d+)?|native|<anonymous>|Unknown Source|Native Method)?\)/gm,
  /^[ \t]*at [^\s()]+:\d+(?::\d+)?$/gm,
  // Other traces can print actual arguments. Keep the callable and
  // delimiters separate from the data, including .NET generic methods.
  /^[ \t]*at (?:async |new )?[\w$.<>[\]/#-]{1,200}\(/gm,
  /^[\w./*-]{1,200}\((?=[^)\r\n]{1,300}\)$)/gm,
  /(?<!\\)["']\)(?=[ \t]*$)/gm,
  // JSON-encoded JS frames. Only claim the symbol, since paths can contain names.
  /\\n(?:[ \t]|\\t){0,32}at (?:async |new )?[\w$.<>[\]/#-]{1,200}(?= \([^()\r\n"]{1,300}:\d+(?::\d+)?\))/g,
  /^[ \t]*(?:Unhandled|Uncaught) (?:Promise Rejection|Exception|Error)(?=[ \t]*(?::|$))/gim,
  // Python: `File "/app/worker.py", line 88, in run`
  /^[ \t]*File "[^"\n]+", line \d+(?:, in [\w<>.]+)?/gm,
  /^Traceback \(most recent call last\)/gm,
  // Ruby: "app/models/order.rb:42:in 'Order#total'"
  /(?<![\w./-])[\w./-]{1,200}\.rb:\d+:in [`'][^'\n]+'/g,
  // Go: `main.main()` and `goroutine 1 [running]:`
  /^goroutine \d+ \[[^\]\n]+\]:/gm,
  // Go prints machine words, braces and ellipses. Quoted arguments
  // in a call or exception can contain arbitrary user data.
  /^[\w./*-]{1,200}\([0-9a-fx.,?{} \t]{0,200}\)$/gm,
  // Logger names: `c.e.s.OrderService -`, `[http-nio-8080-exec-5]`
  /(?<![\w.])(?:[a-z]\w{0,60}\.){1,8}[A-Z]\w{1,80}(?= *[-:])/g,
  /\[[a-z][\w-]{0,80}-\d+\]/g,
  // The method is syntax. Path segments may still identify a user.
  /\b(?:GET|HEAD|PUT|POST|DELETE|PATCH|OPTIONS)(?=[ \t]+\/)/g,
  // Split telemetry from an adjacent name, even if a model labels the
  // whole line. An operation needs a machine identifier and a log field.
  /^(?:TRACE|DEBUG|INFO|WARN|ERROR|FATAL)[ \t]+(?:sync|fetch|flush|read|write|load|save|update|process|dispatch|send|receive|poll|retry)(?=[ \t]+[a-z\d]+(?:_[a-z\d]+)+[ \t]+[\w.-]+[ \t]*=)/gm,
  /(?<![\w.-])(?:elapsed|latency|duration|took|timeout|time_taken)[ \t]*[:=][ \t]*\d+(?:\.\d+)?[ \t]*(?:ns|µs|us|ms|s|sec|min)(?=[\s,;)}\]]|$)/gi,
  // Rust: `thread 'tokio-runtime-worker' panicked`
  /\bthread '[^'\n]{1,80}'/g,
  /^npm (?:ERR!|WARN|error|warn|notice)/gm,
  // `react-table@7.8.0`
  /(?<![\w@./-])@?[a-z][\w./-]{0,100}@[\^~]?\d+\.\d+[\w.-]*/g,
  // `Fri Mar 07 10:00:00.123456 2026`
  /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),? (?:[A-Z][a-z]{2} +\d{1,2}|\d{1,2} [A-Z][a-z]{2})(?: \d{4})? \d{2}:\d{2}:\d{2}(?:\.\d+)?(?: [A-Z]{3,4})?(?: \d{4})?/g,
  /\b(?:Africa|America|Antarctica|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[A-Z][\w+-]*(?:\/[A-Z]\w*)?/g,
];

// Model spans can include only part of an enum or extend into a SQL
// keyword. Match the complete value under a compatible field first.
const ENUM_FIELD =
  /\b(kind|level|state|status|phase|result|outcome|mode)["']?[ \t]*[:=][ \t]*(["']?)([A-Za-z_]{2,30})\2(?=$|[\s,;)}\]])/gi;
const STATES =
  /^(?:ACTIVE|BLOCKED|CANCELL?ED|CLOSED|COMPLETED|DISABLED|DONE|ENABLED|ERROR|FAILED|INACTIVE|OFFLINE|OK|ok|ONLINE|OPEN|PENDING|QUEUED|RETRY|RUNNING|SKIPPED|STOPPED|SUCCESS|UNKNOWN)$/;
const ENUMS = new Map([
  ["kind", /^(?:CLIENT|SERVER|INTERNAL|EXTERNAL|PRODUCER|CONSUMER)$/],
  ["level", /^(?:DEBUG|TRACE|INFO|WARN|ERROR|FATAL)$/],
  ["mode", /^(?:READ_ONLY|READ_WRITE)$/],
]);

// A legal form alone describes the entity type. Do not ignore names
// such as "Kestrel LLC" or the same token under a company field.
const LEGAL_FORM =
  /(?<![\w.-])(?:legal[ _-]?(?:form|suffix|type)|entity[ _-]?type|company[ _-]?type|rechtsform|forma prawna|type|suffix)["']?[ \t]*[:=][ \t]*(["']?)([a-z][a-z. &]{0,20}?)\1(?=[ \t]*(?:$|["',;)}\]\r\n|<]))/gim;
export const enumRanges = (input: string): Range[] => {
  const ranges = [];
  for (const match of input.matchAll(LEGAL_FORM)) {
    if (isLegalForm(match[2]!))
      ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  for (const match of input.matchAll(ENUM_FIELD)) {
    const allowed = ENUMS.get(match[1]!.toLowerCase()) ?? STATES;
    if (allowed.test(match[3]!))
      ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
};

export const frameRanges = (input: string): Range[] => [
  ...diagnosticRanges(input),
  ...qualifiedRanges(input),
  ...componentRanges(input),
  ...enumRanges(input),
  ...FRAMES.flatMap((frame) =>
    Array.from(input.matchAll(frame), (match) => ({
      start: match.index,
      end: match.index + match[0].length,
    })),
  ),
];

const CLASS_SUFFIX =
  /^[A-Z]\w*[a-z\d](?:Adapter|Backend|BackOff|Builder|Cache|Class|Client|Collection|Command|Component|Config|Connection|Context|Controller|Error|Event|Exception|Factory|Failure|Filter|Form|Handler|Helper|Hook|Interceptor|Interface|Job|List|Listener|Loader|Lock|Logger|Mailer|Manager|Map|Middleware|Migration|Model|Module|Mutation|Page|Parser|Plugin|Policy|Pool|Processor|Provider|Proxy|Query|Queue|Reader|Record|Repository|Request|Resolver|Resource|Response|Route|Router|Runner|Schema|Screen|Serializer|Server|Service|Session|Set|Stack|State|Store|Stream|Task|Test|Thread|Transaction|Type|Validator|View|Worker|Writer)s?$/;
const LOWER_CAMEL = /^[a-z][a-z\d]*(?:[A-Z][a-z\d]+)+$/;
const CODE_WORD =
  /^(?:[A-Z]*\d[A-Z\d]*|[a-z\d]+(?:_[a-z\d]+)+|[A-Z]{2,5}-[a-f\d]{8,}|\d+(?:\.\d+)*-[a-z]+)$/;
// Also covers IANA time zones. `Banaś / Malinowski` has spaces around the slash.
const PATH = /^[\w.-]*(?:\/[\w.@-]*)+$/;
// `ENOENT`, `EXPOSE 3000`, `Creating network`
const CODE_PHRASE =
  /^(?:E[A-Z]{4,}|[A-Z]{3,} \d+|.* (?:API|SDK|CLI|UI)|(?:Building|Creating|Downloading|Installing|Listening|Loading|Running|Started|Starting|Stopped|Stopping|Uncaught|Uploading)\b.*)$/;
// `web-6d4cf56db6-xk2lp`: a generated workload name
const WORKLOAD = /^[a-z][a-z\d-]*-(?=[a-z]*\d)[a-z\d]{4,10}(?:-[a-z\d]{5})?$/;
// `worker1`, `HikariPool-1`
const NUMBERED_PART =
  /^(?:worker|web|db|app|api|node|server|host|pod|shard|replica|broker)-?\d+$|^[A-Z]\w*(?:Pool|Thread|Worker|Queue|Executor)-\d+$/;
const KEYBOARD = /^(?:Ctrl|Cmd|Alt|Shift|Meta)[-+]\w{1,6}$/;
// `domain: billing` names a module unless the value looks like a host.
const COMPONENT_KEY =
  /(?:^|[^\p{L}])(?:app|component|domain|module|queue|server|service|subsystem|task|topic)["']?\s*(?::|=>|=)\s*["']?$/iu;

const PRODUCTS = new Set(
  "activerecord airflow android angular ansible apache api array aws axios azure babel bash bundler cassandra celery chrome chromium cloudflare cloudfront composer consul cron css curl cypress datadog debian django docker dotnet edge elasticsearch electron eslint etcd express facebook fastapi ffmpeg file firefox flask flutter foo bar baz qux gcp git github gitlab go golang gradle grafana graphql grpc haproxy helm heroku homebrew html http https ios ipados java javascript jdbc jenkins jest jira json jvm jwt kafka kibana kotlin kubectl kubernetes lambda laravel linux logstash macos mariadb maven memcached minio mongo mongodb mongoose mysql netlify next next.js nextjs nginx node node.js nodejs nomad npm nuxt oauth opera oracle pandas passenger php playwright pnpm postgres postgresql prisma prometheus puma pytest python rabbitmq rails react redis requests rspec ruby rust s3 safari sentry sequelize servlet sidekiq slack snowflake spring sql sqlalchemy sqlite sqlstate ssl svelte symfony systemd tailwind tcp terraform tls tomcat traceback typeorm typescript ubuntu unicorn unix vercel vite vue webkit webpack windows wordpress xml yaml yarn zookeeper openssl parquet lighthouse docker-compose npm err none worker mit eof cart checkout orders invoice invoices seq done pending running completed succeeded failed health healthy status settings button dialog workdir expose cmd entrypoint copy from run env arg select insert update delete where join list ok error warning warn info debug trace fatal notice".split(
    " ",
  ),
);

const CURRENCY = /^(?:AUD|BRL|CAD|CHF|CNY|CZK|DKK|EUR|GBP|HUF|INR|JPY|NOK|PLN|SEK|USD)$/;

// Hosts of public services say which API failed, not whose data it was.
export const PUBLIC_HOST =
  /(?:^|\.)(?:stripe|github|githubusercontent|gitlab|google|googleapis|gstatic|amazonaws|azure|microsoft|microsoftonline|cloudflare|cloudfront|openai|anthropic|twilio|sendgrid|mailgun|slack|facebook|apple|paypal|sentry|datadoghq|npmjs|pypi|rubygems|docker|jsdelivr|unpkg|w3|mozilla)\.(?:com|net|org|io|dev)$/i;

/** Whether a model span is an identifier, a product or a member of some object. */
export const isCodeName = (span: Span, input: string): boolean => {
  const { text } = span;
  if (PRODUCTS.has(text.toLowerCase()) || PUBLIC_HOST.test(text)) return true;
  if (CODE_PHRASE.test(text)) return true;
  if (/\s/.test(text)) return false;
  if (PATH.test(text) || (span.type === "address" && CURRENCY.test(text))) return true;
  const keyBefore = input.slice(Math.max(0, span.start - 24), span.start);
  if (CLASS_SUFFIX.test(text) || CODE_WORD.test(text) || WORKLOAD.test(text)) return true;
  if (NUMBERED_PART.test(text) || KEYBOARD.test(text)) return true;
  if (/^[a-z][a-z-]*$/.test(text) && COMPONENT_KEY.test(keyBefore)) return true;

  const before = keyBefore.slice(-2);
  const after = input.slice(span.end, span.end + 2);
  if (LOWER_CAMEL.test(text) && /^\(|^\.\w/.test(after)) return true;
  if (before.endsWith("::") || /^(?:::|\()/.test(after)) return true;
  // `System.Linq`, `Shop.Web.Controllers`, `users.foo`
  if (/^\.[A-Z]/.test(after) || /[A-Za-z]\.$/.test(before)) return /^[A-Za-z]\w*$/.test(text);
  return before.endsWith(").") && /^[a-z]\w*$/.test(text);
};

// A bare `name` also labels packages, tables, jobs and containers.
const NAME_KEY = /^["'`*]*name$/i;
const TECHNICAL_FIELD =
  /(?:^|[\s{,"'-])(?:version|license|dependencies|devDependencies|scripts|runs-on|uses|run|steps|jobs|primary_key|columns|image|namespace|kind|apiVersion|containers?|schema|datatype|data_type|mime_?type|engine|driver|module|package|workflow|metadata|labels|replicas|ports?|protocol)["']?\s*[:=]|"type"\s*:\s*"(?:table|view|column|index|string|integer|module|function|file|event|metric|job|queue|button|input)"/;
const PERSONAL_FIELD =
  /(?:^|[\s{,"'_-])(?:e?mail|phone|mobile|tel|dob|birth\w*|surname|last_?name|address|street|city|ssn|pesel|gender|age)["']?\s*[:=]/i;
// `service.name`, `thread.name`
const TECHNICAL_PARENT =
  /(?:^|[._])(?:app|application|branch|category|cluster|container|database|db|event|file|group|host|image|index|job|log|module|node|package|plan|pod|process|product|project|queue|repo|repository|role|service|table|tag|thread)[._]name$/i;
const REACH = 160;

/** The text around a field, limited to its own object or YAML block. */
const neighbourhood = (input: string, { start, end }: Range): string => {
  const before = input.slice(Math.max(0, start - REACH), start);
  const after = input.slice(end, end + REACH);
  const blockStart = Math.max(before.lastIndexOf("}"), before.lastIndexOf("\n\n"));
  return before.slice(blockStart + 1) + after.split(/\n\n/)[0]!;
};

// Component and personal display names share a field. Require a technical
// noun phrase and evidence that the field belongs to program metadata.
const DISPLAY_KEY = /^display_?name$/i;
const UI_TYPE =
  /"(?:kind|type)"\s*:\s*"(?:button|component|dialog|input|menu|module|panel|view|widget)"/i;
const LABEL_FIELD = /\b(label|component|service|module|display_?name)["']?[ \t]*[:=][ \t]*["']?$/i;
const LOG_PREFIX =
  /^(?:\[[^\]\r\n]{1,60}\][ \t]+)?((?:[+-]|FAIL(?:ED)?|PASS(?:ED)?|SKIP(?:PED)?|ERROR|WARN|INFO|DEBUG)[ \t]+)$/;

const uiLabel = (input: string, range: Range) => {
  const left = input
    .slice(Math.max(0, range.start - REACH), range.start)
    .split(/[{}]/)
    .at(-1)!;
  const right = input.slice(range.end, range.end + REACH).split(/[{}]/)[0]!;
  const block = left + right;
  return UI_TYPE.test(block) && !PERSONAL_FIELD.test(block);
};

const componentRanges = (input: string): Range[] => {
  const ranges = [];
  for (const match of input.matchAll(COMPONENT)) {
    const start = match.index;
    const end = start + match[0].length;
    const left = input.slice(Math.max(0, start - 100), start);
    const field = left.match(LABEL_FIELD)?.[1];
    if (field && /^(?:["']|[ \t]*(?:$|[,\r\n}]))/.test(input.slice(end, end + 40))) {
      if (!DISPLAY_KEY.test(field) || uiLabel(input, { start, end })) ranges.push({ start, end });
      continue;
    }
    const prefix = left.slice(left.lastIndexOf("\n") + 1).match(LOG_PREFIX)?.[1];
    if (!prefix || !/^[ \t]*(?:$|[>:\r\n])/.test(input.slice(end, end + 40))) continue;
    ranges.push({ start: start - prefix.length, end });
  }
  return ranges;
};

export const isTechnicalName = (
  key: string,
  value: string,
  input: string,
  range: Range,
): boolean => {
  if (DISPLAY_KEY.test(key) && value.match(COMPONENT)?.[0] === value && uiLabel(input, range))
    return true;
  if (TECHNICAL_PARENT.test(key)) return true;
  if (NAME_KEY.test(key) && WORKLOAD.test(value)) return true;
  if (!NAME_KEY.test(key) || /^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+$/u.test(value)) return false;
  const around = neighbourhood(input, range);
  return TECHNICAL_FIELD.test(around) && !PERSONAL_FIELD.test(around);
};
