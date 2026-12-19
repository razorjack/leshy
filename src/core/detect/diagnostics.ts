import { LOG_TIME } from "./logLine.ts";
import type { Range } from "./ranges.ts";

// Fixed protocol and tool output. Keep paths, connection targets, job
// arguments and error details outside these ranges.
const PROTOCOL = [
  /^Vary:[ \t]*(?:Origin|Accept(?:-Encoding|-Language)?)(?:,[ \t]*(?:Origin|Accept(?:-Encoding|-Language)?))*(?=[ \t]*\r?$)/gim,
  /^(?:Strict-Transport-Security|Access-Control-Allow-Origin|Content-Security-Policy|Cache-Control|Accept-Encoding)(?=:)/gim,
  /(?:(?:^|(?<=[=:("'[;>,]))[ \t]*\d{1,8}(?:\.\d{1,4})?[ \t]+|\b(?:[Uu]nits?|size_unit|weight_unit)["']?[ \t]*[:=][ \t]*["']?)(?:[KMGTP]i?B|KG|kg|lbs?|oz|mg|mL|km|cm|mm)(?=[ \t]*(?:$|["',;)}\]\r\n|<]))/gm,
  /\bSELECT[ \t]+(?:COALESCE|COUNT|MAX|MIN|SUM|AVG|CAST|NULLIF)(?=[ \t]*\(|["',;)}\]\r\n|<]|$)/gm,
  /\bWebSocket(?= connection to ['"]wss?:\/\/| handshake:| connection failed\b)/gi,
  /\bHTTP\/[123](?:\.\d)?[ \t]+[1-5]\d\d\b/g,
  /\b(?:address already in use|connection (?:refused|reset by peer)|no route to host|network is unreachable)(?=[)\r\n.:,"]|\\[rn]|$)/gi,
  /\bDeadlock found when trying to get lock\b/gi,
  /\bAuthentication failed(?=: Permission denied \(publickey\b)/g,
  /\bPermission denied(?= \(publickey(?:,[\w-]+){0,6}\))/g,
  /\\n(?:[ \t]|\\t){0,32}at [\w$.<>]{1,200}\((?:[\w$-]{1,100}\.(?:java|kt|scala|groovy):\d{1,8}|Native Method|Unknown Source)\)/g,
];

const BUILD = [
  /^(?:Merge|Revert) (?:pull request|merge request) [#!]\d+\b/gm,
  /^[ \t]*-[ \t]+name:[ \t]+(?:Install|Build|Lint|Test|Deploy|Checkout)(?=[ \t]*\r?\n[ \t]+(?:run|uses):)/gm,
  /^(?:Grace Period|(?:Max|Min|Batch|Buffer|Block|Queue|Page) Size)(?=:[ \t]+(?:pending|failed|complete|running|retrying) \(attempt \d+\)[ \t]*\r?$)/gim,
  /^\[\d{1,8}\][ \t]+Node (?:Drain|Restart|Upgrade)(?=:[ \t]+(?:rolling restart|pending|failed|complete|running)[ \t]*\r?$)/gim,
  /^(?:TRACE|DEBUG|INFO|WARN|ERROR|FATAL)(?=[ \t]*\r?$)/gm,
  /^[A-Z][\w.]{1,80}(?:Error|Exception|Failure) #?\d{1,6}(?=\r?\n[ \t]+at [\w$.<>]+\()/gm,
  /\bRUN (?:npm|pnpm|yarn|bun|pip3?|bundle|composer) (?:install|ci|add|run|build)\b/g,
  /\bStarted by timer(?=$|[\r\n"]|\\[rn])/g,
  /\bJob(?= [a-z][\w-]{0,80} failed with exit code \d+\b)/g,
  /^(?:PASS|FAIL|SKIP)(?=[ \t]+[\w./-]{1,160}\.(?:test|spec)\.[cm]?[jt]sx?\b)/gm,
  /> Task (?::[\w.-]{1,80}){1,12} (?:FAILED|UP-TO-DATE|NO-SOURCE|SKIPPED|FROM-CACHE)\b/g,
  /\bExecution failed for task '(?::[\w.-]{1,80}){1,12}'/g,
  /\b(?:This will be removed in )?Dart Sass \d{1,4}\.\d{1,4}\.\d{1,6}\b/g,
  /\bConsumer group(?= [\w.-]{1,128} (?:rebalancing|stabilized|joined)\b)/g,
  /\b(?:inventory|host_vars) or group_vars\b/g,
  /(?:\b|(?<=\\n))On branch (?:main|master|develop|trunk)(?=$|[\r\n]|\\[rn])/g,
  /\[(?:INFO|ERROR)\][ \t]+BUILD (?:SUCCESS|FAILURE)(?=[\r\n"]|\\[rn]|[ \t]+[|(]|$)/g,
  /\bPLAY RECAP(?=[ \t]+\*{3,})/g,
  /\b(?:Enqueued|Performing|Performed) (?:[A-Z]\w{0,63}::){0,6}[A-Z]\w{0,63}Job(?= \(Job ID: )/g,
  /(?:\b|(?<=\\n))(?:Running as SYSTEM|Finished: (?:SUCCESS|FAILURE|UNSTABLE|ABORTED|NOT_BUILT))(?=$|[\r\n"]|\\[rn]|[ \t]+[|(])/g,
  /\b(?:Warning|Normal)[ \t]+(?:FailedScheduling|Scheduled|FailedMount|Pulling|Pulled|Created|Started|BackOff|Unhealthy)(?=[ \t]+\d+[smhd]\b)/g,
  /(?:\b|(?<=\\n))(?:Changes (?:not staged for commit|to be committed)|Untracked files):/g,
];

// Trace operation names can also occur in serialized JSON strings.
const TRACE_METHOD =
  /\bname(?:\\?")?[ \t]*[:=][ \t]*\\?"HTTP (?:GET|HEAD|PUT|POST|DELETE|PATCH|OPTIONS)(?=\\?")/g;

// Cargo prints the crate again at the end of its checkout path. Never
// treat intervening directories (which may include a login) as syntax.
const CRATE =
  /\b(?:Compiling|Checking|Downloading|Downloaded) ([a-z][a-z0-9_-]{0,63}) v\d{1,4}\.\d{1,4}\.\d{1,6}(?:-[a-zA-Z0-9.-]{1,48})?(?=[\s"\\)]|$)/g;
const crateRanges = (input: string): Range[] => {
  const ranges: Range[] = [];
  for (const match of input.matchAll(CRATE)) {
    const end = match.index + match[0].length;
    ranges.push({ start: match.index, end });
    const path = /^ \((\/[^\r\n()]{1,512})\)/.exec(input.slice(end, end + 516))?.[1];
    const crate = match[1]!;
    if (!path?.endsWith("/" + crate)) continue;
    const parent = path.slice(0, -crate.length);
    if (!/\/(?:app|build|crates|libs|packages|projects|repo|src|workspace)\/$/i.test(parent))
      continue;
    const pathEnd = end + 2 + path.length;
    ranges.push({ start: pathEnd - crate.length, end: pathEnd });
  }
  return ranges;
};

// Ticket and chat prefixes can be adjacent to a real assignee or
// addressee. Stop before the handoff verb or the object of a request.
const CONVERSATION = [
  /\b(?:case|issue|ticket|task|job) #?\d{1,7}(?= (?:was )?(?:(?:re)?assigned to|(?:processed|created|reviewed|updated|closed|submitted) by)\b)/gi,
  // Even a lone UTC suffix can merge into the following speaker.
  new RegExp(String.raw`^[ \t]*${LOG_TIME}`, "gm"),
  /(?:^|(?<=[:>][ \t]))(?:[Pp]lease|Could you|Can you|Would you)(?= (?:check|look up|verify|review|send|confirm|contact|forward|call|retry|update|open|close|help|see|find|notify|resend|tell|reach|ask)\b)/gm,
  /(?:^|(?<=[:>][ \t]))Need(?= (?:a|an|the) [a-z])/gm,
  /(?<=^(?:\[?\d{1,2}:\d\d(?::\d\d)?\]? [\p{L} .'-]{1,60}|Support|Admin|Agent|Bot):[ \t]{1,4})(?:[Cc]hecking|[Gg]ot it|[Yy]es, thanks|[Nn]o, thanks|[Tt]hank you|[Oo]n it|[Pp]lease wait|[Oo]ne moment)(?=[.!]?[ \t]*\r?$)/gmu,
];

const DIAGNOSTICS = [...PROTOCOL, ...BUILD, TRACE_METHOD, ...CONVERSATION];

export const diagnosticRanges = (input: string): Range[] => [
  ...crateRanges(input),
  ...DIAGNOSTICS.flatMap((pattern) =>
    Array.from(input.matchAll(pattern), (match) => ({
      start: match.index,
      end: match.index + match[0].length,
    })),
  ),
];
